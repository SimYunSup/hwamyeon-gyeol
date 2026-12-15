import {LitElement,css,html,nothing,unsafeCSS} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {badge,button,carousel,field,modal,pagination,selection} from '../../../system/index.ts';
import styles from '../../../system/styles.css';
import data from './mmca-data.json' with {type:'json'};

const origin='https://www.mmca.go.kr';
const detailId='202601160002037';
const {items,detail}=data;
const images:Record<string,string>=data.images;
const detailBase=origin+'/exhibitions/exhibitionsDetail.do?exhFlag=1&exhId=';
const guideBase=origin+'/digitals/digitalExhGuideDetail.do?exhId=';
const venues=['전체','서울','과천','덕수궁','청주','어린이미술관'];
const categories=['전체','전시','필름앤비디오','다원예술','해외전시'];
const base=[unsafeCSS(styles),css`
  :host{display:block;color-scheme:light;min-width:0;container-type:inline-size}
  :host([hidden]){display:none}
  .ds-root{--ds-brand:#000;--ds-hover:#303030;--ds-canvas:white;--ds-ink:black;--ds-button-radius:999px;--ds-field-radius:999px;--ds-fill:#eee;
    text-align:left;font:15px/1.5 var(--ds-font);letter-spacing:-.025em;word-break:keep-all;overflow-wrap:anywhere}
  .page{max-width:1380px;margin:auto;padding:clamp(4px,1.4cqw,20px) clamp(4px,1cqw,15px) 28px}
  h1,h2,p,figure,dl,dd{margin:0}
  h1{font-size:clamp(26px,3.5cqw,40px);letter-spacing:-.045em;line-height:1.4}
  a{color:inherit;text-decoration:none}
  a:hover{text-decoration:underline;text-underline-offset:4px}
  button,select,input{font:inherit;letter-spacing:inherit;color:inherit}
  button,select,summary{cursor:pointer}
  .pill{display:inline-flex;align-items:center;justify-content:center;min-height:46px;border:1px solid #000;border-radius:999px;padding:6px 24px;font-weight:700}
  .pill:hover{background:#eee;text-decoration:none}
`];
const navigation=[['관람·참여','visitingInfo/seoulInfo.do'],['전시','exhibitions/progressList.do'],['교육','educations/eduIntro.do'],
  ['소장품','collections/collectionsList.do'],['미술연구','bookArchive/bookArchiveMain.do'],['디지털미술관','digitals/digitalMain.do']];
class MuseumHeader extends LitElement {
  static styles=[...base,css`
    header{border-bottom:1px solid black;margin-bottom:clamp(18px,2.5cqw,35px)}
    .top,nav{display:flex;align-items:center;gap:clamp(10px,2cqw,30px)}
    .brand{margin-right:auto;max-width:54%;width:clamp(190px,24cqw,310px)}
    img{display:block;width:100%}
    .join{display:grid;place-content:center;text-align:center;width:clamp(70px,7cqw,90px);aspect-ratio:1;background:black;color:white;font-weight:700;border-radius:50%;line-height:1.35}
    nav{flex-wrap:wrap;row-gap:6px;font-size:clamp(15px,2cqw,24px);font-weight:800;letter-spacing:-.04em;margin:clamp(16px,2.3cqw,32px) 0 12px}
    @container(max-width:540px){.join,.language{display:none}nav{gap:6px 14px}nav a{font-size:14px}}
  `];
  render(){return html`<header class="ds-root">
    <div class="top">
      <a class="brand" href=${origin} target="_blank" rel="noopener"><img src=${data.logo} alt="MMCA 국립현대미술관 National Museum of Modern and Contemporary Art, Korea"></a>
      <a class="join" href=${origin+'/member/memberFourteenOverForm.do'} target="_blank" rel="noopener">MMCA<br>회원가입</a>
      <a href=${origin+'/member/loginForm.do'} target="_blank" rel="noopener">로그인</a><span class="language">KO: 한국어</span>
    </div>
    <nav aria-label="국립현대미술관">${navigation.map(([name,path])=>html`<a href=${origin+'/'+path} target="_blank" rel="noopener">${name}</a>`)}</nav>
  </header>`}
}
customElements.define('gyol-museum-header',MuseumHeader);

