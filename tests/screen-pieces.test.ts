import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, type Browser, type Page } from 'playwright';
import { observeScreen, type Snapshot } from '../src/screen/observe-screen.ts';

let browser: Browser;
let page: Page;
before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ offline: true, viewport: { width: 1080, height: 800 } });
});
after(async () => {
  try {
    await page.close();
  } finally {
    await browser.close();
  }
});

async function observe(html: string, geometry = false) {
  await page.setContent(`<!doctype html><meta charset="utf-8">${html}`);
  const snapshot = await page.evaluate<Snapshot>(`(${observeScreen.toString()})(false,${geometry})`);
  return snapshot.pieces ?? [];
}

function inventory(pieces: Snapshot['pieces']) {
  return pieces?.map(({ kind, variant, count }) => `${kind}:${variant}×${count}`).sort();
}

const weekdays = '<tr>' + [...'일월화수목금토'].map(d => `<th>${d}</th>`).join('') + '</tr>';
const weeks = Array.from({ length: 4 }, (_, w) => `<tr>${Array.from({ length: 7 }, (_, d) =>
  `<td><button>${w * 7 + d + 1}</button></td>`).join('')}</tr>`);
const rows = '<tr><th>등록일</th><th>접수번호</th></tr>' +
  [1, 2, 3].map(i => `<tr><td>2026-05-0${i}</td><td>${8170 + i}</td></tr>`).join('');

test('요일과 날짜 흐름으로 달력과 날짜 열이 있는 표를 구분한다', async () => {
  const pieces = await observe(`
    <table>${weekdays + weeks.join('')}</table>
    <table>${weekdays + weeks[0]}</table>
    <div class="calendar">${Array.from({ length: 12 }, (_, i) => `<button>${i + 1}월</button>`).join('')}</div>
    <table class="calendar-events">${rows}</table>
    <table><tr>${'<th>값</th>'.repeat(7)}</tr>${weeks.map(w => w.replaceAll(/<\/?button>/g, '')).join('')}</table>
    <table>${weekdays}<tr>${'<td>영업</td>'.repeat(7)}</tr></table>
    <table role="presentation">${rows}</table>`);
  assert.deepEqual(inventory(pieces), ['calendar:month×1', 'calendar:week×1', 'calendar:year×1',
    'table:compact×1', 'table:plain×2']);
});

test('세로 목록으로 바뀐 주 단위 날짜도 달력으로 찾고 같은 배치의 숫자 순위는 제외한다', async () => {
  const stacked = `<style>tr{display:flex;flex-direction:column}td{display:block;min-height:90px}</style>`;
  const days = weeks.join('').replaceAll(/<button>(\d+)<\/button>/g,'<div>$1일</div> <span>소식</span>');
  const ranking = days.replaceAll('일</div>','</div>');
  const pieces = await observe(`${stacked}<table>${days}</table><table>${ranking}</table>`,true);
  assert.deepEqual(inventory(pieces.filter(piece => piece.kind === 'calendar')), ['calendar:month×1']);
});

test('표와 설명 목록은 실제 배치와 번갈아 그린 행을 관찰한다', async () => {
  const pieces = await observe(`<style>
    .strip tr:nth-child(even) { background: #eee } .small td { font-size: 12px }
    .stack :is(tr,td,th) {display: block} .layout {display:grid; grid-template-columns:80px 100px}
    .inline :is(dt,dd) {display:inline; margin:0}
    </style><table class="strip">${rows}</table><table class="small">${rows}</table>
    <table class="stack">${rows}</table>
    <div role="table"><div role="row"><b role="columnheader">열</b> <b role="columnheader">상태</b></div>
    <div role="row"><span role="cell">07</span> <span role="cell">마감</span></div></div>
    ${['', 'layout', 'inline'].map(c => `<dl class="${c}"><dt>분류</dt><dd>교재</dd></dl>`).join('')}`);
  assert.deepEqual(inventory(pieces), ['descriptionList:grid×1', 'descriptionList:inline×1', 'descriptionList:rows×1',
    'table:compact×1', 'table:plain×1', 'table:stacked×1', 'table:striped×1']);
});

