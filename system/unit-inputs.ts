export interface UnitInputDefinition {
  fields: readonly {
    id: string;
    label: string;
    scale: number;
    offset: number;
    min?: number;
    max?: number;
    step?: number | 'any';
  }[];
  rules: readonly {
    source: string;
    target: string;
    format: {digits: number | 'raw'; trim?: true};
  }[];
}

export interface UnitInputProps {
  label?: string;
  onChange?: (source: string, values: Readonly<Record<string, number | null>>) => void;
}

export function unitInputs(
  definition: UnitInputDefinition,
): (props?: UnitInputProps) => {element: HTMLFieldSetElement; reset(): void} {
  if (!definition || !Array.isArray(definition.fields) || !Array.isArray(definition.rules) || definition.fields.length < 2) {
    throw new TypeError('A unit group needs fields and conversion rules.');
  }
  type Field = UnitInputDefinition['fields'][number];
  type Format = UnitInputDefinition['rules'][number]['format'];
  const fields = new Map<string, Field>();
  for (const field of definition.fields) {
    if (!field || typeof field.id !== 'string' || !field.id.trim() ||
      typeof field.label !== 'string' || !field.label.trim() || fields.has(field.id) ||
      !Number.isFinite(field.scale) || field.scale === 0 || !Number.isFinite(field.offset) ||
      (field.min !== undefined && !Number.isFinite(field.min)) ||
      (field.max !== undefined && !Number.isFinite(field.max)) ||
      (field.min !== undefined && field.max !== undefined && field.min >= field.max) ||
      (field.step !== undefined && field.step !== 'any' &&
        (!Number.isFinite(field.step) || field.step <= 0))) {
      throw new TypeError('Invalid or duplicate unit field.');
    }
    fields.set(field.id, {...field});
  }
  const rules = new Map<string, Map<string, Format>>();
  for (const rule of definition.rules) {
    if (!rule || !fields.has(rule.source) || !fields.has(rule.target) || rule.source === rule.target ||
      !rule.format ||
      (rule.format.digits !== 'raw' &&
        (!Number.isInteger(rule.format.digits) || rule.format.digits < 0 || rule.format.digits > 8)) ||
      (rule.format.trim !== undefined && rule.format.trim !== true) ||
      (rule.format.digits === 'raw' && rule.format.trim !== undefined)) {
      throw new TypeError('Invalid unit conversion rule.');
    }
    let targets = rules.get(rule.source);
    if (!targets) rules.set(rule.source, targets = new Map());
    if (targets.has(rule.target)) throw new TypeError('Duplicate unit conversion rule.');
    targets.set(rule.target, {...rule.format});
  }
  if (rules.size !== fields.size ||
    [...fields.keys()].some(id => rules.get(id)?.size !== fields.size - 1)) {
    throw new TypeError('Every unit field needs a rule to every other field.');
  }

  return function create(props: UnitInputProps = {}) {
    if (!props || (props.label !== undefined && typeof props.label !== 'string') ||
      (props.onChange !== undefined && typeof props.onChange !== 'function')) {
      throw new TypeError('Invalid unit input properties.');
    }
    const root = document.createElement('fieldset');
    root.className = 'ds-input-composition';
    const legend = document.createElement('legend');
    legend.textContent = props.label ?? '단위 변환';
    const group = document.createElement('div');
    group.className = 'ds-composition-fields';
    const error = document.createElement('p');
    error.className = 'ds-composition-error';
    error.setAttribute('role', 'status');
    error.setAttribute('aria-live', 'polite');
    const inputs = new Map<string, HTMLInputElement>();
    let invalid: HTMLInputElement | undefined;

    function blanks(): Readonly<Record<string, number | null>> {
      const values: Record<string, number | null> = Object.create(null);
      for (const id of fields.keys()) values[id] = null;
      return Object.freeze(values);
    }
    function clearError() {
      invalid?.removeAttribute('aria-invalid');
      invalid = undefined;
      error.textContent = '';
    }
    function showError(input: HTMLInputElement) {
      clearError();
      invalid = input;
      input.setAttribute('aria-invalid', 'true');
      error.textContent = '허용 범위에 맞는 숫자를 입력하세요.';
    }
    function clear(notify?: string) {
      clearError();
      for (const input of inputs.values()) input.value = '';
      if (notify !== undefined && props.onChange) props.onChange(notify, blanks());
    }
    for (const field of fields.values()) {
      const wrapper = document.createElement('div');
      wrapper.dataset.field = field.id;
      const label = document.createElement('label');
      const text = document.createElement('span');
      text.textContent = field.label;
      const input = document.createElement('input');
      input.type = 'number';
      input.className = 'ds-input';
      input.inputMode = 'decimal';
      if (field.min !== undefined) input.min = String(field.min);
      if (field.max !== undefined) input.max = String(field.max);
      if (field.step !== undefined) input.step = String(field.step);
      input.addEventListener('input', () => {
        if (input.value === '' && !input.validity.badInput) {
          clear(field.id);
          return;
        }
        const value = input.valueAsNumber;
        if (!Number.isFinite(value) || input.validity.badInput || input.validity.rangeUnderflow ||
          input.validity.rangeOverflow || (field.step !== undefined && input.validity.stepMismatch)) {
          showError(input);
          return;
        }
        const next: Record<string, number | null> = Object.create(null);
        const displays = new Map<string, string>();
        next[field.id] = value;
        for (const [id, target] of fields) {
          if (id === field.id) continue;
          const result = ((value - field.offset) / field.scale) * target.scale + target.offset;
          const format = rules.get(field.id)!.get(id)!;
          if (!Number.isFinite(result)) {
            showError(input);
            return;
          }
          const display = format.digits === 'raw' ? String(result) :
            format.trim ? String(Number(result.toFixed(format.digits))) : result.toFixed(format.digits);
          const epsilon = 8 * Number.EPSILON * Math.max(
            1, Math.abs(value), Math.abs(field.offset), Math.abs(target.offset), Math.abs(result),
            Math.abs(target.min ?? 0), Math.abs(target.max ?? 0),
          );
          if ((target.min !== undefined && result < target.min - epsilon) ||
            (target.max !== undefined && result > target.max + epsilon)) {
            showError(input);
            return;
          }
          next[id] = result;
          displays.set(id, display);
        }
        clearError();
        for (const [id, display] of displays) inputs.get(id)!.value = display;
        if (props.onChange) props.onChange(field.id, Object.freeze(next));
      });
      label.append(text, input);
      wrapper.append(label);
      group.append(wrapper);
      inputs.set(field.id, input);
    }
    root.append(legend, group, error);
    return {element: root, reset() { clear(); }};
  };
}
