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
type Fault = { label: string; step: number; differences: Observation; denied?: boolean };
// Before running a control, specify the earliest affected action (0 = initial)
// and the exact wrong readings. An unrelated failure must never earn credit.
const faults: Record<Scenario['id'], Fault> = {
  linked: { label: '초기화 처리 제거', step: 3, differences: { 'value:first': '20', 'value:second': '40' } },
  total: { label: '합계를 처음 값으로 고정', step: 1, differences: { 'text:result': '30' } },
  single: { label: '단일 선택에서 첫 선택도 유지', step: 3, differences: { 'checked:first': true } },
  multiple: { label: '복수 선택에서 첫 선택 해제', step: 4, differences: { 'checked:first': false } },
  'copy-command': { label: '복사 클릭 처리 제거', step: 2, differences: { 'text:notice': '', clipboard: '대상과 다름' } },
  'copy-table': { label: '거절 안내 직전에 성공 문구 노출', step: 2, differences: { falseSuccess: true }, denied: true },
  'rating-read': { label: '읽기 전용 별점에 초점 추가', step: 1, differences: { focus: 'rating' } },
  'rating-edit': { label: '2점을 골라도 이전 점수 표시', step: 3, differences: { 'text:result': '1점' } },
  current: { label: '현재 상태로 과거 기록 추정', step: 0, differences: { 'exists:previous': true } },
  history: { label: '빈 날짜를 정상으로 표시', step: 0, differences: { 'text:missing': '6월 2일 · 정상' } },
  plain: { label: '초기화 후 선택 수 유지', step: 6, differences: { 'text:count': '1/2' } },
  guidance: { label: '두 번째 선택 뒤 안내 갱신 누락', step: 4, differences: { 'text:notice': '한 개 더 선택하세요' } },
};
export type BehaviorReport = {
  schema: 'behavior-comparison/1';
  browser?: string;
  cases: Run[];
  controlCount: number;
  controls: {id: Scenario['id']; label: string; expectedStep: number; expectedDifferences: Observation; detected: boolean; flow: Flow}[];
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
    if (kind === 'focus') state[key] = document.activeElement === document.body ? '' : document.activeElement?.id || '식별할 수 없는 요소';
    else if (kind === 'exists') state[key] = !!el;
    else if (kind === 'clipboard' || kind === 'falseSuccess') continue;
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

// Mutations are confined to a fresh copy of the proposal, never the original
// or any user-supplied page. They change behavior, not the recorded answers.
function injectFault(id: Scenario['id']) {
  const get = (name: string) => document.getElementById(name)!;
  const first = get('first') as HTMLInputElement;
  const second = get('second') as HTMLInputElement;
  switch (id) {
    case 'copy-command':
    case 'linked':
      get(id === 'linked' ? 'reset' : 'copy').addEventListener('click', event => event.stopImmediatePropagation(), true);
      break;
    case 'total':
      get('result').replaceWith(get('result').cloneNode(true));
      break;
    case 'single':
    case 'multiple':
      second.addEventListener('change', () => {
        if (id === 'single') first.name = 'other';
        first.checked = id === 'single';
      });
      break;
    case 'copy-table':
      get('copy').addEventListener('click', () => { get('notice').textContent = '복사 완료'; }, true);
      break;
    case 'rating-read':
      get('rating').tabIndex = 0;
      break;
    case 'rating-edit':
      second.addEventListener('change', () => { get('result').textContent = '1점'; });
      break;
    case 'current': {
      const past = document.createElement('span');
      past.id = 'previous';
      past.textContent = get('current').textContent;
      document.body.append(past);
      break;
    }
    case 'history':
      get('missing').textContent = '6월 2일 · 정상';
      break;
    case 'plain':
      get('reset').addEventListener('click', () => { get('count').textContent = '1/2'; });
      break;
    case 'guidance':
      document.addEventListener('change', () => {
        if (first.checked && second.checked) get('notice').textContent = '한 개 더 선택하세요';
      });
      break;
  }
}

async function record(page: Page, scenario: Scenario, permission?: 'allow' | 'deny', capture?: Buffer[]): Promise<Trace> {
  const states = [await page.evaluate(observe, Object.keys(scenario.initial))];
  // A final rejection can hide an earlier (and potentially announced) success.
  const sawSuccess = permission === 'deny' ? await page.evaluateHandle(() => {
    let seen = false;
    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.oldValue === '복사 완료' || Array.from(record.addedNodes).some(n => n.textContent === '복사 완료')) seen = true;
      }
    });
    observer.observe(document.getElementById('notice')!, { childList:true, subtree:true, characterDataOldValue:true });
    return () => seen;
  }) : undefined;
  if (capture) capture.push(await page.screenshot());
  for (const { label, action, expect } of permission === 'deny' ? scenario.denied! : scenario.steps) {
    const copying = permission && !!expect['text:notice'];
    if (copying && !await prepareCopy(page, permission)) return { states, issue: '클립보드 권한 조건을 만들지 못했습니다.' };
    try {
      await exercise(page, action);
    } catch (error) {
      if (!(error instanceof errors.TimeoutError)) throw error;
      return { states, issue: `‘${label}’ 단계에서 요소를 조작하지 못했습니다.` };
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
    if (sawSuccess && 'falseSuccess' in expect) state.falseSuccess = await sawSuccess.evaluate(read => read());
    if (expect.clipboard) {
      state.clipboard = await page.evaluate(async expected =>
        await navigator.clipboard.readText() === expected ? expected : '대상과 다름', String(expect.clipboard));
      if (capture && capture.length === 1) capture.push(await page.screenshot());
    }
    states.push(state);
  }
  return { states };
}

