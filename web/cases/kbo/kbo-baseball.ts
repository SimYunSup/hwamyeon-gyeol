import {LitElement,css,html,nothing} from 'lit';
import {button,dataTable,selection} from '../../../system/index.ts';
import {kboStyles} from './kbo-theme.ts';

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
    @container(max-width:650px){
      .spread{gap:6px;margin-bottom:12px}.spread a{font-size:13px}
      .date{order:1;width:100%;justify-content:space-between}
      .date select{flex:1;text-align:center}
      .ds-choices{display:flex;gap:4px}
      .ds-tab,.ds-input{padding-inline:8px;font-size:14px}
      .ds-table :is(th,td){padding-inline:6px;height:38px;font-size:13px}
      .ds-table tbody :is(th,.ds-emphasis){font-size:14px}
      .ds-table .ds-row-heading{box-shadow:3px 0 4px -3px #00184844}
      .ds-table-region{overscroll-behavior-x:contain}
      .table-tip{display:block;text-align:right;margin-bottom:6px;font-size:12px}
    }
    @container(min-width:651px){.table-tip{display:none}}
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
      <span class="note table-tip">표를 옆으로 밀어 전체 기록 보기 →</span>
      ${standings(current)}
    </div>`
  }
}
customElements.define('gyol-baseball',Baseball);
