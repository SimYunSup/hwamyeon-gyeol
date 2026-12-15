import {LitElement, css, html, nothing, svg} from 'lit';
import example from './danawa.json' with {type:'json'};
import assets from './danawa-data.json' with {type:'json'};

const shared=css`
  :host {display:block;min-width:0;container-type:inline-size;color-scheme:light;color:#10253d;text-align:left;font:15px/1.5 Pretendard,'Malgun Gothic',sans-serif;letter-spacing:-.035em;font-variant-numeric:tabular-nums;word-break:keep-all;--blue:#0c57c8;--ink:#0945a0;--light:#eaf3ff;--edge:#dce5ef}
  :host([hidden]),[hidden] {display:none!important}
  *,*::before,*::after {box-sizing:border-box}
  h2,h3,p {margin:0}
  h3 {font-size:17px;line-height:1.4;letter-spacing:-.045em}
  button,a,input {font:inherit;color:inherit;letter-spacing:inherit;cursor:pointer}
  button {padding:0;border:0;background:transparent}
  a {text-decoration:none}
  a:hover {text-decoration:underline;text-underline-offset:3px}
  :focus-visible {outline:3px solid #10253d;outline-offset:2px;z-index:1}
  img {display:block;max-width:100%;object-fit:contain}
  .panel {padding:clamp(10px,4cqi,18px);background:white;border-radius:14px;border:1px solid var(--edge)}
  .row {display:flex;align-items:center;flex-wrap:wrap;gap:8px}
  .sub {color:#50617a;font-size:13px}
  .tag {font-weight:700;padding:3px 6px;color:white;background:var(--blue);font-size:12px;border-radius:4px}
`;
const catalog='https://prod.danawa.com/list/?cate=';
const product='https://prod.danawa.com/info/?pcode=';
const title='동서식품 맥심 모카골드 마일드 커피믹스 스틱 400개입 (1개)';
const categories:[string,number][][]=[
  [['커피믹스',1623162],['대용량',16219805],['캡슐커피',16239724],['원두커피/드립백',16216186],['녹차/보이차/꽃차',16221836],['홍차/밀크티',16242798],['콤부차/아이스티',16241457],['유자/과일차',16221876],['율무/곡물차',16242810],['쌍화/생강/전통차',16242823],['커피/차 선물세트',16255425]],
  [['일반',16316183],['블랙',16318611],['프림',16320223],['커피음료',16355410]]
];

class DanawaCategory extends LitElement {
  static properties={open:{state:true}};
  declare open:number;
  constructor(){super();this.open=-1;}
  static styles=[shared,css`
    nav {display:flex;align-items:start;gap:10px;flex-wrap:wrap;font-weight:650;font-size:14px}
    .parent {align-self:start;min-height:44px;display:flex;align-items:center;gap:10px}
    .parent span:first-child {background:#046e4c;color:white;border-radius:7px;padding:10px 14px}
    .level {position:relative;flex:1 1 130px;max-width:218px}
    .pair {display:flex;align-items:stretch;background:#f5f8fa;border:1px solid #8693a3;border-radius:7px}
    .pair a {flex:auto;padding:10px 12px}
    button {width:44px;min-height:42px;border-radius:6px}
    button:hover {background:var(--light)}
    button::before {content:'';display:inline-block;width:8px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg)}
    button[aria-expanded=true]::before {transform:translateY(2px) rotate(225deg)}
    .menu {background:white;border:1px solid #8693a3;box-shadow:0 5px 14px #1128461c;border-radius:7px;padding:5px;margin-top:4px;max-height:248px;overflow:auto}
    :host([overlay]) .menu {position:absolute;inset-inline:0;z-index:2}
    .menu a {display:block;padding:9px;min-height:40px;overflow-wrap:anywhere}
    .menu a:is(:hover,[aria-current]) {background:var(--light);color:var(--ink)}
    @container(max-width:590px){.parent{width:100%;font-size:13px;min-height:32px}.parent span:first-child{padding:6px 9px}.level{max-width:none;flex-basis:115px}}
  `];
  private dismiss(e:KeyboardEvent){
    if(e.key==='Escape' && this.open!==-1){
      e.preventDefault();
      this.renderRoot.querySelector<HTMLButtonElement>('button[aria-expanded=true]')!.focus();
      this.open=-1;
    }
  }
  render(){
    return html`<nav lang="ko" aria-label="상품 분류" @keydown=${this.dismiss}>
      <div class="parent"><span>식품/유아/완구</span>› <a href=${catalog+'16118597'} target="_blank" rel="noopener noreferrer">커피/차</a> ›</div>
      ${categories.map((items,i)=>{
        const [name,id]=items[0];
        return html`<div class="level" @focusout=${(e:FocusEvent)=>{
          if(!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node|null))this.open=-1;
        }}>
          <div class="pair"><a href=${catalog+id} target="_blank" rel="noopener noreferrer">${name}</a>
            <button aria-label="${name} 분류" aria-expanded=${this.open===i} aria-controls="choices-${i}" @click=${()=>this.open=this.open===i?-1:i}></button>
          </div>
          <div class="menu" id="choices-${i}" ?hidden=${this.open!==i}>
            ${items.map(([label,code])=>html`<a href=${catalog+code} target="_blank" rel="noopener noreferrer" aria-current=${code===id?'page':nothing}>${label}</a>`)}
          </div>
        </div>`;
      })}
    </nav>`;
  }
}
customElements.define('gyol-danawa-category',DanawaCategory);

