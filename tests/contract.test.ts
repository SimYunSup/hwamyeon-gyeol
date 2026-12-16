import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRules } from '../src/cli/contract.ts';
const rule = {
  id: 'freeze',
  state: 'draft',
  level: 'MUST',
  files: ['src/old.css'],
  rationale: 'Changes belong in the replacement theme.',
};
for (const state of ['draft', 'approved', 'enforced'])
  for (const level of ['MUST', 'SHOULD']) {
    test(`${state} ${level}: 경고와 차단을 구분한다`, () => {
      const item = {
        ...rule,
        state,
        level,
        ...(state !== 'draft' && { approvedBy: 'design review' }),
        ...(state === 'enforced' && { enforcedBy: 'release engineering' }),
      };
      const { errors, warnings } = evaluateRules([item], rule.files);
      assert.equal(errors.length, Number(state === 'enforced' && level === 'MUST'));
      assert.equal(
        warnings.length,
        Number(state === 'approved' || (state === 'enforced' && level === 'SHOULD')),
      );
      for (const finding of [...errors, ...warnings])
        for (const value of [rule.id, rule.rationale, rule.files[0]]) assert(finding.includes(value));
    });
  }
test('규칙은 대소문자를 포함해 경로 전체가 일치해야 적용한다', () => {
  assert.deepEqual(
    evaluateRules(
      [{ ...rule, state: 'approved', approvedBy: 'reviewer' }],
      ['SRC/old.css', 'src/old.css.map', 'old.css'],
    ),
    { errors: [], warnings: [] },
  );
});
test('변경이 없어도 규칙과 승인 정보를 검사한다', () => {
  for (const rules of [null, {}, [false], [rule, rule]]) assert.throws(() => evaluateRules(rules, []));
  for (const change of [
    { rationale: ' ' },
    { id: [] },
    { state: [] },
    { level: 'must' },
    { approver: 'typo' },
    { state: 'approved' },
    { state: 'enforced', approvedBy: 'reviewer' },
    { state: 'enforced', enforcedBy: 'lead' },
    { state: 'approved', approvedBy: true },
    { state: 'enforced', approvedBy: 'ok', enforcedBy: ' ' },
  ])
    assert.throws(() => evaluateRules([{ ...rule, ...change }], []));
});
test('잘못된 경로와 중복을 거절한다', () => {
  for (const files of [
    [],
    'x',
    [null],
    [''],
    ['src/*.css'],
    ['/root'],
    ['C:/root'],
    ['C:rel'],
    ['../outside'],
    ['src/./x'],
    ['src//x'],
    ['src/'],
    ['src\\x'],
    ['x', 'x'],
  ])
    assert.throws(() => evaluateRules([{ ...rule, files }], []));
});
