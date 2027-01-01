import type { InputDesign, DesignReplay } from './input-design.ts';
import type { TaskDesign, TaskReading } from './task-design.ts';

export type Finding = {
  outcome: 'changed' | 'preserved' | 'withheld';
  title: string;
  source: string;
  proposal: string;
  evidence: string;
};

/** A difference is not a fix unless the complete correction and the ordinary arithmetic both passed. */
export function unitFinding(design: InputDesign, replay: DesignReplay): Finding {
  const {recovery, functional} = replay;
  const fields = design.conversion!.fields;
  const ordinary = `정상 환산 ${functional.passed}/${functional.total}건 일치`;
  if (functional.status==='match' && recovery?.status==='unverified' && !recovery.cases.length) {
    return {outcome:'preserved', title:'정상 환산만 확인했습니다.', source:ordinary,
      proposal:'입력한 값에 맞춰 다른 단위의 값을 갱신합니다.',
      evidence:recovery.issue ?? '오류를 시험할 수 있는 범위나 간격은 확인하지 못했습니다.'};
  }
  if (!recovery || replay.status !== 'match' || functional.status !== 'match' ||
      recovery.status === 'mismatch' || recovery.status === 'invalid' || recovery.status === 'unverified') {
    const failure = recovery?.cases.find(c => c.status === 'mismatch' || c.status === 'invalid');
    const reason = failure?.steps.find(step => step.status === 'mismatch')?.reason ?? failure?.issue ?? recovery?.issue;
    return {outcome:'withheld', title:'오류 복구를 확인하지 못했습니다.', source:ordinary,
      proposal:replay.issue ?? functional.issue ?? reason ?? '같은 조건으로 다시 확인해야 합니다.',
      evidence:'복구를 확인하지 못한 경우에는 개선으로 집계하지 않습니다.'};
  }
  const different = recovery.cases.find(c => c.status === 'intentional');
  if (!different) return {outcome:'preserved', title:'입력 오류와 복구 동작을 유지했습니다.',
    source:'원본에서 확인한 값과 초점, 오류 안내의 연결 상태를 비교했습니다.',
    proposal:'정상 입력으로 고치면 같은 칸에서 편집을 이어갈 수 있습니다.',
    evidence:`${ordinary} · 오류와 복구 ${recovery.cases.length}건 일치`};
  const {plan,steps} = different;
  const slot = fields.findIndex(field => field.id === `input${plan.source + 1}`);
  const original = steps[2].original!, actual = steps[2].actual!, fixed = steps[3].actual!;
  const peer = fields.findIndex((_, i) => i !== slot && original.values[i] !== actual.values[i] &&
    original.values[i] !== '?' && original.values[i] !== '');
  const target = peer >= 0 ? peer : slot === 0 ? 1 : 0;
  const input = fields[slot].label, output = fields[target].label;
  const missing = !original.described.includes(plan.source);
  const source = `${input}에 ${plan.inputs[1]} 입력 · ` + (peer >= 0 ? `${output}에 ${original.values[peer]} 표시` :
    missing ? '입력란에 연결된 오류 안내 없음' : original.focus !== plan.source ? '편집 중인 칸에서 초점이 벗어남' :
    '오류가 난 동안의 표시 방식이 설계안과 다름');
  return {outcome:'changed', title:peer >= 0 ? '잘못된 입력을 새 환산 결과로 보여 주지 않습니다.' :
    missing ? '오류가 난 칸에 수정 방법을 연결했습니다.' : '잘못 입력했을 때 이전 결과를 구별해 표시합니다.',
    source, proposal:`${output}의 ${actual.values[target]}은 이전 결과라고 알리고, ${input}에서 바로 고칠 수 있게 했습니다.`,
    evidence:`${plan.inputs.join(' → ')} 순서로 입력 · ${output} ${fixed.values[target]} 확인 · 오류 해제 · 초점 유지`};
}

export function taskReading(reading:TaskReading) {
  const numeric = typeof reading.inputs[0] === 'string';
  const values = numeric ? reading.inputs.join(' + ') : reading.inputs.flatMap((v,i) => v ? [i+1] : []).join(', ');
  const label = numeric ? values : values ? `항목 ${values} 선택` : '선택 없음';
  return `${label} → ${reading.result}${reading.notice === null ? '' : ` · ${reading.notice}`}`;
}

export function taskFinding({label, replay, study}: TaskDesign): Finding {
  if (replay?.status !== 'match') {
    const step = replay?.first === undefined ? undefined : replay.frames[replay.first];
    return {outcome:'withheld', title:`${label} · ${replay?.status === 'mismatch' ? '동작 불일치' : '검사 불가'}`,
      source:step ? taskReading(step.expected) : '원본의 조작 순서와 결과를 기록했습니다.',
      proposal:step?.actual ? taskReading(step.actual) : '같은 조건으로 검사를 끝내지 못했습니다.',
      evidence:replay?.issue ?? '검사를 마칠 때까지 내보내지 않습니다.'};
  }
  const sum = study.kind === 'sum';
  const size = sum ? study.fields.length : study.boxes.length;
  const full = replay.frames[size];
  const next = replay.frames[size + 1];
  return {outcome:'preserved', title:sum ? '입력 순서를 뒤집어도 합계가 원본과 같습니다.' :
      study.noticeBox ? '한 항목을 해제하면 개수와 안내가 함께 바뀝니다.' : '한 항목을 해제해도 나머지는 선택된 상태로 남습니다.',
    source:`${taskReading(full.expected)} → ${next.action} 후 ${next.expected.result}${next.expected.notice ? ` · ${next.expected.notice}` : ''}`,
    proposal:`${taskReading(next.actual!)} · ${sum ? '다른 칸의 값 유지' : '나머지 선택 유지'}`,
    evidence:`두 순서로 ${study.steps.length}단계 대조 · ${sum ? '입력란' : '조작한 항목'}에 초점 유지 · 초기화 별도 확인`};
}

export function findingHTML(finding: Finding) {
  const escape = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const label = {changed:'바꾼 동작',preserved:'유지한 동작',withheld:'확인하지 못한 동작'}[finding.outcome];
  return `<section class="task-finding" data-outcome="${finding.outcome}" aria-label="${label}">
    <strong>${label} · ${escape(finding.title)}</strong>
    <dl><dt>원본</dt><dd>${escape(finding.source)}</dd><dt>설계안</dt><dd>${escape(finding.proposal)}</dd>
    <dt>검사 결과</dt><dd>${escape(finding.evidence)}</dd></dl></section>`;
}
