export interface HexColorInputProps {
  label: string;
  value: string;
  alpha?: boolean;
  onChange?: (value: string) => void;
  onInvalid?: (invalid: boolean) => void;
}

export function hexColorInput(props: HexColorInputProps): {element: HTMLDivElement; update(next: Partial<HexColorInputProps>): void} {
  const normalize = (value: string, alpha: boolean): string | null => {
    const match = /^#?([0-9a-f]+)$/i.exec(value.trim());
    if (!match || !([3, 6].includes(match[1].length) || (alpha && [4, 8].includes(match[1].length)))) return null;
    const digits = match[1].length <= 4
      ? [...match[1]].map(digit => digit + digit).join('') : match[1];
    return `#${digits.toUpperCase()}`;
  };

  const root = document.createElement('div');
  root.className = 'ds-hex-color-input';
  const label = document.createElement('label');
  label.className = 'ds-hex-color-label';
  const row = document.createElement('div');
  row.className = 'ds-hex-color-row';
  const swatch = document.createElement('input');
  swatch.type = 'color';
  swatch.className = 'ds-hex-color-swatch';
  const code = document.createElement('input');
  code.type = 'text';
  code.className = 'ds-hex-color-code';
  code.inputMode = 'text';
  code.spellcheck = false;
  code.autocomplete = 'off';
  code.required = true;
  const id = `ds-hex-color-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`;
  code.id = id;
  label.id = `${id}-label`;
  label.htmlFor = id;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-labelledby', label.id);
  const error = document.createElement('p');
  error.className = 'ds-hex-color-error';
  error.id = `${id}-error`;
  error.setAttribute('role', 'status');
  error.setAttribute('aria-live', 'polite');
  row.append(swatch, code);
  root.append(label, row, error);

  let current = {...props, alpha: props.alpha ?? false};
  let committed = normalize(current.value, current.alpha) ?? '';
  let invalid = false;
  const guidance = () => current.alpha
    ? '16진수 3·4·6·8자리로 입력하세요. 예: #1267AB80'
    : '16진수 3자리나 6자리를 입력하세요. 예: #1267AB';
  const setInvalid = (next: boolean) => {
    code.setCustomValidity(next ? guidance() : '');
    if (next) code.setAttribute('aria-invalid', 'true');
    else code.removeAttribute('aria-invalid');
    if (invalid === next) return;
    invalid = next;
    current.onInvalid?.(next);
  };
  const accept = (value: string) => {
    const changed = value !== committed;
    committed = value;
    current.value = value;
    swatch.value = value.slice(0, 7);
    setInvalid(false);
    if (changed) current.onChange?.(value);
  };
  const finish = () => {
    const value = normalize(code.value, current.alpha);
    if (value) {
      code.value = value;
      error.textContent = '';
      code.removeAttribute('aria-describedby');
      code.setAttribute('aria-description', guidance());
      root.removeAttribute('data-reveal-error');
      accept(value);
    } else {
      setInvalid(true);
      code.removeAttribute('aria-description');
      code.setAttribute('aria-describedby', error.id);
      error.textContent = guidance();
      root.setAttribute('data-reveal-error', '');
    }
  };

  code.addEventListener('input', () => {
    error.textContent = '';
    code.removeAttribute('aria-describedby');
    code.setAttribute('aria-description', guidance());
    root.removeAttribute('data-reveal-error');
    const value = normalize(code.value, current.alpha);
    const length = code.value.trim().replace(/^#/, '').length;
    // Short hex is accepted on completion, not while it is a prefix of a longer edit.
    if (!value || length === 3 || length === 4) {
      setInvalid(true);
      return;
    }
    accept(value);
  });
  code.addEventListener('blur', finish);
  code.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      finish();
    }
  });
  swatch.addEventListener('input', () => {
    const value = swatch.value.toUpperCase() + (current.alpha && committed.length === 9 ? committed.slice(-2) : '');
    code.value = value;
    error.textContent = '';
    code.removeAttribute('aria-describedby');
    code.setAttribute('aria-description', guidance());
    root.removeAttribute('data-reveal-error');
    accept(value);
  });

  const draw = () => {
    label.textContent = current.label;
    swatch.setAttribute('aria-label', `${current.label} 선택`);
    code.value = committed || current.value;
    swatch.value = committed ? committed.slice(0, 7) : '#000000';
    code.placeholder = current.alpha ? '#RRGGBBAA' : '#RRGGBB';
    code.setAttribute('aria-description', guidance());
    code.removeAttribute('aria-describedby');
    error.textContent = '';
    root.removeAttribute('data-reveal-error');
    // External resets do not publish validation or change events.
    invalid = false;
    code.setCustomValidity('');
    code.removeAttribute('aria-invalid');
    if (!committed) {
      code.setCustomValidity(guidance());
      code.setAttribute('aria-invalid', 'true');
      invalid = true;
    }
  };
  draw();
  return {element: root, update(next) {
    current = {...current, ...next};
    committed = normalize(current.value, current.alpha) ?? '';
    draw();
  }};
}
