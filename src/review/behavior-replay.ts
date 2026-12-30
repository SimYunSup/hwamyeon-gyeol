import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { errors, type Browser, type Page } from 'playwright';
import type { InputCompositionProps } from '../../system/input-composition.ts';
import { moduleSource } from '../screen/composition-sheet.ts';
import { inputDesigns } from '../screen/input-design.ts';
import { discoverInputEffects } from '../screen/input-effects.ts';
import { behaviorCases, type Action, type Observation, type Scenario } from './behavior-cases.ts';
import { launchIssue, launchReplay, replayPage } from './behavior-browser.ts';

export type Outcome = 'match' | 'mismatch' | 'invalid';
type Trace = { states: Observation[]; issue?: string };
type Flow = {
  permission?: 'allow' | 'deny';
  status: Outcome;
  issue?: string;
  first?: number;
  steps: { label: string; action?: Action; expect: Observation; original: Observation; proposal: Observation; differences: string[] }[];
};
type Run = Omit<Scenario, 'steps' | 'initial' | 'denied'> & { status: Outcome; flows: Flow[] };
const faults = [
  { id: 'copy-command', label: '복사 클릭 처리 제거', field: 'text:notice', fault: 'click' },
  { id: 'total', label: '합계를 처음 값으로 고정', field: 'text:result', fault: 'result' },
  { id: 'linked', label: '초기화 처리 제거', field: 'value:first', fault: 'reset' },
] as const;
type Fault = typeof faults[number]['fault'];
export type BehaviorReport = {
  schema: 'behavior-comparison/1';
  browser?: string;
  cases: Run[];
  controlCount: number;
  controls: {id: string; label: string; detected: boolean; flow: Flow}[];
};

// Synthetic local originals. The proposal below is built from the directions
// the probe actually found, not from the reference assertions in behavior-cases.
function mountOriginalInputs(total: boolean) {
  document.body.innerHTML = `<label>첫 값 <input type="number" id="first" value="10"></label>
    <label>둘째 값 <input type="number" id="second" value="20"></label>
    ${total ? '<output id="result">30</output>' : ''}<button id="reset">초기화</button>`;
  const [first, second] = document.querySelectorAll('input');
  const result = document.querySelector('output');
  function update() {
    if (result) result.value = String(first.valueAsNumber + second.valueAsNumber);
  }
  first.oninput = () => { if (total) update(); else second.valueAsNumber = first.valueAsNumber * 2; };
  second.oninput = () => { if (total) update(); else first.valueAsNumber = second.valueAsNumber / 2; };
  document.getElementById('reset')!.onclick = () => {
    first.value = first.defaultValue;
    second.value = second.defaultValue;
    update();
  };
}

async function mountProposedInputs(url: string) {
  const { linkedInputs, liveResult } = await import(url);
  const props: InputCompositionProps = {
    label: '숫자 입력', values: { input1: 10, input2: 20 },
    derive: (target, _, values) => target === 'input1' ? values.input2 / 2 : values.input1 * 2,
    render: (_, values) => String(values.input1 + values.input2),
  };
  const { element, reset } = (linkedInputs ?? liveResult)(props);
  const [first, second] = element.querySelectorAll('input');
  first.id = 'first';
  second.id = 'second';
  const output = element.querySelector('output');
  if (output) output.id = 'result';
  const button = document.createElement('button');
  button.textContent = '초기화';
  button.id = 'reset';
  button.onclick = reset;
  document.body.append(element, button);
}

async function exercise(page: Page, action: Action) {
  if (action.kind === 'key') await page.keyboard.press(action.key);
  else if (action.kind === 'fill') await page.locator(action.target).fill(action.value);
  else await page.locator(action.target).click();
}

// Read live DOM properties, not attributes left over from the initial HTML.
function observe(keys: string[]) {
  const state: Observation = {};
  for (const key of keys) {
    const [kind, id] = key.split(':');
    const el = document.getElementById(id);
    if (kind === 'focus') state[key] = document.activeElement?.id ?? '';
    else if (kind === 'exists') state[key] = !!el;
    else if (kind === 'clipboard') continue;
    else if (kind === 'radios') state[key] = String(document.querySelectorAll('input[type=radio]').length);
    else if (!el) state[key] = '요소 없음';
    else if (kind === 'text') state[key] = el.innerText.trim();
    else if (kind === 'name') state[key] = el.ariaLabel ?? '';
    else if (kind === 'role') state[key] = el.role ?? '';
    else if (el instanceof HTMLInputElement && kind === 'type') state[key] = el.type;
    else if (el instanceof HTMLInputElement && kind === 'checked') state[key] = el.checked;
    else if (el instanceof HTMLInputElement && kind === 'value') state[key] = el.value;
    else throw Error(`관찰할 수 없는 항목: ${key}`);
  }
  return state;
}

// Exercise only the headless browser's isolated clipboard. Do not accept an
// old successful write as evidence for a second click, or persist other text.
async function prepareCopy(page: Page, permission: 'allow' | 'deny') {
  return page.evaluate(async mode => {
    if (!navigator.clipboard) return false;
    try {
      await navigator.clipboard.writeText('화면결 대조 전');
      return mode === 'allow' && await navigator.clipboard.readText() === '화면결 대조 전';
    } catch (error) {
      return mode === 'deny' && error instanceof DOMException && error.name === 'NotAllowedError';
    }
  }, permission);
}

function injectFault(fault: Fault) {
  if (fault === 'result') {
    const output = document.getElementById('result')!;
    output.replaceWith(output.cloneNode(true));
  } else {
    document.getElementById(fault === 'click' ? 'copy' : 'reset')!
      .addEventListener('click', event => event.stopImmediatePropagation(), true);
  }
}

