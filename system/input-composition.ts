import { sliderInput } from './number-inputs.ts';

export interface InputComposition {
  fields: readonly {
    id: string;
    label: string;
    kind: 'number' | 'slider' | 'sliderInput';
    targets: readonly string[];
    /** A null bound keeps a measured number input unbounded. */
    min?: number | null;
    max?: number | null;
    step?: number | 'any';
  }[];
  outputs: readonly { id: string; label: string; kind: 'output' | 'code' | 'preview' }[];
}

export interface InputCompositionProps {
  label: string;
  values: Readonly<Record<string, number>>;
  derive?: (target: string, source: string, values: Readonly<Record<string, number>>) => number;
  render?: (target: string, values: Readonly<Record<string, number>>) => string | Node;
  onChange?: (source: string, values: Readonly<Record<string, number>>) => void;
}

export function inputComposition(
  definition: InputComposition,
): (props: InputCompositionProps) => { element: HTMLFieldSetElement; reset(): void } {
  if (
    !definition ||
    !Array.isArray(definition.fields) ||
    !Array.isArray(definition.outputs) ||
    !definition.fields.length
  ) {
    throw new TypeError('A composition needs fields and an outputs list.');
  }
  const fields = new Map<string, InputComposition['fields'][number]>();
  const outputs = new Map<string, InputComposition['outputs'][number]>();
  for (const field of definition.fields) {
    if (
      !field ||
      typeof field.id !== 'string' ||
      !field.id.trim() ||
      typeof field.label !== 'string' ||
      !field.label.trim() ||
      !['number', 'slider', 'sliderInput'].includes(field.kind) ||
      !Array.isArray(field.targets) ||
      fields.has(field.id)
    ) {
      throw new TypeError('Invalid or duplicate composition field.');
    }
    const { min = 0, max = 100, step = 1 } = field;
    if ((field.kind !== 'number' && (min === null || max === null || step === 'any')) ||
        (min !== null && !Number.isFinite(min)) || (max !== null && !Number.isFinite(max)) ||
        (min !== null && max !== null && min >= max) ||
        (step !== 'any' && (!Number.isFinite(step) || step <= 0))) {
      throw new RangeError(`Invalid bounds for field ${field.id}.`);
    }
    fields.set(field.id, field);
  }
  for (const output of definition.outputs) {
    if (
      !output ||
      typeof output.id !== 'string' ||
      !output.id.trim() ||
      typeof output.label !== 'string' ||
      !output.label.trim() ||
      !['output', 'code', 'preview'].includes(output.kind) ||
      fields.has(output.id) ||
      outputs.has(output.id)
    ) {
      throw new TypeError('Invalid or duplicate composition result.');
    }
    outputs.set(output.id, output);
  }
  let hasFieldTarget = false;
  let hasEdge = false;
  for (const field of fields.values()) {
    const visited = new Set<string>();
    for (const target of field.targets) {
      if (
        typeof target !== 'string' ||
        target === field.id ||
        visited.has(target) ||
        (!fields.has(target) && !outputs.has(target))
      ) {
        throw new TypeError(`Invalid target for field ${field.id}.`);
      }
      visited.add(target);
      hasEdge = true;
      if (fields.has(target)) hasFieldTarget = true;
    }
  }
  if (!hasEdge) throw new TypeError('A composition needs at least one directed relationship.');

  function guidance(field: InputComposition['fields'][number]): string {
    const { min = 0, max = 100, step = 1 } = field;
    if (min !== null && max !== null && step !== 'any') return `허용 범위 ${min}~${max}, 간격 ${step}에 맞는 숫자를 입력하세요.`;
    return `숫자를 입력하세요.${min === null ? '' : ` 최솟값 ${min}.`}${max === null ? '' : ` 최댓값 ${max}.`}${step === 'any' ? '' : ` 간격 ${step}.`}`;
  }

  function valid(field: InputComposition['fields'][number], value: number): boolean {
    const { min = 0, max = 100, step = 1 } = field;
    if (!Number.isFinite(value) || (min !== null && value < min) || (max !== null && value > max)) return false;
    if (step === 'any') return true;
    const steps = (value - (min ?? 0)) / step;
    return Math.abs(steps - Math.round(steps)) <= 1e-9;
  }

  return function create(props: InputCompositionProps) {
    if (
      !props ||
      typeof props.label !== 'string' ||
      !props.label.trim() ||
      !props.values ||
      typeof props.values !== 'object' ||
      (hasFieldTarget && typeof props.derive !== 'function') ||
      (outputs.size > 0 && typeof props.render !== 'function')
    ) {
      throw new TypeError(
        'A composition needs a label, field values, and callbacks for its relationships and results.',
      );
    }
    const initial: Record<string, number> = Object.create(null);
    for (const field of fields.values()) {
      const value = Object.hasOwn(props.values, field.id) ? props.values[field.id] : NaN;
      if (!valid(field, value)) throw new RangeError(`Invalid initial value for field ${field.id}.`);
      initial[field.id] = value;
    }
    let current = Object.freeze(initial);
    const root = document.createElement('fieldset');
    root.className = 'ds-input-composition';
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
    });
    const legend = document.createElement('legend');
    legend.textContent = props.label;
    const fieldGroup = document.createElement('div');
    fieldGroup.className = 'ds-composition-fields';
    const resultGroup = document.createElement('div');
    resultGroup.className = 'ds-composition-results';
    const error = document.createElement('p');
    error.className = 'ds-composition-error';
    error.id = `ds-composition-error-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`;
    error.setAttribute('role', 'status');
    error.setAttribute('aria-live', 'polite');
    const controls = new Map<string, { inputs: HTMLInputElement[]; update(value: number): void }>();
    const resultNodes = new Map<string, HTMLElement>();
    let invalidSource: string | undefined;
    let invalidPair: string | undefined;

    function clearPairedError(except?: string) {
      if (invalidPair !== undefined && invalidPair !== except) {
        controls.get(invalidPair)?.update(current[invalidPair]);
        invalidPair = undefined;
      }
    }
    function clearError() {
      if (invalidSource !== undefined) {
        for (const input of controls.get(invalidSource)?.inputs ?? []) {
          if (input.getAttribute('aria-describedby') !== error.id) continue;
          input.removeAttribute('aria-invalid');
          input.removeAttribute('aria-describedby');
        }
      }
      invalidSource = undefined;
      error.textContent = '';
    }
    function showError(source: string, message: string) {
      clearPairedError(source);
      const previous = invalidSource;
      clearError();
      if (previous !== undefined && previous !== source) controls.get(previous)?.update(current[previous]);
      invalidSource = source;
      const inputs = controls.get(source)?.inputs ?? [];
      const active = inputs.find(input => input.matches(':focus')) ?? inputs.find(input => input.type === 'number') ?? inputs[0];
      active?.setAttribute('aria-invalid', 'true');
      active?.setAttribute('aria-describedby', error.id);
      error.textContent = message;
    }
    function renderResults(values: Readonly<Record<string, number>>, targets: Iterable<string>) {
      const rendered = new Map<string, string | Node>();
      for (const target of targets) {
        if (!outputs.has(target)) continue;
        const content = props.render!(target, values);
        if (typeof content !== 'string' && !(content instanceof Node))
          throw new TypeError('Result renderer must return text or a DOM node.');
        rendered.set(target, content);
      }
      return rendered;
    }
    function displayResults(rendered: Map<string, string | Node>) {
      for (const [target, content] of rendered) {
        const node = resultNodes.get(target)!;
        if (typeof content === 'string') node.textContent = content;
        else node.replaceChildren(content);
      }
    }
    function commit(source: string, value: number) {
      const field = fields.get(source)!;
      if (!valid(field, value)) {
        showError(source, guidance(field));
        return;
      }
      if (value === current[source]) {
        clearPairedError(source);
        if (invalidSource !== undefined) {
          const previous = invalidSource;
          clearError();
          controls.get(previous)?.update(current[previous]);
        }
        return;
      }
      const sourceDraft = Object.freeze({ ...current, [source]: value });
      let draft: Record<string, number> | undefined;
      let next: Readonly<Record<string, number>>;
      let rendered: Map<string, string | Node>;
      try {
        for (const target of field.targets) {
          const targetField = fields.get(target);
          if (!targetField) continue;
          const derived = props.derive!(target, source, sourceDraft);
          if (!valid(targetField, derived)) {
            controls.get(source)!.update(current[source]);
            showError(source, '연결된 값이 허용 범위를 벗어납니다. 다른 값을 입력하거나 초기화하세요.');
            return;
          }
          (draft ??= { ...sourceDraft })[target] = derived;
        }
        next = draft ? Object.freeze(draft) : sourceDraft;
        rendered = renderResults(next, field.targets);
      } catch (error) {
        controls.get(source)!.update(current[source]);
        throw error;
      }
      const previous = invalidSource;
      current = next;
      clearPairedError(source);
      clearError();
      if (previous !== undefined && previous !== source) controls.get(previous)?.update(current[previous]);
      for (const target of field.targets) {
        if (fields.has(target)) controls.get(target)!.update(current[target]);
      }
      displayResults(rendered);
      props.onChange?.(source, current);
    }

    for (const field of fields.values()) {
      const wrapper = document.createElement('div');
      wrapper.dataset.field = field.id;
      const disabled = field.targets.length === 0;
      if (field.kind === 'sliderInput') {
        const paired = sliderInput({
          label: field.label,
          value: current[field.id],
          min: field.min ?? 0,
          max: field.max ?? 100,
          step: typeof field.step === 'number' ? field.step : 1,
          disabled,
          onChange: (value) => commit(field.id, value),
          onInvalid: (invalid) => {
            // The paired numeric field already owns its live error; do not announce it twice.
            if (invalid) {
              clearPairedError(field.id);
              invalidPair = field.id;
              if (invalidSource !== undefined) {
                const previous = invalidSource;
                clearError();
                if (previous !== field.id) controls.get(previous)?.update(current[previous]);
              }
            } else if (invalidPair === field.id) {
              invalidPair = undefined;
            }
          },
        });
        // Even an edit back to the last committed value clears a derivation
        // error. Let the paired field install its own validation message next.
        paired.element.addEventListener('input', () => {
          if (invalidSource === field.id) clearError();
        }, true);
        wrapper.append(paired.element);
        controls.set(field.id, {
          inputs: Array.from(paired.element.querySelectorAll('input')),
          update: (value) => paired.update({ value }),
        });
      } else {
        const label = document.createElement('label');
        const text = document.createElement('span');
        text.textContent = field.label;
        const input = document.createElement('input');
        input.type = field.kind === 'number' ? 'number' : 'range';
        const { min = 0, max = 100, step = 1 } = field;
        if (min !== null) input.min = String(min);
        if (max !== null) input.max = String(max);
        input.step = String(step);
        input.value = String(current[field.id]);
        input.disabled = disabled;
        if (field.kind === 'number') {
          input.required = !disabled;
          input.inputMode = Number.isInteger(step) && Number.isInteger(min) ? 'numeric' : 'decimal';
        }
        input.addEventListener('input', () => {
          if (input.disabled) return;
          if (
            input.value === '' ||
            input.validity.badInput ||
            input.validity.rangeOverflow ||
            input.validity.rangeUnderflow ||
            input.validity.stepMismatch ||
            !Number.isFinite(input.valueAsNumber)
          ) {
            showError(field.id, guidance(field));
            return;
          }
          commit(field.id, input.valueAsNumber);
        });
        label.append(text, input);
        wrapper.append(label);
        controls.set(field.id, {
          inputs: [input],
          update: (value) => {
            input.value = String(value);
          },
        });
      }
      fieldGroup.append(wrapper);
    }
    for (const output of outputs.values()) {
      const wrapper = document.createElement('div');
      wrapper.dataset.result = output.id;
      const label = document.createElement('strong');
      label.textContent = output.label;
      const result = document.createElement(
        output.kind === 'output' ? 'output' : output.kind === 'code' ? 'pre' : 'div',
      );
      result.setAttribute('aria-label', output.label);
      if (output.kind === 'preview') result.setAttribute('role', 'img');
      wrapper.append(label, result);
      resultGroup.append(wrapper);
      resultNodes.set(output.id, result);
    }
    displayResults(renderResults(current, outputs.keys()));
    root.append(legend, fieldGroup, resultGroup, error);
    return {
      element: root,
      reset() {
        const rendered = renderResults(initial, outputs.keys());
        current = initial;
        clearError();
        for (const [id, control] of controls) control.update(current[id]);
        invalidPair = undefined;
        displayResults(rendered);
      },
    };
  };
}
