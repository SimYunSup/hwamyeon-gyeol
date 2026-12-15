import {LitElement, css, html} from 'lit';

// Ticket links and phone numbers: KBO /Kbo/League/Map.aspx.
// Club and ballpark names: KBO /Kbo/League/TeamInfo.aspx and the clubs’ ticket guides.
interface Seller { name: string; url: string; phone?: string }
interface Club { name: string; city: string; park: string; color: string; fees: string; seller: Seller }
const ticketlink = {name: '티켓링크', url: 'https://www.ticketlink.co.kr/sports/baseball', phone: '1588-7890'};
const nol = {name: 'NOL 티켓', url: 'https://nol.yanolja.com/ticket/genre/sports', phone: '1644-1346'};
const clubs: Club[] = [
  {name: 'LG 트윈스', city: '서울', park: '잠실야구장', color: '#c30452', fees: 'https://www.lgtwins.com/ticket/general', seller: ticketlink},
  {name: '한화 이글스', city: '대전', park: '한화생명 볼파크', color: '#ed5a09', fees: 'https://www.hanwhaeagles.co.kr/ticketInfo.do', seller: ticketlink},
  {name: 'SSG 랜더스', city: '인천', park: 'SSG랜더스필드', color: '#ce0e2d', fees: 'https://www.ssglanders.com/game/ticket', seller: {name: '구단 자체 예매', url: 'https://ticket.ssg.com/'}},
  {name: '삼성 라이온즈', city: '대구', park: '삼성라이온즈파크', color: '#074bbc', fees: 'https://www.samsunglions.com/score/score_4_7.asp', seller: ticketlink},
  {name: 'NC 다이노스', city: '창원', park: 'NC파크', color: '#28547a', fees: 'https://www.ncdinos.com/auth/ticket.do', seller: {name: '구단 자체 예매', url: 'https://ticket.ncdinos.com/login'}},
  {name: 'KT 위즈', city: '수원', park: '케이티 위즈 파크', color: '#1a1c21', fees: 'https://www.ktwiz.co.kr/ticket/reservation', seller: ticketlink},
  {name: '롯데 자이언츠', city: '부산', park: '사직야구장', color: '#093664', fees: 'https://www.giantsclub.com/html/?pcode=339', seller: {name: '구단 자체 예매', url: 'https://ticket.giantsclub.com/'}},
  {name: 'KIA 타이거즈', city: '광주', park: '기아 챔피언스 필드', color: '#ea0029', fees: 'https://tigers.co.kr/ticket/reservation', seller: ticketlink},
  {name: '두산 베어스', city: '서울', park: '잠실야구장', color: '#141539', fees: 'https://www.doosanbears.com/', seller: nol},
  {name: '키움 히어로즈', city: '서울', park: '고척스카이돔', color: '#820024', fees: 'https://heroesbaseball.co.kr/ticket/normal/view.do', seller: nol},
];

