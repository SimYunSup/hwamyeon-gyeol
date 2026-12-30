import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium,type Browser,type Page} from 'playwright';
import {capturePage, captureSliderFlow, observePage} from '../src/screen/capture-screen.ts';
import {compileScreen,renderBoard} from '../src/screen/screen-system.ts';
import {componentInventory} from '../src/screen/screen-inventory.ts';
import {discoveryRegions} from '../src/screen/domain-discovery.ts';

let browser:Browser;
before(async()=>{browser=await chromium.launch()});
after(async()=>{await browser.close()});
const open=async(width=1024)=>browser.newPage({viewport:{width,height:800},offline:true});
const base=`<!doctype html><style>body{margin:0}.panel{padding:14px;background:#e4f4ff;display:flex;align-items:center;gap:12px;flex-wrap:wrap}.inner{display:flex;gap:14px;flex-wrap:wrap;align-items:center}</style>`;

test('별도 링크 한 개가 있는 상태 띠는 텍스트와 메뉴로 쪼개지 않고 제목과 다음 경로를 함께 캡처한다',async t=>{
  const p=await open(375);t.after(()=>p.close());
  await p.setContent(`${base}<div class="panel"><div class="inner"><span><strong>이전 버전 종료</strong> · 기존 문서는 읽기만 가능합니다.</span><a href="#next">현재 버전 보기</a></div></div><p id="next">문서</p>`);
  const data=await capturePage(p);
  const item=componentInventory(data).find(f=>f.kind==='statusBanner')!;
  assert.equal(item.examples[0].variant,'link');
  const region=discoveryRegions(data).find(r=>r.signals.includes('statusBanner'))!;
  assert.deepEqual(region.box,item.examples[0].box);
  assert.equal(region.targets!.length,2);
  const action=await p.getByRole('link').boundingBox();
  assert.equal(region.targets![1][1],Math.floor(action!.y));
  assert.equal(data.groups.filter(g=>g.kind==='menu').length,0);
  assert.equal(data.variants.filter(v=>v.role==='link'&&!v.contextOnly).length,1);
  assert.doesNotMatch(JSON.stringify(region),/문서|버전|#next/);
  const input=compileScreen(data);
  await p.setContent(renderBoard(data,input).html);
  assert.equal(await p.locator('#componentTitle').innerText(),'StatusBanner');
  const demo=p.locator('#componentSheet');
  assert.deepEqual(await demo.locator('tbody th').allTextContents(),['title','description','action']);
  await demo.locator('[role=note] strong').click();assert.equal(new URL(p.url()).hash,'');
  await demo.getByRole('link').press('Enter');assert.equal(new URL(p.url()).hash,'#componentEvidence');
  await p.locator('#componentSamples').click();
  assert.equal(await p.locator('#inventoryFull img').getAttribute('src'),data.pieces![item.examples[0].id].image);
  assert.equal(await p.locator('#export').isDisabled(),true);
});

test('다른 서비스의 버튼형 장애 안내는 찾되 프로모션, 닫기, 다중 탐색, 숨은 설명과 일반 제목은 제외한다',async t=>{
  const p=await open();t.after(()=>p.close());
  const band=(html:string)=>`<section class="panel">${html}</section>`;
  await p.setContent(base+band('<b>Data unavailable</b><p>A connection is required.</p><button>Retry</button>')+
    band('<strong>팀 소개</strong>서비스 팀 이야기입니다.<a href="#more">더 보기</a>')+
    band('<strong>특가 종료</strong>지금만 받을 수 있습니다.<a href="#coupon">쿠폰</a>')+
    band('<strong>서비스 점검</strong><span hidden>지금 작업을 저장해 주세요.</span><button>다시 시도</button>')+
    band('<strong>Service offline</strong>작업을 임시 저장합니다.<button aria-label="Dismiss">×</button>')+
    band('<strong>접수 마감</strong>다른 업무를 선택하세요.<a href="#b">목록</a><button>신청</button>')+
    '<nav class="panel"><strong>종료</strong>다른 메뉴입니다.<a href="#a">Home</a></nav>');
  const shot=await observePage(p);
  assert.deepEqual(shot.pieces?.filter(r=>r.kind==='statusBanner').map(r=>[r.variant,r.count]),[['command',1]]);
  assert.equal(shot.domainRegions?.filter(r=>r.signals.includes('statusBanner')).length,1);
});

test('비율을 해제한 크기 입력과 같은 수치를 바꾸는 한 쌍만 연결하고 출력 파일 링크를 구별한다',async t=>{
  const p=await open();t.after(()=>p.close());
  const inputs=(label:string,value:string)=>`<div><input type="range" min="0" max="100" value="37" aria-label="선명도 슬라이더"><input type="number" min="0" max="100" value="${value}" aria-label="${label} 수치"></div>`;
  await p.setContent(`${base}<form><label>너비<input type="number" value="800"></label><label>높이<input type="number" value="600"></label><label><input type="checkbox" checked>비율 고정</label></form>
    <div><input type="number" name="width"><input type="number" name="height"><input type="checkbox" aria-label="미리 보기"></div>
    ${inputs('선명도','37')}${inputs('대비','37')}${inputs('선명도','42')}
    <div class="panel"><output>13.8 KB · 78% 감소</output><a download="hidden.bin" href="#download">저장</a></div>
    <div class="panel"><span>12 kB</span><a download href="#link">아이콘 파일</a></div>`);
  const study=async()=> (await observePage(p)).pieces!.filter(s=>['sliderInput','dimensionInput','exportResult'].includes(s.kind))
    .map(r=>`${r.kind}:${r.variant}×${r.count}`).sort();
  assert.deepEqual(await study(),['dimensionInput:locked×1','exportResult:download×1','sliderInput:paired×1']);
  await p.getByRole('checkbox',{name:'비율 고정'}).press('Space');
  assert.deepEqual(await study(),['dimensionInput:free×1','exportResult:download×1','sliderInput:paired×1']);
  const shot=await observePage(p);
  assert.doesNotMatch(JSON.stringify(shot.domainRegions),/hidden.bin|download|선명도/);
});

test('숫자와 슬라이더의 축·간격이 다르거나 읽기 전용이면 같은 초기값도 묶지 않는다',async t=>{
  const p=await open();t.after(()=>p.close());
  const row=(title:string,extra:string)=>`<div>
    <input type="range" aria-label="X offset" min="-10" max="10" step="0.5" value="0">
    <input type="number" aria-label="${title}" min="-10" max="10" ${extra} value="0"></div>`;
  await p.setContent(base+row('Y offset','step="0.5"')+row('X offset','step="1"')+
    row('X offset','step="0.5" readonly')+row('X offset','step="0.5"'));
  const data=await capturePage(p);
  const pairs=data.domainRegions!.filter(r=>r.signals.includes('sliderInput'));
  assert.equal(pairs.length,1);
  const last=await p.getByRole('slider').last().boundingBox();
  assert.equal(pairs[0].box[1],Math.floor(last!.y));
  await p.setContent(renderBoard(data,compileScreen(data)).html);
  const live=p.locator('#componentSheet');
  await live.getByRole('spinbutton',{name:'가로 위치 수치'}).fill('-23');
  const slider=live.getByRole('slider');
  assert.equal(await slider.inputValue(),'-23');
  await slider.press('ArrowRight');
  assert.equal(await live.getByRole('spinbutton').inputValue(),'-22');
  assert.equal(await p.locator('#export').isDisabled(),true);
});

test('숫자를 흉내 낸 다른 입력과 초기값이 같아도 실제로 서로 바꾼 두 제어만 연결한다',async t=>{
  const p=await open();t.after(()=>p.close());
  await p.setContent(base+`<section>
    <span aria-hidden="true"><input type="range" value="33" tabindex="-1"></span>
    <input role="spinbutton" inputmode="decimal" value="33" aria-label="각도">
    <input role="spinbutton" inputmode="decimal" value="33" aria-label="저장된 값">
    <output>색상 선택</output>
    </section><script>
      const [range,value,copy]=document.querySelectorAll('input');
      range.oninput=()=>{value.value=copy.value=range.value};
      value.oninput=()=>range.value=value.value;
    </script>`);
  const track=p.locator('input[type=range]'),field=p.getByRole('spinbutton',{name:'각도'});
  const links=async (both:boolean)=>captureSliderFlow(p,async step=>{
    await step(()=>track.click({position:{x:both?95:30,y:8}}));
    if(both)await step(()=>field.fill('42'));
  });
  assert(!(await links(false)).pieces?.some(v=>v.kind==='sliderInput'));
  const data=await links(true);
  const regions=data.domainRegions!.filter(r=>r.signals.includes('sliderInput'));
  assert.equal(regions.length,1);
  assert.equal(regions[0].targets![0][0],Math.floor((await field.boundingBox())!.x));
  const pair=data.pieces!.find(v=>v.kind==='sliderInput')!;
  assert.equal(pair.variant,'linked');
  assert.match(pair.image!,/^data:image\/webp/);
  assert.doesNotMatch(JSON.stringify(regions),/저장된 값|각도|색상 조절/);
  assert(!(await observePage(p)).pieces?.some(v=>v.kind==='sliderInput'));
  await p.setContent(renderBoard(data,compileScreen(data)).html);
  assert.equal(await p.locator('#componentTitle').innerText(),'SliderInput');
  await p.locator('#componentSamples').click();
  assert.match(await p.locator('#inventoryMeta').innerText(),/양방향 조작 확인/);
});

test('비율 제어가 따로 있는 두 칸의 배치 표에서 라벨이 아닌 실제 입력까지 포함한다',async t=>{
  const p=await open();t.after(()=>p.close());
  await p.setContent(base+`<form><div><table><tr>
    <td><input id="w" type="number" value="400"></td><td>×</td><td><input type="number" id="h" value="300"></td></tr>
    <tr><td><label for="w">Width</label></td><td></td><td><label for="h">Height</label></td></tr></table></div>
    <input type="checkbox" id="ratio" checked><label for="ratio">Keep aspect ratio</label></form>`);
  const controls=p.locator('input');
  const find=async()=> (await observePage(p)).domainRegions?.find(r=>r.signals.includes('dimensionInput'));
  const group=await find();
  assert.ok(group);
  for(const [i,[x,y,w,h]] of [group.box,...group.targets!].entries()){
    const b=(await controls.nth(i).boundingBox())!;
    assert(x<=b.x&&y<=b.y&&x+w>=b.x+b.width&&y+h>=b.y+b.height);
  }
  await controls.nth(1).evaluate(n=>n.setAttribute('disabled',''));
  assert.equal(await find(),undefined);
});

test('크기 입력의 예시에서 잠금을 풀어도 실제 사용처 기록은 바뀌지 않는다',async t=>{
  const p=await open();t.after(()=>p.close());
  await p.setContent(base+`<div><label>Width <input type="number" value="300"></label>
    <label>Height <input type="number" value="150"></label>
    <label><input type="checkbox" checked>Maintain aspect ratio</label></div>`);
  const shot=await capturePage(p);
  await p.setContent(renderBoard(shot,compileScreen(shot)).html);
  const stage=p.locator('#componentSheet');
  const width=stage.getByRole('spinbutton',{name:/너비/}),height=stage.getByRole('spinbutton',{name:/높이/});
  await width.fill('720');
  assert.equal(await height.inputValue(),'480');
  await stage.getByRole('button',{name:/비율/}).press('Space');
  await width.fill('540');
  assert.equal(await height.inputValue(),'480');
  await p.locator('#componentSamples').click();
  assert.match(await p.locator('#inventoryMeta').innerText(),/비율 잠금/);
  assert.equal(await p.locator('#inventoryFull img').getAttribute('src'),
    shot.pieces!.find(piece=>piece.kind==='dimensionInput')!.image);
});

test('버전 종료 문장과 링크, 파일별 저장 버튼을 찾되 메뉴와 관련 없는 링크까지 포함하지 않는다',async t=>{
  const p=await open();t.after(()=>p.close());
  await p.setContent(base+`<header><div class="panel"><span>This service is no longer maintained. <a href="#next">Current version</a></span></div>
    <nav><a href="#previous">Old</a><a href="/">Home</a></nav></header>
    <div class="panel">Older releases have reached end of life. <a href="/faq">FAQ</a><a href="/plans">Plans</a></div>
    <ul><li class="panel"><span>1.7 MB → 412 kB</span><span>−76%</span><div data-action="download" style="width:36px;height:36px">↓</div></li>
    <li class="panel">1.5 MB · −46% <button disabled>Download</button></li></ul>`);
  const data=await observePage(p);
  const named=data.pieces!.filter(p=>p.kind==='statusBanner'||p.kind==='exportResult');
  assert.deepEqual(named.map(p=>[p.kind,p.count]).sort(),[['exportResult',1],['statusBanner',1]]);
  const action=data.domainRegions!.find(r=>r.signals.includes('exportResult'))!;
  const box=await p.locator('[data-action=download]').boundingBox();
  assert.equal(action.targets![0][0],Math.floor(box!.x));
});

test('캔버스에 실제 슬라이더 위치를 가로지르는 구분선이 있어야 분할 비교로 분류한다',async t=>{
  const p=await open();t.after(()=>p.close());
  const scene=(x:number)=>`<section style="height:180px;width:400px;position:relative">
    <canvas width="400" height="180"></canvas>
    <div style="position:absolute;inset:0"><input type="range" value="25" style="margin:0;position:absolute;top:80px;width:400px">
    <i style="position:absolute;pointer-events:none;left:${x}px;top:0;width:2px;height:180px;background:blue"></i></div></section>`;
  await p.setContent(base+scene(100)+scene(240));
  const shot=await observePage(p);
  const comparisons=shot.domainRegions?.filter(r=>r.signals.includes('imageComparison'));
  assert.deepEqual(comparisons?.map(r=>r.targets),[[[100,0,2,180]]]);
});

async function compare(p:Page,mode:string){
  await p.setContent(`${base}<style>.stage{width:400px;height:240px;position:relative}.stage canvas{position:absolute;inset:0;width:100%;height:100%}.stage div{position:absolute;left:190px;top:0;height:240px;width:20px;cursor:ew-resize}.track{display:block;background:black;border-radius:20px;width:40px;height:20px}.track i{display:block;width:18px;height:18px;border-radius:50%;background:white}</style>
    <div class="stage"><canvas></canvas><canvas style="${mode}"></canvas><div></div></div>
    <label class="panel">调整画质<span><input type="checkbox" style="position:absolute;opacity:0"><span class="track"><i></i></span></span></label>`);
  return observePage(p);
}

test('두 이미지의 겹침·클리핑·손잡이를 함께 보고 설정 스위치를 카드로 오인하지 않는다',async t=>{
  const p=await open();t.after(()=>p.close());
  for(const style of ['','clip-path:inset(0 0 0 50%);left:400px','clip-path:inset(0 0 0 50%);opacity:0']){
    const shot=await compare(p,style);
    assert(!shot.pieces?.some(r=>r.kind==='imageComparison'||r.kind==='cardCheckbox'));
  }
  const actual=await compare(p,'clip-path:inset(0 0 0 50%)');
  assert.deepEqual(actual.pieces?.filter(p=>p.kind==='imageComparison').map(p=>[p.variant,p.box]),[['horizontal',[0,0,400,240]]]);
  assert.deepEqual(actual.domainRegions?.find(r=>r.signals.includes('imageComparison'))?.targets,[[190,0,20,240]]);
  assert(!actual.pieces?.some(r=>r.kind==='cardCheckbox'));
  assert(componentInventory(actual).some(r=>r.kind==='checkbox'));
});
