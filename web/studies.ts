import { LitElement, css, html, nothing } from 'lit'
import {button, dataTable, rating, selection, stepIndicator} from '../system/index.ts'
import garden from './garden-data.json' with {type:'json'}
import {kboStyles} from './kbo-theme.ts'

// Standalone examples: no page styles, network requests or application state required.
const shared = css`
  :host{display:block;min-width:0;color:#1a1a1a;color-scheme:light;font:15px/1.5 system-ui,"Malgun Gothic",sans-serif;letter-spacing:-.025em;word-break:keep-all;font-variant-numeric:tabular-nums}
  :host([hidden]),[hidden]{display:none!important}
  *,*::before,*::after{box-sizing:border-box}
  button,input,select,a{font:inherit;letter-spacing:inherit;color:inherit}
  button,select,input,a{border-radius:var(--gyol-radius,6px)}
  button,select,input{background:white;border:1px solid #87928f;min-width:0}
  button,select,a{cursor:pointer}
  button{font-weight:650;padding:0 14px;min-height:42px}
  button:hover:not(:disabled),a:hover,select:hover{background:var(--soft)}
  button:disabled{cursor:not-allowed;color:#717875;background:#f2f3f0}
  :focus-visible{outline:3px solid var(--gyol-focus,#1055bf);outline-offset:1px}
  h2,h3,p{margin:0} h2{font-size:23px;line-height:1.35} h3{font-size:19px}
  .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .spread{justify-content:space-between}
  .note{font-size:13px;color:#56615e}
  button.primary{background:var(--accent);color:white;border-color:var(--accent)}
  button.primary:hover:not(:disabled){background:var(--accent);filter:brightness(.88)}
`

// KBO TeamRankDaily (2026.11.08); historical samples: en.wikipedia.org/wiki/{year}_KBO_League_season.
// The final KBO ordering differs from the standings at the end of regular play.
const finalRows = [
  '1 삼성 144 83 58 3 0.589 8 4승0무6패 4패 43-1-29 40-2-29',
  '2 KT 144 90 49 5 0.647 0 9승1무0패 10승 45-2-24 45-3-25',
  '3 KIA 144 79 63 2 0.556 12.5 7승0무3패 1승 42-2-29 37-0-34',
  '4 LG 144 78 65 1 0.545 14 3승0무7패 1패 42-0-31 36-1-34',
  '5 두산 144 73 66 5 0.525 17 6승0무4패 2패 40-3-28 33-2-38',
  '6 SSG 144 65 74 5 0.468 25 7승0무3패 1패 34-4-33 31-1-41',
  '7 롯데 144 64 77 3 0.454 27 4승1무5패 2승 29-0-42 35-3-35',
  '8 NC 144 64 78 2 0.451 27.5 2승0무8패 1승 32-0-41 32-2-37',
  '9 한화 144 57 83 4 0.407 33.5 3승0무7패 2패 27-3-41 30-1-42',
  '10 키움 144 50 90 4 0.357 40.5 5승0무5패 1승 28-2-43 22-2-47',
]
const samples = [
  {date:'2025-03-18',season:'시범경기',rows:[
    '1 KT 7 6 1 0 0.857 0','2 한화 8 5 2 1 0.714 1','3 KIA 8 4 2 2 0.667 1.5',
    '3 키움 10 6 3 1 0.667 1','5 LG 9 4 5 0 0.444 3','6 두산 9 3 4 2 0.429 3',
    '7 SSG 8 3 5 0 0.375 3.5','8 삼성 9 3 6 0 0.333 4','8 롯데 8 2 4 2 0.333 3.5','10 NC 8 2 6 0 0.250 4.5',
  ]},
  {date:'2025-09-30',season:'정규시즌',rows:[
    '1 LG 144 85 56 3 0.603 0','2 한화 144 83 57 4 0.593 1.5','3 SSG 144 75 65 4 0.536 9.5',
    '4 삼성 144 74 68 2 0.521 11.5','5 NC 144 71 67 6 0.514 12.5','6 KT 144 71 68 5 0.511 13',
    '7 롯데 144 66 72 6 0.478 17.5','8 KIA 144 65 75 4 0.464 19.5','9 두산 144 61 77 6 0.442 22.5','10 키움 144 47 93 4 0.336 37.5',
  ]},
  {date:'2026-03-24',season:'시범경기',rows:[
    '1 롯데 12 8 2 2 0.800 0','2 두산 12 7 4 1 0.636 1.5','3 한화 12 6 6 0 0.500 3',
    '3 삼성 12 6 6 0 0.500 3','3 KT 12 5 5 2 0.500 3','6 LG 12 5 6 1 0.455 3.5',
    '6 키움 12 5 6 1 0.455 3.5','8 SSG 12 5 7 0 0.417 4','9 KIA 12 4 6 2 0.400 4','10 NC 12 4 7 1 0.364 4.5',
  ]},
  {date:'2026-10-12',season:'정규시즌',rows:['1'+finalRows[1].slice(1),'2'+finalRows[0].slice(1),...finalRows.slice(2)]},
  {date:'2026-11-08',season:'정규시즌',rows:finalRows},
]
const latest = samples.at(-1)!
const byDate = (date: string|null) => samples.find(s=>s.date===date) ?? latest

