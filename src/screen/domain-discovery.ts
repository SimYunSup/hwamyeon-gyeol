import type { DomainRegion, Snapshot } from './observe-screen.ts';
import { generatedFact } from './input-checks.ts';

export const questions = {
  paired: '값을 단위·기준·적용 조건과 떼어 놓으면 무엇을 잘못 읽게 되나요?',
  scale: '표식과 등급이 어떻게 대응하나요? 범례로 방향과 등급 없음을 확인하세요. 평가 입력이면 선택 전 값과 첫 단계, Home·End의 동작을 구별하세요.',
  audio: '듣기 조작은 바로 옆 표기의 어떤 소리와 연결되나요? 항목이 바뀌면 어떤 표기와 음성이 함께 바뀌어야 하나요?',
  sequence: '순서와 소속이 바뀌면 뜻이 달라지나요? 번호·단계·시간을 단순 나열과 대조하세요.',
  matrix: '한 행을 골라 비교 기준과 각 열의 뜻을 실제 값과 함께 설명하세요. 단순히 나란히 읽는 표인지, 선택하거나 편집하는 화면인지 구별하세요.',
  sortOrder: '어떤 열에서 순서를 바꿀 수 있나요? 같은 열을 두 번 누르고 다른 열로 옮겨 방향 표시·행 순서·초점을 대조하세요. 한 행의 값은 함께 움직여야 합니다.',
  listOrder: '목록에서 초점만 옮길 때와 항목의 순서를 바꿀 때를 구별하세요. 처음·마지막에서 가능한 조작과 이동한 항목의 초점을 확인합니다.',
  listMove: '어떤 항목이 다른 목록으로 옮겨지나요? 초점과 선택을 구분하고, 이동 전후 양쪽 항목 수·빈 목록·남은 선택을 대조하세요.',
  stopSequence: '표식과 정차명이 같은 지점을 가리키나요? 현재 보이는 지점만 셉니다. 접힌 구간을 펼쳤을 때의 분기·순서를 대조하고 환승·출발편 조회는 따로 봅니다.',
  colorKey: '표본의 색과 코드가 같아도 이름과 쓰임이 같나요? 같은 색을 다른 목적으로 쓰는지 대조하세요. 두 행은 표본이며 색이 같다고 역할을 합치지 않습니다.',
  colorDifference: '표에 적힌 코드와 표본의 CSS 배경색이 다릅니다. 테마·겹친 효과·문서 버전을 확인하고 어느 쪽을 기준으로 삼을지 원본과 대조하세요.',
  symbolSeries: '번호 뒤의 기호가 가리키는 대상은 무엇인가요? 행 제목과 번호·기호를 함께 읽고, 줄이 바뀌거나 기호 수가 달라도 짝을 잃지 않는지 확인하세요.',
  dateRange: '시작일과 종료일이 어느 항목에 적용되나요? 게시일이나 갱신일과 구별하고, 날짜 선택이 가능한지는 따로 확인하세요.',
  clockTimes: '시각마다 붙은 이름과 기준 날짜를 확인하세요. 시각이 없는 표시와 자정(00:00)을 같은 값으로 읽지 마세요.',
  graphicValue: '그림과 표시값이 함께 바뀌나요? 다른 수치에도 같은 그림을 쓰는지 확인하세요. 그림만 보고 정확한 값을 정하지 마세요.',
  bounds: '한 손잡이를 움직이면 다른 손잡이의 허용 범위도 바뀌나요? 두 값이 만날 때와 Home·End 입력 후의 값, 초점을 확인하세요.',
  history: '날짜별 상태와 기간 전체의 요약을 구별하세요. 빈칸·회색 칸의 의미와 날짜별 설명은 직접 확인하고 산식이나 장애 여부를 추정하지 마세요.',
  mapPoints: '지점의 위치와 이름이 짝을 이룹니다. 지점을 고르면 상세 지도로 들어가는지, 결과로 이동하는지 확인하세요. 확대나 상위 지도 복귀는 따로 봅니다.',
  countedList: '표시한 총수와 목록의 항목 수를 대조하세요. 연결한 처음·끝 항목은 표본입니다. 화면 폭이나 조건을 바꾸면 같은 대상을 찾을 수 있나요? 단순 목록은 그대로 둡니다.',
  playback: '표시 시간이 재생 위치인지 전체 길이인지 확인하세요. 0:00만으로 길이를 확정하거나 마감까지 남은 시간으로 보지 마세요.',
  copy: '표시한 내용과 복사되는 값이 같나요? 주변 버전명·설명까지 복사된다고 보지 마세요. 복사 성공이나 실패 안내는 따로 확인합니다.',
  quantities: '수량과 단위가 어느 항목에 속하나요? 단위를 바꾸면 숫자와 이름 중 무엇이 달라지는지, 양이 없는 항목과 선택 사항도 확인하세요.',
  liveResult: '입력 옆에 갱신을 알리는 값이 있습니다. 한 조건만 바꿔 결과·기준별 판정·미리보기 중 실제로 바뀐 부분과 유지된 부분을 대조하세요.',
  calculate: '계산을 실행할 때 실제로 쓰는 입력과 유지되는 값을 확인하세요. 처음·끝 입력은 표본입니다. 산식은 화면에 두고 기본 입력과 결과 표시로 충분한지 봅니다.',
  direction: '화살표 방향과 현재 수치가 어떤 변화를 나타내나요? 표시 방향·대체 문구·주변 설명이 일치하는지 확인하세요. 위아래 눈금을 현재 값과 혼동하지 마세요.',
  dateParts: '연·월·일 중 어떤 칸이 날짜 하나를 구성하나요? 달력으로 바꿔도 같은 값이 유지되는지, 빠진 칸과 잘못된 날짜를 어떻게 안내하는지 확인하세요.',
  linked: '어떤 입력과 결과가 연결돼 있나요? 실제로 바뀐 값과 그대로인 값을 따로 확인하세요.',
  inputResponse: '입력과 함께 바뀐 부분을 대조하세요. 한 값을 두 방식으로 편집하나요, 화면에서 계산한 결과인가요? 미리보기와 생성 코드가 함께 변해도 코드 적용 결과는 별도로 확인하세요.',
  fields: '입력들이 하나의 제약을 함께 지키나요, 아니면 화면에서 값만 조합하나요?',
  radio: '같은 묶음의 두 번째 선택이 첫 값을 해제하나요? 선택 후 실행은 별도인가요?',
  cardCheckbox: '여러 개를 함께 고를 수 있습니다. 체크 표시 옆의 글자나 빈 곳을 눌러도 그 카드만 선택되거나 해제되나요?',
  cardRadio: '한 묶음에서 하나만 고릅니다. 다른 카드의 글자나 빈 곳을 누르면 같은 묶음의 이전 선택만 풀리나요?',
  statusBanner: '어떤 일이 제한됐고 지금은 무엇을 할 수 있나요? 옆의 링크·버튼이 그 상태에 맞는 다음 행동인지 일반 탐색이나 닫기와 구별하세요.',
  imageComparison: '경계 양쪽에서 같은 위치를 대조할 수 있나요? 경계 이동과 확대·이동을 따로 실행해 보고 키보드로 같은 지점을 다시 찾으세요.',
  dimensionInput: '비율을 잠그고 너비를 바꾼 뒤, 잠금을 풀고 다시 바꿔 보세요. 높이가 따라 바뀌는 경우와 한 칸을 자동으로 계산해 잠그는 경우를 구별하세요.',
  sliderInput: '숫자 칸과 슬라이더를 번갈아 바꾸면 양쪽이 같은 값을 가리키나요? 입력 범위와 간격, 잘못된 값을 고쳤을 때의 결과를 확인하세요.',
  hexColorInput: '색 선택과 HEX 입력으로 같은 색을 바꿀 수 있습니다. 투명도를 편집할 수 있는지, 잘못된 코드를 입력해도 이전 판정이 남는지는 따로 확인하세요.',
  exportResult: '용량과 증감률이 어느 파일을 가리키나요? 설정을 연달아 바꾼 뒤 마지막으로 저장한 파일을 다시 열어 대조하세요.',
  checkbox: '두 번째 선택 후에도 첫 값이 남나요? 제목과 선택값만 다르면 기본 체크박스를 조합하고, 전체 선택·배타적 예외가 있는지 확인하세요.',
  choiceResult: '선택·해제 후 어떤 안내가 바뀌나요? 결과 계산을 화면에 두고 기본 선택지와 텍스트로 충분한지, 키보드로도 조작되는지 확인하세요.',
  controls: '명시적으로 연결된 대상이 있습니다. 조작 전후에 표시·값·초점 중 무엇이 바뀌나요?',
  actionScope: '그림이나 표시 바로 옆의 글자와 빈 곳을 눌러도 같은 일이 일어나나요?',
  actionLimit: '이 위치에서 조작을 가로막는 조건은 무엇인가요? 제한이 풀린 뒤 포인터와 키보드로 같은 결과가 나오는지 따로 확인하세요.',
  description: '연결된 설명이 고정 안내인지, 값이나 작업 상태에 따라 달라지는 표시인지 확인하세요.',
  unclassified: '기본 부품으로 설명되지 않는 관계가 있나요? 단순 배치라면 그 이유를 남기세요.',
} satisfies Record<DomainRegion['signals'][number], string>;