const bars = '<rect x="5" y="20" width="18" height="60"/><rect x="30" y="40" width="18" height="40"/><rect x="55" y="60" width="18" height="20"/>';
const axes = '<text x="90" y="20">10</text><text x="90" y="60">30</text>';
const line = '<path d="M0 50 L40 10 L80 70 L120 0" stroke="green" fill="none"/>';
test('노선의 연결과 개별 역을 함께 확인하고, 안내도 이미지와 역 링크 목록은 제외한다', async () => {
  const stops = ['기점','중앙','종점'].map(name => '<button data-station>'+name+'</button>').join('');
  const pieces = await observe(`
    <div class="route-map" aria-label="노선도"><svg width="200" height="20"><path d="M0 10H200" stroke="green"/></svg>${stops}</div>
    <div class="route-map">${stops}</div>
    <div aria-label="노선도"><img alt="역 이용안내도" width="200" height="140"></div>
    <div class="route-map"><div data-track></div><button data-station>시작</button><button data-station>끝</button></div>
    <div class="route-map"><div data-track></div><div hidden>${stops}</div></div>`, true);
  assert.deepEqual(inventory(pieces), ['routeMap:stops×1']);
  assert(pieces[0].box && pieces[0].box[2] >= 200);
});

test('긴 정차 목록은 선과 표식이 제목 위치에 대응할 때만 묶고, 환승 링크와 접힌 구간은 정차 수에서 뺀다',async()=>{
  const stations=['처음','가운데','끝'].map((name,i)=>`<li>
    <a href="/station/${i}"><h4>${name}</h4></a><a href="/bus/${i}">환승</a><button>도착 예정</button></li>`);
  const rail=(dots:number[],title='Line diagram',ink='blue')=>`<div style="position:relative;width:440px">
    <svg width="28" height="1400" style="position:absolute"><title>${title}</title>
      <line x1="10" y1="12" x2="10" y2="1112" stroke="${ink}"/>
      ${dots.map(y=>`<circle cx="10" cy="${y}" r="5"/>`).join('')}</svg>
    <ol>${stations[0]}<div><button aria-expanded="false">3곳 더 보기</button><div hidden>${stations[2]}</div></div>
      ${stations[1]}${stations[2]}</ol></div>`;
  await page.setContent(`<style>ol,h4{margin:0}ol{list-style:none}li{height:540px}h4{line-height:24px}
    ol>div{height:20px}</style>${rail([1112,12,572])}${rail([12,412,1112])}
    ${rail([12,572,1112],'흐름')}${rail([12,572,1112],'Line diagram','none')}
    <div class="route-map">${'<button><svg><path d="M0 0L2 2"/></svg>시설</button>'.repeat(3)}</div>`);
  const shot=await page.evaluate<Snapshot>(`(${observeScreen.toString()})(false,true)`);
  assert.deepEqual(inventory(shot.pieces?.filter(p=>p.kind==='routeMap')),['routeMap:stops×1']);
  const leads=shot.domainRegions!.filter(r=>r.signals.includes('stopSequence'));
  assert.deepEqual(leads.map(r=>[r.count,r.targets?.length]),[[3,2]]);
  assert(leads[0].box[3]<40 && leads[0].targets![0][1]>1000);
  assert(shot.variants.some(v=>v.role==='link'&&!v.contextOnly));
  assert.doesNotMatch(JSON.stringify(leads),/처음|환승|도착|station/);
});