// Upper triangle, in the source order. A reverse fixture swaps wins and losses only.
const series = [
  '9-7-0 7-9-0 8-8-0 7-8-1 9-7-0 8-8-0 12-4-0 12-3-1 11-4-1',
  '10-6-0 10-6-0 11-4-1 8-7-1 10-5-1 11-5-0 12-3-1 11-4-1',
  '9-7-0 7-9-0 11-4-1 10-5-1 5-11-0 10-6-0 12-4-0',
  '11-4-1 9-7-0 9-7-0 10-6-0 8-8-0 10-6-0',
  '8-8-0 10-6-0 12-4-0 7-8-1 11-4-1','8-7-1 10-4-2 6-10-0 8-8-0',
  '7-9-0 5-11-0 14-2-0','13-3-0 8-8-0','5-10-1',
].map(row=>row.split(' '))
function matchup(i:number,j:number) {
  if (i===j) return '−'
  if (i<j) return series[i][j-i-1]
  const [w,l,d]=series[j][i-j-1].split('-')
  return `${l}-${w}-${d}`
}
function standings({date,season,rows}:typeof latest) {
    const records=rows.map(row=>row.split(' '))
    const headings='순위 팀명 경기 승 패 무 승률 게임차 최근10경기 연속 홈 방문'.split(' ').slice(0,records[0].length)
    const summary=dataTable(`${date} ${season} 팀 순위`,headings,records,{rowHeader:1,emphasis:6})
    if (records[0].length!==12) return summary
    const order=rows.map((_,i)=>rows!==finalRows && i<2 ? 1-i : i)
    const matrix=records.map((r,i)=>[r[1],...order.map(j=>matchup(order[i],j)),r.slice(3,6).join('-')])
    return html`${summary}<h3>팀간 승패표 <span class="note">승-패-무</span></h3>
      ${dataTable(`${date} ${season} 팀간 승패표, 승-패-무`,['팀명',...records.map(r=>r[1]),'합계'],matrix,{emphasis:11})}`
}

class Baseball extends LitElement {
  static properties = {date:{type:String},mode:{type:String}}
  declare date:string
  declare mode:string
  constructor() {
    super()
    this.date=latest.date
    this.mode='day'
  }
  private modes=selection('순위 기준',['일자별','연도별'],index=>{this.mode=index?'year':'day'})
  private previous=button('‹',{variant:'outline'})
  private next=button('›',{variant:'outline'})
  static styles = [...kboStyles,css`
    .spread{justify-content:space-between;margin-bottom:var(--ds-space-4)}
    a{color:var(--ds-brand);font:var(--ds-label);text-underline-offset:4px}
    .controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
    .date{display:flex;align-items:center;gap:4px}
    .ds-input{width:auto}
    .ds-button{width:42px;padding:0;font-size:24px}
    h3{margin:22px 0 8px}
    output{display:block;text-align:center;padding:9px 0}
    @container(max-width:650px){.date{order:1;width:100%;justify-content:center}.ds-tab,.ds-input{padding-inline:8px}}
  `]
  render() {
    const yearly=this.mode==='year'
    const sample=byDate(this.date)
    const choices=samples.filter(s=>s.season===sample.season && !(yearly && s.date==='2026-10-12'))
    const current=choices.includes(sample)?sample:latest
    const index=choices.indexOf(current)
    const unit=yearly?'연도':'기준일'
    const switchSeason=(event:Event)=>{
      const season=(event.target as HTMLSelectElement).value
      this.date=samples.findLast(s=>s.season===season && s.date.slice(0,4)===current.date.slice(0,4))!.date
    }
    this.modes.querySelectorAll('button').forEach((el,i)=>el.ariaPressed=String(i===Number(yearly)))
    this.previous.disabled=index===0
    this.next.disabled=index===choices.length-1
    this.previous.ariaLabel=`이전 예시 ${unit}`
    this.next.ariaLabel=`다음 예시 ${unit}`
    this.previous.onclick=()=>{this.date=choices[index-1].date}
    this.next.onclick=()=>{this.date=choices[index+1].date}
    return html`<div class="ds-root" lang="ko">
      <div class="row spread"><h2>팀 순위</h2><a target="_blank" rel="noopener" href="https://www.koreabaseball.com/Record/TeamRank/GraphDaily.aspx">팀별 순위변동 그래프 ↗</a></div>
      <div class="controls">
        ${this.modes}
        <div class="date">
          ${this.previous}
          <select class="ds-input" aria-label="예시 ${unit}" @change=${(e:Event)=>this.date=(e.target as HTMLSelectElement).value}>
            ${choices.map(s=>html`<option .value=${s.date} .selected=${s===current}>${yearly?s.date.slice(0,4)+'년':s.date.replaceAll('-','.')}</option>`)}
          </select>
          ${this.next}
        </div>
        <select class="ds-input" aria-label="시즌" @change=${switchSeason}>
          ${['정규시즌','시범경기'].map(name=>html`<option .selected=${sample.season===name}>${name}</option>`)}
        </select>
      </div>
      <output class="note">${current.date.replaceAll('-','.')} 기준 · ${sample.season} · 예시 기록</output>
      ${standings(current)}
    </div>`
  }
}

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