export const structures = {
  clickRows: { signal:'choiceResult', fact:'각 행에 클릭 처리가 있지만 체크박스 역할과 Tab 진입점은 보이지 않습니다.' },
  checkboxCount: { signal:'choiceResult', fact:'체크박스의 선택 수와 전체 수가 옆 안내의 두 수와 일치합니다.' },
  comparisonRows: { signal:'matrix', fact:'각 행에 기준과 두 값이 있습니다. 표로 선언된 구조는 아닙니다.' },
  graphicControl: { signal:'actionScope', fact:'아이콘은 버튼이나 링크 안에 있습니다. 아이콘을 따로 누르는 기능으로 세지 않습니다.' },
  labelControl: { signal:'actionScope', fact:'선택 표시와 옆에 적힌 글자가 한 항목으로 연결돼 있습니다.' },
  disabled: { signal:'actionLimit', fact:'브라우저에서 비활성인 입력 또는 명령입니다.' },
  'aria-disabled': { signal:'actionLimit', fact:'비활성으로 표시했습니다. 실제로 실행이 차단되는지는 확인하지 않았습니다.' },
  inert: { signal:'actionLimit', fact:'현재 조작을 받지 않는 비활성 영역(inert) 안에 있습니다.' },
  'pointer-none': { signal:'actionLimit', fact:'이 요소는 포인터 입력을 받지 않도록 설정돼 있습니다. 키보드 동작은 별개입니다.' },
  blocked: { signal:'actionLimit', fact:'확인한 지점마다 다른 요소가 포인터를 받습니다. 가림을 해소한 뒤 다시 확인하세요.' },
  partial: { signal:'actionLimit', fact:'확인한 지점 중 일부에서만 이 조작에 포인터가 닿습니다.' },
} satisfies Record<NonNullable<DomainRegion['basis']>, { signal:DomainRegion['signals'][number]; fact:string }>;

