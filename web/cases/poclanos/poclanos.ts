import {LitElement,css,html,nothing} from 'lit';
import {repeat} from 'lit/directives/repeat.js';
import data from './poclanos-data.json' with {type:'json'};

const {site,albums,covers,info,art,icons}=data;
const directory=site.right.find(a=>a.name==='ALBUM')!.url;
const genres=new Map([...site.genres,...site.styles].map(g=>[g.key,g.name]));
const font=new FontFace('Poclanos Quicksand',`url(${data.quicksand})`,{weight:'500'});
document.fonts.add(font);
const common=css`
  :host{display:block;min-width:0;container-type:inline-size;color:#101010;background:white;font:500 17px/1.45 'Poclanos Quicksand','Noto Sans KR','Malgun Gothic',sans-serif;word-break:keep-all;overflow-wrap:anywhere;--lime:#aeeb8b;--blue:#243dcd}
  *{box-sizing:border-box}img{display:block;max-width:100%}a,button,input{color:inherit;font:inherit;letter-spacing:inherit}a{text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}
  button,input{padding:0;background:none;border:none}button,summary{cursor:pointer}h1,h2,p,dl,dd,ul,ol{margin:0}h1,h2{font-weight:500;line-height:1.25}ol,ul{list-style:none;padding:0}
  :focus-visible{outline:3px solid var(--blue);outline-offset:3px}
  dialog{background:white;border:none;color:inherit;max-height:calc(var(--frame-height,100vh) - 32px);inset:var(--frame-top,0) 0 var(--frame-bottom,0);margin:auto;padding:28px;width:min(580px,94vw);box-shadow:0 8px 20px #0002}
  dialog::backdrop{background:#0009;backdrop-filter:blur(2px)}.close{display:grid;place-items:center;width:40px;height:40px;font-size:32px;line-height:1}
`;
class SearchField extends LitElement{
  static styles=[common,css`
    form{display:flex;align-items:center;gap:12px;border-bottom:2px solid;padding:6px 0}input{flex:1;min-width:0;font-size:clamp(17px,5cqw,25px);padding:6px 0}button{display:grid;place-items:center;width:44px;height:44px}button img{width:27px}
  `];
  render(){return html`<form action="https://poclanos.com/poclanos-search-results/" role="search" target="_blank" rel="noopener noreferrer" @submit=${(e:SubmitEvent)=>{
    const input=this.renderRoot.querySelector('input')!;
    input.value=input.value.trim();
    if(input.value.length<2){e.preventDefault();input.setCustomValidity('2글자 이상 입력하세요');input.reportValidity()}
  }}><input name="search_term" type="search" aria-label="포크라노스 통합 검색" placeholder="2글자 이상 입력하세요" required minlength="2" @input=${(e:Event)=>(e.target as HTMLInputElement).setCustomValidity('')}><button aria-label="검색 결과 열기"><img src=${site.lens} alt=""></button></form>`}
}
class SearchButton extends LitElement{
  static styles=[common,css`
    :host{background:transparent}.open{height:100%;min-height:44px;width:100%;display:grid;place-items:center}.open:hover{background:var(--lime)}.open img{width:clamp(22px,44cqw,34px)}header{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}
  `];
  render(){return html`<button class="open" aria-label="통합 검색 열기" aria-haspopup="dialog" @click=${()=>{
    this.renderRoot.querySelector('dialog')!.showModal();
    this.renderRoot.querySelector('gyol-poclanos-field')!.shadowRoot!.querySelector('input')!.focus();
  }}><img src=${site.lens} alt=""></button>
  <dialog aria-label="포크라노스 통합 검색"><header>포크라노스 검색<button aria-label="닫기" class="close" @click=${()=>this.renderRoot.querySelector('dialog')!.close()}>×</button></header><gyol-poclanos-field></gyol-poclanos-field></dialog>`}
}
class SiteNav extends LitElement{
  static styles=[common,css`
    nav{display:grid;grid-template-columns:repeat(4,1fr);background:#eee}a{display:grid;place-items:center;padding:12px 4px;font-size:clamp(14px,3.8cqw,21px);line-height:1}a:hover,a[aria-current]{text-decoration:none;background:var(--lime)}
    :host([side]){background:#eee;container-type:normal} :host([side]) nav{height:100%;grid-template-columns:1fr;grid-template-rows:repeat(4,1fr)}:host([side]) a{writing-mode:vertical-rl;width:100%;padding:8px 0;font-size:clamp(19px,2.18cqw,32px)}:host([side=left]) a{transform:rotate(180deg)}
    @media(max-height:650px){:host([side]) a{font-size:19px}}
  `];
  render(){const side=this.getAttribute('side');return html`<nav aria-label=${side==='left'?'포크라노스 안내':'포크라노스 메뉴'}>${(side?side==='left'?site.left:site.right:[...site.left,...site.right]).map(a=>html`<a href=${a.url} target="_blank" rel="noopener noreferrer" aria-current=${a.url===directory?'true':nothing}>${a.name}</a>`)}</nav>`}
}
const channels=['YouTube','TikTok','Instagram','네이버 포스트'];
class FooterPanel extends LitElement{
  static styles=[common,css`
    :host{background:transparent;container-type:normal}.open{display:grid;place-items:center;width:min(96px,100%);height:50px;margin:auto;border-radius:80px 80px 0 0;background:white;box-shadow:0 -2px 7px #0002}.open:hover{background:var(--lime)}.open img,.close img{height:29px}.close img{transform:rotate(180deg)}
    dialog{width:min(94vw,1200px);margin:auto auto 0;max-width:100%}.info,nav{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.info{justify-content:space-between;gap:24px}.home img{width:min(260px,70vw)}nav{margin-bottom:12px}nav img{width:40px;height:40px}nav a:hover{background:var(--lime);border-radius:50%}.close{margin:0 auto 12px}
  `];
  render(){return html`<button class="open" aria-haspopup="dialog" aria-label="포크라노스 주소와 공식 채널" @click=${()=>this.renderRoot.querySelector('dialog')!.showModal()}><img src=${site.arrow} alt=""></button>
    <dialog aria-label="포크라노스 안내"><button class="close" aria-label="닫기" @click=${()=>this.renderRoot.querySelector('dialog')!.close()}><img src=${site.arrow} alt=""></button>
    <div class="info"><div><nav aria-label="공식 채널">${site.socials.map((a,i)=>html`<a target="_blank" rel="noopener noreferrer" href=${a.url}><img src=${a.icon} alt=${channels[i]}></a>`)}</nav>
      ${site.address.map(text=>html`<p>${text}</p>`)}</div><a class="home" target="_blank" rel="noopener noreferrer" href=${site.left[0].url}><img src=${site.logo} alt="포크라노스 홈"></a></div></dialog>`}
}
class Stage extends LitElement{
  static styles=[common,css`
    .stage{display:grid;grid-template-columns:clamp(50px,5.7cqw,85px) minmax(0,1fr) clamp(50px,5.7cqw,85px);column-gap:clamp(23px,3.1cqw,50px)}
    .rail{align-self:start;position:sticky;top:var(--frame-top,0px);display:grid;grid-template-rows:1fr;height:clamp(530px,calc(var(--frame-height,100vh) - 32px),1320px);background:#eee}
    .rail.right{grid-template-rows:10% 1fr}.middle{padding:2.5cqw 0 64px;min-width:0}.mobile{display:none}
    gyol-poclanos-footer{position:fixed;z-index:1;bottom:var(--frame-bottom,0px);left:16px;width:clamp(54px,5.7cqw,85px)}
    @container(max-width:710px){.stage{display:block}.rail{display:none}.mobile{display:grid;grid-template-columns:1fr 44px;background:#eee}.middle{padding-top:20px}gyol-poclanos-footer{position:static;width:100%}}
  `];
  render(){return html`<div class="stage"><div class="mobile"><gyol-poclanos-nav></gyol-poclanos-nav><gyol-poclanos-search></gyol-poclanos-search></div>
    <div class="rail"><gyol-poclanos-nav side="left"></gyol-poclanos-nav></div><div class="middle"><slot></slot></div>
    <div class="rail right"><gyol-poclanos-search></gyol-poclanos-search><gyol-poclanos-nav side="right"></gyol-poclanos-nav></div></div><gyol-poclanos-footer></gyol-poclanos-footer>`}
}
class Artist extends LitElement{
  static properties={artist:{attribute:false}};
  declare artist:typeof info.artist;
  constructor(){super();this.artist=info.artist}
  static styles=[common,css`:host{display:inline;container-type:normal;font:inherit}a:hover{color:var(--blue)}`];
  render(){return html`<a href=${this.artist.url} target="_blank" rel="noopener noreferrer">${this.artist.name}</a>`}
}
class Cover extends LitElement{
  static properties={record:{attribute:false}};
  declare record:{title:string;url:string;cover:number};
  constructor(){super();this.record=albums[1]}
  static styles=[common,css`
    a{display:block;max-width:320px}img{width:100%;aspect-ratio:1;object-fit:cover;box-shadow:2px 3px 6px #0003}.title{display:block;margin-top:11px;line-height:1.35;font-size:clamp(16px,9cqw,20px);letter-spacing:-.02em}
    a:hover .title{color:var(--blue)}@media(prefers-reduced-motion:no-preference){img{transition:transform .2s ease}a:is(:hover,:focus-visible) img{transform:translateY(-5px)}}
  `];
  render(){return html`<a href=${this.record.url} target="_blank" rel="noopener noreferrer"><img src=${covers[this.record.cover]} alt=""><span class="title">${this.record.title}</span></a>`}
}
const filterStyles=css`
  .line{display:grid;grid-template-columns:83px 1fr;align-items:baseline;gap:14px}.line+.line{margin-top:14px}h2{font-size:18px}.choices{display:flex;flex-wrap:wrap;gap:7px}
  button{display:grid;place-items:center;font-size:16px;min-height:34px;line-height:1.2;border:1px solid #aaa;padding:5px 12px;border-radius:24px;color:#434343}button:hover{border-color:#111;color:black}button[aria-pressed=true]{background:var(--lime);border-color:#222;color:black}
  @container(max-width:820px){.line{grid-template-columns:70px 1fr;gap:8px}button{font-size:15px;padding-inline:9px}h2{font-size:16px}.choices{gap:6px}}
  @container(max-width:480px){.line{display:block}h2{margin-bottom:9px}}
`;
class Genre extends LitElement{
  static properties={value:{state:true}};declare value:string;
  constructor(){super();this.value=''}
  static styles=[common,filterStyles];
  render(){return html`<div role="group" aria-label="장르 또는 스타일 한 가지">${[site.genres,site.styles].map((options,i)=>html`<section class="line"><h2>${i?'STYLE':'GENRE'}</h2><div class="choices">${options.map(item=>html`<button aria-pressed=${item.key===this.value} @click=${()=>{
    this.value=this.value===item.key?'':item.key;this.dispatchEvent(new CustomEvent('genre',{detail:this.value}));
  }}>${item.name}</button>`)}</div></section>`)}</div>`}
}
class Colors extends LitElement{
  static properties={value:{state:true}};declare value:string;
  constructor(){super();this.value=''}
  static styles=[common,filterStyles,css`
    .line{align-items:center}.choices{align-items:center;gap:6px}.swatch{background:none;width:34px;height:34px;padding:3px;border:2px solid transparent}.swatch span{width:24px;height:24px;border-radius:50%;box-shadow:inset 0 0 0 1px #0001}.swatch:hover{border-color:#999}.swatch[aria-pressed=true]{background:none;border-color:black}.word{font-size:14px}
  `];
  render(){return html`<section class="line"><h2>Color</h2><div class="choices" role="group" aria-label="표지 색">${site.colors.map(c=>html`<button class=${c.fill?'swatch':'word'} title=${c.name} aria-label=${c.name} aria-pressed=${c.key===this.value} @click=${()=>{
    this.value=this.value===c.key?'':c.key;this.dispatchEvent(new CustomEvent('color',{detail:this.value}));
  }}>${c.fill?html`<span style=${`background:${c.fill}`}></span>`:c.name}</button>`)}</div></section>`}
}
const grid=css`
  main{container-type:inline-size}.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:32px 2.45cqw}.by{margin-top:3px;font-size:clamp(15px,1.42cqw,18px)}
  @container(max-width:930px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
  @container(max-width:710px){.grid{grid-template-columns:repeat(3,minmax(0,1fr));column-gap:3cqw}}
  @container(max-width:490px){.grid{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:4cqw}}
`;
class Albums extends LitElement{
  static properties={genre:{state:true},color:{state:true}};
  declare genre:string;declare color:string;
  constructor(){super();this.genre='';this.color=''}
  static styles=[common,grid,css`
    gyol-poclanos-colors{margin-top:14px}header{display:flex;align-items:center;flex-wrap:wrap;gap:10px 20px;margin:27px 0 20px;padding-top:17px;border-top:1px solid #222}
    h1{font-size:clamp(22px,2.3cqw,30px)}header a{margin-left:auto}header a,.next{color:var(--blue);text-decoration:underline;text-underline-offset:4px}header p{font-size:16px}
    .category{font-size:14px;color:#606060;margin-top:6px}.empty{padding:32px 0}.next{display:block;width:fit-content;margin:40px auto;padding:8px 15px}
  `];
  render(){
    const url=new URL(directory);
    if(this.genre)url.searchParams.set('genre',this.genre);
    if(this.color)url.searchParams.set('color',this.color);
    const names=[genres.get(this.genre),site.colors.find(c=>c.key===this.color)?.name].filter(Boolean);
    const results=names.length?albums.filter(a=>(!this.genre||a.genres.includes(this.genre))&&(!this.color||a.colors.includes(this.color))):albums;
    return html`<gyol-poclanos-stage><main>
      <gyol-poclanos-genre @genre=${(e:CustomEvent<string>)=>this.genre=e.detail}></gyol-poclanos-genre>
      <gyol-poclanos-colors @color=${(e:CustomEvent<string>)=>this.color=e.detail}></gyol-poclanos-colors>
      <header><h1>Album</h1><p role="status">첫 ${albums.length}장${names.length?` 중 ${names.join(' · ')} ${results.length}장`:''}</p>
        <a href=${url.href} target="_blank" rel="noopener noreferrer">${names.length?'이 조건으로 전체 찾기':'전체 앨범 보기'} ↗</a></header>
      ${results.length?html`<div class="grid">${repeat(results,a=>a.url,a=>html`<article>
        <gyol-poclanos-cover .record=${a}></gyol-poclanos-cover>
        <p class="by">${a.artists.map((artist,i)=>html`${i?', ':nothing}<gyol-poclanos-artist .artist=${artist}></gyol-poclanos-artist>`)}</p>
        <p class="category">${a.genres.map(key=>genres.get(key)??key).join(' · ')}</p>
      </article>`)}</div>`:html`<p class="empty">첫 ${albums.length}장에 맞는 앨범이 없습니다. 다른 분류를 선택하거나 같은 조건으로 전체 앨범을 찾아보세요.</p>`}
      ${names.length?nothing:html`<a class="next" href=${site.next} target="_blank" rel="noopener noreferrer">다음 앨범 이어 보기 ↗</a>`}
    </main></gyol-poclanos-stage>`;
  }
}
const services:Record<string,string>={melon:'멜론',genie:'지니',bugs:'벅스',flo:'FLO',vibe:'VIBE',apple:'Apple Music',spotify:'Spotify',youtube:'YouTube'};
class Stream extends LitElement{
  static properties={index:{type:Number}};declare index:number;
  constructor(){super();this.index=0}
  static styles=[common,css`
    a{display:flex;align-items:center;gap:8px;font-size:clamp(14px,12cqw,17px);width:fit-content;min-height:42px;line-height:1.2}img{width:clamp(28px,27cqw,40px);height:auto;flex:none}a:hover img{background:var(--lime);border-radius:50%}
  `];
  render(){const entry=info.streams[this.index];return html`<a href=${entry.url} target="_blank" rel="noopener noreferrer"><img src=${icons[this.index]} alt="">${services[entry.service]}</a>`}
}
class Facts extends LitElement{
  static styles=[common,css`
    dl{display:grid;grid-template-columns:auto 1fr;gap:6px 22px;align-items:baseline;font-size:clamp(16px,3.6cqw,19px)}dt{color:#555}dd{min-width:0}
  `];
  render(){return html`<dl>${info.facts.map(f=>html`<dt>${f.key}</dt><dd>${f.key==='Artist'?html`<gyol-poclanos-artist></gyol-poclanos-artist>`:f.value}</dd>`)}</dl>`}
}
class TitleMark extends LitElement{
  static styles=[common,css`
    :host{display:inline-block;container-type:normal}span{display:flex;gap:6px;align-items:center;font-size:13px;line-height:1.4}span::before{content:'';width:14px;height:14px;border-radius:50%;background:#bbed90}
  `];
  render(){return html`<span>TITLE</span>`}
}
class Tracks extends LitElement{
  static styles=[common,css`
    li{display:flex;gap:15px;align-items:center;padding:11px 0;border-bottom:1px solid #ddd;font-size:clamp(17px,3.55cqw,22px);letter-spacing:-.025em}li:first-child{border-top:1px solid}li>span{width:26px;flex:none;color:#555;font-size:16px}gyol-poclanos-title{margin-left:auto}
  `];
  render(){return html`<ol>${info.tracks.map((t,i)=>html`<li><span>${String(i+1).padStart(2,'0')}</span>${t.title?html`<strong>${t.name}</strong><gyol-poclanos-title></gyol-poclanos-title>`:t.name}</li>`)}</ol>`}
}
class Story extends LitElement{
  static styles=[common,css`
    summary{display:flex;align-items:center;justify-content:space-between;font-size:20px;list-style:none;border-top:1px solid;padding-top:12px}summary::after{content:'+ more';font-size:17px}details[open] summary::after{content:'− 접기';font-size:15px}p{margin-top:10px;font-size:clamp(16px,3cqw,18px);line-height:1.75}
  `];
  render(){return html`<details open><summary>앨범 소개</summary><p>${info.story}</p></details>`}
}
class Detail extends LitElement{
  static styles=[common,grid,css`
    article{display:grid;grid-template-columns:44% 1fr;gap:5cqw}article>div{min-width:0}.art{width:100%;aspect-ratio:1;object-fit:cover;box-shadow:2px 3px 7px #0003}
    gyol-poclanos-facts{margin-top:25px}h1{font-size:clamp(48px,6.4cqw,76px);letter-spacing:-.06em;line-height:1.05}header{display:flex;align-items:baseline;gap:18px;font-size:clamp(19px,2cqw,25px);margin-bottom:28px}
    h2{font-size:clamp(22px,2.2cqw,29px);letter-spacing:-.035em;margin-bottom:14px}.listen{display:grid;grid-template-columns:1fr 1.3fr 1fr 1fr;gap:12px 8px;margin-bottom:32px}
    gyol-poclanos-story{margin-top:26px}.related{margin-top:48px}.related .grid{grid-template-columns:repeat(5,minmax(0,1fr));gap:18px 1.5cqw}
    @container(max-width:975px){article{grid-template-columns:42% 1fr;gap:4cqw}.listen{grid-template-columns:repeat(3,1fr);gap:9px}header{margin-bottom:20px}}
    @container(max-width:790px){.listen{grid-template-columns:repeat(2,1fr)}.related .grid{grid-template-columns:repeat(3,1fr);column-gap:3cqw}}
    @container(max-width:615px){article{grid-template-columns:1fr;gap:28px}.art{max-width:440px;margin:auto}.related .grid{grid-template-columns:repeat(2,1fr);column-gap:4cqw}}
  `];
  render(){return html`<gyol-poclanos-stage><main><article>
    <div><img class="art" src=${art} alt=${`${info.title} 앨범 표지`}><gyol-poclanos-facts></gyol-poclanos-facts></div>
    <div><header><h1>${info.title}</h1><gyol-poclanos-artist></gyol-poclanos-artist></header>
      <section><h2>Listen on</h2><div class="listen">${info.streams.map((_,i)=>html`<gyol-poclanos-stream .index=${i}></gyol-poclanos-stream>`)}</div></section>
      <section><h2>Tracklist</h2><gyol-poclanos-tracks></gyol-poclanos-tracks></section><gyol-poclanos-story></gyol-poclanos-story></div>
    </article><section class="related"><h2>Related albums</h2><div class="grid">${info.related.map(record=>html`<div><gyol-poclanos-cover .record=${record}></gyol-poclanos-cover><p class="by">${record.artist}</p></div>`)}</div></section></main></gyol-poclanos-stage>`}
}
customElements.define('gyol-poclanos-field',SearchField);
customElements.define('gyol-poclanos-search',SearchButton);
customElements.define('gyol-poclanos-nav',SiteNav);
customElements.define('gyol-poclanos-footer',FooterPanel);
customElements.define('gyol-poclanos-stage',Stage);
customElements.define('gyol-poclanos-artist',Artist);
customElements.define('gyol-poclanos-cover',Cover);
customElements.define('gyol-poclanos-genre',Genre);
customElements.define('gyol-poclanos-colors',Colors);
customElements.define('gyol-poclanos-stream',Stream);
customElements.define('gyol-poclanos-facts',Facts);
customElements.define('gyol-poclanos-title',TitleMark);
customElements.define('gyol-poclanos-tracks',Tracks);
customElements.define('gyol-poclanos-story',Story);
customElements.define('gyol-poclanosalbums',Albums);
customElements.define('gyol-poclanosdetail',Detail);
