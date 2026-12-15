import {LitElement, css, html, nothing, type PropertyValues} from 'lit';
import covers from './aladin-data.json' with {type:'json'};
import example from './aladin.json' with {type:'json'};

// 알라딘 전자책 상세, 2026-12-15. Coupon and card prices are conditional, not checkout totals.
const single={
  title:'듄 1부 : 듄', author:'프랭크 허버트', translator:'김승욱', publisher:'황금가지', date:'2021-02-04',
  cover:covers.single, url:example.url, period:'90일', rental:'10,000', rentCard:'8,500', rentPoints:'500',
  list:'20,000', purchase:'18,000', buyCard:'15,300', points:'1,000', deduction:'810', sales:'7,318',
};
const set={
  title:'버지니아 울프 산문선', author:'버지니아 울프', translator:'최애리', publisher:'열린책들', date:'2022-06-15',
  cover:covers.bundle, url:'https://www.aladin.co.kr/shop/wproduct.aspx?ItemId=296559579', period:'50년', rental:'19,600', rentCard:'16,660', rentPoints:'980',
  list:'39,200', purchase:'39,200', buyCard:'29,988', points:'1,960', deduction:'1,770', sales:'1,451',
};
const cardUrl='https://www.aladin.co.kr/events/wevent.aspx?EventId=310082';
const viewerUrl='https://www.aladin.co.kr/events/wevent_ebook.aspx?EventId=212360';
const styles=css`
  :host{display:block;container-type:inline-size;min-width:0;background:white;color:#222;color-scheme:light;font:15px/1.5 Pretendard,system-ui,'Malgun Gothic',sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.025em;word-break:keep-all;overflow-wrap:anywhere;text-align:left;--pink:var(--gyol-accent,#bd1f70);--blue:#0f4e8a;--line:#d2d9df;--sky:#33afe9}
  :host([hidden]){display:none}
  *,*::before,*::after{box-sizing:border-box}
  h2,h3,p,figure,dl,dd,ul{margin:0}
  button,a,select,input{font:inherit;color:inherit;letter-spacing:inherit;min-width:0;cursor:pointer}
  button,select{border:1px solid #afbdca;border-radius:var(--gyol-radius,6px);background:#fff;color:var(--blue);font-weight:650;padding:6px 10px}
  a{color:var(--blue);text-underline-offset:3px;text-decoration:none}
  a:hover{text-decoration:underline}
  button:hover,select:hover{background:#edf7fc}
  :focus-visible{outline:3px solid var(--gyol-focus,#1055bf);outline-offset:2px}
  .price{font-size:23px;line-height:1.3;color:var(--pink);white-space:nowrap}
  .price small{font-size:15px}
  .note{font-size:13px;color:#505961}
  .row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
  dialog{zoom:calc(1 / var(--zoom,1));inset-block:var(--frame-top,0px) var(--frame-bottom,0px);color:inherit;background:#fff;border:none;border-radius:12px;width:min(430px,94vw);max-height:calc(var(--frame-height,100dvh) * .9);padding:20px;box-shadow:0 12px 60px #08172933}
  dialog::backdrop{background:#0b142880}
  dialog header{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:2px solid var(--sky);padding-bottom:12px;margin-bottom:15px}
  dialog header button{flex:none;min-height:38px}
  dialog p{margin:12px 0}
  dialog a{display:inline-block;text-decoration:underline;font-weight:650;padding:6px 0}
`;
const dismiss=html`<button autofocus @click=${(event:Event)=>(event.currentTarget as HTMLButtonElement).closest('dialog')!.close()}>닫기</button>`;

class AladinSlide extends LitElement {
  static properties={index:{type:Number}};
  declare index:number;
  constructor(){super();this.index=0;}
  static styles=[styles,css`
    a{height:170px;padding:14px;display:grid;grid-template-columns:min(35%,96px) 1fr;gap:clamp(9px,4cqi,20px);align-items:center;color:inherit}
    img{width:100%;height:142px;object-fit:contain}
    strong,span,b{display:block}
    strong{font-size:clamp(15px,5cqi,19px);line-height:1.3;color:var(--blue)}
    span{font-size:13px;margin:5px 0 12px;color:#505961}
    b{color:var(--pink);font-size:15px}
    a:focus-visible{outline-offset:-3px}
    @container(max-width:230px){a{padding:8px;grid-template-columns:30% 1fr;gap:6px}span{font-size:12px;margin:4px 0}b{font-size:13px}}
  `];
  render(){
    const book=this.index===1?set:single;
    return html`<a href=${book.url} lang="ko" target="_blank" rel="noopener noreferrer">
      <img src=${book.cover} alt=""><div><strong>${book.title}</strong><span>${book.author} · ${book.publisher}</span>
      ${book.period} 대여 <b>${book.rental}원</b></div></a>`;
  }
}

