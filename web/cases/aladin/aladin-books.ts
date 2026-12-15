import {LitElement,css,html,nothing,unsafeCSS} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {badge,button,modal,rating,selection} from '../../../system/index.ts';
import styles from '../../../system/styles.css';
import data from './aladin-books-data.json' with {type:'json'};

// Ranks refer to the original listings, not the excerpt.
type Book = (typeof data.best[number] | typeof data.recent[number]) & {
  promo?:string; promoUrl?:string; credit?:string; subtitle?:string; choice?:boolean;
  points?:number; score?:number; reviews?:number; dispatch?:number; note?:string;
  ebook?:number; ebookUrl?:string; mileage?:number; delivery?:string;
};
const currency=new Intl.NumberFormat('ko-KR');
const money=(amount:number)=>currency.format(amount)+'원';
const common=css`
  :host{display:block;min-width:0;color-scheme:light}
  :host([hidden]){display:none}
  .ds-root{--ds-brand:#ce246f;--ds-button-radius:4px;--ds-canvas:white;--ds-ink:#34383e;--ds-accent-ink:#164d91;font:14px/1.5 var(--ds-font);word-break:keep-all;overflow-wrap:anywhere}
  a{color:inherit;text-decoration:none}
  a:hover{text-decoration:underline}
  button,input{font:inherit;letter-spacing:inherit;color:inherit}
  button{background:none;border:0;cursor:pointer}
  .ds-dialog{zoom:calc(1 / var(--zoom,1));max-width:94vw;max-height:calc(var(--frame-height,100dvh) * .92);overflow:auto}
`;

class BookCover extends LitElement {
  static properties={book:{attribute:false}};
  declare book:Book;
  constructor(){super();this.book=data.best[0]}
  static styles=[unsafeCSS(styles),common,css`
    .ds-root{text-align:center;max-width:160px;margin:auto}
    img{display:block;width:100%;height:auto;margin:auto}
    button.preview{padding:0;font-size:13px;width:100%}
    button.preview:hover{color:#105b94;text-decoration:underline}
    .preview span{display:block;padding:6px 0}
    .ds-dialog img{max-height:calc(var(--frame-height,100dvh) * .65);object-fit:contain;width:min(320px,100%)}
  `];
  private expand(){
    const img=new Image();
    img.src=this.book.cover;
    img.alt=this.book.title+' 표지';
    const dialog=modal({id:'jacket',title:this.book.title,content:img,presentation:'media'});
    dialog.onclose=()=>dialog.remove();
    this.renderRoot.querySelector('.ds-root')!.append(dialog);
    dialog.showModal();
  }
  render(){return html`<div class="ds-root"><button class="preview" aria-haspopup="dialog" aria-label=${this.book.title+' 표지 크게보기'} @click=${this.expand}>
    <img src=${this.book.cover} alt=${this.book.title}><span>⊕ 크게보기</span>
  </button></div>`}
}
customElements.define('gyol-book-cover',BookCover);

