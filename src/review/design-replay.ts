import { errors, type Browser } from 'playwright';
import type { InputCompositionProps } from '../../system/input-composition.ts';
import { compositionExample, moduleSource, type CompositionExample } from '../screen/composition-sheet.ts';
import type { DesignReplay, InputDesign } from '../screen/input-design.ts';
import type { InputEffects } from '../screen/input-checks.ts';
import type { Snapshot } from '../screen/observe-screen.ts';
import { launchIssue, launchReplay, replayPage } from './behavior-browser.ts';

// The browser executes the downloadable ES module. The caller supplies the
// same illustrative values as the board, never the site's formulas or scripts.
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
  function observe() {
    const state: Record<string, string> = {};
    for (const wrapper of element.querySelectorAll<HTMLElement>('[data-field]')) {
      const inputs = wrapper.querySelectorAll('input');
      state[wrapper.dataset.field!] = Array.from(inputs, input => input.value).join('/');
    }
    for (const wrapper of element.querySelectorAll<HTMLElement>('[data-result]')) {
      const surface = wrapper.querySelector<HTMLElement>('.demo-surface');
      // The illustrative caption changes even if the underlying drawing is stuck.
      state[wrapper.dataset.result!] = surface ? JSON.stringify([
        surface.style.cssText, surface.querySelector('path')?.getAttribute('d'),
        surface.querySelector('canvas')?.toDataURL(),
      ]) : wrapper.querySelector('output,pre')?.textContent ?? '';
    }
    return state;
  }
  const initial = observe();
  let previous = initial;
  return (source?: string) => {
    const values = observe();
    const changed = Object.keys(initial).filter(key => values[key] !== initial[key]);
    const repeated = changed.some(key => values[key] === previous[key]);
    if (source) previous = values;
    const fields = Array.from(element.querySelectorAll('input'));
    return {
      changed, repeated,
      focused: source ? document.activeElement?.closest<HTMLElement>('[data-field]')?.dataset.field === source
        : document.activeElement === button,
      paired: fields.every(input => input.value === input.closest('[data-field]')!.querySelector('input')!.value),
    };
  };
}

/** Compare to probe nodes independently of the definition used by the exporter. */
export async function replayDesign(browser: Browser, design: InputDesign, effects: InputEffects): Promise<DesignReplay> {
  const page = await replayPage(browser, moduleSource(design));
  const steps: DesignReplay['steps'] = [];
  try {
    const inspect = await page.evaluateHandle(mount, {
      url: '/component.js', projection: '/projection.js', id: design.id, example: compositionExample(design),
    });
    const indices = new Map(design.evidence.map(e => [e.id, e.node]));
    for (const { id, node, check } of design.evidence) {
      const { affects: expected, kind } = effects.nodes[node];
      if (!expected.length) continue;
      const controls: ('number' | 'slider')[] = check !== undefined ? ['slider', 'number'] : [kind === 'slider' ? 'slider' : 'number'];
      for (const control of controls) {
        const field = page.locator(`[data-field="${id}"] input[type="${control === 'slider' ? 'range' : 'number'}"]`);
        for (const trial of [1, 2]) {
          if (control === 'slider') await field.press(trial === 1 ? 'End' : 'Home');
          else await field.fill(trial === 1 ? '71' : '39');
          const after = await inspect.evaluate((read, key) => read(key), id);
          const changed = after.changed.filter(key => key !== id).map(key => indices.get(key)!);
          let issue = !after.focused ? '편집한 입력에서 초점이 벗어났습니다.'
            : !after.changed.includes(id) || !after.paired ? '입력값이 바뀌지 않았거나 두 조절 값이 다릅니다.'
            : changed.length !== expected.length || expected.some(key => !changed.includes(key)) ? '반응한 위치가 다릅니다.'
            : trial === 2 && after.repeated ? '서로 다른 입력에 같은 결과가 나왔습니다.' : undefined;
          if (!issue) {
            await page.locator('#reset').click();
            const reset = await inspect.evaluate(read => read());
            if (reset.changed.length) issue = '초기화 뒤에도 값이나 결과가 남았습니다.';
            else if (!reset.focused) issue = '초기화 버튼에서 초점이 벗어났습니다.';
          }
          steps.push({ source: node, control, trial, expected, changed, issue });
          if (issue) return { status: 'mismatch', steps, issue };
        }
      }
    }
    return { status: 'match', steps };
  } catch (error) {
    if (error instanceof errors.TimeoutError) return { status: 'mismatch', steps, issue: '입력 또는 초기화 버튼을 조작할 수 없습니다.' };
    if (!(error instanceof Error) || !error.message.startsWith('page.evaluateHandle:')) throw error;
    return { status: 'invalid', steps, issue: '설계안 모듈을 불러오지 못해 대조하지 않았습니다.' };
  } finally {
    await page.close();
  }
}

export async function replayDesigns(snapshot: Snapshot, designs: InputDesign[]) {
  if (!designs.length) return;
  const browser = await launchReplay();
  try {
    for (const design of designs) {
      design.replay = browser ? await replayDesign(browser, design, snapshot.inputProbes![design.screen]!.effects!)
        : { status: 'invalid', steps: [], issue: launchIssue };
    }
  } finally {
    await browser?.close();
  }
}