const headphones=html`<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 17v-5a9 9 0 0118 0v5"/><path d="M3 13h4v7H4a1 1 0 01-1-1zm18 0h-4v7h3a1 1 0 001-1z" fill="currentColor"/></svg>`;
class ExhibitionCard extends LitElement {
  static properties={item:{attribute:false}};
  declare item:typeof items[number];
  constructor(){super();this.item=items[0]}
  static styles=[...base,css`
    article{max-width:400px;margin:auto}
    .card{display:block}
    .card:hover{text-decoration:none}
    .card:hover h2{text-decoration:underline;text-underline-offset:4px}
    img{display:block;width:100%;aspect-ratio:1;object-fit:contain;border-bottom:1px solid black;margin-bottom:14px}
    .date{font-size:clamp(14px,6.2cqw,17px);font-weight:700;color:#333;font-variant-numeric:tabular-nums;margin-bottom:6px}
    h2{font-size:clamp(18px,8cqw,21px);line-height:1.4;letter-spacing:-.045em;margin:1px 0 4px}
    .tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:13px}
    .tags .ds-badge{color:black;background:white;border:1px solid #444;font-size:14px;font-weight:500;padding:1px 9px;cursor:pointer}
    .guide{display:inline-flex;gap:8px;align-items:center;font-weight:700;color:#444;padding:10px 0}
    @container(max-width:195px){.ds-root{font-size:14px}.tags .ds-badge{font-size:12px;padding-inline:6px}.date{font-size:13px}}
  `];
  render(){
    const x=this.item;
    const local=x.id===detailId;
    return html`<article class="ds-root">
      <a class="card" href=${local?'/?case=exhibit&view=live':detailBase+x.id} target=${local?'_top':'_blank'} rel="noopener" aria-label=${x.title+(local?' 상세 보기':' 국립현대미술관에서 보기 (새 창)')}>
        <img src=${images[x.poster]} alt=${x.title+' 포스터'}><p class="date">${x.dates}</p>
        <strong>${x.venue}</strong><h2>${x.title}</h2><p>${x.summary}</p>
        <div class="tags">${x.tags.map(tag=>badge(tag))}</div>
      </a>
      ${x.audio?html`<a class="guide" href=${guideBase+x.id} target="_blank" rel="noopener" aria-label=${x.title+' 오디오가이드 (새 창)'}>${headphones}오디오가이드</a>`:nothing}
    </article>`;
  }
}
customElements.define('gyol-museum-card',ExhibitionCard);

