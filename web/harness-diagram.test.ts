import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {chromium, type Page} from 'playwright';
import {harnessDiagram} from './harness-diagram.ts';

// Use the rendered boxes, not a text-length estimate. The embedded and
// standalone versions use different fonts and different width constraints.
async function checkFigure(page:Page, layout:'inline'|'paired'|'stacked', example:boolean) {
  const result=await page.evaluate(async()=>{
    await document.fonts.ready;
    const svg=document.querySelector<SVGSVGElement>('.workflow-panel:not([hidden]) .workflow > svg') ?? document.querySelector('svg')!;
    const frame=svg.getBoundingClientRect();
    const visible=(el:Element)=>el.getBoundingClientRect().width>0;
    const panels=[...svg.querySelectorAll('.flow-panel')].filter(visible).map(el=>el.getBoundingClientRect());
    const labels=[...svg.querySelectorAll('text')].filter(visible).map(el=>({text:el.textContent,box:el.getBoundingClientRect()}));
    const clipped=labels.filter(({box:b})=>b.left<frame.left || b.right>frame.right || b.top<frame.top || b.bottom>frame.bottom);
    const overlaps=labels.flatMap(({text,box:a},i)=>labels.slice(i+1).filter(({box:b})=>
      Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1 && Math.min(a.right,b.right)-Math.max(a.left,b.left)>1
    ).map(b=>[text,b.text]));
    const returns=[...svg.querySelectorAll<SVGPathElement>('[data-return]')].filter(visible).map(path=>{
      const length=path.getTotalLength(), matrix=path.getScreenCTM()!;
      const tip=path.getPointAtLength(length).matrixTransform(matrix);
      for(let distance=0;distance<length;distance+=2){
        const {x,y}=path.getPointAtLength(distance).matrixTransform(matrix);
        const hit=labels.find(({box})=>x>box.left && x<box.right && y>box.top && y<box.bottom);
        if(hit)overlaps.push([path.dataset.return!,hit.text]);
      }
      const closest=panels.map((p,i)=>({i,distance:Math.hypot(Math.max(p.left-tip.x,tip.x-p.right,0),Math.max(p.top-tip.y,tip.y-p.bottom,0))}))
        .sort((a,b)=>a.distance-b.distance)[0];
      return [path.dataset.return,closest.i,getComputedStyle(path).markerEnd!=='none'];
    });
    const trace=[...svg.querySelectorAll('.flow-trial')].filter(visible).map(row=>[...row.querySelectorAll('text')].map(cell=>cell.textContent));
    return {clipped:clipped.map(l=>l.text),overlaps,returns,trace,labels:labels.map(l=>l.text),
      stacked:panels.every((p,i)=>!i||panels[i-1].bottom<p.top),
      paired:panels[0].right<panels[1].left && Math.max(panels[0].bottom,panels[1].bottom)<panels[2].top,
      inline:panels.every((p,i)=>!i||panels[i-1].right<p.left),
      overflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.deepEqual(result.clipped,[]);
  assert.deepEqual(result.overlaps,[]);
  assert(!result.overflow);
  assert(result[layout],`Expected ${layout} at ${page.viewportSize()!.width}px`);
  assert.deepEqual(result.returns,[['design',1,true],['original',0,true]]);
  if(!example){
    for(const state of ['일치','의도한 개선','불일치','미확인'])assert(result.labels.includes(state));
    assert(!result.labels.some(label=>label?.includes('알라딘')));
    return;
  }
  // Do not substitute the conditional card benefit for the order amount,
  // or leave the purchase action behind on the return to rental.
  assert.deepEqual(result.trace,[
    ['90일 대여','10,000원','바로대여'], ['구매','18,000원','바로구매'], ['90일 대여','10,000원','바로대여'],
  ]);
}

test('README 그림은 휴대폰에서 세로로 배치하고 밝고 어두운 테마 모두 가격·버튼·복귀 경로를 보존한다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  const pictures=readFileSync(new URL('../README.md',import.meta.url),'utf8').match(/<picture>[\s\S]*?<\/picture>/g)!;
  await page.route('http://localhost/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="ko"><body>${pictures.join('')}</body></html>`});
    if(!/^\/docs\/(workflow|harness-flow)(-(mobile|paired))?\.svg$/.test(path))return route.abort();
    return route.fulfill({contentType:'image/svg+xml',path:fileURLToPath(new URL('..'+path,import.meta.url))});
  });
  // GitHub starts showing the repository sidebar at 768px: the figure
  // suddenly has less space there than at 767px, despite the wider viewport.
  for(const [width,contentWidth,layout,colorScheme] of [
    [390,324,'stacked','dark'],[767,654,'paired','light'],[768,391,'stacked','light'],
    [900,523,'stacked','light'],[1068,611,'paired','dark'],[1280,823,'inline','light'],
    [1440,838,'inline','dark'],
  ] as const){
    await page.setViewportSize({width,height:844});
    await page.emulateMedia({colorScheme});
    await page.goto('http://localhost/');
    const urls=await page.evaluate(()=>Promise.all([...document.images].map(async img=>{
      await img.decode();
      return img.currentSrc;
    })));
    await page.setViewportSize({width:contentWidth,height:1500});
    for(const [i,url] of urls.entries()){
      await page.goto(url);
      await checkFigure(page,layout,i===1);
    }
    const labelSize=await page.evaluate(()=>{
      const label=document.querySelector<SVGTextElement>('.flow-trial text')!;
      return parseFloat(getComputedStyle(label).fontSize)*label.getScreenCTM()!.a;
    });
    assert(labelSize>=13,`Order amounts at ${width}px are only ${labelSize}px`);
  }
});

test('랜딩 그림의 원본·설계안·검사 결과가 작은 화면이나 가로 배치에서 겹치지 않는다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.route('http://localhost/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="ko">
      <link rel="stylesheet" href="site.css"><link rel="stylesheet" href="landing.css">
      <script type="module" src="/web/landing-client.ts"></script>
      <body class="home"><main>${harnessDiagram}</main></body></html>`});
    if(path==='/web/landing-client.ts'||path==='/system/tab-target.ts'){
      return route.fulfill({contentType:'text/javascript',body:stripTypeScriptTypes(readFileSync(new URL(`..${path}`,import.meta.url),'utf8'))});
    }
    return route.fulfill({path:fileURLToPath(new URL(`./public${path}`,import.meta.url))});
  });
  await page.goto('http://localhost/');
  const flow=page.getByRole('tab',{name:'전체 과정'}), example=page.getByRole('tab',{name:'알라딘 적용 예시'});
  for(const width of [320,390,430,500,599,600,768,900,901,1440]){
    await page.setViewportSize({width,height:844});
    const layout=width<600?'stacked':width<=900?'paired':'inline';
    await checkFigure(page,layout,false);
    await flow.press('ArrowRight');
    assert(await example.evaluate(el=>el.matches(':focus[aria-selected=true]')));
    assert.equal(await page.getByRole('tabpanel').count(),1);
    await checkFigure(page,layout,true);
    await example.press('Home');
  }
  await example.click();
  await page.reload();
  assert.equal(await example.getAttribute('aria-selected'),'true');
  await page.goBack();
  await page.waitForFunction(()=>document.querySelector('[role=tab][aria-selected=true]')?.textContent==='전체 과정');
  await page.goForward();
  await page.getByRole('link',{name:/직접 선택/}).waitFor();
});
