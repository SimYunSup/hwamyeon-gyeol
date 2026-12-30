import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';
import { evaluateDiscovery, imageEvidence, snapshotEvidence } from '../src/review/domain-eval.ts';
import { discoveryReport } from '../src/review/discovery-report.ts';
import { capturePage } from '../src/screen/capture-screen.ts';
import type { Snapshot } from '../src/screen/observe-screen.ts';
import { combineScreens, compileScreen, renderBoard } from '../src/screen/screen-system.ts';
import { createReview } from '../src/screen/screen-review.ts';

const first: Snapshot = {
  schema: 'screen-styles/1', viewport: [800, 600], variants: [], groups: [],
  domainRegions: [{ signals: ['paired'], box: [20, 30, 240, 90], count: 2 }],
};
const snapshot = combineScreens([
  { name: '비공개 이름', snapshot: first },
  { name: '상세', snapshot: { ...first, domainRegions: [{ signals: ['matrix'], box: [20, 30, 240, 90], count: 4 }] } },
]);
const compiled = compileScreen(snapshot);
const evidence = snapshotEvidence(snapshot);
const finding = {
  screen: 1, box: [20, 30, 240, 90], origin: 'discovered', decision: 'domain', role: '측정 범위',
  observed: '두 측정값의 단위가 다르다.', invariant: '값마다 단위를 유지한다.', outcome: '서로 다른 측정 기준을 구별한다.',
  pageOwns: '측정값 제공', alternative: '숫자만으로는 단위를 잃는다.', counterexample: '공통 단위가 있는 열', unknown: '값이 없는 상태',
};
const report = { fingerprint: evidence.fingerprint, model: '로컬 모델 / 1', findings: [finding] };

test('단일 판정은 다른 화면의 같은 위치를 덮지 않고 요청 밖 로컬 후보를 공용으로 승격하지 않는다', () => {
  const result = evaluateDiscovery(evidence, [report]);
  assert('readings' in result);
  assert.deepEqual(result.readings[0].emptyScreens, [2]);
  assert.deepEqual(result.readings[0].unexamined, [2]);
  assert.equal(result.readings[0].discovered, 1);
  assert.deepEqual(result.comparisons, []);
  assert.equal(createReview(compiled).approvedCSS(), '');
  assert.equal(compiled.candidates.length, 0);
});

test('임의 실행 세 개를 모두 대조하고 다른 경계와 판정을 보존한다', () => {
  const other = { ...report, model: 'vendor/x:latest', findings: [
    { ...finding, box: [25, 30, 240, 90], decision: 'compose' },
    { ...finding, screen: 2, origin: 'requested' },
  ] };
  const third = { ...report, model: '로컬 모델 / 2', findings: [] };
  const result = evaluateDiscovery(evidence, [report, other, third]);
  assert('comparisons' in result);
  assert.equal(result.comparisons.length, 3);
  assert.deepEqual(result.comparisons[0].pairs, [{ left: 1, right: 1, differentDecision: true }]);
  assert.deepEqual(result.comparisons[0].onlyRight, [2]);
  assert.deepEqual(result.comparisons[2].onlyLeft, [1, 2]);
  assert.equal(result.readings[1].discovered, 0);
  assert.deepEqual(result.readings[2].emptyScreens, [1, 2]);
});

test('입력 옵션과 범용 복합 후보는 화면 조합과 대조하되 서비스 특화 수에 더하지 않는다', () => {
  const readings = ['variant', 'composite', 'compose'].map(decision => ({
    fingerprint: evidence.fingerprint, model: decision, findings: [{ ...finding, decision }],
  }));
  const result = evaluateDiscovery(evidence, readings);
  assert('comparisons' in result);
  assert.deepEqual(result.readings.map(r => r.findings[0].decision), ['variant', 'composite', 'compose']);
  assert.deepEqual(result.readings.map(r => r.discovered), [0, 0, 0]);
  assert.deepEqual(result.comparisons.map(pair => pair.pairs[0].differentDecision), [true, true, true]);
  assert.throws(() => evaluateDiscovery(evidence, [{ ...report, findings: [{ ...finding, decision: 'constructor' }] }]), /승인/);
});

test('출처 불일치·중복 실행·공용 주장·반례 누락·영역 위조를 거부한다', () => {
  assert.throws(() => evaluateDiscovery(evidence, [report, report]), /식별자/);
  assert.throws(() => evaluateDiscovery(evidence, [{ ...report, fingerprint: 'old' }]), /원본/);
  for (const change of [{ decision: 'extract' }, { counterexample: ' ' }, { screen: 3 }, { box: [0, 0, 0, 10] }])
    assert.throws(() => evaluateDiscovery(evidence, [{ ...report, findings: [{ ...finding, ...change }] }]));
  assert.throws(() => compileScreen({ ...first, domainRegions: [{ box: [0, 0, 1, 1], count: 1, signals: ['__proto__' as 'paired'] }] }), /조사 영역/);
});

test('영역 번호로 떨어진 두 곳을 함께 인용해도 사이의 다른 영역은 미검토로 남는다', () => {
  const data = snapshotEvidence({ ...first, domainRegions: [
    { box: [0, 0, 100, 25], signals: ['description'], count: 1, targets: [[200, 0, 60, 20]] },
    { box: [0, 60, 100, 25], signals: ['matrix'], count: 2 },
    { box: [0, 130, 100, 25], signals: ['scale'], count: 3 },
  ] });
  const { screen, box, ...details } = finding;
  const run = { ...report, fingerprint: data.fingerprint, findings: [{ ...details, regionIds: [1, 3] }] };
  const result = evaluateDiscovery(data, [run, { ...run, model: 'manual', findings: [
    { ...finding, box: [200, 0, 60, 20] }, { ...finding, box: [0, 60, 100, 25] },
  ] }]);
  assert('readings' in result);
  assert.deepEqual(result.readings[0].unexamined, [2]);
  assert.deepEqual(result.comparisons[0].onlyRight, [2]);
  assert.equal(result.comparisons[0].pairs[0].differentExtent, true);
  const partial = evaluateDiscovery(data, [
    { ...run, findings: [{ ...details, regionIds: [3] }] },
    { ...run, model: 'reverse', findings: [{ ...details, regionIds: [3, 1] }] },
  ], run);
  assert('checks' in partial);
  const [one, both] = partial.checks![0].discovery;
  assert.deepEqual(one.nested, [1]);
  assert.deepEqual(one.matches, []);
  assert.deepEqual(both.matches, [1]);
  assert.deepEqual(both.nested, []);
  for (const ids of [[1, 2], [1, 1], [0], [3], []])
    assert.throws(() => evaluateDiscovery(evidence, [{ ...report, findings: [{ ...details, regionIds: ids }] }]), /영역/);
  assert.throws(() => compileScreen({ ...first, domainRegions: [
    { box: [0, 0, 10, 20], count: 1, signals: ['controls'], targets: [[0, 0, -1, 2]] },
  ] }), /조사 영역/);
});

test('조작 위치와 기능이 겹쳐도 원래 관계를 누락으로 세지 않고 그림만 짚으면 범위 차이로 남긴다',()=>{
  const box:[number,number,number,number]=[0,0,40,40], icon:[number,number,number,number]=[5,5,30,30];
  const data=snapshotEvidence({...first,domainRegions:[
    {box,signals:['controls'],count:1},
    {box,signals:['actionScope'],basis:'graphicControl',count:1,targets:[icon]},
    {box:[0,60,100,28],signals:['actionLimit'],basis:'disabled',count:1},
  ]});
  const run={...report,fingerprint:data.fingerprint,findings:[{...finding,box}]};
  const result=evaluateDiscovery(data,[run,{...run,model:'표식',findings:[{...finding,box:icon}]}],
    {fingerprint:data.fingerprint,findings:[{regionIds:[2],role:'버튼',observed:'그림과 버튼',decision:'reuse'}]});
  assert('readings' in result);
  assert.deepEqual(result.readings[0].unexamined,[]);
  assert.deepEqual(result.checks![0].discovery[1].nested,[1]);
  assert.deepEqual(result.checks![0].discovery[1].matches,[]);
  assert.throws(()=>compileScreen({...first,domainRegions:[{box,signals:['actionScope'],count:1}]}),/일치하지 않습니다/);
});