test('지역 선택은 이름·선택 상태·서로 다른 공간이 있는 조작 영역으로만 판단한다', async () => {
  const zones = `<polygon points="0,0 60,0 60,60" role="button" aria-pressed="true" aria-label="첫지역"/>
    <polygon points="70,0 130,0 70,60" role="button" aria-pressed="false" aria-label="둘째지역"/>`;
  const drawing = (content:string) => `<svg width="130" height="60" role="group" aria-label="지도에서 지역 선택">${content}</svg>`;
  const html = `<div>${drawing(zones)}</div>
    ${drawing(zones.replaceAll('role="button"', ''))}
    ${drawing(zones.replaceAll(/aria-pressed="\w+"/g, ''))}
    ${drawing(zones.replace('둘째지역', '첫지역'))}
    ${drawing(zones.replace('70,0 130,0 70,60', '0,0 60,0 60,60'))}
    ${drawing(zones.replace('aria-label="둘째지역"', 'hidden'))}
    <div class="region-map"><img alt="지역 선택 지도" width="120" height="66">
      <button aria-pressed="true">서울</button><button aria-pressed="false">부산</button></div>
    <div class="route-map"><svg width="200" height="24"><path d="M0 8H200" stroke="green"/></svg>
      ${['출발','경유','도착'].map(n=>`<button data-station aria-pressed="false">${n}</button>`).join('')}</div>`;
  assert.deepEqual(inventory(await observe(html)), ['regionMap:regions×1','routeMap:stops×1']);
  const parts = await observe(html,true);
  assert.deepEqual(parts.find(p=>p.kind==='regionMap')?.box?.slice(2),[130,60]);
  assert.doesNotMatch(JSON.stringify(parts),/첫지역|둘째지역/);
});

test('이름이 붙은 지도 위의 넓게 흩어진 지점만 묶고 일반 링크, 복귀와 한 줄 도구는 유지한다', async () => {
  const points = (name:string, inline = false) => `<ul class="${name}" style="position:relative;width:320px;height:165px;padding:0;list-style:none;background:url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22320%22 height=%22165%22/%3E')">
    ${[0,1,2,3].map(i=>`<li style="position:absolute;left:${8+i*70}px;top:${inline?10:10+(i%2)*75}px"><a href="${i===3?'/guide':'#'}">지역명${i}</a></li>`).join('')}</ul>`;
  await page.setContent(`<a href="/back">돌아가기</a>${points('map')}${points('map',true)}${points('toolbar')}`);
  const shot = await page.evaluate<Snapshot>(`(${observeScreen.toString()})(false,true)`);
  assert.deepEqual(inventory(shot.pieces?.filter(p=>p.kind==='regionMap')),['regionMap:points×1']);
  assert.equal(shot.domainRegions?.find(r=>r.signals.includes('mapPoints'))?.count,4);
  const links = shot.variants.filter(v=>v.role==='link');
  assert.equal(links.filter(v=>v.contextOnly).reduce((n,v)=>n+v.count,0),3);
  assert.equal(links.filter(v=>!v.contextOnly).reduce((n,v)=>n+v.count,0),10);
  assert.doesNotMatch(JSON.stringify(shot),/지역명|돌아가기|\/guide/);
});

test('월 제목과 요약이 있는 칠 열 이력은 윤년 날짜만 세고 앞 칸·개별 탭·다른 표시는 구분한다', async () => {
  const cells = Array.from({length:33},(_,i)=>`<svg width="16" height="16" tabindex="0" aria-labelledby="day">
    <rect width="16" height="16" ${i<4?'style="display:none"':''} fill="green" /></svg>`).join('');
  const month = `<section><header><h2>February 2024</h2><small>91.37%</small></header>
    <div style="display:grid;grid-template-columns:repeat(7,16px);width:112px;gap:0">${cells}</div></section>`;
  await page.setContent(`${month}${month.replace('2024','2025')}
    ${month.replace('tabindex','role="tab" tabindex')}${month.replace('91.37%','판매량')}
    ${month.replace('7,16px','6,16px')}`);
  const shot = await page.evaluate<Snapshot>(`(${observeScreen.toString()})(false,true)`);
  assert.deepEqual(inventory(shot.pieces?.filter(p=>p.kind==='calendar')),['calendar:history×1']);
  const history = shot.domainRegions!.filter(r=>r.signals.includes('history'));
  assert.deepEqual(history.map(r=>r.count),[29]);
  assert.equal(history[0].targets?.length,1);
  assert(!shot.variants.some(v=>v.role==='icon' && v.box && v.box[1] >= history[0].box[1] &&
    v.box[1] < history[0].box[1]+history[0].box[3]));
  assert.doesNotMatch(JSON.stringify(shot),/February|91\.37%/);
});

