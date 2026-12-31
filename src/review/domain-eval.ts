import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { record, requireThat, text } from '../cli/contract.ts';
import { discoveryRegions, questionsFor } from '../screen/domain-discovery.ts';
import { surfaceLabel, type Box, type Snapshot } from '../screen/observe-screen.ts';
import { compileScreen } from '../screen/screen-system.ts';

interface Evidence {
  fingerprint: string;
  screens: { screen: number; width: number; height?: number; limit?: string }[];
  regions: ReturnType<typeof discoveryRegions>;
  source: 'snapshot' | 'image';
}

export function snapshotEvidence(snapshot: Snapshot): Evidence {
  const { fingerprint } = compileScreen(snapshot);
  return { source: 'snapshot', fingerprint, regions: discoveryRegions(snapshot),
    screens: (snapshot.screens ?? ['']).map((_, i) => {
      const limit = snapshot.surfaceLimits?.[i];
      return { screen:i+1, width:snapshot.viewport[0], ...(limit ? {limit:surfaceLabel(limit)} : {}) };
    }) };
}

// Hash the ordered originals, not paths, model names, captions or a previous model's answers.
export async function imageEvidence(paths: string[], originals?: string[]): Promise<Evidence> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    const hash = createHash('sha256');
    const screens = [];
    for (const path of paths) {
      const bytes = readFileSync(path);
      hash.update(createHash('sha256').update(bytes).digest());
      const url = 'data:application/octet-stream;base64,' + bytes.toString('base64');
      const size = await page.evaluate(async src => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return { width: image.naturalWidth, height: image.naturalHeight };
      }, url);
      originals?.push(url);
      screens.push({ screen: screens.length + 1, ...size });
    }
    return { source: 'image', fingerprint: hash.digest('hex'), screens, regions: [] };
  } finally {
    await browser.close();
  }
}

const decisions = {
  reuse: '기본 부품이나 의미에 맞는 문서 요소로 충분하다.',
  variant: '같은 역할에서 표현이나 설정만 달라지고 별도 요소 간 동기화가 필요 없다.',
  compose: '기본 부품을 조합하고 선택 조건·결과 계산·문구 변경은 화면에서 맡는다.',
  composite: '여러 요소가 범용 값·조작 규칙을 함께 지킨다. 하위 표시를 옵션으로 켜도 내부 연결이 필요할 수 있다.',
  domain: '화면의 데이터와 업무 규칙을 떼어도 기본 부품 조합으로 표현하기 어려운 고유한 표시·조작이 남는다.',
  pattern: '여러 단계의 진행·완료·복귀를 설명하는 과업 흐름이다.',
  exclude: '독립 역할이 없는 이유를 확인했다.',
  hold: '판정을 가를 추가 근거가 필요하다.',
};
function isDecision(value: unknown): value is keyof typeof decisions {
  return typeof value === 'string' && Object.hasOwn(decisions, value);
}
const fields = {
  role: '서비스에서 맡는 역할', observed: '원본에서 확인한 위치와 실제 값·표식',
  invariant: '일반 부품으로 바꾸면 사라지는 관계 또는 별도 규칙이 필요 없는 이유',
  outcome: '사용자가 구별하거나 결정할 수 있는 결과', pageOwns: '화면에 남길 데이터·정책·조작',
  alternative: '기본 조합과의 차이, 대조한 공개 사례의 출처와 같은 점·다른 점 또는 찾지 못한 조사 범위', counterexample: '같은 판단을 적용하면 틀리는 예',
  unknown: '추가로 확인해야 하는 근거와 검증 한계',
};

interface Observation {
  screen: number;
  box: Box;
  targets?: Box[];
  regionIds?: number[];
  decision: keyof typeof decisions;
  role: string;
  observed: string;
}
type Finding = Observation & Record<keyof typeof fields, string> & { origin: 'requested' | 'discovered' };

export type ReviewUnit = 'appearance' | 'behavior';

