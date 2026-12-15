import {cases} from './library.ts';
import {esc} from './escape.ts';

type Example = typeof cases[number];
const sheets = {proof: '변경 근거', tokens: '토큰'};
const number = (n: number) => String(n).padStart(2, '0');
const href = (item: Example) => `/?case=${encodeURIComponent(item.id)}`;
const media = (item: Example) => `/media/${encodeURIComponent(item.id)}`;

function icon(path: string) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${path}"/></svg>`;
}

function picker(index: number) {
  const prev = cases[(index + cases.length - 1) % cases.length];
  const next = cases[(index + 1) % cases.length];
  return `<div class="case-picker" role="navigation" aria-label="사례 선택">
    <div class="case-browse"><h2>사례 둘러보기</h2>
      <a href="${href(prev)}" rel="prev" aria-keyshortcuts="ArrowLeft" aria-label="이전 사례: ${esc(prev.name)}">${icon('M20 12H4m7-7-7 7 7 7')}</a>
      <a href="${href(next)}" rel="next" aria-keyshortcuts="ArrowRight" aria-label="다음 사례: ${esc(next.name)}">${icon('M4 12h16m-7-7 7 7-7 7')}</a>
    </div>
    <div class="case-thumbs">${cases.map((item, i) => `<a href="${href(item)}"${i === index ? ' aria-current="page"' : ''}>
      <span class="mini" inert aria-hidden="true"><gyol-${item.id}></gyol-${item.id}></span>
      <span>${esc(item.name)}<small>${esc(item.category)}</small></span>
      <b aria-hidden="true">${number(i + 1)}</b>
    </a>`).join('')}</div>
  </div>`;
}

function playground(item: Example) {
  const tag = `gyol-${item.id}`;
  const snippet = `<script src="./elements.js" defer></script>\n<${tag}></${tag}>`;
  return `<section id="playground" hidden aria-label="실행 가능한 디자인 시스템">
    <div class="run-bar"><strong>직접 조작해 보세요</strong><button type="button" id="reset-demo">초기화</button></div>
    <div id="demo"><${tag}></${tag}></div>
    <details class="kit"><summary>공통 컴포넌트 · 버튼, 수량, 별점</summary><gyol-kit></gyol-kit></details>
    <div class="run-bar"><h2>Lit Web Components</h2><a href="/elements.js" download="elements.js">JS 다운로드 ↓</a></div>
    <p>내려받은 elements.js와 같은 폴더에 HTML 파일을 만들고 아래 코드를 넣으세요.</p>
    <pre><code>${esc(snippet)}</code></pre>
    <div class="run-actions"><button type="button" id="copy-demo">코드 복사</button><button type="button" id="save-demo" class="primary">실행 파일 저장 (.html)</button></div>
    <p role="status" id="demo-status"></p>
    ${item.id === 'ballpark' ? '' : `<details><summary>전체 컴포넌트 명세</summary><a href="${media(item)}/system.png" target="_blank" rel="noopener"><img loading="lazy" src="${media(item)}/system.png" alt="${esc(item.name)} 컴포넌트 명세 확대"></a></details>`}
  </section>`;
}

function stage(item: Example) {
  const base = media(item);
  return `<div class="case-stage">
    <div class="case-tools">
      <div class="case-views" role="group" aria-label="검토 자료 선택">
        <a data-view="compare" href="${href(item)}" aria-current="true">전후 비교</a>
        <a data-view="live" href="${href(item)}&amp;view=live">디자인 시스템</a>
        ${item.id === 'ballpark' ? '' : Object.entries(sheets).map(([key, label]) => `<a data-view="${key}" href="${base}/${key}.png">${label}</a>`).join('')}
      </div>
      <button id="open-zoom" type="button" aria-haspopup="dialog" aria-label="확대 보기">${icon('M14 4h6v6M4 14v6h6M20 4l-7 7M4 20l7-7')}<span>확대 보기</span></button>
    </div>
    <div id="comparison">
      <div class="case-sides">
        <a href="${base}/before.webp" data-split="100">기존 화면</a>
        <button type="button" data-split="50" title="반씩 보기">${icon('M2 12h20m-5-5 5 5-5 5M7 7l-5 5 5 5')}<span>좌우로 끌어 비교</span></button>
        <a href="${base}/after.webp" data-split="0">수정 제안</a>
      </div>
      <div class="case-frame">
        <img id="after" src="${base}/after.webp" loading="lazy" alt="${esc(item.name)} 수정 제안">
        <img id="before" src="${base}/before.webp" loading="lazy" alt="${esc(item.name)} 기존 화면">
        <div class="case-divider" aria-hidden="true">${icon('m9 7-5 5 5 5m6-10 5 5-5 5')}</div>
        <input id="case-split" type="range" min="0" max="100" value="50" aria-label="기존 화면 비율" aria-valuetext="기존 화면 50%, 수정 제안 50%">
      </div>
    </div>
    <button id="case-sheet" type="button" hidden></button>
    ${playground(item)}
  </div>`;
}

function lightbox(item: Example) {
  return `<dialog id="case-zoom" aria-labelledby="zoom-title">
    <div class="head"><h2 id="zoom-title">${esc(item.name)} · <span></span></h2>
      <button type="button" class="close" aria-label="닫기">×</button>
    </div>
    <div class="zoom-tools">
      <div id="zoom-versions" role="group" aria-label="화면 전환">
        <button type="button" data-version="before">기존 화면</button>
        <button type="button" data-version="after">수정 제안</button>
      </div>
      <div class="zoom-scale" role="group" aria-label="배율 조절">
        <button type="button" id="zoom-out" aria-label="축소" aria-keyshortcuts="-">−</button>
        <output id="zoom-percent" aria-label="배율"></output>
        <button type="button" id="zoom-in" aria-label="확대" aria-keyshortcuts="+">+</button>
        <button type="button" id="zoom-fit" aria-keyshortcuts="0">폭 맞춤</button>
      </div>
    </div>
    <div id="zoom-pan" role="region" tabindex="0" autofocus aria-label="끌거나 방향키로 이미지 이동"></div>
  </dialog>`;
}

export function gallery(selected: string): string {
  const index = Math.max(0, cases.findIndex(item => item.id === selected));
  const item = cases[index];
  return `<section id="cases" aria-labelledby="case-title">
    <div class="case-sidebar">
      <div class="case-heading">
        <p><span>${number(index + 1)} / ${number(cases.length)}</span>${esc(item.name)} · ${esc(item.category)}</p>
        <h1 id="case-title">${esc(item.title)}</h1>
      </div>
      <div class="case-notes">
        <p>${esc(item.desc)}</p>
        <ul>${item.metrics.map(metric => `<li>${esc(metric)}</li>`).join('')}</ul>
        <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">원본 사이트 ${icon('M5 19 19 5M6 5h13v13')}</a>
      </div>
      ${picker(index)}
    </div>
    ${stage(item)}
    ${lightbox(item)}
  </section>`;
}