test('한 목록이 여러 조작에 쓰여도 그 좌표만으로 관련 조작까지 모두 대조한 것으로 세지 않는다',()=>{
  const list:Snapshot['viewport']=[210,120];
  const box:Snapshot['domainRegions']= [
    {box:[0,0,...list],signals:['listOrder'],count:1,targets:[[15,150,35,24]]},
    {box:[260,0,35,24],signals:['listMove'],count:2,targets:[[0,0,...list],[305,0,...list]]},
    {box:[260,0,35,24],signals:['description'],count:1,targets:[[270,70,50,20]]},
  ];
  const source=snapshotEvidence({...first,domainRegions:box});
  const run={...report,fingerprint:source.fingerprint,findings:[{...finding,box:box[0].box}]};
  const review={fingerprint:source.fingerprint,findings:[{role:'이동',observed:'다른 목록으로 보내기',decision:'compose',regionIds:[2]}]};
  const result=evaluateDiscovery(source,[run,{...run,model:'좌표만',findings:[{...finding,box:box[1].box}]},
    {...run,model:'직접 인용',findings:[{...finding,box:box[1].box,regionIds:[2]}]}],review);
  assert('checks' in result);
  assert.deepEqual(result.readings.map(r=>r.unexamined),[[2,3],[1,2,3],[1,3]]);
  assert.deepEqual(result.checks![0].discovery.map(x=>[x.matches,x.nested]),[[[],[1]],[[],[1]],[[1],[]]]);
});

test('이미지에서 떨어진 위치의 순서와 포함 관계는 구분하고 중간 버튼은 같은 근거로 세지 않는다',()=>{
  const source={...evidence,source:'image' as const,regions:[],screens:[{screen:1,width:640,height:480}]};
  const primary=[3,12,90,30], extra=[480,12,100,30];
  const row={...finding,box:primary,targets:[extra]};
  const entry={...report,findings:[row]};
  const proposed={...report,model:'다른 위치',findings:[
    {...finding,box:extra,targets:[primary]}, {...finding,box:primary}, {...finding,box:[200,12,80,30]},
  ]};
  const compared=evaluateDiscovery(source,[entry,proposed],entry);
  assert('checks' in compared && compared.checks);
  const [pair]=compared.comparisons;
  assert.deepEqual(pair.onlyRight,[3]);
  assert.deepEqual(compared.checks[0].discovery[1].matches,[1]);
  assert.deepEqual(compared.checks[0].discovery[1].nested,[2]);
  for(const targets of [[],[primary],[extra,extra],[[600,10,41,20]],[[0,0,8,-1]],['private']])
    assert.throws(()=>evaluateDiscovery(source,[{...entry,findings:[{...row,targets}]}]),/연결 위치/);
  assert.throws(()=>evaluateDiscovery(evidence,[entry]),/연결 위치/);
  const a={...entry,findings:[{...row,box:[50,0,100,30],targets:[[100,0,100,30]]}]};
  const b={...proposed,findings:[{...row,box:[100,0,100,30],targets:[[0,0,100,30]]}]};
  const close=evaluateDiscovery(source,[a,b],a);
  assert('checks' in close && close.checks);
  assert.deepEqual(close.checks[0].discovery[1].matches,[1]);
});

test('검수 답을 숨기고 누락 위치와 같은 사실에서의 경계 이견을 나눠 본다', () => {
  const feedback = { fingerprint: evidence.fingerprint, findings: [
    { regionIds: [1], observed: '두 입력이 같은 단위의 시작과 끝을 받는다.', role: '검수용 범위', decision: 'composite', accept: ['compose'] },
    { screen: 2, box: [400, 100, 80, 20], observed: '기준을 알 수 없는 표식', role: '검수용 표식', decision: 'hold' },
  ] };
  const packet = evaluateDiscovery(evidence, [], feedback);
  assert('facts' in packet);
  assert.doesNotMatch(JSON.stringify(packet.facts), /검수용|decision|accept|composite/);
  const answers = { fingerprint: packet.fingerprint, model: report.model, answers: [
    { id: 2, decision: 'domain', reason: '별도 표식으로 판단' },
    { id: 1, decision: 'compose', reason: '기존 입력 두 개를 연결' },
  ] };
  const result = evaluateDiscovery(evidence, [{ ...report, findings: [] }, answers, {
    ...answers, model: '대안', answers: [answers.answers[0], { ...answers.answers[1], decision: 'domain' }],
  }], feedback);
  assert('checks' in result);
  assert.deepEqual(result.checks?.map(c => c.discovery[0].next), ['원본에서 누락 확인', '구조 단서 확인']);
  assert.deepEqual(result.checks?.map(c => c.boundary.map(b => b.next)),
    [['근거 미검증', '근거 미검증'], ['근거 미검증', '근거 미검증']]);
  assert.deepEqual(result.counts, { answers:4, evidenceRequired:0, evidenceSlots:0, claims:0, decidable:0,
    unsupported:0, repeated:0, unnecessaryHolds:0, unresolved:0, unjudged:4 });
  assert.throws(() => evaluateDiscovery(evidence, [answers], report), /관찰 사실/);
  assert.throws(() => evaluateDiscovery(evidence, [answers], { ...feedback, fingerprint: 'old' }), /같은 원본/);
  for (const invalid of [answers.answers.slice(1), [answers.answers[0], answers.answers[0]]])
    assert.throws(() => evaluateDiscovery(evidence, [{ ...answers, answers: invalid }], feedback), /검수 번호/);
});

test('문단 명령·표 값 복사의 외형과 동작은 모두 재사용해도 각 단위의 근거를 따로 요구한다', () => {
  const observations = [
    '문단의 설치 명령은 npm install sample이고 버튼은 그 옆에 있다.',
    '문단 복사 후 클립보드에는 npm install sample만 남고 성공 안내가 나타났다. 권한 거부 시 성공 안내는 없었다.',
    '표의 해당 행 값은 row-42이고 버튼은 그 셀에 있다.',
    '표 복사 후 클립보드에는 row-42만 남고 성공 안내가 나타났다. 권한 거부 시 성공 안내는 없었다.',
  ];
  const feedback = { fingerprint:evidence.fingerprint, findings:observations.map((observed,i)=>({
    screen:i<2 ? 1 : 2, box:[20,30,240,90], role:i<2 ? '명령 복사' : '표 값 복사',
    observed, unit:i%2 ? 'behavior' : 'appearance', decision:'reuse', accept:['compose'],
    requiredEvidence:i%2 ? ['지정한 원문을 복사했는가','권한 거부 시 성공 안내가 없는가'] :
      ['버튼이 원문 옆의 해당 배치에 있는가'],
    counterexamples:['권한 거부에도 성공 안내가 나타나는 경우'],
  })) };
  const packet = evaluateDiscovery(evidence, [], feedback);
  assert(packet.facts);
  assert.equal(packet.facts.length,4);
  assert.doesNotMatch(JSON.stringify(packet), /권한 거부에도|명령 복사|표 값 복사|accept/);
  const grounded = packet.facts.map((fact,i)=>({
    id:fact.id, decision:i===3 ? 'compose' : 'reuse', reason:'기존 버튼과 복사 처리는 쓰고 문자열과 배치는 화면이 정한다.',
    citations:[{requirement:1,factId:fact.id,quote:i===0 ? 'npm install sample이고 버튼은 그 옆' :
      i===1 ? '클립보드에는 npm install sample만' : i===2 ? 'row-42이고 버튼은 그 셀' : '클립보드에는 row-42만',
      basis:i%2 ? '복사 결과의 실제 원문을 확인했다.' : '해당 위치의 원문 옆 배치를 확인했다.'},
      ...(i%2 ? [{requirement:2,factId:fact.id,quote:'권한 거부 시 성공 안내는 없었다.',
        basis:'실패에는 성공 안내가 없음을 관찰했다.'}] : [])],
  }));
  const answers = {fingerprint:packet.fingerprint,model:'복사 검토',answers:grounded};
  const result = evaluateDiscovery(evidence,[answers],feedback);
  assert('checks' in result);
  assert.deepEqual(result.checks?.map(c=>c.boundary[0].next),Array(4).fill('근거 인용 · 허용 범위 검토'));
  assert.deepEqual(result.counts,{answers:4,evidenceRequired:6,evidenceSlots:6,claims:4,decidable:4,
    unsupported:0,repeated:0,unnecessaryHolds:0,unresolved:0,unjudged:0});
  const repeated=structuredClone(answers);
  const cites=repeated.answers[1].citations;
  cites[1].quote=` ${cites[0].quote} `;
  const reused=evaluateDiscovery(evidence,[repeated],feedback);
  assert('checks' in reused && reused.checks);
  assert.equal(reused.counts.repeated,1);
  assert.equal(reused.counts.unsupported,0);
  assert.deepEqual(reused.checks[1].boundary[0].repeated,[1,2]);
  assert.equal(reused.checks[1].boundary[0].next,'같은 인용 재검토');
  assert.deepEqual(result.checks?.[1].counterexamples,['권한 거부에도 성공 안내가 나타나는 경우']);
  const alwaysReuse=evaluateDiscovery(evidence,[{...answers,answers:grounded.map(a=>({
    ...a,decision:'reuse',citations:[],reason:'재사용'
  }))}],feedback);
  assert('counts' in alwaysReuse);
  assert.equal(alwaysReuse.counts.unsupported,4);
  const alwaysHold=evaluateDiscovery(evidence,[{...answers,answers:grounded.map(a=>({
    ...a,decision:'hold',citations:[],reason:'근거 없이 보류'
  }))}],feedback);
  assert('counts' in alwaysHold);
  assert.equal(alwaysHold.counts.unnecessaryHolds,4);
  const swapped = grounded.map(a=>({...a,citations:a.citations.map(c=>({...c}))}));
  swapped[0].citations[0].factId=2;
  assert.throws(()=>evaluateDiscovery(evidence,[{...answers,answers:swapped}],feedback),/같은 판정 단위/);
  swapped[0].citations[0].factId=1;
  swapped[0].citations[0].quote='클립보드에는 npm install sample만';
  assert.throws(()=>evaluateDiscovery(evidence,[{...answers,answers:swapped}],feedback),/해당 단위/);
  const pending={...feedback,findings:feedback.findings.map((f,i)=>i===1 ?
    {...f,unresolved:['권한 거부 시 안내를 재검사']} : f)};
  const pendingPacket=evaluateDiscovery(evidence,[],pending);
  assert('facts' in pendingPacket);
  const unresolved=evaluateDiscovery(evidence,[{...answers,fingerprint:pendingPacket.fingerprint,
    answers:grounded.map((a,i)=>i===1 ? {...a,citations:[],unanswered:[1,2]} : a)}],pending);
  assert('counts' in unresolved);
  assert.equal(unresolved.counts.unsupported,1);
  assert.equal(unresolved.counts.unresolved,1);
  assert.equal(unresolved.checks?.[1].boundary[0].next,'근거 없는 단정');
  assert.throws(()=>evaluateDiscovery(evidence,[],{...feedback,findings:[
    {...feedback.findings[0],requiredEvidence:['']},...feedback.findings.slice(1)]}),/requiredEvidence/);
  assert.throws(()=>evaluateDiscovery(evidence,[{...answers,answers:grounded.map((a,i)=>i===0 ?
    {...a,citations:[{...a.citations[0],requirement:2}]} : a)}],feedback),/같은 판정 단위/);
});