export interface StateComparison {
  screen: number;
  box: Box;
  targets?: Box[];
  trigger: string;
}

function readPosition(evidence: Evidence, screen: unknown, box: unknown, targets?:unknown) {
  const source = evidence.screens.find(s => s.screen === screen);
  const within = (b:unknown):b is Box => Array.isArray(b) && b.length===4 && b.every(Number.isSafeInteger) &&
    b[0]>=0 && b[1]>=0 && b[2]>0 && b[3]>0 &&
    (source?.height===undefined || (b[0]+b[2]<=source.width && b[1]+b[3]<=source.height));
  requireThat(source && within(box),'원본 화면 번호와 영역 [x, y, 너비, 높이]를 확인하세요.');
  if (targets===undefined) return {screen:source.screen,box};
  requireThat(evidence.source==='image' && Array.isArray(targets) && targets.length && targets.every(within) &&
    new Set([String(box),...targets.map(String)]).size===targets.length+1,
    '이미지의 연결 위치는 같은 원본 안에서 중복 없이 지정하세요.');
  return {screen:source.screen,box,targets};
}

const allowed = new Set(['screen', 'box', 'targets', 'regionIds', 'origin', 'decision', ...Object.keys(fields)]);
function readObservation(value: Record<string, unknown>, evidence: Evidence, index: number): Observation {
  const { decision, regionIds } = value;
  let { screen, box } = value;
  if (regionIds !== undefined) {
    requireThat(Array.isArray(regionIds) && regionIds.length > 0 && new Set(regionIds).size === regionIds.length &&
      regionIds.every(id => Number.isSafeInteger(id) && evidence.regions[id - 1]?.id === id),
      '같은 원본의 유효한 영역 번호를 중복 없이 지정하세요.');
    const first = evidence.regions[regionIds[0] - 1];
    requireThat(regionIds.every(id => evidence.regions[id - 1].screen === first.screen) &&
      (screen === undefined || screen === first.screen) &&
      (box === undefined || (Array.isArray(box) && box.length === 4 && box.every((n, i) => n === first.box[i]))),
      '같은 화면의 영역만 연결하고 첫 영역과 다른 위치를 지정하지 마세요.');
    screen = first.screen;
    box = first.box;
  }
  const position = readPosition(evidence,screen,box,value.targets);
  if (!isDecision(decision))
    throw Error(`발견 ${index + 1}: decision은 ${Object.keys(decisions).join(', ')} 중 하나여야 합니다. 구조 신호는 판정이 아니며 공용화·승인은 별도입니다.`);
  requireThat(text(value.role) && text(value.observed), '역할과 원본 관찰이 필요합니다.');
  requireThat(Object.keys(value).every(key => allowed.has(key)), '지원하지 않는 발견 항목 필드입니다.');
  return { ...value, ...position, decision,
    role: value.role, observed: value.observed };
}

function readFinding(value: unknown, evidence: Evidence, index: number): Finding {
  requireThat(record(value), '발견 항목은 객체여야 합니다.');
  requireThat(value.origin === 'requested' || value.origin === 'discovered', '요청과 자발적 발견을 구분하세요.');
  for (const key of Object.keys(fields)) requireThat(text(value[key]), `판정 근거 누락: ${key}`);
  return readObservation(value, evidence, index) as Finding;
}

// A substantial intersection is a prompt to compare, never proof of semantic equivalence.
function extent(a: Box, b: Box) {
  const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 'apart';
  const areaA = a[2] * a[3], areaB = b[2] * b[3];
  if (2 * w * h >= Math.max(areaA, areaB)) return 'similar';
  // A tightly cropped child inside a larger annotation warrants inspection, not credit.
  return 5 * w * h >= 4 * Math.min(areaA, areaB) ? 'nested' : 'apart';
}

