import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, type Browser, type Page } from 'playwright';
import { capturePage } from '../src/screen/capture-screen.ts';
import { observeScreen, type Snapshot } from '../src/screen/observe-screen.ts';

let browser: Browser;
let page: Page;
before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ offline: true, viewport: { width: 800, height: 600 } });
});
after(async () => { await browser.close(); });

async function observe() {
  return page.evaluate<Snapshot>(`(${observeScreen.toString()})(false,true)`);
}

test('반복 수치·표·범례·제어 출력의 관계만 좌표와 고정 신호로 관찰한다', async () => {
  await page.setContent(`<!doctype html><style>body{margin:0}section{margin:8px}</style>
    <section id="readings"><div><span>온도</span><data value="23">23</data><span>°C</span></div>
      <div><span>습도</span><data value="45">45</data><span>%</span></div>
      <div><span>기압</span><data value="1010">1010</data><span>hPa</span></div></section>
    <table><tr><th>시점</th><th>값</th></tr><tr><td>첫째</td><td>12</td></tr><tr><td>둘째</td><td>15</td></tr></table>
    <section id="legend"><div><i style="display:inline-block;width:10px;height:10px;background:red"></i><span>낮음</span></div>
      <div><i style="display:inline-block;width:10px;height:10px;background:blue"></i><span>보통</span></div>
      <div><i style="display:inline-block;width:10px;height:10px;background:green"></i><span>높음</span></div></section>
    <div><input id="level" type="range"><output for="level">42</output></div>`);
  const regions = (await observe()).domainRegions!;
  assert(regions.some(r => r.signals.includes('paired') && r.count === 3));
  assert(regions.some(r => r.signals.includes('sequence') && r.count === 3));
  assert(regions.some(r => r.signals.includes('matrix') && r.count === 2));
  assert(regions.some(r => r.signals.includes('scale') && r.count === 3));
  assert(regions.some(r => r.signals.includes('linked') && r.count === 1));
  assert(regions.every(r => r.box.length === 4 && r.box[2] > 0 && r.box[3] > 0));
  assert.equal(regions.filter(r => r.signals.includes('matrix')).length, 1);
  assert.doesNotMatch(JSON.stringify(regions), /온도|습도|기압|시점|낮음|보통|높음|level/);
  const linked = regions.find(r => r.signals.includes('linked'))!;
  assert.equal(linked.targets?.length, 1);
  assert(linked.targets![0][0] > linked.box[0]);
  const captured = await capturePage(page);
  assert(captured.domainRegions?.some(r => r.signals.includes('matrix') && r.box[2] > 0));
});

test('평범한 명령·탐색·문단 및 숨김 구조는 관계 후보가 아니다', async () => {
  await page.setContent(`<!doctype html><nav><a href="/private/path">A</a><a href="/other">B</a><a href="/last">C</a></nav>
    <div><button>저장</button><button>취소</button><button>닫기</button></div>
    <section><p>평범한 문단 하나입니다.</p><p>문단 두 개입니다.</p><p>문단 세 개입니다.</p></section>
    <div hidden><dl><dt>비밀</dt><dd>41</dd></dl></div>
    <div aria-hidden="true"><table><tr><th>비밀</th><th>값</th></tr><tr><td>숨김</td><td>4</td></tr></table></div>`);
  assert.deepEqual((await observe()).domainRegions ?? [], []);
});

test('열린 그림자 루트의 관계는 관찰하고 닫힌 루트와 숨김 호스트는 무시한다', async () => {
  const reading = '<dl><dt>비공개 이메일</dt><dd>secret@example.test</dd><dt>별칭</dt><dd>123456</dd></dl>';
  await page.setContent(`<!doctype html><x-data style="display:block"><template shadowrootmode="open">${reading}</template></x-data>
    <x-data hidden><template shadowrootmode="open">${reading}</template></x-data>
    <x-data style="display:block"><template shadowrootmode="closed">${reading}</template></x-data>`);
  const regions = (await observe()).domainRegions ?? [];
  assert.equal(regions.filter(r => r.signals.includes('paired')).length, 1);
  assert.equal(regions[0].count, 2);
  assert.doesNotMatch(JSON.stringify(regions), /secret|example|123456|비공개|별칭/);
});

test('보이는 레이블과 입력 그룹을 구분하고 접힌 내용은 좌표나 원문을 내보내지 않는다', async () => {
  await page.setContent(`<fieldset><legend>선호</legend>
    <input id="x" name="kind" type="radio" style="opacity:0" aria-controls="private"><label for="x">가</label>
    <input id="y" name="kind" type="radio" style="opacity:0"><label for="y">나</label>
    <div id="private" hidden>secret@example.test</div></fieldset>
    <fieldset><input type="checkbox"><input type="checkbox"></fieldset>
    <fieldset><input type="text"><input type="text"><input type="text"></fieldset>
    <fieldset><input type="radio" hidden id="z"><label for="z">숨김</label><input type="radio"></fieldset>`);
  const regions = (await observe()).domainRegions!;
  assert.deepEqual(regions.filter(r => r.signals.includes('radio')).map(r => r.count), [2]);
  assert.equal(regions.find(r => r.signals.includes('checkbox'))?.count, 2);
  assert.equal(regions.find(r => r.signals.includes('fields'))?.count, 3);
  const control = regions.find(r => r.signals.includes('controls'))!;
  assert.equal(control.targets, undefined);
  assert.doesNotMatch(JSON.stringify(regions), /private|secret|선호|kind/);
});

