import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync}from'node:fs';
import {colorsFor,frequentAccent,rankColors,type PaletteUsage} from './color-usage.ts';
import {profiles} from './cases/profile-registry.ts';
import {variantFor} from './cases/catalog-registry.ts';
import {revisionFor} from './cases/revisions.ts';
import {analysisDay} from './cases/run-dates.ts';
import {chromium,type Page} from 'playwright';
import {cases,preview,services,siteNames} from './library.ts';
import {page as render} from './page.ts';

import {auditCatalog,catalogLabels,previewBacklinks} from './catalog-audit.ts';
import {decisionsFor} from './cases/decisions.ts';
import {roleReasonsFor} from './cases/role-reasons.ts';
import {readyForCapture} from './cases/ready-for-capture.ts';
import {mediaPath} from './study-media.ts';
import {screenFile,screenModels,isModelStudy,hasAlternatives,modelKeys,screenLabel,screenVersion,type ScreenModel as Model} from './cases/models.ts';
import {proofFor} from './cases/model-reviews.ts';
import {purposes} from './cases/purposes.ts';
import {studies} from './cases/screens-registry.ts';
import {luminance,type RGB} from '../system/theme.ts';
import {hasRedesign} from './cases/ux-briefs.ts';
import {checkLayout,exerciseRedesign} from './cases/check-redesign.ts';
import measurements from './cases/ux-metrics.json' with {type:'json'};

