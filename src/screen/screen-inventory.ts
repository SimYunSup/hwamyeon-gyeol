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
  calendar:widget(display('달력'),{month:'월간',week:'주간',year:'연간'}),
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
  regionMap:widget(family('데이터 입력','지역 선택 지도'),{regions:'지역별 선택 영역'}),
  cardCheckbox:widget(family('데이터 입력','체크 카드'),{checked:'선택',unchecked:'미선택',mixed:'부분 선택'}),
  avatar:widget(display('아바타'),{portrait:'인물 사진'}),
  qrCode:widget(display('QR 코드'),{plain:'기본'}),
  calculator:widget(family('데이터 입력','계산기'),{plain:'기본'}),
  filterGroup:widget(family('데이터 입력','필터 묶음'),{single:'단일 선택',multiple:'복수 선택'}),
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
  let image=false,copy=false,button=false,links=0;
  for(const id of g.parts){
    const part=variants[id];
    if(part.contextOnly)continue;
    switch(part.role){
      case 'input':case 'textarea':case 'select':case 'checkbox':case 'radio':case 'toggle':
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
  cardCheckbox:'제목·설명이나 그림이 한 체크 상태에 연결됩니다. 체크박스만 작동하는 행과 달리 카드 본문에서도 선택이 바뀌는지 확인하세요.',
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
