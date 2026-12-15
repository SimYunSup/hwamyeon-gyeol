import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

process.chdir(import.meta.dirname+'/../..');
const viewport={width:1440,height:1000};
const crop={width:1049,height:97};
const browser=await chromium.launch();
const temp=mkdtempSync(join(tmpdir(),'gyol-game-'));
try{
  mkdirSync('dist/game',{recursive:true});
  const page=await browser.newPage({viewport,locale:'ko-KR',offline:true});
  async function save(name:string,png:Buffer,size:typeof viewport){
    const encoded=await page.evaluate(async ({source,width,height})=>{
      const image=new Image();image.src=source;await image.decode();
      if(image.width!==width||image.height!==height)throw Error(`Unexpected size ${image.width}×${image.height}`);
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      canvas.getContext('2d')!.drawImage(image,0,0);
      return canvas.toDataURL('image/webp',.96).split(',')[1];
    },{source:'data:image/png;base64,'+png.toString('base64'),...size});
    writeFileSync(`dist/game/${name}.webp`,Buffer.from(encoded,'base64'));
  }
  // Original Playwright .gt2-specs capture, 2026-12-14 UTC. Boardlife now blocks automated access.
  if(!process.argv.includes('--after-only')){
    const archive='../out/fresh/boardlife/game-kit/source/6550-spec.png';
    if(existsSync(archive))await save('before',readFileSync(archive),crop);
    else {
      const response=await fetch('https://gyol.ethansup.net/media/game/before.webp');
      if(!response.ok||response.headers.get('content-type')!=='image/webp')throw Error('원본 부품 캡처를 불러오지 못했습니다.');
      writeFileSync('dist/game/before.webp',new Uint8Array(await response.arrayBuffer()));
    }
  }
  execFileSync('bun',['build','cases/boardlife/boardlife-game.ts','--target=browser','--format=iife','--loader','.css:text',`--outdir=${temp}`]);
  await page.setContent('<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-game></gyol-game></body></html>');
  await page.addScriptTag({path:join(temp,'boardlife-game.js')});
  await page.locator('gyol-game-weight .stat').waitFor();
  await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(node=>(node as HTMLImageElement).decode())));
  await page.evaluate(async()=>{await document.fonts.ready});
  const specs=page.locator('.specs');
  const box=(await specs.boundingBox())!;
  const clip={...crop,x:Math.round(box.x+(box.width-crop.width)/2),y:Math.round(box.y+(box.height-crop.height)/2)};
  console.log({box,clip,conditions:await specs.allTextContents()});
  await save('after',await page.screenshot({clip,animations:'disabled'}),crop);
  await save('full',await page.screenshot({animations:'disabled'}),viewport);
}finally{
  rmSync(temp,{recursive:true,force:true});
  await browser.close();
}
