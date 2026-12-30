import type { ComponentFamily } from './screen-inventory.ts';
import type { DomainRegion, Snapshot } from './observe-screen.ts';

// A match is a reason to investigate, not a usability violation. Nothing here
// grants a component approval or infers how the interface was authored.
export const research = {
  reachability: {
    title:'보이는 위치와 실제 조작 가능성', kind:'ClickWise · 2026.12 공개 원고 §3.1',
    url:'https://arxiv.org/abs/2612.11116',
    finding:'대상이 보이더라도 다른 창이 입력을 가로채거나 비활성 상태라면 위치를 맞히는 것만으로는 부족합니다.',
    question:'지금 이 위치에서 조작을 막는 조건이 있나요?',
    check:'가리는 요소와 비활성 표시를 구분합니다. 안전한 환경에서 제한을 풀고 같은 위치와 키보드 입력을 다시 대조하세요.',
    limit:'일부 지점의 포인터 검사나 비활성 선언만으로 실제 실행과 키보드 동작을 단정할 수 없습니다.',
  },
  recipient: {
    title:'누른 부분과 실제로 반응하는 버튼', kind:'GUI-TELL · 2026.12 공개 원고 §3.1',
    url:'https://arxiv.org/abs/2612.19140',
    finding:'클릭한 그림 하나나 전체 컨테이너 대신 실제 조작을 받는 범위를 찾으면 대상이 뒤바뀌는 오류를 줄일 수 있습니다.',
    question:'아이콘이나 체크 표시 옆을 눌러도 되나요?',
    check:'글자나 빈 곳을 눌러 보세요. 안쪽에 별도 링크가 있다면 그 링크를 눌렀을 때도 같은 항목이 선택되는지 구분합니다.',
    limit:'연결된 두 위치는 별도 사용처가 아닙니다. 주변 카드 전체가 같은 명령을 받는다는 뜻도 아닙니다.',
  },
  retention: {
    title:'경로 방문과 상태가 이어지는 과업', kind:'WebsiteBench · 2026.12 공개 원고 §3.3',
    url:'https://arxiv.org/abs/2612.39766',
    finding:'페이지 응답, 조작 직후 변화, 여러 단계를 거친 뒤의 상태 유지와 복구는 서로 다른 검사입니다.',
    question:'다음 단계로 갔다 돌아와도 필요한 선택이나 입력이 남나요?',
    check:'기준이 되는 선택을 만든 뒤 다음 단계와 복귀를 순서대로 기록하세요. 새로고침이나 재시작 뒤에도 남아야 한다면 그 시점에 다시 대조하세요.',
    limit:'초기화가 의도된 작업은 유지 대상에서 뺍니다. 한 단계의 성공이나 같은 주소를 다시 여는 것만으로는 확인할 수 없습니다.',
  },
  iterate: {
    title: '계산기를 거꾸로 쓰는 사람들', kind: 'NN/g · 이용자 관찰',
    url: 'https://www.nngroup.com/articles/calculator-expectations/#toc-people-use-calculator-tools-forward-and-backward-6',
    finding: '원하는 결과를 먼저 정하고 조건을 조금씩 바꾸며 맞춰 보는 사람도 있었습니다.',
    question: '한 조건만 바꿔 다시 계산할 수 있나요?',
    check: '다른 입력이 남는지, 수정 전 결과와 새 결과를 구분할 수 있는지 봅니다.',
    limit: '입력과 표가 서로 무관하거나 일회성 제출이라면 반복 계산을 전제하지 않습니다.',
  },
  context: {
    title: '입력 설명과 결과의 맥락', kind: 'NN/g · 계산기 설계 지침 8–11',
    url: 'https://www.nngroup.com/articles/recommendations-calculator/#toc-8-help-users-understand-inputs-8',
    finding: '낯선 입력은 해당 칸에서 설명하고 결과에는 그 숫자를 해석할 기준을 함께 제공합니다.',
    question: '수치의 단위와 적용 조건을 어디서 확인하나요?',
    check: '설명문을 찾으러 이동하지 않고도 값의 기준, 적용 범위와 예외를 말할 수 있는지 확인합니다.',
    limit: '단위가 명백한 단순 입력마다 도움말을 반복하거나 추정치를 확정값으로 바꾸지 않습니다.',
  },
  fields: {
    title: '양식의 묶음과 입력 순서', kind: 'NN/g · 양식 설계 지침 2–4',
    url: 'https://www.nngroup.com/articles/web-form-design/#toc-best-practices-for-web-form-design-1',
    finding: '레이블은 해당 필드 가까이에 두고, 입력 순서는 한 열을 따라가게 하는 것이 기본입니다.',
    question: '눈으로 읽는 순서와 Tab으로 이동하는 순서가 같은가요?',
    check: '레이블과 입력칸을 짝지어 보고, 첫 칸부터 실행까지 키보드로 따라갑니다.',
    limit: '서로 밀접한 짧은 값은 나란히 둘 수 있습니다. 입력과 읽기 전용 결과까지 한 열일 필요는 없습니다.',
  },
  formStudy: {
    title: '웹 양식 개선 지침 20개의 결합 효과', kind: 'Seckler 외 · CHI 2014 대조 실험',
    url: 'https://research.google/pubs/designing-usable-web-forms-empirical-evaluation-of-web-form-improvement-guidelines/',
    finding: '65명 대상 시선추적 실험에서 지침을 함께 적용한 양식은 제출 시도와 눈의 이동이 줄고 완료 시간이 짧아졌습니다.',
    question: '입력부터 오류 수정까지 어떤 단계를 다시 거치나요?',
    check: '같은 조건으로 시작해 입력 순서, 다시 입력할 값과 오류 수정 후의 초점을 대조합니다.',
    limit: '여러 지침을 묶어 비교한 실험입니다. 열 하나를 없앤 효과나 이 제품의 개선율로 해석할 수 없습니다.',
  },
  errors: {
    title: '입력 오류를 고치는 과정', kind: 'NN/g · 오류 복구 지침 3·7',
    url: 'https://www.nngroup.com/articles/errors-forms-design-guidelines/#toc-3-keep-error-messages-next-to-fields-4',
    finding: '문제를 고칠 때에도 해당 칸 곁에서 오류와 해결 방법을 읽을 수 있어야 합니다.',
    question: '잘못 입력한 칸에서 바로 고칠 수 있나요?',
    check: '잘못된 값으로 실행하고, 입력을 지우지 않은 채 오류 위치를 찾아 수정한 뒤 다시 실행합니다.',
    limit: '입력 도중의 미완성 값과 확정된 오류를 구분합니다. 결과가 없는 정상 상태도 오류가 아닙니다.',
  },
  workspace: {
    title: '기능을 줄이지 않고 혼잡 줄이기', kind: 'NN/g · 업무용 앱 지침 6–8',
    url: 'https://www.nngroup.com/articles/complex-application-design/#toc-6-reduce-clutter-without-reducing-capability-7',
    finding: '주요 작업과 보조 정보를 구별합니다. 중요한 대상을 드러내려면 주변의 강조를 덜어낼 수도 있습니다.',
    question: '설명이나 장식이 실제 작업보다 먼저 보이나요?',
    check: '같은 입력으로 실행한 뒤 원문과 결과를 대조하고, 필요한 명령과 안내를 다시 찾습니다.',
    limit: '전문가용 앱의 지침입니다. 생소한 조작에 필요한 설명이나 안전상 주의까지 감추지 않습니다.',
  },
  compare: {
    title: '비교할 정보를 나누지 않는 탭', kind: 'NN/g · 탭 사용 지침',
    url: 'https://www.nngroup.com/articles/tabs-used-right/#toc-when-to-use-tabs-2',
    finding: '함께 참조할 내용을 서로 다른 탭에 두면 사용자가 오가며 앞선 정보를 기억해야 합니다.',
    question: '한 번에 필요한 두 값을 번갈아 열어야 하나요?',
    check: '같이 읽는 자료와 서로 독립적인 도구를 구분하고, 이동 후 선택·입력·초점을 확인합니다.',
    limit: '한 번에 하나만 사용하는 독립 도구는 전환해도 됩니다. 좁은 화면에서 가로 병치를 강제하지 않습니다.',
  },
  payPeriod: {
    title: '기간과 금액을 묶는 기준', kind: '실제 도구 · 고용노동부 퇴직금 계산기',
    url: 'https://www.moel.go.kr/retirementpayCal.do',
    finding: '입사일과 퇴직일, 퇴직 전 3개월 임금, 연간 상여금의 계산 기간을 구별합니다.',
    question: '기간과 단위가 다른 값을 같은 기준으로 읽게 되지 않나요?',
    check: '기간이 다른 금액을 하나씩 고쳐 봅니다. 빈칸이 0으로 계산되거나 날짜 오류를 고칠 때 다른 값이 지워지면 배치를 다시 봅니다.',
    limit: '급여 양식의 사용 예입니다. 짧은 계산까지 복잡한 표로 만들거나 다른 서비스에 산식과 제도를 옮기지 않습니다.',
  },
  editor: {
    title: '작업 대상과 명령의 위치', kind: '실제 도구 · CyberChef',
    url: 'https://github.com/gchq/CyberChef#how-it-works',
    finding: '입력할 원문·적용할 연산·출력을 구분합니다. 긴 원문도 사용자가 작업하는 영역 안에 남습니다.',
    question: '긴 원문을 붙여 넣어도 작업을 계속할 수 있나요?',
    check: '긴 한 줄과 여러 줄을 각각 입력합니다. 실행이 밀려나거나, 원문을 고친 뒤 이전 결과를 현재 값으로 복사할 수 있으면 반려합니다.',
    limit: '작업 영역의 예입니다. 짧은 값 하나에 대형 편집기를 강제하거나 자동 실행·레시피를 추가하지 않습니다.',
  },
  match: {
    title: '검사 조건과 일치 정보', kind: '실제 도구 · regex101',
    url: 'https://regex101.com/',
    finding: '표현식과 플래그, 검사할 문자열, 일치 정보를 구분합니다.',
    question: '옵션 하나를 바꾼 뒤 어떤 원문과 대조하나요?',
    check: '조건을 하나만 바꾸고 같은 문자열로 다시 실행합니다. 문법 오류와 일치 항목 없음이 같아 보이거나 원문이 사라지면 반려합니다.',
    limit: '조건과 원문을 대조하는 예입니다. 여러 줄을 입력한다고 모두 정규식 검사기는 아닙니다.',
  },
  tools: {
    title: '항상 보이는 메뉴와 작업별 옵션', kind: '실제 도구 · Photopea',
    url: 'https://www.photopea.com/learn/workspace',
    finding: '상단 메뉴는 유지하고, 현재 도구의 옵션만 교체합니다. 문서가 작업 영역의 중심에 남습니다.',
    question: '작업이 달라져도 같은 크기의 칸을 반복하나요?',
    check: '작업 두 개를 오가며 입력, 초점, 현재 선택과 적용 가능한 명령을 확인합니다. 다른 도구의 결과나 옵션이 남으면 반려합니다.',
    limit: '도구 전환의 예입니다. 메뉴의 위치·패널 개수·색을 복제하거나 원문에 없는 탭을 추가하지 않습니다.',
  },
  route: {
    title: '선택한 역과 노선의 관계', kind: '실제 서비스 · 우이신설도시철도',
    url: 'https://www.ui-line.com/html/intro/intro00/intro_00_00.php',
    finding: '선으로 이어진 역에서 출발과 도착을 선택하고 환승 노선과 경유 순서를 확인합니다.',
    question: '지점을 바꾸면 연결과 방향도 읽을 수 있나요?',
    check: '양 끝·중간 역과 분기에서 표식과 이름을 대조합니다. 출발과 도착을 고를 수 있을 때만 방향을 바꿔 경유 구간·환승·조회 결과를 확인합니다.',
    limit: '실제 노선과 지점이 있는 경우입니다. 정적 안내도 파일은 이미지이며, 표식만으로 상호작용을 단정하지 않습니다.',
  },
  reorder: {
    title:'선택과 항목 이동', kind:'W3C APG · 키보드 예시',
    url:'https://www.w3.org/WAI/ARIA/apg/patterns/listbox/examples/listbox-rearrangeable/',
    finding:'단일 선택 예시에서는 순서를 바꿔도 같은 항목에 초점이 남습니다. 복수 선택 예시에서는 선택을 유지하며 초점만 옮길 수 있습니다.',
    question:'초점이 있는 항목과 실제로 이동할 항목을 구별할 수 있나요?',
    check:'선택한 뒤 초점을 옮겨 보고 이동 전후의 항목·순서·초점을 대조합니다. 비어 있는 쪽도 확인합니다.',
    limit:'키보드 구현 예시입니다. 표시만 보고 이동 단축키나 다중 선택 방식을 확정하지 않습니다.',
  },
  sorting: {
    title:'정렬을 바꾸는 열 머리글', kind:'W3C APG · 표 예시',
    url:'https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/',
    finding:'정렬할 수 있는 열에만 버튼이 있고 지금 정렬한 열에 방향을 표시합니다. 한 열은 정렬 기능이 없습니다.',
    question:'열의 순서 표시와 실제로 바뀐 행 순서가 일치하나요?',
    check:'숫자 열을 두 번 정렬한 뒤 다른 열로 바꿉니다. 이전 방향 표시가 남거나 서로 다른 행의 값이 섞이지 않는지 확인합니다.',
    limit:'정적 표에 정렬이나 편집 기능을 추가하라는 뜻이 아닙니다. 다중 정렬이라면 우선순위도 따로 확인합니다.',
  },
  hierarchy: {
    title: '생성형 시안의 맥락과 시각 위계', kind: 'NN/g · 프로토타입 전문가 평가',
    url: 'https://www.nngroup.com/articles/ai-prototyping/#toc-ai-reflects-patterns-from-its-training-data-3',
    finding: '같은 패턴을 맥락에 맞지 않게 적용해 부차적인 정보가 주 작업을 밀어낸 시안이 있었습니다.',
    question: '같은 강조를 받은 요소들이 정말 같은 우선순위인가요?',
    check: '첫 행동과 판단에 필요한 값을 먼저 정합니다. 제목·카드만 바꾼 안과 작업 순서를 바꾼 안을 대조합니다.',
    limit: '교육 프로필 시안을 평가한 사례입니다. 반복 카드나 특정 색만으로 AI 제작 여부나 사용성 문제를 판정할 수 없습니다.',
  },
} as const;

