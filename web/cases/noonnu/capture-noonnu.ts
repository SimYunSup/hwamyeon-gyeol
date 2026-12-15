import {chromium,type Page} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

process.chdir(import.meta.dirname+'/../..');
const browser=await chromium.launch();
const urls={fonts:'https://noonnu.cc/index',typeface:'https://noonnu.cc/font_page/694'};
type Screen=keyof typeof urls;
const viewport={width:1440,height:1080};
async function capture(page:Page,id:Screen,phase:'before'|'after'){
  const png=phase==='before'?readFileSync(`dist/${id}/relay.png`):await page.screenshot({animations:'disabled'});
  const encoded=await page.evaluate(async source=>{
    const image=new Image();image.src=source;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    canvas.getContext('2d')!.drawImage(image,0,0);
    return canvas.toDataURL('image/webp',.92).split(',')[1];
  },'data:image/png;base64,'+png.toString('base64'));
  mkdirSync(`dist/${id}`,{recursive:true});
  writeFileSync(`dist/${id}/${phase}.webp`,Buffer.from(encoded,'base64'));
  if(phase==='before')return;
  const selector=id==='fonts'?'gyol-fonts-card':'input[type=range],table,tbody tr';
  console.log(id,phase,await page.locator(selector).evaluateAll(els=>els.map(e=>{
    const box=e.getBoundingClientRect();return [Math.round(box.top),Math.round(e.closest('.noon-page-fonts a')?.parentElement!.getBoundingClientRect().bottom??box.bottom)];
  })));
}
async function original(id:Screen){
  const page=await browser.newPage({viewport,locale:'ko-KR'});
  await page.goto(urls[id],{waitUntil:'domcontentloaded'});
  await page.locator(id==='fonts'?'textarea[name=editor]':'input[type=range]').first().waitFor();
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].filter(e=>e.width&&e.getBoundingClientRect().y<innerHeight).map(e=>e.decode()));
  });
  return page;
}
async function source(){
  const [list,detail]=await Promise.all([original('fonts'),original('typeface')]);
  const logo=await list.locator('a[href="/"] svg:visible').first().evaluate(e=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(e.outerHTML));
  const star=await list.locator('[data-controller="fonts--like"] svg path').nth(1).getAttribute('d');
  const phrases=['세상에 이런 폰트가\n나오다니 천재인듯','가나다라마바사\n아자차카타파하','한글과 영문 Aa\n0123456789'];
  const cards=await list.locator('.noon-page-fonts a[href^="/font_page"]').evaluateAll(async (nodes,samples)=>{
    const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d')!;
    const result=[];
    for(const node of nodes.slice(0,24)){
      const card=node.parentElement!;
      const area=card.querySelector('textarea')!;
      const font='60px '+getComputedStyle(area).fontFamily;
      const faces=await document.fonts.load(font,samples.join(''));
      if(!faces.length)throw Error(font);
      const render=(text:string)=>{
        ctx.font=font;
        const lines=text.split('\n');
        canvas.width=Math.ceil(Math.max(...lines.map(line=>ctx.measureText(line).width)))+12;canvas.height=168;
        ctx.font=font;ctx.textBaseline='middle';ctx.fillStyle='#111827';
        lines.forEach((line,i)=>ctx.fillText(line,6,42+84*i));
        return {width:canvas.width,image:canvas.toDataURL('image/webp',.86)};
      };
      const info=card.querySelector('[data-fonts-target=fontVariantsCount]')?.textContent?.trim()??'';
      result.push({name:node.querySelector('img')!.alt,creator:node.querySelector('p')!.textContent!.trim(),url:(node as HTMLAnchorElement).href,info,count:Number(info.match(/(\d+)가지/)?.[1]??1),samples:samples.map(render)});
    }
    return result;
  },phrases);
  const rows=await detail.locator('tbody tr').evaluateAll(nodes=>nodes.map(e=>[...e.querySelectorAll('td')].map(cell=>cell.innerText.trim())));
  const fontUrl=await detail.evaluate(()=>performance.getEntriesByType('resource').find(e=>e.name.endsWith('/PretendardVariable.woff2'))!.name);
  const [font,ofl]=await Promise.all([fetch(fontUrl),fetch('https://raw.githubusercontent.com/orioncactus/pretendard/main/LICENSE')]);
  assert.ok(font.ok&&ofl.ok);
  const license=await ofl.text();assert.match(license,/SIL OPEN FONT LICENSE Version 1.1/);
  const variable=Buffer.from(await font.arrayBuffer());assert.equal(variable.toString('ascii',0,4),'wOF2');
  assert.equal(rows.length,7);assert.equal(cards[0].url,urls.typeface);
  writeFileSync('cases/noonnu/noonnu-data.json',JSON.stringify({logo,star,phrases,cards,rows,fontUrl,license,variable:variable.toString('base64')})+'\n');
  await Promise.all([list.close(),detail.close()]);
}
async function preview(id:Screen,temp:string){
  const page=await browser.newPage({viewport:{...viewport,height:id==='typeface'?2060:viewport.height},locale:'ko-KR',offline:true});
  page.on('pageerror',error=>{throw error});
  await page.setContent(`<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-${id}></gyol-${id}></body></html>`);
  await page.addScriptTag({path:join(temp,'noonnu.js')});
  await page.locator(id==='fonts'?'gyol-fonts-card':'table').first().waitFor();
  await page.locator('img').evaluateAll(images=>Promise.all(images.map(e=>(e as HTMLImageElement).decode())));
  await page.evaluate(()=>document.fonts.ready);
  await capture(page,id,'after');
  for(const width of [1440,1080,815]){
    await page.setViewportSize({...viewport,width});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.ok((await page.getByRole('navigation',{name:'눈누 서비스'}).boundingBox())!.height<80);
    if(process.env.FONT_SHOTS)await page.screenshot({path:join(process.env.FONT_SHOTS,`${id}-${width}.png`),fullPage:true});
    if(id==='fonts'){
      const cards=page.locator('gyol-fonts-card');
      assert.equal(await cards.count(),24);
      const input=page.getByRole('searchbox');
      await input.fill('길형진');assert.equal(await cards.count(),1);
      await input.fill('없는글꼴');assert.equal(await cards.count(),0);
      await input.fill('');
      await page.locator('gyol-fonts-favorite button').nth(1).click();
      await page.getByRole('button',{name:'즐겨찾기 1'}).click();
      assert.equal(await cards.count(),1);
      await page.getByRole('button',{name:'즐겨찾기 1'}).click();
      await page.locator('gyol-fonts-favorite button').nth(1).click();
      await page.getByLabel('가변 폰트만').check();
      assert.equal(await cards.count(),4);
      await page.getByLabel('가변 폰트만').uncheck();
      await page.getByRole('button',{name:'굵기 개수 늘리기'}).click();
      assert.ok(await cards.count()<24);
      await page.getByRole('button',{name:'굵기 개수 줄이기'}).click();
      await page.getByRole('button',{name:'리스트 뷰'}).click();
      assert.equal(await cards.first().getAttribute('list'),'');
      await page.getByRole('button',{name:'그리드 뷰'}).click();
      await page.getByLabel('비교 문구').selectOption('1');
      assert.equal(await cards.first().locator('img').getAttribute('alt'),'가나다라마바사 아자차카타파하');
      await page.getByLabel('비교 문구').selectOption('0');
    }else{
      assert.equal(await page.evaluate(()=>[...document.fonts].find(f=>f.family==='NoonnuPreview')?.status),'loaded');
      const range=page.getByRole('slider');
      await range.press('End');assert.equal(await range.inputValue(),'930');
      const phrase=page.getByRole('textbox',{name:'미리보기 문구'});
      await phrase.fill('아름다운 글자');
      assert.equal(await page.locator('.sample').first().innerText(),'아름다운 글자');
      await page.getByRole('button',{name:'크기 늘리기'}).click();
      assert.equal(await page.locator('input[type=number]').inputValue(),'25');
      await page.getByRole('button',{name:'처음으로'}).click();
      assert.equal(await range.inputValue(),'400');
      assert.equal(await phrase.inputValue(),'');
      assert.equal(await page.locator('tbody tr').count(),7);
      assert.equal(await page.locator('gyol-fonts-similar a').count(),10);
      assert.equal(await page.locator('gyol-fonts-questions img').count(),3);
      assert.match(await page.locator('gyol-fonts-webfont textarea').inputValue(),/font-weight: 45 930/);
      await page.getByRole('button',{name:'움직여 보기'}).click();
      await page.waitForFunction(()=>document.querySelector('gyol-typeface')!.shadowRoot!.querySelector('gyol-fonts-axis')!.shadowRoot!.querySelector('input')!.value!=='400');
      await page.getByRole('button',{name:'멈추기'}).click();
      await page.getByRole('button',{name:'처음으로'}).click();
      await page.getByRole('button',{name:'전체 서비스'}).click();
      assert.ok(await page.locator('footer a[href="https://noonnu.cc/tools"]').isVisible());
    }
    const star=page.locator('gyol-fonts-favorite button').first();
    await star.press('Space');assert.equal(await star.getAttribute('aria-pressed'),'true');
    await star.press('Space');assert.equal(await star.getAttribute('aria-pressed'),'false');
    await page.evaluate(()=>window.scrollTo(0,0));
  }
  await page.close();
}
try{
  if(!process.argv.includes('--after-only')){
    // Use manually reviewed Chrome relay screenshots, not ad-covered headless captures.
    const page=await browser.newPage({offline:true});
    for(const id of Object.keys(urls) as Screen[]){
      if(process.argv.includes('--relay'))await capture(page,id,'before');
      else {
        const response=await fetch(`https://gyol.ethansup.net/media/${id}/before.webp`);
        if(!response.ok||response.headers.get('content-type')!=='image/webp')throw Error(`${id}: 원본 캡처가 없습니다.`);
        mkdirSync(`dist/${id}`,{recursive:true});
        writeFileSync(`dist/${id}/before.webp`,new Uint8Array(await response.arrayBuffer()));
      }
    }
    if(process.argv.includes('--refresh-data'))await source();
  }
  if(!process.argv.includes('--before-only')){
    const temp=mkdtempSync('dist/fonts-');
    try{
      execFileSync('bun',['build','cases/noonnu/noonnu.ts','--target=browser','--format=iife',`--outdir=${temp}`]);
      await preview('fonts',temp);await preview('typeface',temp);
    }finally{rmSync(temp,{recursive:true,force:true})}
  }
}finally{await browser.close()}
