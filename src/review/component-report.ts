import { readFileSync } from 'node:fs';
import { brandReview } from './brand.ts';
import type { CheckAction, CheckAssertion, CheckFrame, CheckStep, ComponentCheck, ComponentRun } from './component-check.ts';

type CheckCase = ComponentCheck['cases'][number];
type RunCase = ComponentRun['cases'][number];
type StepRef = { caseIndex: number; stepIndex: number; checkCase: CheckCase; runCase?: RunCase; step: CheckStep; frame?: CheckFrame; previous?: CheckFrame };

const escape = (value: unknown) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const value = (input: unknown) => typeof input === 'boolean' ? (input ? '예' : '아니요') : typeof input === 'string' ? (input === '' ? '(빈 값)' : input) : '관찰되지 않음';
const status = (frame: { status?: string } | undefined) => frame?.status === 'match' ? '자동 일치' : frame?.status === 'mismatch' ? '자동 불일치' : '실행 무효';
const statusClass = (frame: { status?: string } | undefined) => frame?.status === 'match' ? 'match' : frame?.status === 'mismatch' ? 'mismatch' : 'invalid';
function stepId(ref: StepRef) {
  const safeCaseId = /^[a-z][a-z0-9-]*$/.test(ref.checkCase.id) ? ref.checkCase.id : String(ref.caseIndex + 1);
  return `case-${safeCaseId}-step-${ref.stepIndex + 1}`;
}
const target = (target: CheckAssertion['target']) => target.name ? `${target.name} (${target.role})` : `${target.role} 영역`;
const properties: Record<CheckAssertion['property'], string> = {
  value: '값', text: '문구', description: '설명', visible: '표시', focused: '초점', checked: '체크',
  selected: '선택', pressed: '누름', expanded: '펼침', disabled: '비활성', invalid: '잘못된 입력', valid: '유효한 입력',
};

function action(action: CheckAction | undefined) {
  if (!action) return '첫 화면을 그대로 확인';
  if (action.kind === 'fill') return `${target(action.target)}에 ${value(action.value)} 입력`;
  if (action.kind === 'click') return `${target(action.target)} 누르기`;
  return `${action.target ? `${target(action.target)}에서 ` : ''}${action.key} 키 누르기`;
}

// Image attributes never contain source-controlled URLs or markup. A screenshot
// must be a base64 PNG with the PNG header, IHDR and final IEND chunk.
function pngDataUrl(image: unknown): image is string {
  if (typeof image !== 'string' || !/^data:image\/png;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(image)) return false;
  const bytes = Buffer.from(image.slice('data:image/png;base64,'.length), 'base64');
  if (bytes.length < 57 || !bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
      bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii', 12, 16) !== 'IHDR' ||
      bytes.readUInt32BE(16) === 0 || bytes.readUInt32BE(20) === 0) return false;
  let offset = 8;
  let imageData = false;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    if (length > bytes.length - offset - 12) return false;
    const chunk = bytes.toString('ascii', offset + 4, offset + 8);
    if (chunk === 'IDAT') imageData = true;
    offset += length + 12;
    if (chunk === 'IEND') return length === 0 && imageData && offset === bytes.length &&
      bytes.subarray(-4).equals(Buffer.from('ae426082', 'hex'));
  }
  return false;
}

function image(frame: CheckFrame | undefined, description: string) {
  const src = frame?.image;
  return pngDataUrl(src)
    ? `<img src="${src}" alt="${escape(description)}" loading="eager">`
    : '<p class="no-image">이 단계의 화면 사진이 없습니다. 아래 실행 내용과 관찰값으로 확인해 주세요.</p>';
}

function readings(ref: StepRef, frame: CheckFrame | undefined) {
  return `<ul class="readings">${ref.step.expect.map((assertion, index) => {
    const reading = Array.isArray(frame?.readings) ? frame.readings[index] : undefined;
    const actual = reading && (typeof reading.actual === 'string' || typeof reading.actual === 'boolean') ? value(reading.actual) : '관찰되지 않음';
    return `<li><strong>${escape(target(assertion.target))} · ${escape(properties[assertion.property])}</strong><span>기대: ${escape(value(assertion.expected))}</span><span>실제: ${escape(actual)}</span>${reading?.issue ? `<span class="issue">이유: ${escape(reading.issue)}</span>` : ''}</li>`;
  }).join('')}</ul>${frame?.issue ? `<p class="issue">실행 기록: ${escape(frame.issue)}</p>` : ''}`;
}

