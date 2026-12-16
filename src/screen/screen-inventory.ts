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
  button:family('액션','버튼'),link:family('내비게이션','링크'),icon:display('아이콘'),image:display('이미지'),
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
  card:display('카드'),dialog:basic.dialog,navigation:family('내비게이션','탐색 메뉴'),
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
export interface ComponentFamily extends Family {kind:string;examples:Observation[]}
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
    if(!row){row={kind,name:meta.name,category:meta.category,examples:[]};rows.set(kind,row)}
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
    if(g.box&&covered.has(boxKey(g)))return;
    const layout=g.regions?.[0]?.direction;
    add(kind,compound[kind],'group',i,g,layout??'plain',layout==='row'?'가로':layout==='column'?'세로':'기본');
    if(g.box)covered.add(boxKey(g));
    for(const id of g.parts)if(snapshot.variants[id].role===kind)grouped.add(id);
  });
  snapshot.variants.forEach((v,id)=>{
    const key=v.pattern??v.role;
    if(v.contextOnly||!Object.hasOwn(basic,key)||grouped.has(id))return;
    if(v.box&&covered.has(boxKey(v))&&['image','icon','dialog','table','notice'].includes(v.role))return;
    const [variant,label]=appearance(v);
    add(key,basic[key],'variant',id,v,variant,label);
  });
  return [...rows.values()].sort((a,b)=>categories.indexOf(a.category)-categories.indexOf(b.category));
}
