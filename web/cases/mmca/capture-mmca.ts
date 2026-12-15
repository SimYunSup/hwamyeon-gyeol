import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium,type Page} from 'playwright';

process.chdir(import.meta.dirname+'/../..');
const origin='https://www.mmca.go.kr';
const listUrl=origin+'/exhibitions/progressList.do';
const detailUrl=origin+'/exhibitions/exhibitionsDetail.do?exhFlag=1&exhId=202601160002037';
const viewport={width:1440,height:1360};
const listStyles=`
  #content .srchArea {margin-bottom:24px}
  #content .subMenuWrap .subFixed {height:74px}
  #content .subMenuWrap .tabList {padding:12px 0}
  #content .subMenuWrap li:not(.active) a {color:#555}
  #content .boardHead {margin-bottom:8px}
  #listDiv {margin-top:20px}
  #listDiv .thumb {margin-bottom:12px}
  #listDiv .info {display:flex;flex-direction:column}
  #listDiv .info>a {width:100%;margin:0}
  #listDiv .flagWrap {margin-top:10px;margin-bottom:0}
  #listDiv .txt {order:-1;font-size:17px;color:#333;margin-bottom:6px}
  #listDiv .btn {color:#444}
`;
const detailStyles=`
  #content .heading .item:first-child .barList li {font-size:18px;color:#333}
  #content .heading .item.right .btn.wFix {background:#000;color:white}
  #exhInfo .detailCont {padding-top:28px}
  #exhInfo .exhibitionView .swiper-slide {flex:0 0 calc((100% - 88px)/3);min-width:0;max-height:none}
  #exhInfo .exhibitionView img {height:auto;max-width:100%}
  #exhInfo .exhibitionView .info {margin-top:12px;line-height:1.55;font-size:16px}
  #exhInfo .contTextWrap {margin-top:24px}
`;

async function capture(page:Page,id:'exhibits'|'exhibit',styles:string){
  const list=id==='exhibits';
  await page.locator(list?'#listDiv .thumb img':'.exhibitionView img').evaluateAll(async images=>{
    await Promise.all(images.map(image=>(image as HTMLImageElement).decode()));
    await document.fonts.ready;
  });
  // The site fades the entire document in after the last image has loaded.
  await page.waitForFunction(()=>getComputedStyle(document.body).opacity==='1');
  await page.evaluate(()=>document.getAnimations().filter(a=>a instanceof CSSAnimation).forEach(a=>a.pause()));
  mkdirSync('dist/'+id,{recursive:true});
  for(const step of ['before','after']){
    if(step==='after'){
      await page.addStyleTag({content:styles});
      await page.evaluate(async()=>{
        await Promise.all(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished));
      });
    }
    const changes=await page.evaluate(list=>{
      const first=(selector:string)=>document.querySelector<HTMLElement>(selector)!;
      const top=(selector:string)=>Math.round(first(selector).getBoundingClientRect().top);
      const font=(selector:string)=>getComputedStyle(first(selector)).fontSize;
      const color=(selector:string)=>getComputedStyle(first(selector)).color;
      if(list)return {poster:top('#listDiv .thumb'),date:font('#listDiv .txt'),dateColor:color('#listDiv .txt'),
        dates:[...document.querySelectorAll('#listDiv .txt')].slice(0,4).map(el=>Math.round(el.getBoundingClientRect().top)),
        venueColor:color('#exhPlaCdHtmlArea li:not(.active) a')};
      const bounds=first('.exhibitionView').getBoundingClientRect();
      const cards=[...document.querySelectorAll('.exhibitionView .swiper-slide')].map(el=>el.getBoundingClientRect());
      return {date:font('.heading .barList li'),dateColor:color('.heading .barList li'),gallery:Math.round(bounds.top),
        caption:font('.exhibitionView .info'),fullCards:cards.filter(r=>r.left>=bounds.left&&r.right<=bounds.right).length,
        thirdVisible:Math.round(Math.min(cards[2].right,bounds.right)-cards[2].left),thirdWidth:Math.round(cards[2].width),
        body:top('.detailCont .txtArea')};
    },list);
    console.log(id,step,changes);
    const png=await page.screenshot();
    const webp=await page.evaluate(async encoded=>{
      const image=new Image();image.src='data:image/png;base64,'+encoded;await image.decode();
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      canvas.getContext('2d')!.drawImage(image,0,0);
      return canvas.toDataURL('image/webp',.94).split(',')[1];
    },png.toString('base64'));
    writeFileSync(`dist/${id}/${step}.webp`,Buffer.from(webp,'base64'));
  }
}