// The included-price list can replace a seller's offer, not just add a shipping charge.
type Offer=[shop:string,price:string,shipping?:string,months?:number,card?:string];
const regular:Offer[]=[
  ['11번가','53,570','4,000원',16],['옥션','53,580','무료배송',24],['G마켓','53,610','무료배송',24],
  ['커피유통','54,900','5,000원',12],['SSG.COM','56,715','무료배송',3],['롯데ON','56,870'],
  ['신세계라이브쇼핑','57,230'],['NS몰','58,800'],['보리보리','59,250'],['롯데백화점','59,470']
];
const shipped:Offer[]=[regular[1],regular[2],['11번가','54,860','무료배송',16],regular[4],regular[5],regular[6],
  ['큐마트솔루션','58,600','무료배송',12],regular[7],regular[8],regular[9]];
const discount:Offer[]=[['옥션','52,140','무료배송',24,'삼성카드'],regular[0],['G마켓','53,580','무료배송',24],
  ['신세계라이브쇼핑','54,370','무료배송',0,'삼성카드'],regular[3],regular[4],['롯데홈쇼핑','56,760','무료배송',10,'삼성카드'],
  regular[5],['SK스토아','58,359','무료배송',0,'NH농협카드'],regular[7]];
const both:Offer[]=[discount[0],['G마켓','53,580','무료배송',24,'삼성카드'],discount[3],shipped[2],regular[4],
  discount[6],regular[5],discount[8],shipped[6],regular[7]];
const logos:Record<string,string>=assets.logos;

