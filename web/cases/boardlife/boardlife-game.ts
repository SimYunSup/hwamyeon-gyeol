import {LitElement, css, html, render, unsafeCSS, type TemplateResult} from 'lit';
import {badge, button, modal, rating, ratingInput, tabs, toggleSwitch} from '../../../system/index.ts';
import styles from '../../../system/styles.css';
import data from './boardlife-game-data.json' with {type:'json'};

const site = 'https://boardlife.co.kr';
const url = `${site}/game/6550`;
const odin = data.games['6550'];
const people = `${data.best}인 / ${data.recommended}인`;
const duration = `${data.short}-${data.long}분`;
const community = [
  ['카테고리','전략'], ['베스트 / 추천',people], ['언어 의존도','적당'], ['추천 연령',data.age[0]], ['운/전략','전략이 큼'],
  ['상호작용','낮음'], ['리플레이성','매우 높음'], ['테마 몰입도','몰입감 있음'], ['다운타임','보통'],
  ['솔로 적합도','매우 높음'], ['룰설명 시간',`${odin.rules}분`], ['준비/정리 시간',`${data.prep}분`], ['추천 확장','오딘을 위하여: 노르웨이 사람들'],
];
const link = (href:string, label:string) => html`<a href=${href} target="_blank" rel="noopener noreferrer">${label}</a>`;
const base = [unsafeCSS(styles), css`
  :host {display:block;min-width:0;color-scheme:light;text-align:left;word-break:keep-all;overflow-wrap:anywhere}
  :host([hidden]) {display:none}
  .ds-root {--ds-brand:#045921;--ds-ink:#182a27;--ds-body:#4e635e;--ds-line:#dce7e1;--ds-button-radius:999px;
    --ds-canvas:white;--ds-subtle:#d0ffed;--ds-disabled:#84998f;font-variant-numeric:tabular-nums}
  a {text-decoration:none;color:inherit;text-underline-offset:4px}
  a:hover {text-decoration:underline}
  .stat {width:100%;height:100%;min-width:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;
    padding:10px var(--inset,18px);min-height:84px;gap:4px;color:var(--ds-ink);background:white;text-align:left;box-shadow:none;border:none;border-radius:12px}
  .stat b {font-size:var(--stat-size,24px);line-height:1.4;letter-spacing:-.035em}
  .stat small {color:var(--ds-body);font-weight:500;font-size:var(--stat-note,14px);line-height:1.5}
  .ds-button.stat:is(:hover,:focus-visible) {background:var(--ds-subtle);box-shadow:inset 0 0 0 2px var(--ds-brand);color:var(--ds-ink)}
  .ds-button.stat::after {content:'';position:absolute;right:10px;top:14px;width:6px;height:6px;border-right:2px solid #507463;border-top:2px solid #507463;transform:rotate(45deg)}
  .ds-button.stat {position:relative}
  .ds-dialog {zoom:calc(1 / var(--zoom,1));width:min(460px,94vw);max-height:92dvh;padding:clamp(12px,4vw,24px);border-radius:18px;text-align:left}
  .ds-modal-header {gap:10px;margin-bottom:14px}
  .ds-dialog .ds-tabs>[role=tabpanel] {padding:16px 0 0}
  .bars {display:grid;gap:15px;font-size:14px;margin-block:10px}
  .bar {display:grid;grid-template-columns:minmax(0,auto) 1fr 38px;align-items:center;gap:8px}
  .bar span {width:106px;font-size:13px}
  .bar i {display:block;background:#e7efeb;border-radius:8px;height:9px}
  .bar i::before {display:block;content:'';background:#83a597;height:100%;width:var(--amount);border-radius:inherit}
  .bar.peak i::before {background:#007745}
  .bar.peak {color:var(--ds-brand);font-weight:700}
  .bar b,.bar small {text-align:right}
  .bar small {width:52px;font-size:13px;color:var(--ds-body)}
  .bar:has(small) {grid-template-columns:auto 1fr 38px auto}
  .bar:has(small) span {width:auto}
`];

function content(template:TemplateResult) {
  const node = document.createElement('div');
  render(template,node);
  return node;
}

function stat(label:TemplateResult, title:string, panel:()=>HTMLElement) {
  const control = button('', {onClick() {
    const dialog = modal({id:'game-detail',title,content:panel()});
    control.closest('.ds-root')!.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  }});
  control.setAttribute('aria-haspopup','dialog');
  control.classList.add('stat');
  render(label,control);
  return control;
}

