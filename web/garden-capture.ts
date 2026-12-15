// node web/garden-capture.ts — use the captured timetable, never today's availability.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const source=resolve(import.meta.dirname,'../out/fresh/garden/source');
type Slot={time:string;closed:boolean;target?:string[]};
type Sample={url:string;branch:string;date:string;poster:string;name:string;slots:Slot[]};
const {base,samples}: {base:string;samples:Sample[]}=JSON.parse(readFileSync(resolve(source,'data.json'),'utf8'));
const captures=samples.slice(0,3);
assert.deepEqual(samples[3].slots,captures[0].slots); // The single-theme page repeats 아뜰리에.
async function get(url:string) {
  const response=await fetch(url);
  if(!response.ok)throw Error(`${response.status}: ${url}`);
  return response;
}
async function image(url:string) {
  const response=await get(url);
  const type=response.headers.get('content-type');
  assert(type?.startsWith('image/'),url);
  return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`;
}
const files=['main_logo','btn_sns','tab_on','tab_off','ico_option_on01','ico_option_off','event02','age19','reservation','bg_date_box','main_bottom_bg'] as const;
const icons=Object.fromEntries(await Promise.all(files.map(async key=>[key,await image(`${base}img/${key}.png`)])));
// The original 01 step indicator is one authored image, not three independent buttons.
icons.process=await image(`${base}pimages/Shop/Sh_1554197559.jpg`);
const browser=await chromium.launch();
try {
  const page=await browser.newPage({offline:true});
  // Only crop the visible part of the branch intro and the calendar icon from the date field.
  // Use original posters, not cover-*.png: badges overlap those screenshot edges.
  const resize=async (src:string,width:number,height:number,region?:[number,number,number,number])=>page.evaluate(async ({src,width,height,region})=>{
    const img=new Image();img.src=src;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const [x,y,w,h]=region??[0,0,img.width,img.height];
    canvas.getContext('2d')!.drawImage(img,x,y,w,h,0,0,width,height);
    return width===48?canvas.toDataURL():canvas.toDataURL('image/webp',.91);
  },{src,width,height,region});
  icons.main_bottom_bg=await resize(icons.main_bottom_bg,1140,450,[321,627,1140,450]);
  icons.bg_date_box=await resize(icons.bg_date_box,48,48,[301,0,48,48]);
  const booking=await (await get(base+'reservation.html')).text();
  const branches=await page.evaluate(markup=>{
    const doc=new DOMParser().parseFromString(markup,'text/html');
    return Array.from(doc.querySelectorAll('.tabList a'),a=>({name:a.textContent.trim(),path:a.getAttribute('href')!.slice(1)}));
  },booking);
  assert.equal(branches.length,7);
  const schedules=await Promise.all(captures.map(async sample=>{
    const {branch,date,name,url,poster,slots}=sample;
    assert.equal(date,captures[0].date);
    assert.equal(url,base+branches.find(b=>b.name===branch)!.path);
    const id=slots.find(s=>s.target)!.target![0];
    for(const slot of slots)if(!slot.closed)assert.deepEqual(slot.target,[id,date,slot.time]);
    const markup=await (await get(url)).text();
    const details=await page.evaluate(({markup,name,url,poster})=>{
      const doc=new DOMParser().parseFromString(markup,'text/html');
      const box=Array.from(doc.querySelectorAll('.theme_box')).find(el=>el.querySelector('.h3_theme')!.textContent.trim()===name)!;
      if(new URL(box.querySelector('.theme_pic img')!.getAttribute('src')!,url).href!==poster)throw Error(`Changed poster: ${name}`);
      const levels=box.querySelectorAll('.level_img img');
      if(levels.length!==5)throw Error(`Changed scale: ${name}`);
      return {
        level:box.querySelectorAll('.level_img img[src$="ico_option_on01.png"]').length,
        signature:box.querySelector<HTMLElement>('.event02')!.style.display==='block',
        adult:box.querySelector<HTMLElement>('.age19')!.style.display==='block',
        tags:box.querySelector('.tag_tt')!.textContent.trim(),
        description:box.querySelector('.tag_txt')!.textContent.trim(),
      };
    },{markup,name,url,poster});
    return {branch,name,id,...details,slots:slots.map(({time,closed})=>({time,closed})),poster:await resize(await image(poster),300,400)};
  }));
  const data={base,branches,date:captures[0].date,icons,schedules};
  writeFileSync(resolve(import.meta.dirname,'garden-data.json'),JSON.stringify(data,null,2)+'\n');
} finally {await browser.close();}
