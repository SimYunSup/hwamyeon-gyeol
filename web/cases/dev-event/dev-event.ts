import {LitElement,css,html,nothing} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import data from './dev-event-data.json' with {type:'json'};

const {events,banners,icons,details,now,topics}=data;
type Entry=typeof events[number];
const site='https://devevent.app';
const today=now.slice(0,10);
const meeting=events.find(e=>e.id===3687)!;
const featured=banners.map(id=>events.find(e=>e.id===id)!);
const current=events.filter(e=>!e.past);
const past=events.filter(e=>e.past);
const fresh=current.filter(e=>e.fresh).length;
const weekdays='일월화수목금토';
const dayMs=86400000;
const url=(item:Entry)=>`${site}/event/detail/${item.id}`;
const weekday=(date:string)=>weekdays[new Date(date.slice(0,10)).getUTCDay()];
const shortDate=(date:string)=>`${+date.slice(5,7)}.${date.slice(8,10)}(${weekday(date)})`;
const icon=(name:keyof typeof icons,size=18)=>html`<i aria-hidden="true" style="width:${size}px;height:${size}px;mask:url('${icons[name]}') no-repeat center / contain"></i>`;
const link=(path:string,label:string)=>html`<a href=${path} target="_blank" rel="noopener noreferrer">${label}</a>`;
function signal(host:LitElement,name:string,detail?:unknown){
  host.dispatchEvent(new CustomEvent(name,{detail,bubbles:true,composed:true}));
}
const base=css`
  :host{display:block;font:14px/1.5 'Pretendard Variable',Pretendard,'Segoe UI','Malgun Gothic',sans-serif;letter-spacing:-.035em;word-break:keep-all;overflow-wrap:anywhere;color:var(--ink,#17191e);container-type:inline-size}
  *{box-sizing:border-box}h1,h2,h3,p,ul{margin:0}img{display:block;max-width:100%}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}
  button,input{font:inherit;letter-spacing:inherit;color:inherit;background:transparent;border:0;padding:0}button,summary{cursor:pointer}button{display:inline-flex;align-items:center;justify-content:center;gap:6px;font-weight:650}
  button:disabled{opacity:.4;cursor:default}button:not(:disabled):hover{filter:brightness(.94)}:focus-visible{outline:3px solid var(--blue,#0043ff);outline-offset:3px}
  i{display:inline-block;flex:none;background:currentColor}strong,b,h1,h2,h3{font-weight:800}small{font-size:12px}a,button,input{touch-action:manipulation}
  .row,.between{display:flex;align-items:center;gap:8px}.between{justify-content:space-between}.wrap{max-width:1120px;padding-inline:20px;margin:auto}.sub{color:var(--muted,#5b6170)}.blue{color:var(--blue,#0043ff)}
  .pill{background:var(--surface,#fff);border:1px solid var(--line,#e5e7ec);border-radius:30px;padding:6px 12px;min-height:34px;font-size:13px;white-space:nowrap}
  .pill[aria-pressed=true]{color:var(--surface,#fff);background:var(--ink,#17191e);border-color:transparent}.pill:not(:disabled):hover{border-color:var(--muted,#5b6170)}
  .action{border-radius:12px;background:var(--surface,#fff);min-height:44px;width:100%;border:1px solid var(--line,#e5e7ec);font-size:13px}.action[aria-pressed=true]{color:var(--blue,#0043ff);border-color:currentColor}
  dialog{border:0;border-radius:18px;background:var(--surface,#fff);color:inherit;padding:22px;width:min(540px,92vw);max-height:calc(var(--frame-height,100vh) - 32px);inset:var(--frame-top,0px) 0 var(--frame-bottom,0px);margin:auto}
  dialog::backdrop{background:#0c1024a8}dialog .between{font-size:18px;margin-bottom:16px}dialog button{min-height:32px;min-width:32px}
  @container(max-width:660px){.wrap{padding-inline:12px}}
`;
const pageStyle=css`
  main{background:var(--surface,#fff);color:var(--ink,#17191e);padding-bottom:36px}
  main.dark{--ink:#f4f5fa;--surface:#181a20;--soft:#242731;--muted:#b9c0ce;--line:#3a3e47;--blue:#89acff;--warm:#ffb47c;color-scheme:dark}
`;
class EventHeader extends LitElement{
  static properties={saved:{attribute:false}};
  declare saved:Entry[];
  private notice=true;
  private dark=false;
  constructor(){super();this.saved=[]}
  static styles=[base,css`
    header{border-bottom:1px solid var(--line,#e5e7ec);background:var(--surface,#fff)}.notice{background:linear-gradient(105deg,#ffd9f0,#c8f4ff,#dcffda);color:#15171c;font-size:13px;font-weight:750}.notice .wrap{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;height:38px}.notice span{grid-column:2}.notice button{justify-self:end;width:32px;height:32px}
    .nav{min-height:62px;display:flex;align-items:center;gap:24px;font-weight:700}.nav>a{flex:none;display:inline-flex;align-items:center;min-height:36px}.nav a:first-child{margin-right:4px}.nav a.active{color:var(--ink,#17191e)}.nav button{min-height:36px;font-weight:700}.right{margin-left:auto;gap:16px}.right a:last-child{border:1px solid var(--line,#e5e7ec);border-radius:12px;padding:8px 13px;white-space:nowrap}.right button{min-width:32px}
    dialog p{padding:14px 0;border-top:1px solid var(--line,#e5e7ec)}dialog small{display:block;margin-bottom:4px}
    @container(max-width:950px){.nav{gap:14px;font-size:13px}.right{gap:8px}}@container(max-width:820px){.nav{padding-block:10px;flex-wrap:wrap;gap:4px 16px}.right{order:-1}.nav>a:first-child{order:-2}.nav>a.active{margin-left:0}.nav:before{content:'';order:-1;flex-basis:100%;display:none}.nav>a:nth-child(8){margin-right:auto}}
    @container(max-width:640px){.nav{gap:2px 12px}.nav>a,.nav button{min-height:30px}.nav>a:first-child{flex-basis:100%;justify-content:center}.right{order:1;margin-left:0}.notice{font-size:12px}.notice .wrap{grid-template-columns:1fr auto}.notice span{grid-column:1;text-align:center}}
  `];
  render(){return html`<header>${this.notice?html`<div class="notice"><div class="wrap"><span>개발자를 위한 행사 정보, 데브이벤트</span><button aria-label="공지 닫기" @click=${()=>{this.notice=false;this.requestUpdate()}}>${icon('close',16)}</button></div></div>`:nothing}
    <nav class="wrap nav sub" aria-label="주요 메뉴"><a href="${site}/events" target="_blank" rel="noopener noreferrer" aria-label="데브이벤트 행사 일정"><img width="107" height="14" src=${icons.logo} alt="DEV. EVENT" style=${this.dark?'filter:invert(1)':''}></a>
      <a class="active" href="${site}/events" target="_blank" rel="noopener noreferrer">행사 일정</a>${link(site+'/hosts','주최자')}${link(site+'/conferences','해외 컨퍼런스')}${link(site+'/replay','다시 보기')}${link(site+'/humor/ko','유머')}
      <button @click=${()=>this.renderRoot.querySelector('dialog')!.showModal()}>관심 행사${this.saved.length?` ${this.saved.length}`:''}</button>${link(site+'/about','데브이벤트 소개')}
      <div class="row right">${link(site+'/en/events','EN')}<button aria-label="어두운 화면" aria-pressed=${this.dark} @click=${()=>{this.dark=!this.dark;this.requestUpdate();signal(this,'change-theme',this.dark)}}>${icon('moon')}</button>${link('https://forms.gle/UUjUVg1tTrKhemKu9','행사 등록 요청')}</div>
    </nav></header><dialog aria-label="관심 행사"><div class="between"><strong>관심 행사 ${this.saved.length}건</strong><button aria-label="목록 닫기" @click=${()=>this.renderRoot.querySelector('dialog')!.close()}>${icon('close')}</button></div>
    ${this.saved.length?this.saved.map(item=>html`<p><small class="sub">${shortDate(item.end)} ${item.deadline?'접수 마감':'행사'}</small>${link(url(item),item.title)}</p>`):html`<p>행사 옆의 관심 버튼을 누르면 이 미리보기에서 다시 볼 수 있어요.</p>`}</dialog>`}
}
class EventBookmark extends LitElement{
  static properties={active:{type:Boolean},compact:{type:Boolean}};
  declare active:boolean;declare compact:boolean;
  constructor(){super();this.active=false;this.compact=false}
  static styles=[base,css`.small{width:36px;height:36px;color:var(--muted,#5b6170);border-radius:9px}.small[aria-pressed=true],.small:hover{color:var(--blue,#0043ff);background:var(--soft,#f4f6f8)}`];
  render(){return html`<button class=${this.compact?'small':'action'} aria-label="관심 행사에 담기" aria-pressed=${this.active} @click=${()=>{this.active=!this.active;signal(this,'bookmark',this.active)}}>${icon('bookmark',this.compact?20:18)}${this.compact?nothing:this.active?'관심 해제':'관심'}</button>`}
}
class EventShare extends LitElement{
  static properties={item:{attribute:false},compact:{type:Boolean}};
  declare item:Entry;declare compact:boolean;
  constructor(){super();this.item=meeting;this.compact=false}
  static styles=[base,css`.small{width:36px;height:36px;color:var(--muted,#5b6170)}input{width:100%;padding:10px;background:var(--soft,#f4f6f8);border-radius:8px;margin-top:12px}`];
  render(){return html`<button class=${this.compact?'small':'action'} aria-label="행사 링크 공유" @click=${()=>{this.renderRoot.querySelector('dialog')!.showModal();this.renderRoot.querySelector('input')!.select()}}>${icon(this.compact?'copy':'share')}${this.compact?nothing:'공유'}</button>
    <dialog aria-label="행사 링크 공유"><div class="between"><strong>행사 링크 공유</strong><button aria-label="공유 닫기" @click=${()=>this.renderRoot.querySelector('dialog')!.close()}>${icon('close')}</button></div><p>${this.item.title}</p><input aria-label="복사할 행사 주소" readonly .value=${url(this.item)} @click=${(e:Event)=>(e.target as HTMLInputElement).select()}><small class="sub">선택한 주소를 복사해 공유하세요.</small></dialog>`}
}
class EventTags extends LitElement{
  static properties={labels:{attribute:false},compact:{type:Boolean}};
  declare labels:string[];declare compact:boolean;
  constructor(){super();this.labels=meeting.tags;this.compact=false}
  static styles=[base,css`.row{flex-wrap:wrap;gap:6px}span{background:var(--soft,#f4f5f7);border-radius:7px;padding:4px 10px;font-size:13px;font-weight:600}.compact span{background:none;padding:0;font-size:12px;font-weight:500}.compact{gap:10px}`];
  render(){return html`<div class="row sub ${this.compact?'compact':''}">${this.labels.map(label=>html`<span>${label}</span>`)}</div>`}
}
class EventBanner extends LitElement{
  static styles=[base,css`
    section{background:linear-gradient(110deg,#101119,#1e2337 66%,#101628);color:#fff;border-bottom:3px solid;border-image:linear-gradient(100deg,#d4c8da,#bdedee,#f3d5d0) 1}
    .wrap{display:grid;grid-template-columns:1fr 31%;align-items:center;gap:36px;padding-block:20px}.poster img{width:100%;aspect-ratio:16/9;object-fit:contain;background:#151823;border-radius:14px;box-shadow:0 8px 22px #070a1160}
    .kicker{font-size:13px;color:#e1e4ed;font-weight:750}.kicker b{padding:3px 8px;background:#c82c42;color:#fff;border-radius:6px;font-size:12px}.kicker span{margin-left:6px}h2{font-size:clamp(20px,2.55cqw,29px);line-height:1.32;letter-spacing:-.045em;margin:12px 0 16px;min-height:2.64em;text-wrap:balance}
    .controls{gap:11px}.controls a{padding:9px 16px;border-radius:12px;font-weight:800;background:#fff;color:#15171c}.controls span{font-weight:700;min-width:46px;text-align:center;color:#e1e4ed}.controls button{width:34px;height:34px;border-radius:50%;border:1px solid #ffffff60}.controls button:hover{background:#ffffff21}
    @container(max-width:810px){.wrap{gap:20px;grid-template-columns:1fr 35%}.kicker{flex-wrap:wrap;font-size:12px}h2{font-size:20px;margin:8px 0 12px}}@container(max-width:620px){.wrap{grid-template-columns:1fr;gap:14px}.poster{grid-row:1}.poster img{max-height:170px}.controls{gap:7px}.kicker span{margin-left:0}h2{min-height:auto;font-size:18px}}
  `];
  private index=0;
  private timer?:number;
  private paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
  private advance(step:number){this.index=(this.index+step+featured.length)%featured.length;this.requestUpdate()}
  private schedule(){
    clearInterval(this.timer);
    if(!this.paused)this.timer=window.setInterval(()=>this.advance(1),8000);
  }
  connectedCallback(){super.connectedCallback();this.schedule()}
  disconnectedCallback(){super.disconnectedCallback();clearInterval(this.timer)}
  render(){
    const item=featured[this.index];
    const days=(Date.parse(item.end.slice(0,10))-Date.parse(today))/dayMs;
    return html`<section aria-label="추천 행사" @mouseenter=${()=>clearInterval(this.timer)} @mouseleave=${()=>this.schedule()} @focusin=${()=>clearInterval(this.timer)}>
      <div class="wrap"><div><div class="row kicker">추천 행사 <b>${item.deadline?'마감':'행사'} D-${days}</b><span>${shortDate(item.end)} ${item.deadline?item.end.slice(11)+' 접수 마감':item.start.slice(11)+' 행사 시작'}</span></div>
        <h2 aria-live=${this.paused?'polite':'off'}>${item.title}</h2><div class="row controls">${link(url(item),'자세히 보기')}<button aria-label="이전 배너" @click=${()=>this.advance(-1)}>${icon('prev',16)}</button><span>${this.index+1} / ${featured.length}</span><button aria-label="다음 배너" @click=${()=>this.advance(1)}>${icon('next',16)}</button><button aria-label=${this.paused?'자동 넘김 시작':'자동 넘김 멈추기'} @click=${()=>{this.paused=!this.paused;this.schedule();this.requestUpdate()}}>${icon(this.paused?'play':'pause',16)}</button></div></div>
        <a class="poster" href=${url(item)} target="_blank" rel="noopener noreferrer"><img src=${item.image} alt=${item.title}></a></div></section>`;
  }
}
class EventSearch extends LitElement{
  static properties={query:{type:String}};
  declare query:string;
  constructor(){super();this.query=''}
  static styles=[base,css`label{padding:0 14px;min-height:42px;border:1px solid var(--line,#e5e7ec);border-radius:12px;background:var(--surface,#fff)}label:focus-within{border-color:var(--blue,#0043ff);box-shadow:0 0 0 1px var(--blue,#0043ff)}input{width:100%;min-width:0;outline:none;color:var(--ink,#17191e);font-size:15px}input:focus-visible{outline:none}input::placeholder{color:var(--muted,#5b6170)}`];
  render(){return html`<label class="row sub">${icon('search')}<input type="search" aria-label="행사 검색" placeholder="행사명, 주최로 검색" .value=${this.query} @input=${(e:Event)=>{this.query=(e.target as HTMLInputElement).value;signal(this,'find-event',this.query)}}></label>`}
}
class EventView extends LitElement{
  static properties={calendar:{type:Boolean}};
  declare calendar:boolean;
  constructor(){super();this.calendar=false}
  static styles=[base,css`:host{container-type:normal}.row{display:inline-flex;gap:2px;padding:3px;border-radius:12px;background:var(--soft,#f4f5f7)}button{padding:7px 12px;border-radius:10px;font-size:13px;white-space:nowrap}button[aria-pressed=true]{background:var(--surface,#fff);box-shadow:0 1px 4px #1112;color:var(--ink,#17191e)}`];
  render(){return html`<div class="row sub" role="group" aria-label="보기 방식">${['타임라인','캘린더'].map((text,i)=>html`<button aria-pressed=${this.calendar===!!i} @click=${()=>{this.calendar=!!i;signal(this,'switch-view',this.calendar)}}>${text}</button>`)}</div>`}
}
class EventType extends LitElement{
  static properties={value:{type:String}};
  declare value:string;
  constructor(){super();this.value=''}
  static styles=[base,css`:host{container-type:normal}select{font:inherit;letter-spacing:inherit;color:inherit;cursor:pointer;font-weight:600}`];
  render(){return html`<select class="pill" aria-label="행사 유형" @change=${(e:Event)=>{this.value=(e.target as HTMLSelectElement).value;signal(this,'choose-type',this.value)}}>
    ${['','스터디','대회','교육','모임','웨비나','컨퍼런스','해커톤','공모전','이벤트','포럼'].map(type=>html`<option value=${type} .selected=${type===this.value}>${type||'행사 유형'}</option>`)}
  </select>`}
}
const categories=['AI','클라우드','블록체인','보안','교육','기술일반','모임','대회/공모전'];
const modes=['온라인','오프라인'];
const prices=['무료','유료'];
class EventFilters extends LitElement{
  static properties={values:{attribute:false}};
  declare values:string[];
  constructor(){super();this.values=[]}
  static styles=[base,css`.row{flex-wrap:wrap;gap:6px}.pill{padding:5px 11px}.divider{width:1px;height:18px;background:var(--line,#e0e3e9);margin-inline:3px}@container(max-width:800px){.pill{padding-inline:9px}.row{gap:5px}}`];
  private toggle(label:string){
    this.values=label==='전체'?[]:this.values.includes(label)?this.values.filter(v=>v!==label):[...this.values,label];
    signal(this,'filter-event',this.values);
  }
  render(){return html`<div class="row" role="group" aria-label="분야, 진행 방식과 참가비">${[['전체',...categories],modes,prices].map((group,i)=>html`${i?html`<span class="divider"></span>`:nothing}${group.map(label=>html`<button class="pill" aria-pressed=${label==='전체'?!this.values.length:this.values.includes(label)} @click=${()=>this.toggle(label)}>${label}</button>`)}`)}<slot></slot></div>`}
}
class EventDates extends LitElement{
  static properties={items:{attribute:false},selected:{type:String},calendar:{type:Boolean},origin:{type:String}};
  declare items:Entry[];declare selected:string;declare calendar:boolean;declare origin:string;
  constructor(){super();this.items=current;this.selected='';this.calendar=false;this.origin=today}
  static styles=[base,css`
    .dates{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:4px;flex:1}.dates.month{grid-template-columns:repeat(7,minmax(0,1fr))}.dates button{flex-direction:column;gap:1px;padding:3px 0;border-radius:12px}.dates button:hover{background:var(--soft,#f4f5f7)}.dates b{font-size:18px;line-height:32px;min-width:32px;border-radius:50%}.dates button[aria-pressed=true] b{background:var(--ink,#17191e);color:var(--surface,#fff)}.today b{outline:1px solid;outline-offset:1px}.dates small{font-size:12px;font-weight:600}.sat{color:var(--blue,#0043ff)}.sun{color:#c23949}.arrow{width:32px;height:32px;border:1px solid var(--line,#e5e7ec);border-radius:50%;flex:none}h2{font-size:23px}.between{flex-wrap:wrap;margin:14px 0 8px}.between .row{flex-wrap:wrap}
    @container(max-width:770px){.dates{grid-template-columns:repeat(7,minmax(0,1fr))}.dates button{flex-direction:row;gap:5px}.dates b{font-size:16px}.dates small{font-size:11px}}
    @container(max-width:590px){.dates button{flex-direction:column;gap:1px}.dates b{min-width:26px;line-height:26px}.row{gap:4px}.arrow{width:26px;height:26px}.dates{gap:2px}h2{font-size:20px}}
  `];
  private choose(day:string){this.selected=day;signal(this,'choose-date',day)}
  private changePeriod(start:string){this.origin=start;this.choose('');signal(this,'change-period',start)}
  render(){
    const year=+this.origin.slice(0,4),month=+this.origin.slice(5,7);
    const start=this.calendar?Date.UTC(year,month-1,1):Date.parse(this.origin);
    const length=this.calendar?new Date(Date.UTC(year,month,0)).getUTCDate():14;
    const shift=(by:number)=>new Date(this.calendar?Date.UTC(year,month-1+by,1):start+by*14*dayMs).toISOString().slice(0,10);
    const counts=new Map<string,number>();
    for(const item of this.items){const date=item.end.slice(0,10);counts.set(date,(counts.get(date)??0)+1)}
    const dates=Array.from({length},(_,i)=>new Date(start+i*dayMs).toISOString().slice(0,10));
    const last=dates[length-1];
    return html`<div class="between"><h2>${year}년 ${month}월${last.slice(5,7)!==this.origin.slice(5,7)?` – ${+last.slice(5,7)}월`:''}</h2><div class="row"><button class="pill" @click=${()=>{this.changePeriod(today);this.choose(today)}}>오늘</button><slot></slot></div></div>
      <div class="row"><button class="arrow" aria-label="이전 날짜 보기" ?disabled=${dates[0]<=events[0].end.slice(0,10)} @click=${()=>this.changePeriod(shift(-1))}>${icon('prev',16)}</button>
      <div class="dates ${this.calendar?'month':''}" role="group" aria-label="날짜 고르기">${dates.map((date,index)=>{
        const n=counts.get(date)??0;const dow=weekday(date);
        return html`<button class=${date===today?'today':''} style=${!index&&this.calendar?`grid-column:${weekdays.indexOf(dow)+1}`:''} aria-label="${+date.slice(5,7)}월 ${+date.slice(8)}일 ${dow}요일, ${n}건" aria-pressed=${this.selected===date} @click=${()=>this.choose(date===this.selected?'':date)}>
          <small class=${dow==='토'?'sat':dow==='일'?'sun':'sub'}>${dow}</small><b>${+date.slice(8)}</b><small class="blue">${n||'–'}</small></button>`;
      })}</div><button class="arrow" aria-label="다음 날짜 보기" ?disabled=${last>=events.at(-1)!.end.slice(0,10)} @click=${()=>this.changePeriod(shift(1))}>${icon('next',16)}</button></div>`;
  }
}
class EventCard extends LitElement{
  static properties={item:{attribute:false},active:{type:Boolean}};
  declare item:Entry;declare active:boolean;
  constructor(){super();this.item=current.find(item=>item.id===3647)!;this.active=false}
  static styles=[base,css`
    article{display:grid;grid-template-columns:168px 1fr 104px 36px;gap:18px;align-items:center;padding:16px 6px;border-bottom:1px solid var(--line,#e5e7ec)}.art{display:block;border-radius:12px;overflow:hidden;background:var(--soft,#f4f5f7)}.art img{width:100%;aspect-ratio:16/9;object-fit:cover}.art b{display:block;padding:10px;font-size:13px}.title{display:block;font-size:17px;line-height:1.4;font-weight:750;letter-spacing:-.04em}.org{font-size:13px;margin:4px 0}.time{font-weight:700;text-align:right;font-size:13px}.time strong{display:block;font-variant-numeric:tabular-nums;font-size:17px;letter-spacing:-.035em}.new{font-size:11px;margin-right:6px;color:var(--blue,#0043ff)}.ended img{opacity:.62}.small{font-size:13px}.ended .title{color:var(--muted,#5b6170)}.actions{display:grid;gap:2px}
    @container(max-width:760px){article{grid-template-columns:130px 1fr 94px 36px;gap:12px;padding:12px 0}.title{font-size:16px}.time strong{font-size:15px}}
    @container(max-width:570px){article{grid-template-columns:105px 1fr;gap:9px 12px}.time{text-align:left;display:flex;flex-direction:column;font-size:12px}.actions{grid-template-columns:36px 36px;justify-content:end}.title{font-size:15px}.org{font-size:12px}}
  `];
  render(){
    const item=this.item;const ended=item.end<=now;
    const orgs=item.org.split(' · ');
    return html`<article class=${ended?'ended':''}><a class="art" href=${url(item)} target="_blank" rel="noopener noreferrer" aria-label=${item.title}>${item.image?html`<img src=${item.image} alt="">`:html`<b>${item.org}</b>`}</a>
      <div><a class="title" href=${url(item)} target="_blank" rel="noopener noreferrer">${item.fresh?html`<span class="new">NEW</span>`:nothing}${item.title}</a><p class="org sub">${orgs.map((name,index)=>{const host=item.hosts.find(h=>h.name===name);return html`${index?' · ':''}${host?link(site+'/hosts/'+host.id,name):name}`})}</p><gyol-events-tags compact .labels=${item.tags}></gyol-events-tags></div>
      <div class="time ${ended?'sub':item.deadline?'blue':''}">${item.deadline?ended?'접수 종료':'접수 마감':ended?'행사 종료':'행사 시간'}<strong>${item.deadline?item.end.slice(11):item.start.slice(11)+'–'+item.end.slice(11)}</strong></div>
      <div class="actions"><gyol-events-bookmark compact .active=${this.active} @bookmark=${(e:CustomEvent<boolean>)=>{this.active=e.detail}}></gyol-events-bookmark><gyol-events-share compact .item=${item}></gyol-events-share></div></article>`;
  }
}
class EventList extends LitElement{
  static styles=[base,pageStyle,css`
    .filters{margin:12px 0 14px;background:var(--soft,#f5f6f8);padding:14px;border-radius:16px}.filters .row{flex-wrap:wrap;margin-bottom:12px}gyol-events-search{flex:1;min-width:225px}.results{padding:12px 0;border-bottom:1px solid var(--line,#e5e7ec);gap:12px;flex-wrap:wrap}.results .row{flex-wrap:wrap}.results strong{font-size:17px}.results .pill{font-size:13px}.day{display:grid;grid-template-columns:94px minmax(0,1fr);gap:16px}.day h3{padding-top:18px;font-size:13px}.day h3 b{display:block;font-size:38px;line-height:1.1;letter-spacing:-.05em}.day h3 small{font-weight:700;display:block;margin-top:4px}.empty{padding:42px;text-align:center}.empty button{margin-top:15px}.topics{margin-top:30px}.topic-links{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:12px}.topic-links a{display:flex;gap:12px;align-items:center;font-weight:700}.topic-links img{width:58px;border-radius:12px}.reset{white-space:nowrap}.archive{padding:12px 0;border-bottom:1px solid var(--line,#e5e7ec)}.archive .sub{font-size:13px}
    @container(max-width:850px){.day{grid-template-columns:74px minmax(0,1fr);gap:10px}.topic-links{gap:10px}.topic-links img{width:42px}}
    @container(max-width:660px){.day{display:block}.day h3{display:flex;align-items:center;gap:6px}.day h3 b{font-size:25px}.filters{padding:10px}gyol-events-search{min-width:100%}.topic-links{display:flex;flex-direction:column}.results{gap:8px}}
  `];
  private query='';private eventType='';private tags:string[]=[];private selected='';private origin=today;private calendar=false;
  private latest=false;private history=false;private kind='전체';private saved:Entry[]=[];private dark=false;
  private reset(){
    this.query='';this.eventType='';this.tags=[];this.selected='';this.origin=today;this.latest=false;this.history=false;this.kind='전체';this.requestUpdate();
  }
  render(){
    const q=this.query.toLowerCase().trim();
    const groups=[categories,modes,prices].map(group=>this.tags.filter(tag=>group.includes(tag))).filter(group=>group.length);
    const subset=(this.history?events:current).filter(item=>
      (!this.latest||item.fresh)&&(!q||`${item.title} ${item.org}`.toLowerCase().includes(q))&&
      (!this.eventType||item.tags.includes(this.eventType)||item.title.includes(this.eventType))&&
      groups.every(group=>group.some(tag=>item.tags.includes(tag==='대회/공모전'?'대회':tag))));
    const kinds=['전체','접수 마감','행사 시간','종료'];
    const type=(item:Entry)=>item.end<=now?'종료':item.deadline?'접수 마감':'행사 시간';
    const filtered=this.kind==='전체'?subset:subset.filter(item=>type(item)===this.kind);
    const dated=(item:Entry)=>!this.selected||item.end.startsWith(this.selected);
    const counts=new Map<string,number>();
    for(const item of subset){if(dated(item))counts.set(type(item),(counts.get(type(item))??0)+1)}
    const found=filtered.filter(dated);
    const ordered=[...found.filter(item=>item.end>now),...found.filter(item=>item.end<=now).reverse()];
    const days=Map.groupBy(ordered,item=>item.end.slice(0,10)+(item.end<=now?' past':''));
    return html`<main class=${this.dark?'dark':''} @change-theme=${(e:CustomEvent<boolean>)=>{this.dark=e.detail;this.requestUpdate()}}><gyol-events-header .saved=${this.saved}></gyol-events-header><gyol-events-banner></gyol-events-banner>
      <div class="wrap"><gyol-events-dates .items=${filtered} .calendar=${this.calendar} .selected=${this.selected} .origin=${this.origin}
        @choose-date=${(e:CustomEvent<string>)=>{this.selected=e.detail;this.requestUpdate()}} @change-period=${(e:CustomEvent<string>)=>{this.origin=e.detail;if(this.origin<today)this.history=true;this.requestUpdate()}}>
        <gyol-events-view .calendar=${this.calendar} @switch-view=${(e:CustomEvent<boolean>)=>{this.calendar=e.detail;this.requestUpdate()}}></gyol-events-view>
      </gyol-events-dates>
      <div class="filters"><div class="row"><gyol-events-search .query=${this.query} @find-event=${(e:CustomEvent<string>)=>{this.query=e.detail;this.requestUpdate()}}></gyol-events-search>
        <button class="pill" aria-pressed=${this.latest} @click=${()=>{this.latest=!this.latest;this.requestUpdate()}}>새로 올라온 행사 ${fresh}</button><button class="pill" aria-pressed=${this.history} @click=${()=>{this.history=!this.history;if(!this.history&&this.origin<today){this.origin=today;this.selected=''}this.requestUpdate()}}>지난 행사 ${past.length}건 포함</button>
        <button class="blue reset" @click=${this.reset}>초기화</button></div>
        <gyol-events-filters .values=${this.tags} @filter-event=${(e:CustomEvent<string[]>)=>{this.tags=e.detail;this.requestUpdate()}}>
          <gyol-events-type .value=${this.eventType} @choose-type=${(e:CustomEvent<string>)=>{this.eventType=e.detail;this.requestUpdate()}}></gyol-events-type>
        </gyol-events-filters></div>
      <div class="between results"><strong role="status">${this.selected?shortDate(this.selected):'행사 일정'} <span class="blue">${found.length}건</span></strong>
        <div class="row" role="group" aria-label="일정 구분">${kinds.map(kind=>html`<button class="pill" aria-pressed=${this.kind===kind} @click=${()=>{this.kind=kind;this.requestUpdate()}}>${kind}${kind==='전체'?'':` ${counts.get(kind)??0}`}</button>`)}</div></div>
      ${!found.length?html`<div class="empty"><p>조건에 맞는 행사가 없어요.</p><button class="pill" @click=${this.reset}>전체 일정 보기</button></div>`:nothing}
      ${repeat(days,([key])=>key,([key,items])=>{const date=key.slice(0,10);return html`<section class="day"><h3><b>${+date.slice(8)}</b>${+date.slice(5,7)}월 ${weekday(date)}요일<small class=${key.endsWith('past')?'sub':'blue'}>${key.endsWith('past')?'종료 ':date===today?'오늘 ':''}${items.length}건</small></h3><div>
        ${repeat(items,item=>item.id,item=>item.past?html`<div class="archive"><p class="sub">${item.org} · ${item.deadline?'접수':'행사'} 종료</p>${link(url(item),item.title)}</div>`:html`<gyol-events-card .item=${item} .active=${this.saved.includes(item)} @bookmark=${(e:CustomEvent<boolean>)=>{this.saved=e.detail?[...this.saved,item]:this.saved.filter(entry=>entry!==item);this.requestUpdate()}}></gyol-events-card>`)}</div></section>`})}
      <section class="topics"><div class="between"><h3>주제별로 모아 보기</h3>${link(site+'/topics','모든 주제')}</div><div class="topic-links">${topics.map(t=>html`<a href=${t.url} target="_blank" rel="noopener noreferrer"><img src=${t.image} alt="">${t.label}</a>`)}</div></section></div></main>`;
  }
}
class EventApply extends LitElement{
  static styles=[base,css`a{display:flex;gap:8px;justify-content:center;align-items:center;min-height:54px;border-radius:14px;color:white;background:#0043ff;font-weight:700;font-size:16.5px}a:hover{background:#0035cb;text-decoration:none}`];
  render(){return html`<a href=${details.apply} aria-label="주최 측에서 신청하러 가기 (새 탭)" target="_blank" rel="noopener noreferrer">신청하러 가기 ${icon('arrow')}</a>`}
}
class EventPoster extends LitElement{
  static styles=[base,css`.poster{position:relative;width:100%;overflow:hidden;border-radius:16px;border:1px solid var(--line,#e5e7ec)}.poster img{width:100%}.poster span{position:absolute;bottom:10px;right:10px;border-radius:7px;background:#181a20b8;color:white;padding:5px 9px;font-size:12px;display:flex;align-items:center;gap:6px}dialog{width:min(1068px,94vw)}dialog img{margin:auto;max-height:calc(var(--frame-height,100vh) - 142px);object-fit:contain}`];
  render(){return html`<button class="poster" aria-label="행사 포스터 크게 보기" @click=${()=>this.renderRoot.querySelector('dialog')!.showModal()}><img src=${meeting.image} alt=${meeting.title}><span>${icon('zoom',14)} 크게 보기</span></button>
    <dialog aria-label="행사 포스터"><div class="between"><strong>AWSKRUG 데브옵스 소모임</strong><button aria-label="포스터 닫기" @click=${()=>this.renderRoot.querySelector('dialog')!.close()}>${icon('close')}</button></div><img src=${meeting.image} alt=${meeting.title}></dialog>`}
}
class EventCalendar extends LitElement{
  static styles=[base,css`:host{position:relative;container-type:normal}.menu{width:254px;padding:12px;position:absolute;top:calc(100% + 8px);left:50%;transform:translateX(-50%);z-index:1;background:var(--surface,#fff);border:1px solid var(--line,#e5e7ec);box-shadow:0 8px 24px #10142021;border-radius:14px}a{display:block;padding:8px;border-radius:8px;font-size:14px;font-weight:700}a:hover{background:var(--soft,#f4f5f7)}small{display:block}.menu[hidden]{display:none}`];
  private expanded=false;
  private dismiss=(e:Event)=>{if(!e.composedPath().includes(this))this.toggle(false)};
  private toggle(open:boolean){
    this.expanded=open;
    if(open)document.addEventListener('pointerdown',this.dismiss);else document.removeEventListener('pointerdown',this.dismiss);
    this.requestUpdate();
  }
  disconnectedCallback(){super.disconnectedCallback();document.removeEventListener('pointerdown',this.dismiss)}
  private calendar(deadline:boolean){
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Gyol//Dev Event//KO','BEGIN:VEVENT',`UID:3687-${deadline?'deadline':'meeting'}@gyol.ethansup.net`,'DTSTAMP:20261215T133300Z',
      ...(deadline?['DTSTART:20261217T145900Z','SUMMARY:AWSKRUG 데브옵스 모임 신청·입금 마감']:['DTSTART:20261222T100000Z','DTEND:20261222T120000Z','SUMMARY:AWSKRUG 데브옵스 26번째 밋업','LOCATION:센터필드 EAST 18층 (서울 강남구 테헤란로 231)']),
      `URL:${url(meeting)}`,'END:VEVENT','END:VCALENDAR',''];
    return 'data:text/calendar;charset=utf-8,'+encodeURIComponent(lines.join('\r\n'));
  }
  render(){return html`<div @keydown=${(e:KeyboardEvent)=>{if(e.key==='Escape'){this.toggle(false);this.renderRoot.querySelector('button')!.focus()}}} @focusout=${(e:FocusEvent)=>{if(!this.renderRoot.contains(e.relatedTarget as Node|null))this.toggle(false)}}>
    <button class="action" aria-expanded=${this.expanded} aria-label="캘린더에 추가" @click=${()=>this.toggle(!this.expanded)}>${icon('calendar')} 캘린더</button>
    <div class="menu" ?hidden=${!this.expanded}><small class="sub">캘린더 파일 받기 · 한국 시간</small>
      <a download="awskrug-deadline.ics" href=${this.calendar(true)}>신청·입금 마감 <small class="sub">12.17(목) 23:59 · .ics</small></a>
      <a download="awskrug-meeting.ics" href=${this.calendar(false)}>밋업 참석 <small class="sub">12.22(화) 19:00–21:00 · .ics</small></a></div></div>`}
}
class EventSummary extends LitElement{
  static styles=[base,css`table{width:100%;border-collapse:collapse;text-align:left;font-size:15px}caption{text-align:left;font-size:19px;font-weight:800;padding-bottom:12px}th,td{padding:11px 16px;border-block:1px solid var(--line,#e5e7ec)}th{background:var(--soft,#f5f6f8);width:18%;white-space:nowrap}tr:first-child td{color:var(--blue,#0043ff);font-weight:800}tr:nth-child(3) td{color:var(--warm,#ab4800);font-weight:700}@container(max-width:460px){th,td{padding:10px;font-size:14px}}`];
  render(){return html`<table><caption>행사 요약</caption><tbody>${details.summary.map(([label,value],i)=>html`<tr><th scope="row">${i===2?'신청 마감':label}</th><td>${i===2?`${shortDate(meeting.end)} ${meeting.end.slice(11)}까지 신청 및 입금`:value}</td></tr>`)}</tbody></table>`}
}
class EventRelated extends LitElement{
  static properties={item:{attribute:false}};
  declare item:Entry;
  constructor(){super();this.item=current.find(item=>item.id===3661)!}
  static styles=[base,css`a{display:flex;align-items:center;gap:16px;border-top:1px solid var(--line,#e5e7ec);padding:12px 0}img{width:108px;aspect-ratio:16/9;object-fit:cover;border-radius:10px}strong{font-size:15px}small{display:block;margin-top:5px}`];
  render(){const item=this.item;return html`<a href=${url(item)} target="_blank" rel="noopener noreferrer"><img src=${item.image} alt=""><span><strong>${item.title}</strong><small class="sub">${item.org} · ${item.end.slice(11)} 마감 · ${item.tags.includes('무료')?'무료':'유료'}</small></span></a>`}
}
class EventDetail extends LitElement{
  private saved=false;private dark=false;
  static styles=[base,pageStyle,css`
    .back{display:inline-flex;margin:20px 0;gap:5px;align-items:center;font-weight:600}.layout{display:grid;grid-template-columns:320px minmax(0,1fr);gap:48px}aside .info{background:var(--soft,#f5f6f8);border-radius:18px;margin-top:16px;padding:18px}.status{color:var(--warm,#b74300);font-size:14px}.info progress{display:block;appearance:none;width:100%;height:6px;border-radius:6px;overflow:hidden;margin:10px 0 6px}progress::-webkit-progress-bar{background:#e3e5ea}progress::-webkit-progress-value{background:#e36913}
    .actions{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px}.info p{font-size:12px;margin-top:12px;text-align:center}gyol-events-apply{margin-top:14px}.host{font-weight:700}.host img{width:22px;height:22px;border-radius:50%}h1{font-size:clamp(25px,3cqw,34px);line-height:1.3;margin:12px 0 16px;letter-spacing:-.05em;text-wrap:balance}h2{font-size:19px;margin:28px 0 12px}gyol-events-summary{margin-top:24px}.body{font-size:16px;line-height:1.8}.body ul{padding-left:20px}.body li+li{margin-top:8px}.related{margin-top:30px}.related h2{margin-bottom:14px}.related h2 span{font-size:14px;margin-left:10px;font-weight:500}.host a{font-size:15px}
    @container(max-width:960px){.layout{grid-template-columns:280px minmax(0,1fr);gap:26px}aside .info{padding:14px}.info small{font-size:11px}.body{font-size:15px}}
    @container(max-width:710px){.layout{display:flex;flex-direction:column;gap:20px}aside{max-width:430px;width:100%;align-self:center}.layout article{display:contents}.heading{order:-1}.body h2:first-child,gyol-events-summary{margin-top:0}h1{font-size:23px}.related{margin-top:0}}
  `];
  render(){
    const related=current.filter(item=>item!==meeting&&item.end.startsWith(meeting.end.slice(0,10)));
    const elapsed=(Date.parse(now+'Z')-Date.parse(meeting.start+'Z'))/(Date.parse(meeting.end+'Z')-Date.parse(meeting.start+'Z'));
    return html`<main class=${this.dark?'dark':''} @change-theme=${(e:CustomEvent<boolean>)=>{this.dark=e.detail;this.requestUpdate()}}><gyol-events-header .saved=${this.saved?[meeting]:[]}></gyol-events-header><div class="wrap"><a class="back sub" href="${site}/events" target="_blank" rel="noopener noreferrer">${icon('prev',16)} 행사 일정</a>
      <div class="layout"><aside><gyol-events-poster></gyol-events-poster><section class="info" aria-label="행사 신청">
        <div class="between"><strong>접수 중 · 유료</strong><b class="status">${details.remaining}</b></div><progress aria-label="접수 기간 경과" max="1" .value=${elapsed}></progress>
        <div class="between sub"><small>${shortDate(meeting.start)} 접수 시작</small><small>${shortDate(meeting.end)} ${meeting.end.slice(11)} 마감</small></div>
        <gyol-events-apply></gyol-events-apply><div class="actions"><gyol-events-bookmark .active=${this.saved} @bookmark=${(e:CustomEvent<boolean>)=>{this.saved=e.detail;this.requestUpdate()}}></gyol-events-bookmark><gyol-events-calendar></gyol-events-calendar><gyol-events-share></gyol-events-share></div>
        <p class="sub">신청은 주최 측 페이지에서 진행돼요.</p></section></aside>
        <article><div class="heading"><div class="row host"><img src=${details.host} alt="">${link(site+'/hosts/'+meeting.hosts[0].id,meeting.org)}</div><h1>${meeting.title}</h1><gyol-events-tags></gyol-events-tags></div>
          <gyol-events-summary></gyol-events-summary><div class="body"><h2>행사 소개</h2><p>${details.intro}</p><h2>발표</h2><ul>${details.talks.map(talk=>{const [title,person]=talk.split(' — ');return html`<li><strong>${title}</strong> — ${person}</li>`})}</ul><h2>참가 안내</h2><ul>${details.notes.map(note=>html`<li>${note}</li>`)}</ul></div>
          <section class="related"><h2>같은 날 접수가 끝나는 행사 <span class="sub">${shortDate(meeting.end)}</span></h2>${related.map(entry=>html`<gyol-events-related .item=${entry}></gyol-events-related>`)}</section></article>
      </div></div></main>`;
  }
}
customElements.define('gyol-events-header',EventHeader);
customElements.define('gyol-events-bookmark',EventBookmark);
customElements.define('gyol-events-share',EventShare);
customElements.define('gyol-events-tags',EventTags);
customElements.define('gyol-events-banner',EventBanner);
customElements.define('gyol-events-search',EventSearch);
customElements.define('gyol-events-view',EventView);
customElements.define('gyol-events-type',EventType);
customElements.define('gyol-events-filters',EventFilters);
customElements.define('gyol-events-dates',EventDates);
customElements.define('gyol-events-card',EventCard);
customElements.define('gyol-events-apply',EventApply);
customElements.define('gyol-events-poster',EventPoster);
customElements.define('gyol-events-calendar',EventCalendar);
customElements.define('gyol-events-summary',EventSummary);
customElements.define('gyol-events-related',EventRelated);
customElements.define('gyol-sessionslist',EventList);
customElements.define('gyol-sessiondetail',EventDetail);
