import {LitElement,css,html,nothing} from 'lit';
import {shared} from '../shared.ts';
const people = ['1인','2인','3인','4인','5인','6인','7인']
const groups: Record<string,string[]> = {
  '정렬':['종합 순위순','최근 출시순','높은 난이도순','낮은 난이도순','높은 인원순','낮은 인원순'],
  '카테고리':['전략','추상 전략','컬렉터블','가족','어린이','테마','파티','워게임'],
  '연령대':['8세 이하','9~12세','13~15세','16세 이상'],
  '게임 난이도':['1점대','2점대','3점대','4점대','5점'],
  '언어 의존도':['텍스트 없음','간단한 텍스트','참조표 필요','한글화 필요','한글화 필수'],
  '플레이 시간':['10분 이내','10~20분','20~30분','30~60분','60~90분','90분 이상'],
  '게임 인원':['인원 정확히 일치','1인 전용','2인 전용'],
  '추천 인원':people,
  '베스트 인원':people,
  '테마':['카드 게임','판타지','전투','SF 공상 과학','경제','주사위','모험','미니어처','동물','탐험'],
  '진행 방식':['핸드 관리','주사위 굴림','셋 컬렉션','협력 게임','타일 놓기','조립 보드','솔로/솔로테어 게임','일꾼 놓기'],
}
const boardTokens = css`:host{--accent:var(--gyol-accent,#087451);--soft:var(--gyol-soft,#ecfdf5)}`
class ChoiceGroup extends LitElement {
  static properties = {heading:{type:String},values:{attribute:false},any:{type:Boolean}}
  declare heading:string
  declare values:string[]
  declare any:boolean
  constructor() {
    super()
    this.heading='추천 인원'
    this.values=[]
    this.any=false
  }
  static styles = [shared,boardTokens,css`
    :host{font-size:14px;container-type:inline-size}
    h3{font-size:16px;margin:0 4px 5px}
    .options{display:grid;gap:0 4px;grid-template-columns:repeat(auto-fit,minmax(min(100%,108px),1fr))}
    .double{grid-template-columns:repeat(2,minmax(0,1fr))}
    .single{grid-template-columns:1fr}
    .wide{display:flex;flex-wrap:wrap}
    label{display:flex;align-items:center;gap:7px;min-height:36px;padding:2px 5px;color:#293433;cursor:pointer;border-radius:var(--gyol-radius,5px)}
    input{margin:0;width:19px;height:19px;flex:none;accent-color:var(--accent);cursor:pointer}
    label:hover{background:#f6f7f7}
    .options label:has(:checked){color:var(--accent);font-weight:700;background:var(--soft)}
    label:has(:focus-visible){outline:3px solid var(--gyol-focus,#1055bf);outline-offset:-2px}
    input:focus-visible{outline:none}
    .mode{font-size:13px;padding:0;min-height:32px}
    .mode input{appearance:none;background:#707e79;width:36px;height:20px;border-radius:12px;border:0;padding:2px}
    .mode input::before{content:'';display:block;width:16px;height:16px;background:white;border-radius:50%}
    .mode input:checked{background:var(--accent)}.mode input:checked::before{transform:translateX(16px)}
    .mode input:checked+span,.mode:not(:has(:checked)) span:first-child{color:var(--accent);font-weight:700}
    a{padding:5px 9px;border:1px solid #72807d;text-decoration:none;font-size:13px}
    @container(max-width:164px){.double{grid-template-columns:1fr}.people{grid-template-columns:repeat(2,minmax(0,1fr))}label{padding:2px 3px;gap:5px}}
  `]
  private notify() {
    this.dispatchEvent(new CustomEvent('gyol-choice',{detail:{heading:this.heading,values:this.values,any:this.any},bubbles:true,composed:true}))
  }
  render() {
    const title=this.heading
    const options=Object.hasOwn(groups,title)?groups[title]:[]
    const sort=title==='정렬'
    const wide=title==='테마'||title==='진행 방식'
    const layout=wide?'wide':options===people?'double people':title==='게임 인원'?'single':title==='카테고리'||title==='플레이 시간'?'double':''
    const change=(e:Event)=>{
      const {value,checked}=e.target as HTMLInputElement
      this.values=sort?[value]:checked?[...this.values,value]:this.values.filter(v=>v!==value)
      this.notify()
    }
    return html`<section role="group" aria-label=${title} lang="ko">
      <div class="row"><h3>${title}</h3>
        ${wide?html`<label class="mode"><span>모두 포함</span>
          <input type="checkbox" role="switch" aria-label="${title} 하나라도 포함" .checked=${this.any}
            @change=${()=>{this.any=!this.any;this.notify()}}><span>하나라도 포함</span></label>`:nothing}
      </div>
      <slot></slot>
      <div class="options ${layout}">
        ${options.map((value,i)=>html`<label>
          <input type=${sort?'radio':'checkbox'} name=${title} .value=${value} @change=${change}
            .checked=${this.values.includes(value)||(sort&&!this.values.length&&i===0)}>${value}</label>`)}
        ${wide?html`<a target="_blank" rel="noopener" href="https://boardlife.co.kr/advanced" aria-label="보드라이프에서 ${title} 고급 필터 열기">고급 ↗</a>`:nothing}
      </div>
    </section>`
  }
}