test('동일한 위치의 보이는 구성과 동작을 따로 묻고 판정과 메모를 감춘 채 해당 입력의 답만 받는다',async t=>{
  const a={...finding,role:'공개하지 않을 구역명',unit:'appearance',decision:'compose',note:'숨긴 결론'};
  const b={...a,unit:'behavior',decision:'composite'};
  const feedback={fingerprint:evidence.fingerprint,findings:[a,b]};
  const question=evaluateDiscovery(evidence,[],feedback);
  assert(question.facts);
  assert.deepEqual(question.facts.map(f=>f.unit),['appearance','behavior']);
  assert.doesNotMatch(JSON.stringify(question.facts),/공개하지|숨긴 결론|compos/);
  const answers={model:'검수 A',fingerprint:question.fingerprint,answers:[
    {id:1,decision:'compose',reason:'기본 요소를 나란히 배치'},{id:2,decision:'composite',reason:'공유하는 초기화 규칙'}]};
  assert.throws(()=>evaluateDiscovery(evidence,[],{...feedback,findings:[{...a,unit:'compose'}]}),/판정 단위/);
  assert.throws(()=>evaluateDiscovery(evidence,[answers],{...feedback,findings:[b,a]}),/관찰 사실/);
  const result=evaluateDiscovery(evidence,[report,answers],feedback);
  assert('readings' in result);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.setContent(discoveryReport(result,snapshot));
  assert.equal(await page.locator('#filter').inputValue(),'같은 사실 대조');
  assert.equal(await page.locator('#screens button').count(),1);
  assert.deepEqual(await page.locator('article > button > small').allTextContents(),['판정 단위 · 보이는 구성','판정 단위 · 조작과 상태']);
  assert.match(await page.locator('#total').innerText(),/2개 화면 중 1개 대조.*판정 단위 2개/);
  assert.equal(await page.locator('.layout').getByText(a.observed,{exact:true}).count(),1);
  await page.locator('#filter').selectOption('all');
  assert(await page.locator('#sharedFact').isHidden());
  await page.locator('#filter').selectOption('같은 사실 대조');
  await page.locator('article > button').last().click();
  await page.locator('#addNote').click();
  assert.equal(await page.locator('#unit').inputValue(),'behavior');
});

test('부모 안의 작은 표시는 누락이나 동일 영역으로 세지 않고 범위 차이로 돌린다', () => {
  const small = { ...finding, box: [35, 40, 30, 15] };
  const result = evaluateDiscovery(evidence, [{ ...report, findings: [small] }], report);
  assert('checks' in result);
  assert.deepEqual(result.checks?.[0].discovery[0], {
    model: report.model, matches: [], nested: [1], next: '표시 범위 차이 확인',
  });
  const ranked = evaluateDiscovery(evidence, [report, { ...report, model: '부분 관찰',
    findings: [{ ...small, decision: 'reuse' }, { ...finding, screen: 2, decision: 'hold' }] }]);
  assert('readings' in ranked);
  assert.equal(ranked.comparisons[0].pairs[0].differentExtent, true);
  assert.deepEqual(result.readings[0].unexamined, [1, 2]);
  assert.throws(() => evaluateDiscovery(evidence, [{ ...report,
    findings: [finding, { ...small, decision: 'linked' }] }]), /발견 2: decision/);
});

test('판정 제출은 단일 코드 블록과 이스케이프된 따옴표만 정리하고 근거·파일·실제 역슬래시는 보존한다', t => {
  const dir = mkdtempSync(join(tmpdir(),'gyol-submission-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file = join(dir,'source.json'), response = join(dir,'reply.txt');
  writeFileSync(file,JSON.stringify(snapshot));
  const cli = join(import.meta.dirname,'../src/cli/hwamyeon-gyeol.ts');
  const run = (body:string) => {
    writeFileSync(response,body);
    return spawnSync(process.execPath,[cli,'review',file,'discover',response],{encoding:'utf8'});
  };
  const observed = "We're comparing 'today' with \\'yesterday\\'.";
  const json = JSON.stringify({...report,findings:[{...finding,observed}]});
  const markdown = '\ufeff```json\r\n'+json.replace("We're","We\\'re")+'\r\n```';
  const valid = run(markdown);
  assert.equal(valid.status,0,valid.stderr);
  assert.match(valid.stderr,/판정 1: 작은따옴표/);
  assert.equal(JSON.parse(valid.stdout).readings[0].findings[0].observed,observed);
  assert.equal(readFileSync(response,'utf8'),markdown);
  for (const invalid of [markdown+'\\n설명',json+'\\n'+json,json.slice(0,-2),'{"model":"비공개 이름",}']) {
    const failure=run(invalid);
    assert.equal(failure.status,2);
    assert.match(failure.stderr,/판정 1.*JSON 객체 하나/);
    assert.doesNotMatch(failure.stderr,/비공개 이름|We're/);
  }
});

test('기본 분류가 없어도 보드에서 출처별로 영역을 읽고 CLI는 비공개 이름을 내보내지 않는다', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'gyol-domain-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'source.json');
  writeFileSync(file, JSON.stringify(snapshot));
  const cli = join(import.meta.dirname, '../src/cli/hwamyeon-gyeol.ts');
  const result = spawnSync(process.execPath, [cli, 'review', file, 'discover'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /비공개 이름|data:image/);
  const packet = JSON.parse(result.stdout);
  assert.deepEqual(packet.regions.map((r: { screen: number }) => r.screen), [1, 2]);
  assert.deepEqual(Object.keys(packet.questions).sort(),['matrix','paired']);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(renderBoard(snapshot, compiled).html);
  await page.locator('#discovery summary').click({ timeout: 3000 });
  await page.locator('#inventorySource').selectOption('1');
  const regions = page.locator('#discovery li:visible');
  assert.equal(await regions.count(), 1);
  assert.match(await regions.innerText(), /화면 2 · 영역 2/);
  assert.equal(await regions.locator('p').innerText(), packet.questions.matrix);
  await page.locator('#inventorySource').selectOption('');
  await page.locator('#inventorySearch').fill('행과 열');
  assert.match(await page.locator('#discovery summary').innerText(), /검색 결과.*2곳 중 1곳/);
  await page.getByRole('button', { name: '검색 해제' }).press('Enter');
  assert.equal(await regions.count(), 2);
  assert.equal(await page.locator('#inventorySearch').inputValue(), '');
  assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'SUMMARY');
  assert(await page.locator('#export').isDisabled());
});

test('구조만 본 클릭 행과 실제 선택 수가 일치한 체크박스는 같은 질문이라도 근거를 바꿔 붙이지 않는다',async t=>{
  const source:Snapshot={...first,domainRegions:[
    {signals:['choiceResult'],basis:'clickRows',box:[0,0,120,60],count:3,targets:[[0,70,120,25]]},
    {signals:['choiceResult'],basis:'checkboxCount',box:[0,130,120,60],count:2,targets:[[0,210,120,25]]},
  ],survey:{scope:'site',pages:[
    {name:'/check?…',structureOnly:true,result:'captured',screen:0},
    {name:'/check?… (2)',structureOnly:true,result:'duplicate',screen:0},
    {name:'/other',result:'failed',reason:'HTTP 503'},
  ]}};
  const evidence=snapshotEvidence(source);
  assert.doesNotMatch(JSON.stringify(evidence),/\/check|\/other|HTTP/);
  assert.throws(()=>compileScreen({...source,domainRegions:[{...source.domainRegions![1],basis:'comparisonRows'}]}),/구성/);
  const report=evaluateDiscovery(evidence,[],undefined,'inspect');
  assert('readings' in report);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:360,height:730}});
  page.setDefaultTimeout(3500);
  await page.setContent(discoveryReport(report,source));
  assert.match(await page.locator('#total').innerText(),/경로·상태 3개.*고유 화면 1개.*미수집 1개/);
  assert.match(await page.locator('#route').innerText(),/check.*같은 구성 1건/);
  assert.match(await page.locator('#structureFact').innerText(),/Tab 진입점/);
  await page.locator('#findings article>button').last().click();
  assert.match(await page.locator('#structureFact').innerText(),/선택 수와 전체 수/);
  assert.doesNotMatch(await page.locator('#structureFact').innerText(),/클릭 처리/);
  await page.setContent(renderBoard(source,compileScreen(source)).html);
  await page.getByLabel(/미수집·일부 화면/).check();
  assert.match(await page.locator('#survey li:visible').innerText(),/HTTP 503/);
  await page.getByLabel(/미수집·일부 화면/).uncheck();
  await page.locator('#inventorySearch').fill('Tab 진입점');
  assert.equal(await page.locator('#discovery li:visible').count(),1);
  assert.match(await page.locator('#discovery li:visible').innerText(),/관찰 3개/);
});