const {base:gardenSite,branches,icons,schedules,date:scheduleDate}=garden
const scheduleFor=(branch:string)=>schedules.find(s=>s.branch===branch)??schedules[0]
const gardenTokens = css`
  :host{--accent:var(--gyol-accent,#3e603a);--soft:var(--gyol-soft,#e8ede7);--rose:#970f30;color:#27281f;font-family:"Malgun Gothic",sans-serif}
  a:hover{color:var(--accent)}
`

class GardenLogo extends LitElement {
  static styles=[shared,css`
    :host{display:inline-block;max-width:100%}
    a,img{display:block;max-width:100%;height:auto}
    a:hover{background:transparent}
  `]
  render() {
    return html`<a href="${gardenSite}index.html" target="_blank" rel="noopener">
      <img width="125" height="116" src=${icons.main_logo} alt="비밀의 화원 · SECRET GARDEN ESCAPE">
    </a>`
  }
}

const gardenMenu=[
  ['방탈출?','#div1'],['테마','#div2'],['오시는길','#div3'],['예약하기','reservation.html'],
  ['비밀의 화원','#div4'],['이벤트','event.html'],['질문과 답변','qa.html']
]
class GardenHeader extends LitElement {
  static styles=[shared,gardenTokens,css`
    :host{container-type:inline-size;background:#e8dcc5}
    header{display:flex;align-items:center;gap:clamp(12px,3cqi,36px);padding:18px}
    gyol-garden-logo{width:clamp(74px,11cqi,125px);flex:none}
    nav{display:flex;align-items:center;justify-content:center;flex:1;flex-wrap:wrap;column-gap:1em}
    a{display:grid;place-items:center;min-height:42px;color:#333;text-decoration:none;font-size:clamp(14px,1.8cqi,22px)}
    a:hover{background:none;text-decoration:underline;text-underline-offset:4px}
    img{display:block;width:100%;height:auto}
    .social{width:clamp(90px,12cqi,124px)}
    @container(max-width:680px){
      header{padding:12px;display:grid;grid-template-columns:auto 1fr;gap:8px 12px}
      nav{grid-area:1/2/3/3;column-gap:12px}
      a{min-height:36px}
      .social{width:78px;min-height:30px}
    }
    @container(max-width:300px){
      header{display:flex;flex-direction:column;padding:clamp(20px,18cqi,50px) 8px;gap:clamp(30px,22cqi,65px)}
      gyol-garden-logo,.social{width:min(100%,125px)}
      nav{display:grid}
      nav a{font-size:clamp(18px,10cqi,27px);line-height:2.4}
    }
  `]
  render(){
    return html`<header lang="ko">
      <gyol-garden-logo></gyol-garden-logo>
      <nav aria-label="비밀의 화원">${gardenMenu.map(([label,path])=>html`
        <a href=${gardenSite+path} target="_blank" rel="noopener">${label}</a>`)}</nav>
      <a class="social" href="https://www.instagram.com/sgdowntown.official/" target="_blank" rel="noopener">
        <img src=${icons.btn_sns} width="124" height="45" alt="비밀의 화원 인스타그램">
      </a>
    </header>`
  }
}