class DanawaPrices extends LitElement {
  static properties={shipping:{state:true},card:{state:true}};
  declare shipping:boolean;
  declare card:boolean;
  constructor(){super();this.shipping=false;this.card=false;}
  static styles=[shared,css`
    .headline {display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;padding:16px 18px;color:white;background:#10253d;border-radius:14px 14px 0 0}
    output {display:flex;align-items:baseline;flex-wrap:wrap;gap:0 8px;font-weight:700;font-size:16px}
    output strong {font-size:clamp(23px,5.5cqi,32px);line-height:1.2}
    output small {font-size:16px}
    .headline a {padding:10px 14px;color:white;background:#0e68f0;border-radius:8px;font-weight:700;margin-left:auto;font-size:14px}
    .headline a:focus-visible {outline-color:white}
    details {border-radius:0 0 14px 14px;background:white;padding:14px 16px;margin-bottom:12px;border:1px solid var(--edge);border-top:none}
    summary {cursor:pointer;font-weight:700;font-size:14px}
    details p {display:grid;grid-template-columns:1fr auto 1.5fr;align-items:center;gap:12px;margin-top:10px}
    details b {font-size:16px;color:#046e4c}
    .panel {padding:10px 14px}
    h3 {margin-right:auto}
    .row {gap:4px 14px;margin:0 3px 9px}
    button {display:flex;align-items:center;gap:7px;font-size:13px;font-weight:650;min-height:42px;border-radius:5px}
    button span {border-radius:20px;background:#4a5d74;color:white;display:flex;align-items:center;justify-content:space-between;width:54px;padding:3px 6px 3px 3px;font:bold 10px/1 Arial;letter-spacing:0}
    button span::before {content:'';background:white;width:22px;height:22px;border-radius:50%}
    button[aria-checked=true] span {background:#046e4c;flex-direction:row-reverse;padding:3px 3px 3px 6px}
    button:hover span {box-shadow:0 0 0 2px #bdd8fc}
    table {width:100%;border-spacing:0;text-align:right;font-size:13px;color:#475b73;line-height:1.35}
    td,th {padding:6px 9px;border-top:1px solid #e6ecf3;height:47px}
    th:first-child {text-align:left;width:24%}
    thead th {height:36px;background:#f5f8fb;font-weight:650}
    thead th:nth-child(2) {color:var(--ink)}
    tbody th {font-weight:600;color:#26384e;overflow-wrap:anywhere}
    tbody tr:first-child {background:var(--light)}
    tbody tr:first-child th {box-shadow:inset 3px 0 var(--blue)}
    tbody tr:first-child .price {color:var(--ink)}
    tbody tr:hover {background:#f2f7ff}
    img {height:24px;width:56px;object-position:left center}
    .price {font-weight:700;color:#10253d;white-space:nowrap}
    .price b {font-size:18px;letter-spacing:0}
    .price small {display:block;font-size:12px;color:#046e4c}
    .tag {margin-right:9px;vertical-align:2px}
    @container(max-width:490px){
      .headline {padding:14px;justify-content:space-between}.headline a {padding:8px 10px;font-size:13px}
      .panel {padding:9px 6px}.row {gap:0 10px}.row h3 {width:100%;padding-top:4px}
      td,th {padding:6px 4px;font-size:12px}th:first-child {width:21%}
      .tag {display:block;margin:0 0 2px auto;width:fit-content;padding:1px 5px}
      details {padding:12px}details p {grid-template-columns:1fr auto;gap:1px}details p span {grid-column:1/-1}
    }
    @container(max-width:340px){td,th{padding-inline:2px}.price b{font-size:16px}button{font-size:12px}button span{width:48px}button span::before{width:18px;height:18px}th:first-child{width:22%}}
  `];
  render(){
    const rows=this.card?(this.shipping?both:discount):(this.shipping?shipped:regular);
    const [seller,price]=rows[0];
    const basis=this.shipping?'배송비 포함가':'상품가';
    return html`<section lang="ko" aria-label="판매처 가격 비교">
      <div class="headline"><output aria-live="polite" aria-atomic="true"><span>최저가</span><strong>${price}<small>원</small></strong><span>${seller}</span></output>
        <a href=${example.url} target="_blank" rel="noopener noreferrer">다나와에서 보기 ↗</a>
      </div>
      <details open><summary>멤버십/카드결제 최대 혜택가</summary>
        <p class="sub">옥션 <b>52,140원</b><span>삼성카드 결제 시</span></p>
        <p class="sub">커피유통 <b>52,155원</b><span>N+멤버십 최대 2,745원 적립 시</span></p>
      </details>
      <div class="panel">
        <div class="row"><h3>쇼핑몰별 최저가</h3>
          <button role="switch" aria-checked=${this.shipping} @click=${()=>this.shipping=!this.shipping}>배송비 포함 <span aria-hidden="true">${this.shipping?'ON':'OFF'}</span></button>
          <button role="switch" aria-checked=${this.card} @click=${()=>this.card=!this.card}>카드할인 <span aria-hidden="true">${this.card?'ON':'OFF'}</span></button>
        </div>
        <table aria-label="쇼핑몰별 최저가 · ${basis}"><thead><tr><th scope="col">쇼핑몰</th><th scope="col">${basis}</th><th scope="col">배송비</th><th scope="col">무이자 할부</th></tr></thead>
          <tbody>${rows.map(([shop,price,delivery='무료배송',months,card],i)=>html`<tr>
            <th scope="row">${logos[shop]?html`<img src=${logos[shop]} alt=${shop}>`:shop}</th>
            <td class="price">${card?html`<small>${card}</small>`:nothing}${i===0?html`<span class="tag">최저가</span>`:nothing}<b>${price}</b>원</td>
            <td>${delivery}</td><td>${months?`최대 ${months}개월`:'—'}</td>
          </tr>`)}</tbody>
        </table>
      </div>
    </section>`;
  }
}
customElements.define('gyol-danawa-prices',DanawaPrices);