test('계산색은 해당 위치의 로컬 검수에만 보이고 원격 판정 질문에 실리지 않는다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  const rows=['#cab012','#777777','#f9f0f2'].map((color,i)=>
    `<tr><td style="background:${color};width:60px"></td><td>값 ${i}</td><td>${i===2?'#fff2f5':color}</td></tr>`);
  await page.setContent(`<table>${rows.join('')}</table>`);
  const shot=await capturePage(page);
  const packet=evaluateDiscovery(snapshotEvidence(shot),[]);
  assert.doesNotMatch(JSON.stringify(packet),/swatchRGB|f9f0f2|fff2f5|cab012/);
  const mismatch=shot.domainRegions!.find(r=>r.signals.includes('colorDifference'))!;
  assert.throws(()=>compileScreen({...shot,domainRegions:[{...mismatch,swatchRGB:0x1000000}]}),/계산색/);
  await page.setContent(renderBoard(shot,compileScreen(shot)).html);
  await page.locator('#inventorySearch').fill('표기와 계산색 차이');
  const sample=page.getByRole('button',{name:/CSS 배경 #f9f0f2 확대/});
  await sample.press('Enter');
  assert.match(await page.locator('#inventoryType').innerText(),/CSS 배경 #f9f0f2/);
  assert.equal(await page.locator('#inventoryFull img').getAttribute('src'),await sample.locator('img').getAttribute('src'));
});

test('질문은 묶되 입력·출력 원본을 위치별로 분리하고 다른 화면이나 패킷에는 섞지 않는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 800, height: 600 } });
  page.setDefaultTimeout(3500);
  await page.setContent(`<style>output{display:block;width:160px;margin-top:25px}</style>
    <input id="a" type="number"><output for="a">첫 계산 결과</output>
    <input id="b" type="number"><output for="b">다른 계산 결과</output>`);
  const source = await capturePage(page);
  const regions = source.domainRegions!.filter(r => r.signals.includes('linked'));
  assert.equal(regions.length, 2);
  const full = combineScreens([{ name: '계산', snapshot: source }, { name: '다른 화면', snapshot: first }]);
  assert.doesNotMatch(JSON.stringify(evaluateDiscovery(snapshotEvidence(full), [])), /data:image|계산 결과|다른 화면/);
  const frame = renderBoard(full, compileScreen(full));
  await page.setContent(frame.html);
  await page.locator('#discovery summary').click();
  await page.getByLabel('표본 출처').selectOption('0');
  const group = page.locator('#discovery li:visible').filter({ hasText: '입력과 결과' });
  assert.equal(await group.count(), 1);
  assert.equal(await group.locator('option').count(), 2);
  const images = group.locator('img');
  await images.nth(1).waitFor();
  const firstImage = await images.nth(1).getAttribute('src');
  await group.locator('select').selectOption({ index: 1 });
  const selected = await images.nth(1).getAttribute('src');
  assert(selected && selected !== firstImage);
  const width = await images.nth(1).evaluate(async img => {
    await (img as HTMLImageElement).decode();
    return img.getBoundingClientRect().width;
  });
  await group.getByRole('button', { name: /연결된 결과 확대/ }).click();
  const enlarged = page.locator('#inventoryFull img');
  assert.equal(await enlarged.getAttribute('src'), selected);
  assert(await enlarged.evaluate(async img => {
    await (img as HTMLImageElement).decode();
    return img.getBoundingClientRect().width;
  }) > width);
  await page.keyboard.press('Escape');
  const pin=group.getByRole('button',{name:'위치 고정'});
  await pin.press('Enter');
  assert.equal(await images.count(),2);
  assert(await group.locator('select').evaluate(el=>el===document.activeElement));
  await group.locator('select').selectOption({index:0});
  const results=group.getByRole('button',{name:/연결된 결과 확대/});
  assert.equal(await results.count(),2);
  for(const [index,src] of [selected,firstImage].entries()){
    await results.nth(index).press('Enter');
    assert.equal(await enlarged.getAttribute('src'),src);
    assert.match(await page.locator('#inventoryMeta').innerText(),new RegExp(`y ${regions[1-index].box[1]} `));
    await page.keyboard.press('Escape');
  }
  await page.getByLabel('표본 출처').selectOption('1');
  assert.equal(await page.locator('#discovery li:visible .pin-location').count(),0);
  assert.equal(await page.locator('#discovery li:visible img').count(), 0);
  assert.match(await page.locator('#discovery li:visible').innerText(), /이미지 미수집/);
  await page.getByLabel('표본 출처').selectOption('0');
  await page.locator('#discovery summary').click();
  await page.setViewportSize({width:360,height:680});
  await page.locator('#inventorySearch').fill('입력과 결과');
  assert(await images.nth(1).isVisible());
  assert(await page.locator('#inventorySearch').evaluate(input=>{
    const rect=input.getBoundingClientRect();
    return input===document.activeElement && rect.top>=0 && rect.bottom<=innerHeight;
  }));
  assert.match(await page.locator('#inventoryCount').innerText(), /관계 2곳/);
  assert.equal(await results.first().locator('img').getAttribute('src'),selected);
  await group.getByRole('button',{name:'고정 해제'}).press('Enter');
  assert.equal(await results.count(),1);
  assert.equal(await images.nth(1).getAttribute('src'),firstImage);
  const crop = { box: regions[0].box, image: selected };
  assert.throws(() => compileScreen({ ...source, domainCrops: [{ ...crop, image: 'https://example.org/data' }] }), /WebP/);
  assert.throws(() => compileScreen({ ...source, domainCrops: [{ ...crop, box: [0,0,40,20] }] }), /수집 범위/);
  assert.throws(() => compileScreen({ ...source, domainCrops: [crop],
    survey: { scope: 'listed', pages: [{ name: '가', result: 'captured', screen: 0, structureOnly: true }] } }), /수집 범위/);
  const packet = snapshotEvidence(source);
  const result = evaluateDiscovery(packet, [{ ...report, fingerprint: packet.fingerprint, findings: [
    { ...finding, screen: 1, box: regions[0].box, regionIds: [packet.regions.find(r => r.box === regions[0].box)!.id] },
  ] }]);
  assert('readings' in result);
  await page.setContent(discoveryReport(result, source));
  await page.locator('#source img').nth(1).waitFor();
  assert.equal(await page.locator('#source img').nth(1).getAttribute('src'), firstImage);
});

