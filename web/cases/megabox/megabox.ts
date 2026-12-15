import {LitElement,css,html,nothing,render,unsafeCSS,type TemplateResult} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import {modal,toggleSwitch} from '../../../system/index.ts';
import styles from '../../../system/styles.css';
import data from './megabox-data.json' with {type:'json'};

const site='https://www.megabox.co.kr';
const {movies,more,movieNo,info,stills,trailers,icons,capturedAt}=data;
const collection=[...movies,...more];
type Film=typeof collection[number];
const addedDate=capturedAt.split(' ')[0];
const film=movies.find(m=>m.no===movieNo)!;
const art:Record<string,string>=data.art;
const detailUrl=(m:Film)=>`${site}/movie-detail?rpstMovieNo=${m.no}`;
const link=(href:string,text:string)=>html`<a href=${href} target="_blank" rel="noopener noreferrer">${text}</a>`;
const common=[unsafeCSS(styles),css`
  :host{display:block;min-width:0;container-type:inline-size;color-scheme:light;text-align:left}
  :host([hidden]){display:none}
  .ds-root{--ds-brand:#503396;--ds-ink:#222;--ds-canvas:white;--ds-button-radius:4px;font:15px/1.5 var(--ds-font);word-break:keep-all;overflow-wrap:anywhere}
  button,input{font:inherit;color:inherit}
  button{cursor:pointer;border:0;background:none;padding:0}
  button:hover{filter:brightness(.9)}
  a{color:inherit;text-decoration:none}
  a:hover{text-decoration:underline;text-underline-offset:4px}
  img{display:block;max-width:100%}
  .inner{max-width:1100px;margin:auto}
  .ds-dialog{zoom:calc(1 / var(--zoom,1));max-width:94vw;max-height:90dvh;overflow:auto;text-align:left}
  .ds-dialog a{color:#503396;text-decoration:underline}
  .ds-dialog img{margin:auto;max-height:50dvh}
  .nav{display:flex;flex-wrap:wrap;gap:8px 24px;margin:0 auto 22px;border-bottom:1px solid #dedbe7}
  .nav>*{display:grid;place-items:center;min-height:44px;color:#605d6c;text-align:center;border-bottom:3px solid transparent;font-size:16px}
  .nav [aria-current]{border-color:var(--ds-brand);color:var(--ds-brand);font-weight:750}
  @container(max-width:660px){.nav>*{font-size:13px}.nav{gap:4px 12px;margin-bottom:16px}}
`];
function popup(event:Event,title:string,body:TemplateResult){
  const content=document.createElement('div');render(body,content);
  const dialog=modal({id:'cinema-info',title,content});
  (event.currentTarget as HTMLElement).closest('.ds-root')!.append(dialog);
  dialog.onclose=()=>dialog.remove();dialog.showModal();
  return dialog;
}
class CinemaHeader extends LitElement{
  static styles=[common,css`
    header{border-bottom:1px solid #351f67}
    nav{display:grid;grid-template-columns:1fr auto 1fr;grid-template-areas:"left logo right" "start logo end";align-items:center;padding:5px 0 8px}
    nav div{display:flex;align-items:center}
    .utility{font-size:13px;color:#454052;gap:clamp(10px,2cqw,21px)}
    .utility>*{line-height:32px}
    .left{grid-area:left}.right{grid-area:right;justify-content:end}
    .logo{grid-area:logo;width:140px;margin-inline:clamp(12px,6cqw,84px)}
    .start,.end{gap:clamp(14px,4cqw,58px);font-weight:650;font-size:17px;white-space:nowrap}
    .start{grid-area:start}.end{grid-area:end}
    .start .icons{margin-right:auto}.end .icons{margin-left:auto}
    .icons>*{width:44px;height:44px;display:grid;place-items:center;border-radius:8px}
    .icons>*:hover{background:#f6f4fb}
    nav button:hover{color:#503396}
    .choices{display:flex;flex-wrap:wrap;gap:10px 18px;margin-top:15px}
    .choices a{padding:6px 0}
    .map{display:grid;grid-template-columns:repeat(2,1fr);gap:18px;margin-top:14px}
    .map section{display:grid;align-content:start;gap:6px}
    .lookup{width:100%;height:44px;border:1px solid #9389aa;border-radius:6px;padding:0 10px}
    .results a{display:block;padding:10px 0;border-bottom:1px solid #ece9f2}
    @container(max-width:960px){
      .logo{margin-inline:3cqw}
      .start,.end{gap:2.5cqw}
    }
    @container(max-width:750px){
      .logo{width:106px;margin-inline:10px}
      .start,.end{font-size:15px;gap:12px}
      .icons>*{width:36px}
      .utility{gap:10px;white-space:nowrap}
    }
    @container(max-width:570px){
      nav{grid-template-areas:"left left left" "right right right" "start logo end";grid-template-columns:1fr auto 1fr}
      .utility{justify-content:center;gap:18px}
      .start,.end{flex-wrap:wrap;justify-content:center;font-size:14px;gap:4px 10px}
      .icons{width:100%;justify-content:center;order:-1}
      .logo{width:clamp(68px,22cqw,102px);margin-inline:4px}
    }
  `];
  private search(event:Event){
    const results=document.createElement('div');
    const filter=(text:string)=>{
      const query=text.trim().toLowerCase();
      const matches=collection.filter(m=>m.title.toLowerCase().includes(query));
      render(html`<p role="status">${matches.length?`${matches.length}편`:'검색 결과가 없습니다.'}</p>
        ${matches.map(m=>link(detailUrl(m),m.title))}`,results);
    };
    filter('');
    const dialog=popup(event,'영화 검색',html`<p>미리보기 ${collection.length}편에서 검색합니다. 제목을 누르면 메가박스에서 열립니다.</p>
      <input class="lookup" type="search" placeholder="영화명 검색" aria-label="영화명 검색" @input=${(e:Event)=>filter((e.target as HTMLInputElement).value)}>
      <div class="results">${results}</div><p>${link(site+'/movie','메가박스 전체영화 ↗')}</p>`);
    dialog.querySelector('input')!.focus();
  }
  private sitemap(event:Event){
    const groups=[
      ['영화',link(site+'/movie','전체영화'),link(site+'/festival','영화제')],
      ['예매',link(site+'/booking','빠른예매'),link(site+'/booking/timetable','상영시간표'),link(site+'/booking/privatebooking','더 부티크 프라이빗 예매')],
      ['극장',link(site+'/theater/list','전체극장'),link(site+'/specialtheater/list','특별관')],
      ['이벤트',link(site+'/event','진행중 이벤트'),link(site+'/event/end','지난 이벤트'),link(site+'/event/winner/list','당첨자발표')],
      ['스토어',link(site+'/store','새로운 상품'),link(site+'/store/megaticket','메가티켓'),link(site+'/store/popcorn','팝콘/음료/굿즈'),link(site+'/store/pointmall','포인트몰')],
      ['혜택',link(site+'/benefit/membership','멤버십'),link(site+'/benefit/viplounge','VIP LOUNGE'),link(site+'/benefit/discount/guide','제휴/할인')],
      ['나의 메가박스',link(site+'/mypage','나의 메가박스 홈'),link(site+'/mypage/bookinglist','예매/구매내역')],
      ['고객센터',link(site+'/support','고객센터 홈'),link(site+'/support/faq','자주묻는질문'),link(site+'/support/inquiry','1:1문의')],
    ];
    popup(event,'사이트맵',html`<div class="map">${groups.map(([title,...links])=>html`<section><strong>${title}</strong>${links}</section>`)}</div>`);
  }
  private account(event:Event){
    popup(event,'나의 메가박스',html`<p>로그인 후 메가박스에서 내역을 확인할 수 있습니다.</p><div class="choices">
      ${link(site+'/mypage','나의 메가박스 홈')}${link(site+'/mypage/bookinglist','예매/구매내역')}${link(site+'/mypage/point-list','포인트')}
      ${link(site+'/mypage/discount-coupon','쿠폰')}${link(site+'/mypage/movie-coupon','관람권')}${link(site+'/join','회원가입')}</div>`);
  }
  render(){return html`<header class="ds-root"><nav class="inner" aria-label="메가박스">
    <div class="utility left">${link(site+'/benefit/viplounge','VIP LOUNGE')}${link(site+'/benefit/membership','멤버십')}${link(site+'/support','고객센터')}</div>
    <div class="utility right">
      <button @click=${(e:Event)=>popup(e,'로그인',html`<p>메가박스 홈페이지 오른쪽 위에서 ‘로그인’을 선택하세요. 이 미리보기에서는 로그인 정보를 입력받지 않습니다.</p>
        <div class="choices">${link(site,'메가박스 홈페이지 ↗')}${link(site+'/user-find','ID/PW 찾기')}${link(site+'/join','회원가입')}</div>`)}>로그인</button>
      ${link(site+'/join','회원가입')}${link(site+'/booking','빠른예매')}
    </div>
    <div class="start"><div class="icons">
      <button title="사이트맵" @click=${this.sitemap}><img src=${art[icons.menu]} alt="사이트맵"></button>
      <button title="검색" @click=${this.search}><img src=${art[icons.search]} alt="검색"></button>
    </div>${link(site+'/movie','영화')}${link(site+'/booking','예매')}${link(site+'/theater/list','극장')}</div>
    <a class="logo" href=${site} target="_blank" rel="noopener noreferrer"><img src=${art[data.logo]} alt="MEGABOX MEET PLAY SHARE"></a>
    <div class="end">${link(site+'/event','이벤트')}${link(site+'/store','스토어')}${link(site+'/benefit/membership','혜택')}
      <div class="icons">
        <a title="상영시간표" href=${site+'/booking/timetable'} target="_blank" rel="noopener noreferrer"><img src=${art[icons.schedule]} alt="상영시간표"></a>
        <button title="나의 메가박스" @click=${this.account}><img src=${art[icons.account]} alt="나의 메가박스"></button>
      </div>
    </div>
  </nav></header>`}
}
function booking(movie:Film,dolby=false){
  const show=(event:Event)=>popup(event,dolby?'Dolby Cinema 예매':'영화 예매',html`<strong>${movie.title}</strong><p>개봉일 ${movie.date}</p>
    <p>상영관과 예매 가능 시간은 메가박스에서 확인하세요. 이 화면에서는 좌석을 예약하지 않습니다.</p>${link(detailUrl(movie),'메가박스에서 영화 보기 ↗')}`);
  return html`<button class="book" @click=${show}>${dolby?html`<img src=${art[data.dolby]} alt="Dolby Cinema 예매">`:'예매'}</button>`;
}
class CinemaCard extends LitElement{
  static properties={movie:{attribute:false},liked:{state:true}};
  declare movie:Film;
  declare liked:boolean;
  constructor(){super();this.movie=film;this.liked=false}
  static styles=[common,css`
    :host{width:100%;max-width:580px}
    article{height:100%;display:grid;grid-template-columns:32% minmax(0,1fr);gap:clamp(12px,4cqw,22px);border:1px solid #dedbe7;border-radius:16px;padding:14px;background:white}
    .poster{position:relative;align-self:start;border-radius:9px;overflow:hidden;background:#201639;color:white}
    .poster>img:first-child{width:100%;aspect-ratio:230/331;object-fit:cover}
    .rank{position:absolute;top:0;left:0;min-width:36px;background:#351f67;border-radius:0 0 10px 0;padding:3px 10px;font:bold italic 24px/1.3 Georgia}
    .only{position:absolute;top:0;right:0;width:24%}
    .summary{position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,#0b061bf2);padding:30px 0 10px;font-size:13px}
    .poster:is(:hover,:focus-visible) .summary{background:#351f67;padding:10px 0}
    section{display:flex;flex-direction:column;align-items:start}
    .status{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:#503396}
    .status span{background:#f1edfd;border-radius:5px;padding:3px 8px}
    .status .open{background:#ddf7f3;color:#07635b}
    .status img{width:22px}
    h3{font-size:clamp(17px,4cqw,22px);line-height:1.32;letter-spacing:-.04em;margin:9px 0 14px}
    dl{display:grid;grid-template-columns:auto 1fr;align-items:baseline;gap:4px 14px;margin:auto 0 16px;font-size:15px;font-variant-numeric:tabular-nums}
    dt{color:#676373;font-size:14px}dd{margin:0;font-weight:650}dd:first-of-type{font-size:21px;color:#503396}
    .actions{width:100%;display:flex;gap:4px;font-size:14px}
    .actions button{flex:1;display:flex;justify-content:center;align-items:center;min-height:44px;border-radius:6px;color:white;background:var(--ds-brand)}
    .actions .like{flex:0 0 31%;color:#503396;border:1px solid #ccc;background:white;gap:4px;min-width:64px}
    .like span{font-size:20px}.actions .like[aria-pressed=true]{color:#c51256;border-color:currentColor}
    .book img{max-width:80%;max-height:25px}
    @container(max-width:430px){article{padding:10px}dl{gap:2px 8px;font-size:14px}.status{gap:4px}.status span{padding:2px 4px}h3{margin:6px 0 8px}}
    @container(max-width:340px){article{display:flex;flex-direction:column}.poster{width:100%}.poster>img:first-child{aspect-ratio:1;object-fit:contain}}
  `];
  render(){
    const m=this.movie;
    return html`<article class="ds-root"><button class="poster" aria-label="${m.title} 줄거리 보기" @click=${(e:Event)=>popup(e,m.title,html`<p style="white-space:pre-line">${m.summary}</p>${link(detailUrl(m),'메가박스 상세정보 ↗')}`)}>
      <img src=${art[m.poster]} alt="">${'rank' in m?html`<span class="rank">${m.rank}</span>`:nothing}${m.only?html`<img class="only" src=${art[data.only]} alt="MEGA ONLY">`:nothing}
      <span class="summary">줄거리 보기 ＋</span>
    </button><section>
      <div class="status"><img src=${art[m.badge]} alt=${m.age==='ALL'?'전체 관람가':m.age+'세 이상 관람가'}>
        ${m.date<=('rank' in m?data.date:addedDate)?html`<span class="open">개봉작</span>`:html`<span>개봉 예정</span>`}
        ${m.score?`관람평 ${m.score}점`:nothing}</div>
      <h3>${link(detailUrl(m),m.title)}</h3>
      <dl><dt>예매율</dt><dd>${m.rate.replace('예매율 ','')}</dd><dt>개봉일</dt><dd>${m.date}</dd></dl>
      <div class="actions">
        <button class="like" aria-pressed=${this.liked} aria-label="${m.title} 보고싶어 ${m.likes}" @click=${()=>this.liked=!this.liked}><span>${this.liked?'♥':'♡'}</span>${m.likes}</button>
        ${booking(m)}${m.dolby?booking(m,true):nothing}
      </div></section></article>`;
  }
}
class Movies extends LitElement{
  static properties={released:{state:true},query:{state:true}};
  declare released:boolean;declare query:string;
  private filter=toggleSwitch('개봉작만',false,checked=>this.released=checked);
  constructor(){super();this.released=false;this.query=''}
  static styles=[common,css`
    h2{font-size:32px;letter-spacing:-.05em;margin:24px 0 8px}
    .tools{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:0 0 20px;background:#f6f4fb;padding:14px 18px;border-radius:12px}
    .tools span{font-weight:700;color:#503396}
    input{border:1px solid #bbb5cb;border-radius:8px;height:40px;width:min(260px,100%);margin-left:auto;padding:0 12px;background:white}
    .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
    .extra{font-size:24px;margin-top:36px}.note{margin:0 0 18px;color:#605d6c}
    footer{margin:24px 0;font-size:13px;color:#666}
    @container(max-width:760px){.grid{grid-template-columns:1fr;justify-items:center}}
    @container(max-width:560px){.tools{gap:8px;font-size:14px}input{width:100%}h2{font-size:24px}}
  `];
  render(){
    const query=this.query.trim().toLowerCase();
    const matches=(m:Film)=>(!this.released||m.date<=('rank' in m?data.date:addedDate))&&m.title.toLowerCase().includes(query);
    const ranked=movies.filter(matches),extra=more.filter(matches);
    const cards=(items:Film[])=>html`<div class="grid">${repeat(items,m=>m.no,m=>html`<gyol-cinema-card .movie=${m}></gyol-cinema-card>`)}</div>`;
    return html`<gyol-cinema-header></gyol-cinema-header><section class="ds-root inner"><h2>박스오피스</h2>
      <nav class="nav" aria-label="영화 분류">${data.tabs.map((tab,i)=>i?link(tab.url,tab.text):html`<span aria-current="page">${tab.text}</span>`)}</nav>
      <div class="tools">${this.filter}<span role="status">${ranked.length+extra.length}편</span><small>${data.date} 기준</small>
      <input type="search" placeholder="영화명 검색" aria-label="영화명 검색" @input=${(e:Event)=>this.query=(e.target as HTMLInputElement).value}></div>
      ${ranked.length?cards(ranked):nothing}
      ${extra.length?html`<h2 class="extra">더 살펴볼 영화</h2><p class="note">${capturedAt}에 추가로 확인한 영화입니다. 처음 촬영한 상위 ${movies.length}편과 구분해 순위 없이 표시합니다.</p>${cards(extra)}`:nothing}
      ${ranked.length+extra.length?nothing:html`<p>검색 결과가 없습니다. 영화명이나 개봉 조건을 바꿔 보세요.</p>`}
      <footer>보고싶어는 미리보기에만 표시됩니다. ${link(site+'/movie','메가박스 전체 목록 ↗')}</footer>
    </section>`;
  }
}
class CinemaSlide extends LitElement{
  static properties={index:{type:Number}};
  declare index:number;
  static styles=css`:host,img{display:block;width:100%}img{border-radius:8px}`;
  render(){
    const movie=movies[this.index];
    return html`<img src=${art[movie.poster]} alt=${movie.title}>`;
  }
}
class CinemaStills extends LitElement{
  static properties={index:{state:true}};
  declare index:number;
  constructor(){super();this.index=0}
  static styles=[common,css`
    figure{margin:0;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;background:#14131a;color:white;padding:8px;border-radius:8px}
    button{min-height:44px;min-width:44px;font-size:28px}
    img{width:100%;height:clamp(150px,39cqw,340px);object-fit:contain}
    figcaption{grid-column:1/-1;text-align:center}
    .thumbnails{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin-top:8px}
    @container(max-width:420px){.thumbnails{grid-template-columns:repeat(4,1fr)}}
    .thumbnails button{min-width:0;border:3px solid transparent}.thumbnails [aria-current]{border-color:#00869b}
    .thumbnails img{height:clamp(44px,7cqw,76px);object-fit:cover}
  `];
  render(){return html`<section class="ds-root" aria-label="${film.title} 스틸컷"><figure>
    <button aria-label="이전 스틸컷" @click=${()=>this.index=(this.index+stills.length-1)%stills.length}>‹</button>
    <img src=${art[stills[this.index]]} alt="${film.title} 스틸컷 ${this.index+1}">
    <button aria-label="다음 스틸컷" @click=${()=>this.index=(this.index+1)%stills.length}>›</button>
    <figcaption aria-live="polite">${this.index+1} / ${stills.length}</figcaption></figure>
    <div class="thumbnails">${stills.map((src,i)=>html`<button aria-current=${this.index===i?'true':nothing} @click=${()=>this.index=i}><img src=${art[src]} alt="스틸컷 ${i+1} 보기"></button>`)}</div></section>`}
}
const [genre,duration]=info.credits[2].split(':')[1].trim().split(' / ');
class CinemaFacts extends LitElement{
  static styles=[common,css`
    dl{display:flex;flex-wrap:wrap;gap:12px 28px;margin:0;background:#f4f1ff;padding:16px 22px;border-radius:12px}
    dl div{flex:auto}dt{color:#635c76;font-size:13px}dd{margin:3px 0 0;font-size:clamp(16px,3.4cqw,21px);font-weight:750;color:#2f214f}
  `];
  render(){return html`<dl class="ds-root">
    <div><dt>상영 시간</dt><dd>${duration.replace(' ','')}</dd></div>
    <div><dt>관람 등급</dt><dd>${film.age}세 이상</dd></div>
    <div><dt>개봉일</dt><dd>${film.date}</dd></div>
  </dl>`}
}
class Movie extends LitElement{
  static properties={tab:{state:true},expanded:{state:true},liked:{state:true}};
  declare tab:number;declare expanded:boolean;declare liked:boolean;
  constructor(){super();this.tab=0;this.expanded=false;this.liked=false}
  static styles=[common,css`
    .hero{background:#160f26 center/cover no-repeat;color:white;margin-bottom:22px}
    .hero .inner{display:grid;grid-template-columns:30% minmax(0,1fr);gap:5%;align-items:center;padding:40px 0}
    .cover{width:100%;border-radius:14px;box-shadow:0 12px 30px #08031488}
    .day{display:inline-block;font-size:14px;line-height:28px;font-weight:750;border-radius:6px;padding:0 10px;background:#8cf0e4;color:#132f39;margin-right:12px}
    h2{font-size:clamp(26px,4cqw,46px);font-weight:750;letter-spacing:-.055em;margin:12px 0 0;line-height:1.2}
    .english{font-size:17px;color:#d4cce1}
    .buttons,.formats,.stats{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:16px}
    .buttons button{height:50px;border:1px solid #a9a1bd;border-radius:8px;min-width:82px;background:#150c2980}
    .buttons .book{flex:1;border:0;background:#8cf0e4;color:#132f39;font-weight:750;font-size:18px}
    .buttons .book+.book{background:#046477}.book img{max-width:80%;max-height:25px;margin:auto}
    .buttons [aria-pressed=true]{background:#7e2749}
    .formats img{height:24px}
    .stats{gap:12px 26px;margin-bottom:18px;color:#ddd6ef}.stats b{margin-left:8px;font-size:18px;color:white}
    h3{font-size:clamp(20px,2.5cqw,28px);font-weight:500;margin:0 0 14px}
    .story{white-space:pre-line}.short{max-height:90px;overflow:hidden}
    .more{width:100%;height:44px;background:#f5f3fa;color:#503396;font-weight:600;margin:24px 0 18px}
    .credits{font-size:16px;line-height:1.7}.credits p{margin:8px 0}.credits summary{cursor:pointer;font-weight:700;color:#503396;padding:12px 0}
    .audience{display:grid;grid-template-columns:repeat(3,1fr);padding:20px 0;border-radius:12px;background:#f6f4fb;margin:18px 0 28px;text-align:center}
    .audience div+div{border-left:1px solid #ded7ed}
    .audience dt{font-size:14px;color:#605d6c}.audience dd{margin:5px 0 0;font-size:18px;font-weight:700;color:#351f67}
    .media{display:grid;grid-template-columns:4fr 5fr;gap:40px}
    .media h3{display:flex;align-items:center;justify-content:space-between;font-size:23px;font-weight:700}
    .media h3 button{font-size:15px;font-weight:600;color:#503396}
    .trailer{display:flex;align-items:center;gap:16px;margin-bottom:14px;font-size:17px;font-weight:650}
    .trailer img{width:44%;max-width:210px;aspect-ratio:16/9;object-fit:cover;border-radius:8px}
    .trailer small{display:block;font-size:14px;font-weight:500;color:#503396;margin-top:6px}
    .media.full{display:flex;flex-direction:column-reverse}
    .full .videos{display:grid;grid-template-columns:1fr 1fr;gap:0 20px}
    @container(max-width:850px){.media{gap:20px}.trailer{font-size:15px;gap:12px}.media h3{font-size:20px}}
    @container(max-width:720px){.media,.full .videos{grid-template-columns:1fr}.audience dd{font-size:15px}}
    footer{font-size:13px;color:#666;margin:24px 0}
    @container(max-width:1140px){.hero .inner{padding:32px 4%}}
    @container(max-width:740px){.hero .inner{grid-template-columns:1fr;gap:20px}.cover{width:170px;margin:auto}.formats{gap:4px}.formats img{height:18px}.buttons button{min-width:70px}.buttons .book{flex-basis:42%}}
  `];
  private media(){
    const full=this.tab===2;
    return html`<div class="media ${full?'full':''}">
      <section><h3>예고편 ${trailers.length}편${full?nothing:html`<button @click=${async()=>{
        this.tab=2;await this.updateComplete;
        this.renderRoot.querySelector('.videos')!.scrollIntoView({block:'center'});
      }}>전체 보기 ›</button>`}</h3>
      <div class="videos">${(full?trailers:trailers.slice(0,3)).map(t=>html`<a class="trailer" href=${t.url} target="_blank" rel="noopener noreferrer">
        <img src=${art[t.poster]} alt=""><span>${t.title}<small>▶ 원본 영상 보기 ↗</small></span></a>`)}</div></section>
      <section><h3>스틸컷 ${stills.length}장</h3><gyol-cinema-stills></gyol-cinema-stills></section>
    </div>`;
  }
  private panel(){
    if(this.tab===1)return html`<h3>아직 남겨진 관람평이 없어요.</h3><p>${capturedAt} 기준 전체 0건 · ${link(detailUrl(film),'메가박스에서 최신 관람평 확인 ↗')}</p>`;
    if(this.tab===2)return this.media();
    const [headline,...story]=info.summary.split('\n');
    return html`<h3>${headline}</h3><div class="story ${this.expanded?'':'short'}">${story.join('\n')}</div>
      <button class="more" aria-expanded=${this.expanded} @click=${()=>this.expanded=!this.expanded}>${this.expanded?'접기 ∧':'더보기 ∨'}</button>
      <section class="credits"><p>${info.credits[1]}</p><p>${info.credits.at(-1)}</p>
        <details><summary>상영 방식 전체 보기</summary>${info.credits[0]}</details></section>
      <dl class="audience">
        <div><dt>누적관객수</dt><dd>${info.audience}</dd></div>
        <div><dt>실관람평</dt><dd><button aria-label="실관람평 0건 보기" @click=${async()=>{
          this.tab=1;await this.updateComplete;
          this.renderRoot.querySelector('.nav')!.scrollIntoView({block:'start'});
        }}>0건 ›</button></dd></div>
        <div><dt>실관람 평점</dt><dd>집계 전</dd></div>
      </dl>${this.media()}`;
  }
  render(){return html`<gyol-cinema-header></gyol-cinema-header><article class="ds-root">
    <div class="hero" style="background-image:linear-gradient(105deg,#130d29a8,#1a1232ea 47%,#140c26),url(${art[info.background]})">
      <div class="inner"><img class="cover" src=${art[film.poster]} alt="${film.title} 포스터">
      <main><span class="day">${info.dday}</span>${genre}<h2>${film.title}</h2><span class="english">${info.english}</span>
        <div class="stats"><div>예매율<b>${info.rate}</b></div><div>누적관객수<b>${info.audience}</b></div></div>
        <gyol-cinema-facts></gyol-cinema-facts>
        <div class="buttons">${booking(film)}${film.dolby?booking(film,true):nothing}<button aria-label="보고싶어 ${info.likes}" aria-pressed=${this.liked} @click=${()=>this.liked=!this.liked}>${this.liked?'♥':'♡'} ${info.likes}</button>
        <button @click=${(e:Event)=>popup(e,'영화 공유하기',html`<p>${film.title}</p><label>영화 주소 <input readonly style="width:100%" .value=${detailUrl(film)} @focus=${(ev:Event)=>(ev.target as HTMLInputElement).select()}></label><p>주소를 복사해 공유하세요.</p>`)}>공유하기</button></div>
        <div class="formats">${info.formats.map(f=>html`<img src=${art[f.src]} alt=${f.name}>`)}</div>
      </main></div>
    </div><div class="inner"><nav class="nav" aria-label="영화 상세">${['주요정보','실관람평','예고편/스틸컷'].map((name,i)=>html`<button aria-current=${this.tab===i?'page':nothing} @click=${()=>this.tab=i}>${name}</button>`)}</nav>
    ${this.panel()}<footer>${capturedAt} 기준 · 보고싶어는 미리보기에만 표시됩니다. ${link(detailUrl(film),'메가박스에서 보기 ↗')}</footer></div>
  </article>`}
}
customElements.define('gyol-cinema-header',CinemaHeader);
customElements.define('gyol-cinema-card',CinemaCard);
customElements.define('gyol-cinema-slide',CinemaSlide);
customElements.define('gyol-cinema-stills',CinemaStills);
customElements.define('gyol-cinema-facts',CinemaFacts);
customElements.define('gyol-movies',Movies);
customElements.define('gyol-movie',Movie);
