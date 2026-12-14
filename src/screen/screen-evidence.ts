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
  required: string[];
  transitions: Transition[];
}
export interface ExtractionEvidence extends Observation {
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
  text(value) && /^(?:[\w-]+\/)*[\w-]+\.png$/.test(value);
const validObservation = (entry: Observation) =>
  entry && text(entry.run) && text(entry.source) && text(entry.flow) &&
  entry.contract && [entry.contract.role, entry.contract.action, entry.contract.result].every(text) &&
  Array.isArray(entry.required) && entry.required.length > 0 && entry.required.every(text) &&
  new Set(entry.required).size === entry.required.length && Array.isArray(entry.transitions) &&
  entry.transitions.every((t) => t && entry.required.includes(t.state) &&
    ['confirmed', 'failed', 'unverified'].includes(t.verification) &&
    (t.verification !== 'confirmed' ||
      (text(t.trigger) && png(t.before) && png(t.after) && t.before !== t.after))) &&
  new Set(entry.transitions.map((t) => t.state)).size === entry.transitions.length;

export function validateEvidence(entry: ExtractionEvidence | undefined) {
  if (entry === undefined) return;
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

// Serialized into the offline board; keep the policy self-contained.
export function guardrail(entries: (ExtractionEvidence | undefined)[]): Guardrail {
  const confirmed = (entry: Observation) =>
    entry.required.every((state) =>
      entry.transitions.some((t) => t.state === state && t.verification === 'confirmed'));
  const contractKey = (contract: BehaviorContract) =>
    JSON.stringify([contract.role, contract.action, contract.result]);
  const requiredKey = (entry: Observation) => JSON.stringify([...entry.required].sort());
  function triggerKey(entry: Observation) {
    return JSON.stringify(entry.transitions.map((t) => [t.state, t.trigger]).sort());
  }
  const evidence = entries.filter((entry) => entry !== undefined);
  function hold(reason: string): Guardrail {
    return { evidence, allowed: ['hold'], reason };
  }
  const first = evidence[0];
  if (!first || evidence.length !== entries.length || !evidence.every(confirmed))
    return hold('현재 회차에 모든 필수 상태의 입력 전후 근거가 필요합니다.');
  if (evidence.some((e) => e.run !== first.run)) return hold('다른 수집 회차의 동작 근거는 합칠 수 없습니다.');
  const key = contractKey(first.contract);
  const requirements = requiredKey(first);
  const triggers = triggerKey(first);
  if (evidence.some((e) =>
    contractKey(e.contract) !== key || requiredKey(e) !== requirements || triggerKey(e) !== triggers))
    return hold('역할·동작·결과 또는 필수 상태가 일치하지 않습니다.');
  const allowed: Disposition[] = ['local', 'hold'];
  let reason = '동작을 확인했습니다. 공통 추출에는 독립 사용처와 별도 반례 검증이 필요합니다.';
  const existing = first.existing;
  if (existing && evidence.every((e) => e.existing?.kind === existing.kind && e.existing.reference === existing.reference)) {
    allowed.unshift(existing.kind);
    reason = '현재 회차에서 기존 구현으로 동작을 충족했습니다.';
  }
  const checks = evidence.flatMap((e) => e.extraction ? [e.extraction.counterexample] : []);
  if (
    !evidence.some((e) => e.existing) && checks.length &&
    evidence.some((e) => e.flow !== first.flow) && evidence.some((e) => e.source !== first.source) &&
    checks.every((counter) => {
      const observed = counter.observation;
      const equivalent = contractKey(observed.contract) === key &&
        requiredKey(observed) === requirements && triggerKey(observed) === triggers;
      return evidence.every((e) => e.source !== counter.source && e.flow !== counter.flow) &&
        observed.run === first.run && confirmed(observed) && equivalent === (counter.expected === 'match');
    })
  ) {
    allowed.unshift('extract');
    reason = '독립 사용처·기존 조합의 한계·별도 반례를 확인했습니다.';
  }
  return {
    contract: first.contract, run: first.run, key: JSON.stringify([first.run, key, requirements, triggers]),
    evidence, allowed, reason,
  };
}
