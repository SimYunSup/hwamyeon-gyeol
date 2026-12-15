import {cases,services,screenName,catalogUrl,frame,serviceFor} from './library.ts';
import {reasons} from './cases/reasons-registry.ts';
import {esc} from './escape.ts';

type Example = typeof cases[number];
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
    <div class="case-thumbs">${services.map(({screens:group}) => {
      const item = group.find(entry=>entry===cases[index]) ?? group[0];
      return `<a href="${href(item)}"${item === cases[index] ? ' aria-current="page"' : ''}>
        <span class="mini" inert aria-hidden="true">${frame(item,true)}</span>
        <span>${esc(item.name)}<small>${group.map(screenName).map(esc).join(' · ')}</small></span>
      </a>`;
    }).join('')}</div>
  </div>`;
}

function stage(item: Example, view: string) {
  const screens = serviceFor(item).screens;
  const base = media(item);
  const before = `${base}/before.webp?v=5`;
  const after = `${base}/after.webp?v=5`;
  const preview = `<gyol-playground id="playground" ${view==='live'?'':'hidden'} role="region" aria-label="미리보기">
    <div class="run-bar"><strong>${esc(item.name)} · ${esc(screenName(item))}</strong><button type="button" id="reset-demo">초기화</button></div>
    <div id="demo">${frame(item)}</div>
  </gyol-playground>`;
  const navigation = `<nav class="screen-switch" aria-label="${esc(item.name)} 화면">${screens.map(c=>`<a href="${href(c)}&amp;view=${view}" ${item===c?'aria-current="page"':''}>${esc(screenName(c))}</a>`).join('')}</nav>`;
  return `<div class="case-stage"><div class="stage-heading">${navigation}
    <gyol-feedback data-label="${esc(item.name+' · '+screenName(item))}" data-screen="${item.id}"></gyol-feedback></div>
    <div class="case-tools">
      <div class="case-views" role="group" aria-label="검토 자료 선택">
        ${[['compare','전후 비교'],['live','미리보기'],['proof','변경 근거']].map(([key,label])=>`<a data-view="${key}" href="${href(item)}&amp;view=${key}" ${key===view?'aria-current="true"':''}>${label}</a>`).join('')}
        <a href="${catalogUrl(item)}">컴포넌트 ↗</a>
      </div>
      <button id="open-zoom" type="button" aria-haspopup="dialog" aria-label="확대 보기" ${view==='compare'?'':'hidden'}>${icon('M14 4h6v6M4 14v6h6M20 4l-7 7M4 20l7-7')}<span>확대 보기</span></button>
    </div>
    <gyol-comparison id="comparison" ${view==='compare'?'':'hidden'}>
      ${item.comparisonScope?`<p class="comparison-scope">부품 비교 · ${esc(item.comparisonScope.label)}<br>전체 화면은 미리보기에서 볼 수 있습니다.</p>`:''}
      <div class="case-sides">
        <a href="${before}" data-split="100">기존 화면</a>
        <button type="button" data-split="50" title="반씩 보기">${icon('M2 12h20m-5-5 5 5-5 5M7 7l-5 5 5 5')}<span>좌우로 끌어 비교</span></button>
        <a href="${after}" data-split="0">수정 제안</a>
      </div>
      <div class="case-frame">
        <img id="after" src="${after}" loading="lazy" alt="${esc(item.name)} 수정 제안">
        <img id="before" src="${before}" loading="lazy" alt="${esc(item.name)} 기존 화면">
        <div class="case-divider" aria-hidden="true">${icon('m9 7-5 5 5 5m6-10 5 5-5 5')}</div>
        <input id="case-split" type="range" min="0" max="100" value="50" aria-label="기존 화면 비율" aria-valuetext="기존 화면 50%, 수정 제안 50%">
      </div>
    </gyol-comparison>
    <div id="case-proof" ${view==='proof'?'':'hidden'}>${reasons(item.id)}</div>
    ${preview}
  </div>`;
}

function lightbox(item: Example) {
  return `<gyol-case-zoom><dialog id="case-zoom" aria-labelledby="zoom-title">
    <div class="head"><h2 id="zoom-title">${esc(item.name)} · 전후 비교</h2>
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
  </dialog></gyol-case-zoom>`;
}

export function gallery(selected: string, requested: string | null): string {
  const index = cases.findIndex(item => item.id === selected);
  const item = cases[index];
  const view = requested === 'live' || requested === 'proof' ? requested : 'compare';
  return `<gyol-case-gallery id="cases" role="region" aria-labelledby="case-title">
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
    ${stage(item,view)}
    ${lightbox(item)}
  </gyol-case-gallery>`;
}
