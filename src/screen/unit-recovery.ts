import { acceptsUnitValue, unitPlan, unitResult, type ConfirmedUnits, type UnitFieldEvidence } from './unit-rules.ts';

// Freeze the intended change before observing the original. A page that
// calculates nonsense for an invalid input is not our accessibility contract.
export type RecoveryPlan = {
  source: number;
  boundary: 'min' | 'max' | 'step';
  inputs: [number, number, number];
  policy: 'retain-and-explain/1';
};

export type UnitFrame = {
  values: string[];
  focus: number | 'outside' | null;
  invalid: number[];
  described: number[];
};

export type UnitRecording = {
  plan: RecoveryPlan;
  // Controlled blank, valid edit, rejected edit, correction. Never the user's initial values.
  frames: UnitFrame[];
  issue?: 'unreachable' | 'incomplete' | 'unstable' | 'interrupted' | 'limit';
};

export type RecoveryStatus = 'match' | 'intentional' | 'mismatch' | 'invalid' | 'unverified';
export type RecoveryStep = { original?: UnitFrame; actual?: UnitFrame; status: RecoveryStatus; reason?: string };
export type RecoveryCase = { plan: RecoveryPlan; status: RecoveryStatus; steps: RecoveryStep[]; issue?: string };
export type RecoveryResult = { status: RecoveryStatus; cases: RecoveryCase[]; issue?: string };

export function blocksRecovery(result: RecoveryResult | undefined) {
  return !result || result.status === 'mismatch' || result.status === 'invalid' ||
    (result.status === 'unverified' && result.cases.length !== 0);
}

/** Exercise declared constraints only. Two distinct valid edits expose stale results after correction. */
export function recoveryPlans(fields: UnitFieldEvidence[]) {
  const plans: RecoveryPlan[] = [];
  for (const field of fields) {
    if (field.min === undefined && field.max === undefined && typeof field.step !== 'number') continue;
    const { holdout, calibration } = unitPlan(field);
    const [before, after] = [...new Set([25, 20, ...holdout, ...calibration])].filter(n => acceptsUnitValue(field, n));
    if (after === undefined) continue;
    for (const boundary of ['min', 'max', 'step'] as const) {
      const limit = field[boundary];
      if (typeof limit !== 'number') continue;
      let invalid: number;
      if (boundary === 'step') {
        invalid = Math.min(before, after) + limit / 2;
        if (acceptsUnitValue(field, invalid)) continue;
      } else {
        // Next round number strictly beyond the edge, including zero and negative minima.
        const direction = boundary === 'min' ? -1 : 1;
        const magnitude = 10 ** Math.floor(Math.log10(Math.abs(limit) || 1));
        invalid = direction * (Math.floor(direction * limit / magnitude) + 1) * magnitude;
        if (!(direction * (invalid - limit) > 0)) continue;
      }
      if (!Number.isFinite(invalid) || Math.abs(invalid) > 1e8) continue;
      plans.push({ source: field.node, boundary, inputs: [before, invalid, after], policy: 'retain-and-explain/1' });
    }
  }
  return plans;
}

export function unitAnswers(study: ConfirmedUnits, source: number, input: number): string[] {
  const from = study.fields.find(field => field.node === source)!;
  return study.fields.map(target => target === from ? String(input) :
    unitResult(from, target, input, study.rules.find(rule => rule.source === source && rule.target === target.node)!.format));
}

/** Keep only blanks, our own challenge, and independently reproducible answers (including stale peers). */
export function safeFrame(study: ConfirmedUnits, plan: RecoveryPlan, index: number, frame: UnitFrame): UnitFrame {
  const allowed = plan.inputs.slice(0, index).map(input => unitAnswers(study, plan.source, input));
  return {
    ...frame,
    values: frame.values.map((value, i) => value === '' || allowed.some(row => row[i] === value) ? value : '?'),
  };
}
