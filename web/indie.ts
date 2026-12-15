import {LitElement,css,html,nothing} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import data from './indie-data.json' with {type:'json'};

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
  :host{display:block;background:#f7f6ef;color:#111;font:16px/1.5 Inter,"Noto Sans KR","Malgun Gothic",sans-serif;word-break:keep-all;overflow-wrap:anywhere;letter-spacing:-.025em;container-type:inline-size}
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
    nav,.links,form{display:flex;align-items:center}nav{gap:clamp(14px,2.3cqw,36px);padding:16px 0;border-bottom:1px solid;font-size:clamp(17px,2cqw,24px);line-height:1.3}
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
  static properties={book:{attribute:false}};
  declare book:typeof books[number];
  constructor(){super();this.book=books[0]}
  static styles=[common,css`
    :host{height:100%}a{display:flex;flex-direction:column;height:100%;padding:18px 0;border-bottom:1px solid #111}
    img{width:100%;height:clamp(160px,84cqw,254px);object-fit:contain;object-position:center bottom;margin-bottom:16px}
    .title{font-size:clamp(16px,6cqw,20px);font-weight:600;line-height:1.4;margin-bottom:12px}
    .line{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-top:auto;font-size:clamp(14px,5cqw,16px)}
    .price{white-space:nowrap;font-weight:600;margin-left:auto}a:hover{text-decoration:none}a:hover .title{text-decoration:underline;text-underline-offset:4px}
    @container(max-width:190px){.line{flex-wrap:wrap}img{height:132px}}
  `];
  render(){
    const {title,author,cover,price,url}=this.book;
    return html`<a href=${url} target="_blank" rel="noopener noreferrer"><img src=${cover} alt=""><span class="title">${title}</span><span class="line">${author}<span class="price">${price}</span></span></a>`;
  }
}
const layout=css`
  main{padding:0 clamp(16px,3cqw,44px) 28px}.shelf{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px clamp(16px,2.4cqw,36px)}
  @container(max-width:920px){.shelf{grid-template-columns:repeat(3,minmax(0,1fr))}}
  @container(max-width:650px){.shelf{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @container(max-width:340px){.shelf{grid-template-columns:1fr}}
`;
class Editions extends LitElement{
  static properties={query:{state:true}};
  declare query:string;
  constructor(){super();this.query=''}
  static styles=[common,layout,css`
    header{display:flex;gap:14px;align-items:baseline;flex-wrap:wrap;padding:22px 0 16px;border-bottom:1px solid}
    h1{font-size:clamp(32px,4.2cqw,60px);font-weight:500;letter-spacing:-.045em;line-height:1}
    nav{display:flex;align-items:center;flex-wrap:wrap;gap:10px 22px}header nav{margin-left:auto;font-size:17px}
    .empty{padding:60px 0;text-align:center}.pages{padding-top:28px;justify-content:center}.pages a,.pages strong{padding:6px 9px}.pages strong{text-decoration:underline;text-underline-offset:6px}
    @container(max-width:1000px){header nav{width:100%;font-size:15px}}@container(max-width:520px){nav{gap:8px 12px}}
  `];
  render(){
    const matches=byQuery(this.query);
    return html`<main><gyol-indie-header filter @query=${(e:CustomEvent<string>)=>this.query=e.detail}></gyol-indie-header>
      <header><h1>BOOKS</h1><span role="status">첫 페이지 · ${matches.length}권</span>
        <nav aria-label="책 분류">${nav.menu.find(entry=>entry.name==='BOOKS')!.children.map(item=>link(item.url,item.name))}</nav>
      </header>
      ${matches.length?html`<div class="shelf">${repeat(matches,b=>b.url,b=>html`<gyol-indie-card .book=${b}></gyol-indie-card>`)}</div>`:html`<p class="empty">첫 페이지에서 찾지 못했습니다. 다른 제목이나 작가를 입력해 주세요.</p>`}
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
    figure{max-width:700px;margin:auto;display:grid;grid-template-columns:1fr 30%;gap:14px}
    .photo{width:100%;aspect-ratio:3/4;object-fit:contain}figcaption{display:flex;justify-content:space-between;gap:8px;padding-top:10px;font-size:15px}
    .index{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;align-self:start}
    button{border:2px solid transparent;padding:2px}button[aria-pressed=true],button:hover{border-color:#111}
    button img{width:100%;aspect-ratio:1;object-fit:cover}
    @container(max-width:490px){figure{grid-template-columns:1fr}.index{grid-template-columns:repeat(6,1fr);gap:2px}.photo{max-height:490px}}
  `];
  render(){return html`<figure><div><img class="photo" src=${photos[this.index]} alt=${captions[this.index]}><figcaption aria-live="polite"><span>${captions[this.index]}</span><span>${this.index+1} / ${photos.length}</span></figcaption></div>
    <div class="index" role="group" aria-label="책 사진 선택">${photos.map((src,i)=>html`<button aria-pressed=${i===this.index} aria-label=${captions[i]} @click=${()=>this.index=i}><img src=${src} alt=""></button>`)}</div></figure>`}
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
    article{display:grid;grid-template-columns:1.1fr 1fr;gap:4cqw;margin:30px 0 38px}h1{font-size:clamp(26px,2.7cqw,40px);margin:4px 0 12px;letter-spacing:-.04em}
    .byline,.total,.section,.actions{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}
    .byline{font-size:19px}.byline strong{font-size:23px}dl{border-block:1px solid;margin:20px 0;display:grid;grid-template-columns:86px 1fr;align-items:center;gap:8px 0;padding:14px 0;font-size:17px}
    dt{color:#545450}dd{margin:0}.description{font-size:clamp(16px,1.3cqw,19px);line-height:1.7}.shipping{background:#fff5a7;padding:10px 14px;margin:20px 0 16px}
    .total strong{font-size:21px}.actions{margin-top:18px;justify-content:flex-end;gap:24px}.actions .oval{font-size:18px;min-height:50px;padding:10px 24px}
    h2{border-block:1px solid;padding:14px 0;font-size:26px}.section button{text-decoration:underline;text-underline-offset:4px}
    @container(max-width:990px){article{grid-template-columns:1fr 1fr;gap:24px}dl{grid-template-columns:70px 1fr;font-size:15px}.actions{gap:10px;justify-content:space-between}.actions .oval{padding:8px 14px;font-size:16px}}
    @container(max-width:730px){article{grid-template-columns:1fr}gyol-indie-photos{width:min(100%,480px);margin:auto}.actions{justify-content:flex-start}}
  `];
  render(){
    const total=this.count*price;
    return html`<main><gyol-indie-header></gyol-indie-header>
      <article><gyol-indie-photos></gyol-indie-photos><section>
        <div class="section"><span>${selected.title.match(/^\[.*?\]/)?.[0]}</span><button @click=${()=>this.renderRoot.querySelector('h2')!.focus()}>관련상품 보기</button></div>
        <h1>${selected.title.replace(/^\[.*?\] /,'')}</h1>
        <div class="byline"><span>${info.publisher}</span><strong>${selected.price}</strong></div>
        <dl>${info.facts.map(([key,value],i)=>html`<dt>${key}</dt><dd class=${key==='페이지'?'pages':''}>${i===0?html`<gyol-indie-size></gyol-indie-size>`:value}</dd>`)}</dl>
        <div class="description">${info.description.split(/\n+/).map(line=>html`<p>${line}</p>`)}</div>
        <div aria-live="polite"><p class="shipping">${info.shipping}${total>=freeShipping?' · 무료 배송 적용':` · ${money.format(freeShipping-total)}원 남음`}</p></div>
        <div class="total"><gyol-indie-quantity @quantity=${(e:CustomEvent<number>)=>this.count=e.detail}></gyol-indie-quantity><span aria-live="polite">총 상품금액 (${this.count}권) <strong>${money.format(total)}원</strong></span></div>
        <div class="actions"><a class="oval" href=${selected.url} target="_blank" rel="noopener noreferrer" aria-label="유어마인드에서 바로 구매하기">바로 구매하기</a><button class="oval" @click=${()=>this.renderRoot.querySelector<IndieHeader>('gyol-indie-header')!.showCart(this.count)}>장바구니 담기</button></div>
      </section></article>
      <h2 tabindex="-1">관련 상품</h2>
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