class AladinPrices extends LitElement {
  static properties={bundle:{type:Boolean},info:{state:true}};
  declare bundle:boolean;
  declare info:'대여'|'구매'|'대여 쿠폰'|'구매 쿠폰';
  constructor(){super();this.bundle=false;this.info='대여';}
  static styles=[styles,css`
    section{display:grid;grid-template-columns:64px minmax(0,1fr);border-top:2px solid var(--sky);border-bottom:1px solid #b8c2cb}
    section+section{border-top:0}
    h3{background:#f8f9fa;text-align:center;padding:15px 2px;font-size:17px}
    .terms{padding:10px 12px;display:grid;grid-template-columns:130px 94px minmax(0,1fr);align-items:center;gap:6px 0}
    .amount{text-align:right;white-space:nowrap}
    .extra{padding-left:12px;color:#505961;font-size:13px}
    .period,.card{font-size:18px}
    .card small{font-size:15px}
    .info{border:0;padding:2px 0;min-height:30px;color:#323d48;font-weight:400;justify-self:start;text-align:left}
    .info span{color:var(--blue);font-weight:bold}
    .coupon{border-radius:3px;padding:5px 8px;font-size:13px;border-color:var(--pink);color:#911650;justify-self:start}
    .coupon.rent{grid-column:2/-1}
    .benefits{grid-column:1/-1;border-block:1px solid #e1e5e9;padding:10px 0;margin:3px 0}
    .benefits a{font-weight:650}
    dl{margin-top:8px;display:grid;grid-template-columns:max-content 1fr;gap:5px 12px;font-size:14px}
    @container(max-width:450px){
      section{grid-template-columns:48px minmax(0,1fr)}
      .terms{grid-template-columns:115px 88px minmax(0,1fr);padding:10px 8px;font-size:14px}
      .extra{font-size:12px;padding-left:8px}
      dl{font-size:13px;gap:5px 9px}
    }
    @container(max-width:385px){
      section{grid-template-columns:minmax(0,1fr)}h3{font-size:15px;text-align:left;padding:6px 8px}
      .terms{grid-template-columns:minmax(110px,1fr) 96px;gap:4px 0}
      .extra{grid-column:1/-1;text-align:right;padding-left:0}
      .coupon.rent{grid-column:1/-1;justify-self:end}
    }
    @container(max-width:230px){.terms{grid-template-columns:1fr auto;padding-inline:2px;font-size:13px}dl{grid-template-columns:1fr}dd{padding-bottom:6px}.price{font-size:19px}}
  `];
  private async explain(info:AladinPrices['info']){
    this.info=info;
    await this.updateComplete;
    this.renderRoot.querySelector('dialog')!.showModal();
  }
  private cardPrice(mode:'대여'|'구매',price:string){
    return html`<button class="info" aria-label="${mode} 카드최대혜택가 안내" aria-haspopup="dialog" @click=${()=>this.explain(mode)}>카드최대혜택가 <span aria-hidden="true">ⓘ</span></button>
      <strong class="amount card">${price}<small>원</small></strong><span class="extra">${this.bundle&&mode==='구매'?'(+할인쿠폰 적용 시)':nothing}</span>`;
  }
  render(){
    const book=this.bundle?set:single;
    const coupon=this.info.endsWith('쿠폰');
    return html`<div lang="ko">
      <section aria-labelledby="rent"><h3 id="rent">대여</h3><div class="terms">
        <strong class="period">${book.period}</strong><strong class="amount price">${book.rental}<small>원</small></strong><span class="extra">+ ${book.rentPoints}원(5%)</span>
        ${this.cardPrice('대여',book.rentCard)}
        <span>추가할인</span><button class="coupon rent" aria-haspopup="dialog" @click=${()=>this.explain('대여 쿠폰')}>최대 20% 할인쿠폰 받기 ↓</button>
      </div></section>
      <section aria-labelledby="buy"><h3 id="buy">구매</h3><div class="terms">
        <span>전자책정가</span><span class="amount">${this.bundle?`${book.list}원`:html`<del>${book.list}원</del>`}</span><span class="extra"></span>
        <span>판매가</span><strong class="amount price">${book.purchase}<small>원</small></strong><span class="extra">${this.bundle?nothing:'(10%, 2,000원 할인)'}</span>
        ${this.bundle?html`<span>쿠폰할인가</span><strong class="amount card">35,280<small>원</small></strong><span class="extra"><button class="coupon" aria-haspopup="dialog" @click=${()=>this.explain('구매 쿠폰')}>10% 할인쿠폰 받기 ↓</button></span>`:nothing}
        ${this.cardPrice('구매',book.buyCard)}
        <div class="benefits"><a target="_blank" rel="noopener noreferrer" href=${cardUrl}>알라딘 만권당 삼성카드, 알라딘 15% 청구 할인 ›</a>
          <dl><dt>전월 30만원 이상 이용</dt><dd><b>최대 1만원 할인</b></dd>
          <dt>전월 60만원 이상 이용</dt><dd><b>최대 2만원 할인</b></dd>
          <dt>발급월 +1개월까지</dt><dd>전월 실적이 없어도 최대 1만원 혜택 제공</dd></dl>
        </div>
        <span>마일리지</span><span class="amount">${book.points}원</span><span class="extra">(5%)</span>
      </div></section>
      <dialog aria-labelledby="benefit-heading"><header><h3 id="benefit-heading">${this.info}${coupon?'':' 카드최대혜택가'}</h3>${dismiss}</header>
        ${coupon?html`<p>${book.title} · ${this.info==='대여 쿠폰'?`${book.period} 대여 시 최대 20% 할인`:'10% 할인 적용 시 구매가 35,280원'}</p>
          <p>쿠폰 발급과 사용 조건은 알라딘 상품 페이지에서 확인해 주세요. 예시 화면에서는 쿠폰이 발급되지 않습니다.</p>
          <a href=${book.url} target="_blank" rel="noopener noreferrer">알라딘에서 쿠폰 확인 ↗</a>`:html`
          <p>${this.info==='대여'?`${book.period} 대여료 ${book.rental}원`:this.bundle?'구매 쿠폰 적용가 35,280원':`판매가 ${book.purchase}원`}에서 알라딘 만권당 삼성카드로 15% 청구 할인 시 <strong>${this.info==='대여'?book.rentCard:book.buyCard}원</strong>입니다.</p>
          <p>전월 30만원 이상 이용 시 최대 1만원, 전월 60만원 이상 이용 시 최대 2만원까지 할인됩니다. 발급월부터 다음 달까지는 전월 실적 없이 최대 1만원까지 할인됩니다.</p>
          <a href=${cardUrl} target="_blank" rel="noopener noreferrer">카드 혜택 자세히 보기 ↗</a>`}
      </dialog>
    </div>`;
  }
}

