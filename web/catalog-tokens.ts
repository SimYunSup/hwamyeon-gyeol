import {html,render,nothing} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {buildScales,type ObservedToken,type Scale} from '../src/screen/screen-scales.ts';
import {componentTokens} from './component-tokens.ts';

const families:Record<string,string>={
  색상:'color','글자 크기':'size','글꼴 굵기':'weight','줄 높이':'leading',
  '모서리 반경':'radius',테두리:'stroke','안쪽 여백':'inset','바깥 여백':'inset',간격:'inset',
};

function commonScales(scope:Element){
  const counts=new Map<string,Map<string,number>>();
  for(const view of scope.querySelectorAll('.spec:not([hidden],[data-preview]) .spec-view')){
    // One vote per example, even for the same width on several borders or gaps.
    const seen=new Map<string,Set<string>>();
    for(const {name,values} of componentTokens(view).measurements){
      const kind=families[name];
      if(!kind)continue;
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
  return buildScales(tokens);
}

function brandScale(scope:Element){
  const style=getComputedStyle(scope);
  const base=style.getPropertyValue('--ds-brand').trim();
  const steps=Array.from({length:12},(_,index)=>{
    const name=`--scale-brand-${String(index+1).padStart(2,'0')}`;
    return {name,value:style.getPropertyValue(name).trim(),observed:false};
  });
  return {name:'brand',title:'브랜드 색상',steps,base};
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
function scaleRow({name,title,steps,base}:Palette){
  const label=name==='inset'?'여백과 간격':title;
  const selected=steps.findIndex(step=>base?step.value===base:step.observed);
  return html`<div class="token-scale" data-family=${name} role="radiogroup" aria-label=${label}>
    <h4>${label}${base?html`<span>기준색 ${base}</span>`:nothing}</h4>
    ${steps.map(({value,observed,name:variable},index)=>{
      const number=variable.slice(-2);
      const original=!!base&&index===selected;
      const status=original?'기준색':observed?'공통 실측':'생성';
      const caption=`${number}단계 · ${status} · ${value}`;
      return html`<label data-step=${number} data-observed=${observed} ?data-base=${original} title=${caption}>
        <input type="radio" name=${`scale-${name}`} aria-label=${caption} .checked=${index===selected}>
        <span class="sample-value" aria-hidden="true">${preview(name,value)}</span>
        ${number}
      </label>
      <div class="token-readout"><strong>${status}</strong> ${value} <code>${variable}</code></div>`;
    })}
  </div>`;
}

function sharedSheet(scope:Element){
  const scales=commonScales(scope);
  return html`<p>12단계 중 하나를 선택하면 값과 토큰 이름을 볼 수 있습니다.</p>
    ${scaleRow(brandScale(scope))}
    ${scales.length?html`<p class="token-key">서로 다른 예시 두 곳 이상에서 측정한 값은 <strong>밑줄</strong>로 표시합니다. 나머지는 비교를 위해 생성한 값입니다.</p>
      ${repeat(scales,scale=>scale.name,scaleRow)}`:html`<p>현재 목록에서 두 예시 이상에 공통으로 쓰인 실측값이 없습니다.</p>`}`;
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
