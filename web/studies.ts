import { LitElement, css, html, nothing } from 'lit'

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
const kbo = css`:host{--accent:var(--gyol-accent,#002063);--soft:var(--gyol-soft,#eceff3)}`
class Standings extends LitElement {
  static properties = {date:{type:String}}
  declare date: string
  static styles = [shared,kbo,css`
      .scroll{overflow:auto;scrollbar-width:thin}
      table{width:100%;text-align:center;border-collapse:separate;border-spacing:0;white-space:nowrap;font-size:14px;color:#303a44}
      th,td{padding:0 9px;height:40px;border-bottom:1px solid #e6e9ee}
      thead th{height:42px;background:var(--accent);color:#fff;border-right:1px solid #ffffff30}
      tr{background:white}tr:nth-child(even){background:#f6f7f9}
      tbody th,tbody td:first-child,.mark{color:var(--accent);font-weight:750;font-size:16px}
      tbody th{background:inherit;border-right:1px solid #e6e9ee}
      .mark{background:var(--soft)}.same{background:#e0e5ec}
      h3{margin:22px 0 8px}h3+div :is(th,td){height:35px;font-size:13px}
      tbody tr:hover{background:#edf4fc}
      tbody th,thead th:nth-child(2){position:sticky;left:0}
      h3+div thead th:nth-child(2){position:static}h3+div thead th:first-child{position:sticky;left:0}
      `]

