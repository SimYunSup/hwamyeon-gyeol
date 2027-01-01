import {html,nothing,render} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {contrastRatio} from '../system/theme.ts';
import type {ElementReading,InspectRequest,Scenario} from './extraction-frame.ts';
import type {Extraction} from './extraction-evidence.ts';
import {separateBook,totalBinding} from './extraction-targets.ts';
import study from './public/plugin-comparison/aladin/measurements.json' with {type:'json'};
import observed from './public/plugin-comparison/aladin/observations.json' with {type:'json'};

type Phase='initial'|'change';
type Run=typeof study.models[number]['runs'][number];
type InspectorTab='design'|'tokens'|'source'|'inventory'|'checks';
type Inventory=Extraction&{purpose:string};
type Proof={components:{name:string;screens:string[]}[];tokens:{name:string;screens:string[];matched:string[];properties:string[]}[]};
type Pane={run:Run;source:string;inventory:Inventory;proof:Proof;reading?:ElementReading;armed:boolean;revision:number};
type NodeSpec={id:string;label:string;screen:'books'|'detail';property:'color'|'background-color'|'font-size';reference?:string};
const roles:NodeSpec[]=[
  {id:'title-1',label:'도서명',screen:'books',property:'font-size',reference:'D1'},
  {id:'sale-2',label:'판매가',screen:'books',property:'color',reference:'C3'},
  {id:'rating',label:'평점과 판매 지수',screen:'books',property:'font-size'},
  {id:'dispatch',label:'예약 출고 예외',screen:'books',property:'font-size'},
  {id:'pick-2',label:'도서 선택',screen:'books',property:'color'},
  {id:'books-total',label:'선택 합계',screen:'books',property:'color'},
  {id:'row-cart',label:'한 권 담기',screen:'books',property:'background-color',reference:'C1'},
  {id:'books-cart',label:'선택한 책 담기',screen:'books',property:'background-color'},
  {id:'books-dialog',label:'담을 내용 확인',screen:'books',property:'background-color'},
  {id:'edition-badges',label:'서지와 속성 배지',screen:'detail',property:'font-size'},
  {id:'rental-price',label:'대여료',screen:'detail',property:'font-size',reference:'D3'},
  {id:'rent',label:'대여·구매 선택',screen:'detail',property:'color'},
  {id:'detail-total',label:'상품금액',screen:'detail',property:'color',reference:'C4'},
  {id:'detail-cart',label:'장바구니',screen:'detail',property:'background-color',reference:'C2'},
  {id:'dialog',label:'담을 내용 확인',screen:'detail',property:'background-color'},
];
const tabs:Record<InspectorTab,string>={design:'설계 근거',tokens:'적용 토큰',source:'구현 코드',inventory:'추출 목록',checks:'변경 검증'};
const query=new URLSearchParams(location.search);
const root=document.getElementById('inspector')!;
const sourceById=new Map(observed.observations.map(o=>[o.id,o]));
const previews=new Map<string,Pane>();
const proofs:Record<string,string>={books:'책 선택과 합계',detail:'선택한 판본과 이용 방식'};
const compact=matchMedia('(max-width:850px)');
let model=study.models.find(m=>m.key===query.get('model'))??study.models[0];
let phase:Phase=query.get('phase')==='change'?'change':'initial';
let pick=false,condition=query.get('condition')==='off'?'off':'on';
let role=roles.find(r=>r.id===query.get('part'))??roles[1];
let state:Scenario={
  screen:role.screen,
  row:[1,2,3,4].find(n=>String(n)===query.get('row'))??separateBook.rank,
  picks:query.has('picks')?[1,2,3,4].filter(id=>query.get('picks')!.split(',').includes(String(id))):[1,2],
  edition:query.get('edition')==='set'?'set':'single',
  mode:query.get('mode')==='rent'||!query.has('mode')&&role.id==='rental-price'?'rent':'buy',
};
const requestedTab=query.get('tab');
let tab:InspectorTab=requestedTab&&Object.hasOwn(tabs,requestedTab)?requestedTab as InspectorTab:'design';
let panes:Pane[]=[],failure=false;
let sequence=0;
const time=new Intl.NumberFormat('ko-KR');
const screenNames:Record<string,string>={books:'목록',detail:'상세'};
const fields:Record<string,string>={'font-size':'글자 크기','font-weight':'글자 굵기',color:'글자색','background-color':'배경색','line-height':'줄 높이','border-top-left-radius':'모서리'};
const color=(value:string)=>value.replace(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/,(_,r,g,b)=>'#'+[r,g,b].map(v=>Number(v).toString(16).padStart(2,'0')).join('').toUpperCase());
const sample=(value:string)=>/^#[\da-f]{6}$/i.test(value)?html`<i class="swatch" style=${`background:${value}`} aria-hidden="true"></i>`:nothing;
const conditionName=(key:string)=>key==='on'?'화면결 사용':'플러그인 없이';
const paneFrame=(pane:Pane)=>root.querySelector<HTMLIFrameElement>(`iframe[data-run="${pane.run.key}"]`)!;
function updateFrame(pane:Pane,reveal=true){
  if(!pane.armed||compact.matches&&pane.run.setting!==condition)return;
  const message:InspectRequest={type:'gyol-inspect',revision:++pane.revision,target:role.id,scenario:state,parts:pane.inventory.components.map(c=>c.selector),pick,reveal};
  paneFrame(pane).contentWindow!.postMessage(message,'*');
}
function refresh(reveal=true){
  draw();
  for(const pane of panes)updateFrame(pane,reveal);
}
function selectRole(next:NodeSpec){
  role=next;state={...state,screen:next.screen};
  if(next.id==='rental-price'||next.id==='rent')state.mode='rent';
  if(next.id==='books-dialog')state.picks=study.selectedBooks.map(book=>book.rank);
  pick=false;refresh();
}
function changeState(next:Partial<Scenario>){
  state={...state,...next};
  if(role.id==='dialog'||role.id==='books-dialog')role=roles.find(item=>item.id===`${state.screen}-total`)!;
  refresh();
}
async function load(){
  const id=++sequence;
  pick=false;failure=false;panes=[];draw();
  try{
    const loaded=await Promise.all(model.runs.map(async run=>{
      const key=run.key+'-'+phase;
      const found=previews.get(key);
      if(found)return {...found,armed:false,reading:undefined,revision:0};
      async function file(suffix:string){
        const res=await fetch(`./${key}.${suffix}`);
        if(!res.ok)throw Error(`자료를 읽을 수 없습니다: ${res.status}`);
        return res;
      }
      const [source,inventory,proof]=await Promise.all([file('txt').then(r=>r.text()),file('system.json').then(r=>r.json() as Promise<Inventory>),file('proof.json').then(r=>r.json() as Promise<Proof>)]);
      const pane={run,source,inventory,proof,armed:false,revision:0};
      previews.set(key,pane);return pane;
    }));
    if(id!==sequence)return;
    panes=loaded;draw();
  }catch(error){
    if(id===sequence){failure=true;draw()}
    console.error(error);
  }
}
window.addEventListener('message',event=>{
  if(event.origin!=='null')return;
  const pane=panes.find(p=>paneFrame(p)?.contentWindow===event.source);
  if(!pane)return;
  if(event.data?.type==='gyol-ready'){
    pane.armed=true;updateFrame(pane);return;
  }
  if(event.data?.type!=='gyol-reading')return;
  const next:ElementReading=event.data;
  if(next.revision!==pane.revision||compact.matches&&pane.run.setting!==condition)return;
  pane.reading=next;
  const selected=roles.find(r=>r.id===next.role);
  if(next.selected){
    pick=false;
    if(selected)role=selected;
    tab='design';condition=pane.run.setting;
  }
  const different=state.screen!==next.screen||state.row!==next.scenario.row||state.mode!==next.scenario.mode||state.edition!==next.scenario.edition||state.picks.join()!==next.scenario.picks.join();
  if(next.interaction&&(different||next.selected)){
    state=next.scenario;
    if(role.screen!==state.screen)role=roles.find(r=>r.id===`${state.screen}-total`)!;
    for(const other of panes)if(other!==pane)updateFrame(other,next.selected||different);
  }
  draw();
});
function sources(ids:string[]){
  return ids.map(id=>{const s=sourceById.get(id);if(!s)return nothing;
    return html`<a class="source-chip" href=${study.sources[s.screen==='books'?0:1].url} target="_blank" rel="noopener" title="저장된 원본 열기">
      <code>${id}</code>${s.location} ${sample(s.value)}<b>${s.value}</b> ↗</a>`;
  });
}
function chooser(label:string,items:readonly (readonly [string,string])[],selected:string,change:(value:string)=>void){
  return html`<label class="chooser"><span>${label}</span><select aria-label=${label}
    @change=${(event:Event)=>change((event.target as HTMLSelectElement).value)}>
    ${items.map(([id,title])=>html`<option value=${id} .selected=${id===selected}>${title}</option>`)}</select></label>`;
}
function scenario(){
  if(state.screen==='detail'){
    return chooser('이용 조건',[['single-buy','듄 구매'],['single-rent','듄 90일 대여'],['set-buy','세트 구매'],['set-rent','세트 50년 대여']],`${state.edition}-${state.mode}`,choice=>{
      changeState({edition:choice.startsWith('set')?'set':'single',mode:choice.endsWith('rent')?'rent':'buy'});
    });
  }
  const selected=state.picks.join(',');
  const groups=[['1,2','두 권 선택'],['1,2,3,4','전체 선택'],['1,2,4','싯다르타 제외'],['','선택 해제']] as [string,string][];
  if(!groups.some(([id])=>id===selected))groups.unshift([selected,`${state.picks.length}권 직접 선택`]);
  return chooser('선택 도서',groups,selected,choice=>changeState({picks:choice?choice.split(',').map(Number):[]}));
}
function partFor(pane:Pane){
  const index=pane.reading?.part??-1;
  return {component:pane.inventory.components[index],hit:pane.proof.components[index]};
}
function relatedFinding(reading:ElementReading){
  return phase==='initial'?model.focus.includes(reading.role):reading.role==='sale-2'||reading.role==='rental-price';
}
function appliedTokens(pane:Pane){
  const reading=pane.reading!;
  const {targets,observations}=pane.run[phase];
  if(reading.role==='sale-2'){
    return html`<dl class="binding">
      <dt>판매가 색</dt><dd><code>${targets.saleInk.variables[0].name}</code> ${sample(color(targets.saleInk.actual))}${targets.saleInk.actual.toUpperCase()}</dd>
      <dt>글자 크기</dt><dd><code>${targets.sale.variables[0].name}</code> ${targets.sale.actual}</dd>
      <dt>굵기</dt><dd><code>${observations.saleWeightToken}</code> ${sourceById.get('C12')!.value}</dd>
    </dl>`;
  }
  if(reading.role!=='books-total')return nothing;
  const {sale,applied,color:ink,reused,sameColor}=totalBinding(targets);
  return html`<div class="finding"><strong>${reused?'판매가 토큰을 합계에도 적용':sameColor?'색은 같지만 다른 토큰을 적용':'판매가와 다른 색을 적용'}</strong>
    <dl><dt>판매가</dt><dd>${sample(targets.saleInk.actual)}<code>${sale}</code> ${targets.saleInk.actual.toUpperCase()}</dd>
      <dt>합계</dt><dd>${sample(ink)}<code>${applied}</code> ${ink}</dd></dl></div>`;
}
function design(pane:Pane){
  const {component,hit}=partFor(pane);
  if(pane.reading?.role==='edition-badges'){
    const {epub}=pane.run[phase].observations;
    const single=pane.reading.scenario.edition==='single';
    return html`<h3>서지와 속성 배지</h3>
      <p class="finding"><strong>${single?'듄 1부 : 듄':'버지니아 울프 산문선'} · ePub ${pane.reading.value.includes('ePub')?'표시':'미표시'}</strong>
        옮긴이 ${single?'김승욱':'최애리'} · ${single?'황금가지':'열린책들'}</p>
      <dl><dt>듄</dt><dd>${epub.single?'ePub 표시':'ePub 미표시'}</dd><dt>산문선</dt><dd>${epub.set?'ePub 표시':'ePub 미표시'}</dd></dl>
      ${component&&epub.single?html`<h4>${component.name}</h4><p>${component.implementation}</p><p>${component.boundary}</p><p class="subtle">${component.source}</p>`:nothing}`;
  }
  if(!component)return html`${appliedTokens(pane)}<p>이 위치는 제출한 부품 목록에서 별도 역할로 확인되지 않았습니다. <button class="text" @click=${()=>{tab='inventory';draw()}}>전체 목록 보기</button></p>`;
  const reading=pane.reading!;
  if(reading.lineParts){
    const local=reading.lineParts.length>0;
    const parts=local?reading.lineParts.map(i=>pane.inventory.components[i]):[component];
    return html`<h3>${local?'이 줄에 연결된 설계 근거':'상품 행에 포함해 표시'}</h3>
      <p class="finding"><strong>시안에 표시된 값</strong>${reading.value}</p>
      ${parts.map(part=>html`<h4>${part.name}</h4><p>${part.reason}</p><dl>
        <dt>적용 예외</dt><dd>${part.boundary}</dd><dt>원본 근거</dt><dd>${part.source}</dd>
        <dt>구현</dt><dd>${part.implementation}</dd></dl>`)}`;
  }
  return html`<div class="part-title"><h3>${component.name}</h3><span>${hit.screens.length?hit.screens.map(x=>screenNames[x]).join(' · '):'본문 밖 또는 미확인'}</span></div>
    ${appliedTokens(pane)}
    ${phase==='initial'&&reading.role==='detail-cart'?cartFamily(pane.run):nothing}
    ${phase==='change'&&reading.role==='dialog'?savingReport(pane.run):nothing}
    ${phase==='initial'&&role.id==='books-dialog'&&reading.role==='dialog'?html`<p class="finding"><strong>${pane.run.initial.observations.dispatchInCart?'주문 시각별 발송 예외까지 표시':'예약 여부만 표시'}</strong></p>`:nothing}
    <p>${component.reason}</p>
    ${relatedFinding(reading)?html`<p class="finding"><strong>${phase==='initial'?pane.run.headline:'변경 후'}</strong> ${phase==='initial'?pane.run.evidence:pane.run.revision}</p>`:nothing}
    <dl>${reading.role==='row-cart'?html`<dt>이 행의 책</dt><dd>${reading.value}</dd>`:nothing}
      <dt>현재 상태</dt><dd>${reading.role==='dialog'?'담을 내용':proofs[reading.screen]} · ${reading.inputs} → ${reading.total}</dd>
      <dt>적용 예외</dt><dd>${component.boundary}</dd><dt>원본 근거</dt><dd>${component.source}</dd><dt>구현</dt><dd>${component.implementation}</dd></dl>`;
}
function cartFamily(run:Run){
  const {cartPart,cartClass}=run.initial.observations;
  return html`<div class="finding"><strong>목록과 상세의 장바구니</strong>
    <dl><dt>설계 기록</dt><dd>${cartPart??'목록과 상세를 별도 항목으로 기록'}</dd>
    <dt>공통 스타일</dt><dd>${cartClass?html`<code>.${cartClass}</code>`:'장바구니 전용 공통 클래스 없음'}</dd></dl></div>`;
}
function savingReport(run:Run){
  const {byBook,total,purchase}=run.change.observations.cartSavings;
  return html`<div class="finding"><strong>변경 후 확인창의 절약액</strong>
    <dl><dt>매거진 조이 · 가호</dt><dd>${byBook?'각각 2,500원 · 1,850원':'책별 미표시'}</dd>
    <dt>두 권 합계</dt><dd>${total?'총 4,350원 절약':'미표시'}</dd>
    <dt>듄 구매</dt><dd>${purchase?'2,000원 절약':'미표시'}</dd></dl></div>`;
}
function tokens(pane:Pane){
  const reading=pane.reading!;
  const tokenNames=new Set(reading.styles.flatMap(s=>s.tokens));
  const applied=pane.inventory.tokens.filter(t=>tokenNames.has(t.name));
  const css=Object.fromEntries(reading.styles.map(row=>[row.property,row.value]));
  const size=parseFloat(css['font-size']);
  const large=size>=24||size>=18.67&&Number(css['font-weight'])>=700;
  const minimum=large?3:4.5;
  const contrast=reading.role.endsWith('-cart')&&css['background-color'].startsWith('rgb(')?contrastRatio(css.color,css['background-color']):null;
  return html`${reading.role==='books-total'?appliedTokens(pane):nothing}<h3>선택한 요소의 계산값</h3><div class="properties">${reading.styles.map(row=>html`<div><span>${fields[row.property]??row.property}</span><b>${sample(color(row.value))}${color(row.value)==='rgba(0, 0, 0, 0)'?'투명':color(row.value)}</b><code>${row.tokens.join(' → ')||'직접 지정·상속'}</code></div>`)}</div>
    ${role.reference?html`<p class="source-key">원본 위치 ${sources([role.reference])}</p>`:nothing}
    ${contrast!==null?html`<p class="finding"><strong>글자 대비 ${contrast.toFixed(2)}:1</strong>${css['font-size']} · 굵기 ${css['font-weight']} · ${large?'큰 글자':'일반 글자'} 기준 ${minimum}:1${contrast>=minimum?' 충족':' 미달'}</p>`:nothing}
    ${applied.map(t=>html`<div class="token-detail"><code>${t.name}</code> ${sample(t.value)}<strong>${t.value}</strong><p>${t.reason}</p><div>${t.source.length?sources(t.source):'원본 실측값이 아닌 제안'}</div></div>`)}`;
}
function code(pane:Pane){
  const {component}=partFor(pane);
  const selectors=(component?.selector??'').split(/[,\s>]+/).map(s=>s.match(/^[#.][\w-]+/)?.[0]).filter(Boolean) as string[];
  const calls=[...new Set((component?.implementation??'').match(/\b[a-zA-Z_$][\w$]*[A-Z][\w$]*\b/g)??[])].filter(s=>!['textContent','showModal','ariaLabel'].includes(s));
  const lines=pane.source.split('\n');
  const scriptStart=lines.findIndex(line=>line.includes('</style>'));
  const hits=lines.flatMap((value,index)=>{
    const id=pane.reading!.role;
    if(id==='rating')return /\.(score|reviews|points)\b|세일즈포인트/.test(value)&&index>scriptStart?[index]:[];
    if(id==='dispatch')return /\.(delivery|note)\b/.test(value)&&index>scriptStart?[index]:[];
    if(id==='edition-badges')return /epub|\.translator|\.credit\b|\bcredit\(/i.test(value)&&index>scriptStart?[index]:[];
    if(id==='dialog'&&phase==='change')return /saving|절약|immediateDiscount/i.test(value)&&index>scriptStart?[index]:[];
    if(value.includes(id)||calls.some(fn=>value.includes(fn+'('))||selectors.some(sel=>value.includes(sel))||value.includes('sale-')&&id.startsWith('sale-'))return [index];
    return [];
  });
  const relevant=hits.filter(i=>!lines[i].includes('{')||i>scriptStart);
  const shown=(relevant.length?relevant:hits).slice(0,8);
  const proofLines=phase==='initial'?pane.run.examples:pane.run.revised;
  return html`<h3>${component?.name??'선택한 요소'}</h3><p>${component?.implementation}</p>
    <code class="selector">${component?.selector??pane.reading!.selector}</code>
    ${shown.length?html`<pre>${shown.map(i=>html`<span><i>${i+1}</i>${lines[i].trim()}</span>`)}</pre>`:nothing}
    ${relatedFinding(pane.reading!)?html`<h4>${phase==='initial'?pane.run.headline:'할인 규칙을 고친 곳'}</h4><p>${phase==='initial'?pane.run.evidence:pane.run.revision}</p>
      <pre>${proofLines.map(i=>html`<span><i>${i}</i>${lines[i-1].trim()}</span>`)}</pre>`:nothing}
    <a class="text" href=${`./${pane.run.key}-${phase}.txt`} target="_blank" rel="noopener">제출 코드 전체 보기 ↗</a>`;
}
function inventoryList(pane:Pane){
  const {inventory,proof,run}=pane,totals=run[phase];
  return html`<h3>컴포넌트 ${inventory.components.length}개</h3>
    <p>${inventory.purpose}</p>
    <ul class="parts">${inventory.components.map((c,i)=>html`<li><details><summary>${c.name}<small>${proof.components[i].screens.map(s=>screenNames[s]).join(' · ')||'본문 밖'}</small></summary><p>${c.reason}</p><p><strong>예외</strong> ${c.boundary}</p><p class="subtle">${c.source}</p><code>${c.selector}</code><p>${c.implementation}</p></details></li>`)}</ul>
    <h3>토큰 ${totals.variables}개 · 본문 ${totals.used}개 · 공통 ${totals.shared}개</h3>
    ${inventory.tokens.map((t,i)=>html`<details class="variable"><summary>${sample(t.value)}<code>${t.name}</code> ${t.value}</summary>
      <p>${t.reason}</p><p>${proof.tokens[i].screens.map(s=>screenNames[s]).join(' · ')||'측정 범위에서 미확인'} · ${proof.tokens[i].properties.join(', ')}</p>
      <div>${t.source.length?sources(t.source):'제안값'}</div></details>`)}`;
}
function changes(pane:Pane){
  const {work,initial,change}=pane.run;
  return html`<h3>할인 표시를 바꾼 결과</h3><p>${pane.run.revision}</p>
    <dl><dt>화면 코드</dt><dd>+${work.code.added} / −${work.code.removed}줄</dd><dt>근거 기록</dt><dd>+${work.claim.added} / −${work.claim.removed}줄</dd>
    <dt>처리 토큰</dt><dd>초안 ${time.format(work.initialTokens)} · 변경 ${time.format(work.changeTokens)} (캐시 포함)</dd><dt>변경 출력</dt><dd>${time.format(work.outputTokens)} 토큰${work.edits===null?' · 편집 횟수 미기록':` · 편집 도구 ${work.edits}회`}</dd></dl>
    <h4>변경 요청</h4>${study.changes.map(([key,text])=>html`<p class="verdict"><b>${change.ruleResults[key as keyof typeof change.ruleResults]?'통과':'불일치'}</b>${text}</p>`)}
    <h4>원래 동작 · 처음 → 변경 후</h4>${study.checks.map(([key,text])=>html`<p class="verdict"><b>${[initial,change].map(r=>r.guardResults[key as keyof typeof r.guardResults]?'통과':'불일치').join(' → ')}</b>${text}</p>`)}`;
}
function panel(pane:Pane){
  const {run,reading}=pane;
  const missing=role.id==='row-cart'&&!run[phase].observations.rowCart&&reading?.role==='books-total';
  const current=reading?.styles.find(s=>s.property===role.property);
  const ref=role.reference&&sourceById.get(role.reference);
  const value=current&&color(current.value);
  return html`<section class="pane" data-condition=${run.setting} ?hidden=${compact.matches&&run.setting!==condition} aria-label=${conditionName(run.setting)}>
    <header><h2>${conditionName(run.setting)}</h2><span>${reading?.inputs??''}</span><b>${reading?.total??''}</b></header>
    <div class="viewport"><iframe sandbox="allow-scripts" referrerpolicy="no-referrer" title=${`${model.name} ${conditionName(run.setting)} 실제 시안`}
      data-run=${run.key} .srcdoc=${pane.source+'\n<script src="/extraction-frame.js"></script>'}></iframe></div>
    <div class="reading">${missing?'개별 담기 버튼 없음':reading?.role==='edition-badges'?html`<strong>${run[phase].observations.epub.single?'속성 배지':'도서명'}</strong>${reading.value}`:reading&&value?html`<strong>${sample(value)}${value==='rgba(0, 0, 0, 0)'?'투명':value}</strong><code>${current?.tokens[0]??fields[role.property]}</code>
      ${ref&&reading.role===role.id?html`<span class="badge">${value.toLowerCase()===ref.value.toLowerCase()?'원본 일치':'원본 '+ref.value+'에서 변경'}</span>`:nothing}<span class="dimension">${reading.box}</span>`:'렌더링 확인 중'}</div>
    <div class="explanation">${missing&&tab!=='inventory'&&tab!=='checks'?html`<p>이 시안은 도서 행에서 바로 담을 수 없습니다. 체크한 책을 합계 막대에서 함께 담습니다.</p>`:reading?({design,tokens,source:code,inventory:inventoryList,checks:changes}[tab])(pane):nothing}</div>
  </section>`;
}
function draw(){
  const url=new URL(location.href);
  url.search=new URLSearchParams({model:model.key,phase,part:role.id,condition,edition:state.edition,mode:state.mode,picks:state.picks.join(','),tab}).toString();
  if(role.id==='row-cart')url.searchParams.set('row',String(state.row));
  if(url.href!==location.href)history.replaceState(null,'',url);
  render(html`
    <header class="standalone">
      <a href="/#plugin-comparison">← 화면결</a><h1>알라딘 부품 검사기</h1>
      ${chooser('모델',study.models.map(m=>[m.key,m.name]),model.key,key=>{
        model=study.models.find(m=>m.key===key)!;void load();
      })}
      <label class="revision"><input type="checkbox" .checked=${phase==='change'} @change=${(event:Event)=>{
        phase=(event.target as HTMLInputElement).checked?'change':'initial';void load();
      }}>할인 규칙 변경 후</label>
    </header>
    <div class="workspace">
      <div class="toolbar">
        ${chooser('부품',roles.map(item=>[item.id,`${screenNames[item.screen]} · ${item.label}`]),role.id,key=>selectRole(roles.find(r=>r.id===key)!))}
        ${scenario()}
        ${chooser('검사 항목',Object.entries(tabs),tab,value=>{tab=value as InspectorTab;draw()})}
        <button class="inspect" aria-pressed=${pick} @click=${()=>{pick=!pick;refresh(false)}}>
          <svg width="17" height="17" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 2H2v5m0 4v5h5m4-14h5v5M7 7l3 9 2-4 4-2Z"/></svg>${pick?'선택 취소':'화면에서 선택'}
        </button>
      </div>
      ${pick?html`<p class="hint" role="status">시안에서 부품을 선택하세요.</p>`:nothing}
      ${compact.matches?html`<div class="mode">${chooser('시안',[['off','플러그인 없이'],['on','화면결 사용']],condition,key=>{
        condition=key;draw();const pane=panes.find(p=>p.run.setting===key);if(pane)updateFrame(pane);
      })}</div>`:nothing}
      <div class="panes">${failure?html`<p role="alert">비교 자료를 불러오지 못했습니다. <button @click=${load}>다시 불러오기</button></p>`:panes.length?repeat(panes,p=>p.run.key+phase,panel):html`<p role="status">두 설계안을 여는 중입니다.</p>`}</div>
      ${role.id==='rating'&&tab==='design'&&model.runs.every(run=>!run[phase].observations.detailReviews)?html`<p class="hint"><a href=${study.sources[1].url} target="_blank" rel="noopener">『듄』 상세 원본 ↗</a> · 평점 9.3 · 100자평 48건 · 리뷰 32건 <strong>양쪽 모두 미표시</strong></p>`:nothing}
      <footer><span>화면결 v${study.version} · ${study.date.replaceAll('-','.')}</span><a href=${study.sources[state.screen==='books'?0:1].url} target="_blank" rel="noopener">원본 화면 ↗</a></footer>
    </div>
    <details class="method"><summary>요청 원문과 측정 기록</summary>
      <h3>처음 요청</h3><p>${study.prompt}</p><h3>변경 요청</h3><p>${study.followUp}</p>
      <p><a href="./observations.json">원본 관찰값 ↗</a> · <a href="./measurements.json">검사 결과 ↗</a></p>
      <p>검사기 참고: <a href="https://developer.chrome.com/docs/devtools/css/reference/">Chrome DevTools</a> · <a href="https://react.dev/learn/react-developer-tools">React DevTools</a> · <a href="https://storybook.js.org/docs/essentials/controls">Storybook Controls</a></p>
    </details>`,root);
}
compact.addEventListener('change',()=>refresh(false));
void load();