const bundles=[
  {code:3924195,price:'53,570',unit:134,malls:'2,031',rank:1},
  {code:5359552,price:'109,640',unit:137,malls:'324',rank:2},
  {code:11173773,price:'169,260',unit:141,malls:'149'},
  {code:10748736,price:'228,670',unit:143,malls:'119'}
];
class DanawaBundles extends LitElement {
  static styles=[shared,css`
    nav {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin-top:10px}
    a {display:grid;gap:4px;padding:13px;position:relative;border-radius:9px;background:white;border:1px solid #8492a4}
    a:is(:hover,[aria-current]) {border-color:var(--blue);box-shadow:inset 0 0 0 1px var(--blue);background:var(--light);text-decoration:none;color:var(--ink)}
    b {font-size:16px}strong {font-size:19px}small {font-size:13px;color:#046e4c}
    .tag {position:absolute;top:0;right:0;border-radius:0 8px;padding:4px 9px}
    .row {justify-content:space-between;gap:1px 8px}
    @container(max-width:600px){nav{grid-template-columns:repeat(2,minmax(0,1fr))}a{padding:10px}strong{font-size:17px}}
    @container(max-width:238px){nav{grid-template-columns:1fr}}
  `];
  render(){
    return html`<section lang="ko"><h3>다른 구성</h3><nav aria-label="400개입 묶음별 상품">
      ${bundles.map(({code,price,unit,malls,rank},i)=>html`<a href=${product+code} aria-current=${i===0?'page':nothing} target="_blank" rel="noopener noreferrer">
        <b>${i+1}개</b>${rank?html`<span class="tag">${rank}위</span>`:nothing}<strong>${price}원</strong>
        <div class="row"><small>${unit}원/1개입</small><span class="sub">${malls}몰</span></div>
      </a>`)}</nav></section>`;
  }
}
customElements.define('gyol-danawa-bundles',DanawaBundles);

