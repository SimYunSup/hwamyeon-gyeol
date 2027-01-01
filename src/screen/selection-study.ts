import { setTimeout as delay } from 'node:timers/promises';
import type { JSHandle, Page } from 'playwright';
import type { Box } from './observe-screen.ts';
import { action, interactionFailure, reachable } from './input-gesture.ts';

export type SelectionStep = {
  source: number | null;
  checked: boolean[];
  count: string;
  notice: string | null;
  focus: number | null;
};
export type SelectionStudy = { kind: 'selection'; boxes: Box[]; countBox: Box; noticeBox?: Box } &
  ({ status: 'confirmed'; steps: SelectionStep[] } |
    { status: 'mismatch' | 'insufficient' | 'notRestored' | 'unreachable' });

const notices = [
  '선택하세요', '한 개 더 선택하세요', '1개 더 선택하세요', '2개 더 선택하세요',
  '3개 더 선택하세요', '준비 완료', '모두 선택했습니다',
] as const;
const approvedNotice = (value: string): boolean => (notices as readonly string[]).includes(value);
function fittingNotice(notice: string | null, selected: number, total: number): boolean {
  if (notice === null) return true;
  if (selected === 0) return notice === '선택하세요';
  if (selected === total) return notice === '준비 완료' || notice === '모두 선택했습니다';
  const remaining = total - selected;
  return remaining === 1 ? notice === '한 개 더 선택하세요' || notice === '1개 더 선택하세요' :
    notice === `${remaining}개 더 선택하세요`;
}
const maxGroups = 3;
const maxCandidates = 16;
type Candidate = { boxes: Box[]; countBox: Box; noticeBox?: Box; countIndex: number; noticeIndex: number };
type Reading = { checked: boolean[]; count: string | null; notice: string | null | false;
  focus: number | null; valid: boolean };

type Observer = {
  root: Element;
  controls: HTMLInputElement[];
  outputs: Element[];
  countIndex: number;
  noticeIndex: number;
  notices: readonly string[];
};

function plan(n: number): number[] {
  const ascending = Array.from({ length: n }, (_, i) => i);
  const descending = [...ascending].reverse();
  return [...ascending, n - 1, n - 1, 0, 0, ...descending, ...descending, ...ascending];
}

/** Reject serialized evidence that cannot be produced by the bounded, two-order probe. */
export function validSelectionStudies(studies: SelectionStudy[]): boolean {
  if (!Array.isArray(studies) || studies.length > maxGroups) return false;
  const box = (b: unknown): b is Box => Array.isArray(b) && b.length === 4 &&
    b.every((v, i) => Number.isSafeInteger(v) && v >= 0 && v <= 200000 && (i < 2 || v > 0));
  const used = new Set<string>();
  for (const [index, study] of studies.entries()) {
    if (!study || study.kind !== 'selection' || !Array.isArray(study.boxes) ||
        study.boxes.length < 2 || study.boxes.length > 4 || !study.boxes.every(box) ||
        !box(study.countBox) || study.noticeBox !== undefined && !box(study.noticeBox) ||
        Object.keys(study).some(key => !['kind', 'boxes', 'countBox', 'noticeBox', 'status', 'steps'].includes(key))) return false;
    const n = study.boxes.length;
    const shapes = [...study.boxes, study.countBox, ...(study.noticeBox ? [study.noticeBox] : [])];
    for (const shape of shapes) {
      const key = shape.join(',');
      if (used.has(key)) return false;
      used.add(key);
    }
    if (study.status === 'notRestored' && index !== studies.length - 1) return false;
    if (study.status !== 'confirmed') {
      if (!['mismatch', 'insufficient', 'notRestored', 'unreachable'].includes(study.status) ||
          'steps' in study) return false;
      continue;
    }
    const sequence = plan(n);
    if (!Array.isArray(study.steps) || study.steps.length !== sequence.length + 1) return false;
    const checked = Array<boolean>(n).fill(false);
    const perCount = new Map<number, string | null>();
    for (let i = 0; i < study.steps.length; i++) {
      const step = study.steps[i];
      if (!step || typeof step !== 'object' ||
          Object.keys(step).some(key => !['source', 'checked', 'count', 'notice', 'focus'].includes(key)) ||
          step.source !== (i ? sequence[i - 1] : null) ||
          step.focus !== (i ? sequence[i - 1] : null) ||
          !Array.isArray(step.checked) || step.checked.length !== n) return false;
      if (i) checked[sequence[i - 1]] = !checked[sequence[i - 1]];
      if (step.checked.some((value, index) => typeof value !== 'boolean' || value !== checked[index])) return false;
      const count = checked.filter(Boolean).length;
      if (step.count !== `${count}/${n}` ||
          (step.notice !== null && (typeof step.notice !== 'string' || !approvedNotice(step.notice))) ||
          !fittingNotice(step.notice, count, n) ||
          (study.noticeBox === undefined) !== (step.notice === null)) return false;
      if (perCount.has(count) && perCount.get(count) !== step.notice) return false;
      perCount.set(count, step.notice);
    }
    if (perCount.size !== n + 1 || study.noticeBox && new Set(perCount.values()).size < 2) return false;
  }
  return true;
}

