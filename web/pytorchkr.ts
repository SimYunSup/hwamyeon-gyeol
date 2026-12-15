import {LitElement,css,html,nothing,unsafeCSS} from 'lit';
import styles from '../system/styles.css';
import data from './pytorchkr-data.json' with {type:'json'};

const {boards,tags,article,sections}=data;
const site='https://discuss.pytorch.kr/';
const news=boards.find(board=>board.url===site+'c/news/14')!;
const link=(url:string,text:string)=>html`<a target="_blank" rel="noopener noreferrer" href=${url}>${text}</a>`;
const common=[unsafeCSS(styles),css`
  :host{display:block;container-type:inline-size;min-width:0;text-align:left;color-scheme:light}
  .ds-root{--ds-brand:#0075ad;--ds-ink:#172531;background:white;color:var(--ds-ink);font:16px/1.55 var(--ds-font);word-break:keep-all;overflow-wrap:anywhere}
  *{box-sizing:border-box}a{color:#006fa4;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}
  button,input{color:inherit;font:inherit}button{cursor:pointer;background:none;padding:0;border:0;text-align:inherit}
  :focus-visible{outline:3px solid #0075ad;outline-offset:2px}img{display:block;max-width:100%}
  h1,h2,p,ul{margin:0}h1{font-size:32px;letter-spacing:-.04em;line-height:1.35}h2{font-size:21px;letter-spacing:-.03em}
  small{color:#586975;font-size:14px}.wrap{max-width:1180px;margin:auto}
  header{display:flex;align-items:center;gap:30px;padding:15px 0;border-bottom:1px solid #cad4dc;margin-bottom:34px}
  header nav{display:flex;gap:24px;font-weight:650}header nav a{color:inherit}gyol-pytorchkr-search{margin-left:auto;width:320px;z-index:1}
  @container(max-width:950px){header{gap:16px}header nav{gap:14px;font-size:14px}gyol-pytorchkr-search{width:235px}h1{font-size:26px}}
  @container(max-width:710px){header{flex-wrap:wrap;margin-bottom:22px}header nav{flex-wrap:wrap}gyol-pytorchkr-search{width:100%}h1{font-size:23px}}
`];
class Brand extends LitElement{
  static styles=[common,css`:host{width:168px;max-width:100%}`];
  render(){return html`<a href=${site} target="_blank" rel="noopener noreferrer"><img width="168" src=${data.logo} alt="PyTorchKR 커뮤니티 홈"></a>`}
}
customElements.define('gyol-pytorchkr-brand',Brand);

class Search extends LitElement{
  static styles=[common,css`
    .ds-root{position:relative}input{width:100%;border:1px solid #a4b6c2;border-radius:4px;padding:9px 14px;font-size:15px}
    section{position:absolute;right:0;top:calc(100% + 6px);width:min(440px,90vw);background:white;border:1px solid #b6c6d0;box-shadow:0 10px 24px #14283e24;padding:12px 16px;font-size:14px;max-height:390px;overflow:auto}
    a{display:block;padding:11px 0;border-top:1px solid #dee5ea}small{display:block;padding-bottom:8px}
    @container(min-width:350px){section{width:100%}}
  `];
  static properties={query:{state:true},open:{state:true}};
  declare query:string;declare open:boolean;
  constructor(){super();this.query='';this.open=false}
  render(){
    const term=this.query.trim().toLowerCase();
    const hits=this.open&&term?boards.flatMap(b=>b.posts.filter(p=>p.title.toLowerCase().includes(term))):null;
    return html`<div class="ds-root" @focusout=${(e:FocusEvent)=>{if(!(e.currentTarget as Element).contains(e.relatedTarget as Node|null))this.open=false}}
      @keydown=${(e:KeyboardEvent)=>{if(e.key==='Escape'&&this.open){e.preventDefault();this.renderRoot.querySelector('input')!.focus();this.open=false}}}>
      <input type="search" aria-label="게시글 제목 검색" placeholder="게시글 제목 검색" @focus=${()=>this.open=true}
        @input=${(e:Event)=>{this.query=(e.target as HTMLInputElement).value;this.open=true}}>
      ${hits?html`<section><small role="status">${hits.length?`제목 검색 결과 ${hits.length}건`:'일치하는 제목이 없습니다.'}</small>${hits.map(hit=>link(hit.url,hit.title))}</section>`:nothing}
    </div>`;
  }
}
customElements.define('gyol-pytorchkr-search',Search);
const header=()=>html`<header><gyol-pytorchkr-brand></gyol-pytorchkr-brand><nav aria-label="커뮤니티">${link(site+'categories','모든 게시판')}${link(site+'top','인기글')}${link(site+'latest','최신')}${link('https://tutorials.pytorch.kr/','튜토리얼')}</nav><gyol-pytorchkr-search></gyol-pytorchkr-search></header>`;