// Date labels and prices from the five chart ranges on 2026-12-15.
const series=[
  {months:1,dates:['26.11.24','26.12.01','26.12.08','현재'],prices:[52230,52710,51590,53570],step:1},
  {months:3,dates:['09.29','10.06','10.13','10.20','10.27','11.03','11.10','11.17','11.24','12.01','12.08','현재'],prices:[53230,53590,52905,52890,52360,35900,51790,50680,52230,52710,51590,53570],step:3},
  {months:6,dates:['26.07','26.08','26.09','26.10','26.11','26.12','현재'],prices:[50400,50000,50000,52360,35900,51590,53570],step:2},
  {months:12,dates:['26.01','26.02','26.03','26.04','26.05','26.06','26.07','26.08','26.09','26.10','26.11','26.12','현재'],prices:[51380,41040,40100,38590,48590,35190,50400,50000,50000,52360,35900,51590,53570],step:3},
  {months:24,dates:['25.02','25.03','25.04','25.05','25.06','25.07','25.08','25.09','25.10','25.11','25.12','26.01','26.02','26.03','26.04','26.05','26.06','26.07','26.08','26.09','26.10','26.11','26.12','현재'],prices:[45500,45500,46700,44900,50480,50000,51300,49400,51920,51520,45000,49490,41040,40100,38590,48590,35190,50400,50000,50000,52360,35900,51590,53570],step:5}
].map(({months,dates,prices,step})=>{
  const min=Math.min(...prices),max=Math.max(...prices);
  const points=prices.map((price,i)=>({date:dates[i],price:price.toLocaleString('ko-KR')+'원',
    x:10+230*i/(prices.length-1),y:25+70*(max+3000-price)/(max-min+6000)}));
  return {months,points,step,low:prices.indexOf(min),line:points.map(p=>`${p.x},${p.y}`).join(' ')};
});
class DanawaTrend extends LitElement {
  static properties={period:{state:true},point:{state:true}};
  declare period:number;
  declare point:number;
  constructor(){super();this.period=0;this.point=-1;}
  static styles=[shared,css`
    .panel {padding-inline:clamp(6px,4cqi,18px)}
    .chart {position:relative;max-width:380px;margin:auto}
    svg {display:block;width:100%;font-size:11px;letter-spacing:0}
    input {margin:0;position:absolute;inset:0 4%;width:92%;height:100%;opacity:0;cursor:crosshair}
    .chart:has(:focus-visible) {outline:2px solid var(--ink);outline-offset:2px}
    .ranges {display:grid;grid-template-columns:repeat(5,1fr);background:#edf3f8;border:1px solid var(--edge);border-radius:8px;margin-top:6px}
    button {font-size:13px;font-weight:600;min-height:42px;border-radius:7px}
    button:hover {color:var(--ink);background:#dfecff}
    button[aria-pressed=true] {font-weight:750;background:var(--blue);color:white}
    @container(max-width:254px){button{font-size:12px}.ranges{grid-template-columns:repeat(3,1fr)}}
  `];
  private inspect(e:MouseEvent){
    const {left,width}=(e.currentTarget as HTMLElement).getBoundingClientRect();
    const position=Math.max(0,Math.min(1,(e.clientX-left)/width));
    this.point=Math.round(position*(series[this.period].points.length-1));
  }
  render(){
    const {months,points,low,step,line}=series[this.period];
    const selected=this.point<0?low:this.point;
    const current=points[selected];
    const label=`${current.date} ${current.price}`;
    return html`<section class="panel" lang="ko"><h3>최저가 추이</h3>
      <div class="chart">
        <svg viewBox="0 0 250 125" role="img" aria-label="${months}개월 최저가 ${points[low].date} ${points[low].price}">
          <polyline points=${line} fill="none" stroke="#0c57c8" stroke-width="3" stroke-linejoin="round"/>
          ${points.map(({date,x,y},i)=>svg`<circle cx=${x} cy=${y} r=${i===selected?4:2.5} fill=${i===selected?'#a42a28':'#9eafc1'} stroke="white"/>
            ${i%step===0||i===points.length-1?svg`<text x=${i===0?1:i===points.length-1?249:x} y="112" fill="#485b73" text-anchor=${i===0?'start':i===points.length-1?'end':'middle'}>${date}</text>`:nothing}`)}
          <text x=${Math.max(54,Math.min(196,current.x))} y=${current.y-10} fill="#a42a28" font-weight="700" text-anchor="middle" stroke="white" stroke-width="3" paint-order="stroke">${this.point<0?current.price:label}</text>
        </svg>
        <input type="range" aria-label="날짜별 최저가" aria-valuetext=${label} min="0" max=${points.length-1} .value=${String(selected)}
          @mousemove=${this.inspect} @mouseleave=${()=>this.point=-1} @blur=${()=>this.point=-1}
          @input=${(e:Event)=>this.point=(e.target as HTMLInputElement).valueAsNumber}>
      </div>
      <div class="ranges" role="group" aria-label="최저가 추이 기간">${series.map((s,i)=>html`<button aria-pressed=${i===this.period} @click=${()=>{this.period=i;this.point=-1;}}>${s.months}개월</button>`)}</div>
    </section>`;
  }
}
customElements.define('gyol-danawa-trend',DanawaTrend);

