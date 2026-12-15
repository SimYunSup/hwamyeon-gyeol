import archive from './cases/archive.json' with {type:'json'};
import clubs from './cases/kbo/kbo-clubs.json' with {type:'json'};
import aladin from './cases/aladin/aladin.json' with {type:'json'};
import danawa from './cases/danawa/danawa.json' with {type:'json'};
import {esc} from './escape.ts';
import type {ProfileId} from './cases/profile-registry.ts';
import {additional,studies,type Example} from './cases/screens-registry.ts';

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
const domain = (host:string)=>host.toLowerCase().replace(/^www\./,'');
const catalogs = new Map(services.flatMap(service=>service.screens.map(screen=>
  [domain(new URL(screen.url).hostname),`/components/${service.slug}`] as const)));
export const catalogForHost=(host:string)=>catalogs.get(domain(host));

export function frame(item:Example, passive=false) {
  return `<gyol-screen-frame><iframe class="screen-frame" src="/preview/${item.id}" title="${esc(item.name+' '+screenName(item))} 미리보기" ${passive?'inert tabindex="-1" aria-hidden="true"':''} scrolling="no" loading="lazy"></iframe></gyol-screen-frame>`;
}

// Keep published links stable while naming source folders and browser bundles after the actual sites.
export const siteNames:Record<ProfileId,string>={
  kbo:'kbo',aladin:'aladin',danawa:'danawa',boardlife:'boardlife',garden:'secret-garden',
  indie:'your-mind',cinema:'megabox',travel:'visit-busan',museum:'mmca',events:'dev-event',
  fonts:'noonnu',outdoors:'jeju-olle',kongjak:'kongjak',
  poclanos:'poclanos',siff:'siff',
};
export function scriptFor(item: Example) {
  const {slug} = serviceFor(item);
  const site=siteNames[slug];
  return Object.hasOwn(studies,slug)||slug==='garden'||item.id===slug ? site : `${site}-${item.id}`;
}

export function preview(item:Example) {
  const script = scriptFor(item);
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(item.name+' '+screenName(item))}</title>
    <style>body{margin:0;padding:16px;background:white}gyol-${item.id}{display:block} @media(max-width:500px){body{padding:8px}}</style>
    <script src="/${script}.js" defer></script></head><body><gyol-${item.id}></gyol-${item.id}></body></html>`;
}

function tile({screens:[item]}:Service,position:number) {
  const href=`/?case=${item.id}`;
  const host=domain(new URL(item.url).hostname);
  return `<article class="tile">
    <div class="tile-heading"><span class="serial">${String(position).padStart(2,'0')}</span>
      <h2><a href="${href}">${esc(item.name)}</a></h2>${host===item.name?'':`<small>${esc(host)}</small>`}</div>
    <div class="preview"><div class="canvas">${frame(item,true)}</div><div class="preview-cover" aria-hidden="true"></div></div>
    <div class="caption"><a href="${href}&amp;view=live">화면 보기 <span aria-hidden="true">↗</span></a>
      <a href="${href}">전후 비교</a><a href="${href}&amp;view=proof">변경 근거</a>
      <a href="${catalogUrl(item)}">컴포넌트</a>
    </div></article>`;
}

const pageSize=9;
const pages=Math.ceil(services.length/pageSize);
export function libraryPage(value:string|null){
  return value && /^[1-9]\d*$/.test(value) ? Math.min(Number(value),pages) : 1;
}
export const libraryPath=(page:number)=>page===1?'/':`/?page=${page}`;
function pagination(current:number){
  if(pages<2)return '';
  const link=(n:number,label:string,rel:string)=>`<a rel="${rel}" href="${libraryPath(n)}">${label}</a>`;
  return `<gyol-case-pages class="library-pages" role="navigation" aria-label="사례 페이지">
    ${current>1?link(current-1,'← 이전','prev'):''}
    ${Array.from({length:pages},(_,i)=>`<a href="${libraryPath(i+1)}" aria-label="${i+1}페이지"${i+1===current?' aria-current="page"':''}>${i+1}</a>`).join('')}
    ${current<pages?link(current+1,'다음 →','next'):''}
  </gyol-case-pages>`;
}
export function library(form: string, current:number) {
  const start=(current-1)*pageSize;
  return `<gyol-case-library id="library" role="region" aria-labelledby="library-title">
    <div class="intro"><div><h1 id="library-title">사례 둘러보기</h1>
      <p>국내 웹사이트의 원본과 개선안을 나란히 놓고, 화면을 이루는 부품을 기록합니다.</p>
      <p class="desktop-note"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="1"/><path d="M12 17v4m-5 0h10"/></svg>정확한 화면 비교와 컴포넌트 확인은 데스크톱을 권장합니다.</p></div>${form}</div>
    <div class="library-tools"><strong>서비스 ${services.length}개 <span>/</span> 화면 ${cases.length}개</strong>
      <gyol-layout-switch></gyol-layout-switch>
    </div>
    <div class="tiles">${services.slice(start,start+pageSize).map((service,i)=>tile(service,start+i+1)).join('')}</div>
    ${pagination(current)}
  </gyol-case-library>`;
}
