import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {cases,services,previewParts,screenName,siteNames} from './library.ts';
import {esc} from './escape.ts';
import {previewDocument} from './preview-document.ts';
import {profiles} from './cases/profile-registry.ts';
import {colorsFor,frequentAccent} from './color-usage.ts';
import {variantFor} from './cases/catalog-registry.ts';
import {readyForCapture} from './cases/ready-for-capture.ts';

// Run after the client bundles are built. No live sites or authenticated data.
process.chdir(import.meta.dirname);
const targets=process.argv.slice(2);
const includeHome=!targets.length||targets.includes('home');
const selected=targets.length?targets.filter(site=>site!=='home').map(site=>{
  const service=services.find(s=>siteNames[s.slug]===site);
  if(!service)throw new Error(`등록되지 않은 서비스: ${site}`);
  return service;
}):services;
mkdirSync('public/og',{recursive:true});
const browser=await chromium.launch();
try {
  const context=await browser.newContext({offline:true,locale:'ko-KR',reducedMotion:'reduce'});
  const shots=new Map<string,string>();
  const items=new Set(selected.flatMap(service=>service.screens));
  if(includeHome)for(const item of cases)if(item.id==='aladin'||item.id==='clubs')items.add(item);
  for(const item of items){
    const tab=await context.newPage();
    await tab.setViewportSize({width:1080,height:860});
    const {markup,scripts}=previewParts(item);
    await tab.setContent(previewDocument(markup));
    for(const script of scripts)await tab.addScriptTag({path:`public/${script}.js`});
    await tab.locator(`gyol-${item.id}`).waitFor();
    await readyForCapture(tab);
    shots.set(item.id,(await tab.screenshot({animations:'disabled'})).toString('base64'));
    await tab.close();
  }
  const page=await context.newPage();
  await page.setViewportSize({width:1200,height:630});
  await page.route('https://gyol.test/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/site.css'||/^\/fonts\/[\w-]+\.woff2$/.test(path))return route.fulfill({path:`public${path}`});
    return route.abort();
  });
  for(const service of includeHome?[undefined,...selected]:selected){
    const slug=service?.slug??'home';
    const accent=service?frequentAccent(colorsFor(service.slug),variantFor(service.slug)?.modelColors.astra??profiles[service.slug].color):'var(--gyol-page-accent)';
    const title=service?`${esc(service.screens[0].name)}<br>디자인 시스템`:'디자인 시스템<br>하네스';
    const note=service?service.screens.map(screenName).map(esc).join('　/　'):'실제 웹사이트를 분석해 개선안을 제안합니다.';
    const ids=service?service.screens.map(item=>item.id):['aladin','clubs'];
    await page.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><base href="https://gyol.test/"><link rel="stylesheet" href="/site.css"><style>
      html{scrollbar-gutter:auto;overflow:hidden}
      body{font:700 26px/1.4 var(--font-heading);letter-spacing:-.04em;background:var(--gyol-wash)}
      main{position:relative;width:1200px;height:630px;overflow:hidden;padding:64px 0 60px 68px;isolation:isolate}
      main:before{content:'';position:absolute;inset:-120px -150px -120px 704px;background:${accent};transform:rotate(12deg);z-index:-2}
      header{display:flex;align-items:center;gap:14px;font-size:36px;letter-spacing:-.07em}
      h1{max-width:565px;word-break:keep-all;overflow-wrap:anywhere;font-size:66px;line-height:1.18;letter-spacing:-.065em;margin:87px 0 28px;font-weight:900}b{color:${accent}}
      p{color:var(--gyol-muted);font:400 23px/1.6 var(--font-prose)}footer{position:absolute;bottom:56px;font:600 21px/1.2 var(--font-ui);letter-spacing:-.02em}
      img{position:absolute;border:9px solid white;border-radius:18px;box-shadow:0 20px 58px #080c2340,0 1px 6px #2222;width:548px;z-index:-1;transform:rotate(-7deg);left:720px;top:-70px}
      img+img{left:687px;top:303px;transform:rotate(7deg);width:530px}
    </style><main><header><svg width="43" height="38" viewBox="0 0 32 28"><path fill="currentColor" d="M0 0h9v28H0zM12 0h8v17h-8zM23 0h9v28h-9z"/><path fill="var(--gyol-page-accent)" d="M12 20h8v8h-8z"/></svg>화면결</header>
      <h1>${title}<b>.</b></h1><p>${note}</p><footer>gyol.ethansup.net</footer>
      ${ids.map(id=>`<img alt="" src="data:image/png;base64,${shots.get(id)}">`).join('')}</main></html>`);
    await readyForCapture(page);
    await page.screenshot({path:`public/og/${slug}.jpg`,type:'jpeg',quality:92});
  }
} finally {await browser.close();}