// Keep the discovery track separate: a signal is neither a new UI kind nor a vote for extraction.
export function discoveryRegions(snapshot: Snapshot) {
  return (snapshot.domainRegions ?? []).map(({ screen = 0, box, count, signals, targets, basis }, index) => {
    let fact:string|undefined=basis?structures[basis].fact:undefined;
    if (signals.includes('inputResponse')) {
      const effects=snapshot.inputProbes![screen]!.effects!;
      const source=effects.nodes.findIndex(n=>String(n.box)===String(box));
      const generation=generatedFact(effects,source);
      fact=`${generation?generation+' · ':''}서로 다른 두 값을 입력했을 때 연결 위치가 각각 다르게 바뀌었고, 매번 처음 상태로 돌아왔습니다.`;
    }
    return {id:index+1,screen:screen+1,box,count,signals,targets,...(fact?{fact}:{})};
  });
}

// A question is a second look at an observed relationship, not a global
// checklist. In particular, image-only runs have no DOM hints.
export function questionsFor(regions: Pick<DomainRegion,'signals'>[]) {
  const seen: Partial<typeof questions> = {};
  for (const {signals} of regions) for (const key of signals) seen[key] = questions[key];
  return seen;
}

export const titles = {
  paired: '값과 조건', scale: '척도와 범례', audio: '표기와 듣기', sequence: '순서와 소속',
  matrix: '행과 열', dateRange: '적용 기간', clockTimes: '항목별 시각', linked: '입력과 결과',
  inputResponse: '조작으로 확인한 입력 반응',
  graphicValue: '그림과 수치', bounds: '두 손잡이의 경계', history: '기간별 상태',
  mapPoints: '지점과 이동', dateParts: '나뉜 날짜 입력', countedList: '총수와 목록',
  playback: '재생 시간과 조작', copy: '값과 복사', quantities: '항목별 수량', liveResult: '조건과 결과',
  direction: '방향과 수치', calculate: '계산과 입력',
  sortOrder: '열 정렬과 행 순서', listOrder: '목록 안에서 순서 바꾸기', listMove: '목록 사이의 이동',
  stopSequence: '정차 순서와 연결',
  colorKey: '색상 표본과 용도', colorDifference: '표기와 계산색 차이', symbolSeries: '번호별 기호',
  fields: '입력 범위', radio: '단일 선택', checkbox: '복수 선택', choiceResult: '선택과 안내',
  controls: '제어 대상', description: '연결된 설명', unclassified: '그 밖의 관계',
  cardCheckbox: 'CardCheckbox · 카드형 체크박스', cardRadio: 'CardRadio · 카드형 라디오',
  statusBanner:'StatusBanner · 상태 안내 배너', imageComparison:'ImageComparison · 이미지 분할 비교',
  dimensionInput:'DimensionInput · 너비·높이와 비율 잠금', sliderInput:'SliderInput · 슬라이더와 숫자 입력',
  hexColorInput:'HexColorInput · 색상 선택과 HEX 입력',
  exportResult:'ExportResult · 파일 내보내기 결과',
  actionScope: '누를 수 있는 곳', actionLimit: '조작 제약',
} satisfies Record<keyof typeof questions, string>;

