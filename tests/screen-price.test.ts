import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, type Browser, type Page } from 'playwright';
import { observeScreen, type Snapshot } from '../src/screen/observe-screen.ts';
import { capturePage } from '../src/screen/capture-screen.ts';
import { componentInventory } from '../src/screen/screen-inventory.ts';

let browser: Browser;
let page: Page;
before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ offline: true, viewport: { width: 900, height: 680 } });
});
after(async () => { await browser.close(); });

async function prices(html: string) {
  await page.setContent(`<!doctype html><meta charset="utf-8">${html}`);
  const snapshot = await page.evaluate<Snapshot>(`(${observeScreen.toString()})()`);
  return snapshot.pieces?.filter(piece => piece.kind === 'price') ?? [];
}

test('가격은 같은 상품의 정가와 판매가, 실제로 표시된 할인율과 할인액을 구분한다', async () => {
  const pieces = await prices(`
    <a href="/detail"><span itemprop="price">₩12,000</span></a>
    <p>정가 13,000원</p>
    <div class="price"><span>전자책정가 25,000원</span> 판매가 25,000원</div>
    <div class="price"><span class="originalPrice">20,000원</span><b>18,000원</b></div>
    <p><span>정가: 12,500원</span><strong>판매가: 10,000원</strong></p>
    <p><strong>16,650원</strong><del>18,500원</del><small>10% 할인</small></p>
    <div class="price"><span style="text-decoration:line-through">24,000원</span>
      <strong>18,000<small>원</small></strong> 할인액 6,000원</div>
    <div class="price"><span>판매가 <b>18,000</b>원</span><span>정가 <s>20,000원</s></span>
      <span>10% · 2,000원 할인</span></div>`);
  assert.deepEqual(pieces, [
    { kind: 'price', variant: 'plain', count: 3 },
    { kind: 'price', variant: 'discounted', count: 2 },
    { kind: 'price', variant: 'percent', count: 1 },
    { kind: 'price', variant: 'amount', count: 1 },
    { kind: 'price', variant: 'percentAmount', count: 1 },
  ]);
});

test('조건부 금액, 비교 대상이 다른 가격과 계산이 맞지 않는 혜택을 즉시 할인으로 기록하지 않는다', async () => {
  const rows = ['카드최대혜택가', '회원가', '쿠폰 적용가', '90일 대여료', '무이자 할부', '적립액', '마일리지', '최저가'];
  const pieces = await prices(`
    ${rows.map(label => `<div class="price"><del>20,000원</del> ${label} 18,000원 10%</div>`).join('')}
    <div class="price"><s>20,000원</s><b class="member-price">18,000원</b>10%</div>
    <p>쿠폰가 <span class="price"><s>20,000원</s>18,000원 10%</span></p>
    <div class="rental"><span class="price"><s>20,000원</s>18,000원</span></div>
    <div class="price">종이책 정가 20,000원 전자책 판매가 18,000원</div>
    <div class="price">정가 20,000원 ~ 18,000원</div>
    <div class="price">20,000원 18,000원</div>
    <div class="price">정가 18,000원 판매가 20,000원</div>
    <div class="price">정가 20,000원 판매가 18,000원 (30% 할인)</div>
    <div class="price">정가 20,000원 판매가 18,000원 (3,000원 할인)</div>
    <div class="price">할인액 2,000원</div>
    <div class="price">20,000원부터</div>`);
  assert.deepEqual(pieces, []);
});

test('자기 루트의 보이는 가격만 세고 독립된 가격 영역을 원본 좌표에서 잘라 낸다', async () => {
  await page.setContent(`<!doctype html><style>body{margin:0}</style>
    <article class="price-page" style="height:650px">
      <h1>도서 상세</h1><button>장바구니</button>
      <div hidden class="price">정가 30,000원 판매가 27,000원</div>
      <div contenteditable class="price">정가 30,000원 판매가 27,000원</div>
      <x-offer><template shadowrootmode="open">
        <div class="price" style="position:absolute;left:32px;top:120px;width:210px;height:42px">
          <s>20,000원</s><strong class="sale-price">18,000원</strong>
          <span aria-hidden="true">10%</span><span style="display:none">2,000원 할인</span>
        </div>
      </template></x-offer>
    </article>`);
  const snapshot = await capturePage(page);
  const row = componentInventory(snapshot).find(row => row.kind === 'price');
  assert.ok(row);
  assert.deepEqual(row.examples.map(({ variant, count, box }) => ({ variant, count, box })), [
    { variant: 'discounted', count: 1, box: [32, 120, 210, 42] },
  ]);
  assert.match(snapshot.pieces![row.examples[0].id].image!, /^data:image\/webp;base64,/);
});
