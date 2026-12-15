import {chromium,type Page} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';

process.chdir(import.meta.dirname);
const browser=await chromium.launch();
const base='https://www.megabox.co.kr/movie';
const movieNo='26078700';
async function open(url:string,height:number){
  const page=await browser.newPage({viewport:{width:1440,height},locale:'ko-KR'});
  await page.goto(url,{waitUntil:'load'});
  const close=page.locator('.header-add-area .btn-del');
  if(await close.isVisible())await close.click();
  await page.waitForFunction(()=>document.querySelector('#header')?.getBoundingClientRect().top===0);
  return page;
}
async function webp(page:Page,source:Buffer,width:number,quality:number){
  return page.evaluate(async ({encoded,width,quality})=>{
    const image=new Image();image.src='data:image/png;base64,'+encoded;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=Math.min(width,image.width);canvas.height=Math.round(image.height*canvas.width/image.width);
    const ctx=canvas.getContext('2d')!;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/webp',quality);
  },{encoded:source.toString('base64'),width,quality});
}
async function pair(page:Page,id:string,selectors:string[],css:string){
  mkdirSync(`dist/${id}`,{recursive:true});
  for(const phase of ['before','after']){
    if(phase==='after')await page.addStyleTag({content:css});
    await page.evaluate(async ()=>{await document.fonts.ready});
    const image=await page.screenshot({animations:'disabled'});
    console.log(id,phase,await page.evaluate(keys=>keys.map(key=>{
      const node=document.querySelector(key)!;const rect=node.getBoundingClientRect();const style=getComputedStyle(node);
      return [key,style.fontSize,style.lineHeight,Math.round(rect.height),Math.round(rect.top),node.scrollWidth,node.clientWidth];
    }),selectors));
    writeFileSync(`dist/${id}/${phase}.webp`,Buffer.from((await webp(page,image,1440,.94)).split(',')[1],'base64'));
  }
}
try{
  const [list,detail]=await Promise.all([open(base,1440),open(`${base}-detail?rpstMovieNo=${movieNo}`,1260)]);
  await list.locator('#movieList li').nth(7).waitFor();
  const movies=await list.locator('#movieList li').evaluateAll(async rows=>Promise.all(rows.slice(0,8).map(async (row,index)=>{
    const el=(s:string)=>row.querySelector<HTMLElement>(s)!;
    const poster=row.querySelector<HTMLImageElement>('.poster')!;await poster.decode();
    const badge=getComputedStyle(el('.movie-grade')).backgroundImage.split('"')[1];
    return {rank:index+1,no:el('.movieBtn').dataset.no!,title:el('.tit-area .tit').innerText,poster:poster.src,
      badge,age:badge.split('/').pop()!.split('_')[0],rate:el('.rate').innerText,date:el('.date').innerText.slice(4),
      likes:el('.btn-like span').innerText,summary:el('.summary').textContent!.trim(),score:el('.my-score').offsetHeight?el('.number').innerText.split('\n')[0]:'',
      dolby:!!el('.splBtn')?.offsetHeight,only:!!el('img[src*="megaonly_main"]')?.offsetHeight};
  })));
  const film=movies.find(m=>m.no===movieNo);
  if(!film)throw Error('상세 영화가 박스오피스 8위 밖입니다. 목록과 상세 자료를 함께 검토하세요.');
  const logo=await list.locator('#header .ci a').evaluate(a=>getComputedStyle(a).backgroundImage.split('"')[1]);
  const only=await list.locator('#movieList img[src*="megaonly_main"]').first().getAttribute('src');
  const dolby=await list.locator('#movieList .splBtn img').first().evaluate(i=>(i as HTMLImageElement).src);
  const tabs=await list.locator('#topMenu a').evaluateAll(nodes=>nodes.map(a=>({text:a.textContent!,url:(a as HTMLAnchorElement).href})));
  await detail.locator('#info .txt').waitFor();
  const info=await detail.evaluate(()=>{
    const text=(s:string)=>document.querySelector<HTMLElement>(s)!.innerText.trim();
    return {background:getComputedStyle(document.querySelector('.movie-detail-page .bg-img')!).backgroundImage.split('"')[1],
      dday:text('.movie-detail-cont .d-day'),english:text('.movie-detail-cont .title-eng'),audience:text('.movie-detail-cont .audience .cont'),
      rate:text('.movie-detail-cont .rate .cont'),summary:text('#info .txt'),credits:[...document.querySelectorAll<HTMLElement>('.movie-info p')].map(p=>p.innerText),
      formats:[...document.querySelectorAll<HTMLImageElement>('.movie-detail-cont .screen-type2 img')].filter(i=>i.offsetWidth).map(i=>({name:i.alt,src:i.src}))};
  });
  await pair(list,'movies',['#movieList li:nth-child(3) .tit-area .tit','#movieList .rate','#movieList .btn-like','#movieList li:nth-child(5) .poster'],`
    #movieList{display:grid;grid-template-columns:repeat(4,230px);gap:38px 60px;margin:0}
    #movieList:before,#movieList:after{display:none}
    #movieList li{height:auto;margin:0;display:flex;flex-direction:column}
    #movieList .tit-area{height:auto;min-height:52px;padding-top:0;flex:1}
    #movieList .tit-area .movie-grade{top:0}
    #movieList .tit-area .tit{white-space:normal;overflow:visible;line-height:24px;font-size:18px;font-weight:600;word-break:keep-all;overflow-wrap:anywhere;height:auto}
    #movieList .rate-date{display:flex;align-items:center;justify-content:space-between}
    #movieList .rate-date .date{font-size:14px;margin:0;padding:0}
    #movieList .rate-date .date:before{display:none}
    #movieList .btn-util{position:relative;height:44px;margin-top:9px}
    #movieList .rate{font-size:16px;font-weight:bold;color:#503396}
    #movieList .btn-util .button{height:44px;line-height:42px}
  `);
  await pair(detail,'movie',['.movie-detail-cont .btn-like','.movie-detail-cont .d-day','#info .btn-more button','.movie-info p'],`
    .movie-detail-page .movie-detail-cont .btn-util .btn{height:44px;line-height:42px;border-color:#aaa}
    .movie-detail-page .movie-detail-cont .d-day{font-size:16px;height:30px;line-height:30px;padding:0 12px}
    #info .btn-more button{height:44px;line-height:42px;color:#503396;font-weight:bold;background:#f5f3fa}
    #contentData .movie-info{padding-top:18px}
    #contentData .movie-info p{font-size:16px;line-height:26px;color:#282536}
    #contentData .movie-info .line{margin:12px 0;background:#f5f3fa;padding:8px 12px;border-left:4px solid #503396}
  `);
  await detail.locator('#contentData .tab-list a').nth(1).click();
  await detail.getByText('아직 남겨진 관람평이 없어요.',{exact:true}).waitFor();
  await detail.locator('#contentData .tab-list a').nth(2).click();
  await detail.locator('#tab2 img').first().waitFor();
  const stills=await detail.locator('#tab2 img').evaluateAll(nodes=>nodes.slice(0,6).map(i=>(i as HTMLImageElement).src));
  const trailer=await detail.locator('#tab1 .thumbs-img-button').first().evaluate(i=>({title:(i as HTMLImageElement).alt,url:(i as HTMLElement).dataset.url!,poster:(i as HTMLImageElement).src}));
  const art:Record<string,string>={};
  for(const src of new Set([logo,only!,dolby,info.background,...info.formats.map(f=>f.src),...movies.flatMap(m=>[m.badge,m.poster]),...stills,trailer.poster])){
    const response=await detail.request.get(src);if(!response.ok())throw Error(src);
    art[src]=await webp(detail,await response.body(),src===info.background?960:380,src.includes('/static/') ? .97 : .79);
  }
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date()).replaceAll('-','.');
  writeFileSync('cinema-data.json',JSON.stringify({date,movies,movieNo,tabs,logo,only:only!,dolby,info,stills,trailer,art})+'\n');
  console.table(movies.map(({title,date,rate,age,dolby})=>({title,date,rate,age,dolby})));
  console.log(info);
}finally{await browser.close()}
