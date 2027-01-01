import {componentTokens} from './component-tokens.ts';
import {bookPart,lineParts,previewTotal} from './extraction-targets.ts';

// This module runs only in a sandboxed, opaque-origin preview. It operates the
// submitted controls, never the design's state, and only reports public UI data.
export type Scenario={screen:'books'|'detail';picks:number[];row:number;edition:'single'|'set';mode:'rent'|'buy'};
export type InspectRequest={
  type:'gyol-inspect';revision:number;target:string;parts:string[];scenario:Scenario;pick:boolean;reveal:boolean;
};
export type ElementReading={
  type:'gyol-reading';revision:number;interaction:boolean;role:string;screen:'books'|'detail';value:string;total:string;selector:string;
  part:number;lineParts?:number[];matches:number;box:string;inputs:string;selected:boolean;scenario:Scenario;
  styles:{property:string;value:string;tokens:string[]}[];
};

declare const catalog:{best:{rank:number;title:string}[]};
const byId=(id:string)=>document.getElementById(id)!;
const checked=(id:string)=>(byId(id) as HTMLInputElement).checked;
const visible=(el:Element)=>el.checkVisibility({visibilityProperty:true,opacityProperty:true})&&el.getClientRects().length>0;
const current=():Scenario=>({
  screen:visible(byId('books'))?'books':'detail',
  picks:[1,2,3,4].filter(id=>checked('pick-'+id)),
  row:request.scenario.row,
  edition:checked('set')||byId('set').getAttribute('aria-pressed')==='true'||byId('set').getAttribute('aria-selected')==='true'?'set':'single',
  mode:checked('rent')?'rent':'buy',
});
const overlay=document.createElement('div');
overlay.setAttribute('aria-hidden','true');
overlay.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #2265ad;border-radius:3px;background:rgba(34,101,173,.05);box-sizing:border-box;display:none';
document.body.append(overlay);
let request:InspectRequest,point:HTMLElement|null=null,active=false,frame=0;
function targetFor(role:string){
  if(role==='edition-badges'){
    const detail=byId('detail');
    const badge=[...detail.querySelectorAll('span')].find(node=>node.textContent?.trim()==='ePub');
    // Compare the complete attribute row in both states. When ePub disappears
    // the next visible badge is a different property, not its replacement.
    return badge?.parentElement??detail.querySelector<HTMLElement>('h1');
  }
  if(role==='rating'||role==='dispatch'||role==='row-cart'){
    const rank=role==='rating'?2:role==='dispatch'?1:request.scenario.row;
    return bookPart(byId('books'),{role,rank});
  }
  return document.getElementById(role);
}
function highlight(node:HTMLElement|null){
  point=node;
  if(!node||!visible(node)){
    overlay.style.display='none';return;
  }
  const dialog=node.closest('dialog');
  if(dialog===node){overlay.style.display='none';return}
  if(overlay.parentElement!==(dialog??document.body))(dialog??document.body).append(overlay);
  const rect=node.getBoundingClientRect();
  Object.assign(overlay.style,{display:'block',left:rect.x-4+'px',top:rect.y-4+'px',width:rect.width+8+'px',height:rect.height+8+'px'});
}
function inspect(node:HTMLElement,role:string,reveal:boolean,interaction:boolean,selected=false){
  const state=current();
  const parts=role==='rating'||role==='dispatch'||role==='edition-badges'?lineParts(node,request.parts):undefined;
  let owner:Element|null=node,part=parts?.[0]??-1;
  while(part===-1&&owner&&owner!==document.body){
    part=request.parts.findIndex(selector=>CSS.supports(`selector(:is(${selector}))`)&&owner!.matches(`:is(${selector})`));
    if(part!==-1)break;
    owner=owner.parentElement;
  }
  const selector=part<0?(node.id?'#'+CSS.escape(node.id):node.localName):request.parts[part];
  const matches=[...document.querySelectorAll(`:is(${selector})`)].filter(visible).length;
  if(reveal&&!node.closest('dialog')){
    const box=node.getBoundingClientRect();
    if(!node.closest('.selection,.summary,.pick-bar')||box.y<0||box.bottom>innerHeight){
      window.scrollBy({top:box.top+(box.height-innerHeight)/2,behavior:'instant'});
    }else window.scrollTo({top:0,behavior:'instant'});
  }
  highlight(node);
  const style=getComputedStyle(node),rect=node.getBoundingClientRect();
  const actual=componentTokens(node,'self').usage!;
  const styles=['color','background-color','font-size','font-weight','border-top-left-radius','line-height'].map(property=>({
    property,value:style.getPropertyValue(property),tokens:[...new Set(actual.filter(v=>v.property===property).map(v=>v.name))],
  }));
  const input=node instanceof HTMLInputElement?node:null;
  const popupTotal=role==='dialog'&&node.querySelector<HTMLElement>(previewTotal);
  const value=role==='row-cart'?`${catalog.best.find(book=>book.rank===state.row)!.title} · ${byId('sale-'+state.row).innerText}`:
    input?input.labels?.[0]?.innerText||input.ariaLabel:node.innerText;
  const view:ElementReading={type:'gyol-reading',revision:request.revision,interaction,role,part,lineParts:parts,selector,matches,selected,scenario:state,screen:state.screen,styles,
    box:`${Math.round(rect.width)} × ${Math.round(rect.height)}`,
    value:value?.trim().replace(/\s+/g,' ').slice(0,120)??'',
    total:(popupTotal||byId(state.screen+'-total')).innerText.trim(),
    inputs:popupTotal?`확인창 ${node.querySelectorAll('li').length}권`:state.screen==='books'?`${state.picks.length}권 선택`:`${state.edition==='single'?'듄':'산문선'} · ${state.mode==='buy'?'구매':state.edition==='single'?'90일 대여':'50년 대여'}`,
  };
  parent.postMessage(view,'*');
}
function update(reveal:boolean,interaction=false){
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
    const state=current();
    const dialog=document.querySelector<HTMLDialogElement>('dialog[open]');
    if(dialog){inspect(dialog,'dialog',false,interaction);return}
    const node=targetFor(request.target);
    if(node&&visible(node))inspect(node,request.target,reveal,interaction);
    else{
      inspect(byId(state.screen+'-total'),state.screen+'-total',false,interaction);
      if(request.target==='row-cart'&&state.screen==='books'){
        highlight(null);
        if(reveal)byId('pick-'+state.row).scrollIntoView({block:'center'});
      }
    }
  });
}
async function apply(next:InspectRequest){
  const previous=request?.target;
  request=next;
  active=true;
  const {screen,picks,edition,mode}=next.scenario;
  const dialog=document.querySelector<HTMLDialogElement>('dialog[open]');
  const showDialog=next.target==='dialog'||next.target==='books-dialog';
  if(dialog&&(!showDialog||previous!==next.target||current().screen!==screen))dialog.close();
  if(current().screen!==screen)byId('show-'+screen).click();
  if(screen==='books'){
    for(const i of [1,2,3,4])if(checked('pick-'+i)!==picks.includes(i))byId('pick-'+i).click();
  }else{
    if(current().edition!==edition)byId(edition).click();
    if(!checked(mode))byId(mode).click();
  }
  if(showDialog&&!document.querySelector('dialog[open]'))byId(screen+'-cart').click();
  active=false;
  document.documentElement.style.cursor=next.pick?'crosshair':'';
  if(next.reveal){
    // Wait for layout-affecting covers, never for lazy rows below the viewport.
    const loading=[...document.images].filter(img=>img.loading!=='lazy'&&img.offsetWidth&&!img.complete);
    if(loading.length)await Promise.allSettled(loading.map(img=>img.decode()));
    if(next!==request)return;
  }
  update(next.reveal);
}
window.addEventListener('message',e=>{
  if(e.source===parent&&e.data?.type==='gyol-inspect')apply(e.data);
});
function hoverTarget(event:Event){
  if(!(event.target instanceof HTMLElement))return null;
  const control=event.target.closest<HTMLElement>('button, input, [id^=sale-], [id^=title-], #rental-price, #books-total, #detail-total');
  if(control)return control;
  if(request.pick&&event.target.closest('#books')){
    for(const role of ['rating','dispatch']){
      const line=targetFor(role);
      if(line?.contains(event.target))return line;
    }
  }
  return event.target;
}
document.addEventListener('pointermove',event=>{
  if(request?.pick)highlight(hoverTarget(event));
},{passive:true});
document.addEventListener('click',event=>{
  if(!request||active)return;
  const node=hoverTarget(event);
  if(request.pick&&node){
    event.preventDefault();event.stopImmediatePropagation();
    request.pick=false;document.documentElement.style.cursor='';
    let role=node.id||node.localName;
    if(node===targetFor('rating'))role='rating';
    else if(node===targetFor('dispatch'))role='dispatch';
    else if(node.matches('#books button')&&node.id!=='books-cart'){
      for(const rank of [1,2,3,4]){
        if(node!==bookPart(byId('books'),{role:'row-cart',rank}))continue;
        request.scenario.row=rank;role='row-cart';break;
      }
    }
    request.target=role;
    inspect(node,role,false,true,true);
  }else update(false,true);
},true);
document.addEventListener('change',()=>{if(request&&!active)update(false,true)},true);
document.addEventListener('close',()=>{if(request&&!active)update(false,true)},true);
window.addEventListener('scroll',()=>highlight(point),{passive:true});
window.addEventListener('resize',()=>{if(request)update(true)});
new ResizeObserver(()=>{if(point)highlight(point)}).observe(document.body);
window.addEventListener('load',()=>parent.postMessage({type:'gyol-ready'},'*'),{once:true});
