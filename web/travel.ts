import {LitElement,css,html,nothing,unsafeCSS,render} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {button,carousel,modal,tabs} from '../system/index.ts';
import styles from '../system/styles.css';
import data from './travel-data.json' with {type:'json'};

type Spot=typeof data.list[number];
const site='https://www.visitbusan.net';
const park=data.list.find(p=>p.url.includes('uc_seq=2857'))!;
const menu=[['부산에가면','201001'],['추천여행','202018'],['여행준비','203018'],['유용한정보','204001']];
const number=new Intl.NumberFormat('ko-KR');
const common=[unsafeCSS(styles),css`
  :host{display:block;min-width:0;color-scheme:light;container-type:inline-size}
  :host([hidden]){display:none}
  .ds-root{--ds-brand:#006bb3;--ds-accent-ink:#006bb3;--ds-canvas:white;--ds-button-radius:25px;color:#222;background:white;font:16px/1.5 var(--ds-font);word-break:keep-all;overflow-wrap:anywhere;letter-spacing:-.03em}
  a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}
  button:not(.ds-button),input{font:inherit;letter-spacing:inherit;color:inherit}
  button:not(.ds-button){background:none;padding:0;border:0;cursor:pointer}
  .ds-dialog{zoom:calc(1 / var(--zoom,1));max-width:94vw;max-height:92dvh;overflow:auto}
  .ds-dialog img{display:block;max-width:100%;max-height:75dvh;margin:auto}
  svg{width:23px;height:23px;vertical-align:middle;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round}
`];
const search=html`<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="m16 16 6 6"/></svg>`;
function enlarge(e:Event,src:string,title:string){
  const content=new Image();content.src=src;content.alt=title;
  const dialog=modal({id:'park-photo',title,content,presentation:'media'});
  (e.currentTarget as HTMLElement).closest('.ds-root')!.append(dialog);
  dialog.onclose=()=>dialog.remove();dialog.showModal();
}
class TravelHeader extends LitElement {
  static styles=[...common,css`
    header{display:flex;align-items:center;gap:clamp(16px,4cqw,65px);padding:0 3%;height:88px;position:relative}
    header a{font-size:20px;font-weight:600}
    .logo{align-self:flex-start;height:137px;display:grid;place-items:center;background:#38aed6;width:151px;flex:none}
    .logo img{width:88px}
    .ds-root button{margin-left:auto;font-size:14px;color:#555;border-bottom:1px solid #bbb;padding:8px;display:flex;align-items:center;gap:32px}
    nav{background:#f8fbfd;padding:15px 4% 15px calc(6% + 151px);font-size:14px;height:49px}
    .ds-dialog a{display:block;padding:12px 0;border-bottom:1px solid #eee}.ds-dialog input{width:100%;padding:10px;border:1px solid #aaa}
    @container(max-width:980px){header{gap:18px}header a{font-size:16px}.ds-root button span{display:none}.logo{width:100px;height:105px}.logo img{width:65px}nav{padding-left:calc(5% + 100px)}header{height:64px}}
    @container(max-width:610px){header{gap:6px 14px;display:grid;grid-template-columns:auto 1fr 1fr auto;height:80px}.logo{grid-row:1/3;height:120px;width:84px}header a{font-size:14px}header button{grid-column:4;grid-row:1/3}nav{padding-left:calc(5% + 84px)}}
  `];
  private find(){
    const content=document.createElement('div');
    const show=(q:string)=>{
      const found=data.list.filter(p=>p.name.toLowerCase().includes(q.trim().toLowerCase()));
      render(html`<input type="search" aria-label="명소 이름" placeholder="검색어를 입력해주세요" @input=${(e:InputEvent)=>show((e.target as HTMLInputElement).value)}>
        ${found.length?found.map(p=>html`<a href=${p.url} target="_blank" rel="noopener">${p.name}</a>`):html`<p role="status">일치하는 명소가 없습니다.</p>`}`,content);
    };
    show('');const dialog=modal({id:'travel-find',title:'부산 명소 검색',content});
    this.renderRoot.querySelector('.ds-root')!.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();content.querySelector('input')!.focus();
  }
  render(){return html`<div class="ds-root"><header><a class="logo" href="${site}/kr/index.do" target="_blank" rel="noopener"><img src=${data.logo} alt="VISIT BUSAN"></a>
    ${menu.map(([label,code])=>html`<a href="${site}/index.do?menuCd=DOM_000000${code}000000" target="_blank" rel="noopener">${label}</a>`)}
    <button aria-label="명소 검색" @click=${this.find}><span>검색어를 입력해주세요</span>${search}</button></header>
    <nav aria-label="현재 위치">부산에가면 〉 <a href="${site}/index.do?menuCd=DOM_000000201001000000" target="_blank" rel="noopener">명소</a></nav></div>`}
}
class TravelCard extends LitElement {
  static properties={spot:{attribute:false}};
  declare spot:Spot;
  constructor(){super();this.spot=park}
  static styles=[...common,css`
    a{display:block;max-width:460px;margin:auto}a:hover{text-decoration:none}a:hover strong{text-decoration:underline}
    div{overflow:hidden}div img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;transition:transform .25s}
    @media(prefers-reduced-motion:no-preference){a:hover div img{transform:scale(1.06)}}
    strong{font-size:19px;line-height:26px;min-height:52px;display:block;margin:14px 0 4px;font-weight:500}
    footer,span{display:flex;align-items:center;gap:12px;flex-wrap:wrap}span{gap:4px}footer img{max-width:22px;max-height:22px}
  `];
  render(){const p=this.spot;return html`<a class="ds-root" href=${p.url} target="_blank" rel="noopener"><div><img src=${p.image} loading="lazy" alt=""></div><strong>${p.name}</strong>
    <footer>${[p.views,p.reviews,p.likes].map((n,i)=>html`<span><img src=${data.icons[i]} alt=${['조회','리뷰','좋아요'][i]}>${number.format(n)}</span>`)}</footer></a>`}
}
class TravelSlide extends LitElement {
  static properties={index:{type:Number}};
  declare index:number;
  constructor(){super();this.index=0}
  static styles=[...common,css`
    .ds-root{max-width:980px;margin:auto;position:relative}
    button,img{width:100%;display:block}button img{aspect-ratio:16/9;object-fit:contain;cursor:zoom-in;background:#f8fbfd}
    output{position:absolute;right:16px;top:16px;color:white;background:#000a;border-radius:24px;padding:4px 14px;pointer-events:none}
  `];
  render(){const src=data.gallery[this.index];return html`<div class="ds-root"><button @click=${(e:Event)=>enlarge(e,src,`북항친수공원 사진 ${this.index+1}`)} aria-label="북항친수공원 사진 ${this.index+1} 크게 보기"><img src=${src} alt="북항친수공원"></button><output>${this.index+1} / ${data.gallery.length}</output></div>`}
}
customElements.define('gyol-travel-header',TravelHeader);
customElements.define('gyol-travel-card',TravelCard);
customElements.define('gyol-travel-slide',TravelSlide);
const shell=css`
  main{width:min(1170px,94%);margin:auto;padding:42px 0}
  h1{text-align:center;margin:0 0 28px;font-size:30px}
  @container(max-width:620px){main{width:92%;padding:24px 0}h1{font-size:24px}}
`;
class Places extends LitElement {
  static properties={category:{state:true},sort:{state:true},query:{state:true}};
  declare category:string;declare sort:string;declare query:string;
  constructor(){super();this.category='전체';this.sort='최신순';this.query=''}
  static styles=[...common,shell,css`
    .tags,section,section div{display:flex;align-items:center;flex-wrap:wrap;gap:8px;justify-content:center}
    .ds-root .tags button{border:1px solid #ddd;border-radius:26px;min-width:80px;height:42px;color:#444}
    .ds-root .tags button[aria-pressed=true]{color:white;background:#0077cb;border-color:#0077cb}
    form{position:relative;width:min(415px,100%);margin:30px auto 20px}input{width:100%;border-radius:30px;height:55px;padding:0 56px 0 22px;border:1px solid #bbb}
    form button{position:absolute;right:4px;top:2px;width:50px;height:50px}
    section{justify-content:space-between;margin:24px 0 16px}section b{color:#bb1246}
    section button+button{border-left:1px solid #ccc!important;padding-left:10px!important}section button[aria-pressed=true]{font-weight:700;color:#006bb3}
    .grid{display:grid;gap:28px 12px;grid-template-columns:repeat(4,minmax(0,1fr))}
    @container(max-width:910px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @container(max-width:470px){.grid{grid-template-columns:1fr}.ds-root .tags button{min-width:0;flex:1}.tags{gap:4px}}
  `];
  render(){
    const term=this.query.toLowerCase();
    const spots=data.list.filter(p=>(this.category==='전체'||p.categories.includes(this.category))&&p.name.toLowerCase().includes(term));
    if(this.sort==='조회순')spots.sort((a,b)=>b.views-a.views);
    if(this.sort==='리뷰순')spots.sort((a,b)=>b.reviews-a.reviews);
    return html`<div class="ds-root"><gyol-travel-header></gyol-travel-header><main><h1>명소</h1>
      <div class="tags" role="group" aria-label="명소 유형">${['전체','자연','역사','문화','공원'].map(c=>html`<button aria-pressed=${this.category===c} @click=${()=>this.category=c}>${c}</button>`)}</div>
      <form role="search" @submit=${(e:SubmitEvent)=>{e.preventDefault();this.query=this.renderRoot.querySelector('input')!.value.trim()}}><input type="search" aria-label="명소 이름" placeholder="명소 검색" @input=${(e:InputEvent)=>{if(!(e.target as HTMLInputElement).value)this.query=''}}><button aria-label="검색">${search}</button></form>
      <section><span role="status">${this.query?`‘${this.query}’ `:''}총(${this.category}) <b>${spots.length}</b> 건</span><div>${['최신순','조회순','리뷰순'].map(s=>html`<button aria-pressed=${this.sort===s} @click=${()=>this.sort=s}>${s}</button>`)}</div></section>
      ${spots.length?html`<div class="grid">${repeat(spots,p=>p.url,p=>html`<gyol-travel-card .spot=${p}></gyol-travel-card>`)}</div>`:html`<p>일치하는 명소가 없습니다.</p>`}
      ${this.query||this.category!=='전체'?button('검색 조건 초기화',{variant:'ghost',onClick:()=>{this.renderRoot.querySelector('form')!.reset();this.category='전체';this.query=''}}):nothing}
    </main></div>`;
  }
}
class Place extends LitElement {
  static properties={saved:{state:true},liked:{state:true}};
  declare saved:boolean;declare liked:boolean;
  constructor(){super();this.saved=false;this.liked=false}
  static styles=[...common,shell,css`
    h1{font-size:clamp(24px,3cqw,34px);margin:12px 0 48px}
    .hero,.hero img{display:block;width:100%;cursor:zoom-in}.hero img{height:clamp(210px,39cqw,490px);object-fit:cover}
    section,section div{display:flex;align-items:center;flex-wrap:wrap;gap:14px}section{justify-content:space-between;padding:16px 0 26px;font-size:18px}
    section b{color:#c7224f}section div button{min-height:44px;padding:6px 18px!important;border:1px solid #ccc!important;border-radius:24px}
    section div button[aria-pressed=true]{color:#b40e46;background:#fff4f8;border-color:currentColor!important}
    .ds-tabs [role=tablist]{display:flex;gap:0;flex-wrap:wrap}.ds-tabs [role=tab]{flex:1 1 auto;min-height:52px;font-size:18px;padding:8px}
    .ds-tabs [role=tab][aria-selected=true]{color:white;background:#006bb3}
    .ds-tabs>[role=tabpanel]{padding:32px 0;font-size:18px;line-height:1.7;color:#333}
    .article img{width:100%;display:block}.article p{margin:16px 0 24px;white-space:pre-line}
    .links a,.guide a{display:block;padding:14px 0;color:#005d9e;border-bottom:1px solid #ddd;overflow-wrap:anywhere}
    @container(max-width:600px){section,.ds-tabs [role=tab],.ds-tabs>[role=tabpanel]{font-size:16px}h1{margin-bottom:20px}}
  `];
  private readonly information=this.panels();
  private panels(){
    const [article,guide,photos,reviews,blogs]=Array.from({length:5},()=>document.createElement('div'));
    article.className='article';guide.className='guide';blogs.className='links';
    const address='부산광역시 동구 이순신대로 164';
    render(html`<p>${data.paragraphs[0]}</p><img src=${data.gallery[0]} alt="북항친수공원 산책로">
      ${data.paragraphs.slice(1).map((p,i)=>html`<p>${p}</p>${i===2?html`<img loading="lazy" src=${data.gallery[3]} alt="북항친수공원">`:nothing}`)}
      <h2>이용안내</h2><p>${address} · <a href="tel:0515193500">051-519-3500</a></p><a href="https://www.bisco.or.kr/northportwaterfrontpark" target="_blank" rel="noopener">북항친수공원 홈페이지 〉</a>`,article);
    render(html`<h2>북항친수공원</h2><p>${address}</p>${['북항친수공원','북항친수공원 주변 관광지','북항친수공원 주변 음식점','북항친수공원 주변 숙박'].map((q,i)=>html`<a href="https://map.kakao.com/link/search/${encodeURIComponent(q)}" target="_blank" rel="noopener">${i?q:'카카오맵에서 위치 보기'} 〉</a>`)}`,guide);
    photos.append(carousel('북항친수공원 여행사진',data.gallery.map((_,i)=>{const slide=new TravelSlide();slide.index=i;return slide})));
    render(html`<h2>리뷰 ${park.reviews}건</h2><p>등록된 리뷰가 없습니다.</p>`,reviews);
    render(html`<h2>부산 블로그리뷰</h2>${data.blogs.map(b=>html`<a href=${b.url} target="_blank" rel="noopener">${b.title}</a>`)}`,blogs);
    return tabs('명소 안내',['상세정보','지도/주변관광지','여행사진','리뷰','블로그리뷰'].map((label,i)=>({label,panel:[article,guide,photos,reviews,blogs][i]})));
  }
  render(){return html`<div class="ds-root"><gyol-travel-header></gyol-travel-header><main><h1>${park.name}</h1>
    <button class="hero" aria-label="대표 사진 확대" @click=${(e:Event)=>enlarge(e,data.hero,park.name)}><img src=${data.hero} alt="북항친수공원 전경"></button>
    <section><div>평점 <b>★</b> 평점없음　 조회 ${number.format(park.views)}　 리뷰 ${park.reviews}</div>
      <div><button aria-pressed=${this.saved} @click=${()=>this.saved=!this.saved}>${this.saved?'찜 해제':'찜하기'}</button>
      <button aria-pressed=${this.liked} @click=${()=>this.liked=!this.liked}>${this.liked?'♥':'♡'} 좋아요(${park.likes+Number(this.liked)})</button></div></section>
    ${this.information}</main></div>`}
}
customElements.define('gyol-places',Places);
customElements.define('gyol-place',Place);