async function record(page: Page, scenario: Scenario, permission?: 'allow' | 'deny', capture?: Buffer[]): Promise<Trace> {
  const states = [await page.evaluate(observe, Object.keys(scenario.initial))];
  if (capture) capture.push(await page.screenshot());
  for (const { action, expect } of permission === 'deny' ? scenario.denied! : scenario.steps) {
    const copying = permission && !!expect['text:notice'];
    if (copying && !await prepareCopy(page, permission)) return { states, issue: '클립보드 권한 조건을 만들지 못했습니다.' };
    try {
      await exercise(page, action);
    } catch (error) {
      if (!(error instanceof errors.TimeoutError)) throw error;
      states.push({ action: '요소를 조작할 수 없음' });
      break;
    }
    if (copying) {
      try {
        await page.waitForFunction(() => !!document.getElementById('notice')?.textContent, undefined, { timeout: 700 });
      } catch (error) {
        // A missing notification is an observable failure, not a setup error.
        if (!(error instanceof errors.TimeoutError)) throw error;
      }
    }
    const state = await page.evaluate(observe, Object.keys(expect));
    if (expect.clipboard) {
      state.clipboard = await page.evaluate(async expected =>
        await navigator.clipboard.readText() === expected ? expected : '대상과 다름', String(expect.clipboard));
      if (capture && capture.length === 1) capture.push(await page.screenshot());
    }
    states.push(state);
  }
  return { states };
}

function compare(scenario: Scenario, original: Trace, proposal: Trace, permission?: 'allow' | 'deny'): Flow {
  const issue = original.issue ?? proposal.issue;
  if (issue) return { status: 'invalid', issue, permission, steps: [] };
  const plan = permission === 'deny' ? scenario.denied! : scenario.steps;
  const steps: Flow['steps'] = [];
  for (const [i, { label, expect }] of [{ label: '시작 상태', expect: scenario.initial }, ...plan].entries()) {
    const a = original.states[i], b = proposal.states[i];
    const differences = Object.keys(expect).filter(key => a[key] !== expect[key] || b[key] !== expect[key]);
    steps.push({ label, action: plan[i-1]?.action, expect, original: a, proposal: b, differences });
    if (differences.length) return { status: 'mismatch', first: i, steps, permission };
  }
  return { status: 'match', steps, permission };
}

export async function runBehaviorExamples() {
  const browser = await launchReplay();
  const report: BehaviorReport = { schema: 'behavior-comparison/1', browser: browser?.version(), cases: [], controlCount: faults.length, controls: [] };
  const images: Buffer[] = [];
  const modules: Record<string, string> = {};
  try {
    const examples = stripTypeScriptTypes(readFileSync(new URL('behavior-examples.ts', import.meta.url), 'utf8'))
      .replace('../../system/index.ts', 'hwamyeon-gyeol');
    modules['examples.js'] = `import 'hwamyeon-gyeol/styles.css';\n${examples}`;
    for (const scenario of behaviorCases) {
      const { steps, denied, initial, ...info } = scenario;
      const flows: Flow[] = [];
      for (const permission of denied ? ['allow', 'deny'] as const : [undefined]) {
        const original = await trace(browser, scenario, 'mountOriginal', modules, permission,
          scenario.id === 'copy-command' && permission === 'allow' ? images : undefined);
        const proposal = await trace(browser, scenario, 'mountProposal', modules, permission);
        const flow = compare(scenario, original, proposal, permission);
        flows.push(flow);
        const control = faults.find(f => f.id === scenario.id);
        if (control && permission !== 'deny' && flow.status === 'match') {
          const broken = await trace(browser, scenario, 'mountProposal', modules, permission, undefined, control.fault);
          const result = compare(scenario, original, broken, permission);
          const detected = result.first !== undefined && result.steps[result.first].differences.includes(control.field);
          report.controls.push({ id: control.id, label: control.label, detected, flow: result });
        }
      }
      const status = flows.some(f => f.status === 'invalid') ? 'invalid' : flows.some(f => f.status === 'mismatch') ? 'mismatch' : 'match';
      report.cases.push({ ...info, status, flows });
    }
    return { report, images, modules };
  } finally {
    await browser?.close();
  }
}

async function trace(browser: Browser | undefined, scenario: Scenario, side: 'mountOriginal' | 'mountProposal',
  modules: Record<string, string>, permission?: 'allow' | 'deny', capture?: Buffer[], fault?: Fault): Promise<Trace> {
  if (!browser) return { states: [], issue: launchIssue };
  const numeric = scenario.pair === 'inputs';
  const key = scenario.id === 'total' ? 'liveResult.js' : 'linkedInputs.js';
  const body = numeric && side === 'mountProposal' ? modules[key] : modules['examples.js'];
  if (!body) return { states: [], issue: '원본에서 내보낼 입력 관계를 찾지 못했습니다.' };
  const page = await replayPage(browser, body, permission);
  try {
    if (numeric) {
      if (side === 'mountOriginal') await page.evaluate(mountOriginalInputs, scenario.id === 'total');
      else await page.evaluate(mountProposedInputs, '/component.js');
    } else {
      await page.evaluate(async ({ id, side, url }) => (await import(url))[side](id), { id: scenario.id, side, url: '/component.js' });
    }
    if (fault) await page.evaluate(injectFault, fault);
    const result = await record(page, scenario, permission, capture);
    if (numeric && side === 'mountOriginal') {
      const effects = await discoverInputEffects(page, [], []);
      const [design] = inputDesigns({ schema: 'screen-styles/1', viewport: [640, 380], groups: [], variants: [], inputProbes: [{ checks: [], effects }] });
      if (design) modules[key] = moduleSource(design);
    }
    return result;
  } finally {
    await page.close();
  }
}
