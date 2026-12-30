import { isStateCheck, type StateCheck } from './state-check.ts';
import type { ActionProbe, ActionState } from './action-scope.ts';

export const pointerLabels = {
  hit:'포인터 도달', partial:'일부 도달', blocked:'다른 요소가 가림', disabled:'비활성',
  'aria-disabled':'비활성 표시', inert:'비활성 영역', 'pointer-none':'포인터 제외',
  offscreen:'화면 밖', missing:'대상 없음', hidden:'숨김', ambiguous:'여러 대상', unresolved:'대상 미확인',
} satisfies Record<ActionState,string>;

export type Disposition = 'reuse' | 'compose' | 'extract' | 'local' | 'hold';
export interface BehaviorContract {
  role: string;
  action: string;
  result: string;
}
type Verification = 'confirmed' | 'failed' | 'unverified';
interface Transition {
  state: string;
  verification: Verification;
  trigger?: string;
  before?: string;
  after?: string;
  /** Only when this step must preserve a specific earlier observation. */
  retention?: StateCheck;
  outcome?: string;
  /** Pointer observation immediately before the step; after refers to the same target. */
  probe?: ActionProbe & { after?: ActionState };
}
interface Counterexample {
  flow: string;
  source: string;
  expected: 'match' | 'exclude';
  observation: Observation;
}
export interface Observation {
  run: string;
  source: string;
  flow: string;
  contract: BehaviorContract;
  /** The required steps are one ordered task, not independent test cases. */
  journey?: true;
  required: string[];
  transitions: Transition[];
}
export interface ExtractionEvidence extends Observation {
  implementation?: {
    id: string;
    revision: string;
    consumer: { file: string; owner: string; lines: number[] };
  };
  existing?: { kind: 'reuse' | 'compose'; reference: string };
  extraction?: {
    tried: string;
    gap: string;
    improvement: string;
    counterexample: Counterexample;
  };
}
export interface Guardrail {
  contract?: BehaviorContract;
  run?: string;
  key?: string;
  evidence: ExtractionEvidence[];
  allowed: Disposition[];
  reason: string;
}

const text = (value: unknown): value is string =>
  typeof value === 'string' && !!value && value.trim() === value;
const png = (value: unknown): value is string =>
  text(value) && /^(?:[\p{L}\p{N}_-]+\/)*[\p{L}\p{N}_-]+\.png$/iu.test(value);
function validProbe(probe: NonNullable<Transition['probe']>) {
  const rect = (box: ActionProbe['box']) => Array.isArray(box) && box.length===4 &&
    box.every(Number.isSafeInteger) && box[2]>0 && box[3]>0;
  return probe && typeof probe.state==='string' && Object.hasOwn(pointerLabels,probe.state) &&
    (probe.after===undefined || (typeof probe.after==='string' && Object.hasOwn(pointerLabels,probe.after))) &&
    (probe.box===undefined || rect(probe.box)) &&
    (probe.cue===undefined ? probe.kind===undefined :
      !!probe.box && rect(probe.cue) && ['label','graphic','content'].includes(probe.kind!)) &&
    Object.keys(probe).every(key=>['state','after','box','cue','kind'].includes(key));
}
const validObservation = (entry: Observation) =>
  entry && text(entry.run) && text(entry.source) && text(entry.flow) &&
  entry.contract && [entry.contract.role, entry.contract.action, entry.contract.result].every(text) &&
  Array.isArray(entry.required) && entry.required.length > 0 && entry.required.every(text) &&
  (entry.journey===undefined || (entry.journey===true && entry.required.length>=2)) &&
  new Set(entry.required).size === entry.required.length && Array.isArray(entry.transitions) &&
  entry.transitions.every((t) => t && entry.required.includes(t.state) &&
    (t.outcome===undefined || text(t.outcome)) && (t.probe===undefined || validProbe(t.probe)) &&
    ['confirmed', 'failed', 'unverified'].includes(t.verification) &&
    (t.trigger===undefined || text(t.trigger)) && (t.before===undefined || png(t.before)) &&
    (t.after===undefined || png(t.after)) &&
    (t.retention===undefined || (isStateCheck(t.retention) && t.retention.from!==t.state &&
      entry.required.includes(t.retention.from))) &&
    (t.verification !== 'confirmed' || (t.trigger && t.before && t.after && t.before !== t.after))) &&
  new Set(entry.transitions.map((t) => t.state)).size === entry.transitions.length;

