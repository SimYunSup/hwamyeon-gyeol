#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

type Check = { status: 'unobserved' | 'observed' | 'mismatch'; steps: number[] };
const observationFields = ['inside', 'opener', 'first', 'last', 'closeButton', 'returnTarget'] as const;
type Snapshot = { state: 'open' | 'closed' | 'unknown' } & Record<
  (typeof observationFields)[number],
  boolean | null
>;
const keys = { open: ['Enter', ' '], forward: ['Tab'], backward: ['Shift+Tab'] };
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const string = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
function requireThat(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function validateSnapshot(sample: unknown): asserts sample is Snapshot {
  requireThat(
    record(sample) && (sample.state === 'open' || sample.state === 'closed' || sample.state === 'unknown'),
    '잘못된 dialog 상태',
  );
  for (const field of observationFields) {
    requireThat(
      typeof sample[field] === 'boolean' || sample[field] === null,
      `잘못된 ${field} 관찰값 (미관찰은 null)`,
    );
  }
  requireThat(
    sample.state === 'open' || sample.inside === null,
    '닫혔거나 불명확한 dialog의 내부 초점은 판정할 수 없습니다.',
  );
}

function viewport(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0)
  );
}

export function auditDialog(trace: unknown) {
  requireThat(
    record(trace) && trace.schema === 'dialog-keys/1' && string(trace.scenario) && string(trace.browser),
    'dialog-keys/1 관찰 기록이 필요합니다.',
  );
  requireThat(viewport(trace.viewport), '잘못된 viewport');
  const { selectors, steps } = trace;
  requireThat(
    record(selectors) && string(selectors.opener) && string(selectors.dialog) && Array.isArray(steps),
    '선택자와 steps 배열이 필요합니다.',
  );
  for (const field of ['first', 'last', 'closeButton', 'returnTo']) {
    requireThat(selectors[field] === undefined || string(selectors[field]), `잘못된 ${field} 선택자`);
  }
  const check = (): Check => ({ status: 'unobserved', steps: [] });
  const checks = {
    entry: check(),
    'tab-forward': check(),
    'tab-backward': check(),
    'keyboard-dismiss': check(),
    'focus-return': check(),
  };
  function finding(id: keyof typeof checks, index: number, value: boolean | null) {
    if (value === null) return;
    const check = checks[id];
    check.steps.push(index + 1);
    if (check.status !== 'mismatch') check.status = value ? 'observed' : 'mismatch';
  }
  const dismissKeys = selectors.closeButton ? keys.open : ['Escape'];
  let opened = false;
  const actions = { ...keys, dismiss: dismissKeys };
  const isAction = (value: unknown): value is keyof typeof actions =>
    typeof value === 'string' && Object.hasOwn(actions, value);
  const observations: unknown[] = steps;
  for (const [index, step] of observations.entries()) {
    const invalidKey = `잘못된 키 또는 열기 순서: ${index + 1}`;
    requireThat(record(step), invalidKey);
    const { action, key, before, after } = step;
    requireThat(
      isAction(action) &&
        typeof key === 'string' &&
        actions[action].includes(key) &&
        (index === 0) === (action === 'open'),
      invalidKey,
    );
    validateSnapshot(before);
    if (after !== null) validateSnapshot(after);
    if (action === 'open') {
      requireThat(
        before.opener === true && before.state === 'closed',
        '닫힌 상태에서 열기 트리거에 초점을 두고 시작해야 합니다.',
      );
      if (after?.state === 'open') {
        opened = true;
        finding('entry', index, after.inside);
      }
      continue;
    }
    requireThat(before.state === 'open', `열린 dialog의 동작이 아닙니다: ${index + 1}`);
    if (action === 'dismiss') {
      requireThat(
        index === steps.length - 1 &&
          before.inside === true &&
          (!selectors.closeButton || before.closeButton === true),
        '지정한 닫기 동작은 내부에서 마지막 단계로 관찰해야 합니다.',
      );
      if (!opened || !after || after.state === 'unknown') continue;
      const closed = after.state === 'closed';
      finding('keyboard-dismiss', index, closed);
      if (closed) finding('focus-return', index, after.returnTarget);
    } else if (opened && before.inside === true && after && after.state !== 'unknown') {
      const from = action === 'forward' ? 'last' : 'first';
      const to = action === 'forward' ? 'first' : 'last';
      const id = `tab-${action}` as const;
      if (after.state === 'closed' || after.inside === false) finding(id, index, false);
      else if (selectors[from] && selectors[to] && before[from] === true && after.inside === true)
        finding(id, index, after[to]);
    }
  }
  const statuses = Object.values(checks).map((check) => check.status);
  const status = statuses.includes('mismatch')
    ? 'mismatch'
    : statuses.includes('unobserved')
      ? 'incomplete'
      : 'observed';
  return {
    schema: 'dialog-audit/1',
    scenario: trace.scenario,
    browser: trace.browser,
    viewport: trace.viewport,
    status,
    checks,
  } as const;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [path, ...extra] = process.argv.slice(2);
    requireThat(path && !extra.length, '사용법: node src/audit/dialog-audit.ts trace.json');
    const bytes = readFileSync(path);
    const result = auditDialog(JSON.parse(bytes.toString('utf8')));
    console.log(
      JSON.stringify({ ...result, traceSha256: createHash('sha256').update(bytes).digest('hex') }, null, 2),
    );
    process.exitCode = { observed: 0, mismatch: 1, incomplete: 3 }[result.status];
  } catch (error) {
    console.error(`dialog-audit: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
