import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { observeScreen } from '../src/screen/observe-screen.ts';

test('나란히 놓인 독립 동작은 버튼으로 남기고 같은 대상을 제어하는 도구만 묶는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(`<style>button{height:44px;min-width:80px}</style>
    <div><button aria-pressed="false">보고싶어</button><button>예매</button></div>
    <div><button aria-pressed="false">보고싶어</button><button>예매</button></div>
    <div><button aria-pressed="false">찜</button><button aria-pressed="false">좋아요</button></div>
    <div role="toolbar"><button aria-controls="photos">이전</button><button aria-controls="photos">다음</button></div>
    <div id="photos">사진</div>`);
  const snapshot = await page.evaluate(observeScreen, false);
  assert.equal(snapshot.variants.filter(v => v.role === 'button').reduce((n, v) => n + v.count, 0), 8);
  assert.equal(snapshot.groups.filter(g => g.kind === 'toolbar').reduce((n, g) => n + g.count, 0), 1);
});
