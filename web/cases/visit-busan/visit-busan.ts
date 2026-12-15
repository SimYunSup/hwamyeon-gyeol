import {LitElement,css,html,nothing,unsafeCSS,render} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {button,carousel,modal,tabs} from '../../../system/index.ts';
import styles from '../../../system/styles.css';
import {profile,screens} from './visit-busan-study.ts';
import data from './visit-busan-data.json' with {type:'json'};

type Spot=typeof data.list[number];
const site='https://www.visitbusan.net';
const park=data.list.find(p=>p.url.includes('uc_seq=2857'))!;
const menu={
  부산에가면:{명소:'201001',음식:'201002',숙박:'201004',쇼핑:'201003',축제:'201005',내주변:'201007'},
  추천여행:{'비짓부산 매거진':'202018',일정여행:'202012',테마여행:'202002',미식투어:'202003','체험·해양·웰니스':'202008','겨울 특별 페이지':'202025','월드크리에이터 페스티벌':'202024','미쉐린 가이드 부산':'202017',해양레저관광:'202023'},
  여행준비:{'AI 여행 추천 서비스':'203018','가이드북&지도':'203001',무장애여행:'203021',문화관광해설사:'203013',여행준비정보:'203014',뉴스레터:'203015',관광안내소:'203016','부산형 워케이션':'203020'},
  유용한정보:{공지:'204001','이벤트&설문':'204002','축제·행사':'204012','부산관광 아카이브':'204028',부산여행영상:'204008',여행공유:'204007','로컬관광상품 홍보관':'204005',부산관광브랜드:'204021','부산 반려동물 친화공간':'204029'},
};
const languages={한국어:'kr',English:'en',日本語:'ja','中文(简体)':'zhs','中文(繁體)':'zht'};
const number=new Intl.NumberFormat('ko-KR');
const common=[unsafeCSS(styles),css`
  :host{display:block;min-width:0;color-scheme:light;container-type:inline-size}
  :host([hidden]){display:none}
  .ds-root{
    --ds-brand:${unsafeCSS(profile.color)};--ds-accent-ink:var(--ds-brand);--ds-ink:#162f40;--ds-body:#435e6c;
    --ds-muted:#536d7a;--ds-line:#ccdde4;--ds-fill:#edf7fa;--ds-canvas:white;--ds-button-radius:25px;--control-line:#7b919e;
    word-break:keep-all;overflow-wrap:anywhere;letter-spacing:-.03em
  }
  a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}
  :where(button:not(.ds-button,[role=tab]),input){font:inherit;letter-spacing:inherit;color:inherit}
  :where(button:not(.ds-button,[role=tab])){background:none;padding:0;border:0;cursor:pointer}
  input::placeholder{color:var(--ds-muted)}
  .ds-dialog{zoom:calc(1 / var(--zoom,1));max-width:94vw;max-height:92dvh;overflow:auto}
  .ds-dialog img{display:block;width:min(1180px,94vw);max-height:80dvh;object-fit:contain;margin:auto}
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
    header,.menu,.tools,nav{display:flex;align-items:center}
    header{gap:3%;padding:0 3%;height:88px;position:relative}
    .menu{gap:clamp(18px,3cqw,48px);font-size:20px;font-weight:600}
    .logo{align-self:flex-start;height:137px;display:grid;place-items:center;background:#006986;width:151px;flex:none}
    .logo img{width:88px}
    .tools{margin-left:auto;gap:4px}
    .tools>*{display:grid;place-items:center;min-width:42px;height:42px;border-radius:50%}
    .tools .find{display:flex;justify-content:center;font-size:14px;color:var(--ds-body);border-bottom:1px solid var(--control-line);border-radius:0;padding:8px;gap:32px;margin-right:12px}
    .tools>*:hover,.menu button:hover,nav a{color:var(--ds-brand)}
    .tools>*:hover{background:var(--ds-fill)}
    .menu button{min-height:42px}
    nav{background:var(--ds-fill);color:var(--ds-body);padding:0 3% 0 calc(6% + 151px);font-size:14px;height:49px;gap:8px}
    nav .tools>*{font-size:18px}nav svg{width:19px;height:19px}
    .ds-dialog a{display:block;padding:12px 0;border-bottom:1px solid var(--ds-line)}
    .ds-dialog input{width:100%;padding:10px;border:1px solid var(--control-line);margin:8px 0}
    .ds-dialog button:not(.ds-button){padding:10px 16px;border-radius:24px;background:var(--ds-fill);color:var(--ds-brand);margin:4px}
    @container(max-width:1110px){.tools .find span{display:none}.tools .find{border:0;margin:0}.menu{font-size:18px;gap:2cqw}}
    @container(max-width:980px){header{height:64px}.menu{font-size:16px}.logo{width:100px;height:105px}.logo img{width:65px}nav{padding-left:calc(6% + 100px);height:41px}nav .tools>*{height:38px}}
    @container(max-width:700px){
      header{display:grid;grid-template-columns:min(20cqw,84px) 1fr;grid-template-rows:42px 42px;height:84px}
      .logo{grid-row:1/3;height:84px;width:100%}.logo img{width:75%}
      .menu{grid-row:2;font-size:14px;justify-content:space-between;gap:0}
      nav{padding:0 3%;gap:4px}.tools{gap:0}
    }
    @container(max-width:365px){.menu{font-size:12px}.tools>*{min-width:36px}nav{font-size:12px}}
  `];
  private open(title:string,content:HTMLElement){
    const dialog=modal({id:'travel-tools',title,content});
    this.renderRoot.querySelector('.ds-root')!.append(dialog);
    dialog.onclose=()=>dialog.remove();dialog.showModal();
  }
  private links(title:string,items:Record<string,string>,url:(code:string)=>string){
    const content=document.createElement('div');
    render(html`${Object.entries(items).map(([label,code])=>html`<a href=${url(code)} target="_blank" rel="noopener">${label} ↗</a>`)}`,content);
    this.open(title,content);
  }
  private fontSize(){
    const content=document.createElement('div');
    const target=this.parentElement?.querySelector<HTMLElement>(':scope > main')??this;
    const change=(size:number)=>{
      target.style.zoom=String(size);
      render(html`${[.9,1,1.1,1.2].map(scale=>html`<button aria-pressed=${scale===size} @click=${()=>change(scale)}>${scale===1?'초기화':`${Math.round(scale*100)}%`}</button>`)}
        <p role="status" style="font-size:${size}em">글자 크기 ${Math.round(size*100)}%</p>`,content);
    };
    change(Number(target.style.zoom)||1);
    this.open('글자 크기',content);
  }
  private share(){
    const content=document.createElement('div');
    const url=this.hasAttribute('detail')?park.url:screens[0].url;
    render(html`<input aria-label="비짓부산 원문 주소" readonly .value=${url} @focus=${(e:FocusEvent)=>(e.target as HTMLInputElement).select()}>
      <button @click=${async()=>{
        const status=content.querySelector('p')!;
        try{await navigator.clipboard.writeText(url);status.textContent='주소를 복사했습니다.'}
        catch{content.querySelector('input')!.select();status.textContent='선택한 주소를 직접 복사해 주세요.'}
      }}>주소 복사</button><p role="status"></p>`,content);
    this.open('비짓부산 원문 링크',content);
  }
  private find(){
    const content=document.createElement('div');
    const show=(q:string)=>{
      const term=q.trim().toLowerCase();
      const found=data.list.filter(p=>p.name.toLowerCase().includes(term));
      render(html`<input type="search" aria-label="명소 이름" placeholder="검색어를 입력해주세요" @input=${(e:InputEvent)=>show((e.target as HTMLInputElement).value)}>
        ${term?html`<a href="${site}/index.do?menuCd=DOM_000000206001000000&cate=ALL&currentPage=1&searchTerm=${encodeURIComponent(q.trim())}" target="_blank" rel="noopener noreferrer">비짓부산 통합검색 ↗</a>`:nothing}
        ${found.length?found.map(p=>html`<a href=${p.url} target="_blank" rel="noopener">${p.name}</a>`):html`<p role="status">일치하는 명소가 없습니다.</p>`}`,content);
    };
    show('');this.open('부산 명소 검색',content);content.querySelector('input')!.focus();
  }
  render(){return html`<div class="ds-root"><header><a class="logo" href="${site}/kr/index.do" target="_blank" rel="noopener"><img src=${data.logo} alt="VISIT BUSAN"></a>
    <div class="menu">${Object.entries(menu).map(([title,items])=>html`<button aria-haspopup="dialog" @click=${()=>this.links(title,items,code=>`${site}/index.do?menuCd=DOM_000000${code}000000`)}>${title}</button>`)}</div>
    <div class="tools">
      <button class="find" aria-label="명소 검색" @click=${this.find}><span>검색어를 입력해주세요</span>${search}</button>
      <a aria-label="로그인" title="로그인" href="${site}/kr/index.do?menuCd=DOM_000000205008001000" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="1"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v3"/></svg></a>
      <a aria-label="마이페이지" title="마이페이지" href="${site}/kr/index.do?menuCd=DOM_000000205009000000" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="5"/><path d="M2 22a10 10 0 0 1 20 0Z"/></svg></a>
      <button aria-label="언어 선택" title="언어 선택" @click=${()=>this.links('언어 선택',languages,code=>`${site}/${code}/index.do`)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="5" ry="10"/><path d="M3 8h18M3 16h18"/></svg></button>
    </div></header>
    <nav aria-label="현재 위치"><a href="${site}/kr/index.do" target="_blank" rel="noopener" aria-label="홈"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 11 10-9 10 9M5 9v12h14V9"/></svg></a> 부산에가면 〉 <a href=${screens[0].url} target="_blank" rel="noopener">명소</a>
      <div class="tools">
        <button aria-label="글자 크기" title="글자 크기" @click=${this.fontSize}>가</button>
        <button aria-label="원문 링크 복사" title="원문 링크 복사" @click=${this.share}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 8 4-4a4.3 4.3 0 0 1 6 6l-4 4M8 10l-4 4a4.3 4.3 0 0 0 6 6l4-4M8 16l8-8"/></svg></button>
        <button aria-label="인쇄" title="인쇄" @click=${()=>window.print()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6M6 17H2V9h20v8h-4M6 14h12v7H6z"/></svg></button>
      </div>
    </nav></div>`}
}
class TravelCard extends LitElement {
  static properties={spot:{attribute:false}};
  declare spot:Spot;
  constructor(){super();this.spot=park}
  static styles=[...common,css`
    a{display:block;max-width:417px;margin:auto}a:hover{text-decoration:none}a:hover strong{color:var(--ds-brand);text-decoration:underline}
    div{overflow:hidden}div img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;transition:transform .25s}
    @media(prefers-reduced-motion:no-preference){a:hover div img{transform:scale(1.06)}}
    strong{font-size:19px;line-height:26px;min-height:52px;display:block;margin:14px 0 4px;font-weight:500}
    footer,span{display:flex;align-items:center;gap:12px;flex-wrap:wrap;color:var(--ds-body)}span{gap:4px}
    footer img{max-width:22px;max-height:22px;filter:invert(1) brightness(1.8) invert(1)}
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
    button,img{width:100%;display:block}button img{aspect-ratio:118/68;object-fit:contain;cursor:zoom-in;background:var(--ds-fill)}
    output{position:absolute;right:12px;top:12px;color:white;background:#102c3de6;border-radius:24px;padding:4px 14px;pointer-events:none}
  `];
  render(){const src=data.gallery[this.index];return html`<div class="ds-root"><button @click=${(e:Event)=>enlarge(e,src,`북항친수공원 사진 ${this.index+1}`)} aria-label="북항친수공원 사진 ${this.index+1} 크게 보기"><img src=${src} alt="북항친수공원"></button><output>${this.index+1} / ${data.gallery.length}</output></div>`}
}
class TravelGallery extends LitElement {
  static styles=[...common,css`
    .ds-carousel-controls .ds-carousel-dot{flex:1;max-width:24px;min-width:0}
  `];
  render(){return html`<div class="ds-root">${carousel('북항친수공원 여행사진',data.gallery.map((_,i)=>{
    const slide=new TravelSlide();slide.index=i;return slide;
  }))}</div>`}
}
customElements.define('gyol-travel-header',TravelHeader);
customElements.define('gyol-travel-card',TravelCard);
customElements.define('gyol-travel-slide',TravelSlide);
customElements.define('gyol-travel-gallery',TravelGallery);
const shell=css`
  main{width:min(1170px,94%);margin:auto;padding:40px 0}
  h1{text-align:center;margin:0 0 28px;font-size:30px}
  @container(max-width:620px){main{width:92%;padding:24px 0}h1{font-size:24px}}
`;
class Places extends LitElement {
  static properties={category:{state:true},sort:{state:true},query:{state:true}};
  declare category:string;declare sort:string;declare query:string;
  constructor(){super();this.category='전체';this.sort='최신순';this.query=''}
  static styles=[...common,shell,css`
    .categories,section,section div{display:flex;align-items:center;flex-wrap:wrap;gap:8px;justify-content:center}
    .categories label{position:relative;display:grid;place-items:center;border:1px solid var(--control-line);border-radius:26px;min-width:80px;height:42px;color:var(--ds-body);cursor:pointer}
    .categories input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
    .categories label:hover{border-color:var(--ds-brand);background:var(--ds-fill)}
    .categories label:has(:checked){color:var(--ds-on-brand);background:var(--ds-brand);border-color:var(--ds-brand);font-weight:700}
    .categories label:has(:focus-visible){outline:3px solid var(--ds-brand);outline-offset:3px}
    form{position:relative;width:min(415px,100%);margin:30px auto 0}form input{width:100%;border-radius:30px;height:55px;padding:0 56px 0 22px;border:1px solid var(--control-line)}
    form button{position:absolute;right:4px;top:2px;width:50px;height:50px;border-radius:50%;color:var(--ds-brand)}
    form button:hover{background:var(--ds-fill)}
    section{justify-content:space-between;margin:16px 0 8px}section b{color:var(--ds-brand)}
    section button{min-height:40px;color:var(--ds-body);padding:0 4px}
    section button:hover,section button[aria-pressed=true]{color:var(--ds-brand);text-decoration:underline;text-underline-offset:5px}
    section button[aria-pressed=true]{font-weight:700}
    .grid{display:grid;gap:28px 12px;grid-template-columns:repeat(4,minmax(0,1fr))}
    @container(max-width:910px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @container(max-width:500px){.grid{grid-template-columns:1fr}.categories label{min-width:0;flex:1}.categories{gap:4px}}
  `];
  render(){
    const term=this.query.toLowerCase();
    const spots=data.list.filter(p=>(this.category==='전체'||p.categories.includes(this.category))&&p.name.toLowerCase().includes(term));
    if(this.sort==='조회순')spots.sort((a,b)=>b.views-a.views);
    if(this.sort==='리뷰순')spots.sort((a,b)=>b.reviews-a.reviews);
    return html`<div class="ds-root"><gyol-travel-header></gyol-travel-header><main><h1>명소</h1>
      <div class="categories" role="radiogroup" aria-label="명소 유형">${['전체',...profile.filters].map(c=>html`<label><input type="radio" name="category" value=${c} .checked=${this.category===c} @change=${()=>this.category=c}>${c}</label>`)}</div>
      <form role="search" @submit=${(e:SubmitEvent)=>{e.preventDefault();this.query=this.renderRoot.querySelector<HTMLInputElement>('form input')!.value.trim()}}><input type="search" aria-label="명소 이름" placeholder="명소 검색" @input=${(e:InputEvent)=>{if(!(e.target as HTMLInputElement).value)this.query=''}}><button aria-label="검색">${search}</button></form>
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
    .hero,.hero img{display:block;width:100%;cursor:zoom-in}.hero img{height:clamp(180px,39cqw,490px);object-fit:cover}
    .ds-dialog img{width:min(1672px,94vw)}
    section,section div{display:flex;align-items:center;flex-wrap:wrap;gap:14px}section{justify-content:space-between;padding:16px 0 26px;font-size:18px}
    section b{color:var(--ds-brand)}section button{min-height:44px;padding:6px 18px;border:1px solid var(--control-line);border-radius:24px}
    section button:hover,section button[aria-pressed=true]{color:var(--ds-brand);background:var(--ds-fill);border-color:currentColor}
    section button:last-child[aria-pressed=true]{color:#b02248;background:#fff4f6}
    .ds-tabs [role=tablist]{background:var(--ds-fill)}
    .ds-tabs [role=tab]{flex:1 1 0;min-height:52px;font-size:18px;padding:8px;border:0}
    .ds-tabs [role=tab]:hover{color:var(--ds-brand);text-decoration:underline;text-underline-offset:4px}
    .ds-tabs [role=tab][aria-selected=true]{color:var(--ds-on-brand);background:var(--ds-brand)}
    .ds-tabs>[role=tabpanel]{padding:32px 0;font-size:18px;line-height:1.7}
    .article img{width:100%;display:block}.article p{margin:16px 0 24px;white-space:pre-line}
    .pair{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
    .article a,.links a,.guide a{color:var(--ds-brand);text-decoration:underline;text-underline-offset:4px}
    .links a,.guide a{display:block;padding:14px 0;border-bottom:1px solid var(--ds-line)}
    .visit{display:grid;grid-template-columns:1fr 1fr;gap:4%;margin:30px 0 40px;font-size:16px}
    .visit h2{font-size:23px;margin:0;line-height:42px}
    .visit dl{display:grid;grid-template-columns:auto 1fr;gap:10px 20px;margin:12px 0;padding:18px;background:var(--ds-fill)}
    .visit dt{font-weight:600;color:var(--ds-brand)}.visit dd{margin:0}
    .visit details{border-bottom:1px solid var(--ds-line)}
    .visit summary{cursor:pointer;padding:10px 0;font-weight:600}
    .visit details p{margin:0 0 12px}
    .visit small{display:block;margin-top:10px;color:var(--ds-muted);font-size:14px}
    .visit header{display:flex;gap:10px;align-items:center}
    .visit output{margin-left:auto;color:var(--ds-body)}
    .visit button{border:1px solid var(--control-line);width:38px;height:38px;border-radius:50%;color:var(--ds-brand)}
    .visit button:hover{background:var(--ds-fill)}
    .destinations{display:grid;grid-template-columns:1fr 1fr;gap:18px 14px;margin-top:12px}
    .destinations a{display:block;color:inherit;font-weight:600;text-decoration:none;line-height:1.45}
    .destinations a:hover{color:var(--ds-brand);text-decoration:underline}
    .destinations img{aspect-ratio:2/1;object-fit:cover;margin-bottom:6px}
    @container(max-width:900px){.visit{gap:22px}.visit dl{gap:10px;padding:12px}.destinations img{aspect-ratio:4/3}}
    @container(max-width:740px){.visit{grid-template-columns:1fr}.destinations img{aspect-ratio:2/1}}
    @container(max-width:760px){.ds-tabs [role=tab]{flex:1 1 auto;font-size:16px}}
    @container(max-width:600px){section,.ds-tabs>[role=tabpanel]{font-size:16px}h1{margin-bottom:20px}.pair{grid-template-columns:1fr}}
    @container(max-width:490px){.ds-tabs [role=tab]{min-width:30%}}
  `];
  private readonly information=this.panels();
  private panels(){
    const [article,guide,photos,reviews,blogs]=Array.from({length:5},()=>document.createElement('div'));
    article.className='article';guide.className='guide';blogs.className='links';
    const address='부산광역시 동구 이순신대로 164';
    const official='https://www.bisco.or.kr/northportwaterfrontpark';
    const map=`https://map.kakao.com/link/search/${encodeURIComponent('북항친수공원')}`;
    const recommended=document.createElement('div');
    const {items,date}=data.recommended;
    const pages=Math.ceil(items.length/4);
    const show=(page:number)=>render(html`<header><h2>추천 여행지</h2><output>${page+1} / ${pages}</output>
      <button aria-label="이전 추천 여행지" @click=${()=>show((page+pages-1)%pages)}>←</button>
      <button aria-label="다음 추천 여행지" @click=${()=>show((page+1)%pages)}>→</button></header>
      <div class="destinations">${items.slice(page*4,page*4+4).map(p=>html`<a href=${p.url} target="_blank" rel="noopener"><img src=${p.image} alt="">${p.name}</a>`)}</div>
      <small>비짓부산 추천 · ${date} 기준</small>`,recommended);
    show(0);
    render(html`<p>${data.paragraphs[0]}</p>
      <div class="visit">
        <div><h2>이용 안내</h2>
          <dl>
            <dt>이용 시간</dt><dd>05:00 ~ 24:00 · 경관조명은 일몰부터 22:00까지</dd>
            <dt>주소</dt><dd>${address} · <a href=${map} target="_blank" rel="noopener">지도 보기</a></dd>
            <dt>대중교통</dt><dd>기차·도시철도 1호선 부산역에서 도보 15분<br>부산항국제여객터미널 정류장에서 도보 7분</dd>
            <dt>관리동</dt><dd><a href="tel:0515193500">051-519-3500</a> · 09:00 ~ 18:00</dd>
          </dl>
          <details><summary>주차 시간과 요금</summary><p>05:00 ~ 24:00에만 입·출차할 수 있습니다. 최초 20분은 무료이며 이후 10분마다 500원, 하루 최대 15,000원입니다. 카드로만 결제할 수 있습니다. <a href="${official}/sub/sub02/sub02_5/" target="_blank" rel="noopener">주차요금 감면 안내</a></p></details>
          <details><summary>유모차와 휠체어 대여</summary><p>관리동 운영시간에 신분증을 제출하면 유모차나 휠체어를 빌릴 수 있습니다. <a href="${official}/sub/sub02/sub02_2/" target="_blank" rel="noopener">관리동 이용 안내</a></p></details>
          <small><a href=${official} target="_blank" rel="noopener">북항친수공원 홈페이지</a> · 부산시설공단 2026-12-15 기준</small>
        </div>${recommended}
      </div>
      <img src=${data.gallery[0]} alt="북항친수공원 산책로">
      ${data.paragraphs.slice(1).map((p,i)=>html`<p>${p}</p>${i===2?html`<div class="pair">
        <img loading="lazy" src=${data.gallery[3]} alt="바다를 따라 이어지는 산책로"><img loading="lazy" src=${data.gallery[4]} alt="광장 분수와 보행교">
      </div>`:nothing}`)}`,article);
    render(html`<h2>북항친수공원</h2><p>${address}</p>${['북항친수공원','북항친수공원 주변 관광지','북항친수공원 주변 음식점','북항친수공원 주변 숙박'].map((q,i)=>html`<a href="https://map.kakao.com/link/search/${encodeURIComponent(q)}" target="_blank" rel="noopener">${i?q:'카카오맵에서 위치 보기'} 〉</a>`)}`,guide);
    photos.append(new TravelGallery());
    render(html`<h2>리뷰 ${park.reviews}건</h2><p>등록된 리뷰가 없습니다.</p>`,reviews);
    render(html`<h2>부산 블로그리뷰</h2>${data.blogs.map(b=>html`<a href=${b.url} target="_blank" rel="noopener">${b.title}</a>`)}`,blogs);
    return tabs('명소 안내',['상세정보','지도/주변관광지','여행사진','리뷰','블로그리뷰'].map((label,i)=>({label,panel:[article,guide,photos,reviews,blogs][i]})));
  }
  render(){return html`<div class="ds-root"><gyol-travel-header detail></gyol-travel-header><main><h1>${park.name}</h1>
    <button class="hero" aria-label="대표 사진 확대" @click=${(e:Event)=>enlarge(e,data.hero,park.name)}><img src=${data.hero} alt="북항친수공원 전경"></button>
    <section><div><span>평점 없음</span><span>조회 <b>${number.format(park.views)}</b></span><span>리뷰 <b>${park.reviews}</b></span></div>
      <div><button aria-pressed=${this.saved} @click=${()=>this.saved=!this.saved}>${this.saved?'찜 해제':'찜하기'}</button>
      <button aria-pressed=${this.liked} @click=${()=>this.liked=!this.liked}>${this.liked?'♥':'♡'} 좋아요(${park.likes+Number(this.liked)})</button></div></section>
    ${this.information}</main></div>`}
}
customElements.define('gyol-places',Places);
customElements.define('gyol-place',Place);