test('같은 질문을 통째로 빠뜨린 경우만 우선 표시하고 각 미대조 위치의 원본과 실행을 연결한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline:true, viewport:{ width:390, height:680 } });
  page.setDefaultTimeout(3500);
  await page.setContent(`<style>output{display:block;width:150px}</style>
    <input id="a"><output for="a">앞 결과</output>
    <input id="b"><output for="b">뒤 결과</output>
    <time>2026-05-01~2026-05-21</time>`);
  const shot = await capturePage(page);
  const data = snapshotEvidence(shot);
  const when = data.regions.find(r => shot.domainRegions![r.id - 1].signals.includes('dateRange'))!;
  const link = data.regions.filter(r => shot.domainRegions![r.id - 1].signals.includes('linked'));
  const date = { ...finding, box:when.box, regionIds:[when.id], role:'시작과 끝' };
  const run = { ...report, fingerprint:data.fingerprint, findings:[date] };
  const result = evaluateDiscovery(data, [run, { ...run, model:'다른 판정' }]);
  assert('readings' in result);
  await page.setContent(discoveryReport(result, shot));
  const first = page.locator('#findings article').first();
  assert.match(await first.innerText(), /입력과 결과.*모두 미대조/s);
  assert.equal(await page.locator('article').filter({hasText:'모두 미대조'}).count(), 1);
  const positions = page.getByLabel('입력과 결과 미대조 위치');
  const before = await page.locator('#source img').nth(1).getAttribute('src');
  await positions.selectOption({index:1});
  const output = page.locator('#source img').nth(1);
  assert.notEqual(await output.getAttribute('src'), before);
  assert.match(await page.locator('#selected').innerText(), new RegExp(`영역 ${link[1].id}`));
  assert.match(await first.innerText(), /미대조: 로컬 모델 \/ 1 · 다른 판정/);
  const covered = { ...run, findings:[date, { ...finding, role:'결과', box:link[0].box, regionIds:[link[0].id] }] };
  const partial = evaluateDiscovery(data, [covered]);
  assert('readings' in partial);
  await page.setContent(discoveryReport(partial, shot));
  assert.match(await page.locator('#total').innerText(), /우선 확인할 이견 없음/);
  await page.locator('#filter').selectOption('일부 미대조');
  assert.match(await page.locator('#selected').innerText(), new RegExp(`영역 ${link[1].id}`));
});

test('날짜 칸 전체는 원본 보조 맥락으로만 쓰고 다른 질문의 미대조 범위·원본 번호는 바꾸지 않는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline:true, viewport:{width:960,height:720} });
  page.setDefaultTimeout(3500);
  const days = Array.from({length:7}, (_,i) => `<td><div>${i+1}일</div>
    <div><svg aria-label="배터리 ${i+1}%" width="20" height="20"><circle cx="10" cy="10" r="9"/></svg>
      <span>배터리 ${i+1}%</span></div>
    <div><span><b>시작</b>04:00</span><span><b>끝</b>08:00</span></div>
    ${i===2?'<button>내 기록</button>':''}</td>`).join('');
  await page.setContent(`<style>td{padding:5px;min-width:110px}td span{display:block}</style>
    <table><tr>${[...'일월화수목금토'].map(d=>`<th>${d}</th>`).join('')}</tr><tr>${days}</tr></table>`);
  const shot = await capturePage(page);
  const graphics = shot.domainRegions!.filter(r=>r.signals.includes('graphicValue'));
  assert.equal(graphics.length,7);
  assert.deepEqual(graphics.map(g => !!g.dayCell),[true,true,false,true,true,true,true]);
  assert.deepEqual(graphics[0].dayCell,shot.domainRegions!.find(g=>g.signals.includes('clockTimes'))!.dayCell);
  const packet = snapshotEvidence(shot);
  assert.doesNotMatch(JSON.stringify(packet),/dayCell|배터리|04:00|내 기록|data:image/);
  const first = packet.regions.find(r=>r.box === graphics[0].box)!;
  const result = evaluateDiscovery(packet,[{...report, fingerprint:packet.fingerprint,
    findings:[{...finding,box:first.box,regionIds:[first.id]}]}]);
  assert('readings' in result);
  assert.deepEqual(result.readings[0].unexamined,packet.regions.filter(r=>r.id!==first.id).map(r=>r.id));
  assert.throws(()=>compileScreen({...shot,domainRegions:[{...graphics[0],dayCell:graphics[0].box}]}),/날짜 칸/);
  await page.setContent(renderBoard(shot,compileScreen(shot)).html);
  await page.locator('#inventorySearch').fill('그림과 수치');
  const group = page.locator('#discovery li:visible');
  const menu = group.locator('select');
  const original = group.getByRole('button',{name:/같은 날짜 칸 확대/});
  const before = await original.locator('img').getAttribute('src');
  await menu.selectOption({index:2});
  assert.equal(await original.count(),0);
  await menu.selectOption({index:6});
  assert.match(await menu.locator('option:checked').innerText(),/7 \/ 7/);
  assert.notEqual(await original.locator('img').getAttribute('src'),before);
  await page.setViewportSize({width:320,height:640});
  await original.press('Enter');
  assert.match(await page.locator('#inventoryMeta').innerText(),/관찰 위치에는 포함하지 않습니다/);
  assert(await page.locator('#inventoryFull').evaluate(async full => {
    await full.querySelector('img')!.decode();
    return full.scrollWidth === full.clientWidth && full.scrollHeight === full.clientHeight;
  }));
  assert.equal(await page.locator('#inventoryFull img').getAttribute('src'), await original.locator('img').getAttribute('src'));
  await page.keyboard.press('Escape');
  await group.getByRole('button',{name:'위치 고정'}).click();
  await menu.selectOption({index:2});
  assert.equal(await original.count(),1);
  assert(await group.getByText('날짜 칸 미표시').isVisible());
  const values=group.getByRole('button',{name:/표시값 확대/});
  const [a,b]=await values.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
  assert.equal(a,b);
  await menu.selectOption({index:0});
  assert.equal(await original.count(),2);
  assert.equal(await original.last().locator('img').getAttribute('src'),before);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setContent(discoveryReport(result,shot));
  await page.locator('article button').filter({hasText:finding.role}).click();
  assert.equal(await page.locator('#source img').count(),3);
  assert.equal((await page.locator('#coords').innerText()).split(' / ').length,2);
});