// Matching each other is not enough: both implementations must satisfy the
// same independent expectations, including intermediate states and focus.
export function compareBehavior(scenario: Scenario, original: Trace, proposal: Trace, permission?: 'allow' | 'deny'): Flow {
  const plan = permission === 'deny' ? scenario.denied! : scenario.steps;
  const steps: Flow['steps'] = [];
  for (const [i, { label, expect }] of [{ label: '시작 상태', expect: scenario.initial }, ...plan].entries()) {
    const a = original.states[i], b = proposal.states[i];
    const keys = Object.keys(expect);
    if (!a || !b || keys.some(key => !Object.hasOwn(a, key) || !Object.hasOwn(b, key) ||
        a[key] === undefined || b[key] === undefined)) {
      const issue = original.issue ?? proposal.issue ?? `‘${label}’ 단계의 관찰값이 누락됐습니다.`;
      return { status: 'invalid', issue, permission, steps };
    }
    const differences = keys.filter(key => a[key] !== expect[key] || b[key] !== expect[key]);
    steps.push({ label, action: plan[i-1]?.action, expect, original: a, proposal: b, differences });
    if (differences.length) return { status: 'mismatch', first: i, steps, permission };
  }
  const issue = original.issue ?? proposal.issue;
  if (issue) return { status: 'invalid', issue, permission, steps };
  return { status: 'match', steps, permission };
}

export async function runBehaviorExamples() {
  const browser = await launchReplay();
  const report: BehaviorReport = { schema: 'behavior-comparison/1', browser: browser?.version(), cases: [], controlCount: behaviorCases.length, controls: [] };
  const images: Buffer[] = [];
  const modules: Record<string, string> = {};
  try {
    const examples = stripTypeScriptTypes(readFileSync(new URL('behavior-examples.ts', import.meta.url), 'utf8'))
      .replace('../../system/index.ts', 'hwamyeon-gyeol');
    modules['examples.js'] = `import 'hwamyeon-gyeol/styles.css';\n${examples}`;
    for (const scenario of behaviorCases) {
      const { steps, denied, initial, ...info } = scenario;
      const flows: Flow[] = [];
      const control = faults[scenario.id];
      const targetPermission = denied ? control.denied ? 'deny' : 'allow' : undefined;
      let reference: Trace | undefined;
      for (const permission of denied ? ['allow', 'deny'] as const : [undefined]) {
        const original = await trace(browser, scenario, 'mountOriginal', modules, permission,
          scenario.id === 'copy-command' && permission === 'allow' ? images : undefined);
        const proposal = await trace(browser, scenario, 'mountProposal', modules, permission);
        flows.push(compareBehavior(scenario, original, proposal, permission));
        if (permission === targetPermission) reference = original;
      }
      const status = flows.some(f => f.status === 'invalid') ? 'invalid' : flows.some(f => f.status === 'mismatch') ? 'mismatch' : 'match';
      report.cases.push({ ...info, status, flows });
      if (status !== 'match' || !reference) continue;
      const broken = await trace(browser, scenario, 'mountProposal', modules, targetPermission, undefined, scenario.id);
      const result = compareBehavior(scenario, reference, broken, targetPermission);
      const found = result.steps[control.step];
      const detected = result.first === control.step &&
        found.differences.length === Object.keys(control.differences).length &&
        found.differences.every(key => Object.hasOwn(control.differences, key) &&
          found.proposal[key] === control.differences[key]);
      report.controls.push({ id: scenario.id, label: control.label, detected, flow: result,
        expectedStep: control.step, expectedDifferences: control.differences });
    }
    return { report, images, modules };
  } finally {
    await browser?.close();
  }
}

async function trace(browser: Browser | undefined, scenario: Scenario, side: 'mountOriginal' | 'mountProposal',
  modules: Record<string, string>, permission?: 'allow' | 'deny', capture?: Buffer[], fault?: Scenario['id']): Promise<Trace> {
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
