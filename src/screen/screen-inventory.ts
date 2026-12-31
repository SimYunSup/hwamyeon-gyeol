import type { Box, Snapshot } from './observe-screen.ts';

const categories=['데이터 표시','내비게이션','데이터 입력','액션','피드백'] as const;
type Category=typeof categories[number];
type Family={category:Category;name:string};
const family=(category:Category,name:string):Family=>({category,name});
const display=(name:string)=>family('데이터 표시',name);
const widget=(meta:Family,variants:Record<string,string>)=>({...meta,variants});

// This is an observation vocabulary, not a checklist of required components. The
// public measurement endpoint also uses it to discard free text from page JS.
const pieces:Record<string,Family & {variants:Record<string,string>}>= {
  chart:widget(display('차트'),{line:'선',bar:'막대',area:'면',pie:'원',donut:'도넛',stackedBar:'누적 막대',treemap:'트리맵',scatter:'산점도',other:'유형 미확인'}),
  calendar:widget(display('달력'),{month:'월간',week:'주간',year:'연간',history:'월별 상태 이력'}),
  table:widget(display('표'),{plain:'기본',striped:'줄무늬',compact:'좁게',stacked:'쌓기'}),
  descriptionList:widget(display('정보 목록'),{rows:'줄',grid:'여러 열',inline:'이어 쓰기'}),
  itemList:widget(display('항목 목록'),{plain:'기본',numbered:'번호 목록',check:'체크리스트',tagged:'꼬리말',menu:'메뉴판'}),
  cardGroup:widget(display('카드 묶음'),{surface:'테두리 카드',horizontal:'가로 카드',bare:'구분선 없는 카드'}),
  metric:widget(display('숫자 지표'),{plain:'숫자',accent:'강조',cards:'카드'}),
  countdown:widget(display('카운트다운'),{days:'날짜',hm:'시·분',hms:'시·분·초',dhms:'일·시·분·초'}),
  timer:widget(family('데이터 입력','타이머'),{plain:'기본',ring:'원형'}),
  wordCloud:widget(display('단어 구름'),{plain:'기본'}),
  seatMap:widget(display('배치도'),{seats:'좌석',blocks:'구역'}),
  routeMap:widget(display('노선도'),{stops:'정차 지점'}),
  regionMap:widget(family('데이터 입력','지역 선택 지도'),{regions:'지역별 선택 영역',points:'지점별 조작'}),
  cardCheckbox:widget(family('데이터 입력','카드형 체크박스'),{checked:'선택',unchecked:'미선택',mixed:'부분 선택'}),
  cardRadio:widget(family('데이터 입력','카드형 라디오'),{checked:'선택',unchecked:'미선택'}),
  statusBanner:widget(family('피드백','상태 안내 배너'),{link:'다음 경로',command:'후속 동작',compact:'상태 한 문장과 링크'}),
  imageComparison:widget(display('이미지 분할 비교'),{horizontal:'좌우 비교',vertical:'상하 비교'}),
  dimensionInput:widget(family('데이터 입력','너비·높이 입력'),{locked:'비율 잠금',free:'비율 잠금 해제',linked:'비율 잠금·해제 확인'}),
  sliderInput:widget(family('데이터 입력','슬라이더와 숫자 입력'),{paired:'같은 범위와 표시값',linked:'양방향 조작 확인'}),
  hexColorInput:widget(family('데이터 입력','색상 선택과 HEX 입력'),{linked:'양방향 조작 확인'}),
  exportResult:widget(family('피드백','파일 내보내기 결과'),{download:'용량과 다운로드'}),
  avatar:widget(display('아바타'),{portrait:'인물 사진'}),
  qrCode:widget(display('QR 코드'),{plain:'기본'}),
  calculator:widget(family('데이터 입력','계산기'),{plain:'기본'}),
  filterGroup:widget(family('데이터 입력','필터 묶음'),{single:'단일 선택',multiple:'복수 선택'}),
  listBox:widget(family('데이터 입력','목록 상자'),{single:'단일 선택',multiple:'복수 선택'}),
  pagination:widget(family('내비게이션','페이지네이션'),{links:'링크',buttons:'버튼'}),
  badge:widget(display('배지'),{plain:'기본',dot:'점 표시'}),
  price:widget(display('가격'),{plain:'기본',discounted:'정가와 판매가',percent:'할인율',amount:'할인액',percentAmount:'할인율과 할인액'}),
  rating:widget(display('평점'),{stars:'별점',score:'점수'}),
};
export function pieceLabel(kind:string,variant:string){
  if(!Object.hasOwn(pieces,kind)||!Object.hasOwn(pieces[kind].variants,variant))return;
  const {name,category,variants}=pieces[kind];
  return {name,category,label:variants[variant]};
}
const basic:Record<string,Family>={
  button:family('액션','버튼'),link:family('내비게이션','링크'),icon:display('아이콘'),
  input:family('데이터 입력','입력칸'),textarea:family('데이터 입력','여러 줄 입력'),select:family('데이터 입력','선택 목록'),
  checkbox:family('데이터 입력','체크박스'),radio:family('데이터 입력','라디오 버튼'),toggle:family('데이터 입력','스위치'),
  slider:family('데이터 입력','슬라이더'),
  spinbutton:family('데이터 입력','숫자 조절'), colorInput:family('데이터 입력','색상 선택'),
  tab:family('내비게이션','탭'),menuitem:family('내비게이션','메뉴 항목'),
  summary:family('액션','접기·펼치기'),meter:display('측정 막대'),progress:family('피드백','진행 막대'),
  statusHistoryBar:display('상태 이력 막대'),notice:family('피드백','안내'),table:display('표'),
  CardLink:family('내비게이션','카드 링크'),LinkDropdown:family('내비게이션','펼침 링크'),
  dialog:family('피드백','대화상자'),
};
const compound:Record<string,Family>={
  tabs:family('내비게이션','탭 목록'),menu:family('내비게이션','메뉴'),media:family('내비게이션','이미지 링크'),
  toolbar:family('액션','조작 그룹'),buttonGroup:family('데이터 입력','선택 버튼 그룹'),
  form:family('데이터 입력','입력 양식'),
  card:display('카드'),dialog:basic.dialog,navigation:family('내비게이션','내비게이션'),
};

