import type { UnitInputDefinition } from '../../system/unit-inputs.ts';
import type { UnitRecording } from './unit-recovery.ts';

export type UnitFieldEvidence = {
  node: number; unit: string; min?: number; max?: number; step?: number | 'any';
};
export type UnitFormat = {digits: number | 'raw'; trim?: true};
export type UnitRule = {source: number; target: number; format: UnitFormat};
export type UnitTrial = {source: number; input: number; outputs: string[]};
export type UnitStudy =
  | {fields: UnitFieldEvidence[]; status: 'confirmed'; rules: UnitRule[]; trials: UnitTrial[]; recovery?: UnitRecording[]}
  | {fields: UnitFieldEvidence[]; status: 'mismatch' | 'insufficient' | 'notRestored'};
export type ConfirmedUnits = Extract<UnitStudy, {status: 'confirmed'}>;

// A unit name proposes a transform, never proves one. Only canonical symbols,
// numeric constraints and checked answers to our own challenges may be saved.
interface Unit { family: string; label: string; scale: number; offset: number; aliases: string[] }
function unit(family: string, label: string, scale: number, offset = 0, ...aliases: string[]): Unit {
  return {family, label, scale, offset, aliases};
}
const units: Record<string, Unit> = {
  '°C': unit('temperature', '섭씨', 1, 0, 'C', 'Celsius', 'degree Celsius', 'degrees Celsius'),
  '°F': unit('temperature', '화씨', 1.8, 32, 'F', 'Fahrenheit', 'degree Fahrenheit', 'degrees Fahrenheit'),
  K: unit('temperature', '켈빈', 1, 273.15, 'Kelvin'),
  '°R': unit('temperature', '랭킨', 1.8, 491.67, 'Rankine', 'degrees Rankine'),
  m: unit('length', '미터', 1, 0, 'meter', 'meters', 'metre', 'metres'),
  km: unit('length', '킬로미터', 0.001, 0, 'kilometer', 'kilometers', 'kilometre', 'kilometres'),
  cm: unit('length', '센티미터', 100, 0, 'centimeter', 'centimeters', 'centimetre', 'centimetres'),
  mm: unit('length', '밀리미터', 1000, 0, 'millimeter', 'millimeters', 'millimetre', 'millimetres'),
  ft: unit('length', '피트', 1 / 0.3048, 0, 'foot', 'feet'),
  in: unit('length', '인치', 1 / 0.0254, 0, 'inch', 'inches'),
  yd: unit('length', '야드', 1 / 0.9144, 0, 'yard', 'yards'),
  mi: unit('length', '마일', 1 / 1609.344, 0, 'mile', 'miles'),
  kg: unit('mass', '킬로그램', 1, 0, 'kilogram', 'kilograms'),
  g: unit('mass', '그램', 1000, 0, 'gram', 'grams'),
  mg: unit('mass', '밀리그램', 1e6, 0, 'milligram', 'milligrams'),
  lb: unit('mass', '파운드', 1 / 0.45359237, 0, 'lbs', 'pound', 'pounds'),
  oz: unit('mass', '온스', 16 / 0.45359237, 0, 'ounce', 'ounces'),
  'm/s': unit('speed', '초속 미터', 1, 0, 'meters per second'),
  'km/h': unit('speed', '시속 킬로미터', 3.6, 0, 'kph', 'kmh', 'kilometers per hour'),
  mph: unit('speed', '시속 마일', 1 / 0.44704, 0, 'miles per hour'),
};
const symbols = new Map<string, string>();
for (const [symbol, {label, aliases}] of Object.entries(units)) {
  for (const alias of [label, ...aliases]) symbols.set(alias.toLowerCase(), symbol);
}

export function identifyUnit(label: string): string | undefined {
  const name = label.replace(/º(?=\s*[cfr]\b)/gi, '°').normalize('NFKC').trim()
    .replace(/\s+/g, ' ').replace(/°\s*([cfr])\b/gi, (_, letter: string) => '°' + letter.toUpperCase())
    .replace(/:$/, '').trim();
  const lookup = (s: string) => Object.hasOwn(units, s) ? s : symbols.get(s.toLowerCase());
  // A bilingual label can contain a name, a symbol and a translated name.
  // Each part must independently identify the same unit.
  const pair = /^(.+?)\s*(?:\(([^()]+)\)|\[([^\[\]]+)\])$/.exec(name);
  const primary = pair?.[1] ?? name;
  let symbol = lookup(primary);
  if (!symbol) {
    const parts = /^(.+?)\s+(?:\/\s+)?(\S+)$/.exec(primary);
    if (!parts || !Object.hasOwn(units, parts[2]) || lookup(parts[1]) !== parts[2]) return;
    symbol = parts[2];
  }
  return !pair || symbol === lookup((pair[2] ?? pair[3]).trim()) ? symbol : undefined;
}

