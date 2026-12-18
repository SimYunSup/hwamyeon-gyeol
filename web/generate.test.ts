import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { publicUrl, studyPage } from './generate.ts';
import { reportView } from './requests.ts';

test('신청 주소는 공개 HTTPS 절대 주소로 정규화한다', () => {
  assert.equal(publicUrl('HTTPS://SHOP.Example.org:443'), 'https://shop.example.org/');
  assert.equal(publicUrl('https://example.org/목록/../공연'), 'https://example.org/%EA%B3%B5%EC%97%B0');
  assert.equal(publicUrl('https://한글.kr/'), 'https://xn--bj0bj06e.kr/');
  for (const url of [
    'http://shop.example.org/', '//shop.example.org/', 'https:shop.example.org', 'file:///private',
    'https://shop.example.org:8443/', 'https://user:pass@example.org/', 'https://@example.org/',
    'https://example.org/?token=private', 'https://example.org/?', 'https://example.org/#',
    'https://example.org/#profile', 'https://example.org\\@localhost/', 'https://exam\nple.org/',
    'https://localhost/', 'https://x.localhost/', 'https://printer.local/', 'https://router.home.arpa/',
    'https://metadata.google.internal/', 'https://intranet/', 'https://127.0.0.1.nip.io/',
    'https://127.1/', 'https://0177.0.0.1/', 'https://0x7f000001/', 'https://2130706433/',
    'https://%31%32%37.0.0.1/', 'https://127.0.0.1./', 'https://169.254.169.254/', 'https://8.8.8.8/',
    'https://[::1]/', 'https://[::ffff:10.0.0.1]/', 'https://[2606:4700:4700::1111]/',
  ]) assert.throws(() => publicUrl(url), /공개 HTTPS/, url);
});

test('실제 브라우저에서 관찰한 역할·색·척도·전환 대상만 반환한다', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, javaScriptEnabled: false, offline: true });
  await page.setContent(`<!doctype html><style>
    button { color: rgb(7, 19, 53); background: #abcdef; border: none; height: 44px;
             font: 600 17px/24px '비공개폰트'; padding: 4px 12px; border-radius: 8px; }
    .other { height: 32px; color: rgba(20, 40, 60, .5); font-size: 12px }
  </style>
  <div><button>1개월</button><button>3개월</button></div>
  <button class="other" aria-label="홍길동">민감한본문</button>
  <input value="name@example.org"><a href="https://example.org/private">비공개링크</a>
  <img width="30" height="30" alt="비공개그림" src="data:image/svg+xml,%3Csvg/%3E">
  <button hidden>별도기록</button>`);
  const study = await studyPage(page);
  assert.deepEqual(study.viewport, [800, 600]);
  assert.deepEqual(study.roles[0], { role: 'button', count: 3, styles: 2 });
  assert.ok(study.colors.some(({ value, count }) => value === 'rgb(171, 205, 239)' && count === 3));
  assert.ok(study.colors.some(({ value, count }) => value === 'rgba(20, 40, 60, 0.5)' && count === 1));
  assert.ok(!study.colors.some(({ value }) => value === 'rgba(0, 0, 0, 0)'));
  assert.ok(study.scales.find(({ title }) => title === '글자 크기')?.values.includes('17px'));
  assert.deepEqual(study.scales.find(({ title }) => title === '모서리')?.values, ['8px']);
  await page.setContent(reportView(study));
  const radius=page.locator('dl>div').filter({has:page.locator('dt',{hasText:'모서리'})});
  assert.equal(await radius.locator('.study-step').count(),12);
  assert.deepEqual(await radius.locator('.observed code').allTextContents(),['8px']);
  assert.equal(await page.locator('.study-step.observed[title="rgb(171, 205, 239)"]').count(),1);
  assert.deepEqual(study.targets, [{ kind: 'period', count: 2, minHeight: 44, fontSize: 17 }]);
  assert.doesNotMatch(JSON.stringify(study), /홍길동|개월|비공개|별도기록|민감한본문|example\.org|https:|data:|svg|\/private/);
});

