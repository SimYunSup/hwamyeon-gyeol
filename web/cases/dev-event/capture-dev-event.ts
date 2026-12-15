import {chromium,type Page} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

process.chdir(import.meta.dirname+'/../..');
const browser=await chromium.launch();
const targets={
  sessionslist:{height:1320,url:'https://devevent.app/events'},
  sessiondetail:{height:1660,url:'https://devevent.app/event/detail/3687'},
};
type Screen=keyof typeof targets;
async function open(id:Screen,offline=false){
  const {height,url}=targets[id];
  const page=await browser.newPage({locale:'ko-KR',viewport:{width:1440,height},offline});
  if(!offline){
    await page.goto(url,{waitUntil:'load'});
    const poster=id==='sessionslist'?'[class^=BannerDesktop_posterBox] img, [class^=EventCard_thumb] img':'[class^=DetailPoster_poster] img';
    await page.locator(poster).first().waitFor();
    await page.locator(poster).evaluateAll(nodes=>Promise.all(nodes.filter(n=>n.getBoundingClientRect().top<innerHeight).map(n=>(n as HTMLImageElement).decode())));
    await page.evaluate(()=>document.fonts.ready);
  }
  return page;
}
async function webp(page:Page,source:Buffer,width:number,quality:number){
  return page.evaluate(async ({src,width,quality})=>{
    const image=new Image();image.src=src;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=Math.min(width,image.width);canvas.height=Math.round(canvas.width*image.height/image.width);
    const ctx=canvas.getContext('2d')!;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/webp',quality);
  },{src:'data:image/png;base64,'+source.toString('base64'),width,quality});
}
async function capture(page:Page,id:Screen,phase:'before'|'after'){
  mkdirSync(`dist/${id}`,{recursive:true});
  const png=await page.screenshot({animations:'disabled'});
  const encoded=await webp(page,png,1440,.94);
  writeFileSync(`dist/${id}/${phase}.webp`,Buffer.from(encoded.split(',')[1],'base64'));
  const selectors=id==='sessionslist'?(phase==='before'?['[class^=FilterBar_field]','[class^=EventCard_title]','[class^=EventCard_link]']:['gyol-events-search','gyol-events-card .title','gyol-events-card']):
    ['h1','tbody tr','[class^=ApplyLink_link],gyol-events-apply a'];
  for(const selector of selectors){
    const positions=await page.locator(selector).evaluateAll(nodes=>nodes.map(node=>{const {top,bottom}=node.getBoundingClientRect();return [Math.round(top),Math.round(bottom)]}));
    console.log(id,phase,selector,positions.slice(0,7),positions.filter(([top,bottom])=>top>0&&bottom<=targets[id].height).length);
  }
}
type Entry={id:number;title:string;organizer:string;event_time_type:string;start_date_time:string;end_date_time:string;cover_image_link:string;tags:{tag_name:string}[];hosts:{host_name:string;id:number}[]};
async function source(){
  const [list,detail]=await Promise.all([open('sessionslist'),open('sessiondetail')]);
  await Promise.all([capture(list,'sessionslist','before'),capture(detail,'sessiondetail','before')]);
  const listing=await list.evaluate(()=>{
    const {fallbackData,banners,now}=JSON.parse(document.querySelector('#__NEXT_DATA__')!.textContent!).props.pageProps as {fallbackData:{dev_event:Entry[]}[];banners:{event:{id:number};banner_image:string}[];now:string};
    const visible=new Map(Array.from(document.querySelectorAll<HTMLElement>('[class^=EventCard_link]'),el=>[Number(el.querySelector<HTMLAnchorElement>('a[href*="/detail/"]')!.pathname.split('/').pop()),el.innerText.includes('NEW')]));
    const events=fallbackData.flatMap(month=>month.dev_event).map(item=>({id:item.id,title:item.title,org:item.organizer,hosts:item.hosts.map(host=>({name:host.host_name,id:host.id})),tags:item.tags.map(t=>t.tag_name),start:item.start_date_time,end:item.end_date_time,deadline:item.event_time_type==='RECRUIT',past:!visible.has(item.id),fresh:visible.get(item.id)===true,image:visible.has(item.id)?item.cover_image_link:''}));
    const svg=(sel:string)=>'data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(document.querySelector(sel+' svg')!));
    const icons={logo:svg('[class^=Header_header__logo]'),close:svg('[aria-label="공지 닫기"]'),moon:svg('[class^=ThemeToggle_toggle]'),search:svg('form'),prev:svg('[aria-label="이전 배너"]'),next:svg('[aria-label="다음 배너"]'),pause:svg('[aria-label="자동 넘김 멈추기"]'),timeline:svg('[aria-label="타임라인으로 보기"]'),calendar:svg('[aria-label="캘린더로 보기"]'),bookmark:svg('[aria-label="관심 행사에 담기"]'),copy:svg('[aria-label="링크 복사"]')};
    const topics=Array.from(document.querySelectorAll<HTMLAnchorElement>('[class^=TopicShortcuts_items] a'),a=>({url:a.href,label:a.getAttribute('aria-label')!,image:''}));
    return {now,events,icons,topics,banners:banners.map(b=>({id:b.event.id,image:b.banner_image}))};
  });
  await list.getByRole('button',{name:'자동 넘김 멈추기'}).click();
  const play=await list.locator('[class*=BannerControls_gap] svg').first().evaluate(svg=>'data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(svg)));
  for(const [index,topic] of listing.topics.entries()){
    const artwork=await list.locator('[class^=TopicShortcuts_icon]').nth(index).screenshot();
    topic.image=await webp(list,artwork,88,.94);
  }
  const info=await detail.evaluate(()=>{
    const text=(selector:string)=>Array.from(document.querySelectorAll<HTMLElement>('[class^=DetailBody_prose] '+selector),n=>n.innerText);
    const icon=(selector:string)=>'data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(document.querySelector('aside '+selector+' svg')!));
    return {intro:text('p')[0],talks:text('ul:first-of-type li'),notes:text('ul:last-of-type li'),summary:Array.from(document.querySelectorAll<HTMLTableRowElement>('tbody tr'),r=>[r.cells[0].innerText,r.cells[1].innerText]),apply:document.querySelector<HTMLAnchorElement>('aside a')!.href,host:document.querySelector<HTMLImageElement>('[class^=HostLogo_logo] img')!.src,remaining:document.querySelector<HTMLElement>('[class^=ApplyCard_status] b')!.innerText,icons:{zoom:icon('[class^=DetailPoster_hint]'),arrow:icon('a'),share:icon('[class^=ApplyCard_actions] > button:last-child')}};
  });
  async function optimize(url:string,width:number){
    const response=await list.request.get(url);
    if(!response.ok())throw Error(`이미지 응답 ${response.status()} · ${url}`);
    const encoded=await webp(list,await response.body(),width,.82);await response.dispose();return encoded;
  }
  const {events,banners,icons,...meta}=listing;
  const active=events.filter(e=>!e.past);
  if(!active.some(e=>e.id===3687))throw Error('12월 밋업이 목록에서 내려갔습니다. 기록한 자료를 쓰려면 --after-only로 실행하세요.');
  const {icons:detailIcons,...details}=info;
  details.host=await optimize(info.host,60);
  for(let index=0;index<active.length;index+=5){
    await Promise.all(active.slice(index,index+5).map(async event=>{
      const banner=banners.find(b=>b.id===event.id);
      const url=banner?.image||event.image;
      if(url)event.image=await optimize(url,event.id===3687?1024:banner?620:320);
    }));
  }
  const data={...meta,events,banners:banners.map(b=>b.id),icons:{...icons,...detailIcons,play},details};
  writeFileSync('cases/dev-event/dev-event-data.json',JSON.stringify(data)+'\n');
  console.log({total:events.length,active:active.length,now:meta.now,upcoming:active.filter(e=>e.end>meta.now).length,deadlines:active.filter(e=>e.deadline&&e.end>meta.now).length});
}
async function preview(){
  const dir=mkdtempSync('dist/events-');
  try{
    execFileSync('bun',['build','cases/dev-event/dev-event.ts','--target=browser','--format=iife',`--outdir=${dir}`]);
    for(const id of Object.keys(targets) as Screen[]){
      const page=await open(id,true);
      await page.setContent(`<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-${id}></gyol-${id}></body></html>`);
      await page.addScriptTag({path:join(dir,'dev-event.js')});
      await page.locator('gyol-events-header').first().waitFor();
      await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(n=>(n as HTMLImageElement).decode())));
      await capture(page,id,'after');
    }
  }finally{rmSync(dir,{recursive:true,force:true})}
}
try{
  if(!process.argv.includes('--after-only'))await source();
  if(!process.argv.includes('--before-only'))await preview();
}finally{await browser.close()}