process.chdir(import.meta.dirname);
const catalogOnly=process.argv.includes('--catalog-only');
const recordColors=process.argv.includes('--record-colors');
const selected=process.argv.slice(2).filter(arg=>arg!=='--catalog-only'&&arg!=='--record-colors');
const colors:Record<string,PaletteUsage>={};
const scopedRecording=recordColors&&selected.length>0;
if(recordColors)assert(catalogOnly,'색상 실측은 --catalog-only --record-colors로 실행하세요.');
if(catalogOnly&&!selected.length)selected.push(...Object.values(siteNames));
assert(selected.length,'검증할 서비스 이름을 지정하세요. 예: bun run check:cases your-mind');
const origin='https://gyol.test';
const browser=await chromium.launch();
const context=await browser.newContext({locale:'ko-KR',viewport:{width:1440,height:1000}});
const errors:string[]=[];
context.on('page',tab=>tab.on('pageerror',error=>errors.push(`${tab.url()}: ${error.message}`)));
// Serve the same HTML and bundles without depending on D1, R2 or the source site.
await context.route('**/*',async route=>{
  const url=new URL(route.request().url());
  const path=url.pathname;
  if(url.origin!==origin&&url.origin!=='http://gyol.test'){
    if(route.request().resourceType()==='image')errors.push(`백업되지 않은 외부 이미지: ${url.hostname}`);
    return route.abort();
  }
  const screen=cases.find(item=>path===`/preview/${item.id}`);
  if(screen)return route.fulfill({contentType:'text/html',body:preview(screen,url.searchParams.get('model'))});
  const service=services.find(item=>path===`/components/${item.slug}`);
  if(service)return route.fulfill({contentType:'text/html',body:render(url,[],service)});
  if(mediaPath.test(path)||/^\/(?:[\w.-]+\.(css|js|ico|svg|png)|fonts\/[\w-]+\.(?:woff2|ttf))$/.test(path))return route.fulfill({path:`public${path}`});
  return route.abort();
});
// Hidden slides and CSS masks may never become <img> elements during a normal visit.
async function checkStoredImages(tab:Page,site:string){
  const dir=`cases/${site}`;
  const images=new Set<string>();
  function collect(value:unknown){
    if(typeof value==='string'&&value.startsWith('data:image/'))images.add(value);
    else if(value&&typeof value==='object')for(const child of Object.values(value))collect(child);
  }
  for(const file of readdirSync(dir))if(file.endsWith('-data.json'))collect(JSON.parse(readFileSync(`${dir}/${file}`,'utf8')));
  const files=[...images];
  for(let i=0;i<files.length;i+=16){
    await tab.evaluate(async({site,i,batch})=>{
      await Promise.all(batch.map(async(src,index)=>{
        const image=new Image();image.src=src;
        try{await image.decode()}catch{throw Error(`${site}: 저장한 이미지 ${i+index+1}번을 읽을 수 없습니다.`)}
      }));
    },{site,i,batch:files.slice(i,i+16)});
  }
}
async function ready(tab:Page){
  await readyForCapture(tab);
  assert.deepEqual(errors,[]);
  const layout=await tab.evaluate(()=>{
    const {margin,padding}=getComputedStyle(document.body);
    return {margin,padding,overflow:document.body.scrollWidth>innerWidth};
  });
  assert.deepEqual(layout,{margin:'0px',padding:'0px',overflow:false},`외부 여백 또는 가로 넘침: ${tab.url()}`);
}
// A correctly sized icon slot may still be empty (missing CSS borders or a
// white-on-white image). Sample the interior only; the button outline is not ink.
async function checkButtonInk(tab:Page,help:string){
  const inventory=tab.locator('gyol-button-gallery .bg-inventory');
  const icons=await inventory.evaluate(root=>{
    const box=root.getBoundingClientRect();
    return [...root.querySelectorAll('.bg-sample[data-icon-only]')].map(button=>{
      const rect=button.firstElementChild!.getBoundingClientRect();
      return {name:button.ariaLabel,x:Math.round(rect.x-box.x),y:Math.round(rect.y-box.y),
        width:Math.floor(rect.width),height:Math.floor(rect.height)};
    });
  });
  if(!icons.length)return;
  const png=await inventory.screenshot({animations:'disabled'});
  const blank=await tab.evaluate(async({src,icons})=>{
    const img=new Image();img.src=src;await img.decode();
    const canvas=document.createElement('canvas');
    canvas.width=img.width;canvas.height=img.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
    ctx.drawImage(img,0,0);
    return icons.filter(({x,y,width,height})=>{
      const pixels=ctx.getImageData(x,y,width,height).data;
      for(let i=4;i<pixels.length;i+=4){
        if(Math.abs(pixels[i]-pixels[0])>20||Math.abs(pixels[i+1]-pixels[1])>20||Math.abs(pixels[i+2]-pixels[2])>20)return false;
      }
      return true;
    }).map(icon=>icon.name);
  },{src:'data:image/png;base64,'+png.toString('base64'),icons});
  assert.deepEqual(blank,[],`${help}: 아이콘이 보이지 않는 버튼 ${blank.join(', ')}`);
}
// A landmark or current-page underline is not a menu. Exercise only local
// controls; focus links but never follow a product destination.
async function checkNavigation(tab:Page,help:string){
  const menu=tab.locator('#navigation .spec-view');
  const included=await menu.count()>0;
  const note=tab.locator('[data-navigation]');
  assert.equal(await note.getAttribute('data-navigation'),included?'included':'excluded',`${help}: 내비게이션 판정`);
  assert.equal(await note.locator('a[href="#navigation"]').count(),Number(included));
  const search=tab.locator('#find-spec');
  await search.fill('네비게이션');
  assert(await note.isVisible()&&!await tab.locator('#no-spec').isVisible(),`${help}: 메뉴 근거 검색`);
  const group=note.locator('..');
  const hits=await group.locator(':scope > .spec-grid > .spec:visible').count();
  const total=group.locator(':scope > h2 > small');
  assert.equal(await total.isVisible(),hits>0,`${help}: 근거만 남은 분류에 개수 표시`);
  if(hits)assert.equal(await total.innerText(),String(hits));
  await search.fill('');
  if(!included)return;
  await tab.mouse.move(0,0);
  const links=()=>menu.locator('a[href]:visible').evaluateAll(els=>els.map(a=>a.getAttribute('href')).join('\\n'));
  for(const width of [390,1440]){
    if(tab.viewportSize()?.width!==width)await tab.setViewportSize({width,height:900});
    await menu.scrollIntoViewIfNeeded();
    const initial=await links();
    const triggers=menu.locator('button:visible,summary:visible');
    if(await triggers.count()){
      await triggers.first().press('Enter');
      const changed=await links()!==initial;
      await tab.keyboard.press('Escape');
      if(changed)return;
    }
    const anchors=menu.locator('a[href]:visible');
    for(let i=0,n=await anchors.count();i<n;i++){
      await anchors.nth(i).focus();
      if(await links()===initial)await tab.keyboard.press('ArrowDown');
      if(await links()!==initial){await tab.keyboard.press('Escape');return}
    }
  }
  assert.fail(`${help}: 하위 목적지를 여닫지 않는 링크 모음을 내비게이션으로 분류했습니다.`);
}
async function checkBoundaries(tab:Page,service:typeof services[number],model:Model){
  const help=`${service.slug}/${model}`;
  const expected=service.screens.flatMap(({id:screen})=>roleReasonsFor(screen,model).map(([role])=>`${screen}/${role}`));
  const shown=await tab.locator('.spec .role-reason:visible').evaluateAll(rows=>rows.map(row=>{
    const spec=row.closest('.spec')!,screen=row.getAttribute('data-source');
    const source=spec.querySelector(`.spec-sources a[href*="case=${screen}&"]`);
    return `${source?screen:'출처 누락'}/${spec.id}`;
  }));
  assert.deepEqual(shown.sort(),expected.sort(),`${help}: 분류 근거와 표본의 출처 불일치`);
  for(const role of ['avatar','card','cardCheckbox','cardRadio','statusBanner','regionMap','inPageNavigation','sizeComparison']){
    if(await tab.locator(`#${role}`).count())assert(await tab.locator(`#${role} .role-reason`).first().isVisible(),`${help}/${role}: 분류 근거 누락`);
  }
  const notices=tab.locator('#statusBanner .spec-view [role=note]');
  for(const notice of await notices.all()){
    const action=notice.locator('a[href],button');
    assert.equal(await action.count(),1,`${help}: 상태 배너에는 다음 행동 한 개만 표시합니다.`);
    await action.focus();
    assert(await action.evaluate(el=>el.matches(':focus-visible,:focus')),`${help}: 키보드로 접근할 수 없는 후속 행동`);
    assert(!await action.evaluate(el=>el.contains(el.closest('[role=note]')!.querySelector('strong'))),
      `${help}: 상태 문구까지 링크로 묶었습니다.`);
  }
  const map=tab.locator('#regionMap .spec-view');
  if(await map.count()){
    const selected=map.getByRole('radio',{checked:true});
    const current=await selected.getAttribute('aria-label');
    await selected.press('ArrowRight');
    assert.notEqual(await selected.getAttribute('aria-label'),current,`${help}: 지도 선택 고정`);
    await selected.press('ArrowLeft');
    assert.equal(await selected.getAttribute('aria-label'),current);
  }
  const card=tab.locator('#cardCheckbox .spec-view');
  if(await card.count()){
    const check=card.getByRole('checkbox').first();
    const initial=await check.isChecked();
    const article=card.locator('article').first();
    const body=await article.count()?article:card.locator('label:has(input[type=checkbox])').first();
    await body.click({position:{x:8,y:8}});
    assert.notEqual(await check.isChecked(),initial,`${help}: 카드 본문 선택 실패`);
    await check.press('Space');
    assert.equal(await check.isChecked(),initial,`${help}: 체크 상태 복구 실패`);
  }
  const radios=tab.locator('#cardRadio .spec-view');
  if(await radios.count()){
    const options=radios.getByRole('radio');
    await options.first().check();
    await radios.locator('label:has(input[type=radio])').nth(1).click({position:{x:6,y:6}});
    assert(!await options.first().isChecked() && await options.nth(1).isChecked(),`${help}: 카드형 라디오 선택 전환 실패`);
  }
  await checkNavigation(tab,help);
}
async function checkCatalog(tab:Page,service:typeof services[number],model:Model){
  const slug=service.slug;
  const help=`${slug}/${model}`;
  service={slug,screens:service.screens.filter(item=>screenModels(item.id).includes(model))};
  const revision=revisionFor(service.screens[0].id,model);
  const gallery=tab.locator('gyol-button-gallery[data-ready]');
  await gallery.waitFor({timeout:6000});
  await ready(tab);
  const missing=await tab.locator('.spec-view > *, .sample-slot [sample], gyol-button-gallery > :not([slot])').evaluateAll(nodes=>nodes.filter(el=>{
    if(!el.localName.startsWith('gyol-'))return false;
    const box=el.getBoundingClientRect();
    return !customElements.get(el.localName)||!box.width||!box.height;
  }).map(el=>el.localName));
  assert.deepEqual(missing,[],`${help}: 렌더링되지 않은 요소 ${missing.join(', ')}`);
  const issues=await tab.evaluate(auditCatalog,catalogLabels);
  const redirects=await tab.locator('.spec-view :is(a,button,figcaption)').evaluateAll(previewBacklinks);
  assert.deepEqual(redirects,[],`${help}: 원본 우회 문구 ${redirects.join(', ')}`);
  assert.deepEqual(issues,[],`${help}: ${issues.join('; ')}`);
  assert.equal(await tab.locator('.spec[data-preview]').count(),service.screens.length,`${help}: 미리보기 누락`);
  for(const {id} of service.screens){
    const expected=`/?case=${id}&view=compare${model==='astra'||!hasAlternatives(service.screens[0].id)?'':`&model=${model}`}`;
    assert.equal(await tab.locator(`#screen-${id} .spec-sources a`).first().getAttribute('href'),expected);
  }
  const first=service.screens[0].id;
  const tabs=tab.locator('.catalog-tabs [role=tab]');
  assert.deepEqual(await tabs.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label'))),
    hasAlternatives(first)?screenModels(first).map(key=>screenLabel(first,key)):[]);
  assert.equal(await tab.locator('gyol-catalog').getAttribute('data-model-version'),screenVersion(first,model));
  if(!hasAlternatives(first)){
    assert.equal(await tab.locator('.model-credit strong').innerText(),screenLabel(first,model));
    const registered=await tab.evaluate(ids=>ids.filter(id=>customElements.get(`gyol-${id}`)),service.screens.map(item=>item.id));
    assert.deepEqual(registered,[],`${help}: 카탈로그가 전체 화면까지 등록했습니다.`);
  }
  assert.equal(await tab.locator('gyol-token-panel').count(),1);
  assert.equal(await tab.locator('.spec gyol-token-panel').count(),0);
  // Product disclosure examples live in their own shadow tree, not in the catalog chrome.
  assert.equal(await tab.evaluate(()=>document.querySelectorAll('gyol-catalog details').length),0);
  assert(await tab.locator('.catalog-purpose').getByText(revision?.system.purpose??purposes[slug].goal,{exact:true}).isVisible());
  if(revision){
    assert.equal(await tab.locator('.catalog-heading time').getAttribute('datetime'),analysisDay(slug,revision.run.analyzedAt));
    for(const {id,tag,sources}of revision.parts){
      assert.equal(await tab.locator(`#${id} .spec-view > ${tag}`).count(),1,`${help}: ${tag} 표본 누락`);
      for(const source of sources)assert.equal(await tab.locator(`#${id} .spec-sources a[href*="case=${source}&"]`).count(),1,`${tag}: ${source} 출처 누락`);
    }
  }
  for(const screen of service.screens){
    for(const [id,story] of Object.entries(decisionsFor(screen.id,model)??{})){
      const demo=tab.locator(`.spec#${id}`);
      assert.equal(await demo.locator(`.decision-rule[data-source=${screen.id}]`).innerText(),story.rule,`${screen.id}/${id}: 설계 기준 누락`);
      assert.equal(await demo.locator(`.decision-reason[data-source=${screen.id}]`).innerText(),story.reason,`${screen.id}/${id}: 이유 누락`);
      if(story.record)assert.equal(await demo.locator('.decision-context a').getAttribute('href'),`/?case=${screen.id}&view=proof${model==='astra'||!hasAlternatives(screen.id)?'':`&model=${model}`}`);
    }
  }
  const buttons=gallery.locator('.bg-sample:visible');
  const count=await buttons.count();
  assert(count>0,`${help}: 버튼 용례 없음`);
  if(hasRedesign(first)){
    const samples=await buttons.evaluateAll(els=>els.map(el=>[el.textContent?.trim(),el.getAttribute('data-variant')]));
    if(slug==='lifecalc'){
      assert.equal(samples.length,service.screens.length,`${help}: 각 계산 명령은 한 번만 노출합니다.`);
      assert.equal(new Set(samples.map(([label])=>label)).size,samples.length);
    }else{
      assert(samples.some(([label,tone])=>label==='포맷 (2space)'&&tone==='primary'));
      assert(samples.some(([label,tone])=>label==='포맷 (4space)'&&tone==='outline'));
      assert(samples.some(([label,tone])=>label==='검증'&&tone==='outline'));
    }
  }
  for(const [size,height] of Object.entries({xs:24,sm:32,md:40,lg:48,xl:56})){
    await gallery.locator(`.bg-picker button[data-size=${size}]`).click();
    const failures=await buttons.evaluateAll((nodes,h)=>{
      const first=getComputedStyle(nodes[0]);
      return nodes.flatMap(el=>{
        const box=el.getBoundingClientRect(),s=getComputedStyle(el);
        const problem=(reason:string)=>[`${el.ariaLabel}: ${reason}`];
        if(Math.abs(box.height-h)>1)return problem('높이');
        if(s.borderRadius!==first.borderRadius||s.borderRadius.includes(' '))return problem('모서리');
        if(s.fontFamily!==first.fontFamily||s.fontSize!==first.fontSize||s.fontWeight!==first.fontWeight)return problem('서체');
        if(el.hasAttribute('data-icon-only')){
          const icon=el.firstElementChild!.getBoundingClientRect();
          if(Math.abs(box.width-h)>1||!icon.width||!icon.height||
              Math.abs(icon.left+icon.right-box.left-box.right)>1||Math.abs(icon.top+icon.bottom-box.top-box.bottom)>1)
            return problem('아이콘 크기·중심');
        }
        return [];
      });
    },height);
    assert.deepEqual(failures,[],`${help}: ${size} 버튼 규격 오류`);
    if(size==='md')await checkButtonInk(tab,help);
  }
  const tokens=tab.locator('gyol-token-panel');
  await tokens.locator('[data-family=brand] [data-step="12"]').waitFor({timeout:5000});
  await tab.locator('.doc-controls a[href="#tokens"]').click();
  assert.equal(new URL(tab.url()).hash,'#tokens');
  assert(await tokens.evaluate(el=>el.getBoundingClientRect().top>=0&&el.getBoundingClientRect().top<innerHeight));
  const scales=await tokens.locator('.token-scale').evaluateAll(rows=>rows.map(row=>row.querySelectorAll('[data-step]').length));
  assert(scales.length>1&&scales.every(count=>count===12),`${help}: 공통 토큰 누락 ${scales}`);
  const palettes=await tokens.locator('.token-scale:has(.token-color)').evaluateAll(rows=>rows.map(row=>({
    name:row.getAttribute('data-family'),values:[...row.querySelectorAll('.token-color')].map(n=>getComputedStyle(n).backgroundColor),
  })));
  for(const {name,values} of palettes){
    const colors=values.map(v=>v.match(/\d+/g)!.slice(0,3).map(Number) as RGB);
    for(let i=1;i<colors.length;i++){
      assert(luminance(colors[i])<luminance(colors[i-1]),`${help}: ${name} ${i}→${i+1} 명도 역전`);
    }
  }
  const brand=tokens.locator('[data-family=brand]');
  assert.equal(await brand.locator('[data-base]').count(),1,`${help}: 기준 색상 누락`);
  const usage=await tokens.locator('.token-scale:has([data-uses])').evaluateAll(rows=>{
    const uses:Record<string,number>={};
    const actions:string[]=[];
    for(const row of rows){
      const labels=[...row.querySelectorAll<HTMLElement>('label[data-uses]')];
      const max=Math.max(...labels.map(label=>Number(label.dataset.uses)));
      if(Number(row.querySelector<HTMLElement>('label:has(input:checked)')?.dataset.uses)!==max)
        throw Error(`${row.getAttribute('data-family')}: 가장 자주 쓰인 색이 선택되지 않았습니다.`);
      for(const label of labels){
        const value=getComputedStyle(label.querySelector('i')!).backgroundColor;
        if(!value.startsWith('rgb('))continue;
        const hex='#'+value.match(/\d+/g)!.map(n=>Number(n).toString(16).padStart(2,'0')).join('');
        uses[hex]=Number(label.dataset.uses);
        if(label.hasAttribute('data-action-color'))actions.push(hex);
      }
    }
    return {counts:uses,actions:actions.sort()};
  });
  if(recordColors)colors[help]={counts:Object.fromEntries(rankColors(usage.counts)),actions:usage.actions};
  else{
    assert.deepEqual(colorsFor(slug,model),usage,`${help}: 실측 색상이 바뀌었습니다. --catalog-only --record-colors로 갱신하세요.`);
    const accent=await brand.locator('[data-base] .token-color').evaluate(n=>getComputedStyle(n).backgroundColor);
    const hex='#'+accent.match(/\d+/g)!.map(n=>Number(n).toString(16).padStart(2,'0')).join('');
    const configured=revision?.color??variantFor(slug)?.modelColors[model]??profiles[slug].color;
    assert.equal(hex,frequentAccent(usage,configured),`${help}: 자주 쓰인 강조색이 아닙니다.`);
  }
  await brand.locator('[data-step=\"12\"]').click();
  assert.match(await brand.locator('.token-readout:visible').innerText(),/--scale-brand-12/);
  for(const width of slug==='aladin'?[1440,1100,768,390,320]:[1440,390]){
    if(width!==1440)await tab.setViewportSize({width,height:900});
    const {overflow,labels,broken,samples}=await tab.evaluate(()=>{
      const view=document.querySelector<HTMLElement>('#badge .spec-view');
      const labels:string[]=[],broken:string[]=[];
      if(view){
        const bounds=view.getBoundingClientRect();
        const available=view.clientWidth-2*parseFloat(getComputedStyle(view).paddingLeft);
        const range=document.createRange();
        function inspect(root:Element|ShadowRoot){
          for(const node of root.childNodes){
            if(node instanceof Element){
              if(!node.matches('style,script,[hidden]'))inspect(node.shadowRoot??node);
              continue;
            }
            if(!(node instanceof Text)||!node.data.trim())continue;
            range.selectNodeContents(node);
            const lines=[...range.getClientRects()].filter(rect=>rect.width>0);
            if(!lines.length)continue;
            const label=node.data.trim();
            labels.push(label);
            const host=root instanceof ShadowRoot?root.host:root;
            const box=host.getBoundingClientRect();
            const stretched=box.width>=available-1&&range.getBoundingClientRect().width<available/2&&getComputedStyle(host).backgroundColor!=='rgba(0, 0, 0, 0)';
            if(stretched||new Set(lines.map(rect=>Math.round(rect.top))).size>1||
                lines.some(rect=>rect.left<bounds.left-1||rect.right>bounds.right+1))broken.push(label);
          }
        }
        inspect(view);
      }
      const samples=[...document.querySelectorAll('.sample-slot [sample]')].filter(el=>{
        const rect=el.getBoundingClientRect(),slot=el.parentElement!.getBoundingClientRect();
        return !rect.width||!rect.height||rect.left<slot.left-1||rect.right>slot.right+1;
      }).map(el=>el.getAttribute('sample'));
      return {overflow:document.documentElement.scrollWidth>innerWidth,labels,broken,samples};
    });
    assert(!overflow,`${help}: ${width}px 가로 넘침`);
    assert.deepEqual(samples,[],`${help}: ${width}px 공통 표본이 사라지거나 다른 칸으로 넘어갔습니다. ${samples.join(', ')}`);
    assert.deepEqual(broken,[],`${help}: ${width}px 배지 줄바꿈 또는 늘어짐: ${broken.join(', ')}`);
    if(slug==='aladin'){
      const required=model==='neon'?['편집자의 선택','90일 대여','ePub']:model==='helium'?['추천','90일 대여','ePub']:
        ['Choice','대여','ePub',...(model==='astra'?['국내도서','예약','구매 시 소득공제']:[])];
      for(const label of required)
        assert(labels.includes(label),`${help}: ${width}px ${label} 배지 누락`);
    }
  }
  await checkBoundaries(tab,service,model);
  await tab.setViewportSize({width:1440,height:1000});
  console.log(`${help}: ${await tab.locator('.spec:not([data-preview])').count()}개 역할 · ${await gallery.locator('.bg-sample').count()}개 버튼 × 5 · ${scales.length}개 계열 × 12`);
}
async function checkServiceSearch(tab:Page){
  const query=tab.getByRole('searchbox',{name:'서비스 검색'});
  const options=tab.locator('#service-picker nav a:visible');
  const compared=services.filter(s=>hasAlternatives(s.screens[0].id)).map(s=>`/components/${s.slug}`);
  await tab.click('#choose-service');
  await query.fill('모델 비교');
  assert.deepEqual(await options.evaluateAll(links=>links.map(a=>(a as HTMLAnchorElement).pathname)),compared);
  const credits=new Set(cases.flatMap(({id})=>screenModels(id).map(key=>screenLabel(id,key))));
  for(const credit of credits){
    await query.fill(credit);
    const matching=services.filter(s=>s.screens.some(({id})=>screenModels(id).some(key=>screenLabel(id,key)===credit)));
    assert.deepEqual(await options.evaluateAll(links=>links.map(a=>(a as HTMLAnchorElement).pathname)),matching.map(s=>`/components/${s.slug}`));
  }
  await query.fill('missing.invalid');
  assert(await tab.locator('#no-service').isVisible());
  await query.fill('danawa.com');
  assert.equal(await options.count(),1);
  const addition=revisionFor('danawa');
  assert.equal(await options.locator('time').getAttribute('datetime'),analysisDay('danawa',addition?.run.analyzedAt));
  if(addition)assert.equal(await options.locator('.model-count').innerText(),'2개 모델 비교');
  else assert.equal(await options.locator('.model-count').count(),0);
  await query.fill('LLM 커뮤니티');
  assert.equal(await options.locator('time').getAttribute('datetime'),'2026-12-16');
  assert.equal(await options.locator('.model-count').innerText(),`${modelKeys.length}개 모델 비교`);
  await query.press('ArrowDown');
  assert(await options.evaluate(a=>a===document.activeElement));
  await tab.keyboard.press('Escape');
}
async function checkPriceSwitches(tab:Page){
  const gallery=tab.locator('#button .bg-sample');
  const switches=tab.locator('#toggleSwitch');
  const shipping=switches.getByRole('switch',{name:'배송비 포함'});
  const card=switches.getByRole('switch',{name:'카드할인'});
  assert.equal(await gallery.filter({hasText:/배송비\s*포함|카드할인/}).count(),0);
  await shipping.press('Space');
  assert.equal(await shipping.getAttribute('aria-checked'),'true');
  assert.equal(await card.getAttribute('aria-checked'),'false');
  await card.press('Enter');
  assert.equal(await card.getAttribute('aria-checked'),'true');
  const prices=tab.frameLocator('#screen-danawa iframe').locator('gyol-danawa-prices');
  const total=prices.locator('output strong');
  assert.equal(await total.innerText(),'53,570원');
  for(const [label,expected] of [['배송비 포함','53,580원'],['카드할인','52,140원'],['배송비 포함','52,140원'],['카드할인','53,570원']]){
    await prices.getByRole('switch',{name:label}).click();
    assert.equal(await total.innerText(),expected);
  }
  assert.equal(await gallery.filter({hasText:/배송비\s*포함|카드할인/}).count(),0);
}
async function checkCopy(tab:Page){
  await context.grantPermissions(['clipboard-write'],{origin});
  const direct=tab.locator('#button gyol-seoulyeyak-copy');
  const copy=direct.locator('button');
  assert.equal(await copy.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(0, 102, 175)');
  await copy.click();
  await direct.getByText('Link copied',{exact:true}).waitFor({timeout:3000});
  const source=tab.frameLocator('#screen-seoulyeyakdetail iframe');
  const share=source.locator('gyol-seoulyeyak-share');
  await share.getByRole('button',{name:'Share',exact:true}).click();
  await share.locator('gyol-seoulyeyak-copy button').click();
  await share.getByText('Link copied',{exact:true}).waitFor({timeout:3000});
  await context.clearPermissions();
  const session=await context.newCDPSession(tab);
  const {targetInfo:{browserContextId}}=await session.send('Target.getTargetInfo');
  await session.send('Browser.setPermission',{browserContextId,origin,
    permission:{name:'clipboard-write',allowWithoutSanitization:false},setting:'denied'});
  await session.detach();
  for(const scheme of ['https','http']){
    await tab.goto(`${scheme}://gyol.test/components/seoulyeyak`);
    await copy.click();
    const manual=direct.locator('input');
    await manual.waitFor({timeout:3000});
    assert(await manual.evaluate((node:HTMLInputElement)=>node.value.startsWith('https://yeyak.seoul.go.kr/')&&node.selectionStart===0&&node.selectionEnd===node.value.length));
    assert.equal(await direct.getByText('Link copied').count(),0);
  }
  await context.clearPermissions();
}
async function checkPair(tab:Page,item:typeof cases[number],model:Model){
  const {id,url}=item;
  const region=item.comparisonScope?.selector;
  const image=(name:string)=>'data:image/webp;base64,'+readFileSync(`dist/${id}/${name}`,'base64');
  const before=image('before.webp'),after=image(screenFile(id,model));
  const [size,original]=await tab.evaluate(async sources=>Promise.all(sources.map(async src=>{
    const img=new Image();img.src=src;await img.decode();return {width:img.width,height:img.height};
  })),[after,before]);
  assert.deepEqual(size,original,`${id}: 전후 비교 크기 불일치`);
  assert(before!==after,`${id}: 동일한 전후 파일`);
  const focus=item.comparisonFocus;
  if(focus){
    assert.equal(size.width,focus.pageWidth);
    assert(focus.x>=0&&focus.x+focus.width<=size.width&&[focus.before,focus.after].every(y=>y>=0&&y+focus.height<=size.height),
      `${id}: 전후 비교 영역이 잘렸습니다.`);
  }
  const proof=proofFor(item,model);
  assert(proof.includes('<h2>'),`${id}/${model}: 변경 근거 없음`);
  await tab.setViewportSize(region?{width:1440,height:1000}:size);
  await ready(tab);
  const redirects=await tab.locator('a,button,figcaption').evaluateAll(previewBacklinks);
  assert.deepEqual(redirects,[],`${id}/${model}: 원본 우회 문구 ${redirects.join(', ')}`);
  const box=region?await tab.locator(region).boundingBox():null;
  if(region)assert(box,`${id}: 비교 대상이 보이지 않습니다.`);
  const clip=box?{...size,x:Math.round(box.x+(box.width-size.width)/2),y:Math.round(box.y+(box.height-size.height)/2)}:undefined;
  const live=await tab.screenshot({animations:'disabled',clip});
  // Downsample to suppress WebP noise; compare the entire frame, not just dimensions.
  const difference=await tab.evaluate(async sources=>{
    const canvas=document.createElement('canvas');canvas.width=360;canvas.height=270;
    const ctx=canvas.getContext('2d')!;
    const pixels=[];
    for(const src of sources){
      const img=new Image();img.src=src;await img.decode();
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      pixels.push(ctx.getImageData(0,0,canvas.width,canvas.height).data);
    }
    let delta=0;
    for(let i=0;i<pixels[0].length;i++)delta+=Math.abs(pixels[0][i]-pixels[1][i]);
    return delta/(canvas.width*canvas.height*3);
  },[after,'data:image/png;base64,'+live.toString('base64')]);
  assert(difference<3,`${id}: 실제 화면과 수정 제안이 다릅니다 (평균 색상 차이 ${difference.toFixed(2)})`);
  console.log(`${id}/${model}: ${size.width}×${size.height}, 평균 색상 차이 ${difference.toFixed(2)}`);
}
try{
  for(const slug of selected){
    const service=services.find(item=>siteNames[item.slug]===slug||item.screens.some(screen=>screen.id===slug));
    assert(service,`등록되지 않은 서비스 또는 화면: ${slug}`);
    const purpose=purposes[service.slug];
    assert.deepEqual(Object.keys(purpose.checks).sort(),service.screens.map(item=>item.id).sort(),`${slug}: 과업별 확인 기준 누락`);
    const tab=await context.newPage();
    await checkStoredImages(tab,siteNames[service.slug]);
    const available=screenModels(service.screens[0].id);
    const study=studies[service.slug as keyof typeof studies];
    const taskCheck=!catalogOnly&&study&&'comparisons' in study
      ? (await import(`./cases/${siteNames[service.slug]}/capture-checks.ts`)).check as (page:Page,id:string,model:Model)=>Promise<void>
      : undefined;
    for(const model of catalogOnly?available:[available[0]]){
      await tab.goto(`${origin}/components/${service.slug}?model=${model}`);
      await checkCatalog(tab,service,model);
      if(service.slug==='danawa'&&model==='astra')await checkPriceSwitches(tab);
      if(service.slug==='seoulyeyak'&&model==='astra')await checkCopy(tab);
    }
    if(service.slug==='aladin')await checkServiceSearch(tab);
    if(catalogOnly){await tab.close();continue}
    for(const item of service.screens){
      if(siteNames[service.slug]!==slug&&item.id!==slug)continue;
      const native=study&&'comparisons' in study?study.comparisons.find(s=>s.id===item.id):undefined;
      for(const model of screenModels(item.id)){
        if(native)await tab.setViewportSize({width:native.width,height:native.height});
        await tab.goto(`${origin}/preview/${item.id}?model=${model}`);
        await tab.locator(`gyol-${item.id}`).waitFor({timeout:5000});
        await checkPair(tab,item,model);
        const revision=revisionFor(item.id,model);
        if(revision){
          const {check}=await import(`./cases/${siteNames[service.slug]}/capture-${model}-checks.ts`);
          for(const width of [item.comparisonScope?1440:revision.run.source[item.id].width,390]){
            await tab.setViewportSize({width,height:900});
            await tab.reload();
            await ready(tab);
            await check(tab,item.id);
            await ready(tab);
          }
          await tab.reload();
          console.log(`${item.id}/${model}: 실제 배포 번들의 데스크톱·모바일 과업 확인`);
        }
        if(model==='astra'&&hasRedesign(item.id)){
          const id=item.id;
          const {sourceTop,solTop,astraTop}=measurements[id];
          const limit=Math.min(sourceTop,solTop);
          const layout=await checkLayout(tab,id,limit);
          assert(Math.abs(layout.result.y-astraTop)<=2,`${id}: 변경 근거의 결과 위치와 렌더링 불일치`);
          await exerciseRedesign(tab,id);
          await tab.reload();
          for(const width of [320,390]){
            await tab.setViewportSize({width,height:844});
            await ready(tab);
            await checkLayout(tab,id,limit);
          }
          await exerciseRedesign(tab,id);
          console.log(`${id}: 과업별 읽기 순서, 값 변경과 복구, 모바일 재실행 확인`);
        }
        if(taskCheck&&study&&'sample' in study){
          const sample=tab.locator(`gyol-${item.id} gyol-${service.slug}-${model}-${study.sample.component}`);
          const excess=await tab.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
          assert(excess<=1,`${item.id}/${model}: 전후 비교 하단 ${excess}px 잘림`);
          for(const width of [1440,390]){
            if(width===390){
              await tab.setViewportSize({width,height:844});
              await tab.reload();
              await ready(tab);
            }
            await taskCheck(tab,item.id,model);
            assert(await sample.count(),`${item.id}/${model}: 카탈로그와 같은 ${study.sample.role} 구현을 쓰지 않습니다.`);
            await ready(tab);
          }
          console.log(`${item.id}/${model}: 두 너비에서 실제 과업과 공통 표본 확인`);
        }
        if(service.slug==='elice'&&isModelStudy(item.id)){
          const {checkElice}=await import('./cases/check-elice.ts');
          await checkElice(tab,item.id,model);
        }
        for(const width of [390,815,1080]){
          await tab.setViewportSize({width,height:900});
          // A media query can replace the current image. Wait for the resize
          // and ensuing Lit render before decoding the newly displayed source.
          await tab.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
          await ready(tab);
        }
      }
    }
    await tab.close();
  }
  if(recordColors){
    const path='cases/color-usage.json';
    if(scopedRecording){
      const previous:Record<string,PaletteUsage>=JSON.parse(readFileSync(path,'utf8'));
      const measured=new Set(Object.keys(colors).map(key=>key.split('/')[0]));
      for(const [key,usage] of Object.entries(previous))if(!measured.has(key.split('/')[0]))colors[key]=usage;
    }
    writeFileSync(path,JSON.stringify(colors,null,2)+'\n');
  }
}finally{await browser.close()}
