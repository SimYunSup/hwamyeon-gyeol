import {existsSync,mkdirSync} from 'node:fs';
import {dotumPath,proseCSS} from './prose-font.ts';
import {chromium} from 'playwright';
import {cases,services,previewParts,screenName,siteNames} from './library.ts';
import {esc} from './escape.ts';
import {renderOffline} from './study-media.ts';
import {profiles} from './cases/profile-registry.ts';
import {colorsFor,frequentAccent} from './color-usage.ts';
import {aladinSource} from './aladin-palette.ts';
import {variantFor} from './cases/catalog-registry.ts';
import {readyForCapture} from './cases/ready-for-capture.ts';
import {revisionFor} from './cases/revisions.ts';

// Run after the client bundles are built. No live sites or authenticated data.
process.chdir(import.meta.dirname);
const targets=process.argv.slice(2);
const includeHome=!targets.length||targets.includes('home');
const homeExamples=['aladin','bikeguide'];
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
  // The cover has two image slots. Keep the full task count in the caption.
  const items=new Set(selected.flatMap(service=>service.screens.slice(0,2)));
  if(includeHome)for(const item of cases)if(homeExamples.includes(item.id))items.add(item);
  for(const item of items){
    const tab=await context.newPage();
    await tab.setViewportSize({width:1080,height:860});
    await renderOffline(tab,previewParts(item));
    await tab.locator(`gyol-${item.id}`).waitFor();
    await readyForCapture(tab);
    shots.set(item.id,(await tab.screenshot({animations:'disabled'})).toString('base64'));
    await tab.close();
  }
  const page=await context.newPage();
  await page.setViewportSize({width:1200,height:630});
  const font=process.env.GYOL_OFFLINE_DOTUM??`public${dotumPath}`;
  const dotum=existsSync(font);
  await page.route('https://gyol.test/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path===dotumPath&&dotum)return route.fulfill({path:font,contentType:'font/ttf',headers:{'Access-Control-Allow-Origin':'*'}});
    if(path==='/site.css'||/^\/fonts\/[\w-]+\.woff2$/.test(path))return route.fulfill({path:`public${path}`,headers:{'Access-Control-Allow-Origin':'*'}});
    return route.abort();
  });
  for(const service of includeHome?[undefined,...selected]:selected){
    const slug=service?.slug??'home';
    const accent=slug==='aladin'?aladinSource.cart:service?frequentAccent(colorsFor(service.slug),revisionFor(service.screens[0].id,'astra')?.color??variantFor(service.slug)?.modelColors.astra??profiles[service.slug].color):'var(--gyol-page-accent)';
    const title=service?`${esc(service.screens[0].name)}<br>디자인 시스템`:'디자인 시스템<br>하네스';
    const note=service?service.screens.slice(0,2).map(screenName).map(esc).join('　/　')+
      (service.screens.length>2?` 외 ${service.screens.length-2}개 화면`:''):'원본에서 컴포넌트와 토큰을 찾고<br>두 화면에서 함께 쓸 규칙을 확인합니다.';
    const ids=service?service.screens.slice(0,2).map(item=>item.id):homeExamples;
    await page.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><base href="https://gyol.test/"><link rel="stylesheet" href="/site.css"><style>
      ${proseCSS(dotum)}
      html{scrollbar-gutter:auto;overflow:hidden}
      body{font:700 26px/1.4 var(--font-heading);letter-spacing:-.04em;background:var(--gyol-wash)}
      main{position:relative;width:1200px;height:630px;overflow:hidden;padding:64px 0 60px 68px;isolation:isolate}
      main:before{content:'';position:absolute;inset:-120px -150px -120px 704px;background:${accent};transform:rotate(12deg);z-index:-2}
      header{display:flex;align-items:center;gap:14px;font-size:36px;letter-spacing:-.07em}
      h1{max-width:565px;word-break:keep-all;overflow-wrap:anywhere;font-size:66px;line-height:1.18;letter-spacing:-.065em;margin:87px 0 28px;font-weight:900}b{color:${accent}}
      p{max-width:550px;color:var(--gyol-muted);font:400 23px/1.6 var(--font-prose)}footer{position:absolute;bottom:56px;font:600 21px/1.2 var(--font-ui);letter-spacing:-.02em}
      img{position:absolute;border:9px solid white;border-radius:18px;box-shadow:0 20px 58px #080c2340,0 1px 6px #2222;width:548px;z-index:-1;transform:rotate(-7deg);left:720px;top:-70px}
      img+img{left:687px;top:303px;transform:rotate(7deg);width:530px}
    </style><main><header><svg width="43" height="38" viewBox="0 0 32 28"><path fill="currentColor" d="M0 0h9v28H0zM12 0h8v17h-8zM23 0h9v28h-9z"/><path fill="var(--gyol-page-accent)" d="M12 20h8v8h-8z"/></svg>화면결</header>
      <h1>${title}<b>.</b></h1><p>${note}</p><footer>gyol.ethansup.net</footer>
      ${ids.map(id=>`<img alt="" src="data:image/png;base64,${shots.get(id)}">`).join('')}</main></html>`);
    await readyForCapture(page);
    if(dotum&&!await page.evaluate(()=>document.fonts.check('23px "KoPub Dotum"','화면')))throw Error('KoPub 돋움 로드 실패');
    if(await page.evaluate(()=>document.querySelector('p')!.getBoundingClientRect().bottom>document.querySelector('footer')!.getBoundingClientRect().top))
      throw Error(`${slug}: 공유 이미지 설명이 하단 주소를 가립니다.`);
    await page.screenshot({path:`public/og/${slug}.jpg`,type:'jpeg',quality:92});
  }
} finally {await browser.close();}
