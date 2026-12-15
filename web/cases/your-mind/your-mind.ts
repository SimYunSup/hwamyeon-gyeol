import {LitElement,css,html,nothing} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import data from './your-mind-data.json' with {type:'json'};

const {books,related,nav,info,photos}=data;
const site='https://your-mind.com';
const selected=books.find(book=>book.url.includes('/6212/'))!;
const price=Number(selected.price.replace(/\D/g,''));
const freeShipping=Number(info.shipping.replace(/\D/g,''));
const money=new Intl.NumberFormat('ko-KR');
function byQuery(value:string){
  const query=value.trim().toLowerCase();
  return query?books.filter(book=>`${book.title} ${book.author}`.toLowerCase().includes(query)):books;
}
const link=(url:string,name:string)=>html`<a href=${url} target="_blank" rel="noopener noreferrer">${name}</a>`;
const common=css`
  :host{display:block;background:#f7f6ef;color:#191914;--ink:#b52d1a;font:16px/1.5 Arial,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all;overflow-wrap:anywhere;letter-spacing:-.025em;container-type:inline-size}
  .folio{font:normal 13px/1.4 "Courier New",monospace;letter-spacing:.025em;color:var(--ink)}
  *{box-sizing:border-box}img{display:block;max-width:100%}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}
  button,input{font:inherit;color:inherit;background:none;border:0;border-radius:0;padding:0}button,summary{cursor:pointer}button:disabled{color:#777;cursor:default}
  :focus-visible{outline:3px solid #1857b1;outline-offset:3px}h1,h2,p,figure{margin:0}h1,h2{font-weight:600;line-height:1.32}
  .oval{display:inline-flex;justify-content:center;align-items:center;padding:8px 20px;border:1.5px solid #111;border-radius:50%;min-height:42px;white-space:nowrap}
  .oval:hover{background:#111;color:#f7f6ef;text-decoration:none}
  dialog{background:#f7f6ef;color:#111;border:1px solid;padding:22px;width:min(560px,92vw);max-height:calc(var(--frame-height,100vh) - 32px);inset:var(--frame-top,0px) 0 var(--frame-bottom,0px);margin:auto}
  dialog::backdrop{background:#0005}dialog header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:12px;border-bottom:1px solid;margin-bottom:16px;font-size:20px}
  dialog header button{width:38px;height:38px;font-size:30px;line-height:1}dialog p+p{margin-top:12px}
`;
class IndieHeader extends LitElement{
  static properties={filter:{type:Boolean},query:{state:true},cart:{state:true}};
  declare filter:boolean;
  declare query:string;
  declare cart:number;
  constructor(){super();this.query='';this.cart=0}
  static styles=[common,css`
    nav,.links,form{display:flex;align-items:center}nav{gap:clamp(14px,2.3cqw,36px);padding:14px 0;border-bottom:1px solid;font-size:clamp(16px,1.5cqw,20px);line-height:1.3}
    .menu{width:24px;display:grid;gap:5px;padding:9px 0}.menu i{height:2px;background:currentColor}.home{width:36px}.links{gap:2cqw;margin-right:auto}
    form{border-bottom:1px solid;min-width:0;width:min(23cqw,280px)}form button{padding:8px}input{width:100%;font-size:16px;min-width:0}input::placeholder{color:#555}
    .search{padding:16px 0;border-bottom:1px solid;max-height:260px;overflow:auto}.search a{display:block;padding:5px 0}
    details,.single{display:block;border-bottom:1px solid;padding:10px 0}summary{display:flex;justify-content:space-between}summary::after{content:'+'}details[open] summary::after{content:'−'}
    details a,footer a{display:inline-block;margin:10px 18px 0 0}footer{margin-top:14px}.cart{white-space:nowrap}.cart-link{text-decoration:underline}
    @container(max-width:850px){nav{gap:14px}.links{gap:14px}.home{width:30px}form{width:185px}input{font-size:14px}}
    @container(max-width:670px){nav{flex-wrap:wrap;gap:12px}.links{order:2;flex-basis:100%;font-size:16px}.home{margin-right:auto}form{order:3;width:100%}}
  `];
  private search(value:string){
    this.query=value;
    this.dispatchEvent(new CustomEvent('query',{detail:value}));
  }
  showCart(add=0){
    this.cart+=add;
    this.renderRoot.querySelector<HTMLDialogElement>('#cart')!.showModal();
  }
  render(){
    const results=!this.filter&&this.query.trim()?byQuery(this.query):null;
    return html`<nav aria-label="유어마인드">
      <button class="menu" aria-label="전체 메뉴" aria-haspopup="dialog" @click=${()=>this.renderRoot.querySelector<HTMLDialogElement>('#menu')!.showModal()}><i></i><i></i><i></i></button>
      <a class="home" href=${site} target="_blank" rel="noopener noreferrer"><img src=${nav.logo} alt="유어마인드 홈"></a>
      <div class="links">${nav.main.map(item=>link(item.url,item.name))}</div>
      <form role="search" @submit=${(e:SubmitEvent)=>{e.preventDefault();this.search(this.renderRoot.querySelector('input')!.value)}}>
        <input type="search" placeholder="책 제목 또는 작가" aria-label="첫 페이지에서 책 제목 또는 작가 검색" .value=${this.query} @input=${(e:InputEvent)=>this.search((e.target as HTMLInputElement).value)}>
        <button aria-label="검색"><img width="20" height="20" src=${nav.search} alt=""></button>
      </form>
      ${link(site+'/member/login.html','Login')}<button class="cart" @click=${()=>this.showCart()}>Cart (${this.cart})</button>
    </nav>
    ${results?html`<div class="search"><p role="status">BOOKS 첫 페이지 · 검색 결과 ${results.length}권</p>${results.map(b=>link(b.url,`${b.title} · ${b.author}`))}</div>`:nothing}
    <dialog id="menu" aria-label="전체 메뉴"><header>유어마인드<button aria-label="닫기" @click=${()=>this.renderRoot.querySelector<HTMLDialogElement>('#menu')!.close()}>×</button></header>
      ${nav.menu.map(group=>group.children.length?html`<details><summary>${group.name}</summary>${group.children.map(item=>link(item.url,item.name))}</details>`:html`<div class="single">${link(group.url,group.name)}</div>`)}
      <footer>${link(site+'/yourmind/about.html','About')}${link(site+'/board/product/list.html?board_no=6','Q&A')}${link(site+'/member/login.html','Login')}${link(site+'/member/join.html','Join')}</footer>
    </dialog>
    <dialog id="cart" aria-label="장바구니"><header>장바구니 · 미리보기<button aria-label="닫기" @click=${()=>this.renderRoot.querySelector<HTMLDialogElement>('#cart')!.close()}>×</button></header>
      ${this.cart?html`<p>${selected.title} · ${selected.author}</p><p><strong>${this.cart}권 · ${money.format(this.cart*price)}원</strong></p><p>이 미리보기 안에서만 담았습니다. 실제 주문은 유어마인드에서 진행하세요.</p><p class="cart-link">${link(selected.url,'유어마인드에서 책 보기')}</p>`:html`<p>장바구니가 비어 있습니다.</p>`}
    </dialog>`;
  }
}
class IndieCard extends LitElement{
  static properties={book:{attribute:false},number:{type:Number}};
  declare book:typeof books[number];
  declare number?:number;
  constructor(){super();this.book=books[0]}
  static styles=[common,css`
    :host{height:100%}a{display:flex;flex-direction:column;height:100%;padding:20px 0 16px;border-bottom:1px solid #19191455}
    img{width:100%;height:clamp(156px,82cqw,270px);object-fit:contain;padding:0 5%;margin:10px 0 22px;filter:drop-shadow(3px 6px 4px #251a101a)}
    .title{font-size:clamp(16px,6cqw,20px);font-weight:600;line-height:1.4;margin-bottom:8px}
    .line{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-top:auto;font-size:clamp(14px,5cqw,16px)}
    .price{white-space:nowrap;margin-left:auto;font-variant-numeric:tabular-nums}a:hover{text-decoration:none}
    a:is(:hover,:focus-visible) .title{color:var(--ink);text-decoration:underline;text-underline-offset:4px}
    @media(prefers-reduced-motion:no-preference){
      img{transition:transform .32s cubic-bezier(.2,.8,.2,1)}
      a:is(:hover,:focus-visible) img{transform:translateY(-6px) rotate(-3deg) scale(1.04)}
    }
    :host([compact]) a{display:grid;grid-template-columns:36px 54px 1fr minmax(205px,34%);align-items:center;gap:16px;padding:10px 0}
    :host([compact]) img{height:62px;margin:0;padding:0}
    :host([compact]) .title,:host([compact]) .line{margin:0}
    @container(max-width:650px){
      :host([compact]) a{grid-template-columns:48px 1fr;gap:4px 14px}
      :host([compact]) .folio{display:none}
      :host([compact]) img{grid-row:span 2}
      :host([compact]) .line{font-size:14px;flex-wrap:wrap}
    }
    @container(max-width:190px){.line{flex-wrap:wrap}img{height:132px}}
  `];
  render(){
    const {title,author,cover,price,url}=this.book;
    return html`<a href=${url} target="_blank" rel="noopener noreferrer">${this.number?html`<span class="folio">${String(this.number).padStart(2,'0')} /</span>`:nothing}<img src=${cover} alt=""><span class="title">${title}</span><span class="line">${author}<span class="price">${price}</span></span></a>`;
  }
}
const layout=css`
  main{padding:0 clamp(16px,3cqw,44px) 28px}.shelf{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px clamp(16px,2.4cqw,36px)}
  @container(max-width:920px){.shelf{grid-template-columns:repeat(3,minmax(0,1fr))}}
  @container(max-width:650px){.shelf{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @container(max-width:340px){.shelf{grid-template-columns:1fr}}
`;
const displayBooks=[books[11],books[23],selected];
class Editions extends LitElement{
  static properties={query:{state:true},compact:{state:true}};
  declare query:string;
  declare compact:boolean;
  constructor(){super();this.query='';this.compact=false}
  static styles=[common,layout,css`
    h1{display:flex;align-items:center;justify-content:space-between;font:normal 16cqw/1 "Times New Roman",serif;letter-spacing:-.055em;padding:3cqw 1.5cqw 4cqw 0}
    h1 em{font-weight:normal;letter-spacing:-.065em}
    .display{position:relative;width:23cqw;height:17cqw;isolation:isolate}
    .display a{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-5deg);z-index:2}
    .display a:first-child{left:24%;transform:translate(-50%,-50%) rotate(-19deg);z-index:1}
    .display a:last-child{left:76%;transform:translate(-50%,-50%) rotate(14deg);z-index:1}
    .display img{height:16cqw;width:auto;max-width:none;box-shadow:2px 7px 13px #261a1738}
    .display a:is(:hover,:focus-visible){z-index:3}
    @media(prefers-reduced-motion:no-preference){
      .display img{transition:transform .28s ease}
      .display a:is(:hover,:focus-visible) img{transform:translateY(-1.4cqw) scale(1.08)}
    }
    header{display:flex;align-items:center;flex-wrap:wrap;gap:8px 18px;padding:12px 0;border-block:1px solid}
    header b{font:italic 32px/1 "Times New Roman",serif}
    nav,.views{display:flex;align-items:center;gap:6px 18px}
    nav{flex-wrap:wrap}header nav{margin:auto;font-size:15px}
    .views{margin-left:auto;gap:8px}
    .views button{min-height:38px;min-width:64px;border:1px solid transparent}
    .views [aria-pressed=true]{color:var(--ink);border-color:currentColor;border-radius:50%}
    .empty{padding:60px 0;text-align:center}.pages{padding-top:28px;justify-content:center}.pages a,.pages strong{padding:6px 9px}.pages strong{text-decoration:underline;text-underline-offset:6px}
    @container(max-width:1080px){header nav{order:3;width:100%;font-size:14px}}
    @container(max-width:520px){nav{gap:8px 12px}header{gap:6px}header b{font-size:24px}.views button{min-width:46px;font-size:14px}}
  `];
  render(){
    const matches=byQuery(this.query);
    return html`<main><gyol-indie-header filter @query=${(e:CustomEvent<string>)=>this.query=e.detail}></gyol-indie-header>
      <h1>Your<span class="display">${displayBooks.map(b=>html`<a href=${b.url} target="_blank" rel="noopener noreferrer"><img src=${b.cover} alt=${b.title}></a>`)}</span><em>Mind</em></h1>
      <header><b>Books</b><span class="folio" role="status">${matches.length}권</span>
        <nav aria-label="책 분류">${nav.menu.find(entry=>entry.name==='BOOKS')!.children.map(item=>link(item.url,item.name))}</nav>
        <div class="views" role="group" aria-label="책 목록 보기">
          <button aria-pressed=${!this.compact} @click=${()=>this.compact=false}>전시</button>
          <button aria-pressed=${this.compact} @click=${()=>this.compact=true}>색인</button>
        </div>
      </header>
      ${matches.length?html`<div class=${this.compact?'index':'shelf'}>${repeat(matches,b=>b.url,(b,i)=>html`<gyol-indie-card .book=${b} .number=${i+1} ?compact=${this.compact}></gyol-indie-card>`)}</div>`:html`<p class="empty">첫 페이지에서 찾지 못했습니다. 다른 제목이나 작가를 입력해 주세요.</p>`}
      ${this.query.trim()?nothing:html`<nav class="pages" aria-label="페이지 이동"><strong aria-current="page">1</strong>${[2,3,4,5].map(page=>link(`${nav.main[0].url}&page=${page}`,String(page)))}${link(nav.main[0].url+'&page=2','다음')}</nav>`}
    </main>`;
  }
}
const captions=['앞표지','표지의 그림 확대','해변 그림과 산문','실내 풍경','흑백 드로잉','만화와 산문','다채로운 색의 그림','숲 그림과 산문','서가와 인물','날아가는 새','보랏빛 밤 풍경','색연필 드로잉'];
class IndiePhotos extends LitElement{
  static properties={index:{state:true}};
  declare index:number;
  constructor(){super();this.index=0}
  static styles=[common,css`
    figure{max-width:760px;margin:auto}
    .print{display:block;width:100%;overflow:hidden;background:#ebe9df;cursor:zoom-in}
    .photo{width:100%;height:min(106cqw,680px);object-fit:contain}
    .print[aria-pressed=true]{cursor:zoom-out}
    .print[aria-pressed=true] img{transform:scale(1.85);transform-origin:var(--point,center)}
    @media(prefers-reduced-motion:no-preference){.photo{transition:transform .28s ease}}
    figcaption{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 0;font-size:15px}
    .index{display:grid;grid-template-columns:repeat(12,1fr);gap:4px}
    .index button{border:2px solid transparent;padding:1px}
    .index button:is([aria-pressed=true],:hover){border-color:var(--ink)}
    .index img{width:100%;aspect-ratio:3/4;object-fit:cover}
    @container(max-width:560px){.index{grid-template-columns:repeat(6,1fr)}}
  `];
  private center(event:PointerEvent){
    const button=event.currentTarget as HTMLButtonElement;
    if(button.ariaPressed!=='true')return;
    const bounds=button.getBoundingClientRect();
    button.style.setProperty('--point',`${event.clientX-bounds.left}px ${event.clientY-bounds.top}px`);
  }
  render(){return html`<figure>
    <button class="print" aria-pressed="false" aria-label="사진 확대" @pointermove=${this.center}
      @click=${(event:Event)=>{
        const target=event.currentTarget as HTMLButtonElement;
        target.style.removeProperty('--point');
        target.ariaPressed=String(target.ariaPressed!=='true');
      }}><img class="photo" src=${photos[this.index]} alt=${captions[this.index]}></button>
    <figcaption aria-live="polite"><span><span class="folio">Fig. ${String(this.index+1).padStart(2,'0')}</span>　${captions[this.index]}</span><span>${this.index+1} / ${photos.length}</span></figcaption>
    <div class="index" role="group" aria-label="책 사진 선택">${photos.map((src,i)=>html`<button aria-pressed=${i===this.index} aria-label=${captions[i]} @click=${()=>{
      this.renderRoot.querySelector<HTMLButtonElement>('.print')!.ariaPressed='false';
      this.index=i;
    }}><img src=${src} alt=""></button>`)}</div></figure>`}
}
class IndieSize extends LitElement{
  static styles=[common,css`
    .format{display:flex;align-items:center;flex-wrap:wrap;gap:8px 14px;font-size:17px}.oval{font-size:14px;min-height:36px;padding:6px 14px}
    figure{display:flex;justify-content:center;align-items:flex-end;gap:10%;margin:28px 0 16px}figure div{background:white;width:50%;aspect-ratio:210/297;display:grid;place-items:center;border:1px solid #aaa}
    figure img{height:auto}figcaption{display:flex;justify-content:space-around;gap:16px;text-align:center;font-size:15px}
  `];
  render(){return html`<div class="format"><span>${info.facts[0][1]}</span><button class="oval" aria-haspopup="dialog" @click=${()=>this.renderRoot.querySelector('dialog')!.showModal()}>크기 비교하기</button></div>
    <dialog aria-label="A4 용지와 책 크기 비교"><header>A4 용지와 책 크기 비교<button aria-label="닫기" @click=${()=>this.renderRoot.querySelector('dialog')!.close()}>×</button></header><p>${selected.title}</p>
      <figure><div>A4</div><img style=${`width:${50*info.width/210}%;aspect-ratio:${info.width}/${info.height}`} src=${selected.cover} alt=${selected.title}></figure>
      <figcaption><span>A4<br>210 × 297mm</span><span>책<br>${info.width} × ${info.height}mm</span></figcaption>
    </dialog>`}
}
class IndieQuantity extends LitElement{
  static properties={count:{state:true}};
  declare count:number;
  constructor(){super();this.count=1}
  static styles=[common,css`
    :host{container-type:normal;width:fit-content}div{display:flex;align-items:center;border:1px solid}button{font-size:22px;width:40px;height:40px;line-height:1}
    input{width:58px;height:40px;appearance:textfield;text-align:center;border-inline:1px solid;font-size:17px}input::-webkit-inner-spin-button{display:none}
  `];
  private updateCount(value:number){
    if(!Number.isSafeInteger(value)||value<1)return;
    this.count=value;this.dispatchEvent(new CustomEvent('quantity',{detail:value}));
  }
  render(){return html`<div><button aria-label="수량 감소" ?disabled=${this.count===1} @click=${()=>this.updateCount(this.count-1)}>−</button><input type="number" aria-label="수량" min="1" .value=${String(this.count)}
    @input=${(e:Event)=>this.updateCount((e.target as HTMLInputElement).valueAsNumber)} @change=${(e:Event)=>(e.target as HTMLInputElement).value=String(this.count)}><button aria-label="수량 증가" @click=${()=>this.updateCount(this.count+1)}>+</button></div>`}
}
class Edition extends LitElement{
  static properties={count:{state:true}};
  declare count:number;
  constructor(){super();this.count=1}
  static styles=[common,layout,css`
    article{display:grid;grid-template-columns:1.1fr 1fr;gap:4cqw;margin:32px 0 52px}
    h1{font:normal clamp(34px,4.75cqw,72px)/1.14 Batang,"AppleMyungjo","Noto Serif KR",serif;margin:28px 0 20px;letter-spacing:-.078em;text-wrap:balance}
    .stamp{display:inline-grid;place-items:center;min-width:88px;padding:8px 18px;color:var(--ink);border:1px solid;border-radius:50%;transform:rotate(-8deg)}
    .byline,.total,.section,.actions{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}
    .byline{font-size:19px}.byline strong{font-size:23px}dl{border-block:1px solid;margin:20px 0;display:grid;grid-template-columns:86px 1fr;align-items:center;gap:8px 0;padding:14px 0;font-size:17px}
    dt{color:#545450}dd{margin:0}.description{font-size:clamp(16px,1.24cqw,18px);line-height:1.75}
    .description p:first-child{font-family:Batang,"AppleMyungjo",serif;font-size:1.25em;margin-bottom:8px}
    .shipping{display:inline-block;color:var(--ink);padding:6px 0;margin:18px 0 12px;border-bottom:1px solid}
    .total strong{font-size:21px}.actions{margin-top:18px;justify-content:flex-end;gap:24px}.actions .oval{font-size:18px;min-height:50px;padding:10px 24px}
    .actions button{background:#191914;color:#f7f6ef}.actions button:hover{background:var(--ink);border-color:var(--ink)}
    h2{border-top:1px solid;padding:18px 0 0;font-size:22px;font-weight:400}
    h2 em{font:italic clamp(36px,5cqw,72px)/1 "Times New Roman",serif;letter-spacing:-.065em;margin-right:18px}
    .section button{text-decoration:underline;text-underline-offset:4px}
    @container(max-width:990px){article{grid-template-columns:1fr 1fr;gap:24px}dl{grid-template-columns:70px 1fr;font-size:15px}.actions{gap:10px;justify-content:space-between}.actions .oval{padding:8px 14px;font-size:16px}}
    @container(max-width:730px){article{grid-template-columns:1fr}gyol-indie-photos{width:min(100%,480px);margin:auto}.actions{justify-content:flex-start}}
  `];
  render(){
    const total=this.count*price;
    return html`<main><gyol-indie-header></gyol-indie-header>
      <article><gyol-indie-photos></gyol-indie-photos><section>
        <div class="section"><span class="stamp">${selected.title.match(/^\[(.*?)\]/)?.[1]}</span><button @click=${()=>this.renderRoot.querySelector('h2')!.focus()}>관련 도서 보기 ↓</button></div>
        <h1>${selected.title.replace(/^\[.*?\] /,'')}</h1>
        <div class="byline"><span>${info.publisher}</span><strong>${selected.price}</strong></div>
        <dl>${info.facts.map(([key,value],i)=>html`<dt>${key}</dt><dd class=${key==='페이지'?'pages':''}>${i===0?html`<gyol-indie-size></gyol-indie-size>`:value}</dd>`)}</dl>
        <div class="description">${info.description.split(/\n+/).map(line=>html`<p>${line}</p>`)}</div>
        <div aria-live="polite"><p class="shipping">${total>=freeShipping?'무료 배송 적용':`무료 배송까지 ${money.format(freeShipping-total)}원`} · ${money.format(freeShipping)}원 이상 무료 배송</p></div>
        <div class="total"><gyol-indie-quantity @quantity=${(e:CustomEvent<number>)=>this.count=e.detail}></gyol-indie-quantity><span aria-live="polite">총 상품금액 (${this.count}권) <strong>${money.format(total)}원</strong></span></div>
        <div class="actions"><a class="oval" href=${selected.url} target="_blank" rel="noopener noreferrer" aria-label="유어마인드에서 바로 구매하기">바로 구매하기</a><button class="oval" @click=${()=>this.renderRoot.querySelector<IndieHeader>('gyol-indie-header')!.showCart(this.count)}>장바구니 담기</button></div>
      </section></article>
      <h2 tabindex="-1"><em>Also on the shelf</em>관련 도서</h2>
      <div class="shelf">${related.map(book=>html`<gyol-indie-card .book=${book}></gyol-indie-card>`)}</div>
    </main>`;
  }
}
customElements.define('gyol-indie-header',IndieHeader);
customElements.define('gyol-indie-card',IndieCard);
customElements.define('gyol-indie-photos',IndiePhotos);
customElements.define('gyol-indie-size',IndieSize);
customElements.define('gyol-indie-quantity',IndieQuantity);
customElements.define('gyol-editions',Editions);
customElements.define('gyol-edition',Edition);
