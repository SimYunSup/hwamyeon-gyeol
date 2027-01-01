import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brandReview } from './brand.ts';
import { runBehaviorExamples, type BehaviorReport } from './behavior-replay.ts';
import { evaluateDiscovery, imageEvidence } from './domain-eval.ts';
import { discoveryReport } from './discovery-report.ts';
import type { Observation } from './behavior-cases.ts';

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const pairs: Record<string, string> = {
  copy: '복사 버튼', inputs: '입력과 결과', choice: '선택 카드', rating: '평점', status: '상태 이력', checkbox: '체크박스와 안내',
};
const labels: Record<string, string> = {
  focus: '초점', clipboard: '클립보드', first: '첫째', second: '둘째', copy: '복사 버튼', reset: '초기화',
  source: '원문', other: '다른 문구', result: '결과', notice: '안내', count: '선택 수', current: '현재', previous: '이력',
  missing: '빈 날짜', rating: '평점', action: '조작', type: '유형', name: '이름', role: '역할', exists: '표시', radios: '선택지 수',
  falseSuccess: '거절 전 성공 안내',
};
const statuses = { match: '일치', mismatch: '불일치', invalid: '검사 불가' };
type Flow = BehaviorReport['controls'][number]['flow'];

function readingLabel(key: string) {
  const [kind, id] = key.split(':');
  return id ? `${labels[id]} ${labels[kind] ?? ''}`.trim() : labels[kind];
}

function readingValue(key: string, value: string | boolean | undefined) {
  if (value === undefined) return '조작 불가';
  if (typeof value === 'boolean') {
    if (key.startsWith('checked:')) return value ? '선택' : '해제';
    return value ? '있음' : '없음';
  }
  return escape((key === 'focus' ? labels[value] ?? value : value) || '없음');
}

function readings(values: Observation, highlight: string[]) {
  return Object.entries(values).map(([key, value]) => {
    const phrase = `${readingLabel(key)}: ${readingValue(key, value)}`;
    return highlight.includes(key) ? `<mark>${phrase}</mark>` : phrase;
  }).join(' · ');
}

function firstDifference(flow: Flow) {
  if (flow.issue) return escape(flow.issue);
  if (flow.first === undefined) return '';
  const first = flow.steps[flow.first];
  const differences = first.differences.map(key => {
    const value = first.expect[key];
    const sides = [first.original[key] !== value ? `원본 ${readingValue(key, first.original[key])}` : '',
      first.proposal[key] !== value ? `설계안 ${readingValue(key, first.proposal[key])}` : ''].filter(Boolean);
    return `${readingLabel(key)} · 기준 ${readingValue(key, value)} → ${sides.join(' · ')}`;
  });
  return `첫 불일치 · ${escape(first.label)}<br>${differences.join('<br>')}`;
}

function flowTable(flow: Flow) {
  const title = flow.permission ? `복사 권한 ${flow.permission === 'deny' ? '거절' : '허용'}` : '조작 순서';
  const message = firstDifference(flow);
  return `<h3>${title}</h3>${message ? `<p class="fault">${message}</p>` : ''}
    ${flow.steps.length ? `<table><thead><tr><th>조작</th><th>검수 기준</th><th>원본</th><th>설계안</th></tr></thead><tbody>${flow.steps.map(step =>
      `<tr><th scope="row">${escape(step.label)}${step.action ? `<br><code>${step.action.kind === 'key' ? step.action.key : step.action.kind === 'fill' ? `입력 ${step.action.value}` : '클릭'}</code>` : ''}</th><td data-label="기준"><div>${readings(step.expect, step.differences)}</div></td>
        <td data-label="원본"><div>${readings(step.original, step.differences)}</div></td>
        <td data-label="설계안"><div>${readings(step.proposal, step.differences)}</div></td></tr>`).join('')}</tbody></table>` : ''}`;
}

type Summary = { match:number; invalid:number; mismatch:number; detected:number; invalidControls:number; missed:number; skipped:number };

function counts(report: BehaviorReport): Summary {
  const match = report.cases.filter(c => c.status === 'match').length;
  const invalid = report.cases.filter(c => c.status === 'invalid').length;
  const detected = report.controls.filter(c => c.detected).length;
  const invalidControls = report.controls.filter(c => c.flow.status === 'invalid').length;
  return { match, invalid, mismatch: report.cases.length - invalid - match, detected, invalidControls,
    missed: report.controls.length - detected - invalidControls, skipped: report.controlCount - report.controls.length };
}