type FilterSelection = Record<string,string[]>
class BoardFilter extends LitElement {
  static properties = {
    recommended:{type:Number},selection:{state:true},any:{state:true},min:{state:true},max:{state:true},
    open:{state:true},applied:{state:true},
  }
  declare recommended:number
  declare selection:FilterSelection
  declare any:Record<string,boolean>
  declare min:string
  declare max:string
  declare open:boolean
  declare applied:string
  constructor() {
    super()
    this.recommended=4
    this.open=true
    this.selection={'플레이 시간':['30~60분']}
    this.any={}
    this.min='3'
    this.max='4'
    this.applied=''
  }
  protected willUpdate(changed:Map<PropertyKey,unknown>) {
    if(changed.has('recommended')) {
      this.selection={...this.selection,'추천 인원':people.includes(`${this.recommended}인`)?[`${this.recommended}인`]:[]}
      this.applied=''
    }
  }
  static styles=[shared,boardTokens,css`
    :host{container-type:inline-size}
    header{margin-bottom:12px}
    #toggle{background:#1a1a1a;color:white;border:0;display:flex;align-items:center;gap:8px}
    #toggle:hover{background:#353535}
    form{border:1px solid #cbd3d1;border-radius:var(--gyol-radius,10px);padding:14px;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));row-gap:12px}
    gyol-choice-group{grid-column:span 2;padding:0 9px;border-left:1px solid #d9dfdd}
    gyol-choice-group:nth-child(2){grid-column:span 4}
    gyol-choice-group:nth-child(n+6){grid-column:span 3;border-top:1px solid #d9dfdd;padding-top:12px}
    gyol-choice-group:nth-child(n+10),footer{grid-column:1/-1;border-left:0}
    gyol-choice-group:is(:first-child,:nth-child(6),:nth-child(n+10)){border-left:0;padding-left:0}
    .range{display:flex;align-items:center;gap:4px;font-size:13px;flex-wrap:wrap;margin:0 0 5px 4px}
    .range label{display:flex;align-items:center;gap:4px}
    input[type=number]{width:47px;height:36px;border-color:#72807d;text-align:center;font-size:16px;font-weight:700;appearance:textfield}
    input::-webkit-inner-spin-button{appearance:none}
    details{margin:0 0 6px 4px;font-size:13px;color:#44534f}
    summary{cursor:pointer}
    footer{position:sticky;bottom:0;background:white;border-top:1px solid #d9dfdd;padding:10px 0;z-index:1;margin-bottom:-10px}
    footer button{border:none;min-width:64px;min-height:44px}
    footer button:nth-last-child(2){background:#f4f5f5}
    footer .primary{min-width:95px}
    output{display:flex;align-items:center;flex:1 1 270px;gap:10px;font-size:14px}
    output strong{color:var(--accent);flex:none}output span{max-height:64px;overflow:auto;overflow-wrap:anywhere}
    .applied{padding:12px;background:var(--soft);color:var(--accent)}
    @container(max-width:880px){
      form{grid-template-columns:repeat(2,minmax(0,1fr));padding:10px}
      form gyol-choice-group:nth-child(n){grid-column:span 1;border:0;border-top:1px solid #d9dfdd;padding:10px 2px 0}
      form gyol-choice-group:nth-child(n+10),form gyol-choice-group:nth-child(5){grid-column:1/-1}
      form gyol-choice-group:nth-child(-n+2){border-top:0;padding-top:0}
    }
    @container(max-width:510px){form{column-gap:5px}footer.row{gap:4px}footer button{flex:1}output{flex-basis:100%;font-size:13px}.range{gap:3px}.range label{min-width:82px}}
  `]
  private reset() {
    this.selection={}
    this.min=this.max=''
    this.any={}
  }
  private close() {
    this.open=false
    this.renderRoot.querySelector<HTMLButtonElement>('#toggle')!.focus()
  }
  private updateChoice(e:CustomEvent<{heading:string,values:string[],any:boolean}>) {
    const {heading,values,any}=e.detail
    this.selection={...this.selection,[heading]:values}
    this.any={...this.any,[heading]:any}
  }
  render() {
    const {min,max}=this
    const range=min&&max?`${min}~${max}명`:min?`${min}명 이상`:max?`${max}명 이하`:''
    const parts:string[]=[]
    for (const title of Object.keys(groups)) {
      const selected=this.selection[title]??[]
      if(title==='정렬'&&selected[0]===groups[title][0])continue
      const values=title==='게임 인원'&&range?[range,...selected]:selected
      if(!values.length)continue
      const mode=(title==='테마'||title==='진행 방식')&&values.length>1?(this.any[title]?' (하나라도 포함)':' (모두 포함)'):''
      parts.push(`${title} ${values.join(', ')}${mode}`)
    }
    const apply=(event:SubmitEvent)=>{
      event.preventDefault()
      this.applied=parts.join(' / ')||'선택한 조건 없음'
      this.close()
      this.dispatchEvent(new CustomEvent('gyol-apply',{bubbles:true,composed:true,detail:{min,max,selection:this.selection,any:this.any}}))
    }
    return html`<div lang="ko">
      <header class="row spread"><div class="row"><h2>탐색</h2>
        <button id="toggle" aria-controls="panel" aria-expanded=${this.open} @click=${()=>this.open=!this.open}>
          <svg width="20" height="16" viewBox="0 0 20 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M0 4h4m5 0h11M0 12h11m5 0h4"/><circle cx="6.5" cy="4" r="2.5"/><circle cx="13.5" cy="12" r="2.5"/></svg>필터
        </button></div><span class="note">예시 조건 · 실제 검색은 하지 않습니다.</span></header>
      <form id="panel" ?hidden=${!this.open} @submit=${apply} @gyol-choice=${this.updateChoice}
        @keydown=${(e:KeyboardEvent)=>{if(e.key==='Escape')this.close()}}>
        ${Object.keys(groups).map(title=>html`<gyol-choice-group heading=${title} .values=${this.selection[title]??[]} .any=${!!this.any[title]}>
          ${title==='게임 인원'?html`
            <div class="range">
              <label>최소<input type="number" min="1" .value=${min} @input=${(e:Event)=>this.min=(e.target as HTMLInputElement).value}></label>
              <label>최대<input type="number" min=${min||'1'} .value=${max} @input=${(e:Event)=>this.max=(e.target as HTMLInputElement).value}></label> 명
            </div><details><summary>인원 기준</summary>게임 인원은 지원 범위, 추천 인원은 플레이어가 추천한 인원입니다.</details>`:nothing}
        </gyol-choice-group>`)}
        <footer class="row">
          <output><strong>${parts.length?`선택한 항목 ${parts.length}개`:'선택한 조건 없음'}</strong><span>${parts.join(' / ')}</span></output>
          <button type="button" @click=${this.reset}>초기화</button><button type="button" @click=${this.close}>닫기</button><button class="primary">적용</button>
        </footer>
      </form>
      ${!this.open&&this.applied?html`<p role="status" class="applied"><b>적용한 조건</b>　${this.applied}</p>`:nothing}
    </div>`
  }
}
customElements.define('gyol-choice-group',ChoiceGroup)
customElements.define('gyol-filter',BoardFilter)