test('공개 보고서는 단색 이력·측정·진행 막대를 따로 세고 날짜·이름·값은 내보내지 않는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(`<style>
    .bar { display:flex; gap:2px; width:180px }
    .bar > * { height:12px; flex:1; background:teal }
  </style>
  <span role="group" class="bar" tabindex="0" aria-label="비공개 최근 30일 — 화살표로 날짜 이동">
    ${'<i title="2026-12-12"></i>'.repeat(30)}
  </span>
  <div role="img" aria-labelledby="name" class="bar">${'<span></span>'.repeat(7)}</div>
  <h2 id="name">Private uptime last 7 days</h2>
  <meter value="0.3827" aria-label="secret@example.org"></meter>
  <div role="meter" aria-valuenow="72.18" aria-valuetext="민감한 정보" style="height:10px"></div>
  <progress value="0.3321"></progress><div role="progressbar" style="height:10px"></div>`);
  const study = await studyPage(page);
  const report = reportView(study);
  for (const [role, label] of [['statusHistoryBar', '상태 이력 막대'], ['meter', '측정 막대'], ['progress', '진행 막대']]) {
    assert.equal(study.roles.find(item => item.role === role)?.count, 2);
    assert.ok(report.includes(`<th scope="row">${label}</th><td>2</td>`));
  }
  assert.ok(!study.roles.some(item => ['icon', 'group', 'link'].includes(item.role)));
  assert.ok(study.colors.some(item => item.value === 'rgb(0, 128, 128)' && item.count === 2));
  assert.doesNotMatch(JSON.stringify(study) + report, /비공개|화살표|Private|secret@|민감한|2026-12-12|0\.3827|72\.18|0\.3321/);
});

test('공개 분석에는 관찰한 표의 변형과 개수만 포함하고 캡처·행 내용은 남기지 않는다', async t => {
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,javaScriptEnabled:false});
  await page.setContent(`<style>tr:nth-child(even){background:#eee}</style>
    <table><tr><th>개인 식별자</th><th>값</th></tr>
    ${'<tr><td>비공개 주문</td><td>6419054</td></tr>'.repeat(4)}</table>`);
  const study=await studyPage(page);
  assert.deepEqual(study.pieces,[{kind:'table',variant:'striped',count:1}]);
  const html=reportView(study);
  assert.ok(html.includes('표</th><td>줄무늬</td><td>1'));
  assert.doesNotMatch(JSON.stringify(study)+html,/비공개 주문|개인 식별자|6419054|data:image/);
});

test('선택 지도·체크 카드·아바타와 두 종류의 메뉴를 구별하되 원문과 좌표는 공개하지 않는다',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,javaScriptEnabled:false});
  await page.setContent(`<nav><a href="#one">처음</a><a href="#two">두번째</a></nav>
    <nav><button aria-expanded="false" aria-controls="links">비공개 메뉴</button>
      <ul id="links" hidden><li><a href="#secret">비공개 항목</a></li></ul></nav>
    <img width="80" height="80" alt="비공개 기사 사진" src="data:image/svg+xml,%3Csvg/%3E">
    <img width="80" height="80" style="border-radius:50%" alt="도서 표지" src="data:image/svg+xml,%3Csvg/%3E">
    <label style="display:block" class="card"><input type="checkbox" checked><b>비공개 제목</b><span>곡별 조건</span></label>
    <svg role="radiogroup" aria-label="지역 선택" width="164" height="60">
      <rect role="radio" x="0" width="60" height="60" aria-label="비공개 지역1" aria-checked="true"/>
      <rect role="radio" x="79" width="60" height="60" aria-label="비공개 지역2" aria-checked="false"/>
    </svg>`);
  const study=await studyPage(page);
  assert.deepEqual(study.navigation,{included:1,excluded:1});
  assert.deepEqual(study.pieces?.map(p=>[p.kind,p.variant,p.count]).sort(),[
    ['avatar','portrait',1],['cardCheckbox','checked',1],['regionMap','regions',1],
  ]);
  const html=reportView(study);
  assert.match(html,/아바타.*프로필/);assert.match(html,/체크 카드.*선택/);assert.match(html,/지역 선택 지도.*조작 영역/);
  assert.match(html,/내비게이션.*1곳은 하위 링크.*1곳은 하위 목록/);
  assert.doesNotMatch(JSON.stringify(study)+html,/비공개|곡별 조건|#secret|data:image|aria-checked|\"box\"/);
});

test('페이지가 브라우저 API를 변조해도 공개 값에 임의 문자열을 넣을 수 없다', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(`<p>비공개 본문</p><script>
    const read = CSSStyleDeclaration.prototype.getPropertyValue;
    CSSStyleDeclaration.prototype.getPropertyValue = function (name) {
      if (name === 'color') return 'rgb(1, 2, 3);url(https://example.org/private)';
      if (name === 'background-color') return 'rgb(400, 200, 0)';
      if (name === 'font-size') return '사용자이름';
      return read.call(this, name);
    };
  </script>`);
  const study = await studyPage(page);
  assert.deepEqual(study.roles, [{ role: 'text', count: 1, styles: 1 }]);
  assert.deepEqual(study.colors, []);
  assert.doesNotMatch(JSON.stringify(study), /사용자이름|example\.org|비공개|글자 크기/);
});