export type ResearchTopic = keyof typeof research;
type Signal = DomainRegion['signals'][number];
const anchors: Partial<Record<ResearchTopic,Signal[]>> = {
  reachability:['actionLimit'], recipient:['cardCheckbox','cardRadio','actionScope','statusBanner'],
  workspace:['imageComparison','exportResult'],compare:['imageComparison'],
  route:['stopSequence'], sorting:['sortOrder'], reorder:['listOrder','listMove'],
  iterate:['calculate','liveResult'], context:['calculate','liveResult'],
  fields:['fields','dateParts','bounds','dimensionInput','sliderInput'], payPeriod:['dateRange','dateParts'],
};

export function researchFor(families: ComponentFamily[], snapshot: Snapshot) {
  const screens = Array.from({ length: snapshot.screens?.length ?? 1 }, () => ({
    roles:new Map<string,number>(), clues:new Map<Signal,number>(),
    several:false, submit:false, multiSubmit:false, disclosure:false, retention:false,
  }));
  for (const family of families) {
    for (const sample of family.examples) {
      const {roles} = screens[sample.screen];
      roles.set(family.kind, (roles.get(family.kind) ?? 0) + sample.count);
    }
  }
  for (const [i,{screen=0,signals}] of (snapshot.domainRegions ?? []).entries()) {
    const {clues}=screens[screen];
    for (const signal of signals) if (!clues.has(signal)) clues.set(signal,i+1);
  }
  const inputs = ['input','select','textarea','slider','spinbutton','colorInput'];
  // Repeated options aren't separate fields. A button or disclosure in an
  // unrelated part of the page doesn't establish a form-level operation.
  for (const {behavior,screen=0} of snapshot.variants)
    if (behavior?.transitions.some(t=>t.retention)) screens[screen].retention=true;
  for (const {kind,screen=0,parts,behavior,partBehavior} of snapshot.groups) {
    if (behavior?.transitions.some(t=>t.retention) || partBehavior?.some(b=>b?.transitions.some(t=>t.retention)))
      screens[screen].retention=true;
    if (kind !== 'form') continue;
    let fields=0, action=false, disclosure=false;
    for (const id of parts) {
      const role=snapshot.variants[id].role;
      if (inputs.includes(role)) fields++;
      if (role==='button') action=true;
      if (role==='summary') disclosure=true;
    }
    if (!fields) continue;
    screens[screen].several ||= fields>1;
    screens[screen].submit ||= action;
    screens[screen].multiSubmit ||= action && fields>1;
    screens[screen].disclosure ||= disclosure;
  }
  const sources: Partial<Record<ResearchTopic, typeof research[ResearchTopic]>> = {};
  const fields = [...inputs,'radio','checkbox','cardCheckbox','cardRadio'];
  const outputs = ['table', 'metric', 'descriptionList', 'chart'];
  const cases = screens.map(({roles,clues,several,submit,multiSubmit,disclosure,retention}, screen) => {
    const questions: { topic: ResearchTopic; kinds: string[]; regions?:number[] }[] = [];
    const has = (kind: string) => roles.has(kind);
    function suggest(topic: ResearchTopic, ...kinds: string[]) {
      const observed = kinds.filter(has);
      const regions=anchors[topic]?.map(key=>clues.get(key)).filter(id=>id!==undefined);
      if (!observed.length && !regions?.length) return;
      sources[topic] = research[topic];
      questions.push({ topic, kinds: observed, ...(regions?.length ? {regions} : {}) });
    }
    if (clues.has('actionLimit')) suggest('reachability');
    if (clues.has('actionScope') || clues.has('cardCheckbox') || clues.has('cardRadio') || has('statusBanner')) suggest('recipient','statusBanner');
    const limit=snapshot.surfaceLimits?.[screen];
    if (retention || (limit && typeof limit==='object'))
      suggest('retention','form','progress',...fields,'toggle','tab','summary','button');
    const calculation = has('calculator') || clues.has('calculate');
    if (has('routeMap')) suggest('route', 'routeMap', 'select');
    if (clues.has('listMove') || clues.has('listOrder')) suggest('reorder','listBox','button');
    if (clues.has('sortOrder')) suggest('sorting','table','button');
    if (calculation || clues.has('liveResult')) {
      suggest('iterate', 'calculator', ...fields, ...outputs, 'button');
      suggest('context', 'calculator', ...fields, ...outputs);
      if (calculation && has('price') && (clues.has('dateRange') || clues.has('dateParts')))
        suggest('payPeriod', 'price', ...inputs, ...outputs);
    }
    if (several || clues.has('fields') || clues.has('dateParts') || clues.has('bounds') || has('dimensionInput') || has('sliderInput')) {
      suggest('fields', ...fields,'dimensionInput','sliderInput');
      if (multiSubmit && has('form')) suggest('formStudy', 'form', ...fields);
    }
    if (submit || clues.has('calculate')) suggest('errors', ...fields, 'button');
    if (has('textarea') || disclosure || has('imageComparison') || has('exportResult'))
      suggest('workspace', ...fields, 'button', 'summary', 'imageComparison','exportResult');
    if (has('textarea') && has('button')) {
      suggest('editor', 'textarea', 'button');
      if (has('input') && has('checkbox')) suggest('match', 'input', 'checkbox', 'textarea');
      if (has('tab') || has('tabs') || has('menu') || has('navigation') || (roles.get('button') ?? 0) >= 3)
        suggest('tools', 'tab', 'tabs', 'menu', 'navigation', 'textarea', 'button');
    }
    if (has('tabs') || has('tab') || (roles.get('textarea') ?? 0) > 1 || has('imageComparison'))
      suggest('compare', 'tabs', 'tab', 'textarea', 'imageComparison');
    if (has('cardGroup') || (roles.get('card') ?? 0) > 1 || multiSubmit)
      suggest('hierarchy', 'cardGroup', 'card', 'button', ...outputs);
    return { screen, observations: Object.fromEntries(roles), questions };
  });
  return { sources, cases };
}
