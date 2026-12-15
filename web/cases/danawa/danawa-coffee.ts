import {LitElement, css, html, nothing, unsafeCSS, type PropertyValues} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {guard} from 'lit/directives/guard.js';
import {badge, button, chips, dataTable, field, modal, pagination, rating, selection, toggleSwitch} from '../../../system/index.ts';
import styles from '../../../system/styles.css';
import catalog from './danawa-coffee-data.json' with {type:'json'};

// The first popularity page, expanded configurations and both shipping states, 2026-12-15.
const {products}=catalog;
type Product=typeof products[number];
type Offer=Product['offers'][number];
type Result={item:Product; offers:Offer[]};
type Comparison={item:Product; offer:Offer};
const money=new Intl.NumberFormat('ko-KR');
const won=(n:number)=>`${money.format(n)}원`;
const shops=(n:number)=>`${n>999?'999+':n}몰`;
const detail=(code:number,shipping=false)=>`https://prod.danawa.com/info/?pcode=${code}&cate=1623162${shipping?'&deliveryYN=Y':''}`;
const price=(offer:Offer,shipping:boolean)=>shipping?offer.total:offer.price;
const unitPrice=(offer:Offer,shipping:boolean)=>shipping?offer.delivered:offer.each;
const shared=[unsafeCSS(styles),css`
  :host {display:block;container-type:inline-size;color-scheme:light;min-width:0;text-align:left}
  .ds-root {--ds-brand:#0c57c8;--ds-ink:#10253d;--ds-body:#42516a;--ds-line:#dce5ef;--ds-accent-ink:#0945a0;--ds-label:600 14px/1.4 var(--ds-font);--ds-text:400 15px/1.5 var(--ds-font);--ds-field-radius:6px;--ds-md:36px;--ds-fill:#f5f8fc;background:white;word-break:keep-all;overflow-wrap:anywhere;letter-spacing:-.035em;font-variant-numeric:tabular-nums}
  a {color:inherit;text-decoration:none}
  a:hover {text-decoration:underline;text-underline-offset:3px}
  button,input,summary {cursor:pointer}
  .row {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .ds-button,.ds-tab {padding-inline:10px}
  .ds-button.ds-switch {color:var(--ds-accent-ink)}
  h2,h3,p {margin:0}
  .meta {font-size:13px;color:var(--ds-body)}
`];

class DanawaLogo extends LitElement {
  static styles=css`:host,a,img {display:block} :host{width:128px;max-width:100%}img{width:100%;height:auto}`;
  render(){
    return html`<a href="https://www.danawa.com/" target="_blank" rel="noopener noreferrer"><img src=${catalog.logo} alt="다나와" width="128" height="30"></a>`;
  }
}
customElements.define('gyol-danawa-logo',DanawaLogo);

class DanawaRating extends LitElement {
  static properties={value:{type:Number},reviews:{type:String}};
  declare value:number;
  declare reviews:string;
  constructor(){super();this.value=products[0].score;this.reviews=products[0].reviews;}
  static styles=[...shared,css`
    :host{display:inline-block;container-type:normal;vertical-align:middle}
    .ds-root{display:inline-flex;gap:4px;align-items:center;color:var(--ds-accent-ink);font-size:13px;background:transparent}
    .ds-rating{color:var(--ds-ink)}.ds-rating strong{margin-left:4px}
  `];
  render(){
    const star=()=>{const icon=new Image(14,14);icon.src=catalog.star;icon.alt='';return icon;};
    return html`<span class="ds-root" lang="ko">${rating('상품평',this.value,{count:1,max:5,icon:star})}
      ${this.reviews?html`<span aria-label="리뷰수 ${this.reviews}">(${this.reviews})</span>`:nothing}</span>`;
  }
}
customElements.define('gyol-danawa-rating',DanawaRating);

