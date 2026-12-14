import test from 'node:test';
import assert from 'node:assert/strict';
import { compileScreen } from '../src/screen/screen-system.ts';
import { createReview } from '../src/screen/screen-review.ts';
import type { Snapshot } from '../src/screen/observe-screen.ts';
import { observed } from './fixtures/screen-evidence.ts';

const snapshot: Snapshot = {
  schema: 'screen-styles/1',
  viewport: [900, 600],
  groups: [],
  variants: [
    {
      role: 'button',
      count: 9,
      style: {
        color: 'rgb(255, 255, 255)',
        'background-color': 'rgb(201, 31, 105)',
        padding: '4px 12px 0px',
        'font-size': '15px',
        'font-weight': '500',
        'line-height': 'normal',
        'font-family': 'Arial',
        'border-radius': '50%',
      },
    },
    {
      role: 'link',
      count: 2,
      style: {
        color: 'rgb(0, 70, 170)',
        'border-color': 'rgb(255, 255, 255) rgb(0, 70, 170)',
        'font-size': '14.9px',
        'border-width': '1px 0px',
      },
    },
  ],
};
test('각 계열은 12단계이고 원본값은 단계 충돌·복합 속성에서도 손실되지 않는다', () => {
  const compiled = compileScreen(snapshot);
  const css = createReview(compiled).tokenCSS();
  const variables = new Map([...css.matchAll(/\s+([\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]));
  for (const scale of compiled.scales) {
    assert.equal(scale.steps.length, 12);
    assert.equal(new Set(scale.steps.map((t) => t.name)).size, 12);
    assert.ok(scale.steps.some((t) => t.observed));
    for (const step of scale.steps) assert.equal(variables.get(step.name), step.value);
  }
  for (const token of compiled.tokens) {
    const expanded = variables
      .get(token.name)!
      .replace(/var\(([^)]+)\)/g, (_, key: string) => variables.get(key)!);
    assert.equal(expanded, token.value);
  }
  assert.match(css, /--ui-size-1: var\(--scale-size-/);
  assert.match(css, /--ui-size-2: 14\.9px;/);
  assert.match(css, /--ui-leading-1: normal;/);
  assert.match(
    css,
    /--ui-inset-1: var\(--scale-inset-\d+\) var\(--scale-inset-\d+\) var\(--scale-inset-\d+\);/,
  );
});
test('승인 CSS는 사용한 계열만 전체 단계로 제공하고 미승인 링크의 파랑과 선 두께는 제외한다', () => {
  const behavior = observed();
  const data = {
    ...snapshot,
    captures: [{ run: behavior.run, source: behavior.source }],
    variants: [{ ...snapshot.variants[0], behavior }, snapshot.variants[1]],
  };
  const review = createReview(compileScreen(data));
  review.decide(0, 'approved');
  const css = review.approvedCSS();
  for (const family of ['neutral', 'pink', 'size', 'weight', 'inset', 'radius-percent']) {
    assert.equal(css.match(new RegExp(`--scale-${family}-\\d+:`, 'g'))?.length, 12, family);
  }
  assert.doesNotMatch(css, /--scale-(blue|stroke)-/);
  review.decide(0, 'rejected');
  assert.equal(review.approvedCSS(), '');
});
