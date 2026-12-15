import archive from './cases.json' with {type:'json'};
import clubs from './clubs.json' with {type:'json'};
import aladin from './aladin.json' with {type:'json'};
import danawa from './danawa.json' with {type:'json'};
import {esc} from './escape.ts';
import type {ProfileId} from './profile.ts';
import {additional,studies,type Example} from './screens.ts';

const byId = Object.fromEntries(archive.map(item=>[item.id,item]));
export type Service = {slug:ProfileId; screens:Example[]};
export const services:Service[] = [
  ...Object.entries(studies).map(([slug,study])=>({slug:slug as ProfileId,screens:study.screens})),
  {slug:'kbo',screens:[clubs,byId.baseball]},
  {slug:'aladin',screens:[aladin,additional.books]},
  {slug:'danawa',screens:[danawa,additional.coffee]},
  {slug:'boardlife',screens:[byId.filter,additional.game]},
  {slug:'garden',screens:[byId.garden,additional.branches]},
];
export const cases = services.flatMap(service=>service.screens);
export const screenName = (item: Example) => item.id === 'baseball' ? '팀 순위' : item.category;
export const serviceFor = (item:Example) => services.find(s=>s.screens.includes(item))!;
export const catalogUrl = (item:Example) => `/components/${serviceFor(item).slug}`;

export function frame(item:Example, passive=false) {
  return `<iframe class="screen-frame" src="/preview/${item.id}" title="${esc(item.name+' '+screenName(item))} 미리보기" ${passive?'inert tabindex="-1" aria-hidden="true"':''} scrolling="no" loading="lazy"></iframe>`;
}

export function scriptFor(item: Example) {
  const {slug} = serviceFor(item);
  if (Object.hasOwn(studies,slug)) return slug;
  return ['aladin','danawa','books','coffee','game'].includes(item.id) ? item.id : 'elements';
}

export function preview(item:Example) {
  const script = scriptFor(item);
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(item.name+' '+screenName(item))}</title>
    <style>body{margin:0;padding:16px;background:white}gyol-${item.id}{display:block} @media(max-width:500px){body{padding:8px}}</style>
    <script src="/${script}.js" defer></script></head><body><gyol-${item.id}></gyol-${item.id}></body></html>`;
}

function tile({screens:[item]}:Service) {
  const href=`/?case=${item.id}`;
  return `<article class="tile"><h2>${esc(item.name)}</h2>
    <div class="preview"><div class="canvas">${frame(item,true)}</div><div class="preview-cover" aria-hidden="true"></div></div>
    <div class="caption"><a href="${href}&amp;view=live">화면 보기 ↗</a>
      <a href="${href}">전후 비교</a><a href="${href}&amp;view=proof">변경 근거</a>
      <a href="${catalogUrl(item)}">컴포넌트</a>
    </div></article>`;
}

export function library(form: string) {
  return `<section id="library" aria-labelledby="library-title">
    <div class="intro"><div><h1 id="library-title">사례 둘러보기</h1>
      <p>화면결은 실제 웹사이트를 분석해 디자인 토큰과 컴포넌트로 정리합니다.</p></div>${form}</div>
    <div class="library-tools"><strong>서비스 ${services.length}개 · 화면 ${cases.length}개</strong></div>
    <div class="tiles">${services.map(tile).join('')}</div>
  </section>`;
}
