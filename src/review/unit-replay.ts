import { errors, type Page } from 'playwright';
import type { DesignReplay, FunctionalReplay, InputDesign, ReplayStep } from '../screen/input-design.ts';
import { unitLabel, type ConfirmedUnits } from '../screen/unit-rules.ts';
import { replayRecovery } from './unit-recovery-replay.ts';

// Check the exported module as a consumer would. In particular, never use
// the generated conversion function to calculate the expected values here.
export async function replayUnits(page: Page, design: InputDesign, study: ConfirmedUnits): Promise<DesignReplay> {
  const {fields, trials} = study;
  const functional: FunctionalReplay = {status:'match', passed:0, total:trials.length};
  const steps: ReplayStep[] = [];
  function sameBound(rendered: string, observed: number | undefined) {
    if (observed === undefined) return rendered === '';
    // Allow only floating-point roundoff, not a missing or relaxed bound.
    return rendered !== '' && Math.abs(Number(rendered) - observed) <= 8 * Number.EPSILON * Math.abs(observed);
  }
  const fail = (issue: string) => {
    functional.status = 'mismatch';
    functional.issue ??= issue;
  };
  const mismatch = (step: ReplayStep, issue: string): DesignReplay => {
    step.issue = issue;
    fail(issue);
    return {status:'mismatch', issue, steps, functional};
  };
  try {
    const metadata = await page.evaluate(async ({url, id, label}) => {
      const module = await import(url);
      const {element, reset}: {element:HTMLFieldSetElement; reset():void} = module[id]({label});
      const button = document.createElement('button');
      button.id = 'reset';
      button.textContent = '초기화';
      button.onclick = reset;
      document.body.append(element, button);
      return Array.from(element.querySelectorAll('input'), el => ({
        id: el.closest<HTMLElement>('[data-field]')?.dataset.field, label: el.labels?.[0]?.textContent,
        type: el.type, min: el.min, max: el.max, step: el.step, value: el.value,
      }));
    }, {url:'/component.js', id:design.id, label:design.label});
    if (metadata.length !== fields.length || fields.some(({node}, i) => metadata[i].id !== `input${node + 1}`)) {
      fail('원본과 입력 위치를 대응시킬 수 없습니다.');
      return {status:'mismatch', issue:functional.issue, steps, functional};
    }
    for (const [i, field] of fields.entries()) {
      const input = metadata[i];
      // An omitted HTML step imposes a grid of 1, even on decimal conversions.
      if (input.type !== 'number' || input.label !== unitLabel(field.unit) || !sameBound(input.min, field.min) ||
          !sameBound(input.max, field.max) || input.step !== String(field.step ?? 'any')) {
        fail(`${field.node+1}번의 단위·범위·간격이 원본 기록과 다릅니다.`);
      }
      if (input.value !== '') fail(`${field.node+1}번이 빈 상태로 시작하지 않았습니다.`);
    }
    const empty = fields.map(() => '');
    const inputs = page.locator('[data-field] input');
    let previous = metadata.map(input => input.value);
    let reference = empty;
    for (const [i, {node}] of fields.entries()) {
      const cases = trials.filter(t => t.source === node);
      const actions = [
        ...cases.map(({input, outputs}, j) => ({phase: j ? 'again' as const : 'edit' as const, input:String(input), outputs})),
        {phase:'return' as const, input:'', outputs:empty},
        {phase:'beforeReset' as const, input:String(cases[0].input), outputs:cases[0].outputs},
        {phase:'reset' as const, input:'', outputs:empty},
      ];
      for (const {phase, input, outputs} of actions) {
        const expected = fields.filter((f,k) => f.node !== node && outputs[k] !== reference[k]).map(f => f.node);
        const step: ReplayStep = {source:node, control:'number', phase, expected, changed:[]};
        steps.push(step);
        if (phase === 'reset') await page.locator('#reset').click();
        else await inputs.nth(i).fill(input);
        const {values, focused, invalid} = await inputs.evaluateAll((els, {i, reset}) => ({
          values: els.map(el => (el as HTMLInputElement).value),
          focused: document.activeElement === (reset ? document.getElementById('reset') : els[i]),
          invalid: els.some(el => !(el as HTMLInputElement).validity.valid || el.getAttribute('aria-invalid') === 'true'),
        }), {i, reset:phase === 'reset'});
        step.changed = fields.filter((f,k) => f.node !== node && values[k] !== previous[k]).map(f => f.node);
        const wrong = outputs.findIndex((want, k) => values[k] !== want);
        if (wrong >= 0) {
          fail('환산 결과 또는 소수 자릿수가 원본 기록과 다릅니다.');
          functional.first ??= {source:node, target:fields[wrong].node, input, expected:outputs[wrong], actual:values[wrong] ?? ''};
        } else if (invalid) fail('원본에서 처리한 값을 설계안이 거절했습니다.');
        else if (phase === 'edit' || phase === 'again') functional.passed++;
        if (!focused) return mismatch(step, '입력 또는 초기화 버튼에서 초점이 벗어났습니다.');
        if ((phase === 'return' || phase === 'reset') && wrong >= 0) {
          step.remaining = fields.filter((_,k) => values[k] !== '').map(f => f.node);
          return mismatch(step, phase === 'return' ? '입력을 비워도 다른 값이 남았습니다.' : '초기화 뒤에도 값이 남았습니다.');
        }
        if (expected.length !== step.changed.length || expected.some(key => !step.changed.includes(key))) {
          return mismatch(step, '반응한 위치가 원본과 다릅니다.');
        }
        previous = values;
        reference = outputs;
      }
    }
    return {status:'match', steps, functional, recovery: await replayRecovery(page, study)};
  } catch (error) {
    if (error instanceof errors.TimeoutError) {
      const issue = '입력 또는 초기화 버튼을 조작할 수 없어 검사를 멈췄습니다.';
      return {status:'invalid', issue, steps, functional:{...functional, status:'invalid', issue}};
    }
    if (!(error instanceof Error) || !error.message.startsWith('page.evaluate:')) throw error;
    const issue = '단위 변환 모듈을 불러오지 못해 대조하지 않았습니다.';
    return {status:'invalid', issue, steps, functional:{...functional, status:'invalid', issue}};
  }
}