class BoardName extends LitElement{
  static styles=css`:host{display:inline-flex;gap:9px;align-items:center}:host::before{content:'';width:.7em;height:.7em;background:var(--board,#f1592a);flex:none}`;
  render(){return html`<slot>${news.name}</slot>`}
}
customElements.define('gyol-pytorchkr-board',BoardName);
const boardName=(b:typeof boards[number])=>html`<gyol-pytorchkr-board style=${`--board:${b.color}`}>${b.name}</gyol-pytorchkr-board>`;
class Directory extends LitElement{
  static properties={board:{state:true}};
  declare board:typeof news;
  constructor(){super();this.board=news}
  static styles=[common,css`
    .layout{display:grid;grid-template-columns:26% minmax(0,1fr);gap:4%}
    h1{margin:0 0 26px}nav,.list{border-top:2px solid #253948}button,.label,.row,.heading{display:flex;align-items:center;justify-content:space-between;gap:14px}
    button,.label{width:100%;padding:15px 12px;border-bottom:1px solid #dce4ea;font-weight:650}button:hover{background:#f5f9fc}
    button[aria-pressed=true]{background:#e6f4fc;color:#005c8c;box-shadow:inset 3px 0 #0088cc}
    .label{font-size:14px;color:#50606b}small{white-space:nowrap;font-weight:450;font-variant-numeric:tabular-nums}
    .heading{margin-bottom:16px;flex-wrap:wrap}.heading a{font-size:14px;font-weight:650}.row{padding:15px 0;border-bottom:1px solid #dee6ec;gap:28px}
    .row a{font-weight:550;color:#005f91}.row a:visited{color:#64528f}p{padding:30px 0;color:#52616d}
    @container(max-width:980px){.layout{grid-template-columns:235px minmax(0,1fr);gap:24px}button,.label{padding:14px 8px;font-size:14px;gap:5px}.row{gap:12px;font-size:15px}small{font-size:12px}}
    @container(max-width:720px){.layout{display:block}nav{margin-bottom:24px}.row{align-items:start}button,.label{padding:10px}h1{margin-bottom:16px}}
  `];
  render(){const b=this.board;return html`<div class="ds-root"><h1>모든 게시판</h1><div class="layout">
    <nav aria-label="게시판 선택"><div class="label">게시판명 <span>글 수</span></div>${boards.map(item=>html`<button type="button" aria-pressed=${item===b} @click=${()=>this.board=item}>${boardName(item)}<small>${item.activity}</small></button>`)}</nav>
    <section aria-live="polite"><div class="heading"><h2>${boardName(b)}</h2>${link(b.url,'게시판 전체 보기')}</div>
    <div class="list">${b.posts.length?b.posts.map(p=>html`<div class="row">${link(p.url,p.title)}<small>${p.date}</small></div>`):html`<p>표시할 최신 글이 없습니다.</p>`}</div></section>
  </div></div>`}
}
customElements.define('gyol-pytorchkr-directory',Directory);
class Topics extends LitElement{
  static styles=common;
  render(){return html`<div class="ds-root"><div class="wrap">${header()}<gyol-pytorchkr-directory></gyol-pytorchkr-directory></div></div>`}
}
customElements.define('gyol-topics',Topics);

