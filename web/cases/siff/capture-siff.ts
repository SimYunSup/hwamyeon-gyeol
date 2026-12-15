import {chromium,type Page} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

process.chdir(import.meta.dirname+'/../..');
const targets={
  siffprogram:{height:1330,url:'https://siff.kr/screen-section/feature-competition/'},
  sifffilm:{height:1450,url:'https://siff.kr/films/모종의-탐정/'},
};
type Screen=keyof typeof targets;
const browser=await chromium.launch();
async function open(id:Screen,offline=false){
  const {url,height}=targets[id];
  const page=await browser.newPage({viewport:{width:1440,height},locale:'ko-KR',offline});
  if(!offline){
    await page.goto(url);
    await page.evaluate(async()=>{await document.fonts.ready});
    await page.locator(id==='siffprogram'?'.ff-card__img':'.ff-film__still-img').evaluateAll(images=>Promise.all(images.map(el=>{
      const img=el as HTMLImageElement;img.loading='eager';return img.decode();
    })));
  }
  return page;
}
async function capture(page:Page,id:Screen,phase:'before'|'after'){
  const png=await page.screenshot({animations:'disabled'});
  const image=await page.evaluate(async src=>{
    const img=new Image();img.src=src;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
    canvas.getContext('2d')!.drawImage(img,0,0);
    return canvas.toDataURL('image/webp',.94).split(',')[1];
  },'data:image/png;base64,'+png.toString('base64'));
  mkdirSync('dist/'+id,{recursive:true});
  writeFileSync(`dist/${id}/${phase}.webp`,Buffer.from(image,'base64'));
  const selectors=id==='siffprogram'?(phase==='before'?'.ff-card__title':'.film-title,.dates'):
    (phase==='before'?'.ff-film__section--screening,.ff-film__screening-date,.ff-film__section--synopsis,.ff-film__section--director,.ff-film__section--note':'.screening,.show-date,.synopsis,.director,.note');
  console.log(id,phase,await page.locator(selectors).evaluateAll(elements=>elements.filter(el=>el.getBoundingClientRect().height).map(el=>[el.className,Math.round(el.getBoundingClientRect().top)])));
}
async function source(){
  const [list,detail]=await Promise.all([open('siffprogram'),open('sifffilm')]);
  const mark=await list.locator('#pc-header [data-ff-set="full"]').boundingBox();assert(mark);
  // The original wordmark extends above the element's line box.
  const logo=await list.screenshot({animations:'disabled',clip:{...mark,y:mark.y-6,height:mark.height+6}});
  await capture(list,'siffprogram','before');
  const player=detail.frameLocator('.ff-film__trailer iframe');
  const poster=await player.locator('[style*="i.ytimg.com/vi/"]').first().evaluate(el=>getComputedStyle(el).backgroundImage.slice(5,-2));
  await capture(detail,'sifffilm','before');
  const nav=await list.evaluate(()=>{
    const svg=(el:Element)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(el.querySelector('svg')!.outerHTML);
    const link=(a:HTMLAnchorElement)=>({name:a.textContent!.trim(),url:a.href});
    const links=(selector:string)=>[...document.querySelectorAll<HTMLAnchorElement>(selector)].map(link);
    const text=(selector:string)=>document.querySelector<HTMLElement>(selector)!.innerText;
    return {
      event:text('.ff-topbar__text'),period:text('.ff-topbar__period'),
      social:[...document.querySelectorAll<HTMLAnchorElement>('#pc-header .ff-topbar__sns-item')].map(a=>({name:a.ariaLabel!,icon:svg(a),url:a.href})),
      tools:links('#pc-header .ff-topbar__links a'),search:svg(document.querySelector('.ff-search__submit')!),action:document.querySelector<HTMLFormElement>('.ff-search__bar')!.action,
      menu:[...document.querySelectorAll('#menu-main-menu > li.menu-item')].map(item=>({...link(item.querySelector('a')!),children:[...item.querySelectorAll<HTMLAnchorElement>(':scope > ul a')].map(link)})),
      sections:links('.ff-subnav__list--sub a'),
      footer:svg(document.querySelector('.ff-footer__logo')!),caption:text('.ff-footer__caption'),address:text('.ff-footer__group--address'),host:text('.ff-footer__group--host'),
      hours:text('.ff-footer__group--hours'),contact:links('.ff-footer__group--contact a'),policies:links('.ff-footer__group--policy a'),copyright:text('.ff-footer__group--copyright'),
    };
  });
  // Get each film's performance data from its own festival page, in program order.
  const films=await list.evaluate(async()=>{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!;const films=[];
    for(const card of document.querySelectorAll<HTMLAnchorElement>('.ff-card__link')){
      const img=card.querySelector('img')!;
      canvas.width=Math.min(680,img.naturalWidth);canvas.height=Math.round(canvas.width*img.naturalHeight/img.naturalWidth);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const response=await fetch(card.href);if(!response.ok)throw Error(card.href);
      const doc=new DOMParser().parseFromString(await response.text(),'text/html');
      function language(code:'ko'|'en'){
        const title=card.querySelector(`.ff-card__title .ff-lang--${code}`)!.textContent!.trim();
        const [director,year,runtime]=card.querySelector(`.ff-card__meta .ff-lang--${code}`)!.textContent!.split(' / ');
        const shows=[...doc.querySelectorAll(`.ff-lang--${code} .ff-film__screening`)].map(show=>{
          const text=(className:string)=>show.querySelector('.ff-film__screening-'+className)!.textContent!.trim();
          const badges=[...show.querySelectorAll<HTMLElement>('.ff-timetable__badge')].map(b=>({kind:b.classList[1].split('--')[1],label:b.querySelector('span')!.textContent!,meaning:b.title}));
          return {date:text('date'),time:text('time'),venue:text('venue'),name:text('name'),url:show.querySelector('a')!.href,badges};
        });
        if(!shows.length)throw Error(title);
        return {title,director,year,runtime,shows};
      }
      films.push({url:card.href,still:canvas.toDataURL('image/webp',.87),ko:language('ko'),en:language('en')});
    }
    return films;
  });
  const info=await detail.evaluate(async()=>{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!;
    async function photo(img:HTMLImageElement,width:number){
      img.loading='eager';await img.decode();canvas.width=Math.min(width,img.naturalWidth);canvas.height=Math.round(canvas.width*img.naturalHeight/img.naturalWidth);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/webp',.89);
    }
    function language(code:'ko'|'en'){
      const article=document.querySelector('.ff-film__main .ff-lang--'+code)!;
      const paragraphs=(key:string)=>[...article.querySelectorAll('.ff-film__section--'+key+' p')].map(el=>el.textContent!.trim());
      const staff=[...article.querySelectorAll('.ff-film__staff-row')].map(row=>({role:row.querySelector('dt')!.textContent!,names:row.querySelector('dd')!.textContent!}));
      return {meta:document.querySelector('.ff-film__info .ff-lang--'+code)!.textContent!.trim(),synopsis:paragraphs('synopsis'),intention:paragraphs('intention'),awards:paragraphs('awards'),bio:paragraphs('director'),staff,note:paragraphs('note')};
    }
    const images=[];for(const img of document.querySelectorAll<HTMLImageElement>('.ff-film__still-img'))images.push({src:await photo(img,1024),alt:img.alt});
    const festival=document.querySelector<HTMLAnchorElement>('.ff-film__festival')!;
    const trailer=document.querySelector<HTMLIFrameElement>('.ff-film__trailer iframe')!;
    return {images,portrait:await photo(document.querySelector('.ff-film__director-img')!,320),ko:language('ko'),en:language('en'),
      festival:{name:festival.innerText,url:festival.href},trailer:{name:trailer.title,url:'https://www.youtube.com/watch?v='+new URL(trailer.src).pathname.split('/').pop()},
      arrow:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(document.querySelector('.ff-film__nav--next svg')!.outerHTML)};
  });
  const response=await detail.request.get(poster);assert(response.ok());
  const thumbnail=await detail.evaluate(async src=>{
    const img=new Image();img.src=src;await img.decode();const canvas=document.createElement('canvas');canvas.width=680;canvas.height=680*img.height/img.width;
    canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/webp',.85);
  },'data:image/jpeg;base64,'+(await response.body()).toString('base64'));
  assert(films.some(f=>decodeURI(f.url)===targets.sifffilm.url));assert.equal(films.length,12);
  writeFileSync('cases/siff/siff-data.json',JSON.stringify({logo:'data:image/png;base64,'+logo.toString('base64'),nav,films,info,thumbnail})+'\n');
  console.log(films.map(({ko})=>[ko.title,ko.shows.map(show=>`${show.date} ${show.time} ${show.badges.map(b=>b.label).join('/')}`)]));
  await list.close();await detail.close();
}
try{
  if(!process.argv.includes('--after-only'))await source();
  if(!process.argv.includes('--source-only')){
    const content=execFileSync('bun',['build','cases/siff/siff.ts','--target=browser','--format=iife'],{encoding:'utf8',maxBuffer:8*1024*1024});
    for(const id of Object.keys(targets) as Screen[]){
      const page=await open(id,true);
      await page.setContent(`<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-${id}></gyol-${id}></body></html>`);
      await page.addScriptTag({content});
      await page.locator('gyol-siff-header').waitFor();
      await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(i=>(i as HTMLImageElement).decode())));
      await capture(page,id,'after');
      await page.close();
    }
  }
}finally{await browser.close()}
