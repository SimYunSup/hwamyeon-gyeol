import {chromium,type Page} from 'playwright';
import {mkdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';

process.chdir(import.meta.dirname+'/../..');
const browser=await chromium.launch();
const store='https://your-mind.com/product/';
const targets={
  editions:{height:1230,url:store+'list.html?cate_no=27'},
  edition:{height:1350,url:store+'detail.html?product_no=6212'},
};
type Screen=keyof typeof targets;
async function open(id:Screen,offline=false){
  const {height,url}=targets[id];
  const page=await browser.newPage({viewport:{width:1440,height},offline,locale:'ko-KR'});
  if(!offline){
    await page.goto(url,{waitUntil:'load'});
    await page.locator('#yourmind-nav .has-child').first().waitFor({state:'attached'});
    await page.evaluate(async()=>{await document.fonts.ready});
  }
  return page;
}
async function capture(page:Page,id:Screen,phase:'before'|'after'){
  mkdirSync(`dist/${id}`,{recursive:true});
  const png=await page.screenshot({animations:'disabled'});
  const encoded=await page.evaluate(async source=>{
    const image=new Image();image.src=source;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    canvas.getContext('2d')!.drawImage(image,0,0);
    return canvas.toDataURL('image/webp',.94).split(',')[1];
  },'data:image/png;base64,'+png.toString('base64'));
  writeFileSync(`dist/${id}/${phase}.webp`,Buffer.from(encoded,'base64'));
  const selector=id==='editions'?(phase==='before'?'.description .name, .description .spec':'gyol-indie-card .title,gyol-indie-card .price'):
    (phase==='before'?'.ymind-info-table .prd-size,.ymind-info-table .prd-page,.cont img:nth-of-type(2),img.thumb':'gyol-indie-size .format,.pages,gyol-indie-photos button:nth-of-type(2),gyol-indie-card img');
  console.log(id,phase,await page.locator(selector).evaluateAll(els=>els.slice(0,10).map(el=>[el.className,Math.round(el.getBoundingClientRect().top)])));
}
async function source(){
  const [list,detail]=await Promise.all([open('editions'),open('edition')]);
  await detail.getByText(/30,000원 \(1개\)/).first().waitFor();
  await list.locator('.prdImg img').evaluateAll(nodes=>Promise.all(nodes.map(i=>(i as HTMLImageElement).decode())));
  await detail.locator('.cont img').first().evaluate(el=>(el as HTMLImageElement).decode());
  await capture(list,'editions','before');await capture(detail,'edition','before');
  const nav=await list.evaluate(()=>{
    const link=(a:HTMLAnchorElement)=>({name:a.textContent!.trim(),url:a.href});
    const svg=(s:string)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(document.querySelector(s)!.outerHTML);
    return {logo:svg('.logo-home svg'),search:svg('.search-submit svg'),
      main:[...document.querySelectorAll<HTMLAnchorElement>('.desktop-only>a[href*="cate_no"]')].map(link),
      menu:[...document.querySelectorAll<HTMLLIElement>('li.has-child')].map(li=>({
        ...link(li.querySelector('a')!),children:[...li.querySelectorAll<HTMLAnchorElement>(':scope > ul a')].map(link),
      }))};
  });
  async function covers(page:Page,selector:string){
    return page.locator(selector).evaluateAll(async nodes=>{
      const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
      const books=[];
      for(const node of nodes){
        const img=node as HTMLImageElement;await img.decode();
        // Use the ink bounds for both the shelf and the scale comparison, not the transparent image margins.
        canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;ctx.drawImage(img,0,0);
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let left=canvas.width,right=0,top=canvas.height,bottom=0;
        for(let y=0;y<canvas.height;y++){
          const row=y*canvas.width*4+3;
          let x=0;
          while(x<canvas.width&&!pixels[row+x*4])x++;
          if(x===canvas.width)continue;
          left=Math.min(x,left);top=Math.min(y,top);bottom=y;
          x=canvas.width-1;
          while(!pixels[row+x*4])x--;
          right=Math.max(right,x);
        }
        const width=right-left+1,height=bottom-top+1,ratio=Math.min(360/width,510/height,1);
        canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.imageSmoothingQuality='high';
        ctx.drawImage(img,left,top,width,height,0,0,canvas.width,canvas.height);
        const name=img.alt.trim().replace(/\s+/g,' '),[title,author='']=name.split(/\s*·\s*/);
        const price=img.closest('li')!.querySelector<HTMLElement>('.description ul')!.innerText.trim();
        books.push({title,author,price,url:img.closest('a')!.href,cover:canvas.toDataURL('image/webp',.84)});
      }
      return books;
    });
  }
  const books=await covers(list,'.prdImg img');
  if(!books.some(book=>book.url.includes('/6212/')))throw Error('도서 목록과 상세의 연결을 확인하세요.');
  const related=await covers(detail,'img.thumb');
  const info=await detail.evaluate(()=>{
    const text=(s:string)=>document.querySelector<HTMLElement>(s)!.innerText.trim();
    const cover=document.querySelector<HTMLImageElement>('.real-image img')!;
    return {publisher:text('.ymind-basic-info .publisher'),description:text('.simple-desc-pdp'),shipping:text('.prd-info-banner'),
      width:Number(cover.dataset.width),height:Number(cover.dataset.height),
      facts:[...document.querySelectorAll<HTMLElement>('.ymind-info-table>.info-title')].slice(3).map(el=>el.innerText.split('\n'))};
  });
  const photos=await detail.locator('.cont img').evaluateAll(async nodes=>{
    const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d')!;
    const photos=[];
    for(const node of nodes){
      const img=new Image();img.src=node.getAttribute('ec-data-src')||(node as HTMLImageElement).src;await img.decode();
      canvas.width=Math.min(img.width,720);canvas.height=Math.round(canvas.width*img.height/img.width);
      ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
      photos.push(canvas.toDataURL('image/webp',.81));
    }
    return photos;
  });
  writeFileSync('cases/your-mind/your-mind-data.json',JSON.stringify({nav,books,related,info,photos})+'\n');
  console.log({books:books.length,related:related.length,photos:photos.length,menu:nav.menu.map(entry=>entry.name),main:nav.main});
}
try{
  if(!process.argv.includes('--after-only'))await source();
  const temp=mkdtempSync('dist/indie-');
  try{
    execFileSync('bun',['build','cases/your-mind/your-mind.ts','--target=browser','--format=iife',`--outdir=${temp}`]);
    for(const id of Object.keys(targets) as Screen[]){
      const page=await open(id,true);
      await page.setContent(`<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-${id}></gyol-${id}></body></html>`);
      await page.addScriptTag({path:join(temp,'your-mind.js')});
      await page.locator('gyol-indie-card').first().waitFor();
      await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(i=>(i as HTMLImageElement).decode())));
      await capture(page,id,'after');
    }
  }finally{rmSync(temp,{recursive:true,force:true})}
}finally{await browser.close()}
