import type { Page } from 'playwright';
import { interactionFailure, replaceFocusedNumber } from '../screen/input-gesture.ts';
import type { ConfirmedTask, TaskDesign, TaskFrame, TaskReading, TaskReplay } from '../screen/task-design.ts';

// Stable field slots are local to this component. The source graph may also
// contain unrelated controls and outputs at non-contiguous positions.
function reference(study: ConfirmedTask, i: number) {
  if (study.kind === 'sum') {
    const step = study.steps[i];
    const slot = study.fields.findIndex(field => field.node === step.source);
    const expected: TaskReading = {inputs:step.values.map(String), result:step.output, notice:null,
      focus:step.focus === null ? null : study.fields.findIndex(f => f.node === step.focus)};
    return {slot, expected, action:i ? `숫자 ${slot+1}에 ${step.values[slot]} 입력` : '시작 상태'};
  }
  const step = study.steps[i];
  const slot = step.source ?? -1;
  const expected: TaskReading = {inputs:step.checked, result:step.count, notice:step.notice, focus:step.focus};
  return {slot, expected, action:i ? `항목 ${slot+1} ${step.checked[slot] ? '선택' : '해제'}` : '시작 상태'};
}

function observeTask(): TaskReading | undefined {
  const form = document.querySelector('fieldset');
  if (!form) return;
  const inputs = [...form.querySelectorAll('input')];
  const outputs = [...form.querySelectorAll('output')];
  if (!outputs.length || outputs.length>2 || [...inputs,...outputs].some(el => !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))) return;
  const active = document.activeElement;
  const focus = active === document.body ? null : active?.id === 'reset' ? -1 : inputs.findIndex(el => el === active);
  if (focus === -1 && active?.id !== 'reset') return;
  return {inputs:inputs.map(el => el.type === 'checkbox' ? el.checked : el.value),
    result:outputs[0].innerText.trim(), notice:outputs[1]?.innerText.trim() ?? null, focus};
}

export async function replayTask(page: Page, design: TaskDesign): Promise<TaskReplay> {
  const {study} = design;
  const frames: TaskFrame[] = [];
  function invalid(issue: string): TaskReplay { return {status:'invalid', frames, issue}; }
  try {
    await page.evaluate(async ({id,url}) => {
      // This is the per-run browser module, not an importable Node file.
      const module = await import(url);
      const demo = module[id]();
      const button = document.createElement('button');
      button.id = 'reset';
      button.textContent = '초기화';
      button.onclick = demo.reset;
      document.body.append(demo.element, button);
    }, {id:design.id, url:'/component.js'});
  } catch (error) {
    if (!(error instanceof Error) || !error.message.startsWith('page.evaluate:')) throw error;
    return invalid('생성한 모듈을 열 수 없었습니다.');
  }
  const inputs = await page.$$('fieldset input');
  let active = -1;
  async function moveTo(slot: number) {
    const key = active < slot ? 'Tab' : 'Shift+Tab';
    for (let i = 0; i < Math.abs(slot-active); i++) await page.keyboard.press(key);
    active = slot;
    return slot === inputs.length ? page.locator('#reset').evaluate(el => document.activeElement === el)
      : inputs[slot].evaluate(el => el.matches(':focus:enabled'));
  }
  async function edit(slot: number, value: boolean | string) {
    if (!await moveTo(slot)) return false;
    if (typeof value === 'string') return replaceFocusedNumber(page, Number(value), inputs[slot]);
    await page.keyboard.press('Space');
    return true;
  }
  try {
    const initial = reference(study,0).expected;
    if (inputs.length !== initial.inputs.length) return invalid('원본과 입력란 개수가 달라 같은 순서로 조작할 수 없습니다.');
    const fields = await page.locator('fieldset input').evaluateAll(els => els.map(el => {
      const input = el as HTMLInputElement;
      return {type:input.type, min:input.min, max:input.max, step:input.step, named:!!input.labels?.[0]?.innerText.trim()};
    }));
    if (fields.some((el,i) => {
      if (!el.named) return true;
      if (study.kind==='selection') return el.type!=='checkbox';
      const {min,max,step}=study.fields[i];
      return el.type!=='number' || el.min!==String(min??'') || el.max!==String(max??'') || el.step!==String(step??1);
    })) return invalid('입력 종류, 이름, 범위 또는 간격이 원본과 대응하지 않습니다.');
    // The final reset is a separate guard. A successful reset must never
    // conceal a failure to undo the same edits in reverse order.
    for (let i = 0; i <= study.steps.length; i++) {
      const reset = i === study.steps.length;
      const {slot,action,expected} = reset ? {slot:-1, action:'설계안 초기화', expected:{...initial,focus:-1}} : reference(study,i);
      const frame: TaskFrame = {action, expected, differences:[]};
      frames.push(frame);
      if (reset) {
        const first = reference(study,1);
        if (!await edit(first.slot,first.expected.inputs[first.slot])) return invalid('초기화 전의 입력을 실행하지 못했습니다.');
        const before = await page.evaluate(observeTask);
        if (!before || before.inputs[first.slot] !== first.expected.inputs[first.slot] ||
            before.result!==first.expected.result || before.notice!==first.expected.notice)
          return invalid('초기화 전에 바뀐 값과 결과를 확인하지 못했습니다.');
        if (!await moveTo(inputs.length)) return invalid('키보드로 초기화 버튼에 도달하지 못했습니다.');
        await page.keyboard.press('Enter');
      } else if (i && !await edit(slot,expected.inputs[slot])) {
        return invalid(`‘${action}’ 단계에서 키보드로 조작할 수 없었습니다.`);
      }
      const actual = await page.evaluate(observeTask);
      if (!actual) return invalid(`‘${action}’ 단계의 결과나 초점을 확인하지 못했습니다.`);
      frame.actual = actual;
      if (actual.inputs.length !== expected.inputs.length || actual.inputs.some((value,j) => value !== expected.inputs[j]))
        frame.differences.push(study.kind === 'sum' ? '입력값' : '선택 상태');
      if (actual.result !== expected.result) frame.differences.push(study.kind === 'sum' ? '합계' : '선택 개수');
      if (actual.notice !== expected.notice) frame.differences.push('안내 문구');
      if (actual.focus !== expected.focus) frame.differences.push('키보드 초점');
      if (await page.locator('fieldset input:invalid,fieldset input[aria-invalid=true]').count()) frame.differences.push('유효한 값에 오류 표시');
      if (frame.differences.length) return {status:'mismatch', frames, first:i,
        issue:`‘${action}’ 단계에서 ${frame.differences.join('·')} 불일치`};
    }
    return {status:'match', frames};
  } catch (error) {
    if (!interactionFailure(error)) throw error;
    return invalid('검사 중 입력란이 사라졌거나 조작할 수 없었습니다.');
  } finally {
    await Promise.all(inputs.map(input => input.dispose()));
  }
}