class GardenBranches extends LitElement {
  static properties={branch:{type:String},original:{type:Boolean,reflect:true},links:{type:Boolean}}
  declare branch:string
  declare original:boolean
  declare links:boolean
  constructor(){
    super()
    this.branch=schedules[0].branch
  }
  static styles=[shared,gardenTokens,css`
    :host{container-type:inline-size}
    nav{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-bottom:1px solid #c9c9bf}
    nav>*{display:flex;align-items:center;justify-content:center;gap:5px;color:#494942;text-decoration:none;
      padding:4px 2px;min-height:56px;border:0;border-bottom:3px solid transparent;border-radius:0;
      font-size:clamp(14px,1.5cqi,17px);font-weight:600;text-align:center;line-height:1.4}
    [aria-pressed=true]{color:var(--rose);border-color:var(--rose);font-weight:700}
    nav img{width:clamp(17px,2.3cqi,25px);height:auto}
    @container(max-width:820px){nav{grid-template-columns:repeat(4,minmax(0,1fr))}nav>*{min-height:46px}}
    @container(max-width:420px){nav{grid-template-columns:repeat(3,minmax(0,1fr))}nav>*{font-size:13px}}
    :host([original]) nav{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 9px;padding:3px 0;border:0}
    :host([original]) nav>*{position:relative;width:min(180px,100%);min-height:52px;padding:4px 0 4px 7px;
      color:#ccc;font-weight:400;border:1px solid #ccc;font-size:19px}
    :host([original]) nav img{position:absolute;left:14px;width:25px}
    :host([original]) nav>[aria-pressed=true]{border-color:#ed1a4d;background:#ed1a4d;color:white}
    :host([original]) nav>:is(:hover,:focus-visible):not([aria-pressed=true]){color:#494942}
    @container(max-width:570px){
      :host([original]) nav>*{width:calc(50% - 5px);padding:4px;font-size:14px}
      :host([original]) nav img{position:static;width:20px}
    }
  `]
  private choose(branch:string){
    this.branch=branch
    this.dispatchEvent(new CustomEvent('gyol-branch',{detail:{branch},bubbles:true,composed:true}))
  }
  render(){
    return html`<nav lang="ko" aria-label="지점 선택">${branches.map(({name,path})=>{
      const selected=this.branch===name
      const mark=this.original?(selected?icons.tab_on:icons.tab_off):selected?icons.ico_option_on01:null
      const content=html`${mark?html`<img src=${mark} alt="" width="25" height="25">`:nothing}${name}`
      return !this.links&&schedules.some(s=>s.branch===name)?
        html`<button aria-pressed=${selected} @click=${()=>this.choose(name)}>${content}</button>`:
        html`<a href=${gardenSite+path} target="_blank" rel="noopener">${content}</a>`
    })}</nav>`
  }
}

const gardenLayout=css`
  :host{container-type:inline-size}
  .page{display:grid;grid-template-columns:min(17.5%,270px) minmax(0,1fr);background:white}
  .contents{width:90%;max-width:1140px;justify-self:center;padding:clamp(32px,5cqi,80px) 0}
  @container(max-width:920px){
    .page{display:block}
    .contents{width:100%;padding:18px 0}
  }
`
class BranchSelection extends LitElement {
  static styles=[shared,gardenTokens,gardenLayout,css`
    .intro{position:relative;display:grid;place-items:center;min-height:clamp(270px,33cqi,450px);
      background:#eff1f1;margin:clamp(24px,4cqi,50px) 0;isolation:isolate}
    .intro>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1}
    h2{padding:12px;text-align:center;color:black;font-size:clamp(20px,2.3cqi,34px);text-shadow:0 0 5px #fff}
    h2 img{display:block;margin:0 auto 25px}
    footer{color:#666;font-size:15px;text-align:center;border-top:1px solid #ddd;padding-top:20px;margin-top:clamp(40px,8cqi,130px)}
    footer a{display:inline-block;background:#eee;padding:3px 9px;font-size:12px;border-radius:20px;text-decoration:none}
  `]
  render(){
    return html`<div class="page" lang="ko">
      <gyol-garden-header></gyol-garden-header>
      <div class="contents">
        <gyol-garden-branches original links branch=""></gyol-garden-branches>
        <section class="intro">
          <img src=${icons.main_bottom_bg} alt="">
          <h2><img src=${icons.reservation} width="100" height="100" alt="">테마 예약을 위해선 위의 지점을 선택해 주세요</h2>
        </section>
        <footer>E-Mail: secretgardenesc@naver.com
          <a href="${gardenSite}privacy.html" target="_blank" rel="noopener">개인정보처리방침</a>
          <p>COPYRIGHT © SECRET GARDEN. ALL RIGHTS RESERVED.</p>
        </footer>
      </div>
    </div>`
  }
}