const related=[
  {code:4230059,count:210,boxes:1},{code:4717661,count:400,boxes:1},{code:2256443,count:250,boxes:1},
  {code:2251171,count:280,boxes:1},{code:4230107,count:210,boxes:2},{code:2251167,count:180,boxes:1}
].map(({code,count,boxes},i)=>{
  const blend=code===4717661?'화이트골드 믹스':'모카골드 마일드 커피믹스';
  return {name:`동서식품 맥심 ${blend} 스틱 ${count}개입 (${boxes}개)`,count,boxes,blend,image:assets.related[i],url:product+code+'&relationMenuType=recommend'};
});
class DanawaSlide extends LitElement {
  static properties={index:{type:Number}};
  declare index:number;
  constructor(){super();this.index=0;}
  static styles=[shared,css`
    a {display:grid;height:170px;align-content:center;justify-items:center;gap:6px;background:white;border:1px solid var(--edge);border-radius:10px;text-align:center;font-size:14px;line-height:1.35;padding:6px}
    a:hover {border-color:var(--blue)}
    img {width:88px;height:88px}
    :host([compact]) a {height:auto;gap:0;overflow:hidden;padding:0;font-size:13px}
    :host([compact]) img {width:min(100%,88px);height:auto;aspect-ratio:1;padding:3px}
    :host([compact]) b {padding:7px 0;width:100%;background:#f4f7fa}
    @container(max-width:110px){a{font-size:12px}img{width:68px;height:68px}}
  `];
  render(){
    const {name,count,boxes,blend,image,url}=related[this.index];
    return html`<a lang="ko" href=${url} aria-label=${name} target="_blank" rel="noopener noreferrer"><img src=${image} alt="">
      ${this.hasAttribute('compact')?nothing:html`<span>맥심 ${blend}</span>`}
      <b>${count}개입 ${this.hasAttribute('compact')?html`<br>`:nothing}(${boxes}개)</b>
    </a>`;
  }
}
customElements.define('gyol-danawa-slide',DanawaSlide);

class DanawaRelated extends LitElement {
  static properties={page:{state:true}};
  declare page:number;
  constructor(){super();this.page=0;}
  static styles=[shared,css`
    h3 {flex:1;font-size:16px}
    button {width:40px;height:40px;display:grid;place-items:center;border-radius:8px;color:var(--ink);border:1px solid #c9daf0;background:#f4f8fe}
    button:hover {background:var(--light);border-color:var(--blue)}
    button::before {content:'';width:11px;height:11px;border:solid currentColor;border-width:2px 2px 0 0;transform:translateX(-2px) rotate(45deg)}
    button:first-of-type::before {transform:translateX(2px) rotate(-135deg)}
    .items {margin-top:12px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    @container(max-width:300px){h3{font-size:14px}}
  `];
  render(){
    return html`<section class="panel" lang="ko"><div class="row"><h3>다른 고객이 함께 본 상품</h3>
      <button aria-label="이전 상품" @click=${()=>this.page=1-this.page}></button>
      <button aria-label="다음 상품" @click=${()=>this.page=1-this.page}></button></div>
      <div class="items" aria-live="polite" aria-atomic="true">${[0,1,2].map(i=>html`<gyol-danawa-slide compact .index=${this.page*3+i}></gyol-danawa-slide>`)}</div>
    </section>`;
  }
}
customElements.define('gyol-danawa-related',DanawaRelated);

