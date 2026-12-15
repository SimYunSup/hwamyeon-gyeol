import {chromium,type Page} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';

process.chdir(import.meta.dirname+'/../..');
const browser=await chromium.launch();
const trail='https://www.jejuolle.org/trail#/';
const targets={activities:{url:trail,height:1130},activity:{url:trail+'road/01',height:1220}};
type Id=keyof typeof targets;
async function open(id:Id,offline=false){
  const {url,height}=targets[id];
  const page=await browser.newPage({viewport:{width:1440,height},locale:'ko-KR',offline});
  if(!offline){
    await page.goto(url);
    await page.locator(id==='activities'?'.map_area .route_img':'.course-header').first().waitFor();
    await page.evaluate(()=>document.fonts.ready);
  }
  return page;
}
async function capture(page:Page,id:Id,stage:'before'|'after'){
  const png=await page.screenshot({animations:'disabled'});
  const body=await page.evaluate(async src=>{
    const img=new Image();img.src=src;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
    canvas.getContext('2d')!.drawImage(img,0,0);
    return canvas.toDataURL('image/webp',.94).split(',')[1];
  },'data:image/png;base64,'+png.toString('base64'));
  mkdirSync(`dist/${id}`,{recursive:true});
  writeFileSync(`dist/${id}/${stage}.webp`,Buffer.from(body,'base64'));
  const selectors=id==='activities'?(stage==='before'?['.map_notice','.map_area','.route_text p']:['gyol-outdoors-notice','.island','.row .length']):
    (stage==='before'?['.course-text dd','.chair-point','.app-btn','.road-gallery','.around-tab']:['.stats dd','.accessible','gyol-outdoors-map-link','gyol-outdoors-gallery','gyol-outdoors-nearby']);
  for(const selector of selectors) console.log(id,stage,selector,await page.locator(selector).evaluateAll(es=>{
    const boxes=es.map(e=>e.getBoundingClientRect()).filter(r=>r.height);
    const limit=es[0].closest('.rows')?.getBoundingClientRect().bottom??innerHeight;
    return {top:boxes.length?Math.round(boxes[0].top):null,visible:boxes.filter(r=>r.top>=0&&r.bottom<=innerHeight&&r.bottom<=limit).length};
  }));
}
async function source(){
  const [home,detail]=await Promise.all([open('activities'),open('activity')]);
  const play=home.locator('.top-bnr-wrapper .control-play');
  const pause=await play.evaluate(el=>getComputedStyle(el).backgroundImage.slice(5,-2));
  await play.click();
  const current=home.locator('.top-bnr-wrapper .swiper-slide-active');
  await play.evaluate(async el=>{const img=new Image();img.src=getComputedStyle(el).backgroundImage.slice(5,-2);await img.decode()});
  for(let i=Number(await current.getAttribute('data-swiper-slide-index'));i>0;i--){
    await home.locator('.top-bnr-wrapper .progress-btn.prev').click();
    await home.locator(`.top-bnr-wrapper [data-swiper-slide-index="${i-1}"].swiper-slide-active`).waitFor();
    await home.locator('.top-bnr-wrapper .swiper-wrapper').evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished))});
  }
  await capture(home,'activities','before');await capture(detail,'activity','before');
  const header=()=>home.evaluate(()=>{
    const links=(s:string)=>Array.from(document.querySelector('.pc-header')!.querySelectorAll<HTMLAnchorElement>(s),a=>({title:a.innerText,url:a.href.split('?')[0],icon:getComputedStyle(a).backgroundImage.slice(5,-2)}));
    return {pages:links('.page-list a'),sites:links('.site-list a'),logo:links('.logo a')[0],nav:links('.gnb-list a,.support-btn')};
  });
  const ko=await header();
  const main=await home.evaluate(()=>{
    const get=(s:string)=>document.querySelector<HTMLElement>(s)!;
    const bg=(el:Element)=>getComputedStyle(el).backgroundImage.slice(5,-2);
    const notice=document.querySelector<HTMLAnchorElement>('.notice_text a')!;
    const banner='.top-bnr-wrapper ';
    const banners=Array.from(document.querySelectorAll<HTMLElement>(banner+'li')).sort((a,b)=>Number(a.dataset.swiperSlideIndex)-Number(b.dataset.swiperSlideIndex)).map(el=>({url:el.querySelector('a')!.href,img:el.querySelector('img')!.src}));
    const area=get('.map_area').getBoundingClientRect();
    const bounds=(el:Element)=>{const r=el.getBoundingClientRect();return {x:Math.round(r.x-area.x),y:Math.round(r.y-area.y),width:r.width,height:r.height}};
    const layers=Array.from(document.querySelectorAll('.map-wrapper,.map_area,.map_area [id^=route_line],.map_area .route_img'),el=>({src:bg(el),pos:getComputedStyle(el).backgroundPosition,...bounds(el)})).filter(layer=>layer.src);
    const courses=Array.from(document.querySelectorAll('.map_area section'),el=>{
      const label=el.querySelector('.route_label')!;
      const [title,level,stats]=el.querySelector('p')!.innerHTML.split('<br>');
      const [distance,time]=stats.split(': ')[1].split(', ');
      const {x,y,width,height}=bounds(label);
      return {name:label.textContent!,title,level:level.slice(-1),distance:distance.toLowerCase(),time,x:x+width/2,y:y+height/2};
    });
    return {courses,layers,banners,notice:{title:notice.innerText,url:notice.href,icon:bg(get('.notice_text dt')),close:document.querySelector<HTMLImageElement>('.notice-btn img')!.src},prev:bg(get(banner+'.prev')),next:bg(get(banner+'.next')),play:bg(get(banner+'.control-play')),heading:get('.map_text dd').innerText,total:get('.map_text dt').innerText};
  });
  await home.locator('#route_img1').hover();await home.locator('#route_txt_area1').waitFor();
  assert.equal(await home.locator('.route_text:visible').count(),1);
  await home.locator('.language-list select').selectOption('en');await home.locator('.pc-header .gnb-list').getByText('Trails').waitFor();
  const en=await header();
  const info=await detail.evaluate(()=>{
    const all=(s:string)=>Array.from(document.querySelectorAll<HTMLElement>(s));
    const bg=(s:string)=>getComputedStyle(document.querySelector(s)!).backgroundImage.slice(5,-2);
    const img=(s:string)=>document.querySelector<HTMLImageElement>(s)!.src;
    const text=(s:string)=>document.querySelector(s)!.textContent!.trim();
    const routes=all('.road-select .option-item a').map(a=>({title:a.textContent!,url:(a as HTMLAnchorElement).href,icon:a.querySelector('img')!.src}));
    const businesses=all('.around-table').map(table=>Array.from(table.querySelectorAll('.table-store'),td=>({name:td.firstChild!.textContent!.trim(),discount:!!td.querySelector('.table-ico'),address:td.nextElementSibling!.textContent!.trim()})));
    const sights=all('.tourist-item').map(el=>({img:el.querySelector('img')!.src,title:el.querySelector('dt')!.textContent!,text:el.querySelector('dd')!.textContent!.trim()}));
    const gallery=all('.road-gallery .swiper-slide').sort((a,b)=>Number(a.dataset.swiperSlideIndex)-Number(b.dataset.swiperSlideIndex)).map(n=>n.querySelector('img')!.src);
    return {routes,businesses,sights,gallery,prev:img('.road-gallery .btn-prev img'),next:img('.road-gallery .btn-next img'),pin:bg('.road-select-btn span'),arrow:bg('.road-select-btn'),passport:bg('.table-ico'),kakao:bg('.app-btn.kakao'),naver:bg('.app-btn.naver'),
      map:img('.map-bg .pc-img'),mini:img('.map-mini img'),key:img('.map-category .pc-img'),line:img('.roadmap-wrapper .pc-img'),mobileLine:img('.roadmap-wrapper .mo-img'),elevation:img('.data-item-01 img'),
      intro:text('.course-title dd'),tip:text('.course-tip dd'),stats:all('.course-text dd').map(e=>e.innerText),wheel:all('.chair-point dd').map(e=>e.innerText),wheelText:text('.chair-text'),center:all('.center-point dt,.center-point dd').map(e=>e.innerText)};
  });
  const mapUrls:string[]=[];
  await detail.context().route(/^https?:\/\/map\.(naver|kakao)\.com\//,async route=>{
    if(!route.request().isNavigationRequest())return route.continue();
    mapUrls.push(route.request().url().replace(/^http:/,'https:'));await route.abort();
  });
  for(const link of await detail.locator('.app-btn').all()){
    const opened=detail.waitForEvent('popup');await link.click();await (await opened).close();
  }
  assert.equal(mapUrls.length,4);
  await detail.goto(info.map);
  const data=await detail.evaluate(async ({main,ko,en,info,pause,mapUrls})=>{
    const image=async(src:string)=>{const img=new Image();img.src=src;await img.decode();return img};
    const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d')!;
    const {layers,...rest}=main;
    canvas.width=1100;canvas.height=700;
    const images=await Promise.all(layers.map(l=>image(l.src)));
    layers.forEach(({x,y,width,height,pos},i)=>{
      const img=images[i];ctx.save();ctx.beginPath();ctx.rect(x,y,width,height);ctx.clip();
      const [left,top]=pos.split(' ').map(parseFloat);ctx.drawImage(img,x+(width-img.width)*left/100,y+(height-img.height)*top/100);ctx.restore();
    });
    const island=canvas.toDataURL('image/webp',.96);
    const convert=async(src:string,width:number,quality=.89)=>{
      const img=await image(src);canvas.width=Math.min(width,img.width);canvas.height=Math.round(canvas.width*img.height/img.width);
      ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/webp',quality);
    };
    for(const nav of [ko,en])for(const item of [nav.logo,...nav.sites,...nav.nav])if(item.icon)item.icon=await convert(item.icon,190);
    for(const course of info.routes)course.icon=await convert(course.icon,90);
    for(const item of rest.banners)item.img=await convert(item.img,1280,.83);
    for(const item of info.sights)item.img=await convert(item.img,420,.80);
    for(const k of ['prev','next','pin','arrow','passport','kakao','naver'] as const)info[k]=await convert(info[k],100);
    for(const k of ['map','mini','key','line','mobileLine','elevation'] as const)info[k]=await convert(info[k],1000,.96);
    for(const k of ['prev','next','play'] as const)rest[k]=await convert(rest[k],48);
    for(const k of ['icon','close'] as const)rest.notice[k]=await convert(rest.notice[k],48);
    for(let i=0;i<info.gallery.length;i++)info.gallery[i]=await convert(info.gallery[i],960,.78);
    return {main:{...rest,island,pause:await convert(pause,48)},ko,en,info,mapUrls};
  },{main,ko,en,info,pause,mapUrls});
  assert.equal(data.main.courses.length,27);assert.equal(data.info.routes.length,29);assert.equal(data.info.gallery.length,15);
  writeFileSync('cases/jeju-olle/jeju-olle-data.json',JSON.stringify(data)+'\n');
  console.log('코스',data.main.courses.length,'주변 업체',data.info.businesses.map(items=>items.length),'안내소',data.info.center);
}
try{
  if(!process.argv.includes('--after-only'))await source();
  if(!process.argv.includes('--source-only')){
    const temp=mkdtempSync('dist/outdoors-');
    try{
      execFileSync('bun',['build','cases/jeju-olle/jeju-olle.ts','--target=browser','--format=iife',`--outdir=${temp}`]);
      for(const id of Object.keys(targets) as Id[]){
        const page=await open(id,true);
        await page.setContent(`<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-${id}></gyol-${id}></body></html>`);
        await page.addScriptTag({path:join(temp,'jeju-olle.js')});
        await page.locator('gyol-outdoors-header').waitFor();
        await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(i=>(i as HTMLImageElement).decode())));
        await capture(page,id,'after');
      }
    }finally{rmSync(temp,{recursive:true,force:true})}
  }
}finally{await browser.close()}