interface Listing {
  exhId:string;exhTitle:string;exhPlaNm:string;exhCd:string;exhReadCnt:number;exhThumbImg:string;
  exhArtist:string;exhContentsSumm:string;exhThemewd:string;audioUrlYn:string;exhStDt:string;exhEdDt:string;
}
interface Results {exhibitionsList:Listing[];paginationInfo:{totalPageCount:number;recordCountPerPage:number}}
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport,locale:'ko-KR'});
  const feed=page.waitForResponse(response=>response.url().includes('/AjaxExhibitionList.do?'));
  await page.goto(listUrl);
  const response=await feed;
  const {exhibitionsList,paginationInfo}:Results=await response.json();
  await page.locator('#listDiv .thumb').first().waitFor();
  await capture(page,'exhibits',listStyles);
  const url=new URL(response.url());
  for(let n=2;n<=paginationInfo.totalPageCount;n++){
    url.searchParams.set('pageIndex',String(n));
    const more:Results=await (await page.request.get(url.href)).json();
    exhibitionsList.push(...more.exhibitionsList);
  }
  const logo=await page.request.get(origin+'/asset/images/common/bg_logo_full.svg');
  if(!logo.ok())throw Error('미술관 로고를 불러오지 못했습니다.');
  const items=exhibitionsList.map(x=>({id:x.exhId,title:x.exhTitle,venue:x.exhPlaNm,category:x.exhCd,
    dates:`${x.exhStDt}~${x.exhEdDt}`,artist:x.exhArtist,views:Number(x.exhReadCnt),audio:x.audioUrlYn==='Y',
    tags:x.exhThemewd?.split(',').filter(Boolean)??[],summary:x.exhContentsSumm,poster:x.exhThumbImg}));
  await page.goto(detailUrl);
  await page.locator('.exhibitionView .swiper-slide-active').waitFor();
  await capture(page,'exhibit',detailStyles);
  const detail=await page.evaluate(()=>{
    const text=(el:Element)=>el.textContent!.trim().replace(/\s+/g,' ');
    const slides=[...document.querySelectorAll('.exhibitionView .swiper-slide')].map(slide=>{
      const img=slide.querySelector('img')!;
      return {caption:img.alt.trim(),src:img.getAttribute('src')!};
    });
    const facts=[...document.querySelectorAll('.artInfo dl')].map(dl=>[text(dl.querySelector('dt')!),text(dl.querySelector('dd')!)]);
    const paragraphs=[...document.querySelectorAll('.detailCont .txtArea p')].map(text).filter(Boolean);
    const booking=document.querySelector('.heading .btn.wFix')!.getAttribute('onclick')!.split("'")[1];
    return {slides,facts,paragraphs,booking,views:text(document.querySelector('.infoViews .num')!)};
  });
  // Retain more detail for the zoomable works than for the four-column poster grid.
  const images=await page.evaluate(async sources=>{
    const results:Record<string,string>={};
    const canvas=document.createElement('canvas');
    for(const {src,limit} of sources){
      if(results[src])continue;
      const image=new Image();image.src=src;await image.decode();
      const scale=Math.min(1,limit/Math.max(image.width,image.height));
      canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
      const ctx=canvas.getContext('2d')!;ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      results[src]=canvas.toDataURL('image/webp',.78);
    }
    return results;
  },[...detail.slides.map(({src})=>({src,limit:700})),...items.map(({poster})=>({src:poster,limit:336}))]);
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
  const data={date,logo:'data:image/svg+xml;base64,'+(await logo.body()).toString('base64'),
    pageSize:paginationInfo.recordCountPerPage,items,detail,images};
  console.log(date,{exhibitions:items.length,images:detail.slides.length,paragraphs:detail.paragraphs.length});
  writeFileSync('cases/mmca/mmca-data.json',JSON.stringify(data)+'\n');
} finally {await browser.close()}