// null means layout only; older observations can have a real boundary but no kind.
// A recorded group contract is different from evidence about individual children.
export function groupKind(g:Snapshot['groups'][number],variants:Snapshot['variants']){
  if(g.kind==='search')return null;
  if(g.interaction==='submenu')return 'navigation';
  if(g.interaction==='selection')return 'buttonGroup';
  if(g.interaction==='sharedTarget')return 'toolbar';
  if(g.behavior)return g.kind;
  if(g.kind==='navigation'||g.kind==='menu'||g.kind==='toolbar'||g.kind==='media')return null;
  if(g.kind==='tabs')return g.parts.some(id=>variants[id].role==='tab')?'tabs':null;
  if(g.kind==='dialog')return g.kind;
  // A fieldset can group ordinary choices without providing another form-level behavior.
  if(g.kind==='form' && g.parts.every(id=>['checkbox','radio','toggle','slider','label','heading','text'].includes(variants[id].role)))return null;
  let image=false,copy=false,button=false,links=0;
  for(const id of g.parts){
    const part=variants[id];
    if(part.contextOnly)continue;
    switch(part.role){
      case 'input':case 'textarea':case 'select':case 'checkbox':case 'radio':case 'toggle':case 'slider':
      case 'spinbutton':case 'colorInput':
      case 'meter':case 'progress':case 'statusHistoryBar':return g.kind;
      case 'image':image=true;break;
      case 'text':case 'heading':copy=true;break;
      case 'button':button=true;break;
      case 'link':links++;break;
    }
  }
  // A linked picture or an index heading above several destinations is not a card.
  if(g.kind==='card'&&((button&&(image||copy))||(copy&&links<=1&&(image||links===1))))return 'card';
  return null;
}
export interface Observation {
  source:'variant'|'group'|'piece';id:number;screen:number;count:number;
  variant:string;label:string;box?:Box;
}
// Structural evidence can identify a candidate, not prove that its controls work.
const roleEvidence:Record<string,string>={
  avatar:'프로필이나 인물 이름과 연결된 그림입니다. 둥근 모양만으로 표지나 로고를 아바타로 보지 않습니다.',
  cardCheckbox:'여러 카드를 함께 고르는 체크박스입니다. 체크 표시 옆의 글자나 여백을 눌러도 그 항목만 선택·해제되는지 확인하세요.',
  cardRadio:'한 묶음에서 하나만 고르는 라디오 버튼입니다. 다른 카드의 글자나 여백을 눌러도 이전 선택이 해제되는지 확인하세요.',
  statusBanner:'현재 상태와 그 제약, 다음에 할 일을 한 영역에서 읽습니다. 본문 전체가 아니라 연결된 링크나 버튼만 동작합니다.',
  imageComparison:'같은 위치에 겹친 두 이미지와 분할선이 있습니다. 경계 이동이 이미지의 확대·이동과 독립적인지 확인하세요.',
  dimensionInput:'비율을 잠글 때만 너비와 높이가 함께 바뀌는 입력입니다. 한쪽을 자동으로 채우고 편집을 막는 방식과 구분합니다.',
  sliderInput:'슬라이더와 숫자 칸이 한 값을 공유하는 입력입니다. 옆의 숫자가 읽기 전용이거나 한쪽만 따라가는 경우와 구분합니다.',
  hexColorInput:'색을 고르거나 HEX 코드를 입력해 같은 값을 바꿨습니다. 읽기 전용 코드나 다른 색의 입력은 포함하지 않습니다.',
  exportResult:'용량과 비교 기준 옆에 저장 동작이 있습니다. 실제 파일 형식·크기·최신 설정까지 확인해야 결과로 볼 수 있습니다.',
  card:'한 대상의 정보가 묶여 있습니다. 내부 버튼만 작동하는지, 본문에서도 이동하거나 선택할 수 있는지 확인하세요.',
  regionMap:'지도 위에 서로 다른 이름과 위치를 가진 조작 영역이 있습니다. 단순 위치도와 달리 지역별로 선택이나 이동이 가능한지 확인하세요.',
  routeMap:'선로와 여러 지점이 함께 있습니다. 역 이름을 모은 목록이나 정적인 안내도와 구분해 구간 연결을 확인하세요.',
  seatMap:'좌석이나 구역이 개별 요소로 배치돼 있습니다. 좌석 그림 한 장과 다르지만 예매 가능 여부는 따로 확인해야 합니다.',
  CardLink:'여러 정보를 한 목적지로 묶은 링크입니다. 제목과 그림이 다른 곳으로 이동하면 분리하세요.',
  LinkDropdown:'대표 주소와 하위 목록을 여는 조작이 함께 있습니다. 이름과 화살표가 같은 동작인지 확인하세요.',
  buttonGroup:'여러 버튼 중 하나에만 선택 상태가 있습니다. 각각 독립적으로 실행하는 명령 모음과 구분합니다.',
  toolbar:'여러 조작이 같은 대상을 가리킵니다. 나란히 놓였다는 이유만으로 별개 명령을 묶지 않습니다.',
  tabs:'탭으로 표시된 항목이 있습니다. 패널이 바뀌는지, 펼친 본문 안에서 위치만 옮기는지 확인하세요.',
  statusHistoryBar:'반복되는 칸이 시점별 상태를 나타냅니다. 하나의 완료율을 채우는 진행 막대와 다릅니다.',
  slider:'사용자가 값을 조절하는 입력입니다. 두 손잡이의 허용 범위가 함께 바뀌는지는 실제 조작으로 확인합니다.',
  spinbutton:'숫자나 순서가 있는 값을 조절합니다. 처음과 끝에서 순환하는지, 옆 칸의 값이나 허용 범위까지 바뀌는지 확인합니다.',
  colorInput:'색을 고르는 입력입니다. 색 코드·밝기·투명도와 하나의 값을 공유하는지 별도로 확인합니다.',
  listBox:'여러 항목이 보이는 선택 입력입니다. 값 하나만 보이다 펼쳐지는 선택 목록과 다릅니다. 초점을 옮겼을 때 선택도 바뀌는지 확인하세요.',
  meter:'한 범위 안의 측정값입니다. 작업이 얼마나 끝났는지 나타내는 진행률과 구분합니다.',
  progress:'작업 진행 상태를 나타내는 표시입니다. 점수나 평가 등급을 같은 막대로 보지 않습니다.',
  rating:'점수나 등급을 나타내는 척도입니다. 값을 읽는 표시인지 직접 평가하는 입력인지 확인하세요.',
  price:'금액과 거래 조건을 함께 읽습니다. 다른 판본이나 카드 혜택가를 정가와 비교해 즉시 할인으로 계산하지 않습니다.',
  badge:'상태나 분류를 읽는 표식입니다. 조건을 선택하거나 해제할 수 있다면 칩과 구분해야 합니다.',
  chart:'그림 파일이 아니라 도표를 그리는 요소가 있습니다. 표식과 실제 값의 대응은 원자료로 확인하세요.',
  calendar:'여러 날짜가 달력 구조로 배열돼 있습니다. 날짜 열이나 직접 값을 입력하는 날짜 선택기와 구분하세요.',
  descriptionList:'항목 이름과 설명이 짝을 이룹니다. 여러 열의 값을 교차해 읽는 표와 구분합니다.',
};
export function roleBasis(kind:string){
  return Object.hasOwn(roleEvidence,kind)?roleEvidence[kind]:undefined;
}
export interface ComponentFamily extends Family {kind:string;examples:Observation[];basis?:string}
function appearance(v:Snapshot['variants'][number]){
  const style=v.style;
  if(['button','link','input','select','textarea'].includes(v.role)){
    const bg=style['background-color'];
    if(bg&&bg!=='transparent'&&!/^rgba\([^)]*, 0\)$/.test(bg))return ['filled','배경'];
    if(style['border-style']&&style['border-style']!=='none'&&parseFloat(style['border-width'])>0)return ['outline','테두리'];
  }
  return ['plain','기본'];
}