// Keep the full traces in the details. The overview shows only observed
// results, never a replacement sum or a notice inferred from the count.
function highlights(report: BehaviorReport) {
  const cards = report.cases.flatMap(item => {
    if (item.status !== 'match' || (item.id !== 'total' && item.id !== 'guidance')) return [];
    const total = item.id === 'total';
    const rows = item.flows[0].steps.flatMap(({action, proposal}) => {
      if (action?.kind === 'key' && action.key === 'Tab') return [];
      const result = readingValue('', proposal[total ? 'text:result' : 'text:notice']);
      const input = total ? `${readingValue('', proposal['value:first'])} + ${readingValue('', proposal['value:second'])}`
        : `${readingValue('', proposal['text:count'])} 선택`;
      const label = !action ? '처음' : action.kind === 'click' ? '초기화' : '';
      return `<li><span>${input}${label ? ` <small>${label}</small>` : ''}</span><strong>${result}</strong></li>`;
    });
    return [`<article id="check-${item.id}"><h2>${total ? '두 숫자의 합계' : '선택 개수에 따른 안내'}<span class="badge">일치</span></h2>
      <ul>${rows.join('')}</ul><a href="#normal-${item.id}">초점과 전체 과정 보기</a></article>`];
  });
  return cards.length ? `<div class="highlights">${cards.join('')}</div>` : '';
}

