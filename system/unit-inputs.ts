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
    // A converted boundary can carry binary rounding noise. A value shown
    // at the verified display precision must also be valid when typed back.
    if (rule.format.digits !== 'raw') {
      const target = fields.get(rule.target)!;
      for (const edge of ['min', 'max'] as const) {
        const limit = target[edge];
        if (limit === undefined) continue;
        const shown = Number(limit.toFixed(rule.format.digits));
        if (Math.abs(shown - limit) <= 8 * Number.EPSILON * Math.abs(limit)) {
          target[edge] = edge === 'min' ? Math.min(limit, shown) : Math.max(limit, shown);
        }
      }
    }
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
    const announcement = document.createElement('span');
    announcement.className = 'ds-unit-result';
    announcement.setAttribute('aria-live', 'polite');
    announcement.setAttribute('aria-atomic', 'true');
    const error = document.createElement('p');
    error.className = 'ds-composition-error';
    error.setAttribute('role', 'status');
    error.setAttribute('aria-live', 'polite');
    error.id = `ds-unit-error-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`;
    const inputs = new Map<string, HTMLInputElement>();
    const committed = new Map<HTMLInputElement, string>();
    let invalid: HTMLInputElement | undefined;

    function blanks(): Readonly<Record<string, number | null>> {
      const values: Record<string, number | null> = Object.create(null);
      for (const id of fields.keys()) values[id] = null;
      return Object.freeze(values);
    }
    function clearError(active?: HTMLInputElement) {
      if (invalid && invalid !== active) invalid.value = committed.get(invalid) ?? '';
      invalid?.setCustomValidity('');
      invalid?.removeAttribute('aria-invalid');
      invalid?.removeAttribute('aria-describedby');
      invalid = undefined;
      error.textContent = '';
    }
    function showError(input: HTMLInputElement, message: string) {
      clearError(input);
      invalid = input;
      announcement.textContent = '';
      let hasPreviousPeers = false;
      for (const [peer, value] of committed) {
        if (peer !== input && value !== '') {
          hasPreviousPeers = true;
          break;
        }
      }
      const guidance = `${input.labels![0].textContent}: ${message}${hasPreviousPeers ? ' 다른 칸에 표시된 값은 이전 결과입니다. 입력을 고치면 새 결과로 바뀝니다.' : ''}`;
      input.setCustomValidity(guidance);
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', error.id);
      error.textContent = guidance;
    }
    function clear(notify?: string) {
      clearError();
      for (const input of inputs.values()) {
        input.value = '';
        committed.set(input, '');
      }
      announcement.textContent = '모든 입력을 비웠습니다.';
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
      input.step = field.step === undefined ? 'any' : String(field.step);
      input.addEventListener('input', () => {
        if (input.value === '' && !input.validity.badInput) {
          clear(field.id);
          return;
        }
        const value = input.valueAsNumber;
        if (!Number.isFinite(value) || input.validity.badInput || input.validity.rangeUnderflow ||
          input.validity.rangeOverflow || input.validity.stepMismatch) {
          showError(input, `허용 범위에 맞는 숫자를 입력하세요.${field.min === undefined ? '' : ` 최소 ${field.min}.`}${field.max === undefined ? '' : ` 최대 ${field.max}.`}${field.step === undefined || field.step === 'any' ? '' : ` 간격 ${field.step}.`}`);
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
            showError(input, '환산 결과가 숫자로 표현할 수 있는 범위를 넘습니다.');
            return;
          }
          const display = format.digits === 'raw' ? String(result) :
            format.trim ? String(Number(result.toFixed(format.digits))) : result.toFixed(format.digits);
          const epsilon = 8 * Number.EPSILON * Math.max(
            1, Math.abs(value), Math.abs(field.offset), Math.abs(target.offset), Math.abs(result),
            Math.abs(target.min ?? 0), Math.abs(target.max ?? 0),
          );
          const displayed = Number(display);
          const targetStep = target.step;
          const steps = targetStep === undefined || targetStep === 'any' ? 0 :
            (displayed - (target.min ?? 0)) / targetStep;
          const actualSteps = targetStep === undefined || targetStep === 'any' ? 0 :
            (result - (target.min ?? 0)) / targetStep;
          if (!Number.isFinite(displayed) ||
            (target.min !== undefined && (result < target.min - epsilon || displayed < target.min - epsilon)) ||
            (target.max !== undefined && (result > target.max + epsilon || displayed > target.max + epsilon)) ||
            (targetStep !== undefined && targetStep !== 'any' &&
              (Math.abs(steps - Math.round(steps)) > 1e-9 ||
                Math.abs(actualSteps - Math.round(actualSteps)) > 1e-9))) {
            showError(input, `${target.label} 값이 허용 범위와 간격을 벗어납니다. 다른 값을 입력하세요.`);
            return;
          }
          next[id] = result;
          displays.set(id, display);
        }
        clearError(input);
        committed.set(input, input.value);
        let summary = '';
        for (const [id, display] of displays) {
          const targetInput = inputs.get(id)!;
          targetInput.value = display;
          committed.set(targetInput, display);
          summary += `${summary ? ', ' : ''}${fields.get(id)!.label} ${display}`;
        }
        announcement.textContent = summary;
        if (props.onChange) props.onChange(field.id, Object.freeze(next));
      });
      label.append(text, input);
      wrapper.append(label);
      group.append(wrapper);
      inputs.set(field.id, input);
      committed.set(input, '');
    }
    root.append(legend, group, error, announcement);
    return {element: root, reset() { clear(); }};
  };
}