const styles = css`
:host {
  display: block;
  container-type: inline-size;
  --ballpark-ink: #102448;
  --ballpark-action: #154bb9;
  --ballpark-rule: #d5deeb;
  --ballpark-radius: 12px;
  --ballpark-action-height: 48px;
}
* {box-sizing: border-box}
section {
  display: grid; grid-template-columns: 1fr 1fr; gap: 4%; align-items: stretch;
  font: 400 15px/1.5 Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', system-ui, sans-serif;
  letter-spacing: -.03em; text-align: left; word-break: keep-all; color: var(--ballpark-ink);
}
h2, h3, p, dl, dd {margin: 0}
h2 {font-size: 23px; font-weight: 800; letter-spacing: -.05em}
h2 + p {margin: 4px 0 20px; color: #50617a}
.teams {display: grid; grid-template-columns: 1fr 1fr; gap: 10px}
label {display: block; position: relative; cursor: pointer}
input {position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0}
.team {
  display: grid; gap: 3px; align-content: center; position: relative;
  min-height: 84px; padding: 8px 12px 8px 20px; border: 1px solid var(--ballpark-rule);
  border-radius: var(--ballpark-radius); background: white;
}
.city {display: flex; gap: 8px; align-items: center; color: #54637b; font-size: 13px; font-weight: 600}
.city::before {content: ''; width: 10px; height: 11px; background: var(--club); transform: skew(-18deg); border-right: 2px solid white; box-shadow: 3px 0 var(--club); margin-right: 3px}
.team b {font-size: clamp(15px, 2.1cqi, 18px); font-weight: 750; letter-spacing: -.05em}
.check {position: absolute; top: 11px; right: 11px; color: var(--ballpark-action); visibility: hidden}
label:hover .team {border-color: var(--ballpark-action)}
input:checked + .team {border-color: var(--ballpark-action); box-shadow: inset 0 0 0 1px var(--ballpark-action); color: var(--ballpark-action); background: #edf4ff}
input:checked + .team .check {visibility: visible}
input:focus-visible + .team, a:focus-visible {outline: 3px solid #ab5300; outline-offset: 2px}
article {display: flex; flex-direction: column; background: #fff; border-radius: 18px; box-shadow: 0 8px 24px #10244812, inset 0 0 0 1px var(--ballpark-rule)}
.hero {background: var(--ballpark-ink); color: white; border-radius: 18px 18px 0 0; overflow: hidden}
.identity {padding: 24px 7% 0; position: relative}
h3 {font-size: clamp(28px, 4cqi, 38px); font-weight: 850; line-height: 1.25; letter-spacing: -.055em}
.venue {display: flex; align-items: center; gap: 6px; margin-top: 6px; color: #deebff}
.field {display: block; width: 100%; height: clamp(150px, 21cqi, 200px)}
dl {display: grid; grid-template-columns: auto 1fr; gap: 0 10px; align-items: center; align-content: space-evenly; padding: 12px 7%; flex: 1; min-height: 122px}
dt {font-size: 15px; color: #53627a}
dd {text-align: right; font-weight: 700; font-size: 18px}
a {display: inline-flex; gap: 7px; align-items: center; justify-content: center; color: var(--ballpark-ink); text-decoration: none}
a:hover {text-decoration: underline; text-underline-offset: 3px}
dd a {min-height: 44px; color: var(--ballpark-action); font-size: 16px}
.stub {position: relative; border-top: 2px dashed var(--ballpark-rule); padding: 22px 7% 26px; display: grid; gap: 10px}
.stub::before, .stub::after {content: ''; position: absolute; width: 19px; height: 19px; border: 1px solid var(--ballpark-rule); border-radius: 50%; top: -11px; background: white}
.stub::before {left: -10px; clip-path: inset(0 0 0 10px)}
.stub::after {right: -10px; clip-path: inset(0 10px 0 0)}
.stub a {border-radius: 9px; font-size: 16px; font-weight: 700; min-height: var(--ballpark-action-height); padding: 8px; border: 1px solid var(--ballpark-rule)}
.stub .book {background: var(--ballpark-action); color: #fff; border-color: transparent}
@container (max-width: 730px) {
  section {grid-template-columns: 100%; gap: 22px}
  .teams {grid-template-columns: repeat(5, 1fr); gap: 6px}
  .team {padding: 8px 2px; justify-items: center; min-height: 70px}
  .city {font-size: 12px}
  .check {top: 5px; right: 4px; width: 15px}
  .field {height: clamp(135px, 39cqi, 210px)}
  h2 + p {font-size: 14px; margin-bottom: 14px}
  .stub {padding: 18px 7% 22px}
}
@container (max-width: 590px) {
  .nickname, .city::before {display: none}
  .team {min-height: 64px; gap: 1px; border-radius: 9px}
  .city {font-size: 11px}
  input:checked + .team .city {visibility: hidden}
  .check {top: 8px; right: calc(50% - 8px); height: 16px; width: 16px}
}
@media (forced-colors: active) {
  input:checked + .team {border: 3px solid Highlight}
}
`;