const shelves=['주간 베스트','새로 나온 책'];
const lists=['장바구니','보관함','마이리스트'] as const;
type List=typeof lists[number];
const sortLabels=['등록일순','상품명순','저가격순','고가격순'];
class Books extends LitElement {
  static styles=[unsafeCSS(styles),common,css`
    :host{container-type:inline-size;background:white;text-align:left}
    .ds-root{max-width:960px;margin:auto;padding:12px clamp(10px,3cqw,28px) 24px}
    :host([rows-only]) .ds-root{padding:0}
    h1,h2,p,ul{margin:0}
    h1{font-size:24px;line-height:1.4}
    h2{font-size:18px;color:#101010;display:inline}
    header,.heading,.tools,.batch,.saved,.receipt li,.total{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap}
    header{border-bottom:2px solid #33afe9;padding-bottom:8px}
    header a{display:block;width:164px}
    header img{width:100%;display:block}
    .search{display:flex;align-items:center;gap:12px;flex:1;min-width:0;max-width:540px;border:1px solid transparent;border-radius:32px;background:linear-gradient(white,white) padding-box,linear-gradient(to right,#3c4aa1,#33afe9) border-box;padding:9px 16px;white-space:nowrap}
    .search input{flex:1;min-width:0;border:0;border-left:1px solid #ddd;padding:2px 8px;color:#243a8a}
    .search img{width:22px}
    .saved{justify-content:flex-end;gap:4px 12px;margin:6px 0;font-size:13px}
    .saved button{padding:4px 0}
    .saved button:hover{color:var(--ds-brand);text-decoration:underline}
    .heading,.tools,.total{justify-content:space-between}
    .heading{margin:8px 0 12px}
    .heading span{font-size:13px;color:#595f66}
    .ds-choices{display:flex;gap:4px;flex-wrap:wrap}
    .ds-choices .ds-tab{font-size:15px;font-weight:500;border-radius:24px;min-height:38px;padding:5px 18px;color:#333;background:white;border:0}
    .ds-choices .ds-tab:hover{background:#f0f4f7}
    .ds-choices .ds-tab[aria-pressed=true]{background:black;color:white}
    .tools{margin-top:16px;border-block:1px solid #d8d8d8;padding:5px 0;font-size:13px}
    .tools .ds-tab{font-size:13px;padding:4px 7px;min-height:30px;border-radius:0}
    .tools .ds-tab[aria-pressed=true]{background:white;color:#111;font-weight:700;box-shadow:inset 0 -2px #171717}
    .batch{justify-content:flex-end;gap:5px;margin-top:10px}
    .batch output{margin-right:auto;font-size:13px}
    .batch .ds-button{font-size:13px;min-height:30px;font-weight:400;padding:4px 8px;background:white;color:#34383e;border:1px solid #c6cbd0;box-shadow:none}
    .batch .ds-button:enabled:hover{border-color:var(--ds-brand);color:var(--ds-brand)}
    .batch .ds-button:disabled{opacity:.6}
    article{display:grid;grid-template-columns:24px minmax(110px,17%) 1fr 82px;gap:12px;padding:20px 0;align-items:start;border-bottom:1px solid #e2e5e8}
    article:has(:checked){background:#fff8fb}
    label.pick{display:grid;gap:6px;cursor:pointer;padding:3px}
    input[type=checkbox]{accent-color:#ce246f;width:16px;height:16px;margin:0;cursor:pointer}
    p{margin:5px 0}
    .promo,.sale,.discount{color:#c41c66}
    .promo{font-weight:600}
    .subtitle{color:#696969}
    .sale{font-size:16px}
    .price{font-variant-numeric:tabular-nums}
    .rating .ds-rating{font-size:14px;vertical-align:middle;gap:1px}
    .rating .ds-rating span{font-size:15px}
    .delivery{margin-top:16px}
    .delivery .ds-badge{font-size:12px;color:#9d4300;background:#fff0cf;min-height:22px;padding:2px 6px;border:0;border-radius:4px}
    .note{font-size:13px;color:#4d535b}
    .ebook a{padding:2px 6px;border:1px solid #ccc;border-radius:4px;font-size:12px}
    .actions{display:grid;gap:6px}
    .actions .ds-button{font-size:13px;min-height:36px;white-space:pre-line;padding:5px 7px;box-shadow:none}
    .actions .ds-button:last-child{border-color:#d5d8da;color:#333}
    .empty{padding:50px 10px;text-align:center}
    .receipt{list-style:none;padding:0}
    .receipt li{border-bottom:1px solid #ddd;padding:10px 0}
    .receipt img{width:46px}
    .receipt a{flex:1;min-width:85px}
    .total{padding:12px 0;font-size:16px}
    @container(max-width:660px){
      header{gap:0}
      header a{width:104px}
      .search{gap:6px;padding:6px 10px;font-size:13px}
      .search img{width:16px}
      article{grid-template-columns:18px minmax(80px,22%) minmax(0,1fr);gap:8px}
      .actions{grid-column:2/-1;display:flex;flex-wrap:wrap}
      .actions .ds-button{flex:auto;white-space:normal}
      .batch output{width:100%}
      h2{font-size:16px}
      .ds-root{font-size:13px}
      .delivery{margin-top:10px}
      label.pick{padding:3px 0}
    }
    @container(max-width:390px){
      .search span{display:none}
      .search input{border-left:none}
      .batch .ds-button{padding:4px;font-size:12px}
      .heading{gap:2px}
    }
  `];
  private shelf=0;
  private sort=0;
  private query='';
  private chosen=new Set<Book>();
  private saved:Record<List,Set<Book>>={'장바구니':new Set(),'보관함':new Set(),'마이리스트':new Set()};
  private switcher=selection('국내도서 목록',shelves,index=>{this.shelf=index;this.requestUpdate()});
  private sorting=selection('새로 나온 책 정렬',sortLabels,index=>{this.sort=index;this.requestUpdate()});
  private all=button('전체선택',{variant:'outline',size:'sm',onClick:()=>{
    const rows=this.rows();
    const selected=rows.every(book=>this.chosen.has(book));
    for(const book of rows) selected?this.chosen.delete(book):this.chosen.add(book);
    this.requestUpdate();
  }});
  private batch=lists.map(name=>button(name+' 담기',{variant:'outline',size:'sm',onClick:()=>this.review(name,this.rows().filter(book=>this.chosen.has(book)))}));
  private rows(){
    const source:Book[]=this.shelf===0?data.best:data.recent;
    if(!this.query && (!this.shelf || !this.sort))return source;
    const rows=this.query?source.filter(book=>[book.title,book.author,book.publisher,book.credit,book.subtitle].some(text=>text?.toLowerCase().includes(this.query))):source.slice();
    if(this.shelf===1 && this.sort) rows.sort((a,b)=>this.sort===1?a.title.localeCompare(b.title,'ko'):(a.sale-b.sale)*(this.sort===2?1:-1));
    return rows;
  }
  private review(name:List,add:Book[]=[]){
    const books=this.saved[name];
    for(const book of add)books.add(book);
    const content=document.createElement('div');
    const dialog=modal({id:'books',title:name+' · 미리보기',content});
    const list=document.createElement('ul');
    list.className='receipt';
    const total=document.createElement('div');total.className='total';total.ariaLive='polite';
    let amount=0;
    const updateTotal=()=>{
      total.textContent=books.size?`${books.size}종 · 판매가 합계 ${money(amount)}`:`${name}에 담긴 도서가 없습니다.`;
      this.requestUpdate();
    };
    for(const book of books){
      const row=document.createElement('li');
      const img=new Image();img.src=book.cover;img.alt='';
      const link=document.createElement('a');link.href=book.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=book.title;
      const remove=button('삭제',{variant:'outline',size:'sm',onClick:()=>{
        const next=row.nextElementSibling??row.previousElementSibling;
        books.delete(book);row.remove();
        amount-=book.sale;
        updateTotal();
        (next?.querySelector('button')??dialog.querySelector('button'))!.focus();
      }});
      remove.ariaLabel=book.title+' 삭제';
      row.append(img,link,money(book.sale),remove);list.append(row);amount+=book.sale;
    }
    updateTotal();
    content.append(list,total,'이 화면에만 저장되며 실제 주문이나 계정에는 반영되지 않습니다.');
    dialog.onclose=()=>dialog.remove();
    this.renderRoot.querySelector('.ds-root')!.append(dialog);
    dialog.showModal();
  }
  private delivery(book:Book){
    const text=book.delivery??(book.dispatch?`지금 택배로 주문하면 12월 ${book.dispatch}일 출고`:'양탄자배송 내일 아침 7시 출근전 배송');
    if(text.startsWith('지금 택배로 주문하면 '))return html`지금 <b>택배</b>로 주문하면 <b>${text.slice('지금 택배로 주문하면 '.length)}</b>`;
    if(text.startsWith('양탄자배송'))return html`${badge('양탄자배송')} ${text.slice('양탄자배송'.length).trim()}`;
    return text;
  }
  private row(book:Book){
    const promo=book.promoUrl?html`<a href=${book.promoUrl} target="_blank" rel="noopener noreferrer">${book.promo}</a>`:book.promo;
    const prefix=book.reserved?'예약\n':'';
    return html`<article>
      <label class="pick">${book.rank}.<input aria-label=${book.title+' 선택'} type="checkbox" .checked=${this.chosen.has(book)} @change=${(e:Event)=>{
        (e.target as HTMLInputElement).checked?this.chosen.add(book):this.chosen.delete(book);this.requestUpdate();
      }}></label>
      <gyol-book-cover .book=${book}></gyol-book-cover>
      <div>
        ${promo?html`<p class="promo">${promo}</p>`:nothing}
        ${this.shelf===0?'[국내도서] ':nothing}<h2><a href=${book.url} target="_blank" rel="noopener noreferrer">${book.title}</a></h2>
        ${book.subtitle?html`<span class="subtitle"> - ${book.subtitle}</span>`:nothing}
        ${book.choice?badge('Choice','success'):nothing}
        <p>${book.author} (지은이)${book.credit?', '+book.credit:''} | ${book.publisher} | ${book.date}</p>
        <p class="price">${money(book.list)} → <strong class="sale">${money(book.sale)}</strong> (<span class="discount">${Math.round(100*(1-book.sale/book.list))}%</span>할인), 마일리지 <span class="discount">${money(book.mileage??book.list*.05)}</span></p>
        ${book.points?html`<p class="rating">${book.score?html`${rating('평점',book.score)} (${book.reviews}) | `:nothing}세일즈포인트 : <b>${currency.format(book.points)}</b></p>`:nothing}
        <p class="delivery">${this.delivery(book)}</p>
        ${book.note?html`<p class="note">${book.note}</p>`:nothing}
        ${book.ebook?html`<p class="ebook">이 책의 전자책 : <b>${money(book.ebook)}</b> ${book.ebookUrl?html`<a href=${book.ebookUrl} target="_blank" rel="noopener noreferrer">보러 가기</a>`:nothing}</p>`:nothing}
      </div>
      <div class="actions">
        <button class="ds-button" aria-haspopup="dialog" @click=${()=>this.review('장바구니',[book])}>${prefix}장바구니</button>
        <a class="ds-button" data-variant="outline" href=${book.url} target="_blank" rel="noopener noreferrer" aria-label=${book.title+' 알라딘 상품 상세 열기'}>상품 보기</a>
        <button class="ds-button" data-variant="outline" aria-haspopup="dialog" @click=${()=>this.review('보관함',[book])}>보관함</button>
      </div>
    </article>`;
  }
  render(){
    const rows=this.rows();
    const items=repeat(rows,b=>b.url,b=>this.row(b));
    if(this.hasAttribute('rows-only'))return html`<div class="ds-root">${items}</div>`;
    const count=rows.reduce((n,book)=>n+Number(this.chosen.has(book)),0);
    this.all.disabled=!rows.length;
    this.all.textContent=count&&count===rows.length?'전체 해제':'전체선택';
    for(const action of this.batch)action.disabled=!count;
    return html`<main class="ds-root">
      <header><a href="https://www.aladin.co.kr/" target="_blank" rel="noopener noreferrer"><img src=${data.logo} alt="알라딘"></a>
        <label class="search"><span>국내도서</span><input type="search" aria-label="현재 목록 검색" placeholder="목록에서 제목, 저자, 출판사 검색" @input=${(e:Event)=>{this.query=(e.target as HTMLInputElement).value.trim().toLowerCase();this.requestUpdate()}}><img src=${data.search} alt=""></label>
      </header>
      <nav class="saved" aria-label="이 화면에 담은 도서">${lists.map(name=>html`<button aria-haspopup="dialog" @click=${()=>this.review(name)}>${name} (${this.saved[name].size})</button>`)}</nav>
      <div class="heading"><h1>${this.shelf?'새로 나온 책':'베스트셀러'}</h1><span>국내도서 · 종합 ㅣ ${this.shelf?'2026.12.14':data.bestDate} 발췌</span></div>
      ${this.switcher}
      <div class="tools"><span role="status">${this.shelf?'주목할만한 새 책':'주간 베스트'} <b>${rows.length}</b>종</span>${this.shelf?this.sorting:nothing}</div>
      <div class="batch"><output>${count} / ${rows.length}종 선택</output>${this.all}${this.batch}</div>
      ${rows.length?items:html`<p class="empty">현재 목록에 검색 결과가 없습니다.</p>`}
    </main>`;
  }
}
customElements.define('gyol-books',Books);
