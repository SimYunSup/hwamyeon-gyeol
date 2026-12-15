import {chromium,type Page} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

process.chdir(import.meta.dirname+'/../..');
const site='https://kongjak.dev/';
const screens=[{id:'projects',anchor:'projects',height:1220},{id:'portfolio',anchor:'about',height:960}];
const browser=await chromium.launch();

async function image(page:Page,png:Buffer){
  return page.evaluate(async data=>{
    const img=new Image();img.src=`data:image/png;base64,${data}`;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
    canvas.getContext('2d')!.drawImage(img,0,0);
    return canvas.toDataURL('image/webp',.96);
  },png.toString('base64'));
}
async function save(page:Page,id:string,phase:'before'|'after'){
  await page.evaluate(async()=>{await document.fonts.ready});
  const webp=await image(page,await page.screenshot({animations:'disabled',scale:'css'}));
  mkdirSync(`dist/${id}`,{recursive:true});
  writeFileSync(`dist/${id}/${phase}.webp`,Buffer.from(webp.split(',')[1],'base64'));
}
async function source(){
  const page=await browser.newPage({locale:'ko-KR',viewport:{width:1440,height:screens[0].height},deviceScaleFactor:2,colorScheme:'light'});
  await page.goto(site,{waitUntil:'networkidle'});
  const header=async()=>{
    const mark=await page.locator('.brand').boundingBox();
    if(!mark)throw Error('kongjak. 로고를 찾지 못했습니다.');
    const brand=await image(page,await page.screenshot({clip:{...mark,y:mark.y-4,height:mark.height+8}}));
    const icon=await image(page,await page.locator('.theme-toggle span').screenshot());
    return {brand,icon};
  };
  const light=await header();
  const toggle=page.locator('.theme-toggle');
  await toggle.click();await toggle.locator('.fa-sun').waitFor();
  const dark=await header();
  await toggle.click();await toggle.locator('.fa-moon').waitFor();
  const content=await page.evaluate(()=>{
    const link=(a:HTMLAnchorElement)=>({text:a.innerText.trim(),url:a.href});
    const projects=Array.from(document.querySelectorAll('#projects article'),card=>{
      const text=(selector:string)=>card.querySelector<HTMLElement>(selector)!.innerText;
      return {...link(card.querySelector('h3 a')!),category:text('.work-category'),role:text('.work-role'),description:text('.work-description'),
        tech:Array.from(card.querySelectorAll<HTMLElement>('.project-chip'),el=>el.innerText)};
    });
    const roles=Array.from(document.querySelectorAll('.experience-row'),row=>({
      period:row.querySelector('span')!.innerText,role:row.querySelector('h3')!.innerText,team:row.querySelector('p')!.innerText,
      url:row.querySelector('a')?.href??'',
    }));
    const contributions=Array.from(document.querySelectorAll<HTMLAnchorElement>('.contribution-link'),a=>({
      repo:a.children[0].textContent!,description:a.children[1].textContent!,url:a.href,
    }));
    return {projects,roles,contributions,more:link(document.querySelector('#projects .quiet-link')!),
      nav:Array.from(document.querySelectorAll<HTMLAnchorElement>('.nav a'),link),home:link(document.querySelector('.brand')!),
      headline:document.querySelector<HTMLElement>('.about-copy h3')!.innerText,
      bio:Array.from(document.querySelectorAll<HTMLParagraphElement>('.about-copy p'),p=>p.innerText),
      lab:link(document.querySelector('.about-copy a')!),subtitle:document.querySelector<HTMLElement>('#projects .section-heading p')!.innerText};
  });
  for(const {id,anchor,height} of screens){
    await page.setViewportSize({width:1440,height});
    await page.goto(`${site}#${anchor}`);
    await page.waitForFunction(id=>Math.abs(document.getElementById(id)!.getBoundingClientRect().y-100)<1,anchor);
    await page.locator('.feature-image').evaluateAll(imgs=>Promise.all(imgs.map(img=>(img as HTMLImageElement).decode())));
    await save(page,id,'before');
  }
  const galleries=[];
  for(const gallery of await page.locator('.feature-visual').all()){
    const shots=[];
    const count=Number((await gallery.locator('.slider-count').innerText()).split('/')[1]);
    for(let index=0;index<count;index++){
      if(index)await gallery.getByRole('button',{name:'다음 이미지'}).click();
      const photo=gallery.locator('img');
      await gallery.getByText(`${index+1} / ${count}`,{exact:true}).waitFor();
      shots.push(await photo.evaluate(async element=>{
        const img=element as HTMLImageElement;
        await img.decode();
        const canvas=document.createElement('canvas');canvas.width=Math.min(430,img.naturalWidth);
        canvas.height=Math.round(canvas.width*img.naturalHeight/img.naturalWidth);
        const ctx=canvas.getContext('2d')!;ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
        return {url:img.src,alt:img.alt,src:canvas.toDataURL('image/webp',.88)};
      }));
    }
    galleries.push(shots);
  }
  writeFileSync('cases/kongjak/kongjak-data.json',JSON.stringify({...content,light,dark,galleries})+'\n');
  await page.close();
}
try{
  if(!process.argv.includes('--after-only'))await source();
  const bundle=execFileSync('bun',['build','cases/kongjak/kongjak.ts','--target=browser','--format=iife'],{encoding:'utf8',maxBuffer:4*1024*1024});
  for(const {id,height} of screens){
    const page=await browser.newPage({offline:true,locale:'ko-KR',viewport:{width:1440,height}});
    await page.setContent(`<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-${id}></gyol-${id}></body></html>`);
    await page.addScriptTag({content:bundle});
    await page.locator(id==='projects'?'gyol-kongjak-gallery':'gyol-kongjak-timeline').first().waitFor();
    await page.locator('img').evaluateAll(images=>Promise.all(images.map(img=>(img as HTMLImageElement).decode())));
    await save(page,id,'after');
    await page.close();
  }
}finally{await browser.close()}
