import {mkdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import example from './kbo-clubs.json' with {type:'json'};

process.chdir(import.meta.dirname+'/../..');
const directory = 'dist/'+example.id;
const browser = await chromium.launch();
try {
  const width=1320;
  const page=await browser.newPage({viewport:{width,height:900},locale:'ko-KR'});
  await page.goto(example.url);
  const original=page.locator('.clubInfo');
  const records=await original.locator(':scope > table > tbody > tr').evaluateAll(rows=>rows.map(row=>{
    const [team,year,city,wins]=(row as HTMLTableRowElement).cells;
    const name=team.querySelector('a')!.textContent!.trim();
    const logo=team.querySelector('img')!.src;
    const [record,note='']=wins.innerText.trim().split('\n');
    const [,count,years]=record.match(/^(\d+회)\s*\((.+)\)$/)??['','기록 없음',''];
    if(record!=='-'&&!years)throw Error(record);
    const details=Array.from(team.querySelector('table')!.rows,r=>{
      const [th,td]=r.cells;
      return {label:th.textContent!.trim(),value:td.textContent!.trim(),link:td.querySelector('a')?.href??''};
    });
    return {name,logo,year:year.innerText.trim(),city:city.innerText.trim(),count,years,note,details};
  }));
  if(records.length!==10||records.some(c=>!c.name||c.details.length<7||c.details.some(d=>d.link&&!/^https?:\/\//.test(d.link))))throw Error('구단 상세 정보를 확인하세요.');
  for (const club of records) {
    const image=await page.request.get(club.logo);
    if (!image.ok()||image.headers()['content-type']!=='image/png') throw Error(`로고 확인: ${club.name}`);
    club.logo='data:image/png;base64,'+(await image.body()).toString('base64');
  }
  writeFileSync('cases/kbo/kbo-clubs-data.json',JSON.stringify(records,null,2)+'\n');
  const script=execFileSync('bun',['build','cases/kbo/kbo-clubs.ts','--target=browser','--format=iife','--loader','.css:text'],{encoding:'utf8'});
  const session=await page.context().newCDPSession(page);
  const height=await page.evaluate(()=>document.documentElement.scrollHeight);
  await page.setViewportSize({width,height});
  mkdirSync(directory,{recursive:true});
  async function capture(name:string,selector:string){
    const size=await page.locator(selector).first().evaluate(el=>getComputedStyle(el).fontSize);
    const {data}=await session.send('Page.captureScreenshot',{format:'webp',quality:95});
    writeFileSync(`${directory}/${name}.webp`,Buffer.from(data,'base64'));
    console.log(name,width,height,'팀명',size);
  }
  await capture('before','.clubInfo .emb');
  await page.addScriptTag({content:script});
  await original.evaluate(block=>block.replaceWith(document.createElement('gyol-clubs')));
  await page.locator('gyol-clubs .ds-card').first().waitFor();
  await page.locator('gyol-clubs .ds-card img').evaluateAll(images=>Promise.all(images.map(image=>(image as HTMLImageElement).decode())));
  if(await page.evaluate(()=>document.documentElement.scrollHeight)>height)throw Error('비교 이미지 높이를 확인하세요.');
  await capture('after','gyol-clubs strong');
} finally {await browser.close();}
