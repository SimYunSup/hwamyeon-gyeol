import { errors, type Page } from 'playwright';
import type { InputCompositionProps } from '../../system/input-composition.ts';
import { compositionExample, moduleSource, type CompositionExample } from '../screen/composition-sheet.ts';
import type { DesignReplay, InputDesign, ReplayStep } from '../screen/input-design.ts';
import type { InputEffects, PreviewProperty } from '../screen/input-checks.ts';
import type { Snapshot } from '../screen/observe-screen.ts';
import { launchIssue, launchReplay, replayPage } from './behavior-browser.ts';
import { replayUnits } from './unit-replay.ts';
import type { TaskDesign } from '../screen/task-design.ts';
import { taskModule } from '../screen/task-module.ts';
import { taskFinding, unitFinding } from '../screen/task-finding.ts';
import { replayTask } from './task-replay.ts';

// Values, CSS and pixels stay in this isolated browser. Report only positions
// and property names, independently of the targets claimed by the exporter.
async function mount({ url, projection, id, example }: {
  url: string; projection: string; id: string; example: CompositionExample;
}) {
  const [component, { render }] = await Promise.all([import(url), import(projection)]);
  const props: InputCompositionProps = {
    label: example.label, values: example.values,
    derive: (_, source, values) => values[source],
    render: (target, values) => render(example.views[target], values),
  };
  const { element, reset }: { element: HTMLElement; reset(): void } = component[id](props);
  const button = document.createElement('button');
  button.id = 'reset';
  button.textContent = '초기화';
  button.onclick = reset;
  document.body.append(element, button);

  type Preview = Record<PreviewProperty, string>;
  type State = Record<string, string | Preview>;
  function observe(): State {
    const state: State = {};
    for (const wrapper of element.querySelectorAll<HTMLElement>('[data-field]')) {
      state[wrapper.dataset.field!] = Array.from(wrapper.querySelectorAll('input'), input => input.value).join('/');
    }
    for (const wrapper of element.querySelectorAll<HTMLElement>('[data-result]')) {
      const surface = wrapper.querySelector<HTMLElement>('.demo-surface');
      const target = wrapper.dataset.result!;
      if (!surface) {
        state[target] = wrapper.querySelector('output,pre')?.textContent ?? '';
        continue;
      }
      // Do not count a changing caption, an unrelated style or a CSS custom
      // property as proof that the drawing changed.
      const style = surface.style;
      state[target] = {
        background: style.background, shadow: style.boxShadow, radius: style.borderRadius,
        size: `${style.width} ${style.height}`, border: style.border, filter: style.filter,
        geometry: surface.querySelector('path')?.getAttribute('d') ?? '',
        pixels: surface.querySelector('canvas')?.toDataURL() ?? '',
      };
    }
    return state;
  }
  const initial = observe();
  let previous = initial;
  return ({ id, control, phase }: {id: string; control: ReplayStep['control']; phase: ReplayStep['phase']}) => {
    const current = observe();
    const changed: string[] = [];
    const previews: Record<string, PreviewProperty[]> = {};
    const remaining: string[] = [];
    for (const [key, start] of Object.entries(initial)) {
      const value = current[key], before = previous[key];
      if (typeof value === 'object' && typeof before === 'object' && typeof start === 'object') {
        const channels = Object.keys(start) as PreviewProperty[];
        const updated = channels.filter(channel => value[channel] !== before[channel]);
        if (updated.length) {
          changed.push(key);
          previews[key] = updated;
        }
        if (channels.some(channel => value[channel] !== start[channel])) remaining.push(key);
      } else {
        if (value !== before) changed.push(key);
        if (value !== start) remaining.push(key);
      }
    }
    previous = current;
    const input = element.querySelector<HTMLInputElement>(`[data-field="${id}"] input[type="${control === 'slider' ? 'range' : 'number'}"]`)!;
    const focused = document.activeElement === (phase === 'reset' ? button : input);
    const paired = Array.from(element.querySelectorAll('input')).every(field =>
      field.value === field.closest('[data-field]')!.querySelector('input')!.value);
    return { changed, previews, focused, paired, remaining };
  };
}

const sequence = ['edit', 'again', 'return', 'beforeReset', 'reset'] as const;
function sameMembers<T>(a: readonly T[], b: readonly T[]) {
  return a.length === b.length && a.every(item => b.includes(item));
}

export async function replayDesign(page: Page, design: InputDesign, effects: InputEffects): Promise<DesignReplay> {
  const study = effects.units?.find(s => s.fields[0].node === design.evidence[0].node);
  if (study?.status === 'confirmed') {
    const replay = await replayUnits(page, design, study);
    if (design.conversion) replay.finding = unitFinding(design, replay);
    return replay;
  }
  const replay = await replayProjection(page, design, effects);
  const issue = study?.status === 'mismatch' ? '원본 응답이 표준 단위 환산이나 표시 규칙과 달라 계산을 적용하지 않았습니다.'
    : study?.status === 'notRestored' ? '원본 값을 복원하지 못해 단위 검사를 중단했습니다.'
    : study?.status === 'insufficient' ? '단위와 범위 안에서 환산을 확인할 독립 시험값이 부족합니다.'
    : '검증된 단위와 계산 규칙이 없어 예시 값으로 연결만 대조합니다.';
  if (study?.status === 'notRestored' && replay.status === 'match') {
    replay.status = 'partial';
    replay.issue = issue;
  }
  return {...replay, functional: {status: study?.status === 'mismatch' ? 'mismatch' : 'unverified', passed:0, total:0, issue}};
}

