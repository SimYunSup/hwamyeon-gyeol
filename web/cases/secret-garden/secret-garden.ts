import {LitElement,css,html,nothing} from 'lit';
import {shared} from '../shared.ts';
import {rating,stepIndicator} from '../../../system/index.ts';
import garden from './secret-garden-data.json' with {type:'json'};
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
    :host([original]) nav>*{width:min(180px,100%);min-height:52px;padding:4px;
      color:#494942;font-weight:400;border:1px solid #ccc;font-size:19px}
    :host([original]) nav img{width:25px;flex:none}
    :host([original]) nav>[aria-pressed=true]{border-color:#ed1a4d;background:#ed1a4d;color:white}
    :host([original]) nav>:is(:hover,:focus-visible):not([aria-pressed=true]){color:var(--rose);border-color:currentColor}
    @container(max-width:570px){
      :host([original]) nav>*{width:calc(50% - 5px);font-size:14px}
      :host([original]) nav img{width:20px}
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
