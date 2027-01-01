import type { Page } from 'playwright';
import { interactionFailure, replaceFocusedNumber } from '../screen/input-gesture.ts';
import {
  recoveryPlans, unitAnswers, type RecoveryCase, type RecoveryPlan, type RecoveryResult,
  type RecoveryStatus, type RecoveryStep, type UnitFrame, type UnitRecording,
} from '../screen/unit-recovery.ts';
import type { ConfirmedUnits } from '../screen/unit-rules.ts';

const unavailable = {
  unreachable: '원본 입력란을 조작할 수 없었습니다.',
  incomplete: '원본에서 필요한 값을 모두 확인하지 못했습니다.',
  unstable: '원본의 값이나 오류 안내가 안정되지 않았습니다.',
  interrupted: '조작 중 원본의 입력란이나 초점이 바뀌었습니다.',
  limit: '한 화면에서 검사할 수 있는 횟수를 넘었습니다.',
};

type Proposal = { frame: UnitFrame; message: boolean; explainsPrevious: boolean };

// Read the public DOM of the exported component, not its internal state or callbacks.
function readProposal(nodes: number[]): Proposal | undefined {
  const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('[data-field] input'));
  if (nodes.length !== inputs.length || inputs.some((input, i) =>
    input.closest<HTMLElement>('[data-field]')?.dataset.field !== `input${nodes[i] + 1}`)) return;
  const invalid: number[] = [], described: number[] = [];
  const error = document.querySelector<HTMLElement>('.ds-composition-error');
  const message = error?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ? error.innerText.trim() : '';
  let focus: UnitFrame['focus'] = document.activeElement === document.body ? null : 'outside';
  for (const [i, input] of inputs.entries()) {
    if (document.activeElement === input) focus = nodes[i];
    if (!input.validity.valid || input.ariaInvalid === 'true') invalid.push(nodes[i]);
    if (input.ariaInvalid !== 'true' || !message || !error?.id) continue;
    const refs = [input.getAttribute('aria-describedby'), input.getAttribute('aria-errormessage')];
    if (refs.some(ref => ref?.split(/\s+/).includes(error.id)) && document.getElementById(error.id) === error)
      described.push(nodes[i]);
  }
  const frame: UnitFrame = { values: inputs.map(el => el.value), focus, invalid, described };
  return { frame, message: !!message, explainsPrevious: message.includes('이전 결과') };
}

function grade(study: ConfirmedUnits, plan: RecoveryPlan, index: number, original: UnitFrame,
    proposal: Proposal): RecoveryStep {
  const { frame: actual } = proposal;
  const { source, inputs } = plan;
  const fail = (reason: string): RecoveryStep => ({ original, actual, status: 'mismatch', reason });
  if (actual.focus !== source) return fail('설계안에서 편집 중인 입력란을 벗어났습니다.');
  if (index === 2) {
    const last = unitAnswers(study, source, inputs[0]);
    if (actual.values.some((v, i) => v !== (study.fields[i].node === source ? String(inputs[1]) : last[i])))
      return fail('잘못 입력한 값이나 마지막으로 확인한 결과가 바뀌었습니다.');
    if (actual.invalid.length !== 1 || actual.invalid[0] !== source || actual.described.length !== 1 || actual.described[0] !== source)
      return fail('오류가 난 입력란에 보이는 수정 안내가 연결되지 않았습니다.');
    if (!proposal.explainsPrevious) return fail('다른 칸의 숫자가 이전 결과라는 안내가 없습니다.');
    if (original.focus !== source || original.values.some((v, i) => v !== actual.values[i]) ||
        original.invalid.length !== 1 || original.invalid[0] !== source || original.described[0] !== source)
      return { original, actual, status: 'intentional', reason: '잘못된 값으로 다시 계산하지 않고, 이전 결과라는 안내를 오류가 난 칸에 연결합니다.' };
  } else {
    const expected = index === 0 ? study.fields.map(() => '') : unitAnswers(study, source, inputs[index - 1]);
    if (actual.values.some((v, i) => v !== expected[i]))
      return fail(index === 3 ? '입력을 고쳤지만 새 환산 결과가 표시되지 않았습니다.' : '설계안의 값 또는 표시 자릿수가 다릅니다.');
    if (actual.invalid.length || proposal.message) return fail('설계안에서 유효한 값에 오류가 남아 있습니다.');
    if (original.values.some((v, i) => v !== expected[i]) || original.invalid.length)
      return fail('원본의 값이나 오류 상태가 정상 환산 검사와 달라 적용을 보류합니다.');
    if (original.focus !== source) return fail('원본과 설계안의 초점 위치가 다릅니다.');
  }
  return { original, actual, status: 'match' };
}

function outcome(items: {status: RecoveryStatus}[]): RecoveryStatus {
  for (const status of ['mismatch', 'invalid', 'unverified', 'intentional'] as const)
    if (items.some(item => item.status === status)) return status;
  return 'match';
}

async function replayCase(page: Page, study: ConfirmedUnits, recording: UnitRecording): Promise<RecoveryCase> {
  const { plan, frames, issue } = recording;
  const steps: RecoveryStep[] = [];
  function interrupted(reason: string): RecoveryCase {
    for (let i = steps.length; i < frames.length; i++) steps.push({ original: frames[i], status: 'invalid' });
    return { plan, steps, status: steps.some(step => step.status === 'mismatch') ? 'mismatch' : 'invalid', issue: reason };
  }
  if (issue) return interrupted(unavailable[issue]);
  const nodes = study.fields.map(f => f.node);
  const index = nodes.indexOf(plan.source);
  try {
    // Reach the editor by keyboard. A locator.fill() here would conceal a lost focus.
    await page.locator('#reset').press('Enter');
    for (let i = nodes.length; i > index; i--) await page.keyboard.press('Shift+Tab');
    const control = await page.locator('[data-field] input').nth(index).elementHandle();
    try {
      for (const [i, original] of frames.entries()) {
        if (i && !await replaceFocusedNumber(page, plan.inputs[i - 1], control))
          return interrupted('편집 중 초점이 이동했거나 입력할 수 없어 나머지 단계를 실행하지 않았습니다.');
        const proposal = await page.evaluate(readProposal, nodes);
        if (!proposal) return interrupted('설계안의 입력 위치를 원본과 대응시킬 수 없습니다.');
        steps.push(grade(study, plan, i, original, proposal));
      }
    } finally {
      await control.dispose();
    }
  } catch (error) {
    if (!interactionFailure(error)) throw error;
    return interrupted('설계안의 입력란을 조작하지 못했습니다.');
  }
  return { plan, steps, status: outcome(steps) };
}

export async function replayRecovery(page: Page, study: ConfirmedUnits): Promise<RecoveryResult> {
  const cases: RecoveryCase[] = [];
  if (!study.recovery) {
    for (const plan of recoveryPlans(study.fields)) cases.push({ plan, status: 'unverified', steps: [] });
    return { status: 'unverified', cases, issue: '이전 관찰에는 오류와 복구 과정이 없습니다. 원본을 다시 조사해야 합니다.' };
  }
  if (!study.recovery.length) return { status: 'unverified', cases, issue: '시험할 수 있는 입력 범위나 간격이 없어 정상 환산만 비교했습니다.' };
  for (const recording of study.recovery) cases.push(await replayCase(page, study, recording));
  return { status: outcome(cases), cases };
}