class AladinOrder extends LitElement {
  static properties={bundle:{type:Boolean},rental:{state:true},action:{state:true},saved:{state:true},cart:{state:true}};
  declare bundle:boolean;
  declare rental:boolean;
  declare action:'장바구니'|'선물하기'|'주문 확인';
  declare saved:boolean;
  declare cart:boolean;
  constructor(){super();this.bundle=false;this.rental=false;this.action='주문 확인';this.saved=false;this.cart=false;}
  protected willUpdate(changes:PropertyValues){
    if(changes.has('bundle')){this.rental=false;this.saved=false;}
    if(changes.has('bundle')||changes.has('rental'))this.cart=false;
  }
  static styles=[styles,css`
    .row{gap:6px}
    label{display:flex;gap:6px;align-items:center;cursor:pointer;min-height:44px;padding:4px 10px;border:1px solid #aab7c2;border-radius:4px}
    label:has(:checked){border-color:#1685bb;box-shadow:inset 0 0 0 1px #1685bb;font-weight:700}
    label:has(:focus-visible){outline:3px solid var(--gyol-focus,#1055bf);outline-offset:2px}
    input{margin:0;accent-color:var(--pink);width:20px;height:20px}
    output{margin-left:auto;display:flex;align-items:center;gap:9px}
    .buttons{display:grid;grid-template-columns:1.85fr 1.5fr 1fr 1fr;gap:8px;margin:13px 0 10px}
    .buttons button{min-height:52px;padding:6px 2px}
    .cart{color:#95174f;background:#fff4f8;border-color:var(--pink)}
    .primary{color:white;background:var(--pink);border-color:var(--pink)}
    .primary:hover,.cart:hover{filter:brightness(.93)}
    button[aria-pressed=true]{background:#e2f5ff;color:#0f4e8a}
    ul{border-block:1px solid var(--line);padding:12px 0 12px 18px;font-size:14px;line-height:24px;color:#424c55}
    li::marker{color:#818890}li:nth-child(3){margin-top:8px}li strong{color:#a01659}
    dialog .row{justify-content:space-between;background:#f6f8fa;padding:12px;margin-top:12px}
    @container(max-width:460px){.buttons{grid-template-columns:1fr 1fr}.buttons button{min-height:44px}}
    @container(max-width:375px){output{flex-basis:100%;justify-content:space-between;padding:6px 0 0}.buttons{margin-top:8px}label{flex:1;justify-content:center}ul{font-size:13px}}
    @container(max-width:265px){.buttons{grid-template-columns:1fr}label{padding-inline:4px;font-size:13px}}
  `];
  private async show(action:AladinOrder['action']){
    this.action=action;
    if(action==='장바구니')this.cart=true;
    await this.updateComplete;
    this.renderRoot.querySelector('dialog')!.showModal();
  }
  render(){
    const book=this.bundle?set:single;
    const total=this.rental?book.rental:book.purchase;
    const mode=this.rental?book.period+' 대여':'구매';
    return html`<section lang="ko" aria-label="전자책 이용 방식">
      <div class="row" role="radiogroup" aria-label="대여 또는 구매">
        <label><input type="radio" name="mode" .checked=${this.rental} @change=${()=>this.rental=true}>${book.period} 대여</label>
        <label><input type="radio" name="mode" .checked=${!this.rental} @change=${()=>this.rental=false}>구매</label>
        <output>상품금액 <strong class="price">${total}<small>원</small></strong></output>
      </div>
      <div class="buttons">
        <button class="cart" aria-haspopup="dialog" @click=${()=>this.show('장바구니')}>${this.rental?'eBook ':nothing}장바구니 ${this.cart?'보기':'담기'}</button>
        <button class="primary" aria-haspopup="dialog" @click=${()=>this.show('주문 확인')}>${this.rental?'eBook 바로대여':'바로구매'}</button>
        <button aria-haspopup="dialog" @click=${()=>this.show('선물하기')}>선물하기</button>
        <button aria-pressed=${this.saved} @click=${()=>this.saved=!this.saved}>${this.saved?'보관함 ✓':'보관함 +'}</button>
      </div>
      ${this.saved?html`<p class="note" role="status">『${book.title}』을 이 예시의 보관함에 담았습니다.</p>`:nothing}
      <ul><li>${this.bundle?'세트 대여기간은 구성도서 한 권의 ':'대여기간은 '}<strong>다운로드 시작일</strong>부터 ${this.bundle?'전체 ':nothing}카운팅됩니다.</li>
        <li>대여도서는 <strong>소득공제 대상이 아닙니다.</strong></li>
        <li>배송되지 않는 디지털 상품으로, <b>알라딘 뷰어</b>에서 이용 가능합니다.</li>
        <li>안정적으로 이용할 수 있도록 <b>다운로드 후 독서</b>를 권합니다.</li>
      </ul>
      <dialog aria-labelledby="order-heading"><header><h3 id="order-heading">${this.action}</h3>${dismiss}</header>
        <strong>[eBook] ${book.title}</strong>
        <div class="row"><span>${mode}</span><strong class="price">${total}<small>원</small></strong></div>
        ${this.action==='장바구니'?html`<p>이 예시에만 담긴 상품입니다. 도서나 이용 방식을 바꾸면 장바구니가 비워집니다.</p>
          <button @click=${()=>{this.cart=false;this.renderRoot.querySelector('dialog')!.close();}}>장바구니에서 빼기</button>`:
          html`<p>이 화면에서는 결제나 선물이 진행되지 않습니다. ${this.action==='선물하기'?'선물 가능 여부와 ':nothing}최종 금액은 알라딘에서 확인해 주세요.</p>`}
        <p><a href=${book.url} target="_blank" rel="noopener noreferrer">알라딘에서 상품 보기 ↗</a></p>
      </dialog>
    </section>`;
  }
}

