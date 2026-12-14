import test from 'node:test';
import assert from 'node:assert/strict';
import { auditDialog } from '../src/audit/dialog-audit.ts';

const closed = {
  state: 'closed',
  inside: null,
  opener: true,
  returnTarget: true,
  first: null,
  last: null,
  closeButton: null,
};
const first = {
  state: 'open',
  inside: true,
  opener: false,
  returnTarget: false,
  first: true,
  last: false,
  closeButton: false,
};
const last = { ...first, first: false, last: true, closeButton: true };
const middle = { ...first, first: false };
const opened = { action: 'open', key: 'Enter', before: closed, after: first };
const forward = { action: 'forward', key: 'Tab', before: last, after: first };
const backward = { action: 'backward', key: 'Shift+Tab', before: first, after: last };
const dismiss = { action: 'dismiss', key: 'Escape', before: first, after: closed };
type Step = { action: string; key: string; before: unknown; after: unknown };
function trace(...steps: Step[]) {
  const selectors: Record<string, string> = { opener: '#o', dialog: '#d', first: '#f', last: '#l' };
  return {
    schema: 'dialog-keys/1',
    scenario: '예시',
    browser: '테스트',
    viewport: [400, 800],
    selectors,
    steps,
  };
}

test('닫히고 열기 트리거가 아닌 다음 작업 요소로 복귀하는 명시적 계약', () => {
  const input = trace(opened, backward, forward, { ...dismiss, after: { ...closed, opener: false } });
  input.selectors.returnTo = '#next-task';
  assert.equal(auditDialog(input).status, 'observed');
});

test('중간 요소 간 이동만으로 순환했다고 보고하지 않는다', () => {
  const result = auditDialog(trace(opened, { ...forward, before: first, after: middle }, dismiss));
  assert.equal(result.status, 'incomplete');
  assert.equal(result.checks['tab-forward'].status, 'unobserved');
  assert.equal(result.checks['tab-backward'].status, 'unobserved');
});

test('내부 요소에서 빠져나온 반례는 나중에 확인한 경계 순환으로 사라지지 않는다', () => {
  const result = auditDialog(
    trace(opened, { ...forward, before: middle, after: { ...middle, inside: false } }, forward),
  );
  assert.deepEqual(result.checks['tab-forward'], { status: 'mismatch', steps: [2, 3] });
  assert.equal(result.status, 'mismatch');
});

test('초점이 내부에 있어도 마지막에서 첫 요소로 이동하지 않으면 불일치다', () => {
  const result = auditDialog(trace(opened, { ...forward, after: middle }));
  assert.equal(result.checks['tab-forward'].status, 'mismatch');
});

test('Escape 후 계속 열려 있으면 닫기 불일치이며 복귀는 미관찰이다', () => {
  const result = auditDialog(trace(opened, { ...dismiss, after: first }));
  assert.equal(result.checks['keyboard-dismiss'].status, 'mismatch');
  assert.equal(result.checks['focus-return'].status, 'unobserved');
});

test('닫힌 뒤 다른 요소에 초점이 있으면 불일치, 복귀 대상이 사라졌으면 미관찰', () => {
  for (const [returnTarget, expected] of [
    [false, 'mismatch'],
    [null, 'unobserved'],
  ]) {
    const result = auditDialog(
      trace(opened, { ...dismiss, after: { ...closed, opener: returnTarget, returnTarget } }),
    );
    assert.equal(result.checks['keyboard-dismiss'].status, 'observed');
    assert.equal(result.checks['focus-return'].status, expected);
  }
});

test('열림의 증거가 없으면 이후에 보이는 비슷한 dialog의 동작을 채택하지 않는다', () => {
  for (const after of [null, closed, { ...closed, state: 'unknown' }]) {
    const result = auditDialog(trace({ ...opened, after }, forward, backward, dismiss));
    assert.equal(result.status, 'incomplete');
    assert.ok(Object.values(result.checks).every((check) => check.status === 'unobserved'));
  }
});

test('명시적인 취소 버튼에 Space로 닫을 수 있으나 Escape로 대체 증명할 수 없다', () => {
  const input = trace(opened, { ...dismiss, key: ' ', before: last });
  input.selectors.closeButton = '#cancel';
  assert.equal(auditDialog(input).checks['keyboard-dismiss'].status, 'observed');
  input.steps[1].key = 'Escape';
  assert.throws(() => auditDialog(input), /잘못된 키/u);
});

test('관찰하지 않은 필드를 문자열로 채운 입력은 거부한다', () => {
  assert.throws(() => auditDialog(trace({ ...opened, after: { ...first, inside: 'false' } })), /inside/u);
});