function distribution(rows:readonly {label:string;value:number;total?:number}[]) {
  const peak = Math.max(...rows.map(row=>row.value));
  return html`<div class="bars">${rows.map(({label,value,total})=>html`
    <div class=${value===peak?'bar peak':'bar'}><span>${label}</span><i style=${`--amount:${value}%`}></i><b>${value}%</b>
      ${total===undefined?null:html`<small>${total}표</small>`}</div>`)}</div>`;
}

abstract class GamePart extends LitElement {
  static properties = {gameId:{attribute:'game-id'}};
  declare gameId:keyof typeof data.games;
  constructor(){super();this.gameId='6550';}
}

class GameWeight extends GamePart {
  static styles = [...base,css`
    .ds-root {height:100%;border-radius:12px}
    .stat {background:var(--ds-subtle)}
    .stat small {font-weight:650;color:#083b1e}
    .weight {font-size:var(--weight-label,18px);font-weight:750;color:#083b1e;line-height:1.1}
    .weight strong,.average strong {font-size:var(--weight-size,32px);color:var(--ds-brand);font-weight:800;letter-spacing:-.035em}
    .weight span {font-size:14px;color:var(--ds-body);font-weight:500}
    .average {display:flex;align-items:baseline;flex-wrap:wrap;gap:6px;margin-bottom:22px;color:var(--ds-body)}
  `];
  render(){
    const game = data.games[this.gameId];
    const score = game.score.toFixed(2);
    return html`<div class="ds-root" lang="ko">${stat(html`
      <span class="weight">난이도 <strong>${score}</strong> <span>/ 5</span></span>
      <small>${game.difficulty} · 룰 설명 ${game.rules}분</small>`, '난이도 투표 분포', ()=>content(html`
      <div>${game.name}</div><div class="average"><strong>${score}</strong> / 5 평균 ${badge(game.difficulty,'success')}</div>
      ${distribution(game.bars)}`))}</div>`;
  }
}
customElements.define('gyol-game-weight',GameWeight);

class GameRating extends GamePart {
  static styles = [...base,css`
    :host {width:var(--ring-size,136px);max-width:100%}
    .ds-root {display:grid;place-content:center;width:100%;aspect-ratio:1;position:relative;text-align:center;
      color:white;background:#19382c;border-radius:50%;font-weight:650;font-size:var(--ring-caption,14px)}
    .ds-root::before {content:'';position:absolute;inset:0;border-radius:inherit;
      background:conic-gradient(#85e496 var(--percent),#ffffff20 0);mask:radial-gradient(closest-side,transparent calc(100% - 7px),black calc(100% - 6px))}
    strong {font-size:var(--ring-font,46px);line-height:1.08;font-weight:800}
    a:focus-visible {outline:3px solid #46bcff;outline-offset:3px}
  `];
  render(){
    const game = data.games[this.gameId];
    return html`<a lang="ko" class="ds-root" style=${`--percent:${game.rating*10}%`} href=${`${site}/game/${this.gameId}/rate`}
      target="_blank" rel="noopener noreferrer" aria-label=${`${game.name} 회원 평점 ${game.rating} / 10`}>
      <strong>${game.rating}</strong><span>회원 평점 / 10</span></a>`;
  }
}
customElements.define('gyol-game-rating',GameRating);

function playerVotes(){
  const choices = [['best','베스트'],['recommended','추천']] as const;
  return tabs('인원별 투표',choices.map(([key,label])=>({label,panel:content(html`
    ${distribution(Object.entries(data.votes).map(([n,v])=>({label:`${n}인`,value:v[key],total:v.total})))}
    <p>인원별 전체 투표 중 ${label}로 꼽은 비율입니다.</p>`)})));
}

function roundTime(){
  const estimate = document.createElement('output');
  function update(teach:boolean){
    const overhead = data.prep + (teach?odin.rules:0);
    estimate.textContent = `${data.short+overhead}~${data.long+overhead}분`;
  }
  update(true);
  return content(html`<div class="estimate">${estimate}${toggleSwitch('룰 설명 포함',true,update)}</div>
    <p>플레이 ${duration}에 준비·정리 ${data.prep}분을 더합니다. 첫 판이라면 룰 설명 ${odin.rules}분도 포함해 보세요.</p>`);
}

