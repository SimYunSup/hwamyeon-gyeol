import archive from './cases/archive.json' with {type:'json'};
import clubs from './cases/kbo/kbo-clubs.json' with {type:'json'};
import baseball from './cases/kbo/kbo-baseball.json' with {type:'json'};
import aladin from './cases/aladin/aladin.json' with {type:'json'};
import danawa from './cases/danawa/danawa.json' with {type:'json'};
import {esc} from './escape.ts';
import {previewDocument} from './preview-document.ts';
import {analysisStamp} from './cases/run-dates.ts';
import {revisionFor} from './cases/revisions.ts';
import {designLabel,isModelStudy,isPaired,modelFor,latestRunAt,screenModels,screenQuery,type ScreenModel as Model} from './cases/models.ts';
import type {ProfileId} from './cases/profile-registry.ts';
import {additional,studies,type Example} from './cases/screens-registry.ts';

const byId = Object.fromEntries(archive.map(item=>[item.id,item]));
export type Service = {slug:ProfileId; screens:Example[]};
export const services:Service[] = [
  ...Object.entries(studies).map(([slug,study])=>({slug:slug as ProfileId,screens:study.screens})),
  {slug:'kbo',screens:[clubs,baseball]},
  {slug:'aladin',screens:[aladin,additional.books]},
  {slug:'danawa',screens:[danawa,additional.coffee]},
  {slug:'boardlife',screens:[byId.filter,additional.game]},
  {slug:'garden',screens:[byId.garden,additional.branches]},
];
export const cases = services.flatMap(service=>service.screens);
export const screenName = (item:Example)=>item.category;
export const serviceFor = (item:Example) => services.find(s=>s.screens.includes(item))!;
export const catalogUrl = (item:Example,model:Model='astra') => `/components/${serviceFor(item).slug}${screenQuery(item.id,model).replace('&amp;','?')}`;
const domain = (host:string)=>host.toLowerCase().replace(/^www\./,'');
const catalogs = new Map(services.flatMap(service=>service.screens.map(screen=>
  [domain(new URL(screen.url).hostname),`/components/${service.slug}`] as const)));
export const catalogForHost=(host:string)=>catalogs.get(domain(host));

export function frame(item:Example, passive=false, model:Model='astra', loading:'lazy'|'eager'='lazy') {
  const query=screenQuery(item.id,model).replace('&amp;','?');
  return `<gyol-screen-frame><iframe class="screen-frame" src="/preview/${item.id}${query}" title="${esc(item.name+' '+screenName(item))} 미리보기" ${passive?'inert tabindex="-1" aria-hidden="true"':''} scrolling="no" loading="${loading}"></iframe></gyol-screen-frame>`;
}

// Keep published links stable while naming source folders and browser bundles after the actual sites.
const directories:Partial<Record<ProfileId,string>>={
  garden:'secret-garden',indie:'your-mind',cinema:'megabox',travel:'visit-busan',
  museum:'mmca',events:'dev-event',fonts:'noonnu',outdoors:'jeju-olle',
};
export const siteNames=Object.fromEntries(services.map(({slug})=>[slug,directories[slug]??slug])) as Record<ProfileId,string>;
export function scriptFor(item: Example) {
  const {slug} = serviceFor(item);
  const site=siteNames[slug];
  if(item.entry)return `${site}-${item.entry}`;
  return Object.hasOwn(studies,slug)||slug==='garden'||item.id===slug ? site : `${site}-${item.id}`;
}

// The builder needs every entry; a visitor needs only the active panel's parts.
export function catalogScripts({slug,screens}:Service,active?:Model) {
  const site=siteNames[slug];
  const first=screens[0].id;
  const revision=revisionFor(first);
  if(revision){
    const original=screens[0].model??'astra';
    const scripts=(active?[active]:[original,revision.model]).map(key=>`${site}-${key}-parts`);
    if(active!=='astra'&&screens.some(screen=>screen.entry==='extra'))scripts.push(`${site}-extra-parts`);
    return scripts;
  }
  if(latestRunAt(first)){
    const shell=site==='aladin'?'aladin-search':site;
    const parts=(active?[active]:screenModels(first)).map(key=>`${site}-${key}-parts`);
    return [shell,...parts];
  }
  const scripts=isModelStudy(first)
    ? [...new Set(screens.filter(screen=>!screen.model).map(scriptFor)),`${site}-specimens`]
    : [`${site}-${screens[0].model??'astra'}-parts`];
  if(screens.some(screen=>screen.entry==='extra'))scripts.push(`${site}-extra-parts`);
  if(screens.some(screen=>isPaired(screen.id)))scripts.push(`${site}-additional-astra-parts`);
  return scripts;
}