// Serialized into the original page: read-only, bounded to a local, plainly named group.
function inspect(root: Element, notices: readonly string[]): Candidate | null {
  if (!(root instanceof HTMLFieldSetElement || root.getAttribute('role') === 'group') ||
      root.closest('form,dialog,[role=dialog],[inert],[aria-hidden=true i]') ||
      root.querySelector('fieldset,[role=group],a,button,select,textarea,[contenteditable],input:not([type=checkbox]),[role=button],[role=switch]') ||
      !root.checkVisibility({ checkOpacity:true, checkVisibilityCSS:true }) ||
      root.matches(':disabled,[aria-disabled=true i]')) return null;
  const name = root instanceof HTMLFieldSetElement ? root.querySelector(':scope > legend')?.textContent?.trim() :
    root.getAttribute('aria-label')?.trim() || (root.getAttribute('aria-labelledby')?.split(/\s+/)
      .map(id => document.getElementById(id)?.textContent?.trim() ?? '').join(' ').trim());
  if (!name || !/^(?:(?:준비물|관심 분야|항목|재료|도구|과일|색상|음식|취미|활동|물품)(?: 선택)?|Checklist|Select items)$/i.test(name)) return null;
  const sensitive = /개인|정보|비밀|계정|로그인|인증|비밀번호|구독|결제|주문|구매|청구|금액|동의|약관|삭제|설정|권한|허용|알림|마케팅|광고|추적|보험|대출|의료|투표|선거|주소|전화|이메일|메일|성별|나이|기부|후원|수신|공개|공유|플래그|토글|\b(?:privacy|subscribe|auth|password|payment|order|consent|delete|settings|permission|flag|name|id|email|phone|address)\b/i;
  const parent = root.parentElement;
  const localContext = parent?.matches('section,article,aside,[role=region],[role=group]') ?
    parent.textContent ?? '' : '';
  if (sensitive.test(root.textContent ?? '') || sensitive.test(localContext) ||
      sensitive.test([root.id, root.className, parent?.id, parent?.className].join(' '))) return null;
  const controls = [...root.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
  if (controls.length < 2 || controls.length > 4 ||
      root.querySelectorAll('input,[role=checkbox]').length !== controls.length) return null;
  const visible = (el: Element) => {
    const rect = el.getBoundingClientRect();
    return el.checkVisibility({ checkOpacity:true, checkVisibilityCSS:true }) && rect.width >= 2 &&
      rect.height >= 2 && rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth &&
      rect.bottom <= innerHeight && !el.closest('[hidden],[inert],[aria-hidden=true i]');
  };
  const names = controls.map(input => input.labels?.length ?
    [...input.labels].map(label => label.textContent?.trim() ?? '').join(' ').trim() :
    input.getAttribute('aria-label')?.trim() || input.getAttribute('aria-labelledby')?.split(/\s+/)
      .map(id => document.getElementById(id)?.textContent?.trim() ?? '').join(' ').trim() || '');
  if (controls.some((input, i) => input.form || input.checked || input.indeterminate || input.disabled || input.readOnly ||
      input.getAttribute('aria-disabled') === 'true' || input.getAttribute('aria-readonly') === 'true' ||
      input.closest('[aria-disabled=true i]') || !visible(input) ||
      !/^[가-힣a-zA-Z0-9 ]{1,30}$/.test(names[i]) ||
      sensitive.test([names[i], input.name, input.id, input.value, input.ariaLabel, input.title, input.getAttribute('aria-describedby')].join(' '))) ||
      new Set(names).size !== controls.length) return null;
  const outputs = [...root.querySelectorAll('output,[role=status]')];
  if (outputs.length < 1 || outputs.length > 2 || outputs.some(output => {
    if (!visible(output)) return true;
    const linked = output.getAttribute('for');
    if (!linked) return false;
    const ids = linked.trim().split(/\s+/);
    return ids.length !== controls.length || new Set(ids).size !== controls.length ||
      controls.some(control => !control.id || !ids.includes(control.id));
  })) return null;
  const count = outputs.map((output, index) => ({ index, text: output.textContent?.trim() ?? '' }))
    .filter(({ text }) => text === `0/${controls.length}`);
  if (count.length !== 1) return null;
  const remainder = outputs.map((_, index) => index).filter(index => index !== count[0].index);
  if (remainder.length && !notices.includes(outputs[remainder[0]].textContent?.trim() ?? '')) return null;
  const box = (el: Element): Box => {
    const r = el.getBoundingClientRect();
    return [Math.floor(r.left + scrollX), Math.floor(r.top + scrollY),
      Math.ceil(r.right + scrollX) - Math.floor(r.left + scrollX),
      Math.ceil(r.bottom + scrollY) - Math.floor(r.top + scrollY)];
  };
  const candidate: Candidate = { boxes: controls.map(box), countBox: box(outputs[count[0].index]),
    countIndex: count[0].index, noticeIndex: remainder[0] ?? -1 };
  if (remainder.length) candidate.noticeBox = box(outputs[remainder[0]]);
  return candidate;
}

// Serialized into page.evaluate against the original identities, not a fresh selector's replacements.
function readState(observer: Observer): Reading {
  const { root, controls, outputs, countIndex, noticeIndex } = observer;
  const current = [...root.querySelectorAll('input[type=checkbox]')];
  const currentOutputs = [...root.querySelectorAll('output,[role=status]')];
  const valid = root.isConnected && countIndex >= 0 && countIndex < outputs.length &&
    (noticeIndex < 0 || noticeIndex < outputs.length) && current.length === controls.length &&
    current.every((node, index) => node === controls[index] && node.isConnected &&
      !node.matches(':disabled,[aria-disabled=true i]') && node.checkVisibility({ checkOpacity:true, checkVisibilityCSS:true })) &&
    currentOutputs.length === outputs.length && currentOutputs.every((node, index) => node === outputs[index] &&
      node.isConnected && node.checkVisibility({ checkOpacity:true, checkVisibilityCSS:true }));
  const checked = controls.map(control => control.checked);
  const text = outputs[countIndex]?.textContent?.trim() ?? '';
  const count = /^[0-4]\/[2-4]$/.test(text) ? text : null;
  const rawNotice = noticeIndex < 0 ? null : outputs[noticeIndex]?.textContent?.trim() ?? '';
  const notice = rawNotice === null ? null : observer.notices.includes(rawNotice) ? rawNotice : false;
  const index = controls.indexOf(document.activeElement as HTMLInputElement);
  return { checked, count, notice, focus: index < 0 ? null : index, valid };
}

async function stable(observer: JSHandle<Observer>): Promise<Reading | null> {
  let previous: Reading | null = null;
  let same = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    const reading = await observer.evaluate(readState);
    if (!reading.valid) return null;
    same = previous && JSON.stringify(reading) === JSON.stringify(previous) ? same + 1 : 1;
    if (same === 3) return reading;
    previous = reading;
    await delay(35);
  }
  return null;
}