class GyolDanawa extends LitElement {
  static styles=[shared,css`
    article {background:white;padding:clamp(10px,2cqi,24px)}
    header {margin:20px 0 16px}
    h2 {font-size:clamp(19px,2.8cqi,26px);line-height:1.35;letter-spacing:-.055em}
    header a {background:var(--light);color:var(--ink);padding:7px 12px;border-radius:7px;font-size:13px;font-weight:700}
    header p {margin-top:10px;line-height:1.8}
    .body {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr) minmax(278px,1.1fr);gap:14px;align-items:start;background:#f4f7fa;border-radius:16px;padding:14px}
    .photo {text-align:center}
    .photo img {width:100%;margin:10px auto 22px}
    .photo p {margin-top:8px}
    .photo a {color:var(--ink);text-decoration:underline;text-underline-offset:3px}
    aside {display:grid;gap:12px;min-width:0}
    .reviews h3 {font-size:16px}
    .reviews h3 b {color:var(--ink)}
    .review {padding-top:14px;font-size:13px}
    .review+.review {margin-top:12px;border-top:1px solid var(--edge)}
    .review span {color:#956200;letter-spacing:1px;font-size:16px}
    .review time {float:right;color:#56647a;font-size:12px}
    .review p {margin-top:4px;color:#42516a}
    gyol-danawa-bundles {margin-top:22px}
    footer {margin-top:14px}
    @container(max-width:1020px){
      .body {grid-template-columns:minmax(0,1fr) minmax(270px,35%);grid-template-rows:auto 1fr}
      .photo {grid-column:2;grid-row:1;padding:10px}
      .photo img {width:64%;margin:0 auto 8px}
      gyol-danawa-prices {grid-column:1;grid-row:1/3}
      aside {grid-column:2}
    }
    @container(max-width:750px){
      .body {grid-template-columns:minmax(0,1fr);padding:9px;gap:12px}
      .photo,gyol-danawa-prices,aside {grid-column:auto;grid-row:auto}
      .photo {display:flex;align-items:center;justify-content:center;gap:16px;text-align:left}
      .photo img {width:min(35%,135px);margin:0}
      aside {grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}
      gyol-danawa-related {grid-column:1/-1}
    }
    @container(max-width:480px){.body{padding:0;background:white}header{margin:14px 0}header p{font-size:12px}}
  `];
  render(){
    return html`<article lang="ko">
      <gyol-danawa-category overlay></gyol-danawa-category>
      <header><div class="row"><h2>${title}</h2><a href="https://prod.danawa.com/vssearch/?productCodes=3924195" target="_blank" rel="noopener noreferrer">상품비교 ›</a></div>
        <p class="sub">인스턴트커피 / 스틱형 / 카페인有 / 개당중량: 12g / 400개입 / <b>[영양정보]</b> 표시기준분량: 12g(1스틱) / 열량: 50kcal / 탄수화물: 9g / 당류: 6g / 단백질: 0g / 지방: 1.6g / 포화지방: 1.6g / 트랜스지방: 0g / 콜레스테롤: 0mg / 나트륨: 10mg</p>
      </header>
      <div class="body">
        <div class="panel photo"><img src=${assets.product} alt=${title}>
          <div class="sub"><a href="https://www.youtube.com/watch?v=R-0hTrECR1w" target="_blank" rel="noopener noreferrer">상품 영상 보기 ↗</a><p>등록월: 2015.12.　제조사: 동서식품</p></div>
        </div>
        <gyol-danawa-prices></gyol-danawa-prices>
        <aside><gyol-danawa-trend></gyol-danawa-trend>
          <section class="panel reviews"><h3>상품리뷰 <b>4.7점 (49,884)</b></h3>
            <div class="review"><time datetime="2026-04-07">2026.04.07</time><span role="img" aria-label="별 5개">★★★★★</span><p>저는 아침마다 따뜻한 커피 한 잔으로 하루를 시작하는 편인데요, 이 제품은 부드럽고 부담 없는 마일드…</p></div>
            <div class="review"><time datetime="2026-03-12">2026.03.12</time><span role="img" aria-label="별 5개">★★★★★</span><p>동서식품 맥심 모카골드 마일드 커피믹스 400개입은 집이나 사무실에서 부담 없이 즐기기 좋은 커피라…</p></div>
          </section>
          <gyol-danawa-related></gyol-danawa-related>
        </aside>
      </div>
      <gyol-danawa-bundles></gyol-danawa-bundles>
      <footer class="sub">2026.12.15 수집 기준 · 실제 판매 가격과 혜택은 다나와에서 확인해 주세요.</footer>
    </article>`;
  }
}
customElements.define('gyol-danawa',GyolDanawa);
