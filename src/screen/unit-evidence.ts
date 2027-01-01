import type { InputEffects } from './input-checks.ts';
import { recoveryPlans, safeFrame, unitAnswers } from './unit-recovery.ts';
import { compatibleUnits, unitPlan, type ConfirmedUnits } from './unit-rules.ts';

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const only = (v: object, names: string[]) => Object.keys(v).every(key => names.includes(key));

function validRecordings(study: ConfirmedUnits) {
  // Legacy observations can still establish ordinary arithmetic, never recovery.
  if (study.recovery === undefined) return true;
  const plans = recoveryPlans(study.fields);
  if (!Array.isArray(study.recovery) || study.recovery.length !== plans.length) return false;
  const nodes = study.fields.map(f => f.node);
  const nodeList = (ids: number[]) => Array.isArray(ids) && ids.length <= nodes.length &&
    ids.every((id, i) => nodes.includes(id) && (!i || id > ids[i - 1]));
  for (const [i, record] of study.recovery.entries()) {
    const expected = plans[i];
    if (!object(record) || !only(record, ['plan', 'frames', 'issue'])) return false;
    const { plan, frames, issue } = record;
    if (!object(plan) || !only(plan, ['source', 'boundary', 'inputs', 'policy']) ||
        plan.source !== expected.source || plan.boundary !== expected.boundary || plan.policy !== expected.policy ||
        !Array.isArray(plan.inputs) || plan.inputs.length !== 3 || plan.inputs.some((n, k) => n !== expected.inputs[k])) return false;
    if (!Array.isArray(frames) || frames.length > 4 || (issue === undefined ? frames.length !== 4 :
        !['unreachable', 'incomplete', 'unstable', 'interrupted', 'limit'].includes(issue))) return false;
    for (const [index, frame] of frames.entries()) {
      if (!object(frame) || !only(frame, ['values', 'focus', 'invalid', 'described']) ||
          !Array.isArray(frame.values) || frame.values.length !== nodes.length ||
          (frame.focus !== null && frame.focus !== 'outside' && !nodes.includes(frame.focus)) ||
          !nodeList(frame.invalid) || !nodeList(frame.described) || frame.described.some(id => !frame.invalid.includes(id))) return false;
      const allowed = safeFrame(study, plan, index, frame);
      if (frame.values.some((value, j) => value !== allowed.values[j])) return false;
    }
  }
  return true;
}

// A saved graph cannot smuggle in its own executable formula, unit names or
// trial values. Reconstruct every expected answer before rendering the board.
export function validUnitStudies(effects: InputEffects) {
  const studies = effects.units;
  if (studies === undefined) return true;
  if (!Array.isArray(studies) || !studies.length || effects.limited || effects.notRestored) return false;
  const used = new Set<number>();
  for (const study of studies) {
    if (!object(study) || !Array.isArray(study.fields) || !compatibleUnits(study.fields)) return false;
    const {fields} = study;
    const members = new Set<number>();
    for (const f of fields) {
      if (!only(f, ['node','unit','min','max','step']) || !Number.isSafeInteger(f.node) || used.has(f.node) ||
          (members.size && fields[members.size - 1].node >= f.node) || effects.nodes[f.node]?.kind !== 'number') return false;
      used.add(f.node);
      members.add(f.node);
    }
    for (const [i, node] of effects.nodes.entries()) {
      if (members.has(i) ? node.affects.length !== fields.length - 1 || node.affects.some(t => !members.has(t))
        : node.affects.some(t => members.has(t))) return false;
    }
    if (study.status !== 'confirmed') {
      if (!['mismatch','insufficient','notRestored'].includes(study.status) || !only(study, ['fields','status'])) return false;
      continue;
    }
    if (!only(study, ['fields','status','rules','trials','recovery']) || !Array.isArray(study.rules) || !Array.isArray(study.trials) ||
        study.rules.length !== fields.length * (fields.length - 1)) return false;
    const directions = new Set<string>();
    for (const rule of study.rules) {
      if (!object(rule) || !only(rule, ['source','target','format']) || !members.has(rule.source) ||
          !members.has(rule.target) || rule.source === rule.target) return false;
      const format = rule.format;
      if (!object(format) || !only(format, ['digits','trim']) ||
          (format.digits !== 'raw' && (!Number.isInteger(format.digits) || format.digits < 0 || format.digits > 8)) ||
          (format.trim !== undefined && (format.digits === 'raw' || format.trim !== true))) return false;
      directions.add(`${rule.source}:${rule.target}`);
    }
    if (directions.size !== study.rules.length) return false;
    const pending = new Map<number, Set<number>>();
    for (const field of fields) {
      const {calibration, holdout} = unitPlan(field);
      if (calibration.length < 2 || holdout.length < 2) return false;
      pending.set(field.node, new Set(holdout));
    }
    for (const trial of study.trials) {
      if (!object(trial) || !only(trial, ['source','input','outputs']) || !pending.get(trial.source)?.delete(trial.input) ||
          !Array.isArray(trial.outputs) || trial.outputs.length !== fields.length) return false;
      if (unitAnswers(study, trial.source, trial.input).some((value, i) => trial.outputs[i] !== value)) return false;
    }
    for (const inputs of pending.values()) if (inputs.size) return false;
    if (!validRecordings(study)) return false;
  }
  return true;
}