test('범위 입력은 두 칸 사이만 감싸고 그룹 제목·도움말·단위와 추가 선택은 제외한다', async () => {
  await page.setContent(`<fieldset>
    <legend>게임 인원 <button type="button">?</button></legend>
    <input type="number" aria-label="최소" aria-describedby="unit" value="3"> ~
    <input type="number" aria-label="최대" value="4"> <span id="unit">명</span>
    <div><label><input type="checkbox">인원 정확히 일치</label></div>
  </fieldset>`);
  const regions = (await observe()).domainRegions!;
  const fields = regions.find(r => r.signals.includes('fields'))!;
  const [first, last] = await page.locator('input[type=number]').evaluateAll(nodes =>
    nodes.map(node => node.getBoundingClientRect().toJSON()));
  assert.deepEqual(fields.box, [Math.floor(first.left), Math.floor(first.top),
    Math.ceil(last.right) - Math.floor(first.left), Math.ceil(last.bottom) - Math.floor(first.top)]);
  assert.equal(fields.count, 2);
  const single = regions.find(r => r.signals.includes('description'))!;
  assert.equal(single.box[2], Math.ceil(first.right) - Math.floor(first.left));
  assert(single.targets![0][0] >= fields.box[0] + fields.box[2]);
});

test('떨어진 설명과 출력을 같은 DOM 트리에서만 찾고 숨김·자기 참조는 제외한다', async () => {
  await page.setContent(`<textarea id="memo" aria-describedby="hint hidden" aria-controls="memo"></textarea>
    <div style="height:100px"></div><div id="hint">입력 방법</div><span id="hidden" hidden>내부 안내</span>
    <output for="memo">남은 글자 수</output>
    <x-item><template shadowrootmode="open"><textarea id="memo" aria-describedby="hint"></textarea></template></x-item>`);
  const regions = (await observe()).domainRegions!;
  assert.equal(regions.filter(r => r.signals.includes('description')).length, 1);
  const input = regions.find(r => r.signals.includes('description'))!;
  assert.deepEqual(input.signals, ['linked', 'description']);
  assert.equal(input.targets?.length, 2);
  assert(input.targets!.every(box => box[1] > input.box[1] + input.box[3]));
  assert.doesNotMatch(JSON.stringify(regions), /memo|hint|글자|내부/);
});

test('과업 링크에 명시적으로 연결된 상태만 단서로 남긴다', async () => {
  await page.setContent(`<style>
    li {position:relative} a::after {content:"";position:absolute;inset:0}
    .cover {position:absolute;inset:0;z-index:1;background:white}
    </style><ul>
    <li><a href="/first" aria-describedby="state">첫 과업</a><span id="state">완료</span></li>
    <li><a href="/second">다른 과업</a><span>진행 중</span></li>
    <li><a href="/third" aria-describedby="covered">세 번째</a><span id="covered">숨김</span><i class="cover"></i></li>
    </ul>`);
  const regions = (await observe()).domainRegions!;
  assert.equal(regions.length, 1);
  assert.deepEqual(regions[0].signals, ['description']);
  assert.equal(regions[0].targets?.length, 1);
  assert(regions[0].targets![0][0] > regions[0].box[0]);
});

test('한 줄에 있는 발음·듣기와 짧은 별 등급을 분리하고 실제 표기와 음성 주소는 남기지 않는다', async () => {
  await page.setContent(`<style>i.icon-star-fill::before {content:"★"}</style>
    <span>[표기예시<a href="/private-sound">듣기</a>]
      <span class="star"><i class="icon-star-fill"></i><i class="icon-star-fill"></i></span>
    </span>
    <span>일반 문구<button>공유</button></span>
    <span hidden>다른 발음<button>듣기</button></span>`);
  const snapshot = await observe();
  const regions = snapshot.domainRegions!;
  const sound = regions.filter(r => r.signals.includes('audio'));
  const stars = regions.filter(r => r.signals.includes('scale'));
  assert.equal(sound.length, 1);
  assert.equal(stars.length, 1);
  const [x, , width] = sound[0].box;
  const target = sound[0].targets![0];
  assert(x < target[0] && x + width >= target[0] + target[2]);
  assert(x + width <= stars[0].box[0] + 1);
  assert.doesNotMatch(JSON.stringify(regions), /표기예시|듣기|private-sound/);
});