function render(report: BehaviorReport, summary: Summary, modules: Record<string, string>, exercise: string) {
  const { match, invalid, mismatch, detected, invalidControls, missed, skipped } = summary;
  const blocked = invalid + invalidControls;
  const failed = mismatch + missed;
  const headline = failed ? '기준과 다른 결과가 있습니다' : blocked ? '끝내지 못한 검사가 있습니다'
    : `예제 ${match}개가 모두 기준과 일치합니다`;
  const issues = report.cases.flatMap(item => item.flows.filter(flow => flow.status !== 'match').map(flow =>
    `<li><a href="#normal-${item.id}">${escape(item.title)} · ${statuses[flow.status]}</a><p>${firstDifference(flow)}</p></li>`));
  for (const test of report.controls) {
    if (test.detected) continue;
    issues.push(`<li><a href="#fault-${test.id}">검사 도구 · ${escape(test.label)}</a>
      <p>${firstDifference(test.flow) || '일부러 넣은 오류를 발견하지 못했습니다.'}</p></li>`);
  }
  const navigation = Object.entries(pairs).map(([id, title]) => `<a href="#${id}">${title}</a>`).join('');
  const byCase = new Map(report.controls.map(c => [c.id, c]));
  const examples = Object.entries(pairs).map(([id, title]) => {
    const cases = report.cases.filter(c => c.pair === id);
    return `<section><h2 id="${id}">${title}</h2>${cases.map(c => {
      const n = c.flows.reduce((n, flow) => n + Math.max(0, flow.steps.length - 1), 0);
      const control = byCase.get(c.id);
      return `<details id="case-${c.id}"${c.status !== 'match' ? ' open' : ''}>
        <summary>${c.title}<small>조작 ${n}회</small><span class="${c.status === 'mismatch' ? 'bad' : c.status}">${statuses[c.status]}</span></summary>
        <div class="body" id="normal-${c.id}"><dl><dt>대조할 사실</dt><dd>${c.observed}</dd><dt>지킬 동작</dt><dd>${c.invariant}</dd>
          <dt>재사용 범위</dt><dd>${c.reuse}</dd><dt>보류 조건</dt><dd>${c.hold}</dd></dl>
          ${control ? `<a href="#fault-${c.id}">고장 낸 경우 보기 · ${control.label}</a>` : ''}
          ${c.flows.map(flowTable).join('')}</div>
        </details>`;
    }).join('')}</section>`;
  }).join('');
  const controls = report.controls.map(c => `<details${c.detected ? '' : ' open'}>
    <summary>${c.label}<span class="${c.flow.issue ? 'invalid' : c.detected ? '' : 'bad'}">${c.flow.issue ? '검사 불가' : c.detected ? '발견' : '놓침'}</span></summary>
    <div class="body" id="fault-${c.id}"><a href="#normal-${c.id}">정상 예제와 대조</a>
      <p>예상한 첫 차이 · ${c.expectedStep ? `${c.expectedStep}번째 조작` : '시작 상태'} · ${readings(c.expectedDifferences, [])}</p>
      ${flowTable(c.flow)}</div></details>`).join('');
  const downloads = Object.entries(modules).map(([name, source]) =>
    `<a download="${name}" href="data:text/javascript;charset=utf-8,${encodeURIComponent(source)}">${name}</a>`).join('');
  const results = `<h1>${headline}</h1>
    <p>원본과 설계안에서 같은 동작을 실행하고, 단계마다 입력값과 안내 문구, 키보드 초점을 미리 정한 기준과 비교합니다.</p>
    <div class="totals"><div>일치<b>${match}건</b></div><div>불일치<b>${mismatch}건</b></div><div>검사 불가<b>${invalid}건</b></div></div>
    ${issues.length ? `<section class="issues"><h2>어디서 달라지거나 멈췄나요?</h2><ul>${issues.join('')}</ul></section>` : ''}
    ${highlights(report)}
    <p class="control-summary"><a href="#faults">오류 감지 테스트</a>${report.controls.length ? ` · 일부러 넣은 오류 ${report.controls.length}개 중 ${detected}개 발견` : ''}${missed ? ` · ${missed}개 놓침` : ''}${invalidControls ? ` · ${invalidControls}개 검사 불가` : ''}${skipped ? ` · ${skipped}개 미실행` : ''}</p>
    <h2>예제별 검사 기록</h2>
    <nav aria-label="대조할 사례">${navigation}</nav>${examples}
    <h2 id="faults">오류 감지 테스트</h2>
    <p>아래는 검사 도구를 시험하기 위해 일부러 넣은 오류입니다. 첫 차이가 생긴 단계와 항목, 값이 예상과 같아야 발견으로 셉니다.</p>
    ${skipped ? `<p class="fault">정상 동작을 확인하지 못해 ${skipped}건을 시험하지 않았습니다.</p>` : ''}${controls}
    ${exercise}
    <h2>실행한 모듈 받기</h2><p>입력 예제는 관찰에서 생성한 모듈입니다. 나머지는 <code>examples.js</code>의 <code>mountOriginal(id)</code>와 <code>mountProposal(id)</code>를 사용합니다. 예제 ID는 실행 기록에서 확인하세요.</p>
    <div class="actions">${downloads}</div><p>${report.browser ? `Chromium ${report.browser}` : '브라우저 실행 불가'} · 외부 사이트와 모델을 호출하지 않았습니다.</p>`;
  return brandReview(readFileSync(new URL('behavior-report.html', import.meta.url), 'utf8')).replace('<!-- results -->', () => results);
}