test('원본만 열어 역방향 드래그와 키보드로 경계를 수정하고 검수 기준을 내려받아 정답을 뺀 질문으로 다시 사용한다', async t => {
  const dir = mkdtempSync(join(tmpdir(),'gyol-facts-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({offline:true,viewport:{width:400,height:240}});
  page.setDefaultTimeout(4000);
  const original=join(dir,'source.png');
  await page.setContent('<fieldset><legend>게임 인원</legend><button>?</button> 3 ~ 4 명</fieldset>');
  await page.screenshot({path:original});
  await page.setViewportSize({width:1200,height:800});
  const cli = [join(import.meta.dirname,'../src/cli/hwamyeon-gyeol.ts'),'review','--image',original,'discover'];
  const command = (...args:string[]) => spawnSync(process.execPath,[...cli,...args],{encoding:'utf8'});
  const start=command('--out',dir);
  assert.equal(start.status,0,start.stderr);
  const url=pathToFileURL(join(dir,'discovery.html')).href;
  await page.goto(url);
  assert(await page.locator('#filter').isHidden());
  assert(await page.locator('#saveNotes').isHidden());
  await page.locator('#addNote').press('Enter');
  const scope = page.locator('#scopePhoto');
  await page.locator('#scopeImage').evaluate(img=>(img as HTMLImageElement).decode());
  const bounds=(await scope.boundingBox())!;
  await page.mouse.move(bounds.x+bounds.width*.75,bounds.y+bounds.height*.75);
  await page.mouse.down();
  await page.mouse.move(bounds.x+bounds.width*.25,bounds.y+bounds.height*.25);
  await page.mouse.up();
  const selected = (await page.locator('#scopeSize').innerText()).match(/\d+/g)!.map(Number);
  assert(selected.every((n,i)=>Math.abs(n-[100,60,200,120][i])<=2));
  await scope.press('ArrowRight');
  await scope.press('Shift+ArrowUp');
  selected[0]++;
  selected[3]--;
  const role = '검수용 인원 범위';
  const observed = '3과 4 사이에 구분자가 있고 도움말과 단위는 양 끝에 있다.';
  const note = '내 메모 </script><img src="https://example.test/secret">';
  await page.locator('#noteRole').fill(role);
  await page.locator('#observed').fill(observed);
  await page.locator('#decision').selectOption('composite');
  await page.locator('#more summary').click();
  await page.locator('#alternatives input[value=compose]').check();
  await page.locator('#why').fill(note);
  await page.locator('#requiredEvidence').fill('선택 후에도 값과 안내를 함께 확인\n초기화가 원본과 같은지 확인');
  await page.locator('#unresolved').fill('키보드에서 도움말이 읽히는가');
  await page.locator('#counterexamples').fill('복사 실패에도 성공 안내가 나타남');
  await page.locator('#keep').click();
  await page.locator('#notes summary').click();
  assert.equal(await page.locator('#noteList p').innerText(),observed);
  await page.getByRole('button',{name:/검수 파일에서 제외/}).press('Enter');
  assert(await page.locator('#saveNotes').isHidden());
  await page.getByRole('button',{name:'제외 취소'}).press('Enter');
  const download = page.waitForEvent('download');
  await page.locator('#saveNotes').click();
  const file=join(dir,'feedback.json');
  await (await download).saveAs(file);
  const feedback=JSON.parse(readFileSync(file,'utf8'));
  assert.deepEqual(feedback.findings,[{screen:1,box:selected,role,observed,decision:'composite',accept:['compose'],note,
    requiredEvidence:['선택 후에도 값과 안내를 함께 확인','초기화가 원본과 같은지 확인'],
    unresolved:['키보드에서 도움말이 읽히는가'],counterexamples:['복사 실패에도 성공 안내가 나타남']}]);
  const packet=command('--against',file);
  assert.equal(packet.status,0,packet.stderr);
  const boundary=JSON.parse(packet.stdout);
  assert.deepEqual(boundary.facts,[{id:1,screen:1,box:selected,observed,
    requiredEvidence:['선택 후에도 값과 안내를 함께 확인','초기화가 원본과 같은지 확인'],
    unresolved:['키보드에서 도움말이 읽히는가']}]);
  assert.doesNotMatch(packet.stdout,/검수용 인원|내 메모|example\.test|data:image|복사 실패/);
  const reopened=command('--against',file,'--out',dir);
  assert.equal(reopened.status,0,reopened.stderr);
  await page.setViewportSize({width:320,height:640});
  await page.goto(url);
  assert.equal(await page.locator('img[src^=http]').count(),0);
  await page.locator('#notes summary').click();
  await page.getByRole('button',{name:`${role} 수정`}).click();
  assert.equal(await page.locator('#why').inputValue(),note);
  assert.equal(await page.locator('#requiredEvidence').inputValue(),'선택 후에도 값과 안내를 함께 확인\n초기화가 원본과 같은지 확인');
  assert.equal(await page.locator('#unresolved').inputValue(),'키보드에서 도움말이 읽히는가');
  assert.equal(await page.locator('#counterexamples').inputValue(),'복사 실패에도 성공 안내가 나타남');
  assert(await page.locator('#alternatives input[value=compose]').isChecked());
  assert(await page.locator('#editor').evaluate(node=>node.scrollWidth<=node.clientWidth));
  await page.getByRole('button',{name:'실제 크기'}).press('Enter');
  assert.equal((await scope.boundingBox())!.width,400);
  assert.deepEqual((await page.locator('#scopeSize').innerText()).match(/\d+/g)!.map(Number),selected);
  await page.locator('#resetBox').press('Enter');
  assert((await scope.boundingBox())!.width<320);
  assert.deepEqual((await page.locator('#scopeSize').innerText()).match(/\d+/g)!.map(Number),selected);
  await page.locator('#observed').fill('취소할 수정');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#noteList p').innerText(),observed);
});

test('터치로 확대 원본을 옮겨도 범위는 유지되고, 지정 모드에서만 이동한 좌표에 새 범위를 그린다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,hasTouch:true,isMobile:true,viewport:{width:720,height:770}});
  page.setDefaultTimeout(3500);
  await page.setContent('<h1>선택 범위</h1>');
  const img='data:image/png;base64,'+(await page.screenshot()).toString('base64');
  const report=evaluateDiscovery({source:'image',screens:[{screen:1,width:720,height:770}],fingerprint:'original',regions:[]},[],undefined,'inspect');
  assert('readings' in report);
  await page.setViewportSize({width:360,height:740});
  await page.setContent(discoveryReport(report,undefined,[img]));
  await page.locator('#addNote').tap();
  await page.locator('#resizeView').tap();
  const view=page.locator('#scopeWindow');
  const size=page.locator('#scopeSize');
  const initial=await size.innerText();
  const cdp=await page.context().newCDPSession(page);
  async function drag(verticalStep:number){
    const r=(await view.boundingBox())!;
    const points=(i:number)=>[{x:r.x+210-i*14,y:r.y+150-i*verticalStep,id:1}];
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(0)});
    for(let i=1;i<=7;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(i)});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await drag(0);
  await page.waitForFunction(()=>document.getElementById('scopeWindow')!.scrollLeft>30);
  assert.equal(await size.innerText(),initial);
  await page.locator('#drawScope').tap();
  await drag(5);
  const [left,,width,height]= (await size.innerText()).match(/\d+/g)!.map(Number);
  assert(left>130 && width>=97 && width<=100 && height>=34 && height<=37);
  await page.locator('#resizeView').tap();
  assert(await page.locator('#touchMode').isHidden());
  assert.equal((await size.innerText()).match(/\d+/g)!.map(Number)[0],left);
});

