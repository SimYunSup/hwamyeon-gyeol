import {LitElement,css,html,nothing,render,unsafeCSS,type TemplateResult} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {modal,toggleSwitch} from '../system/index.ts';
import styles from '../system/styles.css';
import data from './cinema-data.json' with {type:'json'};

const site='https://www.megabox.co.kr';
const {movies,movieNo,info,stills,trailer}=data;
type Film=typeof movies[number];
const film=movies.find(m=>m.no===movieNo)!;
const art:Record<string,string>=data.art;
const detailUrl=(m:Film)=>`${site}/movie-detail?rpstMovieNo=${m.no}`;
const link=(href:string,text:string)=>html`<a href=${href} target="_blank" rel="noopener noreferrer">${text}</a>`;
const common=[unsafeCSS(styles),css`
  :host{display:block;min-width:0;container-type:inline-size;color-scheme:light;text-align:left}
  :host([hidden]){display:none}
  .ds-root{--ds-brand:#503396;--ds-ink:#222;--ds-canvas:white;--ds-button-radius:4px;font:15px/1.5 var(--ds-font);word-break:keep-all;overflow-wrap:anywhere}
  button,input{font:inherit;color:inherit}
  button{cursor:pointer;border:0;background:none;padding:0}
  button:hover{filter:brightness(.9)}
  a{color:inherit;text-decoration:none}
  a:hover{text-decoration:underline;text-underline-offset:4px}
  img{display:block;max-width:100%}
  .inner{max-width:1100px;margin:auto}
  .ds-dialog{zoom:calc(1 / var(--zoom,1));max-width:94vw;max-height:90dvh;overflow:auto;text-align:left}
  .ds-dialog a{color:#503396;text-decoration:underline}
  .ds-dialog img{margin:auto;max-height:50dvh}
  .nav{display:flex;margin:0 auto 32px}
  .nav>*{flex:1;display:grid;place-items:center;min-height:44px;color:#404040;text-align:center;border:1px solid #ddd;border-bottom-color:var(--ds-brand);font-size:16px}
  .nav>*+*{margin-left:-1px}
  .nav [aria-current]{border-color:var(--ds-brand);color:var(--ds-brand);border-bottom-color:transparent;position:relative;font-weight:600}
  @container(max-width:660px){.nav>*{font-size:13px}.nav{margin-bottom:16px}}
`];
function popup(event:Event,title:string,body:TemplateResult){
  const content=document.createElement('div');render(body,content);
  const dialog=modal({id:'cinema-info',title,content});
  (event.currentTarget as HTMLElement).closest('.ds-root')!.append(dialog);
  dialog.onclose=()=>dialog.remove();dialog.showModal();
}
class CinemaHeader extends LitElement{
  static styles=[common,css`
    header{border-bottom:1px solid #351f67}
    nav{display:flex;align-items:center;justify-content:space-around;gap:8px;padding:17px 0;font-size:17px;font-weight:600}
    img{width:140px}
    @container(max-width:620px){nav{font-size:13px;gap:4px;flex-wrap:wrap;padding:9px 0}nav a:nth-child(4){order:-1;width:100%}img{width:103px;margin:auto}}
  `];
  render(){return html`<header class="ds-root"><nav class="inner" aria-label="메가박스">
    ${link(site+'/movie','영화')}${link(site+'/booking','예매')}${link(site+'/theater/list','극장')}
    <a href=${site} target="_blank" rel="noopener noreferrer"><img src=${art[data.logo]} alt="MEGABOX MEET PLAY SHARE"></a>
    ${link(site+'/event','이벤트')}${link(site+'/store','스토어')}${link(site+'/benefit/membership','혜택')}
  </nav></header>`}
}
class CinemaActions extends LitElement{
  static properties={movie:{attribute:false},liked:{state:true},hero:{type:Boolean}};
  declare movie:Film;declare liked:boolean;declare hero:boolean;
  constructor(){super();this.movie=film;this.liked=false;this.hero=false}
  static styles=[common,css`
    .actions{display:flex;gap:4px;font-size:14px}
    button{flex:1;display:flex;justify-content:center;align-items:center;min-height:44px;border-radius:4px;color:white;background:var(--ds-brand)}
    .like{flex:0 0 31%;color:#503396;border:1px solid #ccc;background:white;gap:4px;min-width:64px}
    .like span{font-size:20px}.like[aria-pressed=true]{color:#c51256;border-color:currentColor}
    .hero{gap:0}.hero button{background:#329eb1;font-size:18px;border-radius:4px 0 0 4px}.hero button+button{background:#046477;border-radius:0 4px 4px 0}
    img{max-width:80%;max-height:25px}
  `];
  render(){
    const m=this.movie;
    const reserve=(e:Event,dolby=false)=>popup(e,dolby?'Dolby Cinema 예매':'영화 예매',html`<strong>${m.title}</strong><p>개봉일 ${m.date}</p>
      <p>상영관과 예매 가능 시간은 메가박스에서 확인하세요. 이 화면에서는 좌석을 예약하지 않습니다.</p>${link(detailUrl(m),'메가박스에서 영화 보기 ↗')}`);
    return html`<div class="ds-root actions ${this.hero?'hero':''}">
      ${this.hero?nothing:html`<button class="like" aria-pressed=${this.liked} aria-label="${m.title} 보고싶어 ${m.likes}" @click=${()=>this.liked=!this.liked}><span>${this.liked?'♥':'♡'}</span>${m.likes}</button>`}
      <button @click=${(e:Event)=>reserve(e)}>예매</button>${m.dolby?html`<button @click=${(e:Event)=>reserve(e,true)}><img src=${art[data.dolby]} alt="Dolby Cinema 예매"></button>`:nothing}
    </div>`;
  }
}
class CinemaCard extends LitElement{
  static properties={movie:{attribute:false}};
  declare movie:Film;
  constructor(){super();this.movie=film}
  static styles=[common,css`
    :host{width:100%;max-width:290px}
    article{height:100%;display:flex;flex-direction:column}
    .poster{display:block;position:relative;width:100%;border-radius:8px;overflow:hidden;color:white;text-align:left}
    .poster>img:first-child{width:100%;aspect-ratio:230/331;object-fit:cover}
    .rank{position:absolute;inset:0;padding:4px 12px;font:italic 34px/1.35 Georgia;text-shadow:1px 1px 4px black;background:linear-gradient(#0004,transparent 32%)}
    .only{position:absolute;top:0;right:0;width:18%}
    .summary{position:absolute;inset:0;background:#000d;padding:16px;opacity:0;display:flex;flex-direction:column;justify-content:space-between;gap:12px}
    .summary span{overflow:hidden;white-space:pre-line}.summary b{border-top:1px solid #fff6;padding-top:10px;color:#9aedfc}
    .poster:is(:hover,:focus-visible) .summary{opacity:1}
    h3{display:flex;align-items:start;gap:7px;font-size:18px;line-height:24px;min-height:52px;flex:1;margin:14px 0 8px;font-weight:600}
    h3 img{width:23px}
    .rate{display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;font-size:14px;margin-bottom:9px}
    .rate b{font-size:16px;color:#503396}
    @container(max-width:210px){h3{font-size:15px;line-height:21px;gap:4px}h3 img{width:18px}.rate{font-size:13px;display:grid}.summary{padding:8px;font-size:13px}}
  `];
  render(){
    const m=this.movie;
    return html`<article class="ds-root"><button class="poster" aria-label="${m.title} 줄거리 보기" @click=${(e:Event)=>popup(e,m.title,html`<p style="white-space:pre-line">${m.summary}</p>${link(detailUrl(m),'메가박스 상세정보 ↗')}`)}>
      <img src=${art[m.poster]} alt=""><span class="rank">${m.rank}</span>${m.only?html`<img class="only" src=${art[data.only]} alt="MEGA ONLY">`:nothing}
      <span class="summary"><span>${m.summary}</span><b>${m.score?'관람평 '+m.score+'점':'줄거리 보기'}</b></span>
    </button><h3><img src=${art[m.badge]} alt=${m.age==='ALL'?'전체 관람가':m.age+'세 이상 관람가'}>${link(detailUrl(m),m.title)}</h3>
    <div class="rate"><b>${m.rate}</b>개봉일 ${m.date}</div><gyol-cinema-actions .movie=${m}></gyol-cinema-actions></article>`;
  }
}
class Movies extends LitElement{
  static properties={released:{state:true},query:{state:true}};
  declare released:boolean;declare query:string;
  private filter=toggleSwitch('개봉작만',false,checked=>this.released=checked);
  constructor(){super();this.released=false;this.query=''}
  static styles=[common,css`
    h2{font-size:28px;font-weight:500;margin:30px 0 20px}
    .tools{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:0 0 16px}
    input{border:1px solid #bbb;border-radius:4px;height:40px;width:min(230px,100%);margin-left:auto;padding:0 12px}
    .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:38px clamp(14px,4cqw,60px)}
    footer{margin:24px 0;font-size:13px;color:#666}
    @container(max-width:900px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @container(max-width:650px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.tools{gap:6px;font-size:13px}input{width:100%}h2{margin:16px 0;font-size:24px}.nav{display:grid;grid-template-columns:repeat(3,1fr)}}
    @container(max-width:380px){.grid{grid-template-columns:1fr;justify-items:center}}
  `];
  render(){
    const query=this.query.trim().toLowerCase();
    const matches=movies.filter(m=>(!this.released||m.date<=data.date)&&m.title.toLowerCase().includes(query));
    return html`<gyol-cinema-header></gyol-cinema-header><section class="ds-root inner"><h2>전체영화</h2>
      <nav class="nav" aria-label="영화 분류">${data.tabs.map((tab,i)=>i?link(tab.url,tab.text):html`<span aria-current="page">${tab.text}</span>`)}</nav>
      <div class="tools">${this.filter}<span role="status">${matches.length}개의 영화가 검색되었습니다.</span>
      <input type="search" placeholder="영화명 검색" aria-label="영화명 검색" @input=${(e:Event)=>this.query=(e.target as HTMLInputElement).value}></div>
      <div class="grid">${repeat(matches,m=>m.no,m=>html`<gyol-cinema-card .movie=${m}></gyol-cinema-card>`)}</div>
      ${matches.length?nothing:html`<p>상위 ${movies.length}편에 해당하는 영화가 없습니다. 영화명이나 개봉 조건을 바꿔 보세요.</p>`}
      <footer>${data.date} 기준 박스오피스 상위 ${movies.length}편 · 보고싶어는 미리보기에만 표시됩니다. ${link(site+'/movie','전체 목록 ↗')}</footer>
    </section>`;
  }
}
class CinemaSlide extends LitElement{
  static properties={index:{type:Number}};
  declare index:number;
  static styles=css`:host,img{display:block;width:100%}img{border-radius:8px}`;
  render(){
    const movie=movies[this.index];
    return html`<img src=${art[movie.poster]} alt=${movie.title}>`;
  }
}
class CinemaStills extends LitElement{
  static properties={index:{state:true}};
  declare index:number;
  constructor(){super();this.index=0}
  static styles=[common,css`
    figure{margin:0;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;background:#14131a;color:white;padding:8px;border-radius:8px}
    button{min-height:44px;min-width:44px;font-size:28px}
    img{width:100%;height:clamp(150px,52cqw,340px);object-fit:contain}
    figcaption{grid-column:1/-1;text-align:center}
    .thumbnails{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin-top:8px}
    .thumbnails button{min-width:0;border:3px solid transparent}.thumbnails [aria-current]{border-color:#00869b}
    .thumbnails img{height:clamp(44px,10cqw,94px);object-fit:cover}
  `];
  render(){return html`<section class="ds-root" aria-label="${film.title} 스틸컷"><figure>
    <button aria-label="이전 스틸컷" @click=${()=>this.index=(this.index+stills.length-1)%stills.length}>‹</button>
    <img src=${art[stills[this.index]]} alt="${film.title} 스틸컷 ${this.index+1}">
    <button aria-label="다음 스틸컷" @click=${()=>this.index=(this.index+1)%stills.length}>›</button>
    <figcaption aria-live="polite">${this.index+1} / ${stills.length}</figcaption></figure>
    <div class="thumbnails">${stills.map((src,i)=>html`<button aria-current=${this.index===i?'true':nothing} @click=${()=>this.index=i}><img src=${art[src]} alt="스틸컷 ${i+1} 보기"></button>`)}</div></section>`}
}
class Movie extends LitElement{
  static properties={tab:{state:true},expanded:{state:true},liked:{state:true}};
  declare tab:number;declare expanded:boolean;declare liked:boolean;
  constructor(){super();this.tab=0;this.expanded=false;this.liked=false}
  static styles=[common,css`
    .hero{background:#111 center/cover no-repeat;color:white;margin-bottom:40px}
    .hero .inner{display:grid;grid-template-columns:1fr 260px;gap:24px;padding:44px 0}
    .hero main{display:flex;align-items:start;flex-direction:column;padding:10px 0}
    .day{font-size:16px;line-height:30px;padding:0 12px;background:#503396}
    h2{font-size:clamp(24px,4cqw,44px);font-weight:500;letter-spacing:-.04em;margin:10px 0 0}
    .english{font-size:20px}
    .buttons,.formats,.stats{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
    .buttons button{height:44px;border:1px solid #aaa;border-radius:4px;min-width:96px;background:#0004}
    .buttons [aria-pressed=true]{background:#7e2749}
    .formats img{height:24px}
    .stats{margin-top:auto;padding-top:28px;gap:32px}.stats b{display:block;font-size:23px;font-weight:500}
    .cover{position:relative;margin-bottom:10px}.cover img:first-child{width:100%;border-radius:8px}.cover img+img{position:absolute;bottom:12px;right:12px;width:28px}
    h3{font-size:clamp(20px,2.5cqw,28px);font-weight:500;margin:0 0 14px}
    .story{white-space:pre-line}.short{max-height:90px;overflow:hidden}
    .more{width:100%;height:44px;background:#f5f3fa;color:#503396;font-weight:600;margin:24px 0 18px}
    .credits{font-size:16px;line-height:26px}.facts{display:flex;flex-wrap:wrap;gap:8px 22px;background:#f5f3fa;border-left:4px solid #503396;padding:8px 12px;margin:12px 0}
    .trailer{display:flex;align-items:center;gap:16px;margin:0 0 24px;color:#503396}.trailer img{width:38%;max-width:240px}
    footer{font-size:13px;color:#666;margin:24px 0}
    @container(max-width:1140px){.hero .inner{padding:32px 4%}}
    @container(max-width:740px){.hero .inner{grid-template-columns:1fr 36%;gap:12px;padding:22px 3%}.stats{gap:14px;font-size:13px}.stats b,.english{font-size:16px}.formats{gap:4px}.formats img{height:18px}.buttons button{min-width:74px;font-size:13px}.hero{margin-bottom:18px}.hero main{padding:0}}
    @container(max-width:490px){.hero .inner{grid-template-columns:1fr}.hero aside{width:190px;margin:auto}.stats{padding-top:16px}.credits{font-size:15px}}
  `];
  private panel(){
    if(this.tab===1)return html`<h3>아직 남겨진 관람평이 없어요.</h3><p>${data.date} 기준 전체 0건 · ${link(detailUrl(film),'메가박스에서 최신 관람평 확인 ↗')}</p>`;
    if(this.tab===2)return html`<a class="trailer" href=${trailer.url} target="_blank" rel="noopener noreferrer"><img src=${art[trailer.poster]} alt="">▶ ${trailer.title} ↗</a><h3>스틸컷</h3><gyol-cinema-stills></gyol-cinema-stills>`;
    const [headline,...story]=info.summary.split('\n');
    return html`<h3>${headline}</h3><div class="story ${this.expanded?'':'short'}">${story.join('\n')}</div>
      <button class="more" aria-expanded=${this.expanded} @click=${()=>this.expanded=!this.expanded}>${this.expanded?'접기 ∧':'더보기 ∨'}</button>
      <section class="credits">${info.credits[0]}<div class="facts">${info.credits.slice(1,-1).map(text=>html`<span>${text}</span>`)}</div>${info.credits.at(-1)}</section>`;
  }
  render(){return html`<gyol-cinema-header></gyol-cinema-header><article class="ds-root">
    <div class="hero" style="background-image:linear-gradient(90deg,#101010 0%,#10101099 45%,#10101099 60%,#101010 95%),url(${art[info.background]})">
      <div class="inner"><main><span class="day">${info.dday}</span><h2>${film.title}</h2><span class="english">${info.english}</span>
        <div class="buttons"><button aria-label="보고싶어 ${film.likes}" aria-pressed=${this.liked} @click=${()=>this.liked=!this.liked}>${this.liked?'♥':'♡'} ${film.likes}</button>
        <button @click=${(e:Event)=>popup(e,'영화 공유하기',html`<p>${film.title}</p><label>영화 주소 <input readonly style="width:100%" .value=${detailUrl(film)} @focus=${(ev:Event)=>(ev.target as HTMLInputElement).select()}></label><p>주소를 복사해 공유하세요.</p>`)}>공유하기</button></div>
        <div class="formats">${info.formats.map(f=>html`<img src=${art[f.src]} alt=${f.name}>`)}</div>
        <div class="stats"><div>예매율<b>${info.rate}</b></div><div>누적관객수<b>${info.audience}</b></div></div>
      </main><aside><div class="cover"><img src=${art[film.poster]} alt="${film.title} 포스터"><img src=${art[film.badge]} alt="${film.age}세 이상 관람가"></div><gyol-cinema-actions hero></gyol-cinema-actions></aside></div>
    </div><div class="inner"><nav class="nav" aria-label="영화 상세">${['주요정보','실관람평','예고편/스틸컷'].map((name,i)=>html`<button aria-current=${this.tab===i?'page':nothing} @click=${()=>this.tab=i}>${name}</button>`)}</nav>
    ${this.panel()}<footer>${data.date} 기준 · 보고싶어는 미리보기에만 표시됩니다. ${link(detailUrl(film),'메가박스에서 보기 ↗')}</footer></div>
  </article>`}
}
customElements.define('gyol-cinema-header',CinemaHeader);
customElements.define('gyol-cinema-actions',CinemaActions);
customElements.define('gyol-cinema-card',CinemaCard);
customElements.define('gyol-cinema-slide',CinemaSlide);
customElements.define('gyol-cinema-stills',CinemaStills);
customElements.define('gyol-movies',Movies);
customElements.define('gyol-movie',Movie);