/** A direct return must work before reset() gets a chance to hide stale state. */
async function replayProjection(page: Page, design: InputDesign, effects: InputEffects): Promise<Omit<DesignReplay,'functional'>> {
  const steps: ReplayStep[] = [];
  try {
    const example = compositionExample(design);
    const inspect = await page.evaluateHandle(mount, {
      url: '/component.js', projection: '/projection.js', id: design.id, example,
    });
    const indices = new Map(design.evidence.map(e => [e.id, e.node]));
    for (const { id, node, check } of design.evidence) {
      const { affects: expected, kind } = effects.nodes[node];
      if (!expected.length) continue;
      const controls: ReplayStep['control'][] = check !== undefined ? ['slider', 'number'] : [kind === 'slider' ? 'slider' : 'number'];
      const previews = expected.filter(i => effects.nodes[i].kind === 'preview');
      for (const control of controls) {
        const field = page.locator(`[data-field="${id}"] input[type="${control === 'slider' ? 'range' : 'number'}"]`);
        for (const phase of sequence) {
          const step: ReplayStep = { source: node, control, phase, expected, changed: [] };
          steps.push(step);
          if (phase === 'reset') await page.locator('#reset').click();
          else if (control === 'number') {
            const value = phase === 'return' ? example.values[id] : phase === 'again' ? 39 : 71;
            await field.fill(String(value));
          } else if (phase === 'return') {
            await field.press('PageDown');
            await field.press('PageDown');
          } else await field.press(phase === 'beforeReset' ? 'End' : 'PageUp');
          const after = await inspect.evaluate((read, step) => read(step), { id, control, phase });
          step.changed = after.changed.filter(key => key !== id).map(key => indices.get(key)!);
          if (previews.length) step.previews = previews.map(target => {
            const key = design.evidence.find(e => e.node === target)?.id;
            return {
              target, expected: effects.nodes[target].changes!.find(c => c.source === node)!.properties,
              changed: key ? after.previews[key] ?? [] : [],
            };
          });
          if ((phase === 'return' || phase === 'reset') && after.remaining.length) {
            step.remaining = after.remaining.map(key => indices.get(key)!);
            step.issue = phase === 'return' ? '직접 되돌린 뒤에도 값이나 결과가 남았습니다.' : '초기화 뒤에도 값이나 결과가 남았습니다.';
          } else if (!after.focused) step.issue = phase === 'reset' ? '초기화 버튼에서 초점이 벗어났습니다.' : '편집한 입력에서 초점이 벗어났습니다.';
          else if (!after.changed.includes(id) || !after.paired) step.issue = '입력값이 바뀌지 않았거나 두 조절 값이 다릅니다.';
          else if (!sameMembers(step.changed, expected)) step.issue = '반응한 위치가 다릅니다.';
          else if (step.previews?.some(p => !sameMembers(p.expected, p.changed))) step.issue = '같은 미리보기에서 다른 속성이 바뀌었습니다.';
          if (step.issue) return { status: 'mismatch', steps, issue: step.issue };
        }
      }
    }
    if (effects.notRestored || effects.limited) return { status: 'partial', steps, issue: effects.notRestored
      ? '원본 복원 실패로 중단한 조작을 제외하고, 확인한 방향만 일치합니다.'
      : '원본 검사 한도에 도달했습니다. 확인한 방향만 일치합니다.' };
    return { status: 'match', steps };
  } catch (error) {
    if (error instanceof errors.TimeoutError && steps.length) {
      const issue = '입력 또는 초기화 버튼을 조작할 수 없습니다.';
      steps.at(-1)!.issue = issue;
      return { status: 'mismatch', steps, issue };
    }
    if (!(error instanceof Error) || !error.message.startsWith('page.evaluateHandle:')) throw error;
    return { status: 'invalid', steps, issue: '설계안 모듈을 불러오지 못해 대조하지 않았습니다.' };
  }
}

export async function replayDesigns(snapshot: Snapshot, designs: InputDesign[], tasks: TaskDesign[] = []) {
  if (!designs.length && !tasks.length) return;
  const browser = await launchReplay();
  if (!browser) {
    for (const design of designs) design.replay = { status: 'invalid', steps: [], issue: launchIssue,
      functional: {status:'invalid', passed:0, total:0, issue:launchIssue} };
    for (const task of tasks) {
      task.replay = {status:'invalid', frames:[], issue:launchIssue};
      task.finding = taskFinding(task);
    }
    return;
  }
  try {
    for (const task of tasks) {
      const page = await replayPage(browser, taskModule(task));
      try {
        task.replay = await replayTask(page, task);
        task.finding = taskFinding(task);
      } finally {
        await page.close();
      }
    }
    for (const design of designs) {
      const page = await replayPage(browser, moduleSource(design));
      try {
        design.replay = await replayDesign(page, design, snapshot.inputProbes![design.screen]!.effects!);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