class CoffeeOffers extends LitElement {
  static properties={result:{attribute:false},shipping:{type:Boolean},selected:{attribute:false},expanded:{state:true}};
  declare result?:Result;
  declare shipping:boolean;
  declare selected:Map<number,Comparison>;
  declare expanded:boolean;
  constructor(){super();this.shipping=false;this.expanded=false;}
  static styles=[...shared,css`
    .standalone {padding:12px;border:1px solid var(--ds-line);border-radius:12px}
    .row {justify-content:space-between;margin-bottom:8px}
    table {width:100%;border-spacing:0;text-align:right;font-size:13px;white-space:nowrap}
    th,td {padding:0 3px;height:32px}
    thead {color:var(--ds-body);font-size:12px;background:var(--ds-fill)}
    th:first-child {text-align:left}
    td a {display:block;line-height:32px;color:var(--ds-brand);font-size:16px;font-weight:750}
    tbody th {font-weight:500}tbody tr:hover,tbody tr:has(:checked) {background:var(--ds-subtle)}
    .rank {display:inline-block;width:27px;margin-left:4px;color:var(--ds-accent-ink);font-size:11px;text-align:center;border:1px solid var(--ds-accent-line);border-radius:4px}
    label {display:grid;place-items:center;min-width:28px;height:32px;cursor:pointer}
    input {accent-color:var(--ds-brand);margin:0;width:16px;height:16px}
    .more {width:100%;margin-top:4px}
    @container(max-width:330px){table{font-size:12px}th,td{padding-inline:1px}td a{font-size:14px}.rank{margin-left:2px;width:22px}}
    @container(max-width:270px){.rank{display:block;margin:0}.mall{display:none}table{font-size:11px}}
  `];
  render(){
    const item=this.result?.item??products[0];
    const offers=this.result?.offers??item.offers;
    // Keep the first result visible when a price filter or unit sort promotes an extra configuration.
    const initial=offers.filter((offer,index)=>index===0||offer.visible);
    const extra=offers.length-initial.length;
    return html`<section lang="ko" class="ds-root ${this.result?'':'standalone'}">
      ${this.result?nothing:html`<div class="row"><b>${item.name}</b>${guard([],()=>toggleSwitch('배송비포함',this.shipping,v=>this.shipping=v))}</div>`}
      <table aria-label="${item.name} 구성별 가격"><thead><tr><th scope="col">구성</th><th scope="col">${item.unit}당</th><th scope="col">${this.shipping?'배송비 포함가':'최저가'}</th><th class="mall" scope="col">판매처</th>${this.result?html`<th scope="col">비교</th>`:nothing}</tr></thead>
        <tbody>${repeat(this.expanded?offers:initial,offer=>offer.code,offer=>html`<tr>
          <th scope="row">${offer.boxes}${offer.rank?html`<span class="rank">${offer.rank}위</span>`:nothing}</th>
          <td>${won(unitPrice(offer,this.shipping))}</td>
          <td><a href=${detail(offer.code,this.shipping)} target="_blank" rel="noopener noreferrer">${won(price(offer,this.shipping))}</a></td>
          <td class="mall">${shops(offer.shops)}</td>
          ${this.result?html`<td><label><input type="checkbox" aria-label="${item.name} ${offer.boxes} 상품비교" .checked=${this.selected.has(offer.code)}
            @change=${()=>this.dispatchEvent(new CustomEvent<Comparison>('compare',{detail:{item,offer}}))}></label></td>`:nothing}
        </tr>`)}</tbody>
      </table>
      ${extra?html`<button type="button" class="ds-button more" data-size="sm" data-variant="outline" aria-expanded=${this.expanded} @click=${()=>this.expanded=!this.expanded}>${this.expanded?'다른 구성 접기':`다른 구성 ${extra}개 더보기`}</button>`:nothing}
    </section>`;
  }
}
customElements.define('gyol-coffee-offers',CoffeeOffers);