class ReservationSteps extends LitElement {
  static properties={step:{type:Number},original:{type:Boolean,reflect:true}}
  declare step:number
  declare original:boolean
  constructor() {
    super()
    this.step=1
  }
  static styles=[shared,gardenTokens,css`
    :host{container-type:inline-size}
    ol{padding:0;margin:0;display:flex;align-items:center;gap:clamp(5px,2cqi,22px);list-style:none;color:#636458;font-size:clamp(12px,2.5cqi,16px);font-weight:600}
    li{display:flex;align-items:center;gap:clamp(4px,1cqi,10px)}
    li+li::before{content:'';width:clamp(6px,4cqi,44px);height:1px;background:#a3aa9e;margin-right:1cqi}
    span{display:grid;place-content:center;text-align:center;border-radius:50%;background:#f1eee6;width:clamp(24px,5cqi,34px);aspect-ratio:1;flex:none;font:700 15px/1 Arial,sans-serif}
    [aria-current]{color:var(--accent);font-weight:700}
    [aria-current] span{color:white;background:var(--accent)}
    [data-completed] span{color:var(--accent);border:1px solid;background:white}
    :host([original]) ol{justify-content:center;gap:5cqi;color:#dbcdb4;font-size:clamp(13px,2.2cqi,25px);font-weight:400}
    :host([original]) span{width:clamp(36px,8cqi,90px);background:#e8dcc5;color:white;border:0;font-size:clamp(17px,3cqi,34px)}
    :host([original]) span::before{content:'STEP';font-size:.45em;line-height:1.2}
    :host([original]) [aria-current]{color:#7b9f6c;font-weight:400}
    :host([original]) [aria-current] span{background:#7b9f6c}
    :host([original]) li+li::before{width:.7em;height:.7em;margin-right:4cqi;border:solid #dbcdb4;border-width:.18em .18em 0 0;transform:rotate(45deg);background:none}
    img{display:none}
    @container(min-width:700px){
      img{display:block;width:100%;height:auto}
      img+ol{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    }
    @container(max-width:480px){
      ol,:host([original]) ol{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;text-align:center}
      li{flex-direction:column}
      li+li::before{display:none}
    }
  `]
  render() {
    const steps=stepIndicator(['날짜/테마 선택','정보입력','예약완료'],this.step-1)
    steps.lang='ko'
    steps.ariaLabel='예약 단계'
    return html`${this.original&&this.step===1?html`<img src=${icons.process} alt="">`:nothing}${steps}`
  }
}

