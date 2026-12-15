import {LitElement,css,html,nothing} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import data from './siff-data.json' with {type:'json'};

const {films,info,nav}=data;
const selected=films.find(f=>f.ko.title==='모종의 탐정')!;
type Film=typeof selected;
type Show=Film['ko']['shows'][number];
type Lang='ko'|'en';
const common=css`
  :host{display:block;--violet:#6f14ff;--ink:#401083;container-type:inline-size;font:16px/1.45 Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;letter-spacing:-.035em;word-break:keep-all;overflow-wrap:anywhere;color:#111}
  *{box-sizing:border-box}img{display:block;max-width:100%}p,h1,h2,h3,figure,dl,dd{margin:0}
  a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}
  button,input{font:inherit;letter-spacing:inherit;color:inherit;padding:0;border:0;background:none;border-radius:0}button{cursor:pointer}
  :focus-visible{outline:3px solid #0099c2;outline-offset:3px}a:focus-visible,button:focus-visible{box-shadow:0 0 0 3px white}
  .display{font-family:Impact,'Arial Narrow',Arial,sans-serif;letter-spacing:.005em;font-weight:400;line-height:1.15}
  .row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .skip{position:absolute;left:0;top:-200px;z-index:5;background:white;color:var(--violet);padding:10px}.skip:focus{top:0}
`;
const link=({url,name}:{url:string;name:string})=>html`<a href=${url} target="_blank" rel="noopener noreferrer">${name}</a>`;
class Language extends LitElement{
  static properties={code:{state:true}};
  declare code:Lang;
  constructor(){super();this.code='ko'}
  static styles=[common,css`
    :host{width:fit-content;container-type:normal}div{display:flex;align-items:center;gap:4px;color:#645279;font-size:15px;font-weight:bold}
    span{width:24px;border-top:1px solid #897c9d;position:relative}span:before{content:'';width:8px;height:8px;background:var(--violet);border-radius:50%;position:absolute;top:-4px;left:0}
    .en:before{left:auto;right:0}button{padding:8px 3px}button[aria-pressed=true]{color:var(--violet)}
  `];
  private choose(code:Lang){
    this.code=code;this.dispatchEvent(new CustomEvent('language',{detail:code,bubbles:true,composed:true}));
  }
  render(){return html`<div role="group" aria-label="프로그램 언어"><button aria-pressed=${this.code==='ko'} @click=${()=>this.choose('ko')}>KR</button><span class=${this.code}></span><button aria-pressed=${this.code==='en'} @click=${()=>this.choose('en')}>EN</button></div>`}
}
class SearchBar extends LitElement{
  static styles=[common,css`
    form{display:flex;align-items:center;color:var(--violet);border-bottom:2px solid;font-size:clamp(21px,5cqw,38px);font-weight:700}
    input{flex:1;min-width:0;padding:8px 0}input::placeholder{color:#6e6180}button{width:44px;height:44px;display:grid;place-items:center}
    img{width:24px;filter:brightness(0) saturate(100%) invert(20%) sepia(99%) saturate(7195%) hue-rotate(261deg)}
  `];
  render(){return html`<form role="search" method="get" action=${nav.action} target="_blank" rel="noopener noreferrer">
    <input required type="search" aria-label="검색어" name="s" placeholder="Search..." autocomplete="off" @input=${(e:Event)=>this.dispatchEvent(new CustomEvent('query',{detail:(e.target as HTMLInputElement).value}))}>
    <button aria-label="서울독립영화제 사이트에서 검색"><img src=${nav.search} alt=""></button></form>`}
}
class Search extends LitElement{
  static properties={query:{state:true}};
  declare query:string;
  constructor(){super();this.query=''}
  static styles=[common,css`
    :host{width:fit-content;container-type:normal}button{display:flex;align-items:center;gap:6px;background:black;color:white;padding:7px;font-size:18px}
    button img{width:17px;filter:invert(1)}dialog{width:min(94vw,1000px);border:0;inset:var(--frame-top,0px) 0 var(--frame-bottom,0px);margin:auto;max-height:calc(var(--frame-height,100vh) - 28px);padding:24px;color:var(--ink)}
    dialog::backdrop{background:#eee9fb99;backdrop-filter:blur(8px)}form{display:flex;justify-content:center;margin-top:20px}form button{justify-content:center;background:white;color:var(--violet);font-size:28px;border:2px solid;border-radius:50%;width:44px;height:44px}
    .results{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px}a{border:1px solid;padding:12px}a b{display:block;font-size:18px}a span{color:#111;font-size:14px}p{margin:14px 0}
  `];
  render(){
    const term=this.query.trim().toLowerCase();
    const matches=term?films.filter(({ko,en})=>[ko.title,en.title,ko.director,en.director].some(s=>s.toLowerCase().includes(term))):[];
    return html`<button class="display" aria-haspopup="dialog" @click=${()=>{
      this.renderRoot.querySelector('dialog')!.showModal();
      this.renderRoot.querySelector('gyol-siff-search-bar')!.shadowRoot!.querySelector('input')!.focus();
    }}>SEARCH<img src=${nav.search} alt=""></button>
    <dialog aria-label="사이트 검색" @keydown=${(e:KeyboardEvent)=>{
      if(e.key==='Escape'&&!e.isComposing){e.preventDefault();(e.currentTarget as HTMLDialogElement).close()}
    }}><gyol-siff-search-bar @query=${(e:CustomEvent<string>)=>this.query=e.detail}></gyol-siff-search-bar>
      <p role="status">본선 장편경쟁 ${term?`${matches.length}편 · `:''}작품명이나 감독을 입력하세요. Enter로 영화제 전체를 검색합니다.</p>
      <div class="results">${matches.map(f=>html`<a href=${f.url} target="_blank" rel="noopener noreferrer"><b>${f.ko.title}</b><span>${f.ko.director} / ${f.ko.year} / ${f.ko.runtime}</span></a>`)}</div>
      <form method="dialog"><button aria-label="검색 닫기">×</button></form>
    </dialog>`;
  }
}
class Header extends LitElement{
  static properties={menu:{state:true}};
  declare menu:string;
  constructor(){super();this.menu='프로그램'}
  static styles=[common,css`
    :host{position:relative;z-index:2}.bar{display:flex;align-items:center;gap:15px;background:black;color:white;padding:3px 15px;font-weight:700;flex-wrap:wrap}
    .bar b{margin-right:auto}.bar .display{font-size:18px}.social{gap:9px}.social img{height:18px;width:auto}.social a{display:block}
    .mast{padding:16px;display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.logo{width:min(33cqw,447px);flex:none}
    nav{display:flex;gap:1.5cqw;font-size:clamp(15px,1.55cqw,22px);color:#663aa1;font-weight:700;line-height:1.3;position:relative;padding-bottom:36px}
    .active{color:var(--violet)}.sub{display:none;position:absolute;right:0;top:32px;padding-top:6px;font-size:clamp(14px,1.23cqw,17px);gap:1.5cqw;flex-wrap:wrap;justify-content:flex-end}
    .item{display:flex;align-items:center}.active .sub{display:flex}
    @container(max-width:1000px){.bar{gap:9px;font-size:14px}.mast{padding-inline:6px}.bar .display{font-size:16px}nav{gap:1.2cqw}.logo{width:31cqw}}
    @container(max-width:840px){.bar b{width:100%}.bar{justify-content:space-between;padding:8px 12px 2px}.mast{display:block;padding-bottom:10px}.logo{display:block;width:min(390px,78cqw);margin:0 0 10px}nav{gap:6px 2.5cqw;flex-wrap:wrap;align-items:center;padding:0}.item{display:contents}.item .sub{position:static;order:3;flex-basis:100%;justify-content:flex-start;padding:0;gap:9px}}
    @container(max-width:420px){.bar{gap:4px}.bar b{font-size:12px}.social{gap:6px}.social img{height:14px}.bar .display{font-size:14px}nav{font-size:14px}}
  `];
  render(){return html`<header>
    <div class="bar"><b>${nav.event}　|　${nav.period}</b>
      <div class="row social">${nav.social.map(s=>html`<a href=${s.url} target="_blank" rel="noopener noreferrer"><img src=${s.icon} alt=${s.name}></a>`)}</div>
      <gyol-siff-search></gyol-siff-search>${nav.tools.map(t=>html`<span class="display">${link(t)}</span>`)}</div>
    <div class="mast"><a class="logo" href=${nav.action} target="_blank" rel="noopener noreferrer"><img src=${data.logo} alt=${nav.event}></a>
      <nav aria-label="서울독립영화제" @pointerleave=${(e:PointerEvent)=>{
        if(!(e.currentTarget as HTMLElement).matches(':focus-within'))this.menu='프로그램';
      }} @focusout=${(e:FocusEvent)=>{
        if(!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node|null))this.menu='프로그램';
      }}><gyol-siff-language></gyol-siff-language>
        ${nav.menu.map(entry=>html`<div class=${entry.name===this.menu?'item active':'item'} @pointerenter=${()=>this.menu=entry.name} @focusin=${()=>this.menu=entry.name}>
          ${link(entry)}${entry.children.length?html`<div class="sub">${entry.children.map(link)}</div>`:nothing}</div>`)}</nav></div>
  </header>`}
}
class TopButton extends LitElement{
  static styles=[common,css`:host{width:fit-content;container-type:normal}button{display:grid;place-items:center;width:44px;height:44px;background:var(--violet)}img{width:22px;transform:rotate(-90deg)}`];
  render(){return html`<button aria-label="맨 위로" @click=${()=>{
    const screen=(this.getRootNode() as ShadowRoot).host;
    const head=screen?.shadowRoot?.querySelector<HTMLElement>('gyol-siff-header');
    if(head){head.focus({preventScroll:true});head.scrollIntoView()}else window.scrollTo(0,0);
  }}><img src=${info.arrow} alt=""></button>`}
}
const footer=html`<footer>
  <div class="brand"><img src=${nav.footer} alt="SIFF">${nav.caption}</div>
  <div>${nav.address}<p>${nav.host}</p></div><div>T. ${link(nav.contact[0])}<br>E. ${link(nav.contact[1])}<p>${nav.hours}</p></div>
  <div>${nav.policies.map(policy=>html`<div>${link(policy)}</div>`)}<p>${nav.copyright}</p></div><gyol-siff-top></gyol-siff-top>
</footer>`;
const layout=css`
  footer{display:grid;grid-template-columns:.7fr 1.2fr 1.2fr 1fr auto;align-items:start;gap:24px;color:white;background:black;font-size:13px;padding:34px 20px;margin-top:60px;white-space:pre-line;line-height:1.55}
  footer p{margin-top:16px}.brand img{width:135px;margin-bottom:12px}.brand{font-weight:700}
  @container(max-width:960px){footer{grid-template-columns:1fr 1fr;gap:18px}}
  @container(max-width:550px){footer{grid-template-columns:1fr}}
`;
class Sections extends LitElement{
  static styles=[common,css`
    nav{padding:12px 16px;background:var(--violet);color:white;display:flex;gap:6px 1.55cqw;flex-wrap:wrap;font-size:clamp(14px,1.18cqw,18px);font-weight:bold}
    a[aria-current]{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px}a:hover{color:#fff1b2}
    @container(max-width:980px){nav{gap:9px 16px}}
  `];
  render(){return html`<nav aria-label="상영 섹션">${nav.sections.map(s=>html`<a href=${s.url} aria-current=${s.name==='본선 장편경쟁'?'page':nothing} target="_blank" rel="noopener noreferrer">${s.name}</a>`)}</nav>`}
}
class Badges extends LitElement{
  static properties={items:{attribute:false}};
  declare items:Show['badges'];
  constructor(){super();this.items=selected.ko.shows[0].badges}
  static styles=[common,css`
    :host{display:inline-flex;gap:3px;container-type:normal;vertical-align:middle}span{height:21px;min-width:21px;padding:0 3px;display:inline-grid;place-items:center;letter-spacing:0;font:bold 13px/1 Arial,sans-serif;border:1px solid #111;color:#111;background:white}
    .age{background:black;color:white}.event{background:var(--violet);border-color:var(--violet);color:white}
  `];
  render(){return this.items.map(b=>html`<span class=${b.kind} title=${b.meaning} role="img" aria-label=${`${b.label} · ${b.meaning}`}>${b.label}</span>`)}
}
class FilmLink extends LitElement{
  static properties={film:{attribute:false},code:{type:String}};
  declare film:Film;
  declare code:Lang;
  constructor(){super();this.film=films[0];this.code='ko'}
  static styles=[common,css`
    :host{max-width:490px}a{display:block}img{width:100%;aspect-ratio:1.9;object-fit:cover;border-radius:12px}h2{font-size:clamp(19px,6.45cqw,23px);line-height:1.25;letter-spacing:-.045em}
    .row{justify-content:space-between;gap:6px;margin:12px 0 4px}.meta{font-size:15px;color:#47424e;font-weight:600}a:hover{color:var(--violet);text-decoration:none}a:hover h2{text-decoration:underline;text-underline-offset:4px}strong{color:var(--violet);font-size:17px;font-weight:800}
  `];
  render(){
    const {title,runtime,director,year}=this.film[this.code];
    return html`<a href=${this.film.url} target="_blank" rel="noopener noreferrer"><img src=${this.film.still} alt=""><div class="row"><h2 class="film-title">${title}</h2><strong>${runtime}</strong></div><p class="meta">${director} / ${year}</p></a>`;
  }
}
class Program extends LitElement{
  static properties={code:{state:true},day:{state:true},gv:{state:true}};
  declare code:Lang;
  declare day:string;
  declare gv:boolean;
  constructor(){super();this.code='ko';this.day='';this.gv=false}
  static styles=[common,layout,css`
    main{padding:0 14px}.heading{margin:28px 0 22px;gap:16px}h1{color:var(--violet);font-size:clamp(26px,2.8cqw,42px);line-height:1.15;letter-spacing:-.065em}
    .count{font-weight:700;color:var(--ink);margin-right:auto;font-size:17px}.key{font-size:14px;gap:8px}
    .dates{display:grid;grid-template-columns:repeat(9,1fr);border-block:1px solid var(--violet);margin-bottom:24px}
    button{padding:10px 4px;line-height:1.35;color:var(--ink);font-weight:bold;min-height:43px}button[aria-pressed=true]{color:white;background:var(--violet)}button:hover{background:var(--ink);color:white}
    .gv{border:1px solid var(--violet);padding:8px 16px;border-radius:24px;font-size:15px}.dates small{margin-left:6px;font-size:13px;font-weight:400}
    .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:36px 20px}.empty{padding:50px 12px;text-align:center;font-size:18px}.empty button{display:block;margin:10px auto;text-decoration:underline}
    .shows{border-top:1px solid #b9adcd;margin-top:12px;padding-top:4px;font-variant-numeric:tabular-nums}
    .shows a{display:grid;grid-template-columns:1fr 1.45fr auto;align-items:center;gap:6px;min-height:32px;font-weight:bold;font-size:14px;white-space:nowrap}.shows a:hover{color:var(--violet)}.shows time{color:#4a4058;font-weight:500}
    @container(max-width:1210px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}.dates small{display:block;margin:2px 0 0}}
    @container(max-width:900px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dates{font-size:14px}.heading{gap:12px}.key{font-size:13px}main{padding:0 4px}}
    @container(max-width:690px){.dates{grid-template-columns:repeat(5,1fr)}.dates button{font-size:14px}.key{order:3;flex-basis:100%}.grid{gap:24px 14px}.shows a{font-size:13px;grid-template-columns:auto 1fr}.shows time{text-align:right}.shows gyol-siff-badges{grid-column:1/-1;margin-bottom:6px}}
    @container(max-width:515px){.grid{grid-template-columns:1fr}.shows a{grid-template-columns:1fr 1.25fr auto;font-size:14px}.shows time{text-align:left}.shows gyol-siff-badges{grid-column:auto;margin:0}.gv{padding:6px 10px}.heading{margin-block:18px}.dates{grid-template-columns:repeat(3,1fr)}}
  `];
  render(){
    const en=this.code==='en';
    const dates=new Map<string,{date:string;count:number}>();
    const entries=[];let total=0;
    for(const film of films){
      const shows=[];
      for(const show of film[this.code].shows){
        const date=dates.get(show.url)??{date:show.date,count:0};
        dates.set(show.url,date);
        if(this.gv&&!show.badges.some(b=>b.kind==='event'))continue;
        date.count++;
        if(!this.day||this.day===show.url)shows.push(show);
      }
      if(shows.length){entries.push({film,shows});total+=shows.length}
    }
    if(this.day)entries.sort((a,b)=>a.shows[0].time.localeCompare(b.shows[0].time));
    return html`<button class="skip" @click=${()=>this.renderRoot.querySelector('main')!.focus()}>컨텐츠로 건너뛰기</button>
      <gyol-siff-header tabindex="-1" @language=${(e:CustomEvent<Lang>)=>this.code=e.detail}></gyol-siff-header>
      <gyol-siff-sections></gyol-siff-sections>
      <main lang=${this.code} tabindex="-1">
        <div class="row heading"><h1>${en?'Feature Competition':'본선 장편경쟁'}</h1>
          <span class="count" role="status">${en?`${entries.length} films / ${total} screenings`:`${entries.length}편 · ${total}회 상영`}</span>
          <div class="row key"><gyol-siff-badges .items=${selected[this.code].shows[0].badges.slice(0,1)}></gyol-siff-badges>${selected[this.code].shows[0].badges[0].meaning}</div>
          <button class="gv" aria-pressed=${this.gv} @click=${()=>this.gv=!this.gv}>${en?'GV only':'GV만 보기'}</button></div>
        <div class="dates" role="group" aria-label=${en?'Screening date':'상영일'}>
          <button aria-pressed=${!this.day} @click=${()=>this.day=''}>${en?'All dates':'전체 날짜'}</button>
          ${[...dates].sort(([a],[b])=>a.localeCompare(b)).map(([url,{date,count}])=>html`<button aria-pressed=${this.day===url} @click=${()=>this.day=url}>${date}<small>${count}${en?'':'편'}</small></button>`)}
        </div>
        ${!entries.length?html`<p class="empty">${en?'There are no guest visits on this date.':'선택한 날짜에는 GV가 없습니다.'}<button @click=${()=>this.gv=false}>${en?'See all screenings on this date':'이날의 모든 상영 보기'}</button></p>`:nothing}
        <div class="grid">${repeat(entries,e=>e.film.url,({film,shows})=>html`<article>
          <gyol-siff-film-link .film=${film} .code=${this.code}></gyol-siff-film-link>
          <div class="shows">${shows.map(s=>html`<a href=${s.url} target="_blank" rel="noopener noreferrer" aria-label=${`${film[this.code].title} ${s.date} ${s.time} ${s.venue} ${s.badges.map(b=>b.meaning).join(' ')}`}><span>${s.date}</span><time>${s.time}</time><gyol-siff-badges .items=${s.badges}></gyol-siff-badges></a>`)}</div>
        </article>`)}</div>
      </main>${footer}`;
  }
}
class Stills extends LitElement{
  static properties={index:{state:true}};
  declare index:number;
  private start=0;
  constructor(){super();this.index=0}
  static styles=[common,css`
    figure{background:var(--violet);color:white}img{width:100%;aspect-ratio:1.94;object-fit:contain;background:black;border-radius:12px}
    .strip{display:grid;grid-template-columns:44px repeat(5,1fr) 44px;gap:8px;margin-top:12px;align-items:center}
    .slide img{border-radius:5px;object-fit:cover;aspect-ratio:1.78}.slide{border:2px solid transparent;padding:2px;border-radius:8px}.slide:is([aria-pressed=true],:hover){border-color:white}
    .arrow{display:grid;place-items:center;background:black;height:44px}.arrow img{width:22px;height:auto;aspect-ratio:auto}.prev img{transform:rotate(180deg)}
    @container(max-width:500px){.strip{gap:2px;grid-template-columns:36px repeat(5,1fr) 36px}.slide{padding:1px}.arrow{height:36px}.slide img{aspect-ratio:1.25}}
  `];
  private move(step:number){this.index=(this.index+step+info.images.length)%info.images.length}
  render(){const current=info.images[this.index];return html`<figure aria-label="모종의 탐정 스틸컷" @keydown=${(e:KeyboardEvent)=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.move(e.key==='ArrowLeft'?-1:1);this.renderRoot.querySelectorAll<HTMLButtonElement>('.slide')[this.index].focus()}
  }}>
    <div aria-live="polite"><img src=${current.src} alt=${current.alt} @touchstart=${(e:TouchEvent)=>this.start=e.touches[0].clientX} @touchend=${(e:TouchEvent)=>{const dx=e.changedTouches[0].clientX-this.start;if(Math.abs(dx)>48)this.move(dx<0?1:-1)}}></div>
    <div class="strip"><button class="arrow prev" aria-label="이전 사진" @click=${()=>this.move(-1)}><img src=${info.arrow} alt=""></button>
      ${info.images.map((img,i)=>html`<button class="slide" aria-pressed=${i===this.index} @click=${()=>this.index=i}><img src=${img.src} alt=${img.alt}></button>`)}
      <button class="arrow" aria-label="다음 사진" @click=${()=>this.move(1)}><img src=${info.arrow} alt=""></button></div>
  </figure>`}
}
class Screening extends LitElement{
  static properties={show:{attribute:false}};
  declare show:Show;
  constructor(){super();this.show=selected.ko.shows[0]}
  static styles=[common,css`
    article{border-top:1px solid #c4b1e7;padding:12px 0;display:grid;grid-template-columns:auto 1fr auto;gap:4px 16px;font-size:15px;line-height:1.4;align-items:center}
    b{color:var(--violet);font-size:18px;font-variant-numeric:tabular-nums}strong{font-size:17px}a{grid-column:1/-1;color:var(--ink);text-decoration:underline;text-underline-offset:3px;font-size:14px}
    @container(max-width:580px){article{grid-template-columns:1fr auto;gap:6px;font-size:14px}strong{grid-column:1/-1;font-size:16px}gyol-siff-badges{grid-column:2;grid-row:1}b{font-size:16px}}
    @container(max-width:330px){gyol-siff-badges{grid-column:1;grid-row:auto}}
  `];
  render(){const s=this.show;return html`<article><b class="show-date">${s.date}　${s.time}</b><strong>${s.venue}</strong><gyol-siff-badges .items=${s.badges}></gyol-siff-badges>${link(s)}</article>`}
}
class FestivalLink extends LitElement{
  static styles=[common,css`:host{color:inherit;font-weight:bold;container-type:normal}a{text-decoration:underline;text-underline-offset:4px}`];
  render(){return link(info.festival)}
}
class Trailer extends LitElement{
  static styles=[common,css`
    a{display:block;font-weight:bold;color:var(--violet)}img{width:100%;border-radius:12px;margin-bottom:10px}figure{position:relative}
    figure:after{content:'';position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-left:22px solid white;border-block:14px solid transparent;filter:drop-shadow(0 0 6px black)}
  `];
  render(){return html`<a href=${info.trailer.url} target="_blank" rel="noopener noreferrer"><figure><img src=${data.thumbnail} alt=""></figure>${info.trailer.name} · YouTube ↗</a>`}
}
class FilmPage extends LitElement{
  static properties={code:{state:true}};
  declare code:Lang;
  constructor(){super();this.code='ko'}
  static styles=[common,layout,css`
    .hero{background:var(--violet);color:white;padding:24px 22px 26px}.title{justify-content:space-between;align-items:flex-start;margin-bottom:22px}h1{font-size:clamp(34px,3.55cqw,50px);letter-spacing:-.065em;line-height:1.15}
    .title p{font-size:clamp(16px,1.35cqw,20px);font-weight:bold;margin-top:10px;letter-spacing:0}.spread{display:grid;grid-template-columns:minmax(0,1.28fr) minmax(0,1fr);gap:24px;align-items:start}
    .screening{background:white;padding:18px 22px;border-radius:12px;color:#16121d}.screening h2{margin-bottom:12px}.legend{display:flex;gap:8px 16px;flex-wrap:wrap;border-top:1px solid #c4b1e7;padding-top:14px;font-size:14px}.legend span{display:flex;align-items:center;gap:6px}
    .reading{display:grid;grid-template-columns:minmax(0,1.28fr) minmax(0,1fr);gap:3.5cqw;padding:38px 22px 0}h2{font-size:clamp(26px,2.45cqw,38px);margin-bottom:16px}
    section+section{margin-top:36px;padding-top:26px;border-top:1px solid var(--violet)}section p{white-space:pre-line;line-height:1.85;font-size:clamp(16px,1.26cqw,18px)}section p+p{margin-top:16px}
    .synopsis p{font-weight:bold;font-size:clamp(19px,1.55cqw,24px);line-height:1.65;letter-spacing:-.04em}.bio{display:flex;gap:22px}.bio img{width:32%;align-self:flex-start;border-radius:10px}h3{margin-bottom:6px;font-size:22px}
    dl{display:grid;grid-template-columns:1fr 2fr;gap:10px 18px;font-size:17px}dt{font-weight:bold;color:var(--ink)}
    @container(max-width:1180px){.spread{grid-template-columns:1.2fr 1fr;gap:16px}.screening{padding:16px}.hero{padding:18px}.reading{padding-inline:12px}.title{margin-bottom:18px}}
    @container(max-width:945px){.spread{grid-template-columns:1fr}.screening{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:14px}.screening h2,.legend{grid-column:1/-1}.reading{grid-template-columns:1fr 1fr}.bio{gap:12px}dl{font-size:15px}}
    @container(max-width:730px){.reading,.screening{display:block}.hero{padding:14px}.reading{padding-top:26px}.reading aside{margin-top:28px}.title{gap:8px}section+section{margin-top:24px;padding-top:20px}}
  `];
  render(){
    const film=selected[this.code],copy=info[this.code];
    return html`<button class="skip" @click=${()=>this.renderRoot.querySelector('main')!.focus()}>컨텐츠로 건너뛰기</button>
      <gyol-siff-header tabindex="-1" @language=${(e:CustomEvent<Lang>)=>this.code=e.detail}></gyol-siff-header>
      <main tabindex="-1" lang=${this.code}>
        <div class="hero"><div class="row title"><div><h1>${film.title}</h1><p>${copy.meta}</p></div><gyol-siff-year></gyol-siff-year></div>
          <div class="spread"><gyol-siff-stills></gyol-siff-stills>
            <section class="screening"><h2 class="display">SCREENING</h2>${film.shows.map(show=>html`<gyol-siff-screening .show=${show}></gyol-siff-screening>`)}
              <div class="legend">${film.shows[0].badges.map(b=>html`<span><gyol-siff-badges .items=${[b]}></gyol-siff-badges>${b.meaning}</span>`)}</div></section></div>
        </div>
        <div class="reading"><div>
          <section class="synopsis"><h2 class="display">SYNOPSIS</h2>${copy.synopsis.map(text=>html`<p>${text}</p>`)}</section>
          <section><h2 class="display">DIRECTING INTENTION</h2>${copy.intention.map(text=>html`<p>${text}</p>`)}</section>
          <section class="note"><h2 class="display">PROGRAM NOTE</h2>${copy.note.map(text=>html`<p>${text}</p>`)}</section>
        </div><aside>
          <section><gyol-siff-trailer></gyol-siff-trailer></section>
          <section class="director"><h2 class="display">DIRECTOR</h2><div class="bio"><img src=${info.portrait} alt=${film.director}><div><h3>${film.director}</h3>${copy.bio.map(text=>html`<p>${text}</p>`)}</div></div></section>
          <section><h2 class="display">FESTIVALS & AWARDS</h2>${copy.awards.map(text=>html`<p>${text}</p>`)}</section>
          <section><h2 class="display">STAFF</h2><dl>${copy.staff.map(({role,names})=>html`<dt>${role}</dt><dd>${names}</dd>`)}</dl></section>
        </aside></div>
      </main>${footer}`;
  }
}
customElements.define('gyol-siff-language',Language);
customElements.define('gyol-siff-search-bar',SearchBar);
customElements.define('gyol-siff-search',Search);
customElements.define('gyol-siff-header',Header);
customElements.define('gyol-siff-top',TopButton);
customElements.define('gyol-siff-sections',Sections);
customElements.define('gyol-siff-badges',Badges);
customElements.define('gyol-siff-film-link',FilmLink);
customElements.define('gyol-siff-stills',Stills);
customElements.define('gyol-siff-screening',Screening);
customElements.define('gyol-siff-year',FestivalLink);
customElements.define('gyol-siff-trailer',Trailer);
customElements.define('gyol-siffprogram',Program);
customElements.define('gyol-sifffilm',FilmPage);