test('조작 전후 원본은 크기와 위치를 따로 보존하고 일반·확대 보기와 검수 파일에서 한 과업으로 이어진다', async t => {
  const dir=mkdtempSync(join(tmpdir(),'gyol-switch-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  page.setDefaultTimeout(3600);
  const paths=[join(dir,'closed.png'),join(dir,'expanded.png')];
  for (const [i,path] of paths.entries()) {
    await page.setViewportSize({width:i ? 540 : 320,height:i ? 360 : 240});
    await page.setContent(`<button aria-expanded="${!!i}">옵션</button>${i?'<p>추가 정보</p>':''}`);
    await page.screenshot({path});
  }
  const originals:string[]=[];
  const data=await imageEvidence(paths,originals);
  const start=evaluateDiscovery(data,[],undefined,'inspect');
  assert('readings' in start);
  await page.setViewportSize({width:390,height:790});
  await page.setContent(discoveryReport(start,undefined,originals));
  await page.locator('#addNote').click();
  await page.locator('#scopePhoto').press('Shift+ArrowLeft');
  await page.locator('#afterScreen').selectOption('2');
  assert.equal(await page.locator('#scopeSize').innerText(),'x 0, y 0 · 540 × 360');
  await page.locator('#scopePhoto').press('Shift+ArrowUp');
  await page.locator('#editBefore').click();
  assert.equal(await page.locator('#scopeSize').innerText(),'x 0, y 0 · 319 × 240');
  await page.locator('#noteRole').fill('접은 정보');
  await page.locator('#observed').fill('한 줄이 추가됐다.');
  await page.locator('#decision').selectOption('reuse');
  await page.locator('#keep').click();
  assert(await page.locator('#editor').isVisible());
  await page.locator('#trigger').fill('옵션에 초점을 두고 Enter');
  await page.locator('#keep').click();
  await page.locator('#after').press('Enter');
  assert.equal(await page.locator('#source img').getAttribute('src'),originals[1]);
  assert.equal(await page.locator('#coords').innerText(),'x 0, y 0 · 540 × 359');
  await page.locator('#enlarge').click();
  const frame=page.locator('#full');
  assert(await frame.evaluate(f=>f.scrollWidth===f.clientWidth && f.scrollHeight===f.clientHeight));
  await page.locator('#magnify').press('Enter');
  assert(await frame.evaluate(f=>f.scrollWidth>f.clientWidth && f.scrollLeft===0));
  await page.locator('#zoomBefore').click();
  assert.equal(await page.locator('#full img').getAttribute('src'),originals[0]);
  assert.equal(await page.locator('#source img').getAttribute('src'),originals[0]);
  await page.evaluate(()=>{
    document.getElementById('close')!.click();
    document.getElementById('after')!.click();
    document.getElementById('enlarge')!.click();
  });
  await page.locator('#close').click({trial:true});
  assert.equal(await page.locator('#full img').getAttribute('src'),originals[1]);
  await page.keyboard.press('Escape');
  const download=page.waitForEvent('download');
  await page.locator('#saveNotes').click();
  const file=join(dir,'feedback.json');
  await (await download).saveAs(file);
  const feedback=JSON.parse(readFileSync(file,'utf8'));
  const packet=evaluateDiscovery(data,[],feedback);
  assert('facts' in packet);
  assert.deepEqual(packet.facts,[{id:1,screen:1,box:[0,0,319,240],regionIds:undefined,observed:'한 줄이 추가됐다.',
    comparison:{screen:2,box:[0,0,540,359],trigger:'옵션에 초점을 두고 Enter'}}]);
  const inspect=evaluateDiscovery(data,[],feedback,'inspect');
  assert('readings' in inspect);
  await page.setContent(discoveryReport(inspect,undefined,originals));
  assert.equal(await page.locator('#screens button').count(),1);
  await page.locator('#after').click();
  assert.equal(await page.locator('#source img').getAttribute('src'),originals[1]);
  await page.locator('#filter').selectOption('all');
  assert.equal(await page.locator('#screens button').count(),2);
  await page.locator('#addNote').click();
  assert.equal(await page.locator('#trigger').inputValue(),'옵션에 초점을 두고 Enter');
  await page.locator('#afterScreen').selectOption('');
  await page.locator('#keep').click();
  assert(await page.locator('#stages').isHidden());
  assert.equal(await page.locator('#source img').getAttribute('src'),originals[0]);
  function revise(change:object) {
    const copy=structuredClone(feedback);
    Object.assign(copy.findings[0].comparison,change);
    return evaluateDiscovery(data,[],copy);
  }
  for(const invalid of [{screen:1},{screen:3},{box:[0,0,541,1]},{box:[0,-1,1,1]},{trigger:'  '},{model:'모델 이름'}])
    assert.throws(()=>revise(invalid),/조작 후|원본 화면/);
  const moved=revise({box:[5,5,70,60]});
  assert('facts' in moved && moved.fingerprint!==packet.fingerprint);
  const another=structuredClone(feedback.findings[0]);
  another.role='같은 화면에서 다른 조작';
  another.comparison.trigger='다른 단추 누름';
  another.comparison.box=[5,5,70,60];
  const grouped=evaluateDiscovery(data,[],{...feedback,findings:[...feedback.findings,another]},'inspect');
  assert('readings' in grouped);
  await page.setContent(discoveryReport(grouped,undefined,originals));
  assert.equal(await page.locator('#screens button').count(),2);
  await page.getByRole('button',{name:/화면 1.*같은 화면에서 다른 조작/}).press('Enter');
  await page.locator('#after').press('Enter');
  assert.equal(await page.locator('#action').innerText(),another.comparison.trigger);
  assert.equal(await page.locator('#coords').innerText(),'x 5, y 5 · 70 × 60');
  assert.equal(await page.locator('#findings article').count(),1);
  const address=await page.locator('#selected').getAttribute('href');
  assert(address?.endsWith('#check-2-after'));
  const path=join(dir,'paired.html');
  writeFileSync(path,discoveryReport(grouped,undefined,originals));
  await page.goto(pathToFileURL(path).href+'#check-2-after');
  assert.equal(await page.locator('#action').innerText(),another.comparison.trigger);
  assert.equal(await page.locator('#after').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#coords').innerText(),'x 5, y 5 · 70 × 60');
  await page.locator('#screens button').first().press('Enter');
  await page.locator('#after').press('Enter');
  assert.equal(await page.locator('#coords').innerText(),'x 0, y 0 · 540 × 359');
  assert.throws(()=>evaluateDiscovery(evidence,[],{fingerprint:evidence.fingerprint,findings:[
    {...finding,comparison:{screen:2,box:[1,1,20,20],trigger:'다음'}}]}),/조작 후/);
});

test('사진마다 연결할 위치를 따로 추가·제외하며 현재 보는 쪽을 수정하고 취소해도 원래 범위를 유지한다',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'gyol-parts-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:360,height:700}});
  page.setDefaultTimeout(4000);
  const originals:string[]=[];
  for(const text of ['앞','뒤']) {
    await page.setContent(`<p>${text}</p><button>별개 명령</button><p>연결할 표시</p>`);
    originals.push('data:image/png;base64,'+(await page.screenshot()).toString('base64'));
  }
  const source={...evidence,source:'image' as const,regions:[],screens:[1,2].map(screen=>({screen,width:360,height:700}))};
  const row={screen:1,box:[8,10,80,25],targets:[[8,80,100,20]],role:'한 묶음',observed:'두 값의 관계',decision:'compose',
    comparison:{screen:2,box:[8,11,80,25],trigger:'표시 바꾸기'}};
  const baseline={fingerprint:source.fingerprint,findings:[row]};
  const sourceData=evaluateDiscovery(source,[],baseline,'inspect');
  assert('readings' in sourceData);
  await page.setContent(discoveryReport(sourceData,undefined,originals));
  assert.equal(await page.locator('#source i').count(),2);
  await page.locator('#after').click();
  assert.equal(await page.locator('#source i').count(),1);
  await page.locator('#addNote').press('Enter');
  assert.equal(await page.locator('#editAfter').getAttribute('aria-pressed'),'true');
  await page.locator('#addBox').press('Enter');
  await page.locator('#keep').press('Enter');
  assert.match(await page.locator('#boxHelp').innerText(),/두 번/);
  await page.locator('#scopePhoto').press('ArrowRight');
  await page.locator('#editBefore').click();
  await page.locator('#boxIndex').selectOption('1');
  await page.locator('#removeBox').click();
  assert(await page.locator('#boxIndex').isHidden());
  await page.locator('#keep').click();
  const download=page.waitForEvent('download');
  await page.locator('#saveNotes').click();
  const file=join(dir,'view.json');
  await (await download).saveAs(file);
  const loaded=JSON.parse(readFileSync(file,'utf8'));
  assert.deepEqual(loaded.findings[0].box,row.box);
  assert.equal(loaded.findings[0].targets,undefined);
  assert.deepEqual(loaded.findings[0].comparison.targets,[[9,11,80,25]]);
  const result=evaluateDiscovery(source,[],loaded,'inspect');
  assert('readings' in result);
  await page.setContent(discoveryReport(result,undefined,originals));
  await page.locator('#after').click();
  await page.locator('#addNote').click();
  await page.locator('#removeBox').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#source i').count(),2);
  await page.locator('#enlarge').click();
  assert.equal(await page.locator('#full i').count(),2);
  await page.locator('#zoomBefore').press('Enter');
  assert.equal(await page.locator('#full i').count(),1);
  assert.throws(()=>evaluateDiscovery(source,[],{...baseline,findings:[{...row,comparison:{...row.comparison,
    targets:[[359,0,2,1]]}}]}),/연결 위치/);
});

test('관찰 조각에서 고른 위치만 파일에 남기고 모델의 문장과 다른 화면의 같은 좌표는 가져오지 않는다', async t => {
  const dir=mkdtempSync(join(tmpdir(),'gyol-note-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:390,height:780}});
  page.setDefaultTimeout(3500);
  const result=evaluateDiscovery(evidence,[report]);
  assert('readings' in result);
  await page.setContent(discoveryReport(result,snapshot));
  await page.locator('#filter').selectOption('all');
  await page.locator('#screens button').first().click();
  await page.locator('#addNote').click();
  assert.equal(await page.locator('#observed').inputValue(),'');
  assert.equal(await page.locator('#decision').inputValue(),'');
  await page.keyboard.press('Escape');
  await page.locator('#screens button').last().click();
  await page.locator('#addNote').click();
  assert(await page.locator('#scopePhoto').isHidden());
  assert.match(await page.locator('#noteParts').innerText(),/이미지 미수집.*영역 2/s);
  await page.locator('#observed').fill('첫 행에 열 이름이 있다.');
  await page.locator('#decision').selectOption('reuse');
  await page.locator('#keep').click();
  const download=page.waitForEvent('download');
  await page.locator('#saveNotes').click();
  const path=join(dir,'notes.json');
  await (await download).saveAs(path);
  const saved=readFileSync(path,'utf8');
  assert.doesNotMatch(saved,/비공개 이름|로컬 모델|측정값|data:image/);
  const packet=evaluateDiscovery(evidence,[],JSON.parse(saved));
  assert('facts' in packet);
  assert.deepEqual(packet.facts,[{id:1,screen:2,box:[20,30,240,90],regionIds:[2],observed:'첫 행에 열 이름이 있다.'}]);
});

test('두 판정이 같은 답을 해도 확인한 사실의 경계와 다르면 먼저 보여 주고 범위만 다르면 따로 남긴다', async t => {
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:390,height:820}});
  page.setDefaultTimeout(3000);
  const reference={ fingerprint:evidence.fingerprint, findings:[finding,{...finding,screen:2,decision:'reuse'}] };
  const packet=evaluateDiscovery(evidence,[],reference);
  assert('facts' in packet);
  const reports=['공개 실행 A','공개 실행 B'].flatMap(model=>[
    {model,fingerprint:evidence.fingerprint,findings:[finding,{...finding,screen:2,box:[32,42,30,17]}]},
    {model,fingerprint:packet.fingerprint,answers:[
      {id:1,decision:'compose',reason:'날짜와 시간은 별개인지 확인한다.'},
      {id:2,decision:'reuse',reason:'표 머리글을 유지한다.'},
    ]},
  ]);
  const result=evaluateDiscovery(evidence,reports,reference);
  assert('readings' in result);
  await page.setContent(discoveryReport(result,snapshot));
  assert.equal(await page.locator('#screens button').count(),1);
  assert.match(await page.locator('#total').innerText(),/경계 이견 1개/);
  assert.equal(await page.locator('#findings .rechecks em').count(),2);
  assert.match(await page.locator('#findings .rechecks').innerText(),/공개 실행 A.*화면에서 조합.*기준과 다름/s);
  await page.locator('#filter').selectOption('범위 차이');
  assert.match(await page.locator('#heading').innerText(),/화면 2/);
  assert.doesNotMatch(await page.locator('#screens').innerText(),/검수 위치 누락/);
});

test('기본 재사용과 화면 조합은 따로 대조하고 겹쳐 표시한 다른 근거는 선택한 원본 범위에 섞지 않는다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:390,height:800}});
  page.setDefaultTimeout(3500);
  await page.setContent('<button>첫 선택</button><p>선택 수 안내</p>');
  const original='data:image/png;base64,'+(await page.screenshot()).toString('base64');
  const data={...evidence,source:'image' as const,regions:[],screens:[{screen:1,width:390,height:800}]};
  const left={...report,model:'첫 실행',findings:[{...finding,box:[8,8,100,30],decision:'reuse'}]};
  const right={...report,model:'둘째 실행',findings:[{...finding,box:[8,8,100,60],decision:'compose'}]};
  const result=evaluateDiscovery(data,[left,right]);
  assert('readings' in result);
  assert.equal(result.comparisons[0].pairs[0].differentDecision,true);
  assert(result.comparisons[0].pairs[0].basicComposition);
  await page.setContent(discoveryReport(result,undefined,[original]));
  assert.match(await page.locator('#total').innerText(),/우선 확인할 이견 없음.*기본 구성 차이 1개/);
  await page.locator('#filter').selectOption('기본 구성 차이');
  assert.equal(await page.locator('#source i.peer').count(),1);
  const url=await page.locator('#selected').getAttribute('href');
  assert(url?.endsWith('#reading-1-vs-2'));
  await page.locator('#enlarge').click();
  assert.match(await page.locator('#zoomPeer').innerText(),/실선: 첫 실행.*점선: 둘째 실행/);
  assert.equal(await page.locator('#full i.peer').count(),1);
  await page.keyboard.press('Escape');
  await page.locator('#addNote').press('Enter');
  assert.match(await page.locator('#scopeSize').innerText(),/100 × 30/);
  assert.equal(await page.locator('#otherBoxes span').count(),0);
  await page.keyboard.press('Escape');
  await page.locator('#peer').selectOption('0');
  assert.equal(await page.locator('#source i').count(),1);
  const third={...report,model:'셋째 실행',findings:[{...finding,box:[8,8,100,45],decision:'composite'}]};
  const split=evaluateDiscovery(data,[left,right,third]);
  assert('readings' in split);
  await page.setContent(discoveryReport(split,undefined,[original]));
  assert.match(await page.locator('#screens').innerText(),/판정 차이/);
  assert.doesNotMatch(await page.locator('#screens').innerText(),/기본 구성 차이/);
  assert.equal(await page.locator('#peer option').count(),3);
});