export function previewParts(item:Example,requestedModel:string|null=null) {
  const {id}=item;
  const element=`<gyol-${id}></gyol-${id}>`;
  const site=siteNames[serviceFor(item).slug];
  const model=modelFor(id,requestedModel);
  if(revisionFor(id,model)||isPaired(id)&&model==='astra')return {markup:element,scripts:[`${site}-additional-${model}`]};
  if(!isModelStudy(id))return {markup:element,scripts:[scriptFor(item)]};
  return {
    markup:`<gyol-${site}-context screen="${id}" data-model="${model}">${element}</gyol-${site}-context>`,
    scripts:[`${site}-context`,`${site}-${model}`],
  };
}
export function preview(item:Example,requestedModel:string|null=null) {
  const {markup,scripts}=previewParts(item,requestedModel);
  return previewDocument(markup,`<title>${esc(item.name+' '+screenName(item))}</title>`+
    scripts.map(script=>`<script src="/${script}.js" defer></script>`).join(''));
}

function tile({slug,screens:[item]}:Service,position:number) {
  const href=`/?case=${item.id}`;
  const host=domain(new URL(item.url).hostname);
  return `<article class="tile">
    <div class="tile-heading"><span class="serial">${String(position).padStart(2,'0')}</span>
      <h2><a href="${href}">${esc(item.name)}</a></h2>
      <small>${host===item.name?'':esc(host)}<span class="design-version">${esc(designLabel(item.id,modelFor(item.id,null),true))}</span>${analysisStamp(slug,latestRunAt(item.id)??revisionFor(item.id)?.run.analyzedAt)}</small></div>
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
export const libraryPath=(page:number)=>`/?page=${page}`;
function pagination(current:number){
  if(pages<2)return '';
  const link=(n:number,label:string,rel:string)=>`<a rel="${rel}" href="${libraryPath(n)}">${label}</a>`;
  return `<gyol-case-pages class="library-pages" role="navigation" aria-label="사례 페이지">
    ${current>1?link(current-1,'← 이전','prev'):''}
    ${Array.from({length:pages},(_,i)=>`<a href="${libraryPath(i+1)}" aria-label="${i+1}페이지"${i+1===current?' aria-current="page"':''}>${i+1}</a>`).join('')}
    ${current<pages?link(current+1,'다음 →','next'):''}
  </gyol-case-pages>`;
}
export const repository=`<a class="repository" href="https://github.com/SimYunSup/hwamyeon-gyeol" target="_blank" rel="noopener noreferrer">
  <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M10.226 17.284c-2.965-.36-5.054-2.493-5.054-5.256 0-1.123.404-2.336 1.078-3.144-.292-.741-.247-2.314.09-2.965.898-.112 2.111.36 2.83 1.01.853-.269 1.752-.404 2.853-.404 1.1 0 1.999.135 2.807.382.696-.629 1.932-1.1 2.83-.988.315.606.36 2.179.067 2.942.72.854 1.101 2 1.101 3.167 0 2.763-2.089 4.852-5.098 5.234.763.494 1.28 1.572 1.28 2.807v2.336c0 .674.561 1.056 1.235.786 4.066-1.55 7.255-5.615 7.255-10.646C23.5 6.188 18.334 1 11.978 1 5.62 1 .5 6.188.5 12.545c0 4.986 3.167 9.12 7.435 10.669.606.225 1.19-.18 1.19-.786V20.63a2.9 2.9 0 0 1-1.078.224c-1.483 0-2.359-.808-2.987-2.313-.247-.607-.517-.966-1.034-1.033-.27-.023-.359-.135-.359-.27 0-.27.45-.471.898-.471.652 0 1.213.404 1.797 1.235.45.651.921.943 1.483.943.561 0 .92-.202 1.437-.719.382-.381.674-.718.944-.943"/></svg>
  GitHub에서 보기 <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 19 19 5M6 5h13v13"/></svg>
</a>`;
export function library(current:number) {
  const start=(current-1)*pageSize;
  return `<gyol-case-library id="library" role="region" aria-labelledby="library-title">
    <div class="intro"><h1 id="library-title">사례 둘러보기</h1>
      <p>서비스별 원본과 시안을 비교해 보세요. ‘이전 시안’은 당시의 설계를 보존한 사례입니다. 동작을 다시 검사해도 설계 버전은 바뀌지 않습니다.</p></div>
    <div class="library-tools"><strong>서비스 ${services.length}개 <span>/</span> 화면 ${cases.length}개</strong>
      <gyol-layout-switch></gyol-layout-switch>
    </div>
    <div class="tiles">${services.slice(start,start+pageSize).map((service,i)=>tile(service,start+i+1)).join('')}</div>
    ${pagination(current)}
  </gyol-case-library>`;
}
