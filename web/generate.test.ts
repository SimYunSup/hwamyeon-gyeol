import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { publicUrl, studyPage } from './generate.ts';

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
  assert.deepEqual(study.targets, [{ kind: 'period', count: 2, minHeight: 44, fontSize: 17 }]);
  assert.doesNotMatch(JSON.stringify(study), /홍길동|개월|비공개|별도기록|민감한본문|example\.org|https:|data:|svg|\/private/);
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
