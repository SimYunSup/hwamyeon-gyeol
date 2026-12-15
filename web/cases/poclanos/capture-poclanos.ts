import {chromium,type Page} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {screens} from './poclanos-study.ts';

process.chdir(import.meta.dirname+'/../..');
const browser=await chromium.launch();
const directory='cases/poclanos';
const [list,detail]=screens;
const viewport=(id:string)=>({width:1440,height:id===list.id?1250:1160});
async function shot(page:Page,id:string,phase:'before'|'after'){
  const png=await page.screenshot({animations:'disabled'});
  const webp=await page.evaluate(async src=>{
    const image=new Image();image.src=src;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    canvas.getContext('2d')!.drawImage(image,0,0);
    return canvas.toDataURL('image/webp',.94).split(',')[1];
  },'data:image/png;base64,'+png.toString('base64'));
  mkdirSync(`dist/${id}`,{recursive:true});
  writeFileSync(`dist/${id}/${phase}.webp`,Buffer.from(webp,'base64'));
  const selectors=id===list.id?(phase==='before'?['.album-wrap img','.alb-title-gr span']:['gyol-poclanos-cover img','gyol-poclanos-cover .title']):
    (phase==='before'?['.album-icons img','.album-tracklist li','.discography h2','.view-more']:['gyol-poclanos-stream img','gyol-poclanos-tracks li','.related h2','gyol-poclanos-story p']);
  for(const selector of selectors)console.log(id,phase,selector,await page.locator(selector).evaluateAll(nodes=>{
    const boxes=nodes.map(n=>n.getBoundingClientRect());
    return {top:Math.round(boxes[0].top),width:Math.round(boxes[0].width),visible:boxes.filter(r=>r.top>=0&&r.bottom<=innerHeight).length};
  }));
}
async function source(){
  const context=await browser.newContext({locale:'ko-KR'});
  let font:Promise<Buffer>|undefined;
  async function open({url,id}:typeof list){
    const page=await context.newPage();await page.setViewportSize(viewport(id));
    page.on('response',response=>{if(response.url().includes('/quicksand/')&&response.request().resourceType()==='font')font??=response.body()});
    await page.goto(url,{waitUntil:'load'});
    await page.waitForFunction(()=>document.elementFromPoint(600,500)?.closest('#page'));
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>('main img'),img=>img.decode()));
    });
    await shot(page,id,'before');return page;
  }
  const [index,album]=await Promise.all([open(list),open(detail)]);
  if(!font)throw Error('Quicksand 웹폰트를 찾지 못했습니다.');
  const quicksand='data:font/woff2;base64,'+(await font).toString('base64');
  const site=await index.evaluate(()=>{
    const svg=(el:Element)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(el.querySelector('svg')!.outerHTML);
    const links=(selector:string)=>Array.from(document.querySelectorAll<HTMLAnchorElement>(selector),a=>({name:a.textContent.trim(),url:a.href}));
    const options=(selector:string)=>links(selector).map(({name,url})=>({name,key:new URL(url).searchParams.get('genre')!}));
    const colors=Array.from(document.querySelectorAll<HTMLAnchorElement>('.color a'),a=>({name:a.title.split('_')[1],key:new URL(a.href).searchParams.get('color')!,fill:a.style.backgroundColor}));
    const socials=Array.from(document.querySelectorAll<HTMLAnchorElement>('.snslink a'),a=>({url:a.href,icon:svg(a)}));
    return {left:links('#menu-renewal-left-menu a'),right:links('#menu-right a'),genres:options('.standard a'),styles:options('.detail a'),colors,
      arrow:svg(document.querySelector('.footer-active>a')!),logo:svg(document.querySelector('.logo.desktop-only a')!),lens:svg(document.querySelector('.search-active a')!),
      address:Array.from(document.querySelectorAll<HTMLElement>('.addrs.desktop-only p'),p=>p.innerText.trim()),socials,next:document.querySelector<HTMLAnchorElement>('.pagination .next')!.href};
  });
  const records=await index.locator('.album-single').evaluateAll(nodes=>nodes.map(n=>({
    title:n.querySelector('.alb-title-gr span')!.textContent.trim(),url:n.querySelector('a')!.href,
    artists:Array.from(n.querySelectorAll<HTMLAnchorElement>('.album-artist'),a=>({name:a.textContent.trim(),url:a.href})),
  })));
  const albums=records.map((record,cover)=>({...record,cover,genres:[] as string[],colors:[] as string[]}));
  for(let i=0;i<albums.length;i+=3){
    await Promise.all(albums.slice(i,i+3).map(async record=>{
      let classes:string[];
      if(record.url===detail.url)classes=await album.locator('article').evaluate(n=>Array.from(n.classList));
      else{
        const response=await context.request.get(record.url);
        if(!response.ok())throw Error(`${record.url}: ${response.status()}`);
        const article=(await response.text()).match(/<article [^>]*class="([^"]+)"/)?.[1];
        if(!article)throw Error(`분류가 없습니다: ${record.url}`);
        classes=article.split(/\s+/);
      }
      record.genres=classes.filter(c=>c.startsWith('download_category-')).map(c=>c.slice('download_category-'.length));
      record.colors=site.colors.filter(c=>classes.includes('download_color-'+c.key.replace(/[가-힣]/g,''))).map(c=>c.key);
    }));
  }
  async function photos(page:Page,selector:string,width:number){
    return page.locator(selector).evaluateAll((nodes,width)=>nodes.map(node=>{
      const img=node as HTMLImageElement;
      const canvas=document.createElement('canvas');canvas.width=Math.min(width,img.naturalWidth);canvas.height=Math.round(img.naturalHeight*canvas.width/img.naturalWidth);
      const ctx=canvas.getContext('2d')!;ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/webp',.9);
    }),width);
  }
  const covers=await photos(index,'.album-wrap img',440);
  const [art]=await photos(album,'.post-thumbnail img',1100);
  const icons=await photos(album,'.album-icons img',96);
  const info=await album.evaluate(()=>({
    title:document.querySelector('.entry-title')!.textContent.trim(),
    artist:{name:document.querySelector('.album-to-artist')!.textContent.trim(),url:document.querySelector<HTMLAnchorElement>('.album-to-artist')!.href},
    facts:Array.from(document.querySelectorAll('.album-info li'),el=>({key:el.querySelector('.title-left')!.textContent.trim(),value:Array.from(el.querySelectorAll(':scope>span:not(.title-left,.comma),:scope>a'),v=>v.textContent.trim()).join(', ')})),
    tracks:Array.from(document.querySelectorAll('.album-tracklist li'),el=>({name:el.querySelector('span:last-child')!.textContent.trim(),title:el.classList.contains('album-title')})),
    story:document.querySelector('.content-desc-wrap p')!.textContent.trim(),
    streams:Array.from(document.querySelectorAll<HTMLAnchorElement>('.album-icons a'),a=>({url:a.href,service:a.querySelector('img')!.src.split('/').pop()!.split('@')[0]})),
    related:Array.from(document.querySelectorAll<HTMLAnchorElement>('.search-single-album a'),a=>({title:a.querySelector('.search-album-title')!.textContent.trim(),url:a.href,artist:Array.from(a.querySelectorAll('.search-artist-title'),n=>n.textContent.trim()).join(', ')})),
  }));
  const relatedCovers=await photos(album,'.search-single-album img',440);
  const related=info.related.map((record,i)=>{
    const j=albums.findIndex(album=>album.url===record.url);return {...record,cover:j<0?covers.push(relatedCovers[i])-1:j};
  });
  writeFileSync(`${directory}/poclanos-data.json`,JSON.stringify({site,quicksand,albums,covers,art,icons,info:{...info,related}})+'\n');
  console.log(albums.map(({title,genres,colors})=>[title,genres,colors]),info.facts,site.address);
  await context.close();
}
try{
  if(!process.argv.includes('--after-only'))await source();
  const temp=mkdtempSync(`${directory}/capture-`);
  try{
    execFileSync('bun',['build',`${directory}/poclanos.ts`,'--target=browser','--format=iife',`--outdir=${temp}`]);
    for(const {id} of screens){
      const page=await browser.newPage({offline:true,locale:'ko-KR',viewport:viewport(id)});
      await page.setContent(`<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-${id}></gyol-${id}></body></html>`);
      await page.addScriptTag({path:join(temp,'poclanos.js')});
      await page.locator('gyol-poclanos-cover').first().waitFor({timeout:5000});
      await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(n=>(n as HTMLImageElement).decode())));
      await page.evaluate(async()=>{await document.fonts.ready});
      await shot(page,id,'after');
    }
  }finally{rmSync(temp,{recursive:true,force:true})}
}finally{await browser.close()}
