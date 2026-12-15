import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {cases,services,scriptFor,screenName} from './library.ts';
import {esc} from './escape.ts';
import {profiles} from './cases/profile-registry.ts';

// Run after the client bundles are built. No live sites or authenticated data.
process.chdir(import.meta.dirname);
mkdirSync('public/og',{recursive:true});
const browser=await chromium.launch();
try {
  const context=await browser.newContext({offline:true,locale:'ko-KR',reducedMotion:'reduce'});
  const shots=new Map<string,string>();
  for(const item of cases){
    const tab=await context.newPage();
    await tab.setViewportSize({width:1080,height:860});
    await tab.setContent(`<!doctype html><html lang="ko"><style>body{margin:24px}</style><gyol-${item.id}></gyol-${item.id}></html>`);
    await tab.addScriptTag({path:`public/${scriptFor(item)}.js`});
    await tab.locator(`gyol-${item.id}`).waitFor();
    await tab.evaluate(async()=>{
      await document.fonts.ready;
      const images:Promise<void>[]=[];
      function collect(root:Document|ShadowRoot){
        for(const el of root.querySelectorAll('*')){
          if(el.shadowRoot)collect(el.shadowRoot);
          if(el instanceof HTMLImageElement)images.push(el.decode());
        }
      }
      collect(document);
      await Promise.all(images);
    });
    shots.set(item.id,(await tab.screenshot({animations:'disabled'})).toString('base64'));
    await tab.close();
  }
  const page=await context.newPage();
  await page.setViewportSize({width:1200,height:630});
  for(const service of [undefined,...services]){
    const slug=service?.slug??'home';
    const accent=service?profiles[service.slug].color:'#d43c19';
    const title=service?`${esc(service.screens[0].name)}<br>디자인 시스템`:'실제 웹 화면에서<br>찾은 디자인 시스템';
    const note=service?service.screens.map(screenName).map(esc).join('　/　'):'화면 비교　/　컴포넌트 미리보기';
    const ids=service?service.screens.map(item=>item.id):['aladin','clubs'];
    await page.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><style>
      *{box-sizing:border-box}body{margin:0;color:#151515;font:700 26px/1.4 'Malgun Gothic',sans-serif;letter-spacing:-.04em;background:#fbfaf7}
      main{position:relative;width:1200px;height:630px;overflow:hidden;padding:64px 0 60px 68px;isolation:isolate}
      main:before{content:'';position:absolute;inset:-120px -150px -120px 704px;background:${accent};transform:rotate(12deg);z-index:-2}
      header{display:flex;align-items:center;gap:14px;font-size:36px;letter-spacing:-.07em}
      h1{font-size:66px;line-height:1.18;letter-spacing:-.065em;margin:87px 0 28px;font-weight:900}b{color:${accent}}
      p{margin:0;color:#525252;font-size:23px;font-weight:500}footer{position:absolute;bottom:56px;font:600 21px/1.2 system-ui;letter-spacing:-.02em}
      img{position:absolute;border:9px solid white;border-radius:18px;box-shadow:0 20px 58px #080c2340,0 1px 6px #2222;width:548px;z-index:-1;transform:rotate(-7deg);left:720px;top:-70px}
      img+img{left:687px;top:303px;transform:rotate(7deg);width:530px}
    </style><main><header><svg width="43" height="38" viewBox="0 0 32 28"><path fill="#151515" d="M0 0h9v28H0zM12 0h8v17h-8zM23 0h9v28h-9z"/><path fill="#cf3815" d="M12 20h8v8h-8z"/></svg>화면결</header>
      <h1>${title}<b>.</b></h1><p>${note}</p><footer>gyol.ethansup.net</footer>
      ${ids.map(id=>`<img alt="" src="data:image/png;base64,${shots.get(id)}">`).join('')}</main></html>`);
    await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode())));
    await page.screenshot({path:`public/og/${slug}.jpg`,type:'jpeg',quality:92});
  }
} finally {await browser.close();}