// These are labeled controls, not attributed model answers. Do not manufacture
// an observation if the clipboard, rejection or focus checks did not finish.
async function copyExercise(dir: string, images: Buffer[]) {
  const originals: string[] = [];
  const files = images.map((image, i) => {
    const file = join(dir, i === 0 ? 'copy-before.png' : 'copy-after.png');
    save(file, image);
    return file;
  });
  const evidence = await imageEvidence(files, originals);
  const base = { screen: 1, box: [20, 25, 400, 120], role: '설치 명령 복사', accept: ['reuse'] };
  const feedback = { fingerprint: evidence.fingerprint, findings: [
    { ...base, unit: 'appearance', decision: 'compose', observed: '설치 명령 npm ci와 복사 버튼이 한 문단에 있다.',
      requiredEvidence: ['어떤 원문과 버튼이 함께 배치됐나?'], counterexamples: ['표의 값은 문단으로 감싸지 않는다.'] },
    { ...base, unit: 'behavior', decision: 'composite',
      observed: '클립보드에 npm ci만 들어갔다. 권한 거절 시 완료 대신 복사 거절을 알렸다. 초점을 옮기면 안내가 사라졌다.',
      comparison: { screen: 2, box: base.box, trigger: '복사 버튼에서 Enter를 눌러 복사 완료를 확인했다.' },
      requiredEvidence: ['복사한 값과 인접한 문구를 구별했나?', '거절했을 때도 성공이라고 알리지는 않았나?'],
      counterexamples: ['성공 여부와 무관하게 안내가 나타나면 같은 동작이 아니다.'] },
  ] };
  const packet = evaluateDiscovery(evidence, [], feedback);
  if (!('facts' in packet)) throw Error('복사 검수 기준이 없습니다.');
  const examples = [
    { id: 1, decision: 'reuse', reason: '문단 배치는 화면이 맡고 기본 버튼을 사용한다.', citations: [
      { requirement: 1, factId: 1, quote: 'npm ci와 복사 버튼이 한 문단', basis: '나란히 놓는 일에는 별도 조작이 필요하지 않다.' }] },
    { id: 2, decision: 'composite', reason: '원문 선택과 성공 안내, 초점 이탈 시 복귀를 함께 처리한다.', citations: [
      { requirement: 1, factId: 2, quote: '클립보드에 npm ci만', basis: '옆 문구가 아니라 지정한 값만 복사했다.' },
      { requirement: 2, factId: 2, quote: '권한 거절 시 완료 대신 복사 거절', basis: '성공과 거절에 따라 안내를 구분한다.' }] },
  ];
  const constant = (decision: string) => examples.map(({ id }) => ({ id, decision, reason: '관찰과 무관하게 같은 판정을 고른 대조군입니다.' }));
  const repeated = structuredClone(examples);
  repeated[1].citations[1].quote = repeated[1].citations[0].quote;
  repeated[1].citations[1].basis = '복사 대상만 보고 권한 거절도 처리한다고 가정한다.';
  const result = evaluateDiscovery(evidence, [
    { fingerprint: packet.fingerprint, model: '근거를 인용한 예시', answers: examples },
    { fingerprint: packet.fingerprint, model: '대조군 · 같은 구절 반복', answers: repeated },
    { fingerprint: packet.fingerprint, model: '대조군 · 무조건 재사용', answers: constant('reuse') },
    { fingerprint: packet.fingerprint, model: '대조군 · 무조건 보류', answers: constant('hold') },
  ], feedback);
  if (!('readings' in result)) throw Error('복사 검수 답변이 없습니다.');
  save(join(dir, 'discovery.html'), discoveryReport(result, undefined, originals));
  save(join(dir, 'feedback.json'), JSON.stringify(feedback, null, 2));
  return result.counts;
}

function save(file: string, contents: string | Buffer) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, contents, { flag: 'wx', mode: 0o600 });
  renameSync(tmp, file);
}

export async function runExamples(output: string) {
  const { report, images, modules } = await runBehaviorExamples();
  const summary = counts(report);
  const invalid = summary.invalid > 0 || summary.invalidControls > 0;
  const dir = invalid ? join(output, 'invalid') : output;
  mkdirSync(dir, { recursive: true });
  const copy = report.cases.find(c => c.id === 'copy-command');
  const review = copy?.status === 'match' ? await copyExercise(dir, images) : undefined;
  const exercise = review ? `<article><h2>복사 동작의 근거 비교</h2>
    <p>외형과 동작을 나눠 근거를 인용한 예시와 세 가지 대조군을 비교한 결과입니다. 모델 평가 점수가 아닙니다.</p>
    <p>근거 없는 단정 ${review.unsupported}/${review.claims}건 · 판단 가능한데 보류한 답 ${review.unnecessaryHolds}/${review.decidable}건 · 같은 구절 반복 ${review.repeated}건</p>
    <a href="discovery.html">복사 전후와 판정 근거 보기 →</a></article>` : '';
  save(join(dir, 'behavior.json'), JSON.stringify({ ...report, summary, review }, null, 2));
  const path = join(dir, 'behavior.html');
  save(path, render(report, summary, modules, exercise));
  console.log(`자동 검사 · 정상 ${summary.match}/${report.cases.length} 일치 · 불일치 ${summary.mismatch} · 검사 불가 ${summary.invalid} · 의도한 결함 ${summary.detected}/${report.controlCount} 발견 · 놓침 ${summary.missed} · 결함 검사 불가 ${summary.invalidControls} · 미실행 ${summary.skipped} · ${path}`);
  if (invalid) process.exitCode = 2;
  else if (summary.mismatch || summary.detected !== report.controlCount) process.exitCode = 1;
}