export function compatibleUnits(fields: UnitFieldEvidence[]) {
  if (fields.length < 2) return false;
  const seen = new Set<string>();
  for (const f of fields) {
    if (!f || typeof f.unit !== 'string' || !Object.hasOwn(units, f.unit) || seen.has(f.unit) ||
        units[f.unit].family !== units[fields[0].unit].family ||
        (f.min !== undefined && !Number.isFinite(f.min)) || (f.max !== undefined && !Number.isFinite(f.max)) ||
        (f.min !== undefined && f.max !== undefined && f.min >= f.max) ||
        (f.step !== undefined && f.step !== 'any' && (!Number.isFinite(f.step) || f.step <= 0))) return false;
    seen.add(f.unit);
  }
  return true;
}

export function acceptsUnitValue({min, max, step}: UnitFieldEvidence, x: number) {
  if (!Number.isFinite(x) || Math.abs(x) > 1e8 || (min !== undefined && x < min) || (max !== undefined && x > max)) return false;
  if (typeof step !== 'number') return true;
  const n = (x - (min ?? 0)) / step;
  return Math.abs(n - Math.round(n)) < 1e-8;
}

/** Choose display precision on one set, then test boundaries and other values on a disjoint set. */
export function unitPlan(field: UnitFieldEvidence) {
  const {min, max, step} = field;
  const lo = min ?? (max !== undefined && max < 0 ? max - 100 : 0);
  const width = (max ?? lo + 100) - lo;
  const extra = [0.125, 0.25, 0.5, 0.75, 0.875].map(t => Number((lo + width * t).toPrecision(12)));
  if (typeof step === 'number') for (const n of [1, 2, 3, 4]) extra.push(Number((lo + step * n).toPrecision(12)));
  const candidates = [...new Set([1.2345, 10, 50, ...extra, 0, 25, 32, 373.15, -40])].filter(x => acceptsUnitValue(field, x));
  const calibration = candidates.filter(x => x !== min && x !== max).slice(0, 3);
  const holdout = [...new Set([min, max, 0, 25, 32, 373.15, -40, ...candidates])]
    .filter((x): x is number => x !== undefined && acceptsUnitValue(field, x) && !calibration.includes(x)).slice(0, 6);
  return {calibration, holdout};
}

export function unitResult(from: UnitFieldEvidence, to: UnitFieldEvidence, input: number, format: UnitFormat) {
  const a = units[from.unit], b = units[to.unit];
  const value = (input - a.offset) / a.scale * b.scale + b.offset;
  if (format.digits === 'raw') return String(value);
  const text = value.toFixed(format.digits);
  return format.trim ? String(Number(text)) : text;
}

export function inferUnitFormat(from: UnitFieldEvidence, to: UnitFieldEvidence, samples: {input:number; output:string}[]): UnitFormat | undefined {
  if (new Set(samples.map(s => s.input)).size < 2 || new Set(samples.map(s => s.output)).size < 2) return;
  const matches = (format: UnitFormat) => samples.every(({input, output}) => unitResult(from, to, input, format) === output);
  if (matches({digits:'raw'})) return {digits:'raw'};
  for (let digits = 0; digits <= 8; digits++) {
    if (matches({digits})) return {digits};
    if (matches({digits, trim:true})) return {digits, trim:true};
  }
}

export function unitLabel(symbol: string) {
  return `${units[symbol].label} (${symbol})`;
}

export function unitDefinition(study: ConfirmedUnits): UnitInputDefinition {
  const id = (node: number) => `input${node + 1}`;
  return {
    fields: study.fields.map(({node, unit, min, max, step}) => ({
      id: id(node), label: unitLabel(unit), scale: units[unit].scale, offset: units[unit].offset, min, max, step,
    })),
    rules: study.rules.map(({source, target, format}) => ({source: id(source), target: id(target), format})),
  };
}