class Comparison extends LitElement{
  static styles=[common,css`
    table{width:100%;border-collapse:collapse;font-size:15px;border-top:2px solid #253948;table-layout:fixed}
    th,td{text-align:left;padding:14px 16px;border-bottom:1px solid #d5e0e6}th{font-weight:650}thead{background:#f3f6f8}
    tr>:nth-child(2){background:#e9f6fd;color:#064f73}tr>:first-child{width:19%}
    @container(max-width:650px){table{font-size:13px}th,td{padding:10px 5px}}
  `];
  render(){return html`<div class="ds-root"><table aria-label="에이전트 도구 비교"><thead><tr><th>항목</th><th>Pixel Agents</th><th>abtop</th><th>Claude HUD</th></tr></thead>
    <tbody><tr><th scope="row">표시 방식</th><td>픽셀 아트 사무실</td><td>터미널 목록</td><td>상태 표시줄</td></tr>
    <tr><th scope="row">지원 에이전트</th><td>Claude Code</td><td>Claude Code, Codex CLI, OpenCode</td><td>Claude Code</td></tr>
    <tr><th scope="row">에이전트 실행</th><td>내장 터미널에서 실행</td><td>읽기 전용</td><td>실행 불가</td></tr></tbody></table></div>`}
}
customElements.define('gyol-pytorchkr-comparison',Comparison);
class Topic extends LitElement{
  static styles=[common,css`
    .byline,.tags,.links,.tools{display:flex;align-items:center;flex-wrap:wrap;gap:10px 20px}
    .byline{font-weight:650}h1{margin:12px 0 18px;max-width:1000px;text-wrap:balance}.tags{gap:6px 15px;font-size:14px}.tags a{color:#52626c}
    .tags a::before{content:'';display:inline-block;margin-right:6px;background:#aebcc6;width:8px;height:8px}
    .intro{display:grid;grid-template-columns:50% 1fr;align-items:center;gap:4%;margin:28px 0 35px;padding-top:28px;border-top:1px solid #d9e0e6}
    .intro img{width:100%}ul{padding-left:21px;margin:12px 0 20px}li{margin-bottom:9px}li::marker{color:#0088cc}
    .links{gap:0 24px;border-top:1px solid #ccd8e0;margin-top:10px;padding-top:10px}.links a{padding:5px 0;font-size:15px}
    .tools{justify-content:space-between;margin-bottom:14px}.tools a{font-size:14px}
    footer{display:flex;gap:20px;flex-wrap:wrap;padding:24px 0;font-size:15px}footer a{font-weight:600}
    @container(max-width:940px){.intro{grid-template-columns:43% 1fr;gap:3%;font-size:15px}.links{gap:0 15px}h2{font-size:19px}}
    @container(max-width:720px){.intro{display:block}.intro img{margin-bottom:24px}}
  `];
  render(){return html`<div class="ds-root"><div class="wrap">${header()}<article>
    <div class="byline"><a href=${news.url} target="_blank" rel="noopener noreferrer">${boardName(news)}</a><small>2026.12.15</small></div>
    <h1>${data.title}</h1><div class="tags">${tags.map(t=>link(t.url,t.name))}</div>
    <div class="intro"><a href=${data.imageUrl} target="_blank" rel="noopener noreferrer"><img src=${data.image} alt="여러 세션의 상태를 사무실 캐릭터로 표시하는 Pixel Agents 소개 그림 크게 보기"></a>
      <section><h2>핵심 요약</h2><ul><li>Claude Code 세션마다 캐릭터가 하나씩 생깁니다. 동작과 말풍선으로 파일을 편집 중인지, 입력을 기다리는지 구별합니다.</li>
      <li>VS Code 확장이나 독립형 CLI로 실행합니다. 현재 지원하는 에이전트는 Claude Code입니다.</li>
      <li>사용자가 동의하면 훅으로 상태를 갱신하고, 훅이 없으면 세션 기록으로 추정합니다.</li></ul>
      <h2>원문에서 바로 읽기</h2><nav class="links" aria-label="원문 목차">${['소개','도구 비교','추천 대상','동작 원리','주요 기능','설치와 사용','라이선스'].map((label,i)=>link(sections[i+1]!,label))}</nav></section>
    </div>
    <div class="tools"><h2>Pixel Agents와 다른 도구 비교</h2></div>
    <gyol-pytorchkr-comparison></gyol-pytorchkr-comparison>
    <footer>${link(article,'게시글 전문 읽기')}${link('https://pixel-agents.com/','공식 홈페이지')}${link('https://github.com/pixel-agents-hq/pixel-agents','GitHub 저장소')}</footer>
  </article></div></div>`}
}
customElements.define('gyol-topic',Topic);
