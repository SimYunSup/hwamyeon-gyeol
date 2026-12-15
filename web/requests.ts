import { esc } from './escape.ts';
import type { Study } from './generate.ts';

const labels: Record<string, string> = {
  tab: '탭', menuitem: '메뉴 항목', icon: '아이콘', toggle: '토글', select: '선택 상자', button: '버튼',
  link: '링크', heading: '제목', checkbox: '체크 상자', radio: '라디오 버튼', textarea: '여러 줄 입력란',
  input: '입력란', label: '레이블', summary: '요약', progress: '진행 표시', table: '표', cell: '표의 칸',
  navigation: '탐색 메뉴', dialog: '대화 상자', card: '카드', group: '그룹', text: '텍스트', image: '이미지', notice: '안내',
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

function swatch(value: string) {
  // SVG paint can reference external resources. Only the measured RGB syntax is a paint.
  if (!/^rgba?\(\d{1,3}, \d{1,3}, \d{1,3}(?:, (?:0(?:\.\d+)?|1))?\)$/.test(value)) return '';
  return `<svg aria-hidden="true" width="20" height="20"><rect width="20" height="20" fill="${esc(value)}"/></svg>`;
}

function kit(colors: Study['colors']) {
  const palette = colors.flatMap(({value}) => {
    const rgb = /^rgb\((\d{1,3}), (\d{1,3}), (\d{1,3})\)$/.exec(value);
    return rgb ? [rgb.slice(1).map(Number)] : [];
  });
  const accent = palette.find(channels => Math.max(...channels) - Math.min(...channels) > 24) ?? palette[0];
  const brand = accent ? '#' + accent.map(channel => channel.toString(16).padStart(2,'0')).join('') : '';
  return `<details class="kit"><summary>공통 컴포넌트 실행</summary>
    <p>${brand ? '관찰한 색상을' : '기본 색상을'} 적용한 화면결 예시입니다. 원본 사이트의 기능을 복제하지 않습니다.</p>
    <gyol-kit brand="${brand}"></gyol-kit><a href="/elements.js" download="elements.js">Web Components JS 다운로드 ↓</a>
  </details>`;
}

export function reportView({ roles, colors, scales, targets, viewport }: Study): string {
  return `<div class="study">
    <p>분석 화면 ${esc(viewport[0])} × ${esc(viewport[1])} px · 요소와 색상은 사용 횟수가 많은 순으로 최대 16개씩 표시합니다.</p>
    ${kit(colors)}
    <div class="study-columns">
      <table><caption>화면 요소</caption><thead><tr><th>역할</th><th>개수</th><th>스타일 수</th></tr></thead>
        <tbody>${roles.map(({ role, count, styles }) => `<tr><th scope="row">${label(role)}</th><td>${esc(count)}</td><td>${esc(styles)}</td></tr>`).join('')}</tbody>
      </table>
      ${colors.length ? `<table><caption>색상</caption><thead><tr><th>색상 값</th><th>사용 횟수</th></tr></thead>
        <tbody>${colors.map(({ value, count }) => `<tr><th scope="row"><span class="study-color">${swatch(value)}<code>${esc(value)}</code></span></th><td>${esc(count)}</td></tr>`).join('')}</tbody>
      </table>` : ''}
    </div>
    ${scales.length ? `<h3>관찰한 디자인 토큰</h3><dl>${scales.map(({ title, values }) => `<div><dt>${esc(title)}</dt><dd>${values.map(value => `<code>${esc(value)}</code>`).join('')}</dd></div>`).join('')}</dl>` : ''}
    ${targets.length ? `<table><caption>함께 쓰이는 요소</caption><thead><tr><th>유형</th><th>개수</th><th>최소 높이</th><th>글자 크기</th></tr></thead>
      <tbody>${targets.map(({ kind, count, minHeight, fontSize }) => `<tr><th scope="row">${label(kind)}</th><td>${esc(count)}</td><td>${esc(minHeight)}px</td><td>${esc(fontSize)}px</td></tr>`).join('')}</tbody>
    </table>` : ''}
  </div>`;
}

export function publishedStudy(id: string, host: string, updated: number, study: Study) {
  return `<details class="published-study" data-study="${esc(id)}">
    <summary><strong>${esc(host)}</strong><span class="study-palette">${study.colors.slice(0, 6).map(color => swatch(color.value)).join('')}</span>${dateStamp(updated)}</summary>
    ${reportView(study)}
  </details>`;
}

function dialogHead(id: string, title: string) {
  return `<div class="head"><h2 id="${id}">${title}</h2><button class="close" type="button" aria-label="닫기">×</button></div>`;
}

export function application(inline: boolean) {
  const form = `<form id="request-form" method="post" action="/api/requests">
    <div class="address">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.4.5l3-3A5 5 0 0 0 13.3 3.4l-1.8 1.8M14 11a5 5 0 0 0-7.4-.5l-3 3a5 5 0 0 0 7.1 7.1l1.8-1.8"/></svg>
      <input id="request-url" name="url" type="url" maxlength="2048" required aria-label="분석할 공개 페이지 주소" placeholder="분석할 웹사이트 URL" aria-describedby="request-hint" ${inline ? '' : 'autofocus'}>
      <button class="primary" type="submit">분석 신청 <span aria-hidden="true">→</span></button>
    </div>
    <div class="request-options">
      <small id="request-hint">개인정보·로그인 정보·?·#이 없는 공개 HTTPS 주소만 신청할 수 있습니다.</small>
      <details><summary>살펴볼 부분 남기기 (선택)</summary>
        <textarea aria-label="살펴볼 부분" id="request-note" name="note" rows="2" maxlength="350" placeholder="예: 표에서 금액을 비교하기가 어려워요."></textarea>
      </details>
      <label class="request-consent"><input type="checkbox" name="agree" required><span>분석 권한이 있는 페이지이며, 신청 내용 보관과 검토 후 도메인·분석 결과 공개에 동의합니다.</span></label>
      <small>승인 후 화면 요소와 스타일을 자동 분석합니다. 수정 시안은 자동 제작하지 않습니다. 주소와 메모는 운영자만 보며 마지막 처리 30일 후 삭제합니다. 공개 결과는 철회할 때까지 남습니다.</small>
    </div>
    <p class="request-error" role="alert"></p>
  </form>`;
  return inline ? `<div id="request">${form}</div>` : `<dialog id="request" aria-labelledby="request-heading">
    ${dialogHead('request-heading', '화면 분석 신청')}${form}</dialog>`;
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
    <dialog id="review" aria-labelledby="review-heading">
      ${dialogHead('review-heading', '분석 결과 검토')}
      <div id="review-content"></div>
      <p class="request-error" role="alert"></p>
      <button id="publish" class="primary" hidden>검토한 결과 공개하기</button>
    </dialog>
  </section>`;
}

export function requests(records: { id: string; host: string; updated: number; report: string }[]): string {
  return `<section id="reports" aria-labelledby="reports-heading">
    <div class="head"><h2 id="reports-heading">공개 분석 기록</h2>
      <div class="request-actions"><button id="lookup">신청 내역 조회</button><button id="reports-apply" class="primary">분석 신청</button></div>
    </div>
    <p>운영자가 검토한 자동 분석 결과입니다. 도메인을 선택하면 화면 요소와 색상, 치수를 볼 수 있습니다.</p>
    <div id="studies">${records.map(({ id, host, updated, report }) => publishedStudy(id, host, updated, JSON.parse(report))).join('')}</div>
    <p class="request-empty">아직 공개한 분석이 없습니다.</p>
  </section>${receipt()}${ownerPanel()}`;
}
