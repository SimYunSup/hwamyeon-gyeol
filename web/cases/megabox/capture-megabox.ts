import {chromium,type Page} from 'playwright';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

process.chdir(import.meta.dirname+'/../..');
const browser=await chromium.launch();
const base='https://www.megabox.co.kr/movie';
const movieNo='26078700';
const heights={movies:1440,movie:1820};
async function open(url:string,height:number){
  const page=await browser.newPage({viewport:{width:1440,height},locale:'ko-KR'});
  await page.goto(url,{waitUntil:'load'});
  const top=await page.locator('#header').evaluate(el=>el.getBoundingClientRect().top);
  if(top)await page.setViewportSize({width:1440,height:height+top});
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
async function capture(page:Page,id:keyof typeof heights,phase:'before'|'after'){
  mkdirSync(`dist/${id}`,{recursive:true});
  await page.evaluate(async()=>{await document.fonts.ready});
  const y=phase==='before'?await page.locator('#header').evaluate(el=>el.getBoundingClientRect().top):0;
  const image=await page.screenshot({animations:'disabled',clip:{x:0,y,width:1440,height:heights[id]}});
  writeFileSync(`dist/${id}/${phase}.webp`,Buffer.from((await webp(page,image,1440,.94)).split(',')[1],'base64'));
}
async function source(){
  const [list,detail]=await Promise.all([open(base,heights.movies),open(`${base}-detail?rpstMovieNo=${movieNo}`,heights.movie)]);
  await list.locator('#movieList li').nth(19).waitFor();
  const capturedAt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'}).format(new Date()).replaceAll('-','.');
  const rows=await list.locator('#movieList li').evaluateAll(async rows=>Promise.all(rows.map(async (row,index)=>{
    const el=(s:string)=>row.querySelector<HTMLElement>(s)!;
    const poster=row.querySelector<HTMLImageElement>('.poster')!;await poster.decode();
    const badge=getComputedStyle(el('.movie-grade')).backgroundImage.split('"')[1];
    return {rank:index+1,no:el('.movieBtn').dataset.no!,title:el('.tit-area .tit').innerText,poster:poster.src,
      badge,age:badge.split('/').pop()!.split('_')[0],rate:el('.rate').innerText,date:el('.date').innerText.slice(4),
      likes:el('.btn-like span').innerText,summary:el('.summary').textContent!.trim(),score:el('.my-score').offsetHeight?el('.number').innerText.split('\n')[0]:'',
      dolby:!!el('.splBtn')?.offsetHeight,only:!!el('img[src*="megaonly_main"]')?.offsetHeight};
  })));
  const original:{date:string;movies:typeof rows;art:Record<string,string>}|undefined=process.argv.includes('--keep-ranking')
    ?JSON.parse(readFileSync('cases/megabox/megabox-data.json','utf8')):undefined;
  const date=original?.date??capturedAt.split(' ')[0];
  const movies=original?.movies??rows.slice(0,8);
  const more=rows.filter(row=>!movies.some(m=>m.no===row.no)).map(({rank,...movie})=>movie);
  const film=movies.find(m=>m.no===movieNo);
  if(!film)throw Error('상세 영화가 박스오피스 8위 밖입니다. 목록과 상세 자료를 함께 검토하세요.');
  const logo=await list.locator('#header .ci a').evaluate(a=>getComputedStyle(a).backgroundImage.split('"')[1]);
  const icons=await list.locator('#header .link-area').evaluate(el=>{
    const icon=(selector:string)=>getComputedStyle(el.querySelector(selector)!).backgroundImage.split('"')[1];
    return {menu:icon('.btn-layer-sitemap'),search:icon('.btn-layer-search'),schedule:icon('.link-ticket'),account:icon('.btn-layer-mymega')};
  });
  const only=await list.locator('#movieList img[src*="megaonly_main"]').first().getAttribute('src');
  const dolby=await list.locator('#movieList .splBtn img').first().evaluate(i=>(i as HTMLImageElement).src);
  const tabs=await list.locator('#topMenu a').evaluateAll(nodes=>nodes.map(a=>({text:a.textContent!,url:(a as HTMLAnchorElement).href})));
  await detail.locator('#info .txt').waitFor();
  const info=await detail.evaluate(()=>{
    const text=(s:string)=>document.querySelector<HTMLElement>(s)!.innerText.trim();
    return {background:getComputedStyle(document.querySelector('.movie-detail-page .bg-img')!).backgroundImage.split('"')[1],
      dday:text('.movie-detail-cont .d-day'),english:text('.movie-detail-cont .title-eng'),audience:text('.movie-detail-cont .audience .cont'),
      rate:text('.movie-detail-cont .rate .cont'),likes:text('#intrstCnt'),summary:text('#info .txt'),credits:[...document.querySelectorAll<HTMLElement>('.movie-info p')].map(p=>p.innerText),
      formats:[...document.querySelectorAll<HTMLImageElement>('.movie-detail-cont .screen-type2 img')].filter(i=>i.offsetWidth).map(i=>({name:i.alt,src:i.src}))};
  });
  if(!original)await capture(list,'movies','before');
  await capture(detail,'movie','before');
  await detail.locator('#contentData .tab-list a').nth(1).click();
  await detail.getByText('아직 남겨진 관람평이 없어요.',{exact:true}).waitFor();
  await detail.locator('#contentData .tab-list a').nth(2).click();
  await detail.locator('#tab2 img').first().waitFor();
  const stills=await detail.locator('#tab2 img').evaluateAll(nodes=>nodes.map(i=>(i as HTMLImageElement).src));
  const trailers=await detail.locator('#tab1 .thumbs-img-button').evaluateAll(nodes=>nodes.map(i=>({title:(i as HTMLImageElement).alt,url:(i as HTMLElement).dataset.url!,poster:(i as HTMLImageElement).src})));
  const art:Record<string,string>={};
  for(const src of new Set([logo,only!,dolby,...Object.values(icons),info.background,...info.formats.map(f=>f.src),
      ...[...movies,...more].flatMap(m=>[m.badge,m.poster]),...stills,...trailers.map(t=>t.poster)])){
    if(original?.art[src]){art[src]=original.art[src];continue}
    const response=await detail.request.get(src);if(!response.ok())throw Error(src);
    art[src]=await webp(detail,await response.body(),src===info.background?960:380,src.includes('/static/') ? .97 : .79);
  }
  writeFileSync('cases/megabox/megabox-data.json',JSON.stringify({date,movies,more,capturedAt,movieNo,tabs,logo,icons,only:only!,dolby,info,stills,trailers,art})+'\n');
  console.table(movies.map(({title,date,rate,age,dolby})=>({title,date,rate,age,dolby})));
  console.log(info);
}
try{
  if(!process.argv.includes('--after-only'))await source();
  const content=execFileSync('bun',['build','cases/megabox/megabox.ts','--target=browser','--format=iife','--loader','.css:text'],{encoding:'utf8',maxBuffer:8*1024*1024});
  for(const id of ['movies','movie'] as const){
    const height=heights[id];
    const page=await browser.newPage({offline:true,viewport:{width:1440,height},locale:'ko-KR'});
    await page.setContent(`<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-${id}></gyol-${id}></body></html>`);
    await page.addScriptTag({content});
    await page.locator(id==='movies'?'gyol-cinema-card':'gyol-cinema-facts').first().waitFor();
    await page.locator('img').evaluateAll(images=>Promise.all(images.map(image=>(image as HTMLImageElement).decode())));
    await capture(page,id,'after');
  }
}finally{await browser.close()}