// Keep nested controls independently discoverable, including controls owned by an
// existing review group. This index never changes review IDs or promotes a family.
export function componentInventory(snapshot:Snapshot){
  const rows=new Map<string,ComponentFamily>();
  function add(kind:string,meta:Family,source:Observation['source'],id:number,
    record:{count:number;screen?:number;box?:Box},variant:string,label:string){
    let row=rows.get(kind);
    if(!row){
      row={kind,name:meta.name,category:meta.category,examples:[]};
      const basis=roleBasis(kind);
      if(basis)row.basis=basis;
      rows.set(kind,row);
    }
    const {count,screen=0,box}=record;
    row.examples.push({source,id,screen,count,variant,label,box});
  }
  const covered=new Set<string>();
  const boxKey=(v:{screen?:number;box?:Box})=>`${v.screen??0}:${v.box?.join(',')}`;
  const grouped=new Set<number>();
  snapshot.pieces?.forEach((piece,i)=>{
    // Earlier snapshots recorded ordinary navigation lists as pieces.
    if(piece.kind==='itemList'&&piece.variant==='menu')return;
    const meta=pieceLabel(piece.kind,piece.variant);
    if(!meta)return;
    add(piece.kind,meta,'piece',i,piece,piece.variant,meta.label);
    if(piece.box)covered.add(boxKey(piece));
  });
  snapshot.groups.forEach((g,i)=>{
    const kind=groupKind(g,snapshot.variants);if(!kind||!Object.hasOwn(compound,kind))return;
    // An older review may have evidence about a link group, not a submenu.
    if(kind==='navigation'&&g.interaction!=='submenu')return;
    if(kind!=='navigation'&&g.box&&covered.has(boxKey(g)))return;
    const layout=g.regions?.[0]?.direction;
    if(kind==='navigation')add(kind,compound[kind],'group',i,g,'submenu','하위 메뉴 펼치기·접기');
    else add(kind,compound[kind],'group',i,g,layout??'plain',layout==='row'?'가로':layout==='column'?'세로':'기본');
    if(g.box)covered.add(boxKey(g));
    for(const id of g.parts)if(snapshot.variants[id].role===kind)grouped.add(id);
  });
  snapshot.variants.forEach((v,id)=>{
    const key=v.pattern??v.role;
    if(v.contextOnly||!Object.hasOwn(basic,key)||grouped.has(id))return;
    if(v.box&&covered.has(boxKey(v))&&['icon','dialog','table','notice'].includes(v.role))return;
    const [variant,label]=appearance(v);
    add(key,basic[key],'variant',id,v,variant,label);
  });
  return [...rows.values()].sort((a,b)=>categories.indexOf(a.category)-categories.indexOf(b.category));
}