export function locationLabel(region:DomainRegion, index:number) {
  if (region.signals.includes('inputResponse')) return index ? `반응한 위치 ${index}` : '조작한 입력';
  if (region.basis==='graphicControl') return index ? '아이콘' : '버튼·링크 전체';
  if (region.basis==='labelControl') return index ? '함께 연결된 부분' : '선택 항목';
  if (region.signals.includes('cardCheckbox') || region.signals.includes('cardRadio')) return '선택 카드';
  if (region.signals.includes('actionLimit')) return '제약을 확인한 위치';
  if (region.signals.includes('statusBanner') && region.targets?.length===1) return index?'다음 행동':'상태와 다음 경로';
  if (index===0 && region.swatchRGB!==undefined)
    return `CSS 배경 #${region.swatchRGB.toString(16).padStart(6,'0')}`;
  if (region.signals.length === 1) {
    const label = locationLabels[region.signals[0]]?.[index];
    if (label) return label;
  }
  return index ? `연결 ${index}` : '관찰 영역';
}
const locationLabels:Partial<Record<keyof typeof questions, string[]>> = {
  statusBanner:['상태 안내 전체','현재 상태','다음 행동'],
  imageComparison:['비교 영역','비교 경계'], dimensionInput:['너비','높이','비율 제어'],
  sliderInput:['슬라이더','숫자 입력'], exportResult:['저장 결과','다운로드'],
  hexColorInput:['색상 선택','HEX 입력'],
  countedList:['표시한 총수','첫 항목','마지막 항목'],
  liveResult:['입력 조건','결과 표시'],
  calculate:['계산 실행','첫 입력','마지막 입력'],
  sortOrder:['열 머리글','첫 행','다음 행'],
  listOrder:['선택 목록','위로 이동','아래로 이동'],
  listMove:['오른쪽 이동','왼쪽 이동','첫 목록','두 번째 목록'],
  stopSequence:['첫 표시 지점','마지막 표시 지점','구간 접기·펼치기'],
  colorKey:['첫 색상 표본','비교할 색상 표본'],
  symbolSeries:['첫 표본 행','비교할 표본 행'],
  copy:['표시한 값','복사 조작'],
  quantities:['수량 목록','단위 선택'],
  direction:['방향과 값','위쪽 눈금','아래쪽 눈금'],
  graphicValue:['그림','표시값'],
  history:['상태 이력','기간 요약'],
  linked:['입력','연결된 결과'],
  audio:['소리 표기','듣기'],
  description:['조작','설명'],
  controls:['조작','제어 대상'],
  choiceResult:['선택지','안내'],
};

