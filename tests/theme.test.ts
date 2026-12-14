import test from 'node:test';
import assert from 'node:assert/strict';
import { createTheme } from '../system/theme.ts';

function light(hex: string) {
  const linear = [1, 3, 5].map((offset) => {
    const v = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.05 + linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

test('밝은 색과 대비 경계에서도 내보낸 버튼과 보조 레이블이 읽힌다', () => {
  for (const color of ['#ffffff', '#000000', '#767676', '#777777', '#ffcc00', '#00ff00', '#ff00ff']) {
    const { css } = createTheme(color);
    const values = new Map(
      [...css.matchAll(/--ds-([a-z-]+):\s*(#[\da-f]{6});/gi)].map((m) => [m[1], light(m[2])]),
    );
    for (const state of ['brand', 'hover', 'pressed']) {
      const ratio = values.get(state)! / values.get('on-' + state)!;
      assert.ok(Math.max(ratio, 1 / ratio) >= 4.5, `${color}: ${state}`);
    }
    assert.ok(values.get('subtle')! / values.get('accent-ink')! >= 4.5, color);
  }
});

test('정상 배경과 오버 배경의 명도가 경계를 넘으면 글자색도 따로 정한다', () => {
  const { tokens } = createTheme('#888888');
  assert.equal(tokens['--ds-on-brand'], '#000000');
  assert.equal(tokens['--ds-on-hover'], '#FFFFFF');
});

test('불완전한 HEX나 임의 CSS는 내보내지 않는다', () => {
  for (const value of ['#fff', '#ffffff00', 'yellow', '#abcdef; color:red']) {
    assert.throws(() => createTheme(value), TypeError);
  }
});