export function validateEvidence(entry: ExtractionEvidence | undefined) {
  if (entry === undefined) return;
  const implementation = entry?.implementation;
  if (implementation !== undefined) {
    const caller = implementation?.consumer;
    if (!text(implementation?.id) || !text(implementation?.revision) || !caller ||
        !text(caller.file) || /(^|\/)\.{1,2}\/|[:\\#]|^\/|\/\/|\/$/.test(caller.file) ||
        !text(caller.owner) || /[#:\r\n]/.test(caller.owner) ||
        !Array.isArray(caller.lines) || !caller.lines.length ||
        !caller.lines.every(n => Number.isSafeInteger(n) && n > 0))
      throw Error('구현 정의·버전과 실제 호출부 파일·소유자·행 번호를 확인하세요.');
  }
  const existing = entry?.existing;
  const extract = entry?.extraction;
  const counter = extract?.counterexample;
  if (!validObservation(entry) ||
    (existing !== undefined && (!existing || !['reuse', 'compose'].includes(existing.kind) || !text(existing.reference))) ||
    (extract !== undefined && (!extract || ![extract.tried, extract.gap, extract.improvement].every(text) ||
      !counter || !text(counter.flow) || !text(counter.source) ||
      !['match', 'exclude'].includes(counter.expected) || !validObservation(counter.observation) ||
      counter.observation.source !== counter.source || counter.observation.flow !== counter.flow)))
    throw Error('잘못된 동작 근거입니다.');
}

// Order matters only along a claimed path. Independent keyboard, pointer and
// error cases can still start from different screens. Also used in the offline UI.
export function retentionFor(entry: Observation, event: Transition) {
  const check = event.retention;
  if (!check) return;
  const steps = entry.transitions;
  const start = steps.findIndex(t=>t.state===check.from);
  const end = steps.indexOf(event);
  let linked = start >= 0 && start < end;
  for (let i=start; linked && i<=end; i++) {
    linked = steps[i].verification==='confirmed' && !!steps[i].after &&
      (i===start || steps[i-1].after===steps[i].before);
  }
  const result = linked ? check.result : 'gap';
  const label = { kept:'유지 확인', changed:'유지 실패', unknown:'유지 미확인', gap:'단계 연결 미확인' }[result];
  const property = {
    checked:'체크 상태', selected:'선택 상태', expanded:'펼침 상태',
    pressed:'누름 상태', open:'열림 상태', value:'입력값',
  }[check.property];
  const path = linked ? steps.slice(start,end+1).map(t=>t.state).join(' → ') : `${check.from} → ${event.state}`;
  return {result, label, summary:`${path} · ${property} ${label}`, baseline:linked ? steps[start].after : undefined};
}

// Called by the review gate and the reader, including in offline HTML.
export function observationIssue(entry: Observation, continuity = retentionFor) {
  for (const [i,state] of entry.required.entries()) {
    const event = entry.journey ? entry.transitions[i] : entry.transitions.find(t=>t.state===state);
    if (entry.journey) {
      if (event?.state!==state || (i>0 && event.before!==entry.transitions[i-1].after))
        return `${state} · 앞 단계에서 이어지는 원본 기록이 필요합니다.`;
      if (!event.outcome || event.verification!=='confirmed')
        return `${state} · 조작 결과를 확인하세요.`;
    }
    if (event?.verification!=='confirmed') return '현재 회차에 모든 필수 상태의 입력 전후 근거가 필요합니다.';
    const check=continuity(entry,event);
    if (check && check.result!=='kept') return check.summary;
  }
}

export function guardrail(entries: (ExtractionEvidence | undefined)[], issue = observationIssue): Guardrail {
  const contractKey = (contract: BehaviorContract) =>
    JSON.stringify([contract.role, contract.action, contract.result]);
  const requiredKey = (entry: Observation) => JSON.stringify([...entry.required].sort());
  function triggerKey(entry: Observation) {
    if (entry.journey || entry.transitions.some(t=>t.retention))
      return JSON.stringify([!!entry.journey,entry.transitions.map(t=>[t.state,t.trigger,t.retention?.from,t.retention?.property])]);
    return JSON.stringify(entry.transitions.map((t) => [t.state, t.trigger]).sort());
  }
  const evidence = entries.filter((entry) => entry !== undefined);
  function hold(reason: string): Guardrail {
    return { evidence, allowed: ['hold'], reason };
  }
  const first = evidence[0];
  if (!first || evidence.length !== entries.length)
    return hold('현재 회차에 모든 필수 상태의 입력 전후 근거가 필요합니다.');
  for (const entry of evidence) {
    const gap = issue(entry);
    if (gap) return hold(gap);
  }
  if (evidence.some((e) => e.run !== first.run)) return hold('다른 수집 회차의 동작 근거는 합칠 수 없습니다.');
  const key = contractKey(first.contract);
  const requirements = requiredKey(first);
  const triggers = triggerKey(first);
  if (evidence.some((e) =>
    contractKey(e.contract) !== key || requiredKey(e) !== requirements || triggerKey(e) !== triggers))
    return hold('역할·동작·결과 또는 필수 상태가 일치하지 않습니다.');
  const use = first.implementation;
  if (evidence.some(e => e.implementation?.id !== use?.id || e.implementation?.revision !== use?.revision))
    return hold('서로 다른 구현 정의나 버전의 근거는 합칠 수 없습니다.');
  const allowed: Disposition[] = ['local', 'hold'];
  let reason = '동작을 확인했습니다. 공통 추출에는 같은 구현·버전을 쓴 독립 호출부 두 곳과 별도 반례가 필요합니다.';
  const existing = first.existing;
  if (existing && evidence.every((e) => e.existing?.kind === existing.kind && e.existing.reference === existing.reference)) {
    allowed.unshift(existing.kind);
    reason = '현재 회차에서 기존 구현으로 동작을 충족했습니다.';
  }
  const checks = evidence.flatMap((e) => e.extraction ? [e.extraction.counterexample] : []);
  function sharedCapture(a:Observation,b:Observation) {
    return a.transitions.some(t=>b.transitions.some(u=>
      (t.before===u.before && t.after===u.after) || (t.before===u.after && t.after===u.before)));
  }
  if (
    !evidence.some((e) => e.existing) && checks.length &&
    use && evidence.some((a,i) => evidence.some((b,j) => {
      if (i >= j || a.flow === b.flow || a.source === b.source || sharedCapture(a,b)) return false;
      const left = a.implementation!.consumer, right = b.implementation!.consumer;
      return left.file !== right.file || left.owner !== right.owner;
    })) &&
    checks.every((counter) => {
      const observed = counter.observation;
      if (observed.run !== first.run || issue(observed) ||
          evidence.some(e => e.source === counter.source || e.flow === counter.flow || sharedCapture(e,observed))) return false;
      // A different input method or an omitted state is not evidence of a
      // different contract. Compare both positive and negative controls alike.
      if (requiredKey(observed) !== requirements || triggerKey(observed) !== triggers) return false;
      return (contractKey(observed.contract) === key) === (counter.expected === 'match');
    })
  ) {
    allowed.unshift('extract');
    reason = `같은 구현 ${use.id} (${use.revision})의 독립 호출부·기존 조합의 한계·별도 반례가 기록됐습니다.`;
  }
  return {
    contract: first.contract, run: first.run,
    key: JSON.stringify(use ? [first.run, key, requirements, triggers, use.id, use.revision] : [first.run, key, requirements, triggers]),
    evidence, allowed, reason,
  };
}
