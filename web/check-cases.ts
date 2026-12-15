import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium,type Page} from 'playwright';
import {cases,preview,services,siteNames} from './library.ts';
import {page as render} from './page.ts';
import {reasons} from './cases/reasons-registry.ts';

process.chdir(import.meta.dirname);
const selected=process.argv.slice(2);
assert(selected.length,'검증할 서비스 이름을 지정하세요. 예: bun run check:cases your-mind');
const origin='https://gyol.test';
const browser=await chromium.launch();
const context=await browser.newContext({locale:'ko-KR',viewport:{width:1440,height:1000}});
const errors:string[]=[];
context.on('page',tab=>tab.on('pageerror',error=>errors.push(`${tab.url()}: ${error.message}`)));
// Serve the same HTML and bundles without depending on D1, R2 or the source site.
await context.route('**/*',async route=>{
  const url=new URL(route.request().url());
  const path=url.pathname;
  if(url.origin!==origin)return route.abort();
  const screen=cases.find(item=>path===`/preview/${item.id}`);
  if(screen)return route.fulfill({contentType:'text/html',body:preview(screen)});
  const service=services.find(item=>path===`/components/${item.slug}`);
  if(service)return route.fulfill({contentType:'text/html',body:render(url,[],service)});
  if(/^\/[\w.-]+\.(css|js|ico|svg|png)$/.test(path))return route.fulfill({path:`public${path}`});
  return route.abort();
});
async function ready(tab:Page){
  await tab.locator('img').evaluateAll(images=>Promise.all(images.map(img=>(img as HTMLImageElement).decode())));
  await tab.evaluate(async()=>{await document.fonts.ready});
  assert.deepEqual(errors,[]);
  assert(await tab.evaluate(()=>document.body.scrollWidth<=innerWidth),`화면 폭 초과: ${tab.url()}`);
}
async function checkPair(tab:Page,id:string,region?:string){
  const image=(name:string)=>'data:image/webp;base64,'+readFileSync(`dist/${id}/${name}.webp`,'base64');
  const before=image('before'),after=image('after');
  const [size,original]=await tab.evaluate(async sources=>Promise.all(sources.map(async src=>{
    const img=new Image();img.src=src;await img.decode();return {width:img.width,height:img.height};
  })),[after,before]);
  assert.deepEqual(size,original,`${id}: 전후 비교 크기 불일치`);
  assert(before!==after,`${id}: 동일한 전후 파일`);
  assert(reasons(id).includes('<h2>'),`${id}: 변경 근거 없음`);
  await tab.setViewportSize(region?{width:1440,height:1000}:size);
  await ready(tab);
  const box=region?await tab.locator(region).boundingBox():null;
  if(region)assert(box,`${id}: 비교 대상이 보이지 않습니다.`);
  const clip=box?{...size,x:Math.round(box.x+(box.width-size.width)/2),y:Math.round(box.y+(box.height-size.height)/2)}:undefined;
  const live=await tab.screenshot({animations:'disabled',clip});
  // Downsample to suppress WebP noise; compare the entire frame, not just dimensions.
  const difference=await tab.evaluate(async sources=>{
    const canvas=document.createElement('canvas');canvas.width=360;canvas.height=270;
    const ctx=canvas.getContext('2d')!;
    const pixels=[];
    for(const src of sources){
      const img=new Image();img.src=src;await img.decode();
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      pixels.push(ctx.getImageData(0,0,canvas.width,canvas.height).data);
    }
    let delta=0;
    for(let i=0;i<pixels[0].length;i++)delta+=Math.abs(pixels[0][i]-pixels[1][i]);
    return delta/(canvas.width*canvas.height*3);
  },[after,'data:image/png;base64,'+live.toString('base64')]);
  assert(difference<3,`${id}: 실제 화면과 수정 제안이 다릅니다 (평균 색상 차이 ${difference.toFixed(2)})`);
  console.log(`${id}: ${size.width}×${size.height}, 평균 색상 차이 ${difference.toFixed(2)}`);
}
try{
  for(const slug of selected){
    const service=services.find(item=>siteNames[item.slug]===slug||item.screens.some(screen=>screen.id===slug));
    assert(service,`등록되지 않은 서비스 또는 화면: ${slug}`);
    const tab=await context.newPage();
    await tab.goto(`${origin}/components/${service.slug}`);
    await ready(tab);
    const missing=await tab.locator('.spec-view > *').evaluateAll(nodes=>nodes.filter(el=>
      el.localName.startsWith('gyol-')&&(!customElements.get(el.localName)||!el.getBoundingClientRect().height)
    ).map(el=>el.localName));
    assert.deepEqual(missing,[],`${slug}: 렌더링되지 않은 요소 ${missing.join(', ')}`);
    for(const item of service.screens){
      if(siteNames[service.slug]!==slug&&item.id!==slug)continue;
      await tab.goto(`${origin}/preview/${item.id}`);
      await tab.locator(`gyol-${item.id}`).waitFor({timeout:5000});
      await checkPair(tab,item.id,item.comparisonScope?.selector);
      for(const width of [815,1080]){
        await tab.setViewportSize({width,height:900});
        await ready(tab);
      }
    }
    await tab.close();
  }
}finally{await browser.close()}