class Exhibitions extends LitElement {
  static styles=[...base,css`
    form{display:grid;grid-template-columns:minmax(0,1fr) 26%;max-width:700px;gap:clamp(8px,1.2cqw,15px);margin:22px 0 24px}
    .ds-field>label{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
    .ds-field{gap:0}.ds-input{border:none;height:48px;font-size:15px}
    .locations{border-top:1px solid black;padding:16px 0}
    .locations .ds-tab{color:#555;font-size:clamp(16px,1.7cqw,20px);font-weight:800;padding:5px;border:none}
    .locations .ds-tab[aria-pressed=true]{background:white;color:#000;text-decoration:underline;text-underline-offset:6px}
    .ds-choices{gap:6px clamp(8px,1.15cqw,16px)}
    .types .ds-tab{border-radius:999px;border:1px solid black;color:black;min-width:clamp(72px,8cqw,110px);min-height:46px;font-weight:700}
    .types .ds-tab[aria-pressed=true]{background:black;color:white}
    .tools{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:14px 0 18px;font-size:14px;color:#555}
    select{color:black;border:none;background:white;padding:6px 14px}
    .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(32px,6cqw,86px) clamp(14px,2.2cqw,30px)}
    .ds-pagination{justify-content:center;margin-top:32px}
    .empty{text-align:center;padding:36px 0;border-top:1px solid #ccc}
    .empty p{margin-bottom:16px}
    @container(max-width:965px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @container(max-width:715px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.types .ds-tab{min-width:0;min-height:40px;padding:5px 12px;font-size:14px}.locations{padding:10px 0}.locations .ds-tab{padding:4px 2px}form{margin:15px 0}.ds-input{font-size:14px}.ds-button[data-size=lg]{padding-inline:12px}}
    @container(max-width:340px){.grid{grid-template-columns:minmax(0,1fr)}}
  `];
  private search=field({id:'exhibition-query',type:'search',label:'검색어 입력',placeholder:'작품명 또는 작가명을 검색해주세요.'});
  private query='';
  private venue=0;
  private type=0;
  private sort='최신';
  private page=1;
  private venueButtons=selection('미술관',venues,i=>{this.venue=i;this.filter()});
  private typeButtons=selection('전시 구분',categories,i=>{this.type=i;this.filter()});
  private submitButton=button('검색',{type:'submit',size:'lg'});
  private pager?:HTMLElement;
  private filter(){
    this.page=1;
    this.pager=undefined;
    this.requestUpdate();
  }
  private submit(event:SubmitEvent){
    event.preventDefault();
    this.query=this.search.input.value.trim().toLowerCase();
    this.filter();
  }
  private clear(){
    this.search.input.value='';this.query='';
    this.venueButtons.querySelector('button')!.click();
    this.typeButtons.querySelector('button')!.click();
    this.search.input.focus();
  }
  render(){
    const results=items.filter(x=>(!this.venue||venues[this.venue]===x.venue)&&(!this.type||categories[this.type]===x.category)&&
      (!this.query||[x.title,x.artist,x.summary,...x.tags].some(text=>text?.toLowerCase().includes(this.query))));
    if(this.sort==='조회')results.sort((a,b)=>b.views-a.views);
    if(this.sort==='전시명')results.sort((a,b)=>a.title.localeCompare(b.title,'ko'));
    const start=(this.page-1)*data.pageSize;
    const pages=Math.ceil(results.length/data.pageSize);
    if(pages>1&&!this.pager)this.pager=pagination('전시 목록',pages,this.page,page=>{
      this.page=page;this.requestUpdate();
      this.renderRoot.querySelector('.tools')!.scrollIntoView({block:'start'});
    });
    return html`<main class="ds-root page"><gyol-museum-header></gyol-museum-header><h1>현재 전시</h1>
      <form role="search" @submit=${this.submit}>${this.search.root}${this.submitButton}</form>
      <div class="locations">${this.venueButtons}</div><div class="types">${this.typeButtons}</div>
      <div class="tools"><span role="status">${data.date} 기준 · ${results.length}건${pages>1?` · ${this.page}/${pages}쪽`:''}</span>
        <select aria-label="전시 정렬" @change=${(e:Event)=>{this.sort=(e.target as HTMLSelectElement).value;this.filter()}}>
          <option>최신</option><option>조회</option><option>전시명</option>
        </select>
      </div>
      ${results.length?html`<div class="grid">${repeat(results.slice(start,start+data.pageSize),x=>x.id,x=>html`<gyol-museum-card .item=${x}></gyol-museum-card>`)}</div>`:
        html`<div class="empty"><p>조건에 맞는 전시가 없습니다.</p>${button('전체 전시 보기',{onClick:()=>this.clear()})}</div>`}
      ${this.pager??nothing}
    </main>`;
  }
}
customElements.define('gyol-exhibits',Exhibitions);

