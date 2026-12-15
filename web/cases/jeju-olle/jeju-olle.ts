import {LitElement,css,html,nothing} from 'lit';
import data from './jeju-olle-data.json' with {type:'json'};

const {main,info,ko,en,mapUrls}=data;
const common=css`
  :host{display:block;color:#191919;font:16px/1.5 Pretendard,"Malgun Gothic",sans-serif;letter-spacing:-.035em;word-break:keep-all;overflow-wrap:anywhere}
  *{box-sizing:border-box}h1,h2,h3,p,dl,dd,figure{margin:0}h1,h2,h3{line-height:1.35}h2{font-size:23px}
  a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}img{display:block;max-width:100%}
  button,select{cursor:pointer;border:0;padding:0;color:inherit;font:inherit;background:none;letter-spacing:inherit}
  :focus-visible{outline:3px solid #164e93;outline-offset:2px}a,button,select{touch-action:manipulation}
  .inner{max-width:1280px;margin-inline:auto}
`;
const link=(item:typeof ko.nav[number])=>html`<a href=${item.url} target="_blank" rel="noopener noreferrer">${item.icon?html`<img src=${item.icon} alt="">`:nothing}${item.title}</a>`;
class Language extends LitElement{
  static styles=[common,css`
    :host{display:inline-block;background:#08b2f5;color:#fff}select{font-size:15px;font-weight:600;min-height:38px;padding:0 6px}option{color:#222;background:white}
  `];
  render(){return html`<select aria-label="상단 메뉴 언어" @change=${(e:Event)=>this.dispatchEvent(new CustomEvent('language',{detail:(e.target as HTMLSelectElement).value}))}><option value="ko">KOR</option><option value="en">ENG</option></select>`}
}
class Header extends LitElement{
  static properties={english:{state:true}};
  declare english:boolean;
  static styles=[common,css`
    :host{container-type:inline-size;border-bottom:1px solid #ddd}.bar{background:#08b2f5;color:white}.bar .inner,nav,a{display:flex;align-items:center}
    .bar .inner{gap:16px;font-size:15px}.bar a{min-height:38px;gap:6px}.bar img{width:16px}.bar a:first-child{padding:0 10px;background:#fff;color:#007eaf;font-weight:bold}.bar a:nth-child(2){margin-right:auto}
    nav{gap:12px;justify-content:space-between;padding:13px 0;font-size:clamp(16px,1.6cqw,21px);font-weight:600}
    nav a{gap:6px;white-space:nowrap}nav img{width:21px}.logo{margin-right:3cqw}.logo img{width:clamp(68px,7cqw,91px)}nav a:last-child{margin-left:3cqw;color:#007eaf}
    @container(max-width:1060px){nav{flex-wrap:wrap;justify-content:space-evenly}.logo,nav a:last-child{margin:0}.bar .inner{font-size:14px;gap:10px}}
    @container(max-width:850px){.bar a:nth-child(n+3){display:none}nav{font-size:15px;gap:8px;padding:10px 0}}
    @container(max-width:600px){nav{justify-content:start;gap:12px 18px}.bar .inner{gap:5px;font-size:13px}.bar a:first-child{padding:0 4px}.logo{width:100%}}
  `];
  render(){
    const menu=this.english?en:ko;
    return html`<div class="bar"><div class="inner">${menu.pages.map(link)}${menu.sites.map(link)}<gyol-outdoors-language @language=${(e:CustomEvent<string>)=>this.english=e.detail==='en'}></gyol-outdoors-language></div></div>
      <nav class="inner" aria-label="제주올레"><a class="logo" href=${menu.logo.url} target="_blank" rel="noopener noreferrer"><img src=${menu.logo.icon} alt=${menu.logo.title}></a>${menu.nav.map(link)}</nav>`;
  }
}
class Notice extends LitElement{
  static properties={closed:{state:true}};
  declare closed:boolean;
  static styles=[common,css`
    div{display:flex;align-items:stretch;color:white;background:#666;min-height:40px}b,a,button{display:flex;align-items:center;padding:6px 16px}b{background:#eb5f52;gap:8px;flex:none}a{margin-right:auto}img{width:16px}button{flex:none}
    :focus-visible{outline:2px solid white;outline-offset:-4px}@media(max-width:470px){b,a,button{padding:6px 8px}}
  `];
  render(){const n=main.notice;return this.closed?nothing:html`<div class="inner"><b><img src=${n.icon} alt="">긴급알림</b><a href=${n.url} target="_blank" rel="noopener noreferrer">${n.title}</a><button aria-label="긴급알림 닫기" @click=${()=>this.closed=true}><img src=${n.close} alt=""></button></div>`}
}
const captions=['돌담 곁 출발길','소나무 아래 오솔길','오름에서 내다본 들판과 바다','밭담을 따라 난 길','돌담 너머 마을','큰 나무 아래 버스 정류장','올레길 표지와 밭','갈대밭 옆 물가','해안 산책로','포구에 정박한 배','바다 앞 올레길 화살표','해안도로 곁 건물','방파제 너머 바다','모래 해변','바위 사이로 비치는 성산일출봉'];
const bannerNames=['간세에 날개를 달아주세요 · 후원하기','올레스테이 예약하기','올레패스 앱 안내','제주올레트립 여행상품 살펴보기'];
class Gallery extends LitElement{
  static properties={banner:{type:Boolean},index:{state:true},playing:{state:true}};
  declare banner:boolean;
  declare index:number;
  declare playing:boolean;
  private timer?:number;
  constructor(){super();this.index=0;this.playing=false}
  static styles=[common,css`
    :host{container-type:inline-size}figure{position:relative}figure>img{width:100%;aspect-ratio:1.5;object-fit:cover}button{display:grid;place-items:center}
    .photos button{position:absolute;top:50%;transform:translateY(-50%);width:clamp(36px,8cqw,60px)}.prev{left:0}.next{right:0}
    footer{display:flex;justify-content:space-between;gap:16px;margin-top:10px;color:#555;font-size:15px;font-variant-numeric:tabular-nums}
    .tools,.counter{display:flex;align-items:center}.tools{gap:8px;position:absolute;bottom:14px;right:16px;color:white;font-size:14px}.counter,.play{background:#000b;border-radius:20px}.counter{gap:4px}.tools button{width:40px;height:40px}.tools img{width:15px}.tools span{white-space:nowrap}
    @container(max-width:700px){.tools{position:static;margin-top:8px;justify-content:end}}
  `];
  disconnectedCallback(){super.disconnectedCallback();window.clearInterval(this.timer)}
  private play(){
    this.playing=!this.playing;
    if(this.playing)this.timer=window.setInterval(()=>this.index=(this.index+1)%main.banners.length,5000);
    else window.clearInterval(this.timer);
  }
  private arrow(step:number){
    const length=this.banner?main.banners.length:info.gallery.length;
    const dir=step>0?'next':'prev';
    return html`<button class=${dir} aria-label=${(step>0?'다음':'이전')+(this.banner?' 배너':' 사진')} @click=${()=>{if(this.playing)this.play();this.index=(this.index+step+length)%length}}><img src=${(this.banner?main:info)[dir]} alt=""></button>`;
  }
  render(){
    const i=this.index;
    if(this.banner){const b=main.banners[i];return html`<figure aria-label="제주올레 소식"><a href=${b.url} target="_blank" rel="noopener noreferrer"><img src=${b.img} alt=${bannerNames[i]}></a>
      <div class="tools"><div class="counter">${this.arrow(-1)}<span>0${i+1} / 0${main.banners.length}</span>${this.arrow(1)}</div><button class="play" aria-label=${this.playing?'자동 넘김 정지':'자동 넘김 시작'} @click=${this.play}><img alt="" src=${this.playing?main.pause:main.play}></button></div></figure>`}
    return html`<figure class="photos" aria-label="올레길 포토 갤러리"><img src=${info.gallery[i]} alt=${captions[i]}>${this.arrow(-1)}${this.arrow(1)}</figure><footer aria-live="polite">${captions[i]}<span>${i+1} / ${captions.length}</span></footer>`;
  }
}
class Routes extends LitElement{
  static styles=[common,css`
    details{position:relative}summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:10px;font-size:18px;min-height:44px}summary img{width:24px}summary img:last-child{width:17px}details[open] summary img:last-child{transform:rotate(180deg)}
    nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(66px,1fr));padding:12px;border:1px solid #ccc;background:white;gap:5px;max-height:340px;overflow:auto}
    :host([overlay]) nav{position:absolute;right:0;top:100%;z-index:2;width:min(600px,85vw)}a{text-align:center;color:inherit;padding:5px;font-size:14px}a:hover,a[aria-current]{background:#f0faff;color:#007ba9}a img{width:56px;height:46px;object-fit:contain;margin:0 auto 4px}
  `];
  render(){return html`<details @keydown=${(e:KeyboardEvent)=>{if(e.key==='Escape'){this.renderRoot.querySelector('details')!.open=false;this.renderRoot.querySelector('summary')!.focus()}}}><summary><img src=${info.pin} alt="">코스 전체보기<img src=${info.arrow} alt=""></summary><nav aria-label="코스 전체보기">${info.routes.map((r,i)=>html`<a href=${r.url} target="_blank" rel="noopener noreferrer" aria-current=${!i?'page':nothing}><img src=${r.icon} alt="">${r.title}</a>`)}</nav></details>`}
}
const trails=main.courses.map(c=>({...c,links:info.routes.filter(r=>r.title.split('코스')[0]===c.name.split('코스')[0])}));
const times=Array.from(new Set(trails.map(c=>c.time))).sort();
class CourseMap extends LitElement{
  static properties={level:{state:true},time:{state:true},selected:{state:true}};
  declare level:string;
  declare time:string;
  declare selected:string;
  constructor(){super();this.time='';this.level='';this.selected=trails[0].name}
  static styles=[common,css`
    :host{container-type:inline-size}.filters{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:24px 0 15px}.filters h1{margin-right:auto;font-size:clamp(23px,2.4cqw,32px)}label{display:flex;align-items:center;gap:8px;font-weight:600}select{font-weight:400;min-height:40px;padding:0 28px 0 10px;border:1px solid #aaa;background:white}
    .layout{display:grid;grid-template-columns:1.82fr minmax(360px,1fr);border-block:1px solid #cedbe0}.island{position:relative;aspect-ratio:11/7;align-self:center;container-type:inline-size}.island img{width:100%}
    .island button{position:absolute;transform:translate(-50%,-36%);font-size:clamp(12px,1.62cqw,14px);background:white;border:1px solid #bbb;border-radius:30px;min-width:clamp(44px,7.1cqw,60px);height:25px;padding:0 5px;white-space:nowrap;line-height:1.2;font-weight:600}
    .island button:hover,.island button[aria-pressed=true]{background:#eb5f52;border-color:#eb5f52;color:white;z-index:1}.island button:disabled{cursor:default;color:#666;border-color:#ccc;opacity:.6;background:white}
    .label{position:absolute;left:50%;top:47%;transform:translate(-50%,-50%);text-align:center;font-size:1.92cqw;font-weight:600}.label strong{display:block;color:#009ddd;font-size:4cqw;line-height:1.2}
    .side{display:flex;flex-direction:column;contain:size;min-height:0;padding-left:20px}.sort{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:12px 0;font-size:15px;color:#555;border-bottom:1px solid #999}.sort b{color:#007eaf;font-size:17px}
    .rows{height:0;flex:1;min-height:260px;overflow:auto;scroll-padding:4px}.row{display:grid;grid-template-columns:68px 1fr;align-items:center;padding:9px 8px;border-bottom:1px solid #ddd;font-size:16px;gap:1px 6px}.row.active{background:#f0faff}.row button{grid-row:1/3;font-weight:700;color:#007eaf;padding:10px 0}.active button{color:#c23f35}.row a{font-weight:600;line-height:1.35}.row a:hover{color:#007eaf}.length{font-size:14px;color:#555;font-variant-numeric:tabular-nums}.reset{color:#007eaf;text-decoration:underline;padding:6px 0}.empty{padding:22px 0}
    .map-scroll{align-self:center;min-width:0}.pan{display:none}
    @container(max-width:940px){.layout{display:block}.side{padding:0;contain:none}.rows{flex:auto;height:282px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start}.row{grid-template-columns:56px 1fr;padding:8px}.sort{padding:12px}.filters{gap:10px}select{padding-right:8px}}
    @container(max-width:660px){.filters h1{width:100%}.filters{font-size:15px}.rows{display:block}.sort{padding-inline:0}.map-scroll{overflow:auto}.island{min-width:660px}.hint{display:none}.pan{display:inline}}
  `];
  protected updated(){
    const viewport=this.renderRoot.querySelector<HTMLElement>('.map-scroll')!;
    if(viewport.scrollWidth<=viewport.clientWidth)return;
    const marker=this.renderRoot.querySelector<HTMLElement>('.island [aria-pressed=true]');
    if(marker)viewport.scrollLeft=marker.offsetLeft-viewport.clientWidth/2;
  }
  private select(name:string){
    this.selected=name;
    const panel=this.renderRoot.querySelector<HTMLElement>('.rows')!;
    const row=this.renderRoot.querySelector<HTMLElement>(`[data-course="${name}"]`)!;
    const gap=row.getBoundingClientRect().top-panel.getBoundingClientRect().top;
    if(gap<0||gap+row.offsetHeight>panel.clientHeight)panel.scrollTop+=gap-(panel.clientHeight-row.offsetHeight)/2;
  }
  private filter(e?:Event){
    const select=e?.target as HTMLSelectElement|undefined;
    if(!select||select.name==='level')this.level=select?.value??'';
    if(!select||select.name==='time')this.time=select?.value??'';
    this.selected=this.filteredCourses()[0]?.name??'';
    this.renderRoot.querySelector('.rows')!.scrollTop=0;
  }
  private filteredCourses(){return trails.filter(t=>(!this.time||t.time===this.time)&&(!this.level||t.level===this.level))}
  render(){
    const matches=this.filteredCourses();
    return html`<div class="filters"><h1>제주올레 길</h1>
      <label>난이도<select name="level" .value=${this.level} @change=${this.filter}><option value="">전체</option>${['하','중','상'].map(v=>html`<option>${v}</option>`)}</select></label>
      <label>소요시간<select name="time" .value=${this.time} @change=${this.filter}><option value="">전체</option>${times.map(v=>html`<option>${v}</option>`)}</select></label>
      ${this.level||this.time?html`<button class="reset" @click=${()=>this.filter()}>전체 보기</button>`:nothing}</div>
      <div class="layout"><div class="map-scroll"><div class="island" role="group" aria-label="제주올레 코스 지도"><img alt="" src=${main.island}><div class="label">${main.heading}<strong>${main.total}</strong></div>
        ${trails.map(t=>html`<button style="left:${t.x/11}%;top:${t.y/7}%" ?disabled=${!matches.includes(t)} aria-label="${t.name} ${t.title}" aria-pressed=${t.name===this.selected} @click=${()=>this.select(t.name)}>${t.name}</button>`)}</div></div>
        <section class="side"><div class="sort"><b role="status">${matches.length}개 코스</b><span class="hint">지도에서 번호를 고르세요</span><span class="pan">지도를 좌우로 밀어 보세요</span></div>
        <div class="rows" aria-label="코스별 거리와 시간" role="region">${matches.length?matches.map(t=>html`<div class="row ${t.name===this.selected?'active':''}" data-course=${t.name}>
          <button aria-label="${t.name} 지도에서 보기" aria-pressed=${t.name===this.selected} @click=${()=>this.select(t.name)}>${t.name}</button>
          <div>${t.links.map((r,i)=>html`${i?' · ':nothing}<a href=${r.url} target="_blank" rel="noopener noreferrer" aria-label="${r.title} ${t.title}">${i?'B':t.title+(t.links.length>1?' A':'')}</a>`)}</div>
          <span class="length">${t.distance}　${t.time}　난이도 ${t.level}${t.links.length>1?' (A 기준)':''}</span></div>`):html`<p class="empty">조건에 맞는 코스가 없습니다. 난이도나 소요시간을 바꿔 보세요.</p>`}</div></section>
      </div>`;
  }
}
class Activities extends LitElement{
  static styles=[common,css`gyol-outdoors-notice{margin-top:20px}gyol-outdoors-gallery{margin:26px auto 0}`];
  render(){return html`<gyol-outdoors-header></gyol-outdoors-header><main class="inner"><gyol-outdoors-notice></gyol-outdoors-notice><gyol-outdoors-map></gyol-outdoors-map><gyol-outdoors-gallery banner></gyol-outdoors-gallery></main>`}
}
class Difficulty extends LitElement{
  static styles=[common,css`:host{display:inline-block;color:#0086b9;font:inherit}span{letter-spacing:0}`];
  render(){return html`<span role="img" aria-label="난이도 중, 세 단계 중 두 번째">${info.stats[2]}</span>`}
}
class MapLink extends LitElement{
  static properties={end:{type:Boolean},naver:{type:Boolean}};
  declare end:boolean;
  declare naver:boolean;
  static styles=[common,css`:host{display:inline-block}a{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:600;white-space:nowrap}img{width:32px}`];
  render(){
    const name=this.naver?'네이버맵':'다음/카카오맵';
    return html`<a href=${mapUrls[(this.end?2:0)+(this.naver?1:0)]} target="_blank" rel="noopener noreferrer" aria-label="${this.end?'종점':'시작점'} 찾아가기 · ${name}"><img src=${this.naver?info.naver:info.kakao} alt="">${name}</a>`;
  }
}
class Passport extends LitElement{
  static styles=[common,css`:host{display:inline-flex;align-items:center;gap:4px;color:#007fae;font-size:15px;vertical-align:middle}img{width:24px}`];
  render(){return html`<img src=${info.passport} alt="">패스포트 할인`}
}
class Businesses extends LitElement{
  static properties={food:{type:Boolean}};
  declare food:boolean;
  static styles=[common,css`
    table{border-collapse:collapse;width:100%;font-size:16px;text-align:left}th,td{padding:12px 8px;border-bottom:1px solid #ddd}thead{background:#f0faff}tbody th{font-weight:500}gyol-outdoors-passport{margin:4px 0 4px 10px}
  `];
  render(){return html`<table aria-label=${this.food?'주변 식당':'주변 숙박'}><thead><tr><th scope="col">업체명</th><th scope="col">주소</th></tr></thead><tbody>${info.businesses[this.food?1:0].map(b=>html`<tr><th scope="row">${b.name}${b.discount?html`<gyol-outdoors-passport></gyol-outdoors-passport>`:nothing}</th><td>${b.address}</td></tr>`)}</tbody></table>`}
}
const tabs=['주변 관광지','주변 숙박 안내','주변 식당 안내'];
class Nearby extends LitElement{
  static properties={index:{state:true}};
  declare index:number;
  constructor(){super();this.index=0}
  static styles=[common,css`
    :host{container-type:inline-size}[role=tablist]{display:flex;gap:clamp(12px,4cqw,50px);border-bottom:1px solid #bbb;margin-bottom:18px}button{padding:8px 0;font-size:clamp(15px,3cqw,21px);font-weight:600;border-bottom:3px solid transparent}button[aria-selected=true]{border-color:#08b2f5;color:#007ead}
    .sights{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(216px,100%),1fr));gap:22px}img{width:100%;aspect-ratio:1.55;object-fit:cover}h3{font-size:19px;margin:12px 0 6px}p{font-size:15px;color:#444}
  `];
  private move(e:KeyboardEvent){
    const keys:Record<string,number>={ArrowRight:(this.index+1)%tabs.length,ArrowLeft:(this.index+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1};
    if(!(e.key in keys))return;
    e.preventDefault();this.index=keys[e.key];this.renderRoot.querySelectorAll('button')[this.index].focus();
  }
  render(){return html`<div role="tablist" aria-label="주변 정보" @keydown=${this.move}>${tabs.map((t,i)=>html`<button id="tab${i}" role="tab" aria-selected=${this.index===i} tabindex=${this.index===i?0:-1} aria-controls="nearby" @click=${()=>this.index=i}>${t}</button>`)}</div>
    <div id="nearby" role="tabpanel" aria-labelledby="tab${this.index}" tabindex="0">${this.index?html`<gyol-outdoors-businesses ?food=${this.index===2}></gyol-outdoors-businesses>`:html`<div class="sights">${info.sights.map(s=>html`<article><img src=${s.img} alt=""><h3>${s.title}</h3><p>${s.text}</p></article>`)}</div>`}</div>`}
}
const stops=['시흥리 버스정류장','말미오름','알오름 정상','종달리 옛 소금밭','목화휴게소','성산갑문 입구','터진목 4·3 유적지','광치기 해변'];
const km=[0,1.8,2.8,6.5,8.1,11.1,14.5,15.1];
class Activity extends LitElement{
  static properties={start:{state:true},end:{state:true}};
  declare start:number;
  declare end:number;
  constructor(){super();this.start=0;this.end=stops.length-1}
  static styles=[common,css`
    :host{container-type:inline-size}.title{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:26px 0 18px}h1{font-size:clamp(24px,2.6cqw,36px)}h1 span{color:#007eaf;margin-right:14px}
    .overview,.extras{display:grid;grid-template-columns:minmax(0,2fr) minmax(370px,1fr);gap:clamp(18px,2.4cqw,36px)}.map{position:relative;align-self:start;border:1px solid #ccc;border-radius:14px;overflow:hidden}.map img:first-child{width:100%}.mini,.key{position:absolute;right:0}.mini{top:0;width:18%}.key{bottom:0;width:18%}
    .stats{display:grid;grid-template-columns:repeat(3,1fr);background:#f0faff;text-align:center;padding:14px 0}.stats div+div{border-left:1px solid #cadddf}.stats dt{font-size:15px}.stats dd{color:#007eaf;font-weight:700;font-size:22px}
    .access{display:grid;align-content:space-between;gap:14px}.access section{border-bottom:1px solid #ddd;padding-bottom:10px}.access h2{font-size:19px}.access h2 span{margin-left:8px;font-weight:500;color:#555;font-size:16px}.apps{display:flex;gap:22px;margin-top:4px;flex-wrap:wrap}.accessible p{margin-top:4px}.accessible b{color:#007eaf}
    .plan{margin-top:24px;padding-top:18px;border-top:1px solid #ccc}.segments{display:flex;align-items:center;gap:10px 24px;flex-wrap:wrap}.segments label{font-weight:600}select{margin-left:10px;min-height:42px;padding:0 15px;border:1px solid #aaa;font-weight:400}output{font-size:21px;font-weight:bold;color:#007eaf}.segments button{color:#007eaf;text-decoration:underline;padding:6px 0}
    .pan{display:none}@container(max-width:670px){.pan{display:block;color:#555;font-size:14px;text-align:right;margin-top:-8px}}
    .route{margin:12px auto 0;width:min(100%,1000px)}.mobile{display:none}.extras{grid-template-columns:1.12fr 1fr;margin-top:18px;border-top:1px solid #ccc;padding-top:24px}.extras p{line-height:1.75;color:#444}.extras h2{margin:22px 0 12px}.extras h2:first-child{margin-top:0}.center{white-space:pre-line}.level{width:min(100%,480px)}gyol-outdoors-nearby{margin:34px 0}
    @container(max-width:1110px){.overview{grid-template-columns:minmax(0,1fr) 328px;gap:16px}.stats{padding:8px 0}.stats dd{font-size:18px}.access{gap:10px}.access h2{font-size:17px}.access section{padding-bottom:6px}.accessible{font-size:15px}.extras{grid-template-columns:1fr 1fr}.segments{gap:10px 14px}}
    @container(max-width:950px){.overview{display:flex;flex-direction:column}.map{width:100%}.access{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.stats,.accessible{grid-column:1/-1}.stats dd{font-size:21px}.segments h2{width:100%}.extras{display:block}.extras section+section{margin-top:20px}}
    @container(max-width:670px){.access{display:flex;flex-direction:column}.segments{display:grid;grid-template-columns:1fr auto}.segments h2,.segments label{grid-column:1/-1}select{width:calc(100% - 70px)}.route{display:none}.mobile{display:block;margin-top:20px;width:100%}.map{overflow:auto}.map div{position:relative;min-width:660px}.title{margin:18px 0 10px}.apps{gap:12px}}
  `];
  private stopSelect(start:boolean){
    return html`<label>${start?'출발':'도착'}<select .value=${String(start?this.start:this.end)} @change=${(e:Event)=>{const i=Number((e.target as HTMLSelectElement).value);if(start)this.start=i;else this.end=i}}>${stops.map((s,i)=>html`<option value=${i} ?disabled=${start?i>=this.end:i<=this.start} .selected=${i===(start?this.start:this.end)}>${s}</option>`)}</select></label>`;
  }
  render(){return html`<gyol-outdoors-header></gyol-outdoors-header><main class="inner">
    <div class="title"><h1><span>01코스</span>시흥 - 광치기 올레</h1><gyol-outdoors-routes overlay></gyol-outdoors-routes></div>
    <div class="overview"><div class="map" role="region" aria-label="1코스 지도" tabindex="0"><div><img src=${info.map} alt="말미오름과 종달리 옛 소금밭을 거쳐 광치기 해변까지 이어지는 길"><img class="mini" src=${info.mini} alt="제주 동쪽"><img class="key" src=${info.key} alt="파랑: 걷는 길, 주황: 휠체어 구간"></div></div>
      <p class="pan">지도는 좌우로 밀어 볼 수 있습니다.</p>
      <div class="access"><dl class="stats">${['총 길이','소요시간','난이도'].map((k,i)=>html`<div><dt>${k}</dt><dd>${i===2?html`<gyol-outdoors-difficulty></gyol-outdoors-difficulty>`:info.stats[i]}</dd></div>`)}</dl>
      ${[false,true].map(end=>html`<section><h2>${end?'종점':'시작점'} 찾아가기<span>${end?'광치기 해변':'시흥리 버스정류장 부근'}</span></h2><div class="apps"><gyol-outdoors-map-link ?end=${end}></gyol-outdoors-map-link><gyol-outdoors-map-link ?end=${end} naver></gyol-outdoors-map-link></div></section>`)}
      <section class="accessible"><h2>휠체어 가능 구간</h2><p><b>${info.wheel[1]}</b></p><p>시작점　${info.wheel[2]}</p></section></div>
    </div>
    <section class="plan"><div class="segments"><h2>구간 거리</h2>${this.stopSelect(true)}${this.stopSelect(false)}<output>${(km[this.end]-km[this.start]).toFixed(1)}km</output>
      <button @click=${()=>{this.start=3;this.end=5}}>휠체어 구간</button><button @click=${()=>{this.start=0;this.end=stops.length-1}}>전체 코스</button></div>
      <img class="route" src=${info.line} alt="시흥리 버스정류장에서 약 150m 이동 후 시작, 말미오름 1.8km, 알오름 정상 2.8km, 종달리 옛 소금밭 6.5km, 목화휴게소 8.1km, 성산갑문 입구 11.1km, 터진목 4·3 유적지 14.5km, 광치기 해변 15.1km"><img class="mobile" src=${info.mobileLine} alt="시흥리 버스정류장 부근부터 광치기 해변까지 15.1km의 코스 경로">
    </section>
    <div class="extras"><section><h2>코스 소개</h2><p>${info.intro}</p><h2>공식 안내소 · ${info.center[0]}</h2><p class="center">${info.center[1]}</p><h2>휠체어 구간 안내 · <gyol-outdoors-difficulty></gyol-outdoors-difficulty></h2><p>${info.wheelText}</p><h2>식사</h2><p>${info.tip}</p></section>
      <section><h2>올레길 포토 갤러리</h2><gyol-outdoors-gallery></gyol-outdoors-gallery><h2>고도안내</h2><img class="level" src=${info.elevation} alt="코스 초반 말미오름과 알오름을 넘은 뒤 해안도로로 이어지는 고도 그래프"></section></div>
    <gyol-outdoors-nearby></gyol-outdoors-nearby>
  </main>`}
}
customElements.define('gyol-outdoors-language',Language);
customElements.define('gyol-outdoors-header',Header);
customElements.define('gyol-outdoors-notice',Notice);
customElements.define('gyol-outdoors-gallery',Gallery);
customElements.define('gyol-outdoors-routes',Routes);
customElements.define('gyol-outdoors-map',CourseMap);
customElements.define('gyol-outdoors-map-link',MapLink);
customElements.define('gyol-outdoors-difficulty',Difficulty);
customElements.define('gyol-outdoors-passport',Passport);
customElements.define('gyol-outdoors-businesses',Businesses);
customElements.define('gyol-outdoors-nearby',Nearby);
customElements.define('gyol-activities',Activities);
customElements.define('gyol-activity',Activity);