function comparison(ref: StepRef) {
  const previous = ref.previous?.status;
  const current = ref.frame?.status;
  if (current !== 'match' && current !== 'mismatch') return '<span class="signal invalid">실행 무효 · 결과 판단 불가</span>';
  if (previous === 'match' && current === 'mismatch') return '<span class="signal mismatch">퇴행 · 이전에 일치하던 단계가 불일치</span>';
  if (previous === 'mismatch' && current === 'match') return '<span class="signal match">자동 결과 개선 · 사용자 판단은 아직 필요</span>';
  if (previous === 'invalid') return '<span class="signal invalid">이전 실행 무효 · 개선 여부 판단 불가</span>';
  if (ref.checkCase.kind === 'guard' && current === 'mismatch') return '<span class="signal mismatch">유지 조건 실패</span>';
  return '';
}

function sameStep(previous: ComponentRun | undefined, checkCase: CheckCase, step: CheckStep, index: number) {
  const oldCase = previous?.check?.cases?.find(item => item.id === checkCase.id && item.kind === checkCase.kind);
  const oldStep = oldCase?.steps?.[index];
  return oldStep && JSON.stringify(oldStep) === JSON.stringify(step)
    ? previous?.cases?.find(item => item.id === checkCase.id)?.frames?.[index] : undefined;
}

function refs(run: ComponentRun, baseline?: ComponentRun): StepRef[] {
  return run.check.cases.flatMap((checkCase, caseIndex) => {
    const runCase = run.cases?.find(item => item.id === checkCase.id);
    return checkCase.steps.map((step, stepIndex) => ({
      caseIndex, stepIndex, checkCase, runCase, step,
      frame: runCase?.frames?.[stepIndex], previous: sameStep(baseline, checkCase, step, stepIndex),
    }));
  });
}

function screenshotPanel(ref: StepRef, frame: CheckFrame | undefined, label: string, revision: string) {
  return `<div class="screen-panel"><h3>${escape(label)} <small>${escape(revision)}</small></h3>
    <div class="screen">${image(frame, `${label}, ${ref.checkCase.title}, ${ref.step.label}: ${status(frame)}. 실제 관찰값은 사진 아래에 텍스트로 제공됩니다.`)}</div>
    <p><span class="signal ${statusClass(frame)}">${status(frame)}</span></p>
    ${readings(ref, frame)}</div>`;
}

function hero(ref: StepRef, run: ComponentRun, baseline?: ComponentRun) {
  const prior = ref.previous && baseline;
  return `<section class="focus" aria-labelledby="focus-title">
    <div class="section-heading"><div><p class="eyebrow">지금 확인할 한 장면 · ${ref.checkCase.kind === 'change' ? '수정 확인' : '유지 확인'}</p>
      <h2 id="focus-title">${escape(ref.checkCase.title)} <span>— ${escape(ref.step.label)}</span></h2></div>
      <a href="#${stepId(ref)}">전체 단계에서 보기</a></div>
    <p class="condition"><strong>확인 조건</strong> ${escape(run.check.width)}px 화면 · ${ref.checkCase.kind === 'change' ? '수정할 동작' : '변경하면 안 되는 동작'} · ${escape(ref.checkCase.title)} <code>(${escape(ref.checkCase.id)} / ${ref.stepIndex + 1}단계)</code></p>
    <p class="action"><strong>한 일</strong> ${escape(action(ref.step.action))}</p>
    <div class="screens ${prior ? 'has-before' : ''}">
      ${prior ? screenshotPanel(ref, ref.previous, '이전 제안', prior.revision) : ''}
      ${screenshotPanel(ref, ref.frame, '현재 제안', run.revision)}
    </div>
    ${comparison(ref)}
    ${baseline && !prior ? '<p class="muted">이전 기록에 동일한 단계가 없어 이 장면은 직접 비교하지 않습니다.</p>' : ''}
  </section>`;
}