// Reuse the exact crop on the same screen. A nearby or containing component may show a different state.
export function regionImages(snapshot: Snapshot) {
  const images = new Map<string, { ref: string; image: string }>();
  for (const [source, entries] of [
    ['variant', snapshot.variants], ['group', snapshot.groups],
    ['piece', snapshot.pieces ?? []], ['domain', snapshot.domainCrops ?? []],
  ] as const) {
    for (const [index, { box, screen = 0, image }] of entries.entries())
      if (box && image) images.set(`${screen + 1}:${box}`, { ref: `${source}-${index}`, image });
  }
  return images;
}

export function discoveryPanel(snapshot: Snapshot) {
  const regions = discoveryRegions(snapshot);
  if (!regions.length) return '';
  const images = regionImages(snapshot);
  const withheld = new Set(snapshot.survey?.pages.filter(p=>p.structureOnly).map(p=>p.screen));
  const groups = new Map<string, typeof regions>();
  // Group only the questions, not observations, coordinates or decisions.
  for (const region of regions) {
    const key = `${region.screen}:${region.signals.slice().sort().join(',')}:${region.fact ?? ''}`;
    const group = groups.get(key);
    if (group) group.push(region);
    else groups.set(key, [region]);
  }
  const items = Array.from(groups.values(), (group) => {
    const { screen, signals, fact } = group[0];
    const name = signals.map(signal => titles[signal]).join(' · ');
    const cards = signals.includes('cardCheckbox') || signals.includes('cardRadio');
    const countLabel = (count:number) => `${cards ? '선택지' : '관찰'} ${count}개`;
    let pictured = 0;
    const options = group.map(({ id, box, targets = [], count }, index) => {
      const locations = [box, ...targets];
      const refs = locations.map(b => images.get(`${screen}:${b}`)?.ref ?? '');
      const source = snapshot.domainRegions![id - 1];
      const labels = locations.map((_, i) => locationLabel(source,i));
      const meta = locations.map(([x, y, w, h], i) => `${i ? labels[i] + ' · ' : ''}x ${x}, y ${y} · ${w} × ${h}`).join(' / ');
      const day = source.dayCell;
      const context = day && images.get(`${screen}:${day}`)?.ref;
      if (context || refs.some(Boolean)) pictured++;
      const wide = locations.some(([, ,w,h],i)=>refs[i] && w>=250 && w>4*h);
      return `<option value="${id}" data-images="${refs.join(',')}" data-labels="${labels.join(',')}" data-meta="${meta}"${wide?' data-wide':''}${context ? ` data-day="${context}"` : ''}>${index + 1} / ${group.length} · ${countLabel(count)}</option>`;
    });
    return `<li data-screen="${screen - 1}"${withheld.has(screen-1)?' data-structure-only':''}>
      <div class="relation-question">
        <div class="relation-label"><b>${name}</b><span>${group.length===1 ? countLabel(group[0].count) : `${group.length}${cards?'묶음':'곳'}`}</span></div>
        ${fact ? `<p class="structure-fact">${fact}</p>` : ''}
        ${signals.map(signal => `<p>${questions[signal]}</p>`).join('')}
        <div class="relation-places">
          <strong><a title="이 보드의 해당 위치로 연결"></a></strong>
          <select aria-label="화면 ${screen} ${name} 위치"${group.length === 1 ? ' hidden' : ''}>${options.join('')}</select>
          ${pictured > 1 ? '<button type="button" class="pin-location">위치 고정</button>' : ''}
        </div>
        <small aria-live="polite"></small>
      </div>
      <div class="relation-images"></div>
    </li>`;
  });
  return `<details id="discovery">
    <summary>서비스 특화 역할 찾기 <span></span></summary>
    <p>같은 화면에서 반복된 질문은 한 번만 표시합니다. 위치를 바꿔 원본을 대조하세요. 같은 질문이 같은 부품을 뜻하지는 않습니다.</p>
    <button type="button" hidden id="resetDiscovery">검색 해제</button>
    <ol>${items.join('')}</ol>
  </details>`;
}