test('표시 위치가 더 많은 첫 화면보다 실제 판정이 갈린 화면을 우선 열되 전체 원본 순서는 보존한다',async t=>{
  const left={...report,findings:[finding,{...finding,screen:2}]};
  const right={...report,model:'다른 관찰',findings:[{...finding,box:[400,20,90,45]},{...finding,screen:2,decision:'reuse'}]};
  const result=evaluateDiscovery(evidence,[left,right]);
  assert('readings' in result);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.setContent(discoveryReport(result,snapshot));
  assert.match(await page.locator('#heading').innerText(),/화면 2/);
  assert.match(await page.locator('#screens button').first().innerText(),/판정 차이/);
  await page.locator('#filter').selectOption('all');
  assert.match(await page.locator('#screens button').first().innerText(),/화면 1/);
  assert.match(await page.locator('#heading').innerText(),/화면 2/);
});

test('이미지 사전 검수는 이견이 있는 화면부터 표시하고 다른 판정과 원본 위치를 한 번씩 보여 준다', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'gyol-report-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(3500);
  const paths = [join(dir, 'first.png'), join(dir, 'second.png')];
  for (const [i, path] of paths.entries()) {
    await page.setContent(`<h1>${i === 0 ? '도착' : '출발'}</h1><div>기본 안내</div>`);
    await page.screenshot({ path });
  }
  const data = await imageEvidence(paths);
  const prompt = evaluateDiscovery(data,[]);
  assert('questions' in prompt);
  assert.deepEqual(prompt.questions,{});
  assert(!prompt.instructions.some(line=>line.includes('regionIds')));
  const hostile = '</script><img src="https://example.org/untrusted">';
  const files = ['a', 'b', 'c'].map((model, index) => {
    const file = join(dir, `${model}.json`);
    writeFileSync(file, JSON.stringify({ model, fingerprint: data.fingerprint, findings: [
      { ...finding, box: index ? [31, 41, 50, 20] : finding.box, decision: index ? 'reuse' : 'compose' },
      { ...finding, screen: 2, observed: hostile, box: [20 + index, 30, 240, 90], decision: index ? 'compose' : 'domain' },
    ] }));
    return file;
  });
  const args = [join(import.meta.dirname, '../src/cli/hwamyeon-gyeol.ts'), 'review', ...paths.flatMap(p => ['--image', p])];
  const cli = spawnSync(process.execPath, [...args, 'discover', ...files, '--out', dir], { encoding:'utf8' });
  assert.equal(cli.status, 0, cli.stderr);
  const html = join(dir, 'discovery.html');
  assert.doesNotMatch(readFileSync(html, 'utf8'), /first\.png|second\.png/);
  await page.goto(pathToFileURL(html).href);
  assert.equal(await page.locator('#screens button').count(), 1);
  assert.match(await page.locator('#heading').innerText(), /화면 2/);
  assert.equal(await page.locator('#findings article').count(), 3);
  assert.equal(await page.locator('#findings article > p').first().innerText(), hostile);
  assert.equal(await page.locator('img[src^=http]').count(), 0);
  const last = page.locator('#findings article').last();
  await last.locator('summary').click();
  await last.locator('button').press('Enter');
  assert.match(await page.locator('#coords').innerText(), /x 22,/);
  assert(await page.locator('#evidence + article button[aria-pressed=true]').isVisible());
  assert.equal(await page.locator('#findings article>button[aria-pressed=true]').count(),1);
  assert(await last.locator('button').evaluate(el => el.getBoundingClientRect().bottom < innerHeight));
  await page.getByLabel('영역선 표시').uncheck();
  assert(await page.locator('#source i').isHidden());
  await page.getByLabel('영역선 표시').check();
  assert(await page.locator('#source i').isVisible());
  await page.locator('#source button').click();
  assert(await page.locator('dialog[open] img').evaluate((img) => (img as HTMLImageElement).naturalWidth === 390));
  await page.keyboard.press('Escape');
  await page.locator('#filter').selectOption('all');
  await page.locator('#screens button').first().click();
  assert.match(await page.locator('#heading').innerText(), /화면 1/);
  assert.equal(await page.locator('#findings article').filter({hasText:'범위 차이'}).count(), 1);
  assert.doesNotMatch(await page.locator('#findings').innerText(), /판정 차이/);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('#screens button').last().click();
  assert(await last.locator('details[open]').isVisible());
  assert.match(await page.locator('#coords').innerText(), /x 22,/);
  for (const size of [{width:770,height:385},{width:820,height:1180}]) {
    await page.setViewportSize(size);
    await last.locator('button').press('Enter');
    assert(await page.locator('#source').evaluate(pane => {
      const rect = pane.getBoundingClientRect(), img = pane.querySelector('img')!.getBoundingClientRect();
      return img.height > 60 && img.bottom < rect.bottom && img.top > rect.top;
    }));
  }
  await page.getByRole('button',{name:'원본 확대',exact:true}).press('Enter');
  assert(await page.locator('dialog[open]').isVisible());
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:1200,height:800});
  await page.locator('.layout > #evidence').waitFor();
  assert.equal(await page.locator('#source img').count(), 1);
  await page.setViewportSize({width:320,height:640});
  await page.locator('#evidence + article details[open]').waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