const sorts=['인기상품순','단위환산 최저가순','낮은가격순','높은가격순','신상품순','상품평 많은순'];
const quantities=['~50개입','~100개입','~200개입','201개입~'];
const facets=[
  ['maker','제조사별',['동서식품','남양유업','이디야','서울우유','치보','쭝웬','유니온F&C']],
  ['form','형태',['스틱형','리필형','용기형']],
  ['quantity','총수량',quantities],
  ['caffeine','카페인 유무',['디카페인','카페인']],
] as const;
function quantityBand(n:number){return !n?'':quantities[n<=50?0:n<=100?1:n<=200?2:3];}
function priceField(id:string,label:string){
  const control=field({id,label,placeholder:'원'});
  const input=control.input as HTMLInputElement;
  input.type='number';input.min='0';input.inputMode='numeric';
  return control;
}
function results(filters:FormData,shipping:boolean,sort:number,saved?:Set<number>){
  const matches=facets.map(([key])=>{
    const chosen=filters.getAll(key);
    return (item:Product)=>!chosen.length||chosen.includes(key==='quantity'?quantityBand(item.quantity):item[key]);
  });
  const words=String(filters.get('query')||'').toLowerCase().split(/\s+/).filter(Boolean);
  const min=Number(filters.get('min')),max=Number(filters.get('max')||Infinity);
  const cost=(o:Offer)=>sort===1?unitPrice(o,shipping):price(o,shipping);
  const order=(a:Offer,b:Offer)=>(cost(a)-cost(b))*(sort===3?-1:1);
  const rows:Result[]=[];
  for(const item of products){
    if(saved&&!saved.has(item.code)||!matches.every(test=>test(item)))continue;
    if(words.length){
      const text=`${item.name} ${item.details}`.toLowerCase().replaceAll(' ','');
      if(!words.every(word=>text.includes(word)))continue;
    }
    let offers=item.offers;
    if(min||max!==Infinity)offers=offers.filter(o=>price(o,shipping)>=min&&price(o,shipping)<=max);
    if(!offers.length)continue;
    if(sort>=1&&sort<=3)offers=offers.toSorted(order);
    rows.push({item,offers});
  }
  if(sort===4)rows.sort((a,b)=>b.item.month.localeCompare(a.item.month));
  else if(sort===5)rows.sort((a,b)=>a.item.reviewOrder-b.item.reviewOrder);
  else if(sort)rows.sort((a,b)=>order(a.offers[0],b.offers[0]));
  return rows;
}

