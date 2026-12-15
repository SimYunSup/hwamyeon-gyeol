import {chromium,type Page} from 'playwright';
import {mkdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

process.chdir(import.meta.dirname);
const browser=await chromium.launch();
const site='https://discuss.pytorch.kr/';
const article=site+'t/pixel-agents-claude-code/12855';
const viewport={width:1440,height:1200};
async function webp(page:Page,source:Buffer,width:number,quality:number){
  return page.evaluate(async ({src,width,quality})=>{
    const img=new Image();img.src='data:image/png;base64,'+src;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=Math.min(img.width,width);canvas.height=Math.round(img.height*canvas.width/img.width);
    const ctx=canvas.getContext('2d')!;ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/webp',quality);
  },{src:source.toString('base64'),width,quality});
}
async function capture(page:Page,id:string,phase:'before'|'after'){
  mkdirSync(`dist/${id}`,{recursive:true});
  await page.evaluate(async()=>{await document.fonts.ready});
  const mask=id==='topic'&&phase==='before'?[page.locator('.topic-avatar,.topic-meta-data .names a')]:[];
  const png=await page.screenshot({animations:'disabled',mask,maskColor:'#e4e8ec'});
  writeFileSync(`dist/${id}/${phase}.webp`,Buffer.from((await webp(page,png,viewport.width,.95)).split(',')[1],'base64'));
}
async function source(){
  const page=await browser.newPage({viewport,locale:'ko-KR'});
  await page.goto(site);await page.waitForSelector('.category-list .featured-topic');
  const boards=await page.locator('.category-list tbody tr').evaluateAll(rows=>rows.map(row=>{
    const a=row.querySelector<HTMLAnchorElement>('.category-title-link')!;
    const cell=row.querySelector<HTMLElement>('td.category')!;
    const posts=[...row.querySelectorAll('.featured-topic')].map(post=>{
      const title=post.querySelector<HTMLAnchorElement>('a.title')!;
      const time=post.querySelector<HTMLElement>('.relative-date')!;
      return {title:title.innerText.trim(),url:title.href,date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(Number(time.dataset.time)).replaceAll('-','.')};
    });
    return {name:a.innerText.trim(),url:a.href,color:cell.style.getPropertyValue('--category-badge-color').trim(),activity:row.querySelector<HTMLElement>('.topics')!.innerText.trim(),posts};
  }));
  console.table(boards.map(({name,activity,posts,color})=>({name,activity,count:posts.length,color})));
  await capture(page,'topics','before');
  await page.goto(article);await page.waitForSelector('.cooked h2');
  const info=await page.evaluate(async()=>{
    const logo=document.querySelector<HTMLImageElement>('#site-logo')!;
    const image=document.querySelector<HTMLImageElement>('.cooked .lightbox img')!;
    await Promise.all([image.decode(),logo.decode(),document.fonts.ready]);
    const tags=[...document.querySelectorAll<HTMLAnchorElement>('#topic-title .discourse-tag')].map(a=>({name:a.innerText,url:a.href}));
    const sections=[...document.querySelectorAll<HTMLAnchorElement>('.cooked h2 a.anchor')].slice(0,8).map(a=>a.href);
    return {title:document.querySelector<HTMLElement>('#topic-title h1')!.innerText.trim(),logoUrl:logo.currentSrc,imageUrl:image.currentSrc,tags,sections};
  });
  console.log(info,await page.locator('.cooked h2').evaluateAll(es=>es.slice(0,8).map(e=>[e.textContent,Math.round(e.getBoundingClientRect().top)])));
  if(info.sections.length!==8||!info.tags.length)throw Error('게시글 목차와 태그를 확인하세요.');
  await capture(page,'topic','before');
  const asset=async(url:string,width:number,q:number)=>{
    const response=await page.request.get(url);if(!response.ok())throw Error(url);
    return webp(page,await response.body(),width,q);
  };
  const logo=await asset(info.logoUrl,420,1),image=await asset(info.imageUrl,960,.9);
  writeFileSync('pytorchkr-data.json',JSON.stringify({boards,article,...info,logo,image})+'\n');
}
async function preview(){
  const out=mkdtempSync(join(tmpdir(),'pytorchkr-'));
  try{
    execFileSync('bun',['build','pytorchkr.ts','--target=browser','--format=iife','--loader','.css:text',`--outdir=${out}`]);
    for(const id of ['topics','topic']){
      const page=await browser.newPage({offline:true,viewport,locale:'ko-KR'});
      await page.setContent(`<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-${id}></gyol-${id}></body></html>`);
      await page.addScriptTag({path:join(out,'pytorchkr.js')});
      await page.locator('gyol-pytorchkr-brand img').waitFor();
      await page.locator('img').evaluateAll(images=>Promise.all(images.map(i=>(i as HTMLImageElement).decode())));
      await capture(page,id,'after');
    }
  }finally{rmSync(out,{recursive:true,force:true})}
}
try{
  if(!process.argv.includes('--after-only'))await source();
  if(!process.argv.includes('--before-only'))await preview();
}finally{await browser.close()}
