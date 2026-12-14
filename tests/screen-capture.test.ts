import test from 'node:test';
import assert from 'node:assert/strict';
import type { Snapshot } from '../src/screen/observe-screen.ts';
import { compileScreen } from '../src/screen/screen-system.ts';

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

test('외부 이미지 URL을 검토 HTML에서 자동으로 불러오지 않는다', () => {
  assert.throws(
    () => compileScreen({ ...base, groups: [{ ...group, image: 'https://example.org/private' }] }),
    /WebP/,
  );
});