  render() {
    const {date,season,rows}=byDate(this.date)
    const records=rows.map(row=>row.split(' '))
    function table(title:string, headings:string[], data:string[][], team:number, highlight:number) {
      return html`<div class="scroll" lang="ko" tabindex="0" role="region" aria-label="${title} 가로 스크롤">
        <table aria-label="${date} ${season} ${title}">
          <thead><tr>${headings.map(h=>html`<th scope="col">${h}</th>`)}</tr></thead>
          <tbody>${data.map(row=>html`<tr>${row.map((v,i)=>i===team ? html`<th scope="row">${v}</th>` : html`<td class=${i===highlight?'mark':v==='−'?'same':''}>${v}</td>`)}</tr>`)}</tbody>
        </table></div>`
    }
    const headings='순위 팀명 경기 승 패 무 승률 게임차 최근10경기 연속 홈 방문'.split(' ').slice(0,records[0].length)
    const summary=table('팀 순위',headings,records,1,6)
    if (records[0].length!==12) return summary
    const order=rows.map((_,i)=>rows!==finalRows && i<2 ? 1-i : i)
    const matrix=records.map((r,i)=>[r[1],...order.map(j=>matchup(order[i],j)),r.slice(3,6).join('-')])
    return html`${summary}<h3>팀간 승패표 <span class="note">승-패-무</span></h3>
      ${table('팀간 승패표, 승-패-무',['팀명',...records.map(r=>r[1]),'합계'],matrix,0,11)}`
  }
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
  static styles = [shared,kbo,css`
      :host{container-type:inline-size}
      .views{display:flex;margin:16px 0 18px}
      .views>*{width:50%;padding:11px 0;text-align:center;border-bottom:2px solid #e1e4ea;color:#34415a;font-weight:650;border-radius:0;text-decoration:none;font-size:14px}
      .views strong{color:var(--accent);border-color:var(--accent);border-width:4px}
      .controls{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center}
      .modes{display:flex}.modes button{border-radius:0;border-color:#aeb5c1}
      [aria-pressed=true],[aria-pressed=true]:hover{color:white;background:var(--accent);border-color:var(--accent)}
      .date{display:flex;align-items:center;justify-content:center;gap:5px}
      .date button{width:42px;padding:0;font:26px/1 system-ui}
      select{height:42px;padding:0 9px;font-weight:700}
      .date select{border-color:transparent;color:#16243e;font-size:19px}
      #season{justify-self:end;min-width:118px}
      output{display:block;text-align:center;padding:9px 0}
      @container(max-width:650px){.controls{grid-template-columns:auto 1fr}.date{grid-row:2;grid-column:1/-1}.modes button{padding:0 9px}#season{min-width:0}.views>*{font-size:13px}}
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
    return html`<div lang="ko">
      <div class="row spread"><h2>팀 순위</h2><span class="note">KBO · 예시 기록</span></div>
      <div class="views"><strong>팀 순위</strong><a target="_blank" rel="noopener" href="https://www.koreabaseball.com/Record/TeamRank/GraphDaily.aspx">팀별 순위변동 그래프 ↗</a></div>
      <div class="controls">
        <div class="modes">
          <button aria-pressed=${!yearly} @click=${()=>this.mode='day'}>일자별</button>
          <button aria-pressed=${yearly} @click=${()=>this.mode='year'}>연도별</button>
        </div>
        <div class="date">
          <button aria-label="이전 예시 ${unit}" ?disabled=${index===0} @click=${()=>this.date=choices[index-1].date}>‹</button>
          <select aria-label="예시 ${unit}" @change=${(e:Event)=>this.date=(e.target as HTMLSelectElement).value}>
            ${choices.map(s=>html`<option .value=${s.date} .selected=${s===current}>${yearly?s.date.slice(0,4)+'년':s.date.replaceAll('-','.')}</option>`)}
          </select>
          <button aria-label="다음 예시 ${unit}" ?disabled=${index===choices.length-1} @click=${()=>this.date=choices[index+1].date}>›</button>
        </div>
        <select id="season" aria-label="시즌" @change=${switchSeason}>
          ${['정규시즌','시범경기'].map(name=>html`<option .selected=${sample.season===name}>${name}</option>`)}
        </select>
      </div>
      <output class="note">${current.date.replaceAll('-','.')} 기준 · ${sample.season}</output>
      <gyol-standings date=${current.date}></gyol-standings>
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

const gardenTokens = css`
  :host{--accent:var(--gyol-accent,#3e603a);--soft:var(--gyol-soft,#e8ede7);--rose:#970f30}
`
const gardenSite='https://www.secretgardenescape.com/'
const branches:Record<string,number>={'서면점':3,'대학로점':4,'건대점':5,'동성로점':6,'광주점':10,'시네마틱 혜화':11,'전주점':12}
const scheduleDate='2026-12-15'
// A leading minus marks a closed session in the captured timetable.
const schedules=[
  {
    branch: "서면점",
    name: "아뜰리에",
    id: "20",
    slots: ["-10:30", "-11:45", "-13:00", "-14:15", "15:30", "16:45", "18:00", "19:15", "20:30", "21:45", "-23:00"],
    tags: "#인형공방 #작업실 #공포테마",
    description: "젊은 인형작가의 공방을 방문한 당신. 기묘한 인형들 사이로 의문의 목소리가 들려옵니다.",
  },
  {
    branch: "건대점",
    name: "안녕",
    id: "96",
    slots: ["-12:30", "-13:45", "15:00", "16:15", "17:30", "18:45", "20:00", "21:15", "-22:30"],
    tags: "#안녕 #포기하면 #편해 #혼방불가",
    description: "과로로 쓰러진 당신. 병원에서 정신을 잃은 뒤 낯선 곳에서 눈을 뜹니다.",
  },
  {
    branch: "시네마틱 혜화",
    name: "H.E.L.L.P",
    id: "66",
    slots: ["-10:15", "-12:30", "14:45", "17:00", "19:15", "21:30"],
    tags: "#방대한세계관 #잔인한거아님 #섹시한거아님#초보자는 비추천",
    description: "애달픈 장미 향기가 당신에게 닿기를 빕니다.",
  },
]
const scheduleFor=(branch:string)=>schedules.find(s=>s.branch===branch)??schedules[0]
const reservationUrl=(branch:string)=>`${gardenSite}reservation.html?k_shopno=${branches[branch]}`

class ReservationSteps extends LitElement {
  static properties={step:{type:Number}}
  declare step:number
  constructor() {
    super()
    this.step=1
  }
  static styles=[shared,gardenTokens,css`
    ol{padding:0;margin:0;display:flex;align-items:center;gap:clamp(4px,1cqi,18px);list-style:none;color:#575d55;font-size:clamp(12px,2.5cqi,15px)}
    li{display:flex;align-items:center;gap:5px}
    li+li::before{content:'';width:clamp(6px,4cqi,44px);height:1px;background:#acb7ab;margin-right:1cqi}
    span{display:grid;place-items:center;border-radius:50%;background:#f2f3f0;width:clamp(24px,5cqi,34px);aspect-ratio:1;flex:none;font-weight:700;font-size:13px}
    [aria-current]{color:var(--accent);font-weight:700}
    [aria-current] span{color:white;background:var(--accent)}
    .past{color:var(--accent);border:1px solid;background:white}
  `]
  render() {
    return html`<ol lang="ko" aria-label="예약 단계">${['날짜/테마 선택','정보입력','예약완료'].map((label,i)=>html`
      <li aria-current=${this.step===i+1?'step':nothing}><span class=${i+1<this.step?'past':''}>0${i+1}</span>${label}</li>`)}</ol>`
  }
}
class Sessions extends LitElement {
  static properties={branch:{type:String},time:{type:String}}
  declare branch:string
  declare time:string
  constructor() {
    super()
    this.branch=schedules[0].branch
    this.time=''
  }
  static styles=[shared,gardenTokens,css`
    section{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(100%,86px),1fr))}
    button{padding:8px 2px;min-height:68px;font-size:18px}
    button:disabled{background:#f2f3f0;color:#565c54;font-weight:400;border-color:#e4e7e1}
    button span{display:block;font-size:13px}
    button.primary[aria-pressed=true]{background:var(--soft);color:var(--accent);box-shadow:inset 0 0 0 2px var(--accent)}
  `]
  render() {
    const schedule=scheduleFor(this.branch)
    return html`<section lang="ko" role="group" aria-label="${schedule.branch} ${schedule.name} ${scheduleDate} 시간 선택">
      ${schedule.slots.map(slot=>{
        const closed=slot.startsWith('-')
        const time=closed?slot.slice(1):slot
        const selected=!closed&&this.time===time
        const select=()=>{
          this.time=time
          const detail={branch:schedule.branch,theme:schedule.id,name:schedule.name,date:scheduleDate,time}
          this.dispatchEvent(new CustomEvent('gyol-select',{detail,bubbles:true,composed:true}))
        }
        return html`<button class=${closed?'':'primary'} ?disabled=${closed} aria-pressed=${closed?nothing:selected} @click=${select}>
          ${time}<span>${closed?'예약마감':selected?'선택됨':'예약가능'}</span>
        </button>`
      })}
    </section>`
  }
}
class Garden extends LitElement {
  static properties={branch:{type:String},date:{type:String},time:{state:true}}
  declare branch:string
  declare date:string
  declare time:string
  constructor() {
    super()
    this.branch=schedules[0].branch
    this.date=scheduleDate
    this.time=''
  }
  protected willUpdate(changed:Map<PropertyKey,unknown>) {
    if(changed.has('branch')||changed.has('date'))this.time=''
  }
  static styles=[shared,gardenTokens,css`
    :host{container-type:inline-size}
    nav{display:flex;flex-wrap:wrap;border-bottom:1px solid #dadeda;margin-bottom:24px}
    nav>*{flex:1 0 auto;padding:12px 9px;font-weight:500;font-size:14px;text-decoration:none;text-align:center;border:0;border-radius:0}
    nav button[aria-pressed=true]{border-bottom:3px solid var(--rose);color:var(--rose);font-weight:750}
    nav button[aria-pressed=true]::before{content:'❖';margin-right:6px}
    gyol-steps{margin:22px 0}
    .tools{padding:14px 0;border-block:1px solid #ddd}
    .tools a,label{display:flex;align-items:center;justify-content:center;min-height:48px;gap:10px;padding:0 14px;text-decoration:none;border:1px solid #80897e;border-radius:var(--gyol-radius,6px);font-size:14px}
    input{border:none;border-radius:0;border-left:1px solid #c7cec5;padding-left:10px;font:700 16px system-ui;color:var(--accent);height:32px}
    article{margin:24px 0;display:grid;grid-template-columns:25% minmax(0,1fr);column-gap:clamp(12px,3cqi,36px);row-gap:16px;align-items:start}
    img{display:block;width:100%;height:auto;border-radius:var(--gyol-radius,6px);grid-row:span 2}
    h3{font-size:clamp(21px,4cqi,28px);margin-bottom:4px}
    b{color:var(--accent);font-size:14px}
    p{color:#535b52;line-height:1.75;margin-top:10px}
    .summary{padding:16px;color:var(--accent);background:var(--soft);border-radius:var(--gyol-radius,6px)}
    .summary a{font-weight:700}
    @container(max-width:680px){
      article{grid-template-columns:26% minmax(0,1fr);margin:16px 0}img{grid-row:auto}
      gyol-sessions{grid-column:1/-1}nav>*{padding:8px;font-size:13px}
      .tools a,label{padding:0 8px}p{font-size:14px;line-height:1.55}
    }
  `]
  render() {
    const schedule=scheduleFor(this.branch)
    const {branch,name,description,tags}=schedule
    const picked=(event:CustomEvent<{time:string}>)=>this.time=event.detail.time
    return html`<div lang="ko">
      <nav aria-label="지점 선택">${Object.keys(branches).map(place=>schedules.some(s=>s.branch===place)?
        html`<button aria-pressed=${branch===place} @click=${()=>this.branch=place}>${place}</button>`:
        html`<a href=${reservationUrl(place)} target="_blank" rel="noopener">${place} ↗</a>`)}</nav>
      <div class="row spread"><h2>테마 예약하기</h2><span class="note">예시 시간표 · 실제 예약은 진행되지 않습니다.</span></div>
      <gyol-steps step=${this.time?2:1}></gyol-steps>
      <div class="row spread tools">
        <label>예약날짜선택<input type="date" .value=${this.date} @change=${(event:Event)=>this.date=(event.target as HTMLInputElement).value}></label>
        <a href="${gardenSite}reservation_search.html" target="_blank" rel="noopener">예약내역 확인/취소 ↗</a>
      </div>
      ${this.date===scheduleDate?html`
        <article>
          <img width="216" height="288" alt="${name} 포스터" src=${covers[schedules.indexOf(schedule)]}>
          <div><h3>${name}</h3><b>${tags}</b><p>${description}</p></div>
          <gyol-sessions .branch=${branch} .time=${this.time} @gyol-select=${picked}></gyol-sessions>
        </article>
        <div role="status">${this.time?html`<div class="row spread summary">
          <strong>${branch} · ${name} · ${this.date} ${this.time} 선택</strong>
          <button @click=${()=>this.time=''}>선택 취소</button>
          <span>정보 입력은 실제 예약 사이트에서 회차를 확인한 후 진행하세요.</span>
          <a href=${reservationUrl(branch)} target="_blank" rel="noopener">${branch} 시간표 ↗</a>
        </div>`:nothing}</div>`:html`
        <p role="status" class="summary row spread">이 날짜에는 저장된 예시가 없습니다.
          <button @click=${()=>this.date=scheduleDate}>${scheduleDate} 예시 보기</button>
          <a href=${reservationUrl(branch)} target="_blank" rel="noopener">${branch} 시간표 ↗</a>
        </p>`}
    </div>`
  }
}

customElements.define('gyol-standings',Standings)
customElements.define('gyol-baseball',Baseball)
customElements.define('gyol-choice-group',ChoiceGroup)
customElements.define('gyol-filter',BoardFilter)
customElements.define('gyol-steps',ReservationSteps)
customElements.define('gyol-sessions',Sessions)
customElements.define('gyol-garden',Garden)

// Embedded WebP cover images from the three captured branch pages.
const covers=[
  'data:image/webp;base64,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',
  'data:image/webp;base64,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',
  'data:image/webp;base64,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',
]