class GyolGame extends LitElement {
  static styles = [...base,css`
    :host {container-type:inline-size;background:white}
    .page {max-width:1440px;margin:auto;padding:0 clamp(8px,1.65cqi,24px) 20px}
    h1,h2,p,dl,dd {margin:0}
    header,nav,.meta,.actions,.facts,.my-score,.credits-links,.estimate {display:flex;align-items:center;flex-wrap:wrap;gap:8px 16px}
    header {gap:12px 36px;min-height:66px;margin-bottom:14px;border-bottom:1px solid var(--ds-line);font-weight:600}
    header img {display:block;width:133px}
    header nav {gap:clamp(14px,2.4cqi,32px);color:#384a44}
    header nav a {padding-block:18px}
    header nav a:first-child {color:var(--ds-brand);box-shadow:inset 0 -3px}
    .layout {display:grid;grid-template-columns:clamp(165px,16cqi,220px) minmax(0,1fr);gap:clamp(18px,3.1cqi,44px)}
    .menu {display:grid;align-content:start;gap:0;font-size:15px;color:#34453f}
    .menu a {padding:10px 16px 10px 34px;border-radius:12px}
    .menu a:first-child {background:var(--ds-subtle);color:var(--ds-brand);font-weight:750;padding-left:16px}
    .menu a:nth-child(6) {border-top:1px solid var(--ds-line);border-radius:0;margin-top:10px;padding-left:16px;font-weight:650}
    .menu a:hover {background:#eef8f1}
    .detail {min-width:0;--gutter:clamp(14px,2.3cqi,32px)}
    article {padding:clamp(10px,1.7cqi,24px);border-radius:24px;background:radial-gradient(ellipse at 20% 0%,#283929,transparent 55%),linear-gradient(135deg,#183a2c,#092e25)}
    .hero {display:grid;align-items:center;grid-template-columns:minmax(0,186px) minmax(0,1fr) auto;gap:clamp(18px,2.8cqi,40px);padding:8px var(--gutter) 24px;color:#e7f6ee}
    .hero :focus-visible {outline-color:#a0f6bd}
    .cover {display:block;width:100%;box-shadow:0 12px 26px #0005}
    .meta {font-weight:650;font-size:15px;gap:6px 18px}
    .score {display:flex;align-items:center;gap:4px;background:#ffffff1a;padding:6px 10px;border-radius:22px}
    .score .ds-rating {--ds-brand:#ffd765;--ds-disabled:#ffd765}
    .score strong {color:white;margin-left:4px}
    .score small {font-weight:500}
    h1 {font-size:clamp(27px,3.4cqi,38px);line-height:1.25;letter-spacing:-.035em;margin:15px 0 4px;color:white;font-weight:800}
    .english {font-size:18px}
    .english small {font-size:14px;margin-left:8px}
    .blurb {margin:12px 0 20px;line-height:1.55;font-size:15px}
    .hero gyol-game-rating {align-self:end}
    .actions {gap:10px}
    .actions a {padding:10px clamp(14px,1.8cqi,24px);border-radius:24px;border:1px solid #91aa9e;line-height:24px;font-weight:700}
    .hero .actions a:first-child {color:#083b1e;background:#99f2c9;border-color:transparent}
    .sheet {background:white;border-radius:18px}
    .sheet>div+div {border-top:1px solid var(--ds-line);padding:14px var(--gutter)}
    .specs {display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,1.22fr);padding:14px 16px}
    .specs>.stat:nth-child(n+2) {border-left:1px solid var(--ds-line);border-radius:0}
    .facts {gap:8px}
    .facts h2 {font-size:14px;margin-right:6px;color:var(--ds-body)}
    .fact {padding:8px;background:#f4f8f6;border:1px solid var(--ds-line);border-radius:10px;font-size:13px;color:var(--ds-body)}
    .fact strong {margin-left:5px;font-size:15px;color:#083b1e}
    .facts .ds-button {padding:7px 12px}
    .credits {display:grid;grid-template-columns:76px 1fr;gap:4px 14px;font-size:14px;line-height:1.6}
    dt,.my-score {font-size:14px;font-weight:650;color:var(--ds-body)}
    .credits-links {font-weight:700;color:#004fa1;font-size:15px;margin-top:10px}
    .my-score .ds-rating-input {flex-wrap:wrap;max-width:100%}
    .my-score .ds-rating-input label {font-size:28px;width:clamp(24px,2.4cqi,31px)}
    .my-score small {font-size:13px;font-weight:400}
    .sheet .actions a {color:var(--ds-brand)}
    .estimate {justify-content:space-between;gap:16px;margin-bottom:14px}
    .estimate output {color:var(--ds-brand);font-size:26px;font-weight:750}
    .photos {display:flex;gap:8px;overflow-x:auto;padding:4px;margin:16px -4px 4px;scrollbar-width:thin}
    .photos img {display:block;border-radius:8px}
    .photos+div {font-size:14px;font-weight:650}
    @container (max-width:1200px) {
      .layout {display:block}
      .menu {display:none}
      .detail {--inset:12px;--stat-size:22px}
    }
    @container (max-width:900px) {
      .hero {grid-template-columns:150px minmax(0,1fr) auto;padding-inline:10px;gap:18px}
      .hero gyol-game-rating {--ring-size:110px;--ring-caption:12px;--ring-font:36px}
      .specs {grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      .specs>.stat:nth-child(n+2) {border-left:none}
      .specs>.stat:nth-child(odd) {border-right:1px solid var(--ds-line);border-radius:0}
    }
    @container (max-width:680px) {
      header {min-height:52px;gap:12px 18px;font-size:14px}
      header img {width:108px}
      header nav {gap:12px}
      header nav a {padding-block:12px}
      header nav a:nth-child(n+4) {display:none}
      .hero {grid-template-columns:min(31%,130px) 1fr;grid-template-rows:auto auto auto auto;gap:10px 16px;padding:8px 6px 18px}
      .intro {display:contents}
      .cover-link {grid-column:1;grid-row:1/3;align-self:center}
      .meta {grid-column:2;font-size:13px;gap:8px;align-self:end}
      .meta .score {display:none}
      .titles {grid-column:2;align-self:start}
      h1 {font-size:clamp(21px,5.2cqi,29px);margin:0 0 4px}
      .english {font-size:14px}
      .english small {font-size:12px;margin-left:4px}
      .blurb {grid-column:2;grid-row:3;margin:0;font-size:14px}
      .hero gyol-game-rating {grid-column:1;grid-row:3;align-self:center;justify-self:center;--ring-size:88px;--ring-caption:10px;--ring-font:28px}
      .actions {gap:6px;grid-column:1/-1;font-size:14px}
      .actions a {padding:8px 14px}
      .hero .actions {grid-row:4;justify-content:center;margin-top:6px}
      .specs {padding:8px;gap:4px;--inset:8px;--stat-size:19px;--stat-note:13px;--weight-size:26px;--weight-label:15px}
      .stat b {line-height:1.15}
      .fact strong {font-size:14px}
      .credits {grid-template-columns:60px minmax(0,1fr);gap:6px 10px}
      .my-score {gap:6px 10px}
    }
    @container (max-width:430px) {
      .detail {--gutter:10px}
      .hero {gap:10px}
      .specs {--inset:6px;--stat-note:12px;--weight-size:23px;--weight-label:14px;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr)}
      .facts {gap:6px}
      .facts h2 {width:100%}
      .fact {padding:6px}
      .actions a {padding:7px 11px}
    }
    @container (max-width:330px) {
      header nav a:nth-child(3) {display:none}
      .hero gyol-game-rating {--ring-size:76px;--ring-caption:9px;--ring-font:24px}
      .specs {--stat-size:17px;--weight-size:21px}
    }
  `];