class Aladin extends LitElement {
  static properties={bundle:{type:Boolean}};
  declare bundle:boolean;
  constructor(){super();this.bundle=false;}
  static styles=[styles,css`
    article{padding:clamp(12px,3cqi,30px);max-width:1120px;margin:auto}
    .heading{border-bottom:1px solid #bdc5cd;padding-bottom:18px;margin-bottom:22px}
    .badges{display:flex;gap:5px}
    .badges span{border:1px solid var(--line);border-radius:3px;padding:1px 8px;font-size:13px;color:#384752}
    select{margin-left:auto;font-size:14px;min-height:40px;max-width:100%}
    h2{font-size:clamp(22px,3.6cqi,30px);line-height:1.35;letter-spacing:-.055em;margin:8px 0 10px}
    h2 a{font-size:15px;font-weight:500;letter-spacing:-.02em}
    .meta{font-size:14px;color:#505961}
    .product{display:grid;grid-template-columns:minmax(0,1fr) minmax(435px,1.05fr);gap:clamp(18px,4cqi,58px)}
    figure{max-width:500px;margin-inline:auto;width:100%}
    .cover{display:block;position:relative;width:100%;padding:0;border:0;border-radius:0}
    img{display:block;width:100%}
    .cover span{position:absolute;bottom:-7px;left:6%;padding:6px 11px;color:white;background:#3b3b3b;border:1px solid #171717;font-size:16px;font-weight:500;box-shadow:0 3px 5px #0003}
    figcaption{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:24px}
    figcaption a{display:flex;align-items:center;justify-content:center;min-height:44px;padding:7px 12px;border:1px solid #bcc7d1;border-radius:5px;font-size:14px;font-weight:650}
    .details{min-width:0}
    .formats{display:flex;border-bottom:1px solid var(--line);font-size:16px}
    .formats>*{flex:1;padding:11px 0;text-align:center}
    .formats b{border-bottom:3px solid var(--sky);margin-bottom:-1px}
    .event{display:block;padding:16px 0 20px;color:var(--pink);font-weight:650}
    .ratings{padding:17px 0 20px;border-bottom:1px solid var(--line);font-size:14px;color:#424c55}
    .ratings .row{margin-top:4px}
    .stars{font-size:18px;letter-spacing:0;color:var(--pink)}
    .tax{display:flex;flex-wrap:wrap;gap:8px 20px;margin:12px 0 22px;font-size:14px}
    summary{color:var(--blue);cursor:pointer;padding:5px 0}
    details[open]{width:100%}
    details p{padding:8px 10px;background:#f5f8fa}
    footer{font-size:14px;margin-top:14px}
    footer a{padding:5px 0}
    dialog{width:min(548px,94vw)}
    dialog img{max-height:calc(var(--frame-height,100dvh) * .7);object-fit:contain}
    @container(max-width:745px){
      .product{display:block}.heading{margin-bottom:18px;padding-bottom:12px}
      figure{display:flex;align-items:center;gap:20px;margin:0 0 18px;max-width:none}
      .cover{width:min(40%,170px);flex:none}
      .cover span{font-size:12px;padding:3px 6px}
      figcaption{margin:0;flex-direction:column;flex:1;max-width:220px}
      figcaption a{padding:6px;font-size:13px}
    }
    @container(max-width:490px){.heading .row{justify-content:space-between}select{margin-left:0;font-size:13px}.formats{font-size:14px}figure{gap:12px}.event{padding-block:12px}.tax{margin-bottom:14px}}
    @container(max-width:310px){figure{flex-wrap:wrap}.cover{min-width:90px}.badges span{padding-inline:5px}}
  `];
  render(){
    const book=this.bundle?set:single;
    return html`<article lang="ko">
      <div class="heading"><div class="row">
        <div class="badges"><span>대여</span>${this.bundle?nothing:html`<span>ePub</span>`}<span>소득공제</span></div>
        <select aria-label="도서 선택" @change=${(event:Event)=>this.bundle=(event.currentTarget as HTMLSelectElement).value==='bundle'}>
          <option value="single" .selected=${!this.bundle}>단권 · 듄 1부 : 듄</option><option value="bundle" .selected=${this.bundle}>세트 · 버지니아 울프 산문선</option>
        </select>
      </div>
      <h2>[eBook] ${this.bundle?'[세트] ':nothing}${book.title}${this.bundle?' (총4권)':html` <a href="https://www.aladin.co.kr/shop/common/wseriesitem.aspx?SRID=608199" target="_blank" rel="noopener noreferrer">| 듄 1</a>`}</h2>
      <p class="meta">${book.author} (지은이), ${book.translator} (옮긴이)　${book.publisher}　${book.date}${this.bundle?nothing:'　원제 : Dune'}</p></div>
      <div class="product">
        <figure>
          <button class="cover" aria-label="${book.title} 표지 크게 보기" aria-haspopup="dialog" @click=${()=>this.renderRoot.querySelector('dialog')!.showModal()}>
            <img src=${book.cover} alt="${book.title} 표지"><span>${this.bundle?'세트':'eBook'}</span>
          </button>
          <figcaption>
            ${this.bundle?html`<a href=${book.url} target="_blank" rel="noopener noreferrer">세트 구성 보기 ↗</a>`:html`
              <a href="https://www.aladin.co.kr/shop/ebook/wpreviewviewernew.aspx?itemid=107968907" target="_blank" rel="noopener noreferrer">전자책 미리 읽기</a>
              <a href="https://www.aladin.co.kr/shop/book/wbookspine_down.aspx?itemid=107968907" target="_blank" rel="noopener noreferrer">책등 받기 ↓</a>`}
          </figcaption>
        </figure>
        <div class="details">
          ${this.bundle?nothing:html`<div class="formats"><a href="https://www.aladin.co.kr/shop/wproduct.aspx?ItemId=262972218&start=pbook" target="_blank" rel="noopener noreferrer">종이책 27,000원</a><b>전자책</b></div>`}
          <a class="event" target="_blank" rel="noopener noreferrer" href=${this.bundle?'https://www.aladin.co.kr/events/wevent.aspx?EventId=318656':'https://www.aladin.co.kr/events/wevent_redirect.aspx?eventid=318631'}>${this.bundle?'〈버지니아 울프 산문선〉 세트 50년 대여 & 추가 할인 쿠폰':'〈듄 시리즈〉 50% 대여 할인 & 추가 쿠폰'}</a>
          <gyol-aladin-prices ?bundle=${this.bundle}></gyol-aladin-prices>
          <div class="ratings">${this.bundle?'에세이 주간 5위':'소설/시/희곡 주간 6위'}　|　Sales Point : <b>${book.sales}</b>
            <div class="row"><b class="stars" aria-label="평점 ${this.bundle?'0.0':'9.3'}점">${this.bundle?'☆☆☆☆☆ 0.0':'★★★★½ 9.3'}</b>
              <a href=${book.url} target="_blank" rel="noopener noreferrer">100자평(${this.bundle?0:48})　리뷰(${this.bundle?0:32})</a></div>
          </div>
          <div class="tax">
            <details><summary>무이자 할부</summary><p>카드사별 무이자 할부 기간과 적용 조건은 <a href=${book.url} target="_blank" rel="noopener noreferrer">알라딘 상품 페이지 ↗</a>에서 확인하세요.</p></details>
            <details><summary>소득공제 ${book.deduction}원</summary><p>전자책 구매 시 안내된 금액입니다. 대여 도서는 소득공제 대상이 아닙니다.</p></details>
          </div>
          <gyol-aladin-order ?bundle=${this.bundle}></gyol-aladin-order>
          <footer class="row"><b>이용 안내</b><a target="_blank" rel="noopener noreferrer" href="https://apps.apple.com/kr/app/alladin-ebook/id1023251042?platform=iphone">iOS APP</a>
            <a target="_blank" rel="noopener noreferrer" href="https://play.google.com/store/apps/details?id=kr.co.aladin.ebook">Android APP</a>
            <a target="_blank" rel="noopener noreferrer" href=${viewerUrl}>PC · 크레마 다운로드 ↗</a></footer>
        </div>
      </div>
      <dialog aria-labelledby="cover-title"><header><h3 id="cover-title">${book.title}</h3>${dismiss}</header><img src=${book.cover} alt="${book.title} 표지"></dialog>
    </article>`;
  }
}

customElements.define('gyol-aladin-slide',AladinSlide);
customElements.define('gyol-aladin-prices',AladinPrices);
customElements.define('gyol-aladin-order',AladinOrder);
customElements.define('gyol-aladin',Aladin);
