import { createHash } from 'node:crypto';
import type { Outcome } from './behavior-replay.ts';

// Only a known role and its exact accessible name can address a demo control.
// Feedback never supplies a selector, script, module path or URL to run.
const roles = ['button', 'checkbox', 'radio', 'switch', 'tab', 'tabpanel', 'slider', 'spinbutton',
  'textbox', 'combobox', 'option', 'status', 'alert', 'dialog', 'group', 'link', 'text'] as const;
export type CheckTarget = { role: (typeof roles)[number]; name: string };
export type CheckAction =
  | { kind: 'fill'; target: CheckTarget; value: string }
  | { kind: 'click'; target: CheckTarget }
  | { kind: 'press'; key: string; target?: CheckTarget };
const properties = ['value', 'text', 'description', 'visible', 'focused', 'checked', 'selected', 'pressed',
  'expanded', 'disabled', 'invalid', 'valid'] as const;
export type CheckAssertion = {
  target: CheckTarget;
  property: (typeof properties)[number];
  expected: string | boolean;
};
export interface CheckStep {
  label: string;
  action?: CheckAction;
  expect: CheckAssertion[];
}
export interface ComponentCheck {
  schema: 'component-check/1';
  fingerprint: string;
  component: string;
  width: number;
  question: string;
  cases: { id: string; kind: 'change' | 'guard'; title: string; steps: CheckStep[] }[];
}
export interface CheckFrame {
  status: Outcome;
  readings: { actual?: string | boolean; issue?: string }[];
  issue?: string;
  image?: string; // PNG data URL of this local example, not the source page.
}
export interface ComponentRun {
  schema: 'component-run/1';
  check: ComponentCheck;
  checkId: string;
  revision: string;
  status: Outcome;
  cases: { id: string; status: Outcome; frames: CheckFrame[] }[];
}

const keyNames = ['Tab', 'Shift+Tab', 'Space', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
function record(value: unknown, keys: string[]): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !keys.includes(key)))
    throw Error(`검토 형식이 잘못됐습니다. 허용 항목: ${keys.join(', ')}`);
}
function text(value: unknown, label: string, max = 160) {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x1f\x7f]/.test(value))
    throw Error(`${label}: 1~${max}자 한 줄로 입력하세요.`);
  return value;
}
function target(raw: unknown): CheckTarget {
  record(raw, ['role', 'name']);
  const role = roles.find(name => name === raw.role);
  if (!role) throw Error(`대상 역할은 ${roles.join(', ')} 중 하나여야 합니다.`);
  const name = raw.name === '' && (role === 'status' || role === 'alert') ? '' : text(raw.name, '대상 이름');
  return {role, name};
}
function action(raw: unknown): CheckAction {
  record(raw, ['kind', 'target', 'key', 'value']);
  const control = raw.target === undefined ? undefined : target(raw.target);
  if (control && ['link','text','alert','status','group','dialog','tabpanel','option'].includes(control.role))
    throw Error('해당 대상은 관찰만 할 수 있습니다.');
  if (raw.kind === 'click' && control && raw.value === undefined && raw.key === undefined)
    return {kind: 'click', target: control};
  if (raw.kind === 'fill' && control && ['textbox','spinbutton'].includes(control.role) && raw.key === undefined)
    return {kind: 'fill', target: control, value: raw.value === '' ? '' : text(raw.value, '시험값')};
  if (raw.kind === 'press' && typeof raw.key === 'string' && keyNames.includes(raw.key) && raw.value === undefined)
    return {kind: 'press', key: raw.key, ...(control ? {target: control} : {})};
  throw Error('조작은 click, fill 또는 지원하는 키의 press로 지정하세요.');
}
function assertion(raw: unknown): CheckAssertion {
  record(raw, ['target','property','expected']);
  const control = target(raw.target);
  const property = properties.find(key => key === raw.property);
  if (!property || (control.role === 'text' && property !== 'visible')) throw Error('관찰할 수 없는 항목입니다.');
  const expected = raw.expected;
  if (['value','text','description'].includes(property) ? typeof expected !== 'string' || expected.length > 500 : typeof expected !== 'boolean')
    throw Error(`${property}의 기댓값 형식을 확인하세요.`);
  return {target:control, property, expected:expected as string | boolean};
}

// Normalize the field order before hashing so serialization does not change the contract.
export function componentCheck(raw: unknown, fingerprint: string) {
  record(raw, ['schema','fingerprint','component','width','question','cases']);
  if (raw.schema !== 'component-check/1' || raw.fingerprint !== fingerprint) throw Error('다른 화면의 검토 조건입니다.');
  const component = text(raw.component, '컴포넌트', 80);
  if (!/^[A-Za-z][A-Za-z0-9]*$/.test(component)) throw Error('보드의 컴포넌트 식별자를 지정하세요.');
  const width = raw.width;
  if (typeof width !== 'number' || !Number.isInteger(width) || width < 320 || width > 1600) throw Error('검토 폭은 320~1600px입니다.');
  const question = text(raw.question, '검토 질문', 300);
  if (!Array.isArray(raw.cases) || !raw.cases.length || raw.cases.length > 8) throw Error('검토 사례를 1~8개 지정하세요.');
  const ids = new Set<string>();
  let count = 0;
  const cases: ComponentCheck['cases'] = raw.cases.map((item: unknown) => {
    record(item, ['id','kind','title','steps']);
    const id = text(item.id, '사례 ID', 48);
    if (!/^[a-z][a-z0-9-]*$/.test(id) || ids.has(id)) throw Error('사례 ID는 중복되지 않는 영문 소문자·숫자·하이픈으로 지정하세요.');
    ids.add(id);
    const {kind} = item;
    if (kind !== 'change' && kind !== 'guard') throw Error('수정할 동작(change)과 지킬 동작(guard)을 구분하세요.');
    if (!Array.isArray(item.steps) || !item.steps.length || (count += item.steps.length) > 24)
      throw Error('사례마다 조작 단계를 넣고 전체 24단계 이내로 지정하세요.');
    const steps = item.steps.map((step: unknown, i: number) => {
      record(step, ['label','action','expect']);
      if (!Array.isArray(step.expect) || !step.expect.length || step.expect.length > 16) throw Error('각 단계에 확인할 결과를 1~16개 지정하세요.');
      const label = text(step.label, '단계 이름');
      const expect = step.expect.map(assertion);
      const keys = new Set(expect.map(a => JSON.stringify([a.target, a.property])));
      if (keys.size !== expect.length) throw Error('같은 단계에서 동일한 결과를 중복 지정했습니다.');
      return i === 0 && step.action === undefined ? {label, expect} : {label, action:action(step.action), expect};
    });
    return {id, kind, title:text(item.title, '사례 이름'), steps};
  });
  if (!cases.some(c => c.kind === 'change') || !cases.some(c => c.kind === 'guard'))
    throw Error('수정할 동작과 변경하면 안 되는 대조 사례가 모두 필요합니다.');
  const check: ComponentCheck = {schema:'component-check/1', fingerprint, component, width, question, cases};
  const checkId = createHash('sha256').update(JSON.stringify(check)).digest('hex');
  return {check, checkId};
}

export function checkOutcome(items: {status: Outcome}[]): Outcome {
  return items.some(item => item.status === 'invalid') ? 'invalid' :
    items.some(item => item.status === 'mismatch') ? 'mismatch' : 'match';
}
