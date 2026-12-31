export interface DimensionInputProps {
  label: string;
  width: number;
  height: number;
  unit?: string;
  locked?: boolean;
  max?: number;
  disabled?: boolean;
  onChange?: (size: {width: number; height: number; locked: boolean}) => void;
  onInvalid?: (invalid: boolean) => void;
}

export interface SliderInputProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onChange?: (value: number) => void;
  onInvalid?: (invalid: boolean) => void;
}

export function dimensionInput(props: DimensionInputProps): {element: HTMLDivElement; update(next: Partial<DimensionInputProps>): void} {
  const root = document.createElement('div');
  root.className = 'ds-dimension-input';
  const heading = document.createElement('div');
  heading.className = 'ds-number-heading';
  const title = document.createElement('strong');
  const unit = document.createElement('span');
  heading.append(title, unit);
  title.id = `ds-dimension-title-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-labelledby', title.id);
  const row = document.createElement('div');
  row.className = 'ds-dimension-row';
  const inputs = [document.createElement('input'), document.createElement('input')];
  const lock = document.createElement('button');
  lock.type = 'button';
  lock.className = 'ds-input-lock';
  lock.innerHTML = '<svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true" stroke="currentColor" stroke-width="1.6" fill="none"><rect x="2" y="8" width="12" height="9" rx="2"/><path class="ds-lock-shackle" d="M4 8V5a4 4 0 0 1 8 0v3"/><path d="M8 11v3"/></svg>';
  inputs.forEach((input, index) => {
    input.type = 'number';
    input.min = '1';
    input.step = '1';
    input.required = true;
    input.inputMode = 'numeric';
    const label = document.createElement('label');
    label.append(index === 0 ? '너비' : '높이', input);
    if (index === 0) row.append(label, lock);
    else row.append(label);
  });
  const error = document.createElement('p');
  error.className = 'ds-number-error';
  error.setAttribute('role', 'status');
  error.setAttribute('aria-live', 'polite');
  error.id = `${title.id}-error`;
  root.append(heading, row, error);

  let current = {...props, unit: props.unit ?? '', locked: props.locked ?? true, disabled: props.disabled ?? false};
  let ratio = current.width / current.height;
  let invalid = false;
  let invalidInput: HTMLInputElement | undefined;
  const setInvalid = (next: boolean, source?: HTMLInputElement, message = '') => {
    const previous = invalid;
    if (!previous && !next) return;
    if (invalidInput && invalidInput !== source) {
      invalidInput.value = String(invalidInput === inputs[0] ? current.width : current.height);
    }
    invalid = next;
    invalidInput = next ? source : undefined;
    inputs.forEach(input => {
      input.setCustomValidity('');
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    });
    if (next && source) {
      message = `${source.ariaLabel}: ${message}`;
      source.setCustomValidity(message);
      source.setAttribute('aria-invalid', 'true');
      source.setAttribute('aria-describedby', error.id);
    }
    error.textContent = message;
    lock.disabled = current.disabled || next;
    if (previous !== next) current.onInvalid?.(next);
  };
  const draw = () => {
    title.textContent = current.label;
    unit.textContent = current.unit;
    unit.hidden = !current.unit;
    inputs.forEach((input, index) => {
      input.value = String(index === 0 ? current.width : current.height);
      input.disabled = current.disabled;
      input.max = current.max === undefined ? '' : String(current.max);
      input.setAttribute('aria-label', `${index === 0 ? '너비' : '높이'}${current.unit ? ` (${current.unit})` : ''}`);
      input.setCustomValidity('');
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    });
    lock.disabled = current.disabled;
    lock.setAttribute('aria-pressed', String(current.locked));
    lock.setAttribute('aria-label', '가로세로 비율 고정');
    error.textContent = '';
    invalid = false;
    invalidInput = undefined;
  };
  inputs.forEach((input, index) => input.addEventListener('input', () => {
    if (current.disabled) return;
    const value = Number(input.value);
    const valid = input.value !== '' && !input.validity.badInput &&
      Number.isSafeInteger(value) && value > 0 && !input.validity.rangeOverflow &&
      (current.max === undefined || value <= current.max);
    if (!valid) {
      setInvalid(true, input, current.max === undefined
        ? '1 이상의 정수를 입력하세요.'
        : `1~${current.max} 사이의 정수를 입력하세요.`);
      return;
    }
    const next = {width: index === 0 ? value : current.width,
      height: index === 1 ? value : current.height, locked: current.locked};
    if (current.locked) {
      if (index === 0) next.height = Math.max(1, Math.round(value / ratio));
      else next.width = Math.max(1, Math.round(value * ratio));
      if (!Number.isSafeInteger(next.width) || !Number.isSafeInteger(next.height) ||
        (current.max !== undefined && (next.width > current.max || next.height > current.max))) {
        setInvalid(true, input, '비율을 유지하면 허용 범위를 넘습니다. 더 작은 값을 입력하세요.');
        return;
      }
    }
    const changed = next.width !== current.width || next.height !== current.height;
    if (!current.locked) ratio = next.width / next.height;
    current = {...current, ...next};
    inputs[1 - index].value = String(index === 0 ? next.height : next.width);
    setInvalid(false);
    if (changed) current.onChange?.(next);
  }));
  lock.addEventListener('click', () => {
    if (current.disabled || invalid) return;
    current.locked = !current.locked;
    ratio = current.width / current.height;
    lock.setAttribute('aria-pressed', String(current.locked));
    current.onChange?.({width: current.width, height: current.height, locked: current.locked});
  });
  draw();
  return {element: root, update(next) {
    current = {...current, ...next};
    if ('width' in next || 'height' in next || 'locked' in next) {
      ratio = current.width / current.height;
    }
    draw();
  }};
}

export function sliderInput(props: SliderInputProps): {element: HTMLDivElement; update(next: Partial<SliderInputProps>): void} {
  const root = document.createElement('div');
  root.className = 'ds-slider-input';
  const heading = document.createElement('div');
  heading.className = 'ds-number-heading';
  const title = document.createElement('strong');
  heading.append(title);
  title.id = `ds-slider-title-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-labelledby', title.id);
  const row = document.createElement('div');
  row.className = 'ds-slider-row';
  const range = document.createElement('input');
  range.type = 'range';
  const numberLabel = document.createElement('label');
  const number = document.createElement('input');
  number.type = 'number';
  number.required = true;
  number.inputMode = 'decimal';
  const unit = document.createElement('span');
  numberLabel.append(number, unit);
  row.append(range, numberLabel);
  const error = document.createElement('p');
  error.className = 'ds-number-error';
  error.setAttribute('role', 'status');
  error.setAttribute('aria-live', 'polite');
  error.id = `${title.id}-error`;
  root.append(heading, row, error);

  let current = {...props, min: props.min ?? 0, max: props.max ?? 100,
    step: props.step ?? 1, unit: props.unit ?? '', disabled: props.disabled ?? false};
  let invalid = false;
  const setInvalid = (next: boolean, message = '') => {
    const previous = invalid;
    invalid = next;
    if (next) {
      number.setAttribute('aria-invalid', 'true');
      number.setAttribute('aria-describedby', error.id);
    } else {
      number.removeAttribute('aria-invalid');
      number.removeAttribute('aria-describedby');
    }
    error.textContent = message;
    if (previous !== next) current.onInvalid?.(next);
  };
  const draw = () => {
    title.textContent = current.label;
    unit.textContent = current.unit;
    unit.hidden = !current.unit;
    range.min = number.min = String(current.min);
    range.max = number.max = String(current.max);
    range.step = number.step = String(current.step);
    // A new min, max or step can move the thumb even without a new value.
    range.value = String(current.value);
    current.value = range.valueAsNumber;
    number.value = range.value;
    range.disabled = number.disabled = current.disabled;
    range.setAttribute('aria-label', `${current.label} 슬라이더${current.unit ? ` (${current.unit})` : ''}`);
    number.setAttribute('aria-label', `${current.label} 수치${current.unit ? ` (${current.unit})` : ''}`);
    number.removeAttribute('aria-invalid');
    number.removeAttribute('aria-describedby');
    error.textContent = '';
    invalid = false;
  };
  range.addEventListener('input', () => {
    if (current.disabled) return;
    const value = Number(range.value);
    const changed = value !== current.value;
    current.value = value;
    number.value = range.value;
    setInvalid(false);
    if (changed) current.onChange?.(value);
  });
  number.addEventListener('input', () => {
    if (current.disabled) return;
    const value = Number(number.value);
    const valid = number.value !== '' && Number.isFinite(value) && !number.validity.badInput &&
      value >= current.min && value <= current.max && !number.validity.stepMismatch;
    if (!valid) {
      setInvalid(true, `${current.label}: ${current.min}~${current.max}${current.unit ? ` ${current.unit}` : ''} 범위에서 간격 ${current.step}에 맞는 숫자를 입력하세요.`);
      return;
    }
    const changed = value !== current.value;
    current.value = value;
    range.value = number.value;
    setInvalid(false);
    if (changed) current.onChange?.(value);
  });
  draw();
  return {element: root, update(next) {
    current = {...current, ...next};
    draw();
  }};
}