function step(reading: Reading, source: number | null): SelectionStep | null {
  return reading.count === null || reading.notice === false ? null :
    { source, checked: reading.checked, count: reading.count, notice: reading.notice, focus: reading.focus };
}

/** Opt-in only: exercise labelled, offline groups with Space and restore them. */
export async function probeSelections(page: Page): Promise<SelectionStudy[]> {
  const roots = await page.$$('fieldset,[role=group]');
  const studies: SelectionStudy[] = [];
  try {
    for (const root of roots.slice(0, maxCandidates)) {
      if (studies.length >= maxGroups) break;
      let candidate: Candidate | null;
      try { candidate = await root.evaluate(inspect, notices); }
      catch (error) { if (interactionFailure(error)) continue; throw error; }
      if (!candidate) continue;
      const { boxes, countBox, noticeBox, countIndex, noticeIndex } = candidate;
      const base = { kind: 'selection' as const, boxes, countBox, ...(noticeBox ? { noticeBox } : {}) };
      const result: SelectionStudy = { ...base, status: 'insufficient' };
      studies.push(result);
      const controls = await root.$$('input[type=checkbox]');
      const observer = await root.evaluateHandle((element, indices): Observer => ({
        root: element, controls: [...element.querySelectorAll<HTMLInputElement>('input[type=checkbox]')],
        outputs: [...element.querySelectorAll('output,[role=status]')],
        countIndex: indices.countIndex, noticeIndex: indices.noticeIndex, notices:indices.notices,
      }), { countIndex, noticeIndex, notices });
      let touched = false;
      let stop = false;
      let unexpected: unknown;
      let initialNotice: string | null | false = false;
      try {
        let allReachable = controls.length === boxes.length;
        if (allReachable) for (const control of controls) {
          if (!await reachable(control)) { allReachable = false; break; }
        }
        if (!allReachable) {
          result.status = 'unreachable';
          continue;
        }
        const initial = await stable(observer);
        const first = initial && step(initial, null);
        initialNotice = first ? first.notice : false;
        if (!first || first.focus !== null || first.count !== `0/${boxes.length}` ||
            first.checked.some(Boolean)) { result.status = 'insufficient'; continue; }
        const steps: SelectionStep[] = [first];
        const expected = Array<boolean>(boxes.length).fill(false);
        let failed = false;
        for (const source of plan(boxes.length)) {
          if (!await reachable(controls[source])) { result.status = 'unreachable'; failed = true; break; }
          touched = true;
          await controls[source].press('Space', action);
          expected[source] = !expected[source];
          const reading = await stable(observer);
          const recorded = reading && step(reading, source);
          if (!recorded || recorded.focus !== source ||
              recorded.count !== `${expected.filter(Boolean).length}/${boxes.length}` ||
              !fittingNotice(recorded.notice, expected.filter(Boolean).length, boxes.length) ||
              recorded.checked.some((value, index) => value !== expected[index])) {
            result.status = 'mismatch'; failed = true; break;
          }
          steps.push(recorded);
        }
        if (!failed) {
          const confirmed: SelectionStudy = { ...base, status: 'confirmed', steps };
          if (validSelectionStudies([confirmed])) Object.assign(result, confirmed);
          else result.status = 'mismatch';
        }
      } catch (error) {
        if (interactionFailure(error)) result.status = touched ? 'mismatch' : 'unreachable';
        else unexpected = error;
      } finally {
        // Even a mismatching handler may have changed several boxes. Never proceed to another group
        // if the original vector and output cannot be read back after bounded trusted reversals.
        if (touched) {
          try {
            let reading = await stable(observer);
            for (let i = 0; i < boxes.length && reading?.checked.some(Boolean); i++) {
              const index = reading.checked.findIndex(Boolean);
              if (index < 0 || !await reachable(controls[index])) break;
              await controls[index].press('Space', action);
              reading = await stable(observer);
            }
            if (!reading || reading.checked.some(Boolean) || reading.count !== `0/${boxes.length}` ||
                reading.notice === false || reading.notice !== initialNotice) {
              result.status = 'notRestored'; Reflect.deleteProperty(result, 'steps'); stop = true;
            }
          } catch {
            result.status = 'notRestored'; Reflect.deleteProperty(result, 'steps'); stop = true;
          }
        }
        await observer.dispose();
        await Promise.all(controls.map(control => control.dispose()));
      }
      if (unexpected) throw unexpected;
      if (stop) break;
    }
    return studies;
  } finally { await Promise.all(roots.map(root => root.dispose())); }
}
