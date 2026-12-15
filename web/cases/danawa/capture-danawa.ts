import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright';
import example from './danawa.json' with {type:'json'};

process.chdir(import.meta.dirname+'/../..');
const source = resolve(process.env.GYOL_IMAGES ?? '../../화면결-검토', example.name);
const directory = join('dist',example.id);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({offline:true});
  const {frames,assets} = await page.evaluate(async ([pair,proof])=>{
    async function load(encoded:string,width:number,height:number){
      const image=new Image();
      image.src='data:image/png;base64,'+encoded;
      await image.decode();
      if(image.width!==width || image.height!==height) throw Error('다나와 원본 크기와 잘라낼 영역을 확인하세요.');
      return image;
    }
    const screen=await load(pair,1680,2810);
    const detail=await load(proof,1656,2897);
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('2d')!;
    function crop(image:HTMLImageElement,x:number,y:number,width:number,height:number){
      canvas.width=width;canvas.height=height;
      context.drawImage(image,x,y,width,height,0,0,width,height);
      return canvas.toDataURL('image/webp',.95);
    }
    // Each 1,405px panel starts with a 48px review heading.
    const frames=[48,1453].map(y=>crop(screen,0,y,1680,1357).split(',')[1]);
    const assets={
      product:crop(screen,210,2018,305,253),
      related:[921,1030,1139,1312,1421,1530].map(x=>crop(detail,x-45,2632,90,90)),
      logos:{
        '11번가':crop(detail,884,444,66,29),
        '옥션':crop(detail,881,500,76,34),
        'G마켓':crop(detail,881,558,76,34),
        'SSG.COM':crop(detail,881,676,76,34),
        '롯데ON':crop(detail,881,735,76,34),
        '신세계라이브쇼핑':crop(detail,881,793,76,34),
        'NS몰':crop(detail,881,852,76,34),
        '보리보리':crop(detail,881,911,76,34)
      }
    };
    return {frames,assets};
  },['02-전환','03-전환근거'].map(file=>readFileSync(join(source,file+'.png')).toString('base64')));
  mkdirSync(directory,{recursive:true});
  for(const [i,key] of ['before','after'].entries()){
    const bytes=Buffer.from(frames[i],'base64');
    writeFileSync(join(directory,key+'.webp'),bytes);
    console.log(key,'1680 × 1357',bytes.length,'bytes');
  }
  writeFileSync('cases/danawa/danawa-data.json',JSON.stringify(assets,null,2)+'\n');
} finally {await browser.close();}