// A target can serve unrelated actions (e.g. moving and reordering a list).
// Coordinates alone can identify one primary area, never every relation that
// mentions it. Explicit citations can still cover multiple areas.
function primaryArea(item: Observation, evidence: Evidence) {
  let match: number | undefined;
  let probe: number | null | undefined;
  for (const region of evidence.regions) {
    if (region.screen !== item.screen || extent(item.box,region.box) !== 'similar') continue;
    if (region.signals.includes('actionLimit') || region.signals.includes('actionScope')) {
      // A pointer check at the same button must not hide its purpose, and
      // citing only its glyph does not cover the full receiver.
      if (!region.targets?.some(box=>String(box)===String(item.box)))
        probe=probe===undefined ? region.id : null;
      continue;
    }
    if (match !== undefined) return;
    match=region.id;
  }
  return match ?? probe ?? undefined;
}

function anchors(item: Observation, evidence: Evidence) {
  if (item.regionIds) return item.regionIds;
  const id=primaryArea(item,evidence);
  return id===undefined ? [] : [id];
}

function compareLocation(a: Observation, b: Observation, evidence: Evidence) {
  if (a.screen !== b.screen) return 'apart';
  if (a.targets || b.targets) {
    // The space between connected marks is not a match. Match each part
    // once; a report mentioning only a subset still needs a scope check.
    const left=[a.box,...(a.targets??[])], right=[b.box,...(b.targets??[])];
    if (!left.some(box=>right.some(other=>extent(box,other)!=='apart'))) return 'apart';
    if (left.length!==right.length) return 'nested';
    // A mark near two neighbors must not steal the only counterpart of
    // another mark. Reassign earlier matches as needed, independent of order.
    const owners=new Map<number,number>();
    function pair(index:number,visited:Set<number>):boolean {
      for (const [i,other] of right.entries()) {
        if (visited.has(i) || extent(left[index],other)!=='similar') continue;
        visited.add(i);
        const prior=owners.get(i);
        if (prior!==undefined && !pair(prior,visited)) continue;
        owners.set(i,index);
        return true;
      }
      return false;
    }
    return left.every((_,i)=>pair(i,new Set())) ? 'similar' : 'nested';
  }
  if (!a.regionIds && !b.regionIds) return extent(a.box, b.box);
  if (a.regionIds && b.regionIds) {
    const other = b.regionIds;
    if (!a.regionIds.some(id => other.includes(id))) return 'apart';
    return a.regionIds.length === other.length && a.regionIds.every(id => other.includes(id)) ? 'similar' : 'nested';
  }
  const ids = a.regionIds ?? b.regionIds!;
  const uncited = a.regionIds ? b : a;
  for (const id of ids) {
    const region = evidence.regions[id - 1];
    const match = extent(region.box, uncited.box);
    if (match === 'similar' && ids.length===1 && primaryArea(uncited,evidence)===id) return 'similar';
    if (match !== 'apart' || region.targets?.some(target=>extent(target,uncited.box)!=='apart')) return 'nested';
  }
  return 'apart';
}

function readUnit(value:unknown):ReviewUnit|undefined {
  requireThat(value===undefined || value==='appearance' || value==='behavior',
    '판정 단위는 보이는 구성 또는 조작과 상태만 지정할 수 있습니다.');
  return value;
}

