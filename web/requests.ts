import { esc } from './escape.ts';
import type { Study } from './generate.ts';
import { isSurfaceLimit, surfaceLabel } from '../src/screen/observe-screen.ts';
import { pieceLabel, roleBasis } from '../src/screen/screen-inventory.ts';
import { reportScales } from '../src/screen/screen-scales.ts';

const labels: Record<string, string> = {
  tab: '탭', menuitem: '메뉴 항목', icon: '아이콘', toggle: '토글', select: '선택 상자', button: '버튼',
  link: '링크', heading: '제목', checkbox: '체크 상자', radio: '라디오 버튼', textarea: '여러 줄 입력란',
  input: '입력란', slider: '슬라이더', label: '레이블', summary: '요약', progress: '진행 막대', meter: '측정 막대',
  spinbutton:'숫자 조절', colorInput:'색상 선택',
  statusHistoryBar: '상태 이력 막대', table: '표', cell: '표의 칸',
  navigation: '탐색 영역', dialog: '대화 상자', card: '카드', group: '그룹', text: '텍스트', image: '그림 자료', notice: '안내',
  comparison: '비교', terms: '약관', period: '기간 선택', carousel: '슬라이드', steps: '단계', 'image-strip': '이미지 목록',
};

function label(key: string) {
  return esc(Object.hasOwn(labels, key) ? labels[key] : key);
}

const calendar = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium' });
export function dateStamp(seconds: number) {
  const date = new Date(seconds * 1000);
  return `<time datetime="${date.toISOString()}">${calendar.format(date)}</time>`;
}

