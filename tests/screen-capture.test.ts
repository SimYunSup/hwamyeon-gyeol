import test from 'node:test';
import assert from 'node:assert/strict';
import type { Snapshot } from '../src/screen/observe-screen.ts';
import { combineScreens, compileScreen } from '../src/screen/screen-system.ts';
import { chromium } from 'playwright';
import { capturePage } from '../src/screen/capture-screen.ts';
import { currentSystem } from '../src/screen/screen-baseline.ts';

test('전체 화면의 가격 비교·조건 문단·기간·추천 탐색을 부품 승인과 분리한다', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await p.setContent(`<table><tr><td>구매</td><td>14,000원</td></tr><tr><td>대여</td><td>7,000원</td></tr></table>
    <p style="width:220px">지난달에 30만원 이상 사용한 경우에만 최대 1만원까지 청구 할인 혜택을 받을 수 있습니다.</p>
    <div><button>1개월</button><button>3개월</button></div>
    <section><div><button aria-label="이전">‹</button><button aria-label="다음">›</button></div>
    <a href="/1"><img width="60" height="60" alt="가"></a><a href="/2"><img width="60" height="60" alt="나"></a></section>
    <div hidden><button>6개월</button><button>12개월</button></div>
    <div><button>등록</button><button>삭제</button></div>`);
  const snapshot = await capturePage(p);
  const targets = snapshot.transitionTargets!;
  assert.deepEqual(targets.map((x) => x.kind).sort(), ['carousel', 'comparison', 'period', 'terms']);
  assert(!JSON.stringify(targets).includes('청구'));
  const combined = combineScreens([
    { name: '원본', snapshot: base },
    { name: '상세', snapshot },
  ]);
  assert.ok(combined.transitionTargets!.every((x) => x.screen === 1));
  assert.throws(
    () => compileScreen({ ...snapshot, transitionTargets: [{ ...targets[0], count: 0 }] }),
    /전환 검토/,
  );
});

const base: Snapshot = {
  schema: 'screen-styles/1',
  viewport: [800, 600],
  variants: [
    { role: 'image', style: { color: 'red' }, count: 1 },
    { role: 'link', style: { color: 'blue' }, count: 1 },
  ],
  groups: [],
};
const group: Snapshot['groups'][number] = {
  parts: [0, 1],
  family: 1,
  kind: 'card',
  align: 'left',
  count: 1,
  box: [235, 100, 220, 70],
};

test('한 화면에서만 본 입력도 포함하고 이미지로부터 별점이나 캐러셀을 추측하지 않는다', () => {
  const single = currentSystem({
    ...base,
    screens: ['목록', '상세'],
    variants: [
      {...base.variants[0], screen:0, count:5},
      {...base.variants[1], screen:0},
      {...base.variants[1], screen:1},
      {role:'input', style:{}, count:1, screen:1},
    ],
  }, [], new Map());
  assert.deepEqual({...single.sources}, {Link:['목록','상세'], 'Text input':['상세']});
  const empty = currentSystem({...base, variants:[base.variants[0]]}, [], new Map());
  assert.deepEqual(Object.keys(empty.sources), []);
});

test('같은 크기의 서로 다른 이미지와 숨김 장식도 시각 캡처에서 보존하되 원본 주소는 저장하지 않는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true});
  const icon = (color:string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="10" fill="${color}"/></svg>`)}`;
  await page.setContent(`<div aria-hidden="true"><img src="${icon('red')}"><img src="${icon('red')}"><img src="${icon('gray')}"></div>`);
  const snapshot = await capturePage(page);
  const images = snapshot.variants.filter(v => v.role === 'image');
  assert.deepEqual(images.map(v => v.count), [2,1]);
  assert.ok(images.every(v => v.image));
  assert.notEqual(images[0].image, images[1].image);
  assert.doesNotMatch(JSON.stringify(snapshot), /data:image\/svg/);
});