function reviewedFacts(input: unknown, evidence: Evidence) {
  requireThat(record(input) && input.fingerprint === evidence.fingerprint && Array.isArray(input.findings) &&
    input.findings.length, '검수 기준은 같은 원본의 비어 있지 않은 판정이어야 합니다.');
  const items = input.findings.map((value, i) => {
    requireThat(record(value), '검수 항목이 필요합니다.');
    const { accept = [], note, comparison, unit, requiredEvidence = [], unresolved = [], counterexamples = [], ...rest } = value;
    requireThat(note === undefined || text(note), '검수 메모는 비어 있지 않은 문장이어야 합니다.');
    for (const [name, entries] of Object.entries({ requiredEvidence, unresolved, counterexamples }))
      requireThat(Array.isArray(entries) && entries.every(text),
        `${name}은 비어 있지 않은 문장 배열이어야 합니다.`);
    const finding = readObservation(rest, evidence, i);
    requireThat(Array.isArray(accept) && accept.every(isDecision),
      '추가 허용 판정을 확인하세요.');
    let after: StateComparison | undefined;
    if (comparison !== undefined) {
      requireThat(evidence.source === 'image' && record(comparison) && text(comparison.trigger) &&
        comparison.screen !== finding.screen && Object.keys(comparison).every(k => ['screen','box','targets','trigger'].includes(k)),
        '조작 후 원본은 다른 이미지로 지정하고 확인한 조작을 적으세요.');
      after = { ...readPosition(evidence,comparison.screen,comparison.box,comparison.targets), trigger:comparison.trigger };
    }
    return { id: i + 1, finding, accepted: [...new Set([finding.decision, ...accept])], note, after,
      unit:readUnit(unit), requiredEvidence:requiredEvidence as string[], unresolved:unresolved as string[],
      counterexamples:counterexamples as string[] };
  });
  // Bind replies to the exact observed facts, never to answer labels or reviewer identity.
  const facts = items.map(({ id, finding: f, after, unit, requiredEvidence, unresolved }) => ({
    id, screen: f.screen, box: f.box, regionIds: f.regionIds, observed: f.observed,
    ...(f.targets ? {targets:f.targets} : {}),
    ...(unit ? {unit} : {}),
    ...(after ? { comparison:after } : {}),
    ...(requiredEvidence.length ? {requiredEvidence} : {}),
    ...(unresolved.length ? {unresolved} : {}),
  }));
  const fingerprint = createHash('sha256').update(JSON.stringify([evidence.fingerprint, facts])).digest('hex');
  return { fingerprint, facts, items };
}

type Citation = { requirement: number; factId: number; quote: string; basis: string; stage?: 'before' | 'after' };
type Answer = { id: number; decision: keyof typeof decisions; reason: string;
  citations?: Citation[]; unanswered?: number[] };

// A sentence can legitimately support more than one claim. Surface reused
// evidence for review rather than treating it as independent corroboration.
function repeatedRequirements(citations: Citation[] | undefined) {
  if (!citations || citations.length < 2) return [];
  const first = new Map<string, number>();
  const repeated = new Set<number>();
  for (const {stage = 'before', quote, requirement} of citations) {
    const key = `${stage}:${quote.trim().replace(/\s+/g, ' ')}`;
    const prior = first.get(key);
    if (prior === undefined) first.set(key, requirement);
    else if (prior !== requirement) repeated.add(prior).add(requirement);
  }
  return [...repeated].sort((a, b) => a - b);
}