// Decorative night game, not a seating chart.
const field = html`<svg class="field" viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="dusk" x2="0" y2="1">
      <stop stop-color="var(--ballpark-ink)"/><stop offset=".4" stop-color="#365695"/>
      <stop offset=".7" stop-color="#f09989"/>
    </linearGradient>
    <pattern id="fans" width="14" height="7" patternUnits="userSpaceOnUse">
      <path d="M1 1h3m3 3h2" stroke="#8ab8ed" stroke-width="2"/><path d="M11 2h2M3 5h1" stroke="#fee7a4" stroke-width="2"/>
    </pattern>
    <g id="stand">
      <path fill="#1a345f" d="M0 59h21V45h13v15h15v-8h8v-9h12v17h17V40h18v19h8V48h12v14h15V52h14v6h21V43h13v21h14v28H0Z"/>
      <path stroke="#ecce8a" stroke-dasharray="3 4" d="M90 46h13m-13 4h13m9 4h9M59 48h9m-9 4h9m73 5h11"/>
      <path stroke="#9db5d1" stroke-width="3" d="M32 92V23m112 57V37"/>
      <path stroke="#a6ccfa" stroke-width="16" d="M10 17h44m74 16h32"/>
      <path stroke="#fffce2" stroke-width="5" stroke-dasharray="5 2" d="M12 14h41m-41 6h41m77 10h28m-28 6h28"/>
      <path fill="#122d56" stroke="#a6ccfa" stroke-width="2" d="M-2 59Q63 75 201 69v49H-2Z"/>
      <path fill="url(#fans)" d="M0 63Q66 78 201 72v43H0Z"/>
      <path fill="none" stroke="#1d4373" stroke-width="5" d="M0 83Q70 84 201 81M20 60l15 50m48-40 7 40m59-39 4 33"/>
      <path fill="none" stroke="#ffce6c" stroke-width="2" d="M0 97Q89 85 201 89"/>
    </g>
  </defs>
  <path fill="url(#dusk)" d="M0 0h400v180H0z"/>
  <circle cx="308" cy="28" r="13" fill="#ffe9b0"/>
  <path stroke="#fff" stroke-width="2" d="M91 22h2m103-11h2m91 28h2m-72-15h2m111-13h2"/>
  <use href="#stand"/><use href="#stand" transform="translate(400) scale(-1 1)"/>
  <path fill="#992" stroke="#f5d3a1" stroke-width="2" d="M68 64v48m264 0V64"/>
  <path fill="#27a47c" d="M-5 118Q200 72 405 118v62H-5Z"/>
  <path fill="#208864" d="M-6 119l76-13-45 74H-6Zm101 61 25-80 42-3-8 83zm151 0-8-83 42 3 25 80zm129 0-45-74 76 13v61Z"/>
  <path fill="#d89462" d="M-10 138 166 180h68l176-42v42H-10Zm210 37-90-35q90-46 180 0Z"/>
  <path fill="#24966e" d="m200 128 55 19-55 20-55-20Z"/>
  <path fill="none" stroke="white" stroke-width="2" d="m66 104 134 65 134-65"/>
  <ellipse cx="200" cy="146" rx="11" ry="4" fill="#eab682"/>
  <path stroke="white" stroke-width="3" d="M196 128h8m-53 19h8m82 0h8m-54 22h10m-8-23h6"/>
</svg>`;

const arrow = html`<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 16 16 4M5 4h11v11"/></svg>`;

function ticket({name, city, park, fees, seller}: Club) {
  const guide = name === '두산 베어스' ? '구단 홈페이지' : '입장 요금 안내';
  return html`<div class="hero">
    <div class="identity"><h3>${name}</h3>
      <p class="venue"><svg width="15" height="18" viewBox="0 0 16 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 18Q1.5 12 1.5 8a6.5 6.5 0 1 1 13 0Q14.5 12 8 18Z"/><circle cx="8" cy="8" r="2.2"/></svg>${city} ${park}</p>
    </div>${field}</div>
    <dl><dt>예매처</dt><dd>${seller.name}</dd>
    ${seller.phone ? html`<dt>전화 문의</dt><dd><a href="tel:${seller.phone}">${seller.phone}</a></dd>` : null}</dl>
    <div class="stub">
      <a class="book" href="${seller.url}" target="_blank" rel="noopener noreferrer" aria-label="${name} 예매처 바로가기 (새 창)">예매처 바로가기 ${arrow}</a>
      <a href="${fees}" target="_blank" rel="noopener noreferrer" aria-label="${name} ${guide} (새 창)">${guide} ${arrow}</a>
    </div>`;
}

class GyolBallpark extends LitElement {
  static styles = styles;
  static properties = {selected: {state: true}};
  declare private selected: number;

  constructor() {
    super();
    this.selected = 0;
  }

  render() {
    return html`<section lang="ko" aria-labelledby="heading">
      <div><h2 id="heading">홈 구단 선택</h2><p>홈 구단에 따라 예매처가 달라집니다.</p>
        <div class="teams" role="radiogroup" aria-labelledby="heading">
          ${clubs.map(({name, city, color}, i) => {
            const [sponsor, nickname] = name.split(' ');
            return html`<label><input name="club" type="radio" value="${i}" aria-label="${name} (${city})"
              .checked=${this.selected === i} @change=${() => { this.selected = i; }}>
              <span class="team" style="--club:${color}"><span class="city">${city}</span>
              <b>${sponsor}<span class="nickname"> ${nickname}</span></b>
              <svg class="check" width="19" height="19" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="currentColor"/><path d="m5 10 3 3 7-7" stroke="white" stroke-width="2" fill="none"/></svg></span></label>`;
          })}
        </div>
      </div>
      <article aria-label="홈 경기 예매 안내" aria-live="polite" aria-atomic="true">${ticket(clubs[this.selected])}</article>
    </section>`;
  }
}

customElements.define('gyol-ballpark', GyolBallpark);
