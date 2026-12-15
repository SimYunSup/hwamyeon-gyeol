import {chromium,type Page} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {preview} from '../../library.ts';
import {screens} from './visit-busan-study.ts';
const [{url:listing},{url:detail}]=screens;

process.chdir(import.meta.dirname+'/../..');
const viewport={width:1440,height:1480};
const browser=await chromium.launch();
const page=await browser.newPage({viewport,locale:'ko-KR'});
async function capture(page:Page,id:string,step:'before'|'after',selectors:string[]){
  mkdirSync(`dist/${id}`,{recursive:true});
  await page.evaluate(()=>document.fonts.ready);
  for(const selector of selectors){
    console.log(id,step,await page.locator(selector).first().evaluate((node,selector)=>{
      const {top,width,height}=node.getBoundingClientRect();
      return [selector,...[top,width,height].map(Math.round),getComputedStyle(node).fontSize];
    },selector));
  }
  const png=await page.screenshot({animations:'disabled'});
  const webp=await page.evaluate(async png=>{
    const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
    canvas.getContext('2d')!.drawImage(img,0,0);
    return canvas.toDataURL('image/webp',.92).split(',')[1];
  },png.toString('base64'));
  writeFileSync(`dist/${id}/${step}.webp`,Buffer.from(webp,'base64'));
}
async function photos(selector:string,width:number){
  return page.locator(selector).evaluateAll(async (images,width)=>Promise.all((images as HTMLImageElement[]).map(async i=>{
    await i.decode();
    const c=document.createElement('canvas');c.width=Math.min(width,i.naturalWidth);c.height=Math.round(i.naturalHeight*c.width/i.naturalWidth);
    c.getContext('2d')!.drawImage(i,0,0,c.width,c.height);
    return c.toDataURL('image/webp',.83);
  })),width);
}
async function recommendations(){
  const selector='#resultListSortViewList .cont_box:not(.slick-cloned) a[href*="uc_seq"]';
  await page.locator(selector).first().waitFor({state:'attached',timeout:12000});
  const links=await page.locator(selector).evaluateAll(nodes=>(nodes as HTMLAnchorElement[]).map(a=>{
    const url=new URL(a.href);url.pathname='/index.do';
    return {name:a.title,url:url.href};
  }));
  const images=await photos(`${selector} img`,320);
  return {date:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}),items:links.map((link,i)=>({...link,image:images[i]}))};
}
async function originals(){
  await page.goto(listing,{waitUntil:'domcontentloaded'});
  const [logo]=await photos('header h1 img',120);
  const icons=await photos('.trvList .hot-item:first-child .info span img',40);
  const images=await photos('.trvList .hot-item .box img',460);
  const list=await page.evaluate(async images=>{
    const cats=new Map<string,string[]>();
    const key=(a:HTMLAnchorElement)=>new URL(a.getAttribute('href')!,location.origin).searchParams.get('uc_seq')!;
    for(const b of document.querySelectorAll<HTMLButtonElement>('.tag_box .search_btn[value]:not(.on)')){
      const response=await fetch(`${location.href}&ucc2_seq=${b.value}&order_type=NEW&listCntPerPage2=16`);
      const doc=new DOMParser().parseFromString(await response.text(),'text/html');
      for(const link of doc.querySelectorAll<HTMLAnchorElement>('.hot-item .box a')){
        const id=key(link);cats.set(id,[...cats.get(id)||[],b.innerText.trim()]);
      }
    }
    return [...document.querySelectorAll('.trvList .hot-item')].map((el,i)=>{
      const title=el.querySelector<HTMLAnchorElement>('.info .tit a')!;
      const [views,reviews,likes]=el.querySelector<HTMLElement>('.info span')!.innerText.replaceAll(',','').trim().split(/\s+/).map(Number);
      const url=new URL(title.href);url.pathname='/index.do';url.searchParams.delete('pagingParms');
      return {name:title.innerText.trim(),url:url.href,views,reviews,likes,image:images[i],categories:cats.get(key(title))||[]};
    });
  },images);
  console.table(list.map(({name,categories})=>({name,categories})));
  await capture(page,'places','before',['.search_btn.on','.sort a','.trvList','.hot-item .tit a','.hot-item:nth-child(3) .info span']);
  await page.goto(detail,{waitUntil:'domcontentloaded'});
  await page.locator('#wac0').waitFor();
  const [hero]=await photos('.mainSlider img',1672);
  const gallery=await photos('.vTab01 .flex_box img',1180);
  const paragraphs=(await page.locator('.vTab01 div.cont').allInnerTexts()).map(s=>s.trim()).filter(Boolean);
  console.log(gallery.length,paragraphs.map(s=>s.slice(0,30)));
  await capture(page,'place','before',['.subwrap h4','.mainSlider img','.pyeng .order1','#wac0','.vTab01 img','.vTab01 .cont']);
  const recommended=await recommendations();
  await page.locator('#wac4').click();
  const links=page.locator('.tab_con a[href*="blog.naver.com"]:visible');
  await links.first().waitFor();
  const blogs=await links.evaluateAll(nodes=>(nodes as HTMLAnchorElement[]).slice(0,5).map(a=>({url:a.href,title:a.innerText.trim().split(/\n+/).slice(0,2).join(' · ')})));
  writeFileSync('cases/visit-busan/visit-busan-data.json',JSON.stringify({logo,icons,list,hero,gallery,paragraphs,blogs,recommended}));
}
async function after(){
  const bundle=execFileSync('bun',['build','cases/visit-busan/visit-busan.ts','--target=browser','--format=iife','--loader','.css:text'],{maxBuffer:8*1024*1024});
  await page.route('https://preview.test/visit-busan.js',route=>route.fulfill({contentType:'text/javascript',body:bundle}));
  for(const screen of screens){
    const url=`https://preview.test/preview/${screen.id}`;
    await page.route(url,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:preview(screen)}));
    await page.goto(url);
    await page.locator('main img').first().waitFor();
    await page.locator('img').evaluateAll(images=>Promise.all(images.map(image=>(image as HTMLImageElement).decode())));
    const selectors=screen.id==='places'
      ?['.categories label','section button','gyol-travel-card div img','gyol-travel-card strong']
      :['h1','.hero img','section button','[role=tab]','.article p'];
    await capture(page,screen.id,'after',selectors);
  }
}
try{
  if(process.argv.includes('--recommendations-only')){
    await page.goto(detail,{waitUntil:'domcontentloaded'});
    const snapshot=JSON.parse(readFileSync('cases/visit-busan/visit-busan-data.json','utf8'));
    snapshot.recommended=await recommendations();
    writeFileSync('cases/visit-busan/visit-busan-data.json',JSON.stringify(snapshot));
  }else{
    if(!process.argv.includes('--after-only'))await originals();
    await after();
  }
}finally{await browser.close()}
