import {html,render,nothing} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {buildScales,type ObservedToken,type Scale} from '../src/screen/screen-scales.ts';
import {componentTokens} from './component-tokens.ts';
import {aladinPalette,aladinSource} from './aladin-palette.ts';

const families:Record<string,string>={
  색상:'color','글자 크기':'size','글꼴 굵기':'weight','줄 높이':'leading',
  '모서리 반경':'radius',테두리:'stroke','안쪽 여백':'inset','바깥 여백':'inset',간격:'inset',
};

function commonScales(scope:Element){
  const counts=new Map<string,Map<string,number>>();
  const actions=new Set<string>();
  for(const view of scope.querySelectorAll('.spec:not([hidden],[data-preview]) .spec-view')){
    // One vote per example, even for the same width on several borders or gaps.
    const seen=new Map<string,Set<string>>();
    const {measurements,actionColors}=componentTokens(view);
    const generated=view.querySelector(':scope > gyol-example');
    if(!generated)for(const value of actionColors)actions.add(value);
    for(const {name,values} of measurements){
      const kind=families[name];
      if(!kind)continue;
      // Generated examples inherit the proposed palette. Feeding their colors
      // back into the next measurement would make the proposed color vote for itself.
      if(kind==='color'&&generated)continue;
      let unique=seen.get(kind);
      if(!unique)seen.set(kind,unique=new Set());
      for(const value of values){
        if(kind==='stroke')unique.add(value.split(' ',1)[0]);
        else if(kind==='radius')for(const part of value.split(' '))unique.add(part);
        else unique.add(value);
      }
    }
    for(const [kind,values] of seen){
      let totals=counts.get(kind);
      if(!totals)counts.set(kind,totals=new Map());
      for(const value of values)totals.set(value,(totals.get(value)??0)+1);
    }
  }
  const tokens:ObservedToken[]=[];
  for(const [kind,values] of counts)for(const [value,count] of values){
    if(count>1)tokens.push({name:`--sample-${kind}-${tokens.length+1}`,value,count});
  }
  const colors=counts.get('color')??new Map<string,number>();
  const scales=buildScales(tokens);
  const frequency=(scale:Scale)=>Math.max(...scale.steps.map(s=>s.observed?colors.get(s.value)??0:0));
  scales.sort((a,b)=>frequency(b)-frequency(a));
  return {scales,colors,actions};
}

function brandScale(scope:Element){
  const style=getComputedStyle(scope);
  const base=style.getPropertyValue('--ds-brand').trim();
  const steps=Array.from({length:12},(_,index)=>{
    const name=`--scale-brand-${String(index+1).padStart(2,'0')}`;
    return {name,value:style.getPropertyValue(name).trim(),observed:false};
  });
  return {name:'brand',title:scope.closest('[data-service=aladin]')?'원본 장바구니 색 기준':'시안의 강조색',steps,base};
}

function preview(kind:string,value:string){
  switch(kind){
    case 'size':return html`<i style=${`font-size:min(${value},40px)`}>가</i>`;
    case 'weight':return html`<i style=${`font-weight:${value}`}>가</i>`;
    case 'radius':case 'radius-percent':return html`<i style=${`border-top-left-radius:${value}`}></i>`;
    case 'stroke':return html`<i style=${`border-top-width:${value}`}></i>`;
    case 'leading':return html`<i style=${`height:min(${value},44px)`}></i>`;
    case 'inset':return html`<i style=${`width:min(${value},90%)`}></i>`;
    default:return html`<i class="token-color" style=${`background-color:${value}`}></i>`;
  }
}

type Palette=Pick<Scale,'name'|'title'|'steps'>&{base?:string};
function scaleRow({name,title,steps,base}:Palette,{colors,actions}:ReturnType<typeof commonScales>){
  const label=name==='inset'?'여백과 간격':title;
  const count=(i:number)=>steps[i]?.observed?colors.get(steps[i].value)??0:0;
  let selected=steps.findIndex(step=>base?step.value===base:step.observed);
  if(!base)for(let i=0;i<steps.length;i++)if(count(i)>count(selected))selected=i;
  return html`<div class="token-scale" data-family=${name} role="radiogroup" aria-label=${label}>
    <h4>${label}${base?html`<span>기준색 ${base}</span>`:nothing}</h4>
    ${steps.map(({value,observed,name:variable},index)=>{
      const number=variable.slice(-2);
      const original=!!base&&index===selected;
      const uses=count(index);
      const status=original?'기준색':uses?`컴포넌트 ${uses}종`:observed?'공통 실측':'생성';
      const caption=`${number}단계 · ${status} · ${value}`;
      return html`<label data-step=${number} data-observed=${observed} data-uses=${uses||nothing} ?data-action-color=${!!uses&&actions.has(value)} ?data-base=${original} title=${caption}>
        <input type="radio" name=${`scale-${name}`} aria-label=${caption} .checked=${index===selected}>
        <span class="sample-value" aria-hidden="true">${preview(name,value)}</span>
        ${number}
      </label>
      <div class="token-readout"><strong>${status}</strong> ${value} <code>${variable}</code></div>`;
    })}
  </div>`;
}

function sharedSheet(scope:Element){
  const measured=commonScales(scope);
  const aladin=scope.closest('[data-service=aladin]');
  return html`${aladin?html`<p>알라딘 원본에서 장바구니는 목록 ${aladinSource.listCart}, 상세 ${aladinSource.cart}입니다. 아래 단계는 상세 버튼의 배경색을 기준으로 만든 제안입니다. 여섯 시안의 작은 흰 글자는 대비를 위해 장바구니 바탕을 ${aladinPalette.cart}, 바로구매 바탕을 ${aladinPalette.direct}로 조정했습니다. <a href="/#plugin-comparison">원본과 적용값 비교 ↗</a></p>`:
    html`<p>시안의 버튼과 링크 등에서 여러 부품에 쓰인 강조색을 고릅니다. 반복된 색이 없으면 지정색을 유지합니다. 원본 사이트의 공식 색상은 아닙니다.</p>`}
    ${scaleRow(brandScale(scope),measured)}
    ${measured.scales.length?html`<p class="token-key">자주 쓰인 색부터 보여 줍니다. <strong>밑줄</strong>은 두 종류 이상의 컴포넌트에서 확인한 값이고, 나머지는 생성한 값입니다.</p>
      ${repeat(measured.scales,scale=>scale.name,scale=>scaleRow(scale,measured))}`:html`<p>현재 목록에서 두 예시 이상에 공통으로 쓰인 실측값이 없습니다.</p>`}`;
}

class TokenPanel extends HTMLElement{
  private measuredWidth=0;
  private observer=new ResizeObserver(([entry])=>{
    const width=entry.contentRect.width;
    if(!width||width===this.measuredWidth)return;
    const scope=this.closest('.manual')!;
    // A search hides examples but must not change the service's shared scales.
    if(scope.querySelector('.spec[hidden]'))return;
    this.measuredWidth=width;
    render(sharedSheet(scope),this.querySelector<HTMLElement>('.token-sheet')!);
  });
  connectedCallback(){
    this.observer.observe(this);
  }
  disconnectedCallback(){
    this.observer.disconnect();
    this.measuredWidth=0;
  }
}
customElements.define('gyol-token-panel',TokenPanel);
