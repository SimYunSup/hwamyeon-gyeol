import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import data from './aladin-books-data.json' with {type:'json'};

process.chdir(import.meta.dirname+'/../..');
const viewport={width:1440,height:1520};
const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport,locale:'ko-KR'});
  await page.goto('https://www.aladin.co.kr/shop/common/wbest.aspx?BranchType=1',{waitUntil:'domcontentloaded'});
  const boxes=page.locator('.ss_book_box[itemid]');
  await boxes.nth(data.best.length-1).locator('.bo3').waitFor();
  const best=await boxes.evaluateAll(async (nodes,books)=>{
    await document.fonts.ready;
    return Promise.all(books.map(async (book,i)=>{
      const box=nodes[i];
      const title=box.querySelector<HTMLAnchorElement>('.bo3')!;
      const cover=box.querySelector<HTMLImageElement>('.front_cover')!;
      await cover.decode();
      const [promo,heading,byline,price,rating,shipping,extra]=[...box.querySelectorAll<HTMLElement>('.ss_book_list li')];
      const [list,sale,,mileage]=price.innerText.replaceAll(',','').match(/\d+/g)!.map(Number);
      const [score,reviews,points]=rating.innerText.replaceAll(',','').match(/[\d.]+/g)!.map(Number);
      const delivery=shipping.innerText.split('지역변경')[0].trim();
      const ebook=extra.querySelector<HTMLAnchorElement>('a[href*="wproduct"]');
      const [credits,publisher,date]=byline.innerText.split(' | ');
      const [author,credit]=credits.split(/ \(지은이\)(?:, )?/);
      const subtitle=heading.innerText.split(title.innerText)[1].replace(/^[\sㅣ-]+|\s*Choice\s*$/g,'').trim();
      if(!date||!author||!points||!mileage)throw Error(`상품 정보 확인 필요: ${title.innerText}`);
      return {rank:i+1,title:title.innerText.trim(),url:title.href,cover:title.href===book.url?book.cover:cover.src,
        author,credit:credit||undefined,publisher,date,subtitle:subtitle||undefined,choice:heading.innerText.includes('Choice')||undefined,
        reserved:box.querySelector('.book_Rfloat_02')!.textContent!.includes('예약'),
        promo:promo.innerText.trim(),promoUrl:promo.querySelector('a')?.href,
        list,sale,mileage,score,reviews,points,delivery,note:ebook?undefined:extra.innerText.trim(),
        ebook:ebook?Number(extra.innerText.replace(/\D/g,'')):undefined,ebookUrl:ebook?.href};
    }));
  },data.best);
  const capture=async (proposed:boolean)=>{
    const rows=proposed?page.locator('gyol-books article'):boxes;
    const measurements=await rows.evaluateAll((nodes,{count,proposed})=>nodes.slice(0,count).map(row=>{
      const element=(selector:string)=>row.querySelector(selector)!;
      const rect=row.getBoundingClientRect();
      return {top:Math.round(rect.top),bottom:Math.round(rect.bottom),title:getComputedStyle(element(proposed?'h2 a':'.bo3')).fontSize,
        price:getComputedStyle(element(proposed?'.sale':'.ss_p2 em')).fontSize,checkbox:element('input[type=checkbox]').getBoundingClientRect().width,
        storage:element(proposed?'.actions button:last-child':'.button_search_storage a').getBoundingClientRect().height};
    }),{count:best.length,proposed});
    console.log(proposed?'after':'before',measurements);
    const png=await page.screenshot({animations:'disabled'});
    const webp=await page.evaluate(async encoded=>{
      const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
      canvas.getContext('2d')!.drawImage(img,0,0);
      return canvas.toDataURL('image/webp',.95).split(',')[1];
    },png.toString('base64'));
    return Buffer.from(webp,'base64');
  };
  const before=await capture(false);
  for(const book of best){
    if(book.cover.startsWith('data:'))continue;
    const response=await page.request.get(book.cover);
    if(!response.ok())throw Error(`표지 다운로드 실패: ${book.title}`);
    book.cover=`data:${response.headers()['content-type']};base64,${(await response.body()).toString('base64')}`;
  }
  const snapshot={...data,best,bestDate:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date()).replaceAll('-','.')};
  writeFileSync('cases/aladin/aladin-books-data.json',JSON.stringify(snapshot)+'\n');
  const bundle=execFileSync('bun',['build','cases/aladin/aladin-books.ts','--target=browser','--format=iife','--loader','.css:text'],{encoding:'utf8'});
  await page.addScriptTag({content:bundle});
  await boxes.evaluateAll(async (nodes,count)=>{
    const list=document.createElement('gyol-books');list.setAttribute('rows-only','');
    nodes[0].parentNode!.insertBefore(list,nodes[0]);
    for(const node of nodes.slice(0,count))node.remove();
    await customElements.whenDefined('gyol-books');
  },best.length);
  await page.locator('gyol-books article').nth(best.length-1).waitFor();
  await page.locator('gyol-books img').evaluateAll(images=>Promise.all(images.map(image=>(image as HTMLImageElement).decode())));
  const after=await capture(true);
  mkdirSync('dist/books',{recursive:true});
  writeFileSync('dist/books/before.webp',before);
  writeFileSync('dist/books/after.webp',after);
  console.table(best.map(({title,sale,mileage,points,delivery})=>({title,sale,mileage,points,delivery})));
} finally {await browser.close()}