test('색상표는 같은 계산색의 다른 쓰임과 잘못된 표기를 나누고, 줄무늬나 배경 그림은 계산색으로 확정하지 않는다',async()=>{
  const row=(name:string,ink:string,code:string)=>`<tr><th scope="row"><span style="display:inline-block;width:15px;height:15px;background:${ink}"></span>${name}</th><td><code>${code}</code></td></tr>`;
  await page.setContent(`<table><tr><td colspan="2"><h3>첫 묶음</h3></td></tr>
    ${row('문구','#123','#112233')}${row('밝은 배경','#FFFFFF','#fff')}${row('오류','#cadace','#abc123')}
    <tr><td colspan="2"><h3>둘째 묶음</h3></td></tr>${row('테두리','#123','#123')}
    ${row('우연한 배경','linear-gradient(blue,red)','#ffff00')}${row('반투명','rgba(0,0,0,.4)','#000000')}
    </table><table>${row('다른 번호','white','#112233')}${row('주문 번호','white','#232323')}${row('구분 번호','white','#332233')}</table>`);
  const shot=await observe();
  const entries=shot.domainRegions!;
  const samples=entries.filter(r=>r.signals.includes('colorKey'));
  const unexpected=entries.filter(r=>r.signals.includes('colorDifference'));
  assert.deepEqual(samples.map(r=>r.count),[3]);
  assert.deepEqual(unexpected.map(r=>r.swatchRGB),[0xcadace]);
  const border=(await page.locator('tr').filter({hasText:'테두리'}).boundingBox())!;
  assert.equal(samples[0].targets![0][1],Math.floor(border.y));
  assert.doesNotMatch(JSON.stringify(entries),/문구|테두리|#abc123/);
});

test('같은 표의 연속 번호와 도형은 행 단위 표본으로 남기되 아이콘만 있는 행과 번호가 뒤섞인 행은 제외한다',async()=>{
  const row=(name:string,marks:string[])=>`<tr><td>${name}</td><td>${marks.map(n=>n+'<svg width="12" height="12" aria-label="표시"><circle r="4" cx="5" cy="5"/></svg>').join(', ')}</td></tr>`;
  await page.setContent(`<table>${row('다섯째',['2:','9:','12:'])}${row('여섯째',['4:','10:'])}
    ${row('일곱째',['1:','7:','10:','30:'])}${row('잘못됨',['4:','3:'])}${row('장식',['','',''])}</table>`);
  const shot=await observe();
  const symbols=shot.domainRegions!.filter(r=>r.signals.includes('symbolSeries'));
  assert.deepEqual(symbols.map(r=>[r.count,r.targets?.length]),[[9,1]]);
  assert.equal(symbols[0].targets![0][1],Math.floor((await page.locator('tr').nth(2).boundingBox())!.y));
  assert(!shot.domainRegions!.some(r=>r.signals.includes('matrix')));
});

test('한 표 안의 범례가 행·열 관계에 묻히지 않는다', async () => {
  await page.setContent(`<table><tr><th>단계</th><th>척도</th></tr><tr><td>1</td><td>
    <div>${['red','green','blue'].map(color =>
      `<div><i style="display:inline-block;width:10px;height:10px;background:${color}"></i><span>${color}</span></div>`).join('')}</div>
    </td></tr></table>`);
  const regions = (await observe()).domainRegions ?? [];
  assert.deepEqual(regions.map(r => r.signals), [['matrix'], ['scale']]);
});

test('긴 전후 비교는 한 행의 두 값을 보존하고 아이콘 카드·기사 링크를 범례로 오인하지 않는다', async () => {
  const rows = ['기록', '환경', '비용'].map(axis => `<div style="height:330px">
    <span>${axis}</span><div>이전</div><span>→</span><div>이후</div></div>`).join('');
  await page.setContent(`<div>${rows}</div>
    <div>${'<article><div style="background:red"><svg width="20" height="20"></svg></div><h3>장점</h3><p>설명</p></article>'.repeat(3)}</div>
    <div>${'<a href="/more"><i style="display:inline-block;background:red;width:20px;height:20px"></i><span>기사</span></a>'.repeat(3)}</div>`);
  const regions = (await observe()).domainRegions!;
  assert(regions.some(r => r.signals.includes('matrix') && r.count === 3 && r.box[3] >= 990));
  assert.equal(regions.find(r=>r.signals.includes('matrix'))?.basis,'comparisonRows');
  assert(!regions.some(r => r.signals.includes('scale')));
});

test('비표준 선택 행과 인접한 결과 문구는 검토 위치로만 남기고 체크박스라고 확정하지 않는다', async () => {
  const row = '<div onclick="selectTask()"><span style="display:inline-block;width:20px;height:20px"></span><p>할 일</p></div>';
  await page.setContent(`<div>${row.repeat(3)}</div><p>선택 결과</p>
    <div>${row.repeat(2)}</div><a href="/info">자세히</a>`);
  const regions = (await observe()).domainRegions!;
  assert.deepEqual(regions.map(r => r.signals), [['choiceResult']]);
  assert.equal(regions[0].count, 3);
  assert(regions[0].targets![0][1] >= regions[0].box[1] + regions[0].box[3]);
  assert.doesNotMatch(JSON.stringify(regions), /selectTask|선택 결과/);
  assert.equal(regions[0].basis,'clickRows');
  for(const attrs of ['tabindex="0"','role="checkbox" aria-checked="false"']) {
    await page.setContent(`<div>${row.replace('onclick',attrs+' onclick').repeat(3)}</div><p>안내</p>`);
    assert.equal((await observe()).domainRegions?.find(r=>r.signals.includes('choiceResult'))?.basis,undefined);
  }
});

test('공통 이름의 선택지와 길이 안내는 필드셋 없이도 찾고 독립 동의·다른 분모는 제외한다', async () => {
  await page.setContent(`<form>
    <div><label><input type="radio" name="size">소</label><label><input type="radio" name="size">대</label></div>
    <div><label><input type="checkbox" name="area">가</label><label><input type="checkbox" name="area">나</label></div>
    <div><label><input type="checkbox" name="policy">이용</label><label><input type="checkbox" name="privacy">수집</label></div>
    <label for="memo">과제 <span>0 / 200</span></label><textarea id="memo" maxlength="200"></textarea>
    <label for="note">비고 <small>1 / 2</small></label><textarea id="note" maxlength="300"></textarea></form>`);
  const regions = (await observe()).domainRegions!;
  assert.deepEqual(regions.map(r => r.signals[0]).sort(), ['checkbox', 'linked', 'radio']);
  const counter = regions.find(r => r.signals.includes('linked'))!;
  assert.equal(counter.targets?.length, 1);
  assert(counter.targets![0][0] < counter.box[0]);
});

test('제각각 이름을 가진 체크박스와 실제 선택 수를 대조하되 오래된 수치·일반 동의·다른 폼은 연결하지 않는다',async()=>{
  const set=(status:string,attrs='',markup='role="group" aria-label="확인 목록"')=>
    `<div ${markup}><label><input type="checkbox" name="first" checked>첫 조건</label>
     <label><input type="checkbox" name="second" ${attrs}>둘째 조건</label></div><p role="status">${status}</p>`;
  await page.setContent(`<form id="x"></form>${set('1 / 2개 해당')}${set('0 / 2개 해당')}${set('1 / 25')}
    ${set('2개 중 1개 선택')}${set('1 of 2 selected','form="x"')}${set('1 / 2개 동의','','')}
    ${set('1 / 2개 해당','hidden')}${set('1 / 2개 해당').replace('role="status"','')}`);
  const read=async()=>((await observe()).domainRegions??[]).filter(r=>r.signals.includes('choiceResult'));
  const first=await read();
  assert.deepEqual(first.map(r=>[r.count,r.targets?.length]),[[2,1],[2,1]]);
  assert(first.every(r=>r.basis==='checkboxCount'));
  assert(first[0].targets![0][1]>first[0].box[1]);
  assert.doesNotMatch(JSON.stringify(first),/첫 조건|second|확인 목록/);
  await page.locator('input[name=second]').first().press('Space');
  assert.deepEqual(await read(),[first[1]]);
  await page.locator('input[name=second]').first().press('Space');
  assert.deepEqual(await read(),first);
});

test('날짜 입력·방식·기준 선택과 실행은 같은 폼에 있어도 각각의 범위로 읽고 이름이 다른 라디오를 섞지 않는다', async () => {
  const radios = (name:string) => `<div><label><input type="radio" name="${name}">직접</label>
    <label><input type="radio" name="${name}">달력</label></div>`;
  await page.setContent(`<fieldset><legend>일자</legend>${radios('privateMode')}
    <div><input placeholder="년도" value="2026"><input placeholder="월" value="12"></div>
    <div><label><input type="checkbox">가</label><label><input type="checkbox">나</label></div>
    ${radios('other')}<button>변환하기</button></fieldset>
    <section><div><input name="contact" type="radio" id="a"><label for="a">A</label></div>
    <div><input name="contact" type="radio" id="b"><label for="b">B</label></div></section>
    <div><input aria-label="Day"><input aria-label="Month"><input aria-label="Year"></div>
    <div><input placeholder="mm"><input placeholder="mm"></div>`);
  const regions = (await observe()).domainRegions!;
  const dates = regions.filter(r=>r.signals.includes('dateParts'));
  assert.deepEqual(dates.map(r=>r.count),[2,3]);
  const radiosHere = regions.filter(r=>r.signals.includes('radio'));
  assert.deepEqual(radiosHere.map(r=>r.count),[2,2,2]);
  const [checks] = regions.filter(r=>r.signals.includes('checkbox'));
  assert.deepEqual(checks.signals,['checkbox']);
  assert(radiosHere[0].box[1]+radiosHere[0].box[3] <= dates[0].box[1]);
  assert(dates[0].box[1]+dates[0].box[3] <= checks.box[1]);
  assert(checks.box[1]+checks.box[3] <= radiosHere[1].box[1]);
  assert.doesNotMatch(JSON.stringify(regions),/privateMode|contact|2026|변환하기/);
});

test('숫자 레이블이 붙은 입력 척도와 여러 값을 모은 결과를 구분하고 읽기 전용 칸을 편집 묶음으로 만들지 않는다', async () => {
  const axis = (now:number) => `<input type="range" min="0" max="256" value="${now}">`;
  const readings = axis(147)+axis(216)+axis(125);
  await page.setContent(`<div role="group">${readings}<input readonly value="#93d87d"><input readonly value="147, 216, 125"></div>
    <div role="group">${readings}<input readonly value="0, 216, 125"></div>
    <div role="slider" aria-valuemin="0" aria-valuemax="4" aria-valuenow="0" aria-valuetext="무응답">
      <span>1</span><span>2</span><span>3</span><span>4</span></div>
    <div role="slider" aria-valuemin="0" aria-valuemax="4" aria-valuenow="1" aria-valuetext="낮음">
      <span>1</span><span hidden>2</span><span>3</span><span>4</span></div>`);
  const regions = (await observe()).domainRegions!;
  assert.deepEqual(regions.filter(r=>r.signals.includes('scale')).map(r=>r.count),[4]);
  assert.deepEqual(regions.filter(r=>r.signals.includes('linked')).map(r=>[r.count,r.targets?.length]),[[3,1]]);
  assert.equal(regions.filter(r=>r.signals.includes('fields') || r.signals.includes('bounds')).length,0);
  assert.doesNotMatch(JSON.stringify(regions),/93d87d|147, 216|무응답/);
});

test('열을 합친 제목이 있어도 요금 행을 읽고 배치 표와 중첩된 표는 구분한다', async () => {
  const price = `<table><thead><tr><th colspan="3">정기권</th></tr></thead>
    <tbody><tr><td>기간</td><td>1시간권</td><td>2시간권</td></tr>
    <tr><td>7일<br>30일</td><td>3,000원<br>5,000원</td><td>4,000원<br>7,000원</td></tr></tbody></table>`;
  await page.setContent(`<table role="presentation"><tr><td>${price}</td></tr></table>
    <table role="none"><tr><th>메뉴</th><th>배치</th></tr><tr><td>1</td><td>2</td></tr></table>
    <div role="grid"><div role="row"><b role="columnheader" aria-colspan="2">자료</b></div>
    <div role="rowgroup"><div role="row"><b role="rowheader">서울</b> <span role="gridcell">맑음</span></div>
    <div role="row"><b role="rowheader">부산</b> <span role="gridcell">흐림</span></div></div></div>`);
  const result = await observe();
  const matrices = result.domainRegions!.filter(r => r.signals.includes('matrix'));
  assert.deepEqual(matrices.map(r => r.count), [2, 2]);
  const inner = await page.locator('table table').boundingBox();
  assert.equal(matrices[0].box[0], Math.floor(inner!.x));
  assert.equal(result.pieces!.filter(p => p.kind === 'table').reduce((n, p) => n + p.count, 0), 2);
});

test('열 머리가 숨거나 여러 줄이어도 본문 행만 세고 정렬 표본은 첫 두 데이터 행에서 가져온다',async()=>{
  const rows = `<tbody><tr><th scope="row">기온</th><td>20</td><td>21</td></tr>
      <tr hidden><th scope="row">숨김</th><td>25</td><td>27</td></tr>
      <tr><th scope="row">습도</th><td>75</td><td>80</td></tr></tbody>
    <tfoot><tr><th>합계</th><td>1</td><td>2</td></tr></tfoot>`;
  const head = `<thead><tr><th scope="col">계측</th><th scope="colgroup" colspan="2">이력</th></tr>
    <tr><th>이름</th><th>어제</th><th>오늘</th></tr></thead>`;
  await page.setContent(`<table>${head}${rows}</table><table>${head.replace('<thead>','<thead hidden>')}${rows}</table>
    <table id="ordered">${head.replace('<th>오늘','<th aria-sort="ascending"><button>오늘</button>')}${rows}</table>
    <table>${head}</table><div role="table">
      <div role="row"><b role="columnheader">구분</b><b role="columnheader">횟수</b></div>
      <div role="row"><b role="rowheader">자료</b><span role="cell">2</span></div></div>`);
  const regions=(await observe()).domainRegions!;
  assert.deepEqual(regions.filter(r=>r.signals.includes('matrix')).map(r=>r.count),[2,2,1]);
  const sort=regions.find(r=>r.signals.includes('sortOrder'))!;
  assert.equal(sort.count,2);
  assert.deepEqual(sort.targets!.map(box=>box[1]),await page.locator('#ordered tbody tr:visible')
    .evaluateAll(rows=>rows.map(row=>Math.floor(row.getBoundingClientRect().top))));
});

test('빈 모서리 뒤의 다단 열 제목과 중간에 반복한 열 제목은 빼고 행 제목 옆의 빈 값은 보존한다',async()=>{
  const labels='<tr><td></td><th>수량</th><th>단가</th></tr>';
  const a='<tr><th scope="row">A</th><td></td><td>10</td></tr>';
  const b='<tr><th scope="row">B</th><td>2</td><td>20</td></tr>';
  await page.setContent(`<table><tr><td rowspan="2"></td><th colspan="2" scope="colgroup">수치</th></tr>
    <tr><th scope="col">수량</th><th scope="col">단가</th></tr>${a}${b}</table>
    <table>${labels}${a}${labels}${b}</table>
    <table id="sort">${labels.replace('<th>단가','<th aria-sort="descending"><button>단가</button>')}${a}${labels}${b}</table>`);
  const regions=(await observe()).domainRegions!;
  assert.deepEqual(regions.filter(r=>r.signals.includes('matrix')).map(r=>r.count),[2,2]);
  const sorted=regions.find(r=>r.signals.includes('sortOrder'))!;
  assert.equal(sorted.count,2);
  assert.equal(sorted.targets![1][1],Math.floor((await page.locator('#sort tr').last().boundingBox())!.y));
});

test('정렬 단서가 있는 조작 열만 두 행과 연결하고 읽기 전용 방향·숨긴 버튼은 일반 표로 둔다',async()=>{
  const table=(column:string)=>`<table><tr><th>구분</th>${column}</tr>
    <tr><td>첫 항목</td><td>21</td></tr><tr><td>둘째 항목</td><td>4</td></tr></table>`;
  await page.setContent(table('<th aria-sort="descending"><button>무게</button></th>').replace('<th>구분','<th data-sortable><button>구분</button>')+
    table('<th data-sortable><button>점수</button></th>')+table('<th aria-sort="ascending">금액</th>')+
    table('<th aria-sort="ascending">수량<button hidden>정렬</button></th>')+
    table('<th><button>도움말</button></th>')+table('<th data-sortable="false"><button>옵션</button></th>'));
  const shot=await observe();
  const regions=shot.domainRegions!;
  assert.equal(regions.filter(r=>r.signals.includes('matrix')).length,4);
  const sorted=regions.filter(r=>r.signals.includes('sortOrder'));
  assert.deepEqual(sorted.map(r=>[r.count,r.targets?.length]),[[2,2],[2,2]]);
  assert.equal(sorted[0].box[0],Math.floor((await page.locator('[aria-sort=descending]').boundingBox())!.x));
  for(const {box,targets} of sorted) {
    const [first,second]=targets!;
    assert(first[1]>box[1]&&second[1]>first[1]&&first[2]>box[2]);
  }
  assert.doesNotMatch(JSON.stringify(regions),/무게|점수|금액/);
});

test('한 목록의 순서와 두 목록의 이동을 분리하고, 콤보 팝업·독립 선택 목록을 연결하지 않는다',async()=>{
  const list=(label:string,options=true)=>`<ul role="listbox" aria-label="${label}" tabindex="0">${options?
    '<li role="option">업무 가</li><li role="option">업무 나</li>':''}</ul>`;
  const native='<select multiple><option>일</option><option>이</option></select>';
  await page.setContent(`<style>ul{min-height:54px}</style><section>
    <div>${list('원본')}<div role="toolbar"><button aria-keyshortcuts="Alt+ArrowUp">위</button>
      <button aria-keyshortcuts="Alt+ArrowDown">아래</button><button aria-keyshortcuts="Alt+ArrowRight Delete">보내기</button></div></div>
    <div>${list('받을 목록',false)}<button aria-keyshortcuts="Alt+ArrowLeft Enter">되돌리기</button></div></section>
    <section>${native}<button>추가</button><button>삭제</button>${native}</section>
    <div><button role="combobox" aria-controls="choices" aria-expanded="true">선택</button>
      <ul role="listbox" id="choices"><li role="option">가</li><li role="option">나</li></ul></div>
    <section>${native}<button aria-label="왼쪽으로 이동" hidden></button><button>오른쪽으로 이동</button>${native}</section>`);
  const shot=await observe();
  const pairs=shot.domainRegions!.filter(r=>r.signals.includes('listMove'));
  const order=shot.domainRegions!.filter(r=>r.signals.includes('listOrder'));
  assert.deepEqual(pairs.map(r=>r.targets?.length),[3]);
  assert.deepEqual(order.map(r=>r.targets?.length),[2]);
  assert.deepEqual(pairs[0].targets![1],order[0].box);
  assert(pairs[0].targets![2][1]>pairs[0].box[1]);
  assert.deepEqual(shot.pieces!.filter(p=>p.kind==='listBox').map(p=>[p.variant,p.count]),[['single',2],['multiple',4]]);
  assert.equal(shot.variants.filter(v=>v.role==='select').reduce((n,v)=>n+v.count,0),1);
  assert(!shot.pieces!.some(p=>p.kind==='itemList'));
  assert.doesNotMatch(JSON.stringify(shot.domainRegions),/업무|받을 목록|되돌리기/);
});

test('전시 기간과 카드 속 소요 시간은 찾되 게시일·문단·명령은 제외한다', async () => {
  const facts = (value: string) => `<div><div><svg width="12" height="12"></svg><span>초급</span></div>
    <div><svg width="12" height="12"></svg><span>${value}</span></div></div>`;
  await page.setContent(`<article><a href="/event">기획전</a><span>2026-12-17~2027-05-09</span></article>
    <span>2026-12-17</span><time>2026.11.20 – 12.12</time><span>2026-13-12~2027-04-10</span>
    <p>모집 기간은 2026-11-20~2026-12-12 입니다.</p><button><span>2026-11-20~2026-12-12</span></button>
    <a href="/item">${facts('1시간 30분')}</a>${facts('외부 링크')}
    <aside hidden>${facts('45분')}<span>2026-11-20~2026-12-12</span></aside>`);
  const regions = (await observe()).domainRegions!;
  assert.equal(regions.filter(r => r.signals.includes('dateRange')).length, 2);
  assert.deepEqual(regions.filter(r => r.signals.includes('paired')).map(r => r.count), [2]);
  assert(!regions.some(r => r.signals.includes('scale')));
  assert.doesNotMatch(JSON.stringify(regions), /초급|2026-|외부 링크|\/item/);
});

test('시작 시각 속성만 있어도 화면에서 양쪽 날짜가 보이는 일정만 묶고 장소와 비공개 종료일은 제외한다', async () => {
  const first = '26 Feb. <span>2027</span>';
  const second = '04 March <span>2027</span>';
  await page.setContent(`<p><time datetime="2027-02-26">${first} – ${second}</time> <span>행사장</span></p>
    <time>${first}</time>
    <time>${first}<span hidden> – ${second}</span></time>
    <time>${first} – 32 Apr. 2027</time>
    <footer><time>${first} – ${second}</time></footer>`);
  const periods = (await observe()).domainRegions!.filter(r => r.signals.includes('dateRange'));
  assert.equal(periods.length, 1);
  const place = (await page.locator('p>span').boundingBox())!;
  assert(periods[0].box[0]+periods[0].box[2] <= Math.ceil(place.x));
  assert.doesNotMatch(JSON.stringify(periods), /2027|Feb|행사장/);
});

test('그림과 수치, 시각과 결측 표기를 따로 보존하고 숫자 접두어나 장식은 연결하지 않는다', async () => {
  const symbol = (alt: string, label: string) => `<div><svg width="32" height="32" aria-label="${alt}"></svg>
    <span>부가 정보</span><span>${label}</span></div>`;
  await page.setContent(`${symbol('배터리 81% 그림', '배터리 81%')}${symbol('월령 22.20 달 이미지','월령 22.2')}
    ${symbol('월령 22.5 달 이미지', '월령 22.5')}${symbol('표지 2026', '표지 2026')}
    <div><span><strong>출발</strong>00:00</span><span><strong>도착</strong>--:--</span></div>
    <div><span><strong>기준</strong>--:--</span><span><strong>결과</strong>--:--</span></div>
    <div><span><strong>가</strong>25:39</span><span><strong>나</strong>04:30</span></div>`);
  const regions = (await observe()).domainRegions!;
  const graphics = regions.filter(r => r.signals.includes('graphicValue'));
  assert.equal(graphics.length, 2);
  assert(graphics.every(r => r.targets?.length === 1 && r.targets[0][0] > r.box[0] + r.box[2]));
  assert.deepEqual(regions.filter(r => r.signals.includes('clockTimes')).map(r => r.count), [2]);
  assert.doesNotMatch(JSON.stringify(regions), /배터리|월령|22\.5|00:00/);
});

test('표제의 수량과 실제 명소 목록이 맞아야 첫 항목과 마지막 항목을 표본으로 남기고 지도로 오인하지 않는다', async () => {
  const links=`<ul>${['첫 명소','중간 명소','마지막 명소'].map(n=>`<li><a href="#a">${n}</a></li>`).join('')}</ul>`;
  await page.setContent(`<section><h4>전국 (<span>3</span>)</h4><p>지역을 선택하세요</p>${links}</section>
    <h4>검색 결과 (4)</h4>${links}
    <h4>표시 (3)</h4>${links.replace('<li>','<li hidden>')}
    <nav><h4>이동 (3)</h4>${links}</nav>`);
  const shot=await observe();
  const lists=shot.domainRegions?.filter(r=>r.signals.includes('countedList'));
  assert.deepEqual(lists?.map(r=>[r.count,r.targets?.length]),[[3,2]]);
  assert(!shot.pieces?.some(p=>p.kind==='regionMap'));
  assert.doesNotMatch(JSON.stringify(lists),/명소|전국|검색 결과/);
});

test('복사 조작은 실제 표시값과 연결하되 주변 버전·다른 명령·숨은 값은 포함하지 않는다', async () => {
  await page.setContent(`<h1>실제 버전 19</h1><p><span data-clipboard-target="source">비공개 명령</span><button data-clipboard-target="tooltip" aria-label="Copy line">복사</button></p>
    <code id="addr">비공개 값</code><button data-clipboard-target="#addr">복사</button>
    <code>연결 안 함</code><button>실행</button>
    <pre hidden id="hidden">안 보임</pre><button data-clipboard-target="#hidden">복사</button>`);
  const shot=await observe();
  const pairs=shot.domainRegions!.filter(r=>r.signals.includes('copy'));
  assert.deepEqual(pairs.map(p=>p.targets?.length),[1,1]);
  assert(pairs[0].box[1]>(await page.locator('h1').boundingBox())!.height);
  assert.doesNotMatch(JSON.stringify(shot.domainRegions),/비공개|버전|addr|명령/);
});

test('입력 주변의 수치 갱신만 단서로 남기고 성공 안내·다른 폼·숨은 출력과 연결하지 않는다', async () => {
  const controls='<form><input type="color"><input type="range"></form>';
  await page.setContent(`${controls}<section><div><span aria-live="polite"><b>8.59</b>:1</span></div><h2>기준</h2></section>
    ${controls}<div aria-live="polite">수정했습니다</div>
    ${controls}<div hidden aria-live="polite">123.4</div>
    ${controls}<aside>다른 영역</aside><span role="status">86%</span>
    <form><input type="number"></form><output>8.59</output>`);
  const shot=await observe();
  const leads=shot.domainRegions!.filter(r=>r.signals.includes('liveResult'));
  assert.deepEqual(leads.map(r=>[r.count,r.targets?.length]),[[2,1]]);
  assert(leads[0].targets![0][1]>=leads[0].box[1]);
  assert.doesNotMatch(JSON.stringify(leads),/8\.59|수정했/);
});

test('미터법·분수 단위가 있는 명세와 수량 없는 항목을 함께 보고 일반 순위와 분리한다', async () => {
  const row=(amount:string)=>`<li><span>${amount}</span> <a href="/item">품목명</a></li>`;
  await page.setContent(`<div><div role="radiogroup" aria-label="Units"><button role="radio">표준</button><button role="radio">다른 단위</button></div>
    <section><ul>${row('½ cup')}${row('2')}${row('1¼ cups')}<li>선택 사항</li></ul></section></div>
    <ol>${row('1')}${row('2')}${row('3')}</ol>
    <ul>${row('100g')}${row('300 ml')}</ul>`);
  const leads=(await observe()).domainRegions!.filter(r=>r.signals.includes('quantities'));
  assert.deepEqual(leads.map(r=>[r.count,r.targets?.length]),[[3,1],[2,undefined]]);
  const optional=(await page.getByText('선택 사항').boundingBox())!;
  assert(leads[0].box[1]+leads[0].box[3]>=optional.y+optional.height);
  assert.doesNotMatch(JSON.stringify(leads),/품목|cup|선택 사항/);
});

test('방향과 값은 같은 단위의 위·아래 눈금에만 연결하고 임의 그림이나 명령에는 적용하지 않는다', async () => {
  const markup=(unit:string)=>`<div style="position:relative;width:180px;height:180px">
    <div style="position:absolute;top:0"><span>1.42m</span></div>
    <div style="position:absolute;top:66px"><span><svg width="18" height="18" aria-label="Rising" style="transform:rotate(180deg)"></svg><b>1.01m</b></span></div>
    <div style="position:absolute;bottom:0"><span>0.42${unit}</span></div></div>`;
  await page.setContent(markup('m')+markup('kg')+markup('m').replace('Rising','장식')+`<button>${markup('m')}</button>`);
  const leads=(await observe()).domainRegions!.filter(r=>r.signals.includes('direction'));
  assert.deepEqual(leads.map(r=>r.targets?.length),[2,undefined]);
  assert.doesNotMatch(JSON.stringify(leads),/Rising|1\.01|0\.42/);
});

test('미디어와 함께 놓인 0:00은 마감 표시가 아니며 독립적인 남은 시간은 그대로 둔다', async () => {
  await page.setContent(`<section><button aria-label="Play/Pause">재생</button><span>0:00</span>
    <button>앞으로</button><span class="remainingTime">0:00</span><audio></audio></section>
    <aside><span class="remainingTime">11:20</span></aside>`);
  const shot=await observe();
  assert.deepEqual(shot.domainRegions?.filter(r=>r.signals.includes('playback')).map(r=>r.count),[2]);
  assert.deepEqual(shot.pieces?.filter(p=>p.kind==='countdown').map(p=>p.count),[1]);
});

test('분류되지 않은 중첩 데이터는 이름 추정 없이 unclassified로 남긴다', async () => {
  await page.setContent(`<!doctype html><article><div><strong>라벨</strong><time>2025</time></div>
    <div><strong>설명</strong><span>기록</span></div></article>`);
  assert((await observe()).domainRegions?.some(r => r.signals.includes('unclassified')));
});
