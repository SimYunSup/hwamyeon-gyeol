import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

process.chdir(import.meta.dirname+'/../..');
const viewport={width:1440,height:960};
const dir='dist/branches';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch();
async function capture(phase:'before'|'after'){
  const offline=phase==='after';
  const page=await browser.newPage({viewport,offline,locale:'ko-KR'});
  if(offline){
    const temp=mkdtempSync('dist/branches-');
    try{
      execFileSync('bun',['build','cases/secret-garden/secret-garden.ts','--target=browser','--format=iife','--loader','.css:text',`--outdir=${temp}`]);
      await page.setContent('<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-branches></gyol-branches></body></html>');
      await page.addScriptTag({path:join(temp,'secret-garden.js')});
    }finally{rmSync(temp,{recursive:true,force:true})}
  }else await page.goto('https://www.secretgardenescape.com/reservation.html');
  const links=page.locator(offline?'gyol-garden-branches nav a':'.tabList a');
  await links.first().waitFor();
  await page.locator('img:visible').evaluateAll(nodes=>Promise.all(nodes.map(el=>(el as HTMLImageElement).decode())));
  await page.evaluate(async()=>{await document.fonts.ready});
  console.table(await links.evaluateAll(nodes=>nodes.map(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return {name:el.textContent?.trim(),x,y,width,height,font:getComputedStyle(el).fontSize,url:(el as HTMLAnchorElement).href};
  })));
  console.log(phase,await page.locator(offline?'.intro':'h4').first().boundingBox());
  const png=await page.screenshot({animations:'disabled'});
  const webp=await page.evaluate(async src=>{
    const image=new Image();image.src=src;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    canvas.getContext('2d')!.drawImage(image,0,0);
    return canvas.toDataURL('image/webp',.94).split(',')[1];
  },'data:image/png;base64,'+png.toString('base64'));
  writeFileSync(`${dir}/${phase}.webp`,Buffer.from(webp,'base64'));
  await page.close();
}
try{
  if(!process.argv.includes('--after-only'))await capture('before');
  await capture('after');
}finally{await browser.close()}
