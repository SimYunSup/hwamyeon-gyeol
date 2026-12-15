import {chromium,type Page} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const listing='https://www.visitbusan.net/index.do?menuCd=DOM_000000201001000000';
const detail='https://www.visitbusan.net/index.do?menuCd=DOM_000000201001001000&uc_seq=2857&lang_cd=ko';

process.chdir(import.meta.dirname);
const viewport={width:1440,height:1480};
const browser=await chromium.launch();
let page=await browser.newPage({viewport,locale:'ko-KR'});
async function capture(page:Page,id:string,selectors:string[],css:string){
  mkdirSync(`dist/${id}`,{recursive:true});
  for(const step of ['before','after']){
    if(step==='after'){
      if(id==='place')await page.locator('.vTab01 .flex_box').first().evaluate(image=>{
        image.parentNode!.insertBefore(document.querySelector('.vTab01 .cont')!,image);
      });
      await page.addStyleTag({content:css});
    }
    const png=await page.screenshot({animations:'disabled'});
    console.log(id,step,await page.evaluate(selectors=>selectors.map(selector=>{
      const node=document.querySelector(selector)!;
      const {top,width,height}=node.getBoundingClientRect();
      return [selector,...[top,width,height].map(Math.round),getComputedStyle(node).fontSize];
    }),selectors));
    const webp=await page.evaluate(async png=>{
      const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
      canvas.getContext('2d')!.drawImage(img,0,0);
      return canvas.toDataURL('image/webp',.92).split(',')[1];
    },png.toString('base64'));
    writeFileSync(`dist/${id}/${step}.webp`,Buffer.from(webp,'base64'));
  }
}
async function photos(selector:string,width:number){
  return page.locator(selector).evaluateAll(async (images,width)=>Promise.all((images as HTMLImageElement[]).map(async i=>{
    await i.decode();
    const c=document.createElement('canvas');c.width=Math.min(width,i.naturalWidth);c.height=Math.round(i.naturalHeight*c.width/i.naturalWidth);
    c.getContext('2d')!.drawImage(i,0,0,c.width,c.height);
    return c.toDataURL('image/webp',.83);
  })),width);
}
try{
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
      const url=new URL(title.href);url.searchParams.delete('pagingParms');
      return {name:title.innerText.trim(),url:url.href,views,reviews,likes,image:images[i],categories:cats.get(key(title))||[]};
    });
  },images);
  console.table(list.map(({name,categories})=>({name,categories})));
  await capture(page,'places',['.search_btn.on','.sort a','.trvList','.hot-item .tit a','.hot-item:nth-child(3) .info span'],`
    .list_title{transform:translateY(-30px)}
    .subwrap .innerwrap:has(.search_tag){margin-top:-64px!important}
    .subwrap .search_tag{margin-bottom:20px!important}
    .subwrap .search_btn{height:42px!important;font-size:16px!important}
    .travel_list .sort a{font-size:16px!important;color:#414141!important}
    .travel_list .sort{width:auto!important}
    .travel_list .hot-item .info .tit a{font-size:19px!important;line-height:26px!important;color:#222!important}
    .travel_list .hot-item .info .tit{height:auto!important;min-height:52px!important;overflow:visible!important;display:block!important;white-space:normal!important;word-break:keep-all}
    .travel_list .hot-item,.travel_list .hot-item .info{height:auto!important}
    .travel_list .hot_item_list{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px 12px}
    .travel_list .hot_item_list:after,.travel_list .hot_item_list:before{display:none!important}
    .travel_list .trvList .hot-item{width:100%!important;margin:0!important}
  `);
  page=await browser.newPage({viewport,locale:'ko-KR'});
  await page.goto(detail,{waitUntil:'domcontentloaded'});
  await page.locator('#wac0').waitFor();
  const [hero]=await photos('.mainSlider img',1170);
  const gallery=await photos('.vTab01 .flex_box img',980);
  const paragraphs=(await page.locator('.vTab01 div.cont').allInnerTexts()).map(s=>s.trim()).filter(Boolean);
  console.log(gallery.length,paragraphs.map(s=>s.slice(0,30)));
  await capture(page,'place',['.subwrap h4','.mainSlider img','.pyeng .order1','#wac0','.vTab01 img','.vTab01 .cont'],`
    .subwrap h4.tit{font-size:34px!important}
    .subwrap .mainSlider img{width:100%!important;height:490px!important;object-fit:cover}
    .subwrap .mainSlider{height:auto!important}
    .subwrap .pyeng{display:flex;align-items:center;justify-content:space-between;padding:16px 0!important;height:auto!important}
    .subwrap .pyeng .right a{display:inline-flex!important;align-items:center;justify-content:center;min-height:44px!important;border:1px solid #ccc;border-radius:24px}
    .subwrap #tab li{padding:0!important;height:auto!important}
    .subwrap #tab button{height:52px!important;width:100%!important;color:#414141!important}
    .subwrap #tab .on button{color:white!important;background:#006bb3!important}
    .subwrap .vTab01 .cont{font-size:18px!important;color:#333!important;line-height:1.7!important}
    .subwrap .vTab01 .cont:nth-child(1 of .cont){margin:0 0 24px!important}
  `);
  await page.locator('#wac4').click();
  const links=page.locator('.tab_con a[href*="blog.naver.com"]:visible');
  await links.first().waitFor();
  const blogs=await links.evaluateAll(nodes=>(nodes as HTMLAnchorElement[]).slice(0,5).map(a=>({url:a.href,title:a.innerText.trim().split(/\n+/).slice(0,2).join(' · ')})));
  writeFileSync('travel-data.json',JSON.stringify({logo,icons,list,hero,gallery,paragraphs,blogs}));
}finally{await browser.close()}