class GyolCoffee extends LitElement {
  static properties={filters:{state:true},sort:{state:true},grid:{state:true},shipping:{state:true},savedOnly:{state:true},saved:{state:true},selected:{state:true},page:{state:true},size:{state:true}};
  declare filters:FormData;
  declare sort:number;
  declare grid:boolean;
  declare shipping:boolean;
  declare savedOnly:boolean;
  declare saved:Set<number>;
  declare selected:Map<number,Comparison>;
  declare page:number;
  declare size:number;
  constructor(){
    super();this.filters=new FormData();this.sort=0;this.grid=false;this.shipping=false;
    this.savedOnly=false;this.saved=new Set();this.selected=new Map();this.page=1;this.size=10;
  }
  private readonly options=facets.map(([key,label,names])=>chips(key,label,names.map(value=>({value,label:value})),true));
  private readonly min=priceField('min','최저 가격');
  private readonly max=priceField('max','최고 가격');
  private readonly search=field({id:'query',label:'결과 내 검색',type:'search',placeholder:'리스트 내 검색'});
  private readonly order=selection('상품 정렬',sorts,i=>{this.sort=i;this.page=1;});
  private readonly delivery=toggleSwitch('배송비포함',false,checked=>{this.shipping=checked;this.page=1;});
  private readonly layout=selection('목록 보기 방식',['목록형','이미지형'],i=>this.grid=i===1);
  private readonly submit=button('검색',{type:'submit'});
  private readonly clear=button('초기화',{type:'reset',variant:'outline'});
  static styles=[...shared,css`
    main {padding:clamp(10px,2cqi,24px);max-width:1320px;margin:auto}
    header {margin-bottom:16px}header a {color:var(--ds-body);font-size:14px}
    header gyol-danawa-logo {margin-right:12px}header h2 {font-size:23px;letter-spacing:-.055em}
    .push {margin-left:auto}
    .facets {border:1px solid var(--ds-line);border-radius:12px;padding:0 14px}
    summary {font-weight:650;padding:10px 0;color:var(--ds-accent-ink)}
    .facet,.range {border-top:1px solid var(--ds-line);padding:6px 0}
    .facet {display:grid;grid-template-columns:94px 1fr;align-items:center}
    .facet b,.range b {font-size:14px}.range b{width:86px}
    .facet legend,.ds-field label {position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
    .facet .ds-choices {gap:4px}
    .facet .ds-chip {font-size:14px;font-weight:500;border-color:transparent;min-height:33px;gap:6px;padding:4px 9px}
    .facet .ds-chip:has(:checked) {background:var(--ds-subtle)}
    .range .ds-field {flex:0 1 130px;min-width:0}.range input{text-align:right}
    .ds-field {gap:0}.ds-input{cursor:text}
    .search {margin-left:auto;flex:1 1 150px;max-width:260px;min-width:0}
    .toolbar {padding:14px 0 10px;border-bottom:1px solid var(--ds-line)}
    .toolbar b {font-size:17px}.toolbar output{color:var(--ds-accent-ink)}
    .toolbar select {width:auto;padding-inline:8px;font-size:14px}
    .sort {padding:6px 0;justify-content:space-between}
    .ds-choices {gap:3px}.ds-tab {padding-inline:9px}
    .ds-tab[aria-pressed=true] {font-weight:750}
    .sort .ds-tab[aria-pressed=true]::before {content:'';width:6px;height:10px;transform:translateY(-2px) rotate(45deg);border:solid currentColor;border-width:0 2px 2px 0}
    .list {border-top:2px solid var(--ds-ink)}
    article {display:grid;grid-template-columns:130px minmax(0,1fr) minmax(344px,35%);gap:18px;align-items:start;padding:20px 0;border-bottom:1px solid var(--ds-line)}
    figure {margin:0;text-align:center}
    figure img {width:min(100%,130px);height:auto;display:block;margin:auto}
    figure .video {display:inline-block;padding:6px 4px;color:var(--ds-accent-ink);font-size:13px}
    h3 {font-size:17px;line-height:1.45;letter-spacing:-.04em}
    h3 span {margin-right:6px;vertical-align:2px}
    .desc {margin-top:9px;line-height:1.65;color:var(--ds-body);font-size:14px}
    .desc summary {padding:4px 0;width:fit-content}
    .info {margin-top:10px;gap:10px}
    .save[aria-pressed=true] {background:var(--ds-subtle);color:var(--ds-accent-ink);border-color:currentColor}
    .gallery {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:14px;padding-top:14px}
    .gallery article {grid-template-columns:1fr;padding:14px;border:1px solid var(--ds-line);border-radius:12px;gap:10px}
    .gallery gyol-coffee-offers {grid-column:1/-1}
    .empty {text-align:center;padding:50px 8px}.empty button{margin-top:14px}
    .ds-pagination {justify-content:center;margin:20px auto;gap:3px}.ds-pagination .ds-button{min-width:30px;padding:5px 8px}
    .compare {position:sticky;bottom:calc(var(--frame-bottom,0px) + 4px);padding:10px;justify-content:center;border-radius:12px;border:1px solid var(--ds-line);box-shadow:var(--ds-shadow-2);background:white;z-index:1}
    .ds-dialog {width:min(820px,95vw);max-width:none}
    .ds-table .ds-row-heading {white-space:normal;min-width:130px;font-size:14px;text-align:left;padding-block:8px}
    footer {margin-top:18px}
    @container(max-width:920px){
      article {grid-template-columns:102px minmax(0,1fr) minmax(304px,40%);gap:12px}
      .search {margin-left:0}.range b{width:auto}.range .ds-field{flex:1 1 100px}
    }
    @container(max-width:760px){
      article {grid-template-columns:104px minmax(0,1fr)}gyol-coffee-offers{grid-column:1/-1}
      .search {flex:1 1 100%;max-width:none}.facets{padding:0 10px}
      .facet{grid-template-columns:78px 1fr}.facet .ds-chip{padding-inline:6px}
      header gyol-danawa-logo{width:98px;margin-right:4px}header h2{font-size:20px}
      .sort .ds-tab {font-size:13px;padding-inline:7px}.sort .ds-switch{margin-left:auto}
      .toolbar .meta {flex-basis:100%}
    }
    @container(max-width:480px){
      .facet {display:block}.facet b{display:block;margin-bottom:4px}
      .range b {flex-basis:100%}.range .ds-field{flex:1 1 34%}
      .range .ds-input {padding-inline:8px}
      .toolbar .push {margin-left:0}.ds-tab {padding-inline:6px}
      article {grid-template-columns:80px minmax(0,1fr);gap:8px;padding-block:14px}
      h3 {font-size:15px}.desc {font-size:13px}.info{gap:6px}header .push{margin:0}
    }
  `];
  private apply(e:Event){
    e.preventDefault();
    const form=e.currentTarget as HTMLFormElement;
    const min=this.min.input.value,max=this.max.input.value;
    if(max&&Number(min)>Number(max)){
      this.max.setError('최저 가격 이상으로 입력하세요.');this.max.input.focus();return;
    }
    this.filters=new FormData(form);this.page=1;
  }
  private reset(){
    this.max.setError('');this.filters=new FormData();this.savedOnly=false;this.page=1;
  }
  private rows!:Result[];
  protected willUpdate(changed:PropertyValues){
    if(!this.hasUpdated||changed.has('filters')||changed.has('shipping')||changed.has('sort')||
      changed.has('savedOnly')||(this.savedOnly&&changed.has('saved'))){
      this.rows=results(this.filters,this.shipping,this.sort,this.savedOnly?this.saved:undefined);
      this.page=Math.min(this.page,Math.max(1,Math.ceil(this.rows.length/this.size)));
    }
  }
  private toggleSave(code:number){
    const next=new Set(this.saved);
    if(!next.delete(code))next.add(code);
    this.saved=next;
  }
  private toggleCompare(e:CustomEvent<Comparison>){
    const {code}=e.detail.offer;
    const next=new Map(this.selected);
    if(!next.delete(code))next.set(code,e.detail);
    this.selected=next;
  }
  private compare(){
    const table=dataTable('상품비교',['상품명','구성','단위가격',this.shipping?'배송비 포함가':'최저가','판매처','평점'],
      Array.from(this.selected.values(),({item,offer})=>[item.name,offer.boxes,`${won(unitPrice(offer,this.shipping))}/${item.unit}`,won(price(offer,this.shipping)),shops(offer.shops),`${item.score} / 5`]),{emphasis:3});
    const dialog=modal({id:'compare',title:`상품비교 ${this.selected.size}개`,content:table});
    this.renderRoot.querySelector('main')!.append(dialog);
    dialog.onclose=()=>dialog.remove();dialog.showModal();
  }
  private product(result:Result){
    const {item}=result;
    const url=detail(item.code,this.shipping);
    const saved=this.saved.has(item.code);
    return html`<article>
      <figure><a href=${url} target="_blank" rel="noopener noreferrer"><img src=${item.photo} width="130" height="130" alt=${item.name}></a>
        ${item.video?html`<a class="video" href="https://www.youtube.com/watch?v=${item.video}" target="_blank" rel="noopener noreferrer">상품 영상 ↗</a>`:nothing}</figure>
      <div><h3><span data-badge-style="index" aria-label="인기 ${item.rank}위">${guard([item.rank],()=>badge(String(item.rank)))}</span><a href=${url} target="_blank" rel="noopener noreferrer">${item.name}</a></h3>
        <div class="desc">${item.details}${item.nutrition?html`<details><summary>영양정보</summary>${item.nutrition}</details>`:nothing}</div>
        <div class="row info meta"><span>${item.month} 등록</span>
          <a href="${url}&bookmark=cm_opinion&companyReviewYN=Y#bookmark_cm_opinion" target="_blank" rel="noopener noreferrer"><gyol-danawa-rating .value=${item.score} .reviews=${item.reviews}></gyol-danawa-rating></a>
          <button class="ds-button save" data-size="sm" data-variant="outline" type="button" aria-pressed=${saved} aria-label="${item.name} 관심상품" @click=${()=>this.toggleSave(item.code)}>${saved?'관심 해제':'관심'}</button>
        </div></div>
      <gyol-coffee-offers .result=${result} .shipping=${this.shipping} .selected=${this.selected} @compare=${this.toggleCompare}></gyol-coffee-offers>
    </article>`;
  }
  render(){
    const {rows}=this;
    const pages=Math.ceil(rows.length/this.size),first=(this.page-1)*this.size;
    return html`<main class="ds-root" lang="ko">
      <header class="row"><gyol-danawa-logo></gyol-danawa-logo><a href="https://prod.danawa.com/list/?cate=16118597" target="_blank" rel="noopener noreferrer">커피/차</a> › <h2>커피믹스</h2>
        <a class="push" href="https://prod.danawa.com/list/?cate=1623162" target="_blank" rel="noopener noreferrer">전체 상품 ↗</a></header>
      <form @submit=${this.apply} @reset=${this.reset} @change=${(e:Event)=>{if((e.target as HTMLInputElement).type==='checkbox')this.apply(e);}}
        @input=${()=>this.max.setError('')} @search=${this.apply}>
        <details class="facets" open><summary>상세검색</summary>
          ${this.options.map((choices,i)=>html`<div class="facet" data-chip-style="check"><b aria-hidden="true">${facets[i][1]}</b>${choices}</div>`)}
          <div class="row range"><b>가격대</b>${this.min.root} ~ ${this.max.root}<div class="search">${this.search.root}</div>${this.submit}${this.clear}</div>
        </details>
      </form>
      <section class="toolbar row" aria-label="결과 보기"><b>가격비교 <output aria-live="polite">${rows.length}개</output></b><span class="meta">인기상품 ${products.length}개 기준</span>
        <button type="button" class="push ds-button save" data-variant="outline" aria-pressed=${this.savedOnly} @click=${()=>{this.savedOnly=!this.savedOnly;this.page=1;}}>관심상품 ${this.saved.size}</button>
        ${this.layout}<select class="ds-input" aria-label="페이지당 상품 수" @change=${(e:Event)=>{this.size=Number((e.target as HTMLSelectElement).value);this.page=1;}}>
          ${[10,20,30].map(n=>html`<option value=${n}>${n}개</option>`)}</select></section>
      <div class="row sort">${this.order}${this.delivery}</div>
      <section class="list ${this.grid?'gallery':''}" aria-label="가격비교 상품 목록">
        ${repeat(rows.slice(first,first+this.size),row=>row.item.code,row=>this.product(row))}
        ${rows.length?nothing:html`<div class="empty">${this.savedOnly?'조건에 맞는 관심상품이 없습니다.':'검색 조건에 맞는 상품이 없습니다.'}<br>
          ${button('전체 상품 보기',{onClick:()=>this.renderRoot.querySelector('form')!.reset()})}</div>`}
      </section>
      ${pages>1?guard([pages,this.filters,this.sort,this.size,this.savedOnly,this.shipping],()=>pagination('상품 목록 페이지',pages,this.page,page=>{
        this.page=page;this.renderRoot.querySelector('.toolbar')!.scrollIntoView({block:'start'});
      })):nothing}
      ${this.selected.size?html`<aside class="row compare" aria-label="비교할 상품">
        <button class="ds-button" type="button" @click=${this.compare}>VS 상품비교 (${this.selected.size})</button>
        <button type="button" class="ds-button" data-variant="outline" @click=${()=>this.selected=new Map()}>전체 해제</button></aside>`:nothing}
      <footer class="meta">2026.12.15 수집 기준 · 가격과 판매처는 다나와에서 확인해 주세요. 관심상품과 비교 목록은 이 화면에서만 유지됩니다.</footer>
    </main>`;
  }
}
customElements.define('gyol-coffee',GyolCoffee);