class GardenDate extends LitElement {
  static properties={date:{type:String},original:{type:Boolean,reflect:true}}
  declare date:string
  declare original:boolean
  constructor(){
    super()
    this.date=scheduleDate
  }
  static styles=[shared,gardenTokens,css`
    :host{container-type:inline-size}
    .tools{display:flex;align-items:center;flex-wrap:wrap;gap:12px 20px;padding:18px 0;border-block:1px solid #d8dbd3}
    a,label{display:flex;align-items:center;justify-content:center;height:48px;text-decoration:none;
      border:1px solid #73786c;border-radius:var(--gyol-radius,6px);font-size:15px;font-weight:700}
    a{width:min(100%,170px);color:var(--accent);border-color:var(--accent)}
    p{margin-left:auto;color:#575952;font-size:14px;line-height:1.5}
    label{width:min(100%,350px);position:relative;cursor:pointer;overflow:hidden}
    label:focus-within{outline:3px solid var(--gyol-focus,#1055bf);outline-offset:2px}
    span{width:37%;flex:none;text-align:center;border-right:1px solid #ccc;line-height:24px}
    input{width:63%;margin:0;border:0;outline:none!important;cursor:pointer;height:100%;padding:0;
      text-align:center;font:700 16px Arial,sans-serif;letter-spacing:0;background:transparent}
    input::-webkit-calendar-picker-indicator{width:46px;height:100%;margin:0;padding:0;cursor:pointer;opacity:0}
    input:not(:focus){color:transparent}
    input:focus+time{display:none}
    time{position:absolute;left:37%;right:46px;text-align:center;pointer-events:none;font:700 18px Arial,sans-serif;letter-spacing:0}
    img{position:absolute;right:0;width:46px;height:46px;pointer-events:none}
    :host([original]) .tools{padding:30px 0;border-block:1px dashed #c1beb3}
    :host([original]) label{border-color:#ccc;border-radius:0;font-weight:400}
    :host([original]) time{color:#666;font-weight:400}
    :host([original]) a{height:45px;background:#5d8f57;color:white;border:none;border-radius:40px;font-size:16px}
    :host([original]) p{color:#888}
    @container(max-width:970px){
      a{margin-left:auto}
      p{order:1;width:100%;margin:0}
    }
    @container(max-width:550px){
      .tools{gap:10px}
      label{width:100%}
      a{margin-left:0}
    }
    @container(max-width:325px){span{font-size:12px}input,time{font-size:14px}}
  `]
  private change(e:Event){
    this.date=(e.target as HTMLInputElement).value
    this.dispatchEvent(new CustomEvent('gyol-date',{detail:{date:this.date},bubbles:true,composed:true}))
  }
  render(){
    return html`<div lang="ko" class="tools">
      <label><span>예약날짜선택</span>
        <input type="date" title="예약날짜를 선택하세요" aria-label="예약날짜선택" .value=${this.date} @change=${this.change}>
        <time aria-hidden="true">${this.date}</time><img src=${icons.bg_date_box} alt="">
      </label>
      <p>※ 예약을 원하시는 날짜와 아래 테마에 시간대를 선택해주세요.</p>
      <a href="${gardenSite}reservation_search.html" target="_blank" rel="noopener">예약내역확인/취소</a>
    </div>`
  }
}

class GardenRating extends LitElement {
  static properties={value:{type:Number},original:{type:Boolean,reflect:true}}
  declare value:number
  declare original:boolean
  constructor(){
    super()
    this.value=schedules[0].level
  }
  static styles=[shared,gardenTokens,css`
    :host{display:inline-grid;justify-items:end;gap:3px;max-width:100%}
    .ds-rating{display:flex;gap:2px}
    img{display:block;width:28px;height:28px}
    em{color:#5d5f56;font-size:14px;line-height:1.5;font-style:normal}
    :host([original]) img{width:34px;height:34px}
    :host([original]) em{font-size:11px;color:#a4a4a4}
  `]
  render(){
    return html`${rating('난이도',this.value,{count:5,max:5,unit:'단계',showValue:false,icon:filled=>{
      const icon=new Image()
      icon.alt=''
      icon.src=filled?icons.ico_option_on01:icons.ico_option_off
      return icon
    }})}<em lang="ko">빨간장미는 난이도를 나타냅니다</em>`
  }
}

class GardenPoster extends LitElement {
  static properties={branch:{type:String},original:{type:Boolean,reflect:true}}
  declare branch:string
  declare original:boolean
  constructor(){
    super()
    this.branch=schedules[0].branch
  }
  static styles=[shared,css`
    :host{display:block;position:relative;max-width:300px}
    img{display:block;width:100%;height:auto}
    .poster{border-radius:var(--gyol-radius,6px)}
    :host([original]) .poster{border-radius:0}
    .marks{position:absolute;left:-5%;top:-4%;width:27%}
  `]
  render(){
    const {poster,name,signature,adult}=scheduleFor(this.branch)
    return html`<img class="poster" width="300" height="400" alt="${name} 포스터" src=${poster}>
      <div class="marks">
        ${signature?html`<img src=${icons.event02} alt="시그니처 테마">`:nothing}
        ${adult?html`<img src=${icons.age19} alt="19세 미만 이용 불가">`:nothing}
      </div>`
  }
}