test('원본 이미지 맵은 실제 좌표와 이동 대상이 있는 지역만 세고 그림 자체는 보존한다', async () => {
  const svg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='90'/%3E";
  const areas = `<area shape="rect" coords="0,0,72,90" alt="첫지역" href="#one">
    <area shape="poly" coords="80,0,178,0,80,90" alt="둘째지역" href="#two">`;
  const markup = (id:string,child:string) => `<img alt="지역 지도" src="${svg}" usemap="#${id}"><map name="${id}">${child}</map>`;
  const html = `${markup('active',areas)}${markup('diagram',areas.replaceAll(/href="#\w+"/g,''))}
    ${markup('missing',areas.replace('80,0,178,0,80,90','0,0'))}<img alt="지역 지도" src="${svg}">`;
  const pieces=await observe(html,true);
  assert.deepEqual(inventory(pieces),['regionMap:regions×1']);
  assert.deepEqual(pieces[0].box?.slice(2),[180,90]);
});

test('실제 도표의 표식·축을 구분하고 같은 도표의 외곽을 중복 집계하지 않는다', async () => {
  const pieces = await observe(`
    <div class="chart"><svg width="120" height="80" class="chart">${line}</svg></div>
    <svg width="120" height="80">${axes + bars}</svg>
    <svg aria-label="영역 차트" width="120" height="80"><path d="M0 10 L50 30 L120 5 L120 70 L0 70Z"/></svg>
    <svg aria-label="scatter plot" width="120" height="80">${[1, 2, 3, 4].map(i => `<circle cx="${16 * i}" cy="${4 * i * i}" r="3"/>`).join('')}</svg>
    <svg width="120" height="80" class="donut-chart"><circle cx="40" cy="40" r="32" fill="none" stroke="green" stroke-dasharray="80 140"/></svg>
    <svg width="120" height="80" aria-label="원형 차트"><path d="M40 40L40 0A40 40 0 0 1 40 80Z"/><path d="M40 40L40 80A40 40 0 0 1 40 0Z" fill="blue"/></svg>
    <canvas width="200" height="80" aria-label="월별 누적 막대 차트"></canvas>
    <canvas width="200" height="80" aria-label="treemap"></canvas>
    <canvas width="200" height="80" aria-label="점유율 차트"></canvas>`);
  assert.deepEqual(inventory(pieces), ['chart:area×1', 'chart:bar×1', 'chart:donut×1', 'chart:line×1',
    'chart:other×1', 'chart:pie×1', 'chart:scatter×1', 'chart:stackedBar×1', 'chart:treemap×1']);
});

test('아이콘·장식·차트 이미지와 이름만 있는 빈 위젯은 증거로 사용하지 않는다', async () => {
  const pieces = await observe(`
    <img alt="막대 차트" width="320" height="180" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E">
    <svg class="chart" width="320" height="160"><image width="320" height="160"/></svg>
    <svg class="chart-icon" width="120" height="80">${line}</svg>
    <svg aria-label="차트" width="24" height="24" viewBox="0 0 120 80">${bars}</svg>
    <svg width="180" height="100">${bars + line}</svg>
    <svg class="chart" width="180" height="100"><g opacity="0">${bars}</g></svg>
    <svg class="chart" width="180" height="100"><g fill="transparent">${bars}</g></svg>
    <canvas></canvas><div class="word-cloud">일반 단어 나열</div>
    <div class="seat-map"><button>좌석</button><button>선택</button></div>
    <div class="filter"><button>저장</button><button>삭제</button></div>
    <div class="calculator"><input type="number"><button>검색</button></div>
    <div class="calendar">2026-12-01</div><time>12:34</time><div class="rating">별점 보기</div>
    <nav><a href="#one">홈</a><a href="#two">정보</a></nav>
    <ol><li><button>저장</button></li><li><button>삭제</button></li></ol>
    <button class="badge" style="background:red">활성</button><span class="tag">텍스트</span>`);
  assert.deepEqual(pieces, []);
});