  private readonly myRating = ratingInput('내 평점',0,undefined,{count:10,max:10});

  private facts(){
    const item = ([key,value]:string[])=>html`<span class="fact">${key}<strong>${value}</strong></span>`;
    const more = content(html`<div class="facts">${community.slice(5).map(item)}</div>`);
    more.hidden = true;
    more.id = 'more-facts';
    more.style.width = '100%';
    const expand = button('+8',{variant:'soft',onClick(){
      more.hidden = !more.hidden;
      expand.textContent = more.hidden?'+8':'접기';
      expand.ariaExpanded = String(!more.hidden);
    }});
    expand.setAttribute('aria-controls',more.id);
    expand.ariaExpanded = 'false';
    return html`<div class="facts"><h2>커뮤니티 정보</h2>${community.slice(0,5).map(item)}${expand}${more}</div>`;
  }

  render(){
    return html`<div class="ds-root page" lang="ko">
      <header><a href=${site} target="_blank" rel="noopener noreferrer"><img src=${data.logo} alt="보드라이프"></a>
        <nav aria-label="보드라이프">${link(site+'/boardgame','보드게임')}${link(site+'/local','모임')}${link(site+'/collection','내 게임')}${link(site+'/shop','쇼핑')}${link(site+'/board/used/board_used','중고')}</nav>
      </header>
      <div class="layout">
        <nav class="menu" aria-label="오딘을 위하여 관련 정보">
          ${link(url,'게임정보')}${link(url+'/board/info/community_post','게임후기')}${link(url+'/board/info/info_movie','동영상')}${link(url+'/board/info/info_files','자료실')}${link(url+'/board/info/info_boardgame','구성정보')}
          ${link(url+'/board','게시글')}${link(url+'/board/info','정보')}${link(url+'/board/talk','소통')}${link(url+'/board/local','지역')}${link(url+'/board/share','공유')}${link(url+'/board/used/board_used','중고')}${link(url+'/local','모임')}
        </nav>
        <div class="detail">
          <article>
            <div class="hero">
              <a class="cover-link" href=${url} target="_blank" rel="noopener noreferrer"><img class="cover" src=${data.cover} alt="오딘을 위하여 게임 상세"></a>
              <div class="intro">
                <div class="meta"><a class="score" href=${url+'/rate'} target="_blank" rel="noopener noreferrer">${rating('회원 평점',odin.rating,{count:1,max:10})}<small>/ 10</small></a>
                  ${link(site+'/rank/all/1?game_id=6550','전체 24위')}${link(site+'/rank/all/strategy/1?game_id=6550','전략 21위')}</div>
                <div class="titles"><h1>${odin.name}</h1><p class="english">A Feast for Odin <small>2016년</small></p></div>
                <p class="blurb">북구의 바람 속에서 자원을 모아 영광을 넓혀가는 깊이 있는 확장 전략을 경험해보세요!</p>
                <div class="actions">${link(url+'/board/used/product','가격비교')}${link(url+'/board','게시글')}${link(url+'/board/info/info_movie','동영상')}</div>
              </div>
              <gyol-game-rating></gyol-game-rating>
            </div>
            <div class="sheet">
              <div class="specs">
                ${stat(html`<b>${data.min}-${data.max}명</b><small>베스트 / 추천 ${people}</small>`,'인원별 투표',playerVotes)}
                ${stat(html`<b>${duration}</b><small>플레이 시간</small>`,'한 판 예상 시간',roundTime)}
                <div class="stat"><b>${data.age[0]}</b><small>${data.age[1]}</small></div>
                <gyol-game-weight></gyol-game-weight>
              </div>
              ${this.facts()}
              <div><dl class="credits">
                <dt>디자이너</dt><dd>${link(site+'/info/designer/64645','Uwe Rosenberg')}</dd>
                <dt>아티스트</dt><dd>${link(site+'/info/artist/30451','Dennis Lohausen')}</dd>
                <dt>퍼블리셔</dt><dd>${link(site+'/info/publishers/12217','Feuerland Spiele')}, ${link(site+'/info/publishers/12111','Cranio Creations')}, ${link(site+'/info/publishers/17531','Devir')}, ${link(site+'/info/publishers/19464','Korea Boardgames')} 외</dd>
              </dl><div class="credits-links">${link(url+'/credits','전체 제작 정보')}${link('https://boardgamegeek.com/boardgame/177736/ein-fest-fur-odin','BGG 링크 ↗')}</div></div>
              <div class="my-score">내 평점 ${this.myRating}<small>이 화면에서만 선택됩니다.</small></div>
              <div class="actions">${link(url+'/board/info/community_post','게임후기')}${link(url+'/board/info/info_files','자료실')}${link(url+'/board/info/info_boardgame','구성정보')}${link(url+'/local','모임')}</div>
            </div>
          </article>
          <div class="photos">${data.photos.map(({id,image},i)=>html`<a href=${url+'/photo/'+id} target="_blank" rel="noopener noreferrer"><img src=${image} width="100" height="100" alt=${`오딘을 위하여 보드게임 사진 ${i+1}`}></a>`)}</div>
          <div>${link(url+'/photo','게임 사진 전체 31장 ↗')}</div>
        </div>
      </div>
    </div>`;
  }
}
customElements.define('gyol-game',GyolGame);