function swatch(value:string,usage?:string) {
  // SVG paint can reference external resources. Accept literal measured colors only.
  if (!/^(?:#[\da-f]{6}|rgba?\(\d{1,3}, \d{1,3}, \d{1,3}(?:, (?:0(?:\.\d+)?|1))?\))$/i.test(value)) return '';
  return `<svg aria-hidden="true" width="20" height="20">${usage?`<title>${esc(value)} · ${esc(usage)}</title>`:''}<rect width="20" height="20" fill="${esc(value)}"/></svg>`;
}


function observationLabel(version?:string){
  return version?`화면결 v${esc(version)}로 분석`:'이전 분석 · 버전 미기록';
}

export function reportView({ roles, colors, scales, targets, viewport, pieces, navigation, limit, pluginVersion, measuredAt }: Study): string {
  const ramps=reportScales(colors,scales);
  const reasons=new Map<string,string>();
  if(navigation){
    const {included,excluded}=navigation;
    const managed=included?`${esc(included)}곳은 하위 링크 목록을 여는 제어가 있습니다. 실제 열기·닫기와 초점 이동은 별도로 확인해야 합니다.`:'';
    const plain=excluded?`${esc(excluded)}곳은 하위 목록 제어가 확인되지 않아 독립 메뉴로 세지 않았습니다.`:'';
    reasons.set('내비게이션',[managed,plain].filter(Boolean).join(' '));
  }
  const observed=pieces?.map(({kind,variant,count})=>{
    if(kind==='itemList'&&variant==='menu')return '';
    const match=pieceLabel(kind,variant);
    const basis=roleBasis(kind);
    if(match&&basis)reasons.set(match.name,basis);
    return match?`<tr><th scope="row">${match.name}</th><td>${match.label}</td><td>${esc(count)}</td></tr>`:'';
  }).join('');
  for(const {role} of roles){
    const basis=roleBasis(role);
    if(basis&&Object.hasOwn(labels,role))reasons.set(labels[role],basis);
    if(role==='image')reasons.set('그림 자료','표지·포스터 등은 원래 화면의 자료로 남깁니다. 그림 자체를 별도 컴포넌트로 세지 않습니다.');
  }
  return `<div class="study">
    ${isSurfaceLimit(limit) ? `<p><strong>${esc(surfaceLabel(limit))}</strong> · 본문 전체를 확인한 결과가 아닙니다.</p>` : ''}
    <p>${observationLabel(pluginVersion)}${measuredAt?` · ${dateStamp(measuredAt)}`:''} · ${esc(viewport[0])} × ${esc(viewport[1])} px</p>
    <p>로그인하지 않고 스크립트를 끈 첫 화면을 관찰했습니다. 동적으로 불러오는 내용은 빠질 수 있습니다. 요소와 색상은 사용 횟수가 많은 순서입니다.</p>
    ${observed?`<table><caption>화면에서 찾은 구성과 변형</caption><thead><tr><th>구성</th><th>변형</th><th>개수</th></tr></thead><tbody>${observed}</tbody></table>`:''}
    ${reasons.size?`<h3>분류 근거</h3>${[...reasons].map(([name,text])=>`<p><strong>${name}</strong> ${text}</p>`).join('')}`:''}
    <div class="study-columns">
      <table><caption>원본 요소별 스타일</caption><thead><tr><th>역할</th><th>개수</th><th>스타일 수</th></tr></thead>
        <tbody>${roles.map(({ role, count, styles }) => `<tr><th scope="row">${label(role)}</th><td>${esc(count)}</td><td>${esc(styles)}</td></tr>`).join('')}</tbody>
      </table>
      ${colors.length ? `<table><caption>색상</caption><thead><tr><th>색상 값</th><th>사용 횟수</th></tr></thead>
        <tbody>${colors.map(({ value, count }) => `<tr><th scope="row"><span class="study-color">${swatch(value)}<code>${esc(value)}</code></span></th><td>${esc(count)}</td></tr>`).join('')}</tbody>
      </table>` : ''}
    </div>
    ${ramps.length?`<h3>디자인 토큰 · 12단계</h3><p>밑줄은 이 화면에서 측정한 값입니다. 나머지는 제안한 단계입니다.</p>
    <dl>${ramps.map(({title,steps})=>`<div><dt>${esc(title)}</dt><dd>${steps.map(({value,observed},i)=>
      `<span class="study-step${observed?' observed':''}" title="${esc(value)}" aria-label="${i+1}단계 ${observed?'실측':'제안'} ${esc(value)}">${swatch(value)||`<code>${esc(value)}</code>`}${String(i+1).padStart(2,'0')}</span>`).join('')}</dd></div>`).join('')}</dl>`:''}
    ${targets.length ? `<table><caption>함께 쓰이는 요소</caption><thead><tr><th>유형</th><th>개수</th><th>최소 높이</th><th>글자 크기</th></tr></thead>
      <tbody>${targets.map(({ kind, count, minHeight, fontSize }) => `<tr><th scope="row">${label(kind)}</th><td>${esc(count)}</td><td>${esc(minHeight)}px</td><td>${esc(fontSize)}px</td></tr>`).join('')}</tbody>
    </table>` : ''}
  </div>`;
}

export function publishedStudy(id: string, host: string, updated: number, study: Study, catalog?:string) {
  const palette=study.colors.toSorted((a,b)=>b.count-a.count).slice(0,6).map(c=>swatch(c.value,`원본 ${c.count}회`));
  return `<article class="published-study" data-study="${esc(id)}">
    <header><div><strong>${esc(host)}</strong><small>${observationLabel(study.pluginVersion)}</small></div>
      <span class="study-palette">${palette.join('')}</span>${dateStamp(study.measuredAt??updated)}
      ${catalog?`<a href="${esc(catalog)}">컴포넌트 시안 ↗</a>`:''}</header>
    <details><summary>${esc(host)} 화면 분석 결과</summary>${reportView(study)}</details>
  </article>`;
}

function dialogHead(id: string, title: string) {
  return `<div class="head"><h2 id="${id}">${title}</h2><button class="close" type="button" aria-label="닫기">×</button></div>`;
}

export function requestStarter() {
  return `<form id="request-starter" class="address">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.4.5l3-3A5 5 0 0 0 13.3 3.4l-1.8 1.8M14 11a5 5 0 0 0-7.4-.5l-3 3a5 5 0 0 0 7.1 7.1l1.8-1.8"/></svg>
      <input id="quick-url" type="text" inputmode="url" maxlength="2048" aria-label="분석할 웹사이트 URL" placeholder="분석할 웹사이트 URL">
      <button class="primary" type="submit" aria-haspopup="dialog">분석 신청 <span aria-hidden="true">→</span></button>
    </form>`;
}

export function application() {
  return `<gyol-request-center><dialog id="request" aria-labelledby="request-heading">
    ${dialogHead('request-heading', '화면 분석 신청')}
    <p>운영자가 승인하면 공개 페이지의 화면 요소와 스타일을 분석합니다.</p>
    <form id="request-form" method="post" action="/api/requests">
      <label for="request-url">웹사이트 URL</label>
      <input id="request-url" name="url" type="url" maxlength="2048" required placeholder="https://example.org" aria-describedby="request-hint" autofocus>
      <small id="request-hint">로그인 없이 열리는 HTTPS 주소를 입력하세요. 개인정보와 ?, #은 제외해 주세요.</small>
      <label for="request-note">살펴볼 부분 <small>선택</small></label>
      <textarea id="request-note" name="note" rows="3" maxlength="350" placeholder="예: 표에서 금액을 비교하기가 어려워요."></textarea>
      <p class="request-notice">주소와 메모는 운영자만 확인하며 마지막 처리 후 30일이 지나면 삭제합니다. 검토 후 도메인과 분석 결과가 공개될 수 있습니다.</p>
      <p class="request-error" role="alert"></p>
      <button type="submit" class="primary">신청하기</button>
    </form>
  </dialog>${receipt()}</gyol-request-center>`;
}

function receipt() {
  return `<dialog id="receipt" aria-labelledby="receipt-heading">
    ${dialogHead('receipt-heading', '신청 내역 조회')}
    <form id="receipt-form" method="dialog">
      <label for="receipt-id">접수 번호</label>
      <div class="request-actions"><input id="receipt-id" name="id" required maxlength="36" autocomplete="off" spellcheck="false" autofocus>
      <button type="submit" class="primary">조회</button></div>
      <p class="request-error" role="alert"></p>
    </form>
    <div id="receipt-result" role="status"></div>
  </dialog>`;
}

function ownerPanel() {
  return `<section id="private" hidden aria-labelledby="owner-heading">
    <div class="head"><h2 id="owner-heading">신청 관리</h2>
      <div class="request-actions"><button id="owner-refresh">새로고침</button><button id="owner-exit">관리 종료</button></div>
    </div>
    <p>승인하면 자동 분석을 시작합니다. 결과를 검토한 뒤 공개 여부를 결정하세요.</p>
    <p id="owner-status" role="status"></p>
    <div id="queue"></div>
    <div class="request-actions" id="owner-pages" hidden>
      <button id="owner-prev">이전</button><span id="owner-page"></span><button id="owner-next">다음</button>
    </div>
    <section aria-labelledby="feedback-heading">
      <div class="head"><h2 id="feedback-heading">사례 피드백</h2><button id="feedback-refresh">의견 새로고침</button></div>
      <div id="feedback-list"></div><button id="feedback-more" hidden>이전 의견 더 보기</button>
    </section>
    <dialog id="review" aria-labelledby="review-heading">
      ${dialogHead('review-heading', '분석 결과 검토')}
      <div id="review-content"></div>
      <p class="request-error" role="alert"></p>
      <button id="publish" class="primary" hidden>검토한 결과 공개하기</button>
    </dialog>
  </section>`;
}

export function requests(records: { id: string; host: string; updated: number; report: string }[], catalogForHost:(host:string)=>string|undefined): string {
  return `<section id="reports" aria-labelledby="reports-heading">
    <div class="head"><h2 id="reports-heading">공개 분석 기록</h2>
      <div class="request-actions"><button id="lookup">신청 내역 조회</button><button id="reports-apply" class="primary">분석 신청</button></div>
    </div>
    <div id="studies">${records.map(({ id, host, updated, report }) => publishedStudy(id, host, updated, JSON.parse(report),catalogForHost(host))).join('')}</div>
    <p class="request-empty">아직 공개한 분석이 없습니다.</p>
  </section>${ownerPanel()}`;
}
