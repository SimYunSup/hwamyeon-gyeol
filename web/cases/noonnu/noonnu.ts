import {LitElement,html,css,nothing} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import data from './noonnu-data.json' with {type:'json'};
import related from './noonnu-related-data.json' with {type:'json'};

const {cards,phrases,rows}=data;
const example=phrases[0].replace('\n',' ');
const main=cards[0];
const weights=[100,200,300,400,500,600,700,800,900];
const face=new FontFace('NoonnuPreview',`url(data:font/woff2;base64,${data.variable})`,{weight:'45 930',display:'swap'});
document.fonts.add(face);
const style=css`
  :host{display:block;min-width:0;color:#111827;font:15px/1.45 NoonnuPreview,sans-serif;word-break:keep-all;overflow-wrap:anywhere;letter-spacing:-.015em;--line:#dedfe3;--gold:#ffdc4a;--sub:#586170}
  *{box-sizing:border-box}button,a,input,select{font:inherit;letter-spacing:inherit;color:inherit}button,input,select{background:white;padding:0;border:0;min-width:0}button,a,select,summary,input[type=range],input[type=checkbox]{cursor:pointer}
  a{text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}button:hover:not(:disabled){background:#fff7cd}button:disabled{color:#adb2bc;cursor:default}
  :focus-visible{outline:3px solid #2264b2;outline-offset:2px;z-index:2}svg,img{display:block}h1,h2,p{margin:0}h2{font-size:19px}
  .pill{width:100%;height:40px;border:1px solid #c8cad0;border-radius:22px;padding:0 16px}input::placeholder{color:#626b76}input:focus{border-color:#dbac00}
  .box{display:inline-flex;align-items:center;justify-content:center;border:1px solid #ccd0d6;height:40px;padding:0 16px;border-radius:4px;gap:8px;white-space:nowrap;font-weight:550}
  .primary{background:var(--gold);border-color:#efc733}.primary:hover{background:#ffcd18;text-decoration:none}
  .row{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.apart{justify-content:space-between}.hint{font-size:14px;color:var(--sub)}
`;
class Control extends LitElement{
  static styles=[style];
  emit(value:string|number|boolean){this.dispatchEvent(new CustomEvent('pick',{detail:value}))}
}
class FontsNav extends Control{
  static styles=[style,css`
    nav{display:flex;align-items:center;gap:clamp(16px,2.3vw,38px);flex-wrap:wrap;font-size:16px;font-weight:550}a{display:flex;align-items:center;height:54px;border-bottom:3px solid transparent}a[aria-current]{border-color:var(--gold)}a:hover{border-color:#ebbf00;text-decoration:none}
    :host{container-type:inline-size}@container(max-width:580px){nav{gap:4px 16px;font-size:14px}a{height:38px}}
  `];
  render(){return html`<nav aria-label="눈누 서비스"><a href="https://noonnu.cc/" target="_blank" rel="noopener noreferrer"><img src=${data.logo} width="49" height="24" alt="눈누"></a>
    ${[['','추천 폰트'],['index','무료 폰트'],['market','눈누마켓'],['posts','무슨 폰트?'],['studio/intro','내 손글씨']].map(([path,name])=>html`<a href=${'https://noonnu.cc/'+path} target="_blank" rel="noopener noreferrer" aria-current=${path==='index'?'location':nothing}>${name}</a>`)}</nav>`}
}
class FontsSearch extends Control{
  static properties={query:{type:String},inline:{type:Boolean}};
  declare query:string;declare inline:boolean;
  constructor(){super();this.query='';this.inline=false}
  static styles=[style,css`
    :host{position:relative}input.pill{padding-left:40px;border-radius:6px;border-color:#d6ae11}svg{position:absolute;left:12px;top:10px;pointer-events:none}
    section{position:absolute;z-index:4;top:44px;left:0;right:0;background:white;border:1px solid var(--line);box-shadow:0 6px 18px #0001;max-height:300px;overflow:auto}a,p{display:block;padding:10px 16px}a:hover{background:#fff8de}
  `];
  render(){const query=this.query.trim().toLowerCase();const hits=query&&!this.inline?matches(query):null;
    return html`<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none"><circle cx="10" cy="10" r="7.5"/><path d="m16 16 6 6"/></svg>
    <input class="pill" type="search" aria-label="폰트 이름 또는 디자이너 이름으로 검색" placeholder="폰트 이름 또는 디자이너 이름으로 검색" .value=${this.query} @input=${(e:Event)=>{this.query=(e.target as HTMLInputElement).value;this.emit(this.query)}}>
    ${hits?html`<section aria-label="인기 폰트 검색 결과">${hits.length?hits.map(f=>html`<a href=${f.url} target="_blank" rel="noopener noreferrer">${f.name} · ${f.creator}</a>`):html`<p>인기 ${cards.length}종에 일치하는 폰트가 없습니다.</p>`}</section>`:nothing}`}
}
function matches(query:string){return cards.filter(f=>(f.name+' '+f.creator).toLowerCase().includes(query))}
class FontsStepper extends Control{
  static properties={count:{type:Boolean},value:{type:Number}};
  declare count:boolean;declare value:number;
  constructor(){super();this.count=false;this.value=24}
  static styles=[style,css`
    :host{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}div{display:flex;align-items:center;border:1px solid #ccd0d6;border-radius:22px;background:#f8fafb}button{font-size:20px;width:36px;height:38px;border-radius:20px 0 0 20px;border-right:1px solid var(--line)}button:last-child{border-radius:0 20px 20px 0;border:0;border-left:1px solid var(--line)}input{width:34px;text-align:right;appearance:textfield;background:none}input::-webkit-inner-spin-button{appearance:none}small{padding:0 9px 0 3px;color:var(--sub)}
  `];
  render(){const min=this.count?1:10,max=this.count?9:100,label=this.count?'굵기 개수':'크기';
    const change=(v:number)=>{this.value=Math.min(max,Math.max(min,Math.round(v)));this.emit(this.value)};
    return html`${label}<div><button aria-label=${label+' 줄이기'} ?disabled=${this.value<=min} @click=${()=>change(this.value-1)}>−</button>
      <input type="number" min=${min} max=${max} aria-label=${label} .value=${String(this.value)} @change=${(e:Event)=>{const field=e.target as HTMLInputElement;if(field.value)change(field.valueAsNumber);field.value=String(this.value)}}><small>${this.count?'가지':'px'}</small>
      <button aria-label=${label+' 늘리기'} ?disabled=${this.value>=max} @click=${()=>change(this.value+1)}>+</button></div>`}
}
class FontsFavorite extends Control{
  static properties={active:{type:Boolean},compact:{type:Boolean},name:{type:String}};
  declare active:boolean;declare compact:boolean;declare name:string;
  constructor(){super();this.active=false;this.compact=false;this.name=main.name}
  static styles=[style,css`button.star{padding:0;width:40px;border:0}svg{color:#68717f}button[aria-pressed=true] svg{color:#a87d00;fill:var(--gold)}`];
  render(){return html`<button class=${this.compact?'box star':'box'} aria-label=${this.name+' 즐겨찾기'} aria-pressed=${String(this.active)} @click=${()=>{this.active=!this.active;this.emit(this.active)}}>
    <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5" fill="none"><path d=${data.star}/></svg>${this.compact?nothing:'즐겨찾기'}</button>`}
}
class FontsVariable extends Control{
  static properties={checked:{type:Boolean}};declare checked:boolean;
  constructor(){super();this.checked=false}
  static styles=[style,css`label{display:flex;align-items:center;gap:7px;cursor:pointer}input{margin:0;width:17px;height:17px;accent-color:var(--gold)}`];
  render(){return html`<label><input type="checkbox" .checked=${this.checked} @change=${()=>{this.checked=!this.checked;this.emit(this.checked)}}>가변 폰트만</label>`}
}
class FontsView extends Control{
  static properties={list:{type:Boolean}};declare list:boolean;
  constructor(){super();this.list=false}
  static styles=[style,css`:host{display:inline-flex}button{width:40px;height:40px;display:grid;place-items:center;border:1px solid var(--line);border-radius:4px 0 0 4px;color:var(--sub)}button+button{margin-left:-1px;border-radius:0 4px 4px 0}button[aria-pressed=true]{background:#fff5c6;color:#111;border-color:#dbb508;z-index:1}`];
  render(){return html`${['그리드 뷰','리스트 뷰'].map((name,i)=>html`<button title=${name} aria-label=${name} aria-pressed=${String(this.list===!!i)} @click=${()=>{this.list=!!i;this.emit(this.list)}}><svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="1.6"><path d=${i?'M1 4H4M6 4H19M1 10H4M6 10H19M1 16H4M6 16H19':'M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z'}/></svg></button>`)}`}
}
class FontsCard extends Control{
  static properties={font:{attribute:false},sample:{type:Number},saved:{type:Boolean}};
  declare font:typeof main;declare sample:number;declare saved:boolean;
  constructor(){super();this.font=main;this.sample=0;this.saved=false}
  static styles=[style,css`
    :host{border:1px solid var(--line);border-radius:4px;background:white;container-type:inline-size}:host(:hover){border-color:#d6ae02}
    article{position:relative}header{padding:15px 58px 12px 18px;border-bottom:1px solid #e6e7eb}gyol-fonts-favorite{position:absolute;right:10px;top:12px}
    a{font-weight:650;font-size:18px}p{font-size:14px;color:var(--sub)}figure{height:111px;margin:0;padding:0 16px;display:flex;align-items:center}img{max-width:100%;height:auto}footer{padding:0 18px 14px;font-size:14px;color:#454d59}
    @container(min-width:610px){:host([list]) article{display:grid;grid-template-columns:32% 1fr 25%;align-items:center;padding-right:54px}:host([list]) header{border:0;padding-right:10px}:host([list]) footer{padding:0;text-align:right}:host([list]) gyol-fonts-favorite{top:calc(50% - 20px)}}
  `];
  render(){const f=this.font,s=f.samples[this.sample];return html`<article><header><a href=${f.url} target="_blank" rel="noopener noreferrer">${f.name}</a><p>${f.creator}</p></header>
    <gyol-fonts-favorite compact .name=${f.name} .active=${this.saved} @pick=${(e:CustomEvent)=>{this.saved=e.detail;this.emit(this.saved)}}></gyol-fonts-favorite>
    <figure><img src=${s.image} style=${`width:${s.width/2}px`} alt=${phrases[this.sample].replace('\n',' ')}></figure><footer>${f.info||'1가지 굵기'}</footer></article>`}
}
const layout=css`
  :host{background:white;container-type:inline-size}.top{border-bottom:1px solid var(--line);margin-bottom:26px;padding:0 12px}.top gyol-fonts-nav{flex:1 1 590px}.top gyol-fonts-search{flex:0 1 330px}main{padding:0 14px 28px}h1{font-size:32px;line-height:1.2}
  @container(max-width:985px){.top{padding-bottom:12px;gap:8px}.top gyol-fonts-nav{width:100%}.top gyol-fonts-search{flex:1 1 100%}main{padding:0 6px 16px}}
`;
class Fonts extends Control{
  static properties={query:{state:true},sample:{state:true},count:{state:true},variable:{state:true},list:{state:true},onlySaved:{state:true}};
  declare query:string;declare sample:number;declare count:number;declare variable:boolean;declare list:boolean;declare onlySaved:boolean;
  saved=new Set<string>();
  constructor(){super();this.query='';this.sample=0;this.count=1;this.variable=false;this.list=false;this.onlySaved=false}
  static styles=[style,layout,css`
    .tools{padding:18px 0;border-bottom:1px solid var(--line);gap:12px 26px;margin-bottom:18px}select{width:auto;padding:0 12px;height:40px;border:1px solid #d6ae02;border-radius:22px;margin-left:8px;max-width:100%}.save[aria-pressed=true]{background:#fff6c9;border-color:#d6ae02}
    .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.grid.list{grid-template-columns:1fr}.empty{padding:60px 16px;text-align:center}.empty p{margin-bottom:16px}output{font-size:17px;font-weight:600}h1+span{color:var(--sub)}
    @container(max-width:1190px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@container(max-width:895px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@container(max-width:570px){.grid{grid-template-columns:1fr}select{margin:4px 0 0}.tools{gap:14px}}
  `];
  render(){const result=matches(this.query.trim().toLowerCase()).filter(f=>f.count>=this.count&&(!this.variable||f.info.includes('가변'))&&(!this.onlySaved||this.saved.has(f.url)));
    return html`<div class="row apart top"><gyol-fonts-nav></gyol-fonts-nav><gyol-fonts-search inline .query=${this.query} @pick=${(e:CustomEvent)=>this.query=e.detail}></gyol-fonts-search></div>
    <main><div class="row apart"><div class="row"><h1>무료 폰트</h1><span>인기순 ${cards.length}종</span></div><div class="row"><output>${result.length}종</output><gyol-fonts-view @pick=${(e:CustomEvent)=>this.list=e.detail}></gyol-fonts-view></div></div>
    <div class="row tools"><label>비교 문구<select aria-label="비교 문구" @change=${(e:Event)=>this.sample=Number((e.target as HTMLSelectElement).value)}>${phrases.map((p,i)=>html`<option value=${i}>${p.replace('\n',' ')}</option>`)}</select></label>
    <gyol-fonts-stepper count .value=${this.count} @pick=${(e:CustomEvent)=>this.count=e.detail}></gyol-fonts-stepper><gyol-fonts-variable .checked=${this.variable} @pick=${(e:CustomEvent)=>this.variable=e.detail}></gyol-fonts-variable>
    <button class="box save" aria-pressed=${String(this.onlySaved)} @click=${()=>this.onlySaved=!this.onlySaved}>즐겨찾기 ${this.saved.size}</button></div>
    ${result.length?html`<section aria-label="무료 폰트 검색 결과" class=${this.list?'grid list':'grid'}>${repeat(result,f=>f.url,f=>html`<gyol-fonts-card ?list=${this.list} .font=${f} .sample=${this.sample} .saved=${this.saved.has(f.url)} @pick=${(e:CustomEvent)=>{if(e.detail)this.saved.add(f.url);else this.saved.delete(f.url);this.requestUpdate()}}></gyol-fonts-card>`)}</section>`:
      html`<div class="empty"><p>${this.onlySaved&&!this.saved.size?'폰트 옆 별을 누르면 여기에 모입니다.':'조건에 맞는 폰트가 없습니다.'}</p><button class="box" @click=${()=>{this.query='';this.count=1;this.variable=false;this.onlySaved=false}}>전체 보기</button></div>`}</main>`}
}
class FontsPhrase extends Control{
  static properties={value:{type:String}};declare value:string;
  constructor(){super();this.value=''}
  render(){return html`<input class="pill" aria-label="미리보기 문구" placeholder="문구 적고 폰트 미리보기" .value=${this.value} @input=${(e:Event)=>{this.value=(e.target as HTMLInputElement).value;this.emit(this.value)}}>`}
}
class FontsAxis extends Control{
  static properties={value:{type:Number}};declare value:number;
  constructor(){super();this.value=400}
  static styles=[style,css`label{display:flex;gap:14px;align-items:center;white-space:nowrap}input{flex:1;accent-color:#dfb300}output{font-weight:650;min-width:32px;font-variant-numeric:tabular-nums}`];
  render(){return html`<label>굵기 <span class="hint">45</span><input type="range" min="45" max="930" aria-label="가변 굵기" .value=${String(this.value)} @input=${(e:Event)=>{this.value=(e.target as HTMLInputElement).valueAsNumber;this.emit(this.value)}}><span class="hint">930</span><output>${this.value}</output></label>`}
}
class FontsLicense extends Control{
  static styles=[style,css`
    table{width:100%;border-collapse:collapse;line-height:1.55;font-size:14px}td,th{text-align:left;border-bottom:1px solid var(--line);padding:12px 9px}thead{background:#f5f6f8}th{font-weight:600;white-space:nowrap}td:last-child{white-space:nowrap;color:#166440;font-weight:600}td:nth-child(2){color:#424b59}caption{text-align:left;font-size:19px;font-weight:700;padding-bottom:12px}
  `];
  render(){return html`<table><caption>라이선스 요약표</caption><thead><tr><th scope="col">카테고리</th><th scope="col">사용 범위</th><th scope="col">허용 여부</th></tr></thead><tbody>${rows.map(([type,use,allowed])=>html`<tr><th scope="row">${type}</th><td>${use}</td><td>${allowed}</td></tr>`)}</tbody></table>`}
}
const noonLink=(path:string,label:string)=>html`<a href=${new URL(path,'https://noonnu.cc').href} target="_blank" rel="noopener noreferrer">${label}</a>`;
class SimilarFonts extends Control{
  static styles=[style,css`
    section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:0 20px}
    a{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:54px;border-bottom:1px solid var(--line)}
    a:hover{background:#fff9dc}img{max-width:78%;max-height:31px;object-fit:contain}small{border:1px solid var(--line);padding:2px 6px}
  `];
  render(){return html`<h2>비슷한 폰트</h2><section>${related.related.map(([href,name,src])=>html`<a href=${href} target="_blank" rel="noopener noreferrer"><img alt=${name} src=${src}>${href.includes('/market/')?html`<small>마켓</small>`:nothing}</a>`)}</section>`}
}
class WebFontCode extends Control{
  static styles=[style,css`
    textarea{display:block;resize:vertical;min-height:200px;margin-top:10px;white-space:pre;width:100%;padding:16px;font:13px/1.6 Consolas,monospace;color:#172238;background:#f6f7f9;border:1px solid var(--line)}
    output{font-size:13px}
  `];
  private async copy(){
    const status=this.renderRoot.querySelector('output')!;
    try{await navigator.clipboard.writeText(related.code);status.value='복사했습니다.'}
    catch{this.renderRoot.querySelector('textarea')!.select();status.value='선택된 코드를 복사해 주세요.'}
  }
  render(){return html`<div class="row apart"><h2>웹폰트로 사용</h2><output aria-live="polite"></output><button class="box" @click=${this.copy}>코드 복사</button></div>
    <textarea readonly aria-label="프리텐다드 웹폰트 CSS" .value=${related.code}></textarea>`}
}
class FontQuestions extends Control{
  static styles=[style,css`
    section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,215px),1fr));gap:22px;margin-top:18px}
    img{width:100%;height:132px;object-fit:cover;margin-bottom:10px}
    small{display:block;color:var(--sub);margin-bottom:6px}p{margin-top:10px}
    p a{text-decoration:underline;text-underline-offset:3px}
  `];
  render(){return html`<div class="row apart"><h2>무슨 폰트?</h2>${noonLink('/search/프리텐다드/posts','더보기 →')}</div>
    <p>용도별 가이드　${noonLink('/guides/video-subtitle-fonts','영상 자막')} · ${noonLink('/guides/app-web-ui-fonts','앱·웹사이트 화면')}</p>
    <section>${related.questions.map(([id,src,title],i)=>html`<a href=${`https://noonnu.cc/posts/${id}`} target="_blank" rel="noopener noreferrer">
      <img src=${src} alt=""><small>${['영상 자막','앱·웹 화면','온라인 이미지'][i]} · 답변 1개</small>${title}</a>`)}</section>`}
}
const serviceLinks=[
  ['눈누',['무료 폰트 제보','/font_candidates/new'],['눈누 소개','/about'],['공지사항','/notices']],
  ['눈누마켓',['입점 신청','/market/designer_requests/new#apply'],['폰트 둘러보기','/market'],['디자이너 둘러보기','/market/designers']],
  ['서비스',['무슨 폰트?','/posts'],['손글씨 폰트 만들기','/studio/intro'],['폰트 도구','/tools'],['눈누 iOS 앱','https://apps.apple.com/kr/app/id6816680204']],
  ['도움말',['자주 묻는 질문','/questions'],['폰트 가이드','/guides'],['이용약관','/user_agreement'],['개인정보처리방침','/privacy_agreement']],
  ['소식·제휴',['눈누레터','https://maily.so/noonnu'],['Instagram','https://www.instagram.com/noonnu_official/'],['Facebook','https://www.facebook.com/projectnoonnu/'],['기업 광고 문의','/business_inquiries/new']],
] as const;
class Typeface extends Control{
  static properties={text:{state:true},size:{state:true},weight:{state:true},playing:{state:true},dark:{type:Boolean,reflect:true}};
  declare text:string;declare size:number;declare weight:number;declare playing:boolean;declare dark:boolean;
  private animation=0;
  constructor(){super();this.text='';this.size=24;this.weight=400;this.playing=false;this.dark=false}
  private stop(){cancelAnimationFrame(this.animation);this.playing=false}
  disconnectedCallback(){super.disconnectedCallback();this.stop()}
  private play(){
    if(this.playing){this.stop();return}
    this.playing=true;
    const start=performance.now();
    const phase=Math.acos(1-2*(this.weight-45)/885);
    const tick=(now:number)=>{
      this.weight=Math.round(45+442.5*(1-Math.cos(phase+(now-start)*Math.PI/1800)));
      this.animation=requestAnimationFrame(tick);
    };
    this.animation=requestAnimationFrame(tick);
  }
  static styles=[style,layout,css`
    h1{font-weight:500;font-size:52px}.meta{margin:14px 0 28px;font-size:15px;gap:8px 24px;color:#424c5a}.meta b{color:#141925;margin-right:8px}
    .columns{display:grid;grid-template-columns:minmax(0,1.32fr) minmax(0,1fr);gap:4%}.tools{margin:14px 0}.tools gyol-fonts-phrase{flex:1 1 230px}.reset{color:#474f5c;text-decoration:underline;text-underline-offset:4px}
    .axis{border:1px solid #efcf4b;border-radius:4px;background:#fffbed;padding:16px 18px 12px}.sample{font-size:var(--size);font-weight:var(--weight);font-variation-settings:'wght' var(--weight);line-height:1.5;word-break:normal;letter-spacing:0;white-space:pre-wrap}.axis .sample{margin-bottom:14px}
    .weight{display:grid;grid-template-columns:minmax(0,1fr) 36px;align-items:center;gap:14px;border-bottom:1px solid var(--line);padding:9px 0}.weight span{color:var(--sub);text-align:right;font-variant-numeric:tabular-nums}.weight.picked span{color:#111;font-weight:700;background:#ffe571}
    aside .hint{margin:14px 0 20px}aside h2{margin:20px 0 10px}aside a,summary{display:inline-block;text-decoration:underline;text-underline-offset:4px;margin-top:10px}summary{display:list-item}pre{font:13px/1.55 monospace;white-space:pre-wrap;overflow-wrap:anywhere;background:#f5f6f8;padding:14px}
    @container(max-width:1030px){.columns{gap:22px;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}h1{font-size:42px}.meta{gap:8px 16px}.tools{gap:8px}.tools gyol-fonts-phrase{flex-basis:100%}}
    @container(max-width:940px){.sample{word-break:keep-all;text-wrap:balance}}
    @container(max-width:740px){.columns{grid-template-columns:1fr}.meta{margin-bottom:18px}}
    .meta a{text-decoration:underline;text-underline-offset:4px}
    .jump{display:flex;gap:8px 20px;flex-wrap:wrap;border-block:1px solid var(--line);margin:-6px 0 20px;padding:10px 0}
    .jump button{font-weight:600}.jump button:hover{text-decoration:underline}
    .resources>* ,gyol-fonts-questions{scroll-margin-top:72px}
    .utilities{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:16px;padding:10px 14px;background:#f5f6f8;font-size:14px}
    .utilities a:first-child{margin-right:auto}.utilities button{background:transparent}
    .axis .row{margin:0 0 10px}.axis .box{font-size:14px;height:32px}
    .resources{display:grid;grid-template-columns:minmax(0,1.32fr) minmax(0,1fr);gap:4%;border-top:1px solid var(--line);margin:32px 0;padding:24px 0}
    footer{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:22px;margin-top:42px;padding:28px 0;border-top:1px solid var(--line)}
    footer a{display:block;margin-top:9px;color:var(--sub);font-size:14px}
    :host([dark]){background:#19191d;color:#fafafa;--sub:#ccc;--line:#484850}
    :host([dark]) :is(.utilities,.axis,pre){background:#26262c}
    :host([dark]) :is(.meta,.meta b,.reset,.utilities button){color:#eee}
    :host([dark]) :is(.box,gyol-fonts-nav,gyol-fonts-axis,gyol-fonts-search,gyol-fonts-license,gyol-fonts-stepper,gyol-fonts-phrase,gyol-fonts-favorite,gyol-fonts-similar,gyol-fonts-webfont,gyol-fonts-questions){color:#111827;background:#fff}
    :host([dark]) :is(gyol-fonts-license,gyol-fonts-similar,gyol-fonts-webfont,gyol-fonts-questions){padding:12px}
    :host([dark]) .top{background:#fff}
    @container(max-width:900px){.resources{grid-template-columns:minmax(0,1fr);gap:24px}.utilities{gap:12px}.utilities a:first-child{width:100%}}
  `];
  render(){const sample=(w:number)=>html`<p class="sample" style=${`--weight:${w}`}>${this.text||example}</p>`;
    return html`<div class="utilities">${noonLink('/notices','아이폰·아이패드용 눈누 앱이 출시되었습니다')}
      <button @click=${()=>this.dark=!this.dark}>${this.dark?'밝은 화면':'어두운 화면'}</button>
      ${noonLink('/en/font_page/694','English')}${noonLink('/ja/font_page/694','日本語')}${noonLink('/users/sign_in','로그인')}
      <button @click=${()=>this.renderRoot.querySelector('footer')!.focus()}>전체 서비스 ↓</button></div>
    <div class="row apart top"><gyol-fonts-nav></gyol-fonts-nav><gyol-fonts-search></gyol-fonts-search></div><main>
    <div class="row apart"><h1>${main.name}</h1><div class="row"><a class="box primary" href=${main.url+'/go'} target="_blank" rel="noopener noreferrer">다운로드 페이지로 이동</a><gyol-fonts-favorite></gyol-fonts-favorite></div></div>
    <div class="row meta"><span><b>제작</b>${main.creator}</span><span><b>조회수</b>5.35M</span><span><b>형태</b>고딕</span><span><b>굵기</b>9가지</span><span><b>폰트 옵션</b>가변</span>
      ${noonLink('/index?search=기본+고딕','기본 고딕')}${noonLink('/index?search=문서용','문서용')}</div>
    <nav class="jump" aria-label="상세 바로가기">${[['similar','비슷한 폰트'],['webfont','웹폰트로 사용'],['questions','무슨 폰트?']].map(([key,label])=>html`
      <button @click=${()=>{const section=this.renderRoot.querySelector<HTMLElement>(`gyol-fonts-${key}`)!;section.focus({preventScroll:true});section.scrollIntoView({block:'start'})}}>${label} ↓</button>`)}</nav>
    <div class="columns"><section style=${`--size:${this.size}px`}><div class="row apart"><h2>미리 써보기</h2><button class="reset" @click=${()=>{this.stop();this.text='';this.size=24;this.weight=400}}>처음으로</button></div>
    <div class="row tools"><gyol-fonts-phrase .value=${this.text} @pick=${(e:CustomEvent)=>this.text=e.detail}></gyol-fonts-phrase><gyol-fonts-stepper .value=${this.size} @pick=${(e:CustomEvent)=>this.size=e.detail}></gyol-fonts-stepper></div>
    <div class="axis"><div class="row apart"><strong>가변 축</strong><button class="box" @click=${this.play}>${this.playing?'멈추기':'움직여 보기'}</button></div>
      ${sample(this.weight)}<gyol-fonts-axis .value=${this.weight} @pick=${(e:CustomEvent)=>{this.stop();this.weight=e.detail}}></gyol-fonts-axis></div>
    ${weights.map(w=>html`<div class=${this.weight===w?'weight picked':'weight'}>${sample(w)}<span>${w}</span></div>`)}</section>
    <aside><gyol-fonts-license></gyol-fonts-license><p class="hint">요약표는 참고용입니다. 이용 전에 저작권자에게 정확한 사용 범위를 확인하세요.</p>
    <h2>SIL 오픈 폰트 라이선스</h2><p>글꼴 단독 판매를 제외한 모든 상업적 행위 및 수정, 재배포가 가능합니다.</p>
    <a href="https://github.com/orioncactus/pretendard/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">제작자의 라이선스 원문</a>
    <details><summary>미리보기에 사용한 폰트의 저작권 및 라이선스</summary><pre>${data.license}</pre></details></aside></div>
    <div class="resources"><gyol-fonts-similar tabindex="-1"></gyol-fonts-similar><gyol-fonts-webfont tabindex="-1"></gyol-fonts-webfont></div>
    <gyol-fonts-questions tabindex="-1"></gyol-fonts-questions>
    <footer tabindex="-1">${serviceLinks.map(([title,...links])=>html`<div><strong>${title}</strong>${links.map(([name,path])=>noonLink(path,name))}</div>`)}</footer></main>`}
}
customElements.define('gyol-fonts-similar',SimilarFonts);
customElements.define('gyol-fonts-webfont',WebFontCode);
customElements.define('gyol-fonts-questions',FontQuestions);
customElements.define('gyol-fonts-nav',FontsNav);
customElements.define('gyol-fonts-search',FontsSearch);
customElements.define('gyol-fonts-stepper',FontsStepper);
customElements.define('gyol-fonts-favorite',FontsFavorite);
customElements.define('gyol-fonts-variable',FontsVariable);
customElements.define('gyol-fonts-view',FontsView);
customElements.define('gyol-fonts-card',FontsCard);
customElements.define('gyol-fonts-phrase',FontsPhrase);
customElements.define('gyol-fonts-axis',FontsAxis);
customElements.define('gyol-fonts-license',FontsLicense);
customElements.define('gyol-fonts',Fonts);
customElements.define('gyol-typeface',Typeface);