class GardenTheme extends LitElement {
  static properties={branch:{type:String},original:{type:Boolean,reflect:true}}
  declare branch:string
  declare original:boolean
  constructor(){
    super()
    this.branch=schedules[0].branch
  }
  static styles=[shared,gardenTokens,css`
    :host{container-type:inline-size}
    article{display:grid;grid-template-columns:min(26.32%,300px) minmax(0,1fr);grid-template-rows:auto auto 1fr;column-gap:clamp(16px,3.5cqi,40px);align-items:start}
    gyol-garden-poster{grid-row:span 3}
    slot{display:block;min-width:0}
    header{display:flex;justify-content:space-between;gap:12px;align-items:start}
    h3{font-size:clamp(22px,3cqi,30px);line-height:1.4;letter-spacing:-1px;color:#24261e}
    .tags{font-weight:600;color:var(--accent);font-size:16px;line-height:1.6;margin:6px 0 14px}
    .story{font-size:16px;line-height:1.75;color:#42443e;margin-bottom:22px}
    gyol-garden-rating{margin-top:-8px;flex:none}
    :host([original]) h3{font-size:clamp(22px,3.2cqi,36px);line-height:1.6;color:black}
    :host([original]) .tags{font-size:20px;font-weight:400;line-height:1.2;color:#555;margin:5px 0 10px}
    :host([original]) .story{font-size:15px;line-height:1.35;color:#555;margin-bottom:20px}
    @container(max-width:750px){
      article{grid-template-columns:30% minmax(0,1fr)}
      gyol-garden-poster{grid-row:auto}
      header{flex-direction:column;gap:6px}
      .story,slot{grid-column:1/-1}
      .story{margin-top:12px}
      gyol-garden-rating{margin:0}
    }
    @container(max-width:450px){
      article{column-gap:12px}
      .story,:host([original]) .story{font-size:14px;line-height:1.65;margin-bottom:16px}
      .tags,:host([original]) .tags{font-size:14px;margin-bottom:2px;overflow-wrap:anywhere}
    }
  `]
  render(){
    const {branch,name,level,tags,description}=scheduleFor(this.branch)
    return html`<article lang="ko" aria-label="${branch} ${name}">
      <gyol-garden-poster .branch=${branch} ?original=${this.original}></gyol-garden-poster>
      <header>
        <div><h3>${name}</h3><p class="tags">${tags}</p></div>
        <gyol-garden-rating .value=${level} ?original=${this.original}></gyol-garden-rating>
      </header>
      <p class="story">${description}</p>
      <slot></slot>
    </article>`
  }
}

class Sessions extends LitElement {
  static properties={branch:{type:String},time:{type:String},original:{type:Boolean,reflect:true}}
  declare branch:string
  declare time:string
  declare original:boolean
  constructor(){
    super()
    this.branch=schedules[0].branch
    this.time=''
  }
  static styles=[shared,gardenTokens,css`
    :host{container-type:inline-size}
    section{display:grid;gap:clamp(6px,1.25cqi,10px);grid-template-columns:repeat(6,minmax(0,1fr))}
    button{display:grid;align-content:center;justify-items:center;gap:4px;padding:0;height:78px;font-size:14px}
    strong{font:700 clamp(17px,3cqi,22px)/1.2 Arial,sans-serif;letter-spacing:.25px}
    button:disabled{background:#f2f3f0;color:#565c54;border-color:#d9ded6}
    button:disabled strong{font-weight:400}
    button.primary[aria-pressed=true]{background:var(--soft);color:var(--accent);box-shadow:inset 0 0 0 2px var(--accent)}
    :host([original]) section{gap:20px 2.5%}
    :host([original]) button{border-radius:0;height:113px;background:#5c8f57;border:0;font-size:12px}
    :host([original]) strong{font-size:20px}
    :host([original]) button:disabled{background:#3e603a;color:#72916f;border:1px solid #444;font-weight:400}
    :host([original]) button[aria-pressed=true]{background:var(--soft)}
    @container(max-width:500px){section{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @container(max-width:225px){section{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `]
  render(){
    const schedule=scheduleFor(this.branch)
    return html`<section lang="ko" role="group" aria-label="${schedule.branch} ${schedule.name} ${scheduleDate} 시간 선택">
      ${schedule.slots.map(({time,closed})=>{
        const selected=!closed&&this.time===time
        const select=()=>{
          this.time=time
          const detail={branch:schedule.branch,theme:schedule.id,name:schedule.name,date:scheduleDate,time}
          this.dispatchEvent(new CustomEvent('gyol-select',{detail,bubbles:true,composed:true}))
        }
        return html`<button class=${closed?'':'primary'} ?disabled=${closed} aria-pressed=${closed?nothing:selected} @click=${select}>
          <strong>${time}</strong><span>${closed?'예약마감':selected?'선택됨':'예약가능'}</span>
        </button>`
      })}
    </section>`
  }
}