test('페이지마다 같은 위치에 있는 로고와 연결 링크는 공통 부품의 사용 근거가 아니다',()=>{
  const report=currentSystem({...base,screens:['목록','상세'],variants:[
    ...[0,1].flatMap(screen=>base.variants.map(v=>({...v,screen,contextOnly:true as const}))),
    {...base.variants[1],screen:1},
  ]},[],new Map());
  assert.deepEqual(report.repeated,[]);
  assert.deepEqual(report.singleSource.map(row=>row.role),['link']);
  assert.deepEqual(report.sources.Link,['상세']);
});

test('한 출처의 재촬영과 다른 아이콘은 구별하고 사진과 탐색 래퍼는 부품으로 나열하지 않는다', () => {
  const report = currentSystem({
    ...base,
    screens: ['첫 화면', '다시 촬영', '상세'],
    captures: ['list', 'list', 'detail'].map((source) => ({ run: 'one', source })),
    variants: [
      { ...base.variants[0], screen: 0, image: 'cover' },
      { ...base.variants[0], screen: 2, image: 'cover' },
      { ...base.variants[0], screen: 2, image: 'poster' },
      { ...base.variants[1], screen: 2, role: 'navigation' },
      { ...base.variants[0], screen: 0, role: 'icon', image: 'filled' },
      { ...base.variants[0], screen: 1, role: 'icon', image: 'filled' },
      { ...base.variants[0], screen: 2, role: 'icon', image: 'empty' },
      { ...base.variants[1], screen: 2, role: 'dialog' },
    ],
  }, [], new Map([['icon', '아이콘'], ['dialog', '대화상자']]));
  assert.deepEqual(report.repeated, []);
  assert.deepEqual(report.singleSource.map((row) => [row.title, row.screens]), [
    ['아이콘', ['첫 화면', '다시 촬영']],
    ['아이콘', ['상세']],
    ['대화상자', ['상세']],
  ]);
});

test('그림 단위의 첫 표본을 복제하지 않고 상태와 설명이 함께 있는 원본 영역을 보존한다', () => {
  const report = currentSystem({
    ...base,
    variants: [
      { ...base.variants[0], image: 'filled', count: 2 },
      { ...base.variants[0], image: 'empty' },
      { ...base.variants[1], role: 'label' },
    ],
    groups: [{
      ...group, parts: [0, 0, 1, 2], image: 'original',
      partBoxes: [[10, 5, 21, 20], [30, 5, 21, 20], [50, 5, 21, 20], [10, 28, 61, 16]],
    }],
  }, [], new Map());
  assert.deepEqual(report.visualGroups, [{
    id: 0, screen: 0, image: 'original', box: group.box,
    strips: [{ start: 0, count: 3, crop: [10, 5, 61, 39] }],
  }]);
  assert.deepEqual(report.singleSource[0].screens, ['단일 화면']);
});

test('화면 상대 좌표를 조각 상대 좌표로 잘못 사용하거나 요소를 빼면 거부한다', () => {
  for (const partBoxes of [
    [
      [235, 100, 30, 20],
      [60, 10, 90, 20],
    ],
    [[0, 0, 30, 20]],
  ] as const) {
    const parts = partBoxes.map(([x, y, w, h]): [number, number, number, number] => [x, y, w, h]);
    assert.throws(() => compileScreen({ ...base, groups: [{ ...group, partBoxes: parts }] }), /좌표/);
  }
});

test('인코딩이 손상된 따옴표 안 글꼴 이름은 보존하고 선언 경계는 허용하지 않는다', () => {
  const snapshot = structuredClone(base);
  const style = snapshot.variants[0].style;
  for (const family of ['"맑�?? 고딕", sans-serif', 'NanumGothicBold, "ë‚˜ëˆ”ê³ ë”•", ng, sans-serif']) {
    style['font-family'] = family;
    assert.ok(compileScreen(snapshot).tokens.some((t) => t.value === family));
  }
  for (const invalid of ['"글꼴; color: red"', '"문자•</style>"', '"이름\u2028줄바꿈"', '글꼴•']) {
    style['font-family'] = invalid;
    assert.throws(() => compileScreen(snapshot), /스타일/);
  }
});

test('외부 이미지 URL을 검토 HTML에서 자동으로 불러오지 않는다', () => {
  assert.throws(
    () => compileScreen({ ...base, groups: [{ ...group, image: 'https://example.org/private' }] }),
    /WebP/,
  );
});