export function evaluateDiscovery(evidence: Evidence, reports: unknown[], feedback?: unknown, mode: 'auto' | 'inspect' = 'auto') {
  const reference = feedback === undefined ? undefined : reviewedFacts(feedback, evidence);
  const boundaryRules = [
    '기본 부품이나 행·열 제목처럼 문서 구조로 관계가 보존되면 reuse입니다. 표현이나 설정만 다른 경우와 별도 요소 사이의 동기화를 구별하세요.',
    '선택 조건·결과 계산·후속 항목 노출은 먼저 화면에 남겨 보세요. 기본 부품으로 충분하면 compose입니다. 여러 요소가 다른 과업에서도 같은 값 변경·초기화·접근성 연결을 함께 보장해야 한다면 composite를 검토하세요.',
    '읽기 전용 정보도 조사합니다. 업무 규칙을 밖으로 옮긴 뒤에도 위치·시점·표식과 대상의 고유한 대응을 잃으면 domain을 검토하세요. 태그로 그릴 수 있다는 사실만으로 그 대응이 보존되는 것은 아닙니다. 이름이나 반복 횟수만으로는 부족합니다.',
    '관찰되지 않은 금지·고정·초기화 동작을 근거로 삼지 마세요. 조작 후 변화가 없었다는 사실과 변경할 수 없다는 주장을 구별하세요. 확인하지 않은 조건이 구현 경계를 실제로 가를 때만 hold를 사용하세요.',
  ];
  if (!reports.length && mode === 'auto' && reference) return {
    schema: 'boundary-review/1', fingerprint: reference.fingerprint, facts: reference.facts, decisions,
    instructions: [
      '아래 관찰 사실만으로 각 항목의 가장 작은 구현 경계를 정하세요. 이름·위치만으로 동작을 추측하지 마세요.',
      ...(reference.facts.some(f=>f.unit) ? ['unit이 있으면 지정한 단위만 판정하세요. appearance는 화면에 보이는 요소와 배치, behavior는 입력·상태·피드백의 연결입니다. 같은 위치라도 다른 단위의 결론으로 대신하지 마세요.'] : []),
      ...boundaryRules,
      '기본 부품으로 충분한지, 다른 과업에서 같은 연결을 재사용할 근거가 있는지 대조하세요. 근거가 부족하면 hold와 확인할 조건을 적으세요.',
      ...(reference.facts.some(f => f.comparison) ? ['comparison은 같은 과업의 조작과 결과 위치입니다. 전후 두 장을 독립 사용처 두 곳으로 세지 마세요.'] : []),
      '각 id의 requiredEvidence를 따로 확인하세요. citations에는 같은 id의 observed 원문 또는 comparison.trigger에서 직접 인용한 구절과 요구 번호, 그 구절이 자신의 판정을 뒷받침하는 이유(basis)를 적으세요. 출처만 기계적으로 확인하며 타당성은 사람이 다시 봅니다.',
      '요구 번호는 항목마다 1부터 셉니다. 아직 확인하지 못한 번호는 인용 대신 unanswered에, 남은 검증 조건은 reason에 적으세요. 필수 근거가 없는 항목의 인용은 채점하지 않습니다.',
      '각 id에 한 번씩, response 형식으로만 답하세요.',
    ],
    response: { fingerprint: reference.fingerprint, model: '실행 식별자', answers: reference.facts.map(({id, requiredEvidence}) => ({
      id, decision: Object.keys(decisions).join(' | '), reason: '근거와 판정을 바꿀 조건',
      citations: requiredEvidence?.map((_, i) => ({ requirement:i+1, factId:id, quote:'해당 관찰의 원문 구절',
        basis:'이 구절이 판정을 지지하는 이유', stage:'before' })) ?? [], unanswered: [],
    })) },
  };
  if (!reports.length && mode === 'auto') return {
    schema: 'domain-discovery/1', ...evidence,
    instructions: [
      '같은 순서의 원본에서 요청 밖에 있는 데이터와 관계를 먼저 자유롭게 찾으세요. 카드 내부·주석·단일 사용처도 살펴보세요.',
      ...(evidence.screens.some(s=>s.limit) ? ['limit가 있는 화면은 표시된 범위만 조사하세요. 가려진 본문은 미확인입니다.'] : []),
      ...(evidence.regions.some(r=>r.signals.includes('actionLimit') || r.signals.includes('actionScope')) ? [
        'actionScope의 box는 버튼이나 입력이고 targets는 연결된 그림이나 글자입니다. 둘을 별도 동작으로 세지 마세요. actionLimit는 현재 위치의 제약입니다. 포인터 도달과 실제 실행·키보드 동작은 다릅니다.',
      ] : []),
      '한 의미를 지키는 최소 경계를 기록하세요. 설명 대상에 종속된 범례를 떼거나 화면 전체를 묶지 마세요. 정지 화면의 값만 보고 실제 입력 제약·정렬·복구 동작을 단정하지 말고 unknown에 확인 방법을 적으세요.',
      '관계 발견과 부품 분리는 별개입니다. 기본 요소로 충분해도 발견한 관계를 남기세요. 문서라면 제목·표기·조작·목록의 경계를 구별하세요.',
      ...(evidence.regions.some(r=>r.signals.includes('cardCheckbox') || r.signals.includes('cardRadio')) ? [
        'CardCheckbox와 CardRadio는 카드로 표시한 체크박스와 라디오입니다. 글자·여백을 눌렀을 때와 키보드로 선택했을 때를 대조하세요. 카드 외형만으로 서비스 전용 부품으로 판정하지 마세요.',
      ] : []),
      ...(evidence.regions.some(r=>r.signals.includes('statusBanner')) ? [
        '상태 안내는 제목·가능한 일·후속 행동을 함께 읽으세요. 모집 마감이나 결제 제한 같은 정책은 화면이 정하고, 이동 링크와 실행 버튼의 역할은 유지합니다.',
      ] : []),
      ...(evidence.regions.some(r=>r.signals.includes('hexColorInput')) ? [
        '색상과 HEX 입력의 양방향 연결은 대비 산식의 근거가 아닙니다. 잘못된 값을 넣을 때 어떤 결과만 보류하고 어떤 비교는 유지해야 하는지 확인하세요.',
      ] : []),
      ...(evidence.regions.some(r=>r.signals.some(s=>['imageComparison','sliderInput','dimensionInput','exportResult'].includes(s))) ? [
        '화면의 목적을 컴포넌트 이름으로 쓰지 마세요. 한 값을 두 방식으로 입력하는지, 두 값이 비율 잠금 상태에서만 함께 변하는지 대조하세요. 인코딩·단위·파일 제한 등 사용하는 화면의 규칙과 구분하세요.',
        '같은 화면에서 별도로 편집하는 두 결과를 한 설정으로 합치지 마세요. 입력·미리보기·실제 저장 결과를 구별하세요.',
      ] : []),
      ...boundaryRules,
      '다른 과업에서도 같은 변경·오류·복구가 필요한지 공개 사례와 대조하세요. 로컬 작업본은 독립 사례가 아니며 외부 사례는 이 제품의 공용화 증거가 아닙니다.',
      ...(evidence.regions.length ? [
        '자유 조사 후에만 questions와 대조하세요. 단서는 필수 목록이 아닙니다. 일치하면 screen과 box 대신 regionIds: [영역 번호]로 같은 화면의 한 곳 이상을 인용하고, 다른 발견은 직접 위치를 지정하세요.',
      ] : []),
      ...(evidence.source==='image' ? ['같은 역할의 위치가 떨어져 있으면 box 외의 사각형은 targets 배열에 따로 적어 사이의 다른 조작을 빼세요.'] : []),
      `response 형식으로만 답하세요. 화면은 1부터, box는 ${evidence.source==='image'?'원본 이미지':'문서 CSS'} 픽셀입니다. decision은 decisions의 키만 쓰며, 발견이 없으면 빈 배열을 허용합니다.`,
    ],
    questions:questionsFor(evidence.regions), decisions, response: { fingerprint: evidence.fingerprint, model: '모델·버전 또는 실행 식별자', findings: [
      { screen: 1, box: '[x, y, width, height]', origin: 'requested | discovered', decision: Object.keys(decisions).join(' | '), ...fields },
    ] },
  };
  const models = new Set<string>();
  const boundaries = new Map<string, Map<number, Answer>>();
  const readings = reports.flatMap(report => {
    requireThat(record(report), '판정 객체가 필요합니다.');
    requireThat(text(report.model), '모델 또는 실행 식별자가 필요합니다.');
    const model = report.model.trim();
    requireThat(!(report.answers === undefined ? models : boundaries).has(model),
      '같은 단계의 모델 또는 실행 식별자가 중복되었습니다.');
    if (report.answers !== undefined) {
      requireThat(reference && report.fingerprint === reference.fingerprint && report.findings === undefined,
        '경계 답변은 같은 관찰 사실의 검수 기준과 함께 대조하세요.');
      const answers = report.answers;
      requireThat(Array.isArray(answers) && answers.length === reference.items.length &&
        answers.every(a => record(a) && Number.isSafeInteger(a.id) && typeof a.id === 'number' &&
          a.id >= 1 && a.id <= answers.length && text(a.reason) &&
          isDecision(a.decision)) &&
        new Set(answers.map(a => a.id)).size === answers.length, '모든 검수 번호에 판정과 근거를 하나씩 적으세요.');
      for (const answer of answers as Answer[]) {
        const fact = reference.facts[answer.id - 1];
        requireThat(answer.citations === undefined || Array.isArray(answer.citations), '근거 인용 배열을 확인하세요.');
        requireThat(answer.unanswered === undefined || Array.isArray(answer.unanswered), '미확인 번호 배열을 확인하세요.');
        const required = fact.requiredEvidence?.length ?? 0;
        const seen = new Set<number>();
        for (const citation of answer.citations ?? []) {
          requireThat(record(citation) && Number.isSafeInteger(citation.requirement) &&
            citation.requirement >= 1 && citation.requirement <= required &&
            citation.factId === answer.id && text(citation.quote) && text(citation.basis) &&
            (citation.stage === undefined || citation.stage === 'before' || citation.stage === 'after') &&
            Object.keys(citation).every(k => ['requirement','factId','quote','basis','stage'].includes(k)),
            '근거 인용은 같은 판정 단위의 요구 번호와 원본 구절이어야 합니다.');
          const source = citation.stage === 'after' ? fact.comparison?.trigger : fact.observed;
          requireThat(!!source && source.includes(citation.quote.trim()), '근거 인용이 해당 단위의 원본 관찰·조작과 다릅니다.');
          seen.add(citation.requirement);
        }
        requireThat(answer.unanswered?.every(n => Number.isSafeInteger(n) && n >= 1 && n <= required &&
          !seen.has(n)) ?? true, '미확인 번호는 해당 단위의 인용과 겹칠 수 없습니다.');
        requireThat(new Set(answer.unanswered ?? []).size === (answer.unanswered?.length ?? 0),
          '미확인 번호가 중복되었습니다.');
      }
      boundaries.set(model, new Map(answers.map(a => [a.id, a])));
      return [];
    }
    models.add(model);
    requireThat(report.fingerprint === evidence.fingerprint, '동일한 원본·순서의 판정만 대조할 수 있습니다.');
    requireThat(Array.isArray(report.findings), 'findings 배열이 필요합니다.');
    const findings = report.findings.map((item, i) => readFinding(item, evidence, i));
    const covered = new Set(findings.flatMap(f => anchors(f, evidence)));
    // Pointer diagnostics help inspect a finding; they are not more domain roles to score.
    const unexamined = evidence.regions.filter(region => !covered.has(region.id) &&
      !region.signals.includes('actionLimit') && !region.signals.includes('actionScope')).map(region => region.id);
    const emptyScreens = evidence.screens.filter(s => !findings.some(f => f.screen === s.screen)).map(s => s.screen);
    const discovered = findings.filter(f => f.origin === 'discovered' && f.decision === 'domain').length;
    return { model, findings, discovered, unexamined, emptyScreens };
  });
  const comparisons = readings.flatMap((a, index) => readings.slice(index + 1).map(b => {
    const pairs = [];
    const onlyA = [], onlyB = new Set(b.findings.keys());
    for (const [i, left] of a.findings.entries()) {
      let matched = false;
      for (const [j, right] of b.findings.entries()) {
        const location = compareLocation(left, right, evidence);
        if (location === 'apart') continue;
        const basic = location==='similar' && (
          left.decision==='reuse' && right.decision==='compose' ||
          right.decision==='reuse' && left.decision==='compose');
        pairs.push({ left: i + 1, right: j + 1, differentDecision: left.decision !== right.decision,
          ...(location === 'nested' ? { differentExtent: true } : {}),
          ...(basic ? {basicComposition:true} : {}) });
        matched = true;
        onlyB.delete(j);
      }
      if (!matched) onlyA.push(i + 1);
    }
    return { left: a.model, right: b.model, pairs, onlyLeft: onlyA, onlyRight: [...onlyB].map(j => j + 1) };
  }));
  const checks = reference?.items.map(({ id, finding, accepted, note, after, unit,
    requiredEvidence, unresolved, counterexamples }) => {
    const regionIds = anchors(finding, evidence);
    const discovery = readings.map(({ model, findings }) => {
      const matches: number[] = [], nested: number[] = [];
      for (const [i, candidate] of findings.entries()) {
        const location = compareLocation(finding, candidate, evidence);
        if (location === 'similar') matches.push(i + 1);
        if (location === 'nested') nested.push(i + 1);
      }
      let next = '같은 의미인지 확인';
      if (matches.length > 1) next = '분리·중복 확인';
      else if (nested.length) next = '표시 범위 차이 확인';
      else if (!matches.length) next = evidence.source === 'snapshot' && !regionIds.length
        ? '구조 단서 확인' : '원본에서 누락 확인';
      return { model, matches, nested, next };
    });
    const boundary = Array.from(boundaries, ([model, answers]) => {
      const answer = answers.get(id)!;
      const cited = new Set(answer.citations?.map(c => c.requirement) ?? []);
      const missing = requiredEvidence.map((_, i) => i + 1).filter(n => !cited.has(n));
      const unjudged = !requiredEvidence.length;
      const repeated = repeatedRequirements(answer.citations);
      const differs = finding.decision !== 'hold' && !accepted.includes(answer.decision);
      const decidable = !unjudged && !accepted.includes('hold') && !unresolved.length;
      const next = unjudged ? '근거 미검증'
        : answer.decision === 'hold'
          ? decidable ? '불필요한 보류 검토' : '보류 조건 확인'
          : missing.length || finding.decision === 'hold' ? '근거 없는 단정'
          : repeated.length ? '같은 인용 재검토'
          : differs ? '경계 근거 대조' : '근거 인용 · 허용 범위 검토';
      return { model, decision: answer.decision, reason: answer.reason, next, differs, decidable, repeated,
        citations: answer.citations ?? [], missing, unanswered: answer.unanswered ?? [],
        unjudged };
    });
    return { id, screen: finding.screen, box: finding.box, role: finding.role, observed: finding.observed,
      ...(finding.targets ? {targets:finding.targets} : {}),
      accepted, regionIds, citedRegionIds: finding.regionIds, note, comparison:after, unit,
      requiredEvidence, unresolved, counterexamples, discovery, boundary };
  });
  const boundary = checks?.flatMap(check => check.boundary) ?? [];
  const counts = { answers:boundary.length, evidenceRequired:checks?.reduce((n,c)=>n+c.requiredEvidence.length,0) ?? 0,
    evidenceSlots:checks?.reduce((n,c)=>n+c.requiredEvidence.length*c.boundary.length,0) ?? 0,
    claims:boundary.filter(b=>!b.unjudged && b.decision!=='hold').length,
    decidable:boundary.filter(b=>b.decidable).length,
    unsupported:boundary.filter(b=>b.next==='근거 없는 단정').length,
    repeated:boundary.filter(b=>b.repeated.length).length,
    unnecessaryHolds:boundary.filter(b=>b.next==='불필요한 보류 검토').length,
    unresolved:checks?.reduce((n,c)=>n+c.boundary.filter(b=>c.unresolved.length || b.unanswered.length ||
      b.next==='보류 조건 확인').length,0) ?? 0,
    unjudged:boundary.filter(b=>b.unjudged).length };
  return { schema: 'domain-comparison/1', ...evidence, readings, comparisons, checks, counts,
    limit: '인용의 출처만 기계적으로 확인합니다. 미확인·근거 없는 단정·불필요한 보류 검토는 사람의 결론이나 모델 점수가 아닙니다. 경계는 같은 관찰 사실에 대한 별도 답변만 대조합니다.' };
}