class Garden extends LitElement {
  static properties={branch:{type:String},date:{type:String},time:{state:true},original:{type:Boolean,reflect:true}}
  declare branch:string
  declare date:string
  declare time:string
  declare original:boolean
  constructor(){
    super()
    this.branch=schedules[0].branch
    this.date=scheduleDate
    this.time=''
  }
  protected willUpdate(changed:Map<PropertyKey,unknown>){
    if(changed.has('branch')||changed.has('date'))this.time=''
  }
  static styles=[shared,gardenTokens,gardenLayout,css`
    .heading{margin:clamp(18px,3cqi,42px) 0 24px}
    h2{font-size:clamp(23px,2.5cqi,32px);letter-spacing:-1.2px}
    gyol-steps{margin-bottom:24px}
    gyol-garden-theme{margin:34px 0;padding-bottom:34px;border-bottom:1px solid #dadcd4}
    .summary{padding:16px;color:var(--accent);background:var(--soft);border-radius:var(--gyol-radius,6px)}
    .summary a{font-weight:700}
    :host([original]) gyol-steps{margin-bottom:40px}
    :host([original]) gyol-garden-theme{margin-top:60px}
    @container(max-width:700px){
      .heading{margin:18px 0}
      gyol-steps{margin-bottom:16px}
      gyol-garden-theme{margin:24px 0;padding-bottom:20px}
    }
  `]
  render(){
    const {branch,name}=scheduleFor(this.branch)
    const reservationUrl=gardenSite+branches.find(b=>b.name===branch)!.path
    return html`<div class="page" lang="ko">
      <gyol-garden-header></gyol-garden-header>
      <div class="contents">
        <gyol-garden-branches .branch=${branch} ?original=${this.original}
          @gyol-branch=${(e:CustomEvent<{branch:string}>)=>this.branch=e.detail.branch}></gyol-garden-branches>
        <div class="row spread heading"><h2>테마 예약하기</h2><span class="note">예시 시간표 · 실제 예약은 진행되지 않습니다.</span></div>
        <gyol-steps step=${this.time?2:1} ?original=${this.original}></gyol-steps>
        <gyol-garden-date .date=${this.date} ?original=${this.original}
          @gyol-date=${(e:CustomEvent<{date:string}>)=>this.date=e.detail.date}></gyol-garden-date>
        ${this.date===scheduleDate?html`
          <gyol-garden-theme .branch=${branch} ?original=${this.original}>
            <gyol-sessions .branch=${branch} .time=${this.time} ?original=${this.original}
              @gyol-select=${(e:CustomEvent<{time:string}>)=>this.time=e.detail.time}></gyol-sessions>
          </gyol-garden-theme>
          <div role="status">${this.time?html`<div class="row spread summary">
            <strong>${branch} · ${name} · ${this.date} ${this.time} 선택</strong>
            <button @click=${()=>this.time=''}>선택 취소</button>
            <span>정보 입력은 실제 예약 사이트에서 회차를 확인한 후 진행하세요.</span>
            <a href=${reservationUrl} target="_blank" rel="noopener">${branch} 시간표 ↗</a>
          </div>`:nothing}</div>`:html`
          <p role="status" class="summary row spread">이 날짜에는 저장된 예시가 없습니다.
            <button @click=${()=>this.date=scheduleDate}>${scheduleDate} 예시 보기</button>
            <a href=${reservationUrl} target="_blank" rel="noopener">${branch} 시간표 ↗</a>
          </p>`}
      </div>
    </div>`
  }
}

class GardenSlide extends LitElement {
  static properties={index:{type:Number}}
  declare index:number
  constructor(){
    super()
    this.index=0
  }
  static styles=css`
    :host{display:grid;justify-items:center;gap:4px;background:white;color:#274725;padding:12px;text-align:center;border:1px solid #d7e3d9;border-radius:8px}
    gyol-garden-poster{width:82px;max-width:100%}
  `
  render(){
    const item=schedules[this.index]
    return html`<gyol-garden-poster .branch=${item.branch}></gyol-garden-poster><strong>${item.name}</strong><small>${item.branch}</small>`
  }
}

customElements.define('gyol-baseball',Baseball)
customElements.define('gyol-choice-group',ChoiceGroup)
customElements.define('gyol-filter',BoardFilter)
customElements.define('gyol-garden-logo',GardenLogo)
customElements.define('gyol-garden-header',GardenHeader)
customElements.define('gyol-garden-branches',GardenBranches)
customElements.define('gyol-branches',BranchSelection)
customElements.define('gyol-steps',ReservationSteps)
customElements.define('gyol-garden-date',GardenDate)
customElements.define('gyol-garden-rating',GardenRating)
customElements.define('gyol-garden-poster',GardenPoster)
customElements.define('gyol-garden-theme',GardenTheme)
customElements.define('gyol-sessions',Sessions)
customElements.define('gyol-garden',Garden)
customElements.define('gyol-garden-slide',GardenSlide)