test('차트나 좌석 배치라는 대체 문구는 그림을 데이터 위젯으로 바꾸지 않는다', async () => {
  await page.setContent(`<img role="img" alt="좌석 배치도" width="320" height="180">
    <img alt="월별 차트" width="240" height="110">
    <script>
      const bitmap=document.createElement('canvas');
      for(const img of document.images){
        bitmap.width=img.width;bitmap.height=img.height;
        bitmap.getContext('2d').fillText(img.alt,10,40);
        img.src=bitmap.toDataURL();
      }
    </script>`);
  const snapshot = await page.evaluate<Snapshot>(`(${observeScreen.toString()})(false,true)`);
  assert.deepEqual(snapshot.pieces ?? [], []);
  assert.deepEqual(snapshot.variants.filter(v => v.role === 'image').map(v => v.box?.slice(2)), [[320,180],[240,110]]);
});

test('자료 목록·카드·수치 묶음은 서로 다른 단위로 집계한다', async () => {
  const cards = '<article><h3>제목</h3><p>내용</p></article>'.repeat(2);
  const pieces = await observe(`
    <ul><li>첫 항목</li><li>둘째 항목</li></ul><ol><li>처음</li><li>마지막</li></ol>
    <ul>${'<li><input type="checkbox">확인</li>'.repeat(2)}</ul>
    <ul>${'<li><mark>공개</mark> 항목</li>'.repeat(2)}</ul>
    <nav><ul>${'<li><a href="#menu">항목</a></li>'.repeat(2)}</ul></nav>
    <section>${cards}</section><section style="display:flex">${cards}</section>
    <div>${cards.replaceAll('<article>', '<article style="background:#eee">')}</div>
    <div class="metric"><span>누적</span><span>128</span></div>
    <div class="stat"><span>저장</span><strong>987</strong></div>
    <div class="stats">${'<div class="metric"><span>사례</span><strong>25</strong></div>'.repeat(2)}</div>`);
  assert.deepEqual(inventory(pieces), ['cardGroup:bare×1', 'cardGroup:horizontal×1', 'cardGroup:surface×1',
    'itemList:check×1', 'itemList:numbered×1', 'itemList:plain×1', 'itemList:tagged×1',
    'metric:accent×1', 'metric:cards×1', 'metric:plain×1']);
});

test('별 한두 개도 척도 이름과 보이는 표식이 있으면 등급으로 읽고 즐겨찾기·장식은 제외한다', async () => {
  const star = '<i class="icon-star-fill"></i>';
  const pieces = await observe(`<style>.icon-star-fill::before {content:"★"}</style>
    <span class="star">${star}</span><span class="star">${star.repeat(2)}</span>
    <span class="star">${star.repeat(3)}</span><span aria-label="별점">★★</span>
    <span>★</span><span class="star"><i class="icon-star-fill" hidden></i></span>
    <button aria-label="즐겨찾기"><span class="star">${star}</span></button>
    <span class="stars"><button>★</button></span>`);
  assert.deepEqual(inventory(pieces), ['rating:stars×4']);
});