function steps(refs: StepRef[], baseline?: ComponentRun) {
  const byCase = new Map<number, StepRef[]>();
  for (const ref of refs) byCase.set(ref.caseIndex, [...(byCase.get(ref.caseIndex) ?? []), ref]);
  return [...byCase.values()].map(group => {
    const {checkCase, caseIndex, runCase} = group[0];
    const kind = checkCase.kind === 'change' ? '수정 확인' : '유지 확인 · 바뀌면 안 되는 동작';
    return `<details id="case-${caseIndex + 1}" open><summary><span class="kind">${kind}</span><strong>${escape(checkCase.title)}</strong><span class="signal ${statusClass(runCase)}">${status(runCase)}</span></summary>
      <div class="steps">${group.map(ref => `<article id="${stepId(ref)}" class="step" data-case-id="${escape(ref.checkCase.id)}" data-step-index="${ref.stepIndex}">
        <div class="step-title"><h3>${ref.stepIndex + 1}. ${escape(ref.step.label)}</h3><a href="#${stepId(ref)}" aria-label="${escape(ref.checkCase.title)} ${escape(ref.step.label)} 바로가기">단계 링크</a></div>
        <p><strong>한 일</strong> ${escape(action(ref.step.action))}</p>
        <p><span class="signal ${statusClass(ref.frame)}">${status(ref.frame)}</span> ${ref.previous ? `<span class="muted">이전 제안: ${status(ref.previous)}</span>` : ''}</p>
        ${comparison(ref)}${readings(ref, ref.frame)}
        ${ref.previous ? `<details class="previous"><summary>이전 제안 관찰값 보기</summary>${readings(ref, ref.previous)}</details>` : ''}
        ${baseline && !ref.previous ? '<p class="muted">이 단계는 이전 기록과 직접 비교하지 않습니다.</p>' : ''}
        ${(pngDataUrl(ref.frame?.image) || pngDataUrl(ref.previous?.image)) ? `<details class="step-screens"><summary>이 단계 화면 보기</summary><div class="screens ${ref.previous ? 'has-before' : ''}">${ref.previous ? `<figure><figcaption>이전 제안</figcaption>${image(ref.previous, `이전 제안: ${ref.checkCase.title}, ${ref.step.label}`)}</figure>` : ''}<figure><figcaption>현재 제안</figcaption>${image(ref.frame, `현재 제안: ${ref.checkCase.title}, ${ref.step.label}`)}</figure></div></details>` : ''}
      </article>`).join('')}</div></details>`;
  }).join('');
}

function componentEvidence(run: ComponentRun, baseline?: ComponentRun): string {
  const all = refs(run, baseline);
  const changes = all.filter(ref => ref.checkCase.kind === 'change');
  const focus = all.find(ref => ref.frame?.status !== 'match') ??
    all.find(ref => ref.previous?.status === 'mismatch') ?? changes[0];
  return `<div class="component-evidence">
    <p class="eyebrow">사용자에게 묻는 한 가지</p><h1>${escape(run.check.question)}</h1>
    <p class="intro"><strong>${escape(run.check.component)}</strong> · ${escape(run.check.width)}px 예제에서 확인한 내용입니다. 자동 결과는 기대값과의 비교일 뿐, 사용자의 판단을 대신하지 않습니다.</p>
    <div class="quicklinks"><a class="primary-link" href="preview.html" target="_blank" rel="noopener">동작하는 예제 열어 보기 <span aria-hidden="true">↗</span></a></div>
    ${hero(focus, run, baseline)}
    <section class="all-cases" aria-labelledby="all-title"><div class="section-heading"><div><p class="eyebrow">전체 실행 기록</p><h2 id="all-title">모든 단계와 유지 조건</h2></div><span class="signal ${statusClass(run)}">전체 ${status(run)}</span></div>
      <p>‘퇴행’은 이전 제안에서 일치했지만 현재 불일치한 단계입니다. 실행 무효는 판단할 관찰값이 부족하다는 뜻입니다. 이 기록은 브라우저에 저장한 사람의 판단을 읽거나 변경하지 않습니다.</p>
      ${steps(all, baseline)}</section>
    <footer>검토 ID: <code>${escape(run.checkId)}</code> · 제안 버전: <code>${escape(run.revision)}</code> · 이 기록은 오프라인 증거이며 승인을 뜻하지 않습니다.</footer>
  </div>`;
}

export function componentReport(run: ComponentRun, baseline?: ComponentRun): string {
  const template = brandReview(readFileSync(new URL('./component-report.html', import.meta.url), 'utf8'));
  return template.replace('<!-- report -->', () => componentEvidence(run, baseline));
}