class Artwork extends LitElement {
  static properties={index:{type:Number}};
  declare index:number;
  constructor(){super();this.index=0}
  static styles=[...base,css`
    figure{text-align:center}
    button.art{display:block;cursor:zoom-in;width:100%;padding:0;border:0;background:white}
    img{display:block;margin:auto;max-width:100%;height:auto}
    .art img{max-height:100cqw}
    .art:hover img{outline:1px solid #999}
    figcaption{margin-top:12px;text-align:left;font-size:clamp(13px,4.5cqw,16px);line-height:1.55}
    .ds-dialog{zoom:calc(1 / var(--zoom,1));overflow:auto}
    .ds-dialog img{max-height:min(72dvh,800px);width:min(90vw,800px);object-fit:contain}
    .ds-dialog p{max-width:min(90vw,690px);padding:10px 18px;text-align:left;font-size:15px}
  `];
  private enlarge(){
    const work=detail.slides[this.index];
    const content=document.createElement('div');
    const img=new Image();img.src=images[work.src];img.alt=work.caption;
    const credit=document.createElement('p');credit.textContent=work.caption;
    content.append(img,credit);
    const dialog=modal({id:'art',title:`읽기의 기술 · ${this.index+1} / ${detail.slides.length}`,content,presentation:'media'});
    dialog.onclose=()=>dialog.remove();
    this.renderRoot.querySelector('.ds-root')!.append(dialog);dialog.showModal();
    dialog.scrollIntoView({block:'center'});
  }
  render(){
    const work=detail.slides[this.index];
    return html`<figure class="ds-root"><button class="art" aria-label=${work.caption+' 크게 보기'} aria-haspopup="dialog" @click=${this.enlarge}>
      <img alt=${work.caption} src=${images[work.src]}></button>
      ${this.index?html`<figcaption>${work.caption}</figcaption>`:nothing}</figure>`;
  }
}
customElements.define('gyol-museum-slide',Artwork);

class ArtworkGallery extends LitElement {
  static properties={artworksOnly:{type:Boolean,attribute:'artworks-only'}};
  declare artworksOnly:boolean;
  constructor(){super();this.artworksOnly=false}
  static styles=[...base,css`
    .ds-carousel-track{gap:clamp(18px,3.2cqw,44px);align-items:start}
    .ds-carousel-controls{margin:14px auto 0}
    @container(max-width:620px){.ds-button.ds-carousel-dot{width:clamp(12px,5.1cqw,24px)}}
  `];
  private count=0;
  private observer=new ResizeObserver(([entry])=>{
    const width=entry.contentRect.width;
    const count=width>=870?3:width>=580?2:1;
    if(width&&this.count!==count){this.count=count;this.requestUpdate()}
  });
  connectedCallback(){super.connectedCallback();this.observer.observe(this)}
  disconnectedCallback(){this.observer.disconnect();super.disconnectedCallback()}
  render(){
    if(!this.count)return nothing;
    const works:HTMLElement[]=[];
    for(let index=this.artworksOnly?1:0;index<detail.slides.length;index++){
      const slide=document.createElement('gyol-museum-slide');
      slide.setAttribute('index',String(index));
      works.push(slide);
    }
    return html`<div class="ds-root">${carousel('읽기의 기술 전시 이미지',works,this.count)}</div>`;
  }
}
customElements.define('gyol-museum-gallery',ArtworkGallery);

