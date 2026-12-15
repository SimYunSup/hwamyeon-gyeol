import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright';
import example from './aladin.json' with {type:'json'};

process.chdir(import.meta.dirname+'/../..');
const comparison=join(resolve(process.env.GYOL_IMAGES??'../../화면결-검토'),example.name,'02-전환.png');
const directory=join('dist',example.id);
const browser=await chromium.launch();
try {
  const page=await browser.newPage({offline:true});
  // The comparison is two 1680 × 1570 captures, each preceded by a 48px caption.
  const frames=await page.evaluate(async encoded=>{
    const image=new Image();
    image.src='data:image/png;base64,'+encoded;
    await image.decode();
    const canvas=document.createElement('canvas');
    canvas.width=1680;canvas.height=1570;
    if(image.width!==canvas.width||image.height!==2*(canvas.height+48))throw Error('알라딘 비교 이미지 크기를 확인하세요.');
    const context=canvas.getContext('2d')!;
    return [48,1666].map(offset=>{
      context.drawImage(image,0,-offset);
      return canvas.toDataURL('image/webp',.95).split(',')[1];
    });
  },readFileSync(comparison).toString('base64'));
  mkdirSync(directory,{recursive:true});
  for(const [index,key] of ['before','after'].entries())writeFileSync(join(directory,key+'.webp'),Buffer.from(frames[index],'base64'));

  // Reuse the public covers captured with the product pages, without their overlaid format labels.
  async function cover(key:string,path:string){
    const file=`../out/fresh/aladin/specialty/source/${key}.jpg`;
    const bytes=existsSync(file)?readFileSync(file):Buffer.from(await (await fetch('https://image.aladin.co.kr/product/'+path)).arrayBuffer());
    return page.evaluate(async encoded=>{
      const image=new Image();
      image.src='data:image/jpeg;base64,'+encoded;
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=image.width;canvas.height=image.height;
      canvas.getContext('2d')!.drawImage(image,0,0);
      return canvas.toDataURL('image/webp',.9);
    },bytes.toString('base64'));
  }
  const single=await cover('single','10796/89/cover500/e592430546_1.jpg');
  const bundle=await cover('bundle','29627/49/cover500/e832530482_1.jpg');
  writeFileSync('cases/aladin/aladin-data.json',JSON.stringify({single,bundle},null,2)+'\n');
} finally {await browser.close();}
