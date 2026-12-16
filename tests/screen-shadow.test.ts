import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, type Browser, type Page } from 'playwright';
import { observeScreen, type Snapshot } from '../src/screen/observe-screen.ts';
import { transitionTargets, type TransitionTarget } from '../src/screen/transition-targets.ts';

let browser: Browser;
let page: Page;
before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ offline: true, viewport: { width: 800, height: 600 } });
});
after(async () => { await browser.close(); });

async function capture(labels = false, geometry = true) {
  return page.evaluate<{ snapshot: Snapshot; targets: TransitionTarget[] }>(`({
    snapshot: (${observeScreen.toString()})(${labels},${geometry}),
    targets: (${transitionTargets.toString()})()
  })`);
}

function occurrences(snapshot: Snapshot, role: string) {
  return snapshot.variants.reduce((sum, v) => sum + (v.role === role ? v.count : 0), 0);
}

test('중첩된 미리보기의 이름·부품·그룹을 같은 루트에서만 관찰한다', async () => {
  const panel = (name: string) => `<x-panel><template shadowrootmode="open">
    <span id="title">${name}</span><span id="purpose">카운트다운</span><span id="history">최근 3일</span>
    <nav><a href="#one" aria-labelledby="title">첫째</a><a href="#two" aria-labelledby="outside">둘째</a></nav>
    <div role="toolbar"><button>저장</button><button>삭제</button></div>
    <div aria-labelledby="purpose">10:20</div>
    <div style="display:flex;gap:2px" aria-labelledby="history">
      ${'<i style="width:8px;height:12px;background:green"></i>'.repeat(3)}
    </div>
  </template></x-panel>`;
  await page.setContent(`<!doctype html><span id="title">바깥</span><span id="outside">외부 이름</span>
    <span id="purpose">계산기</span><span id="history">평점</span>
    <section><button>접기</button><x-preview><template shadowrootmode="open">
      <span id="title">미리보기</span>${panel('과정')}${panel('학습')}
    </template></x-preview></section>`);
  const { snapshot } = await capture(true);
  assert.equal(occurrences(snapshot, 'button'), 5);
  assert.equal(occurrences(snapshot, 'link'), 4);
  assert.equal(occurrences(snapshot, 'statusHistoryBar'), 2);
  assert.equal(occurrences(snapshot, 'icon'), 0);
  assert.deepEqual(snapshot.groups.map(g => [g.kind, g.links?.map(l => l.label)]), [
    ['navigation', ['과정', '둘째']], ['navigation', ['학습', '둘째']],
  ]);
  assert.notEqual(snapshot.groups[0].family, snapshot.groups[1].family);
  assert.deepEqual(snapshot.pieces?.map(({ kind, variant, count }) => [kind, variant, count]), [['countdown', 'hm', 2]]);
  const plain = await capture(false, false);
  assert.deepEqual(plain.snapshot.pieces, [{ kind: 'countdown', variant: 'hm', count: 2 }]);
  assert.doesNotMatch(JSON.stringify(plain), /과정|학습|미리보기|외부 이름|첫째|둘째|10:20|#one|#two/);
});

test('슬롯에 그린 내용은 한 번만 세고 대체 내용·미배정 노드·숨은 호스트·닫힌 루트는 제외한다', async () => {
  const content = '<div><button>1개월</button><button>3개월</button></div><span class="timer">01:11</span>';
  const component = `<template shadowrootmode="open">${content}</template>`;
  await page.setContent(`<!doctype html><x-frame><template shadowrootmode="open">
      <slot name="body">${content}</slot><div aria-hidden="true"><slot name="hidden"></slot></div>
      <x-child><template shadowrootmode="open"><slot name="empty"><button>대체 동작</button></slot></template></x-child>
    </template><div slot="body">${content}</div><div slot="hidden">${content}</div>${content}</x-frame>
    <x-demo hidden>${component}</x-demo><x-demo aria-hidden="true">${component}</x-demo>
    <x-demo style="opacity:0">${component}</x-demo><x-demo><template shadowrootmode="closed">${content}</template></x-demo>`);
  const { snapshot, targets } = await capture();
  assert.equal(occurrences(snapshot, 'button'), 3);
  assert.deepEqual(snapshot.pieces?.map(p => [p.kind, p.count]), [['timer', 1]]);
  assert.deepEqual(targets.map(t => [t.kind, t.count]), [['period', 2]]);
  assert.deepEqual(snapshot.groups, []);
});

test('서로 다른 슬롯의 독립 동작과 그려지지 않은 호스트 문구를 증거로 합치지 않는다', async () => {
  await page.setContent(`<!doctype html>
    <x-actions style="display:block"><template shadowrootmode="open">
      <header><slot name="start"></slot></header><footer><slot name="end"></slot></footer>
    </template><button slot="start">1주</button><button slot="end">2주</button></x-actions>
    <x-caption class="countdown" style="display:block">05:10<template shadowrootmode="open">대기 중</template></x-caption>
    <x-meter role="progressbar" style="display:block">
      <template shadowrootmode="open"><x-paint><template shadowrootmode="open">
        <i style="display:block;width:20px;height:10px;background:blue"></i>
      </template></x-paint></template>
    </x-meter>`);
  const { snapshot, targets } = await capture();
  assert.deepEqual(targets, []);
  assert.deepEqual(snapshot.pieces ?? [], []);
  assert.equal(occurrences(snapshot, 'button'), 2);
  assert.equal(occurrences(snapshot, 'progress'), 1);
  assert.equal(occurrences(snapshot, 'icon'), 0);
  assert.deepEqual(snapshot.groups, []);
});

test('문서와 호스트 스크롤을 보존하고 슬롯과 중첩 루트의 잘린 문서 좌표만 남긴다', async () => {
  await page.setContent(`<!doctype html><style>body{margin:0;height:1800px}</style>
    <x-clip style="position:absolute;top:750px;left:35px;width:150px;height:82px;overflow:hidden;border:3px solid">
      <template shadowrootmode="open"><x-inner style="display:block;width:230px"><template shadowrootmode="open">
        <style>button,a{display:block;width:90px;height:30px;box-sizing:border-box}nav,div{display:flex;width:180px}</style>
        <div><button>6개월</button><button>12개월</button></div>
        <nav><a href="#start">시작</a><a href="#end">끝</a></nav>
        <div><button>1개월</button><button>3개월</button></div>
        <span class="timer" style="display:block;width:200px;height:34px">20:15</span>
        <div><button>2개월</button><button>4개월</button></div>
      </template></x-inner></template>
    </x-clip>
    <x-shelf style="position:absolute;top:900px;left:17px"><template shadowrootmode="open">
      <div style="height:18px;width:85px;overflow:hidden"><slot></slot></div>
    </template><span style="display:block;width:240px;height:25px" class="countdown">02:22</span></x-shelf>
    <x-below style="position:absolute;top:1550px"><template shadowrootmode="open"><div><button>1일</button><button>3일</button></div></template></x-below>`);
  await page.evaluate(() => {
    window.scrollTo(0, 620);
    const host = document.querySelector('x-clip')!;
    host.scrollTop = 34;
    host.scrollLeft = 10;
  });
  const { snapshot, targets } = await capture();
  assert.equal(occurrences(snapshot, 'button'), 4);
  assert.deepEqual(snapshot.groups.map(g => [g.kind, g.box, g.partBoxes]), [
    ['navigation', [38, 753, 150, 26], [[0, 0, 80, 26], [80, 0, 70, 26]]],
  ]);
  assert.deepEqual(snapshot.pieces?.map(p => [p.kind, p.box]), [
    ['countdown', [17, 900, 85, 18]], ['timer', [38, 809, 150, 26]],
  ]);
  assert.deepEqual(targets.map(t => [t.kind, t.count, t.box]), [['period', 2, [38, 779, 150, 30]]]);
  assert.equal(occurrences((await capture(false, false)).snapshot, 'button'), 4);
  assert.deepEqual(await page.evaluate(() => {
    const host = document.querySelector('x-clip')!;
    return [scrollY, host.scrollTop, host.scrollLeft];
  }), [620, 34, 10]);
});

test('루트 직속 전환 단서는 자체 범위로만 기록하고 내부 가림막 아래의 표시를 제외한다', async () => {
  await page.setContent(`<!doctype html><style>body{margin:0}</style>
    <span id="short">다른 이름</span><span id="long">문서</span>
    <x-root style="display:block;position:absolute;top:50px;left:20px;width:500px;height:300px">
      <template shadowrootmode="open">
        <style>button{display:block;float:left;width:70px;height:30px}table{clear:both}</style>
        <button aria-labelledby="short">A</button><button aria-labelledby="long">B</button>
        <span id="short">1주</span><span id="long">2주</span>
        <table><tr><th>분류</th><th>가격</th></tr><tr><td>가</td><td>100원</td></tr><tr><td>나</td><td>200원</td></tr></table>
        <div style="position:relative"><span class="countdown">D-42</span><div style="position:absolute;inset:0;background:white"></div></div>
      </template>
    </x-root>`);
  const { snapshot, targets } = await capture();
  assert.deepEqual(snapshot.pieces?.map(p => [p.kind, p.count]), [['table', 1]]);
  assert.deepEqual(targets.map(t => [t.kind, t.count]), [['comparison', 2], ['period', 2]]);
  assert.deepEqual(targets.find(t => t.kind === 'period')?.box, [20, 50, 140, 30]);
  assert.doesNotMatch(JSON.stringify(targets), /가격|100원|200원|1주|2주/);
});