class Exhibit extends LitElement {
  static properties={scrapped:{state:true}};
  declare scrapped:boolean;
  constructor(){super();this.scrapped=false}
  static styles=[...base,css`
    .heading{display:grid;grid-template-columns:1fr minmax(190px,20%);align-items:start;gap:18px;border-bottom:1px solid black;padding-bottom:clamp(18px,2.5cqw,35px)}
    .booking{background:black;color:white}.booking:hover{background:#333}
    .meta{display:flex;gap:6px 16px;flex-wrap:wrap;font-size:clamp(15px,1.5cqw,18px);font-weight:bold;color:#333}
    .actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px 12px;color:#555;font-size:14px}
    .actions button{border:0;background:none;padding:3px 0;display:flex;align-items:center;gap:4px}
    .actions button:hover,summary:hover{text-decoration:underline}
    .actions details{position:relative}
    .actions summary{list-style:none;display:flex;align-items:center;padding:6px}
    .share{position:absolute;right:0;top:100%;width:min(280px,80cqw);z-index:1;background:white;color:black;border:1px solid #222;padding:16px}
    .share input{margin-top:6px;width:100%;padding:8px 5px;border:1px solid #777}
    gyol-museum-gallery{margin:26px 0}
    .intro{max-width:970px;font-size:16px;line-height:1.8;word-break:normal}
    .intro p+p{margin-top:1.5em}
    .facts{border-block:1px solid #aaa;padding-block:26px;margin-top:36px;display:grid;gap:30px;grid-template-columns:1fr 1fr}
    dt{font-weight:700}dd+dt{margin-top:20px}dd{margin-top:4px;line-height:1.65}
    footer{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:24px}footer a{gap:8px}footer .back{margin-left:auto;min-width:130px}
    @container(max-width:780px){.heading{grid-template-columns:1fr auto;gap:10px}.meta{grid-column:1/-1}.actions{grid-column:1/-1}.facts{grid-template-columns:1fr;gap:20px}.pill{min-height:40px;padding:6px 16px}footer .back{min-width:auto}}
    @container(max-width:440px){.intro{font-size:15px}.meta{display:grid}.heading{align-items:center}footer{gap:8px}.pill{font-size:14px;padding-inline:12px}}
  `];
  render(){
    const {facts}=detail;
    return html`<main class="ds-root page"><gyol-museum-header></gyol-museum-header>
      <div class="heading">
        <h1>읽기의 기술</h1><a class="booking pill" href=${detail.booking} target="_blank" rel="noopener" aria-label="국립현대미술관에서 예약하기 (새 창)">예약하기</a>
        <p class="meta"><span>${facts[0][1]}</span><span>${facts[2][1]}</span></p>
        <div class="actions"><span title=${data.date+' 기준'}>조회수 ${detail.views}</span>
          <button aria-pressed=${this.scrapped} title="미리보기에서만 저장됩니다" @click=${()=>{this.scrapped=!this.scrapped}}>
            ${this.scrapped?'스크랩 취소':'스크랩'}<svg viewBox="0 0 16 18" width="16" height="18" fill=${this.scrapped?'currentColor':'none'} stroke="currentColor" aria-hidden="true"><path d="M2 2h12v14l-6-5-6 5Z"/></svg>
          </button>
          <details><summary aria-label="공유하기"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="4" cy="10" r="2.5"/><circle cx="15" cy="4" r="2.5"/><circle cx="15" cy="16" r="2.5"/><path d="M6 9l7-4M6 11l7 4"/></svg></summary>
            <div class="share"><label>전시 원문 링크<input readonly value=${detailBase+detailId} @focus=${(e:FocusEvent)=>(e.target as HTMLInputElement).select()}></label></div>
          </details>
        </div>
      </div>
      <gyol-museum-gallery></gyol-museum-gallery>
      <div class="intro">${detail.paragraphs.map(p=>html`<p>${p}</p>`)}</div>
      <section class="facts" aria-label="전시 정보">${[facts.slice(0,4),facts.slice(4)].map(column=>html`<dl>${column.map(([label,value])=>html`<dt>${label}</dt><dd>${value}</dd>`)}</dl>`)}</section>
      <footer><a class="pill" href=${guideBase+detailId} target="_blank" rel="noopener">${headphones}오디오가이드</a>
        <a class="pill" href=${detailBase+detailId} target="_blank" rel="noopener">전시 원문</a>
        <a class="pill back" href="/?case=exhibits&view=live" target="_top">목록</a></footer>
    </main>`;
  }
}
customElements.define('gyol-exhibit',Exhibit);