test('시간·평가·배지와 독립 도구의 표시 방식만 반환한다', async () => {
  const pieces = await observe(`<span>D-42</span><div class="countdown">01:20</div>
    <time class="count-down">18:22:04</time><span aria-label="남은 시간">2일 11:36:44</span>
    <div role="timer">05:17</div><div class="timer"><svg width="40" height="40"><circle cx="20" cy="20" r="12"/></svg>02:18</div>
    <span class="rating">4.9 / 5</span><span>★★★★☆</span>
    <span class="badge" style="background:blue">상태</span><span class="status-dot" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:red"></span>
    <div class="word-cloud">${[12, 14, 18, 16, 14].map(n => `<span style="font-size:${n}px">항목</span>`).join(' ')}</div>
    <div aria-label="좌석 배치" style="display:grid;grid-template-columns:repeat(4,32px)">${'<button>가</button>'.repeat(8)}</div>
    <div class="seat-map">${'<button class="block">A구역</button>'.repeat(3)}</div>
    <canvas width="80" height="80" aria-label="QR 코드"></canvas>
    <form aria-label="이자 계산기"><input type="number"><input type="number"><output>100</output></form>
    <div class="filters">${'<input type="radio" name="choice">선택'.repeat(2)}</div>
    <fieldset aria-label="필터">${'<input type="checkbox">선택'.repeat(2)}</fieldset>
    <nav class="pagination"><a href="/one">1</a><a href="/two">2</a></nav>
    <div aria-label="페이지 이동"><button>1</button><button>2</button></div>`);
  assert.deepEqual(inventory(pieces), ['badge:dot×1', 'badge:plain×1', 'calculator:plain×1', 'countdown:days×1',
    'countdown:dhms×1', 'countdown:hms×1', 'countdown:hm×1', 'filterGroup:multiple×1', 'filterGroup:single×1',
    'pagination:buttons×1', 'pagination:links×1', 'qrCode:plain×1', 'rating:score×1', 'rating:stars×1',
    'seatMap:blocks×1', 'seatMap:seats×1', 'timer:plain×1', 'timer:ring×1', 'wordCloud:plain×1']);
});

test('압축된 반복 표시와 CSS 막대를 인식하되 숨은 내용과 도표 레이어를 세지 않는다', async () => {
  const pieces = await observe(`<style>
    .days {display:grid;grid-template-columns:repeat(7,30px)}
    .labels span {background:#eee;border-radius:4px;padding:1px 6px;font-size:12px}
    .chart {display:flex;align-items:end;width:160px;height:72px}
    .bar {background:#acf;width:20px;margin:2px}
    </style>
    <div role="grid" class="calendar days">${Array.from({ length: 30 }, (_, i) => `<div role="gridcell">${i + 1}</div>`).join('')}</div>
    <div class="labels"><span>공개</span> <span>마감</span></div>
    <div class="countdown-list"><span class="countdown">06:45</span><span class="countdown">05:31</span></div>
    <div class="chart"><i class="bar" style="height:12px"></i><i class="bar" style="height:28px"></i><i class="bar" style="height:43px"></i></div>
    <div class="chart"><canvas width="120" height="64"></canvas></div>
    <div class="timer"><span aria-hidden="true">01:20</span><b style="opacity:0">00:40</b>예정</div>
    <nav aria-label="페이지 이동"><span aria-current="page">1</span><a href="">2</a></nav>
    <fieldset><legend>검색 조건</legend><input type="checkbox"><input type="checkbox"></fieldset>`);
  assert.deepEqual(inventory(pieces), ['badge:plain×2', 'calendar:month×1', 'chart:bar×1', 'countdown:hm×2',
    'filterGroup:multiple×1', 'pagination:links×1']);
});

test('노출된 실물 하나의 문서 좌표만 선택하고 주소·이름·표시값을 남기지 않는다', async () => {
  const sample = '<div class="countdown" id="private-name" aria-label="secret" style="width:144px;height:32px">22:58:19</div>';
  const html = `<style>body{margin:0}</style><div style="position:absolute;inset:0 0 auto;height:32px;background:white;z-index:2"></div>
    ${sample}<div hidden>${sample}</div><div aria-hidden="true">${sample}</div>
    <div style="opacity:0">${sample}</div><div style="height:0;overflow:hidden">${sample}</div>
    <div contenteditable>${sample}</div><a href="/secret">${sample}</a>
    <div style="position:absolute;top:1040px;left:10px;width:120px;overflow:hidden">${sample}${sample}</div>
    <div class="stats" style="width:100vw;height:100vh"><span>통계</span><b>33</b></div>`;
  const expected = { kind: 'countdown', variant: 'hms', count: 2 };
  assert.deepEqual(await observe(html), [expected]);
  assert.deepEqual(await observe(html, true), [{ ...expected, box: [10, 1040, 120, 32] }]);
});
