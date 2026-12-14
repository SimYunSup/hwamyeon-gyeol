export type ButtonVariant = 'primary' | 'outline' | 'soft' | 'ghost' | 'danger';
export type Size = 'sm' | 'md' | 'lg' | 'xl';
export type Tone = 'brand' | 'success' | 'danger' | 'neutral';
export interface ButtonOptions {
  icon?: Element;
  iconOnly?: boolean;
  variant?: ButtonVariant;
  size?: Size;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  onClick?: (event: MouseEvent) => void;
}
export function button(label: string, options: ButtonOptions = {}) {
  const el = document.createElement('button');
  el.className = 'ds-button';
  if (options.iconOnly && (!options.icon || !label.trim())) {
    throw new Error('아이콘 전용 버튼에는 아이콘과 접근 가능한 이름이 필요합니다.');
  }
  if (options.icon) {
    options.icon.setAttribute('aria-hidden', 'true');
    el.append(options.icon);
  }
  if (options.iconOnly) {
    el.dataset.iconOnly = 'true';
    el.setAttribute('aria-label', label);
  } else {
    el.append(label);
  }
  el.type = options.type ?? 'button';
  el.dataset.variant = options.variant ?? 'primary';
  el.dataset.size = options.size ?? 'md';
  el.disabled = options.disabled ?? false;
  if (options.onClick) el.addEventListener('click', options.onClick);
  return el;
}
export function badge(label: string, tone: Tone = 'brand') {
  const el = document.createElement('span');
  el.className = 'ds-badge';
  el.dataset.tone = tone;
  el.textContent = label;
  return el;
}
export function card(...children: (Node | string)[]) {
  const el = document.createElement('div');
  el.className = 'ds-card';
  el.append(...children);
  return el;
}
export interface FieldOptions {
  id: string;
  label: string;
  name?: string;
  type?: 'text' | 'date' | 'email' | 'search' | 'textarea';
  hint?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  maxLength?: number;
}
export function field(options: FieldOptions) {
  const root = document.createElement('div');
  root.className = 'ds-field';
  const label = document.createElement('label');
  label.htmlFor = options.id;
  label.textContent = options.label;
  const input =
    options.type === 'textarea' ? document.createElement('textarea') : document.createElement('input');
  if (input instanceof HTMLInputElement) input.type = options.type ?? 'text';
  input.id = options.id;
  input.name = options.name ?? options.id;
  input.className = 'ds-input';
  input.required = options.required ?? false;
  input.disabled = options.disabled ?? false;
  if (options.placeholder) input.placeholder = options.placeholder;
  if (options.maxLength !== undefined) input.maxLength = options.maxLength;
  root.append(label, input);
  const hint = document.createElement('span');
  hint.className = 'ds-hint';
  hint.id = `${input.id}-hint`;
  if (options.hint) {
    hint.textContent = options.hint;
    root.append(hint);
    input.setAttribute('aria-describedby', hint.id);
  }
  const error = document.createElement('span');
  error.className = 'ds-error';
  error.id = `${input.id}-error`;
  error.setAttribute('aria-live', 'polite');
  root.append(error);
  function setError(message: string) {
    error.textContent = message;
    input.setCustomValidity(message);
    input.setAttribute('aria-invalid', String(!!message));
    const ids = [options.hint ? hint.id : '', message ? error.id : ''].filter(Boolean);
    if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
    else input.removeAttribute('aria-describedby');
  }
  input.addEventListener('input', () => {
    if (error.textContent) setError('');
  });
  return { root, input, setError };
}
export interface Choice {
  value: string;
  label: string;
  disabled?: boolean;
  checked?: boolean;
}
export function chips(name: string, label: string, choices: readonly Choice[], multiple = false) {
  const root = document.createElement('fieldset');
  root.className = 'ds-choices';
  const legend = document.createElement('legend');
  legend.textContent = label;
  root.append(legend);
  for (const choice of choices) {
    const chip = document.createElement('label');
    chip.className = 'ds-chip';
    const input = document.createElement('input');
    input.name = name;
    input.value = choice.value;
    input.type = multiple ? 'checkbox' : 'radio';
    input.defaultChecked = choice.checked ?? false;
    input.disabled = choice.disabled ?? false;
    chip.append(input, choice.label);
    root.append(chip);
  }
  return root;
}
export function selection(label: string, items: readonly string[], onSelect: (index: number) => void) {
  const root = document.createElement('div');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', label);
  root.className = 'ds-choices';
  const buttons = items.map((item, index) => {
    const el = button(item, {
      onClick: () => {
        buttons.forEach((other, i) => other.setAttribute('aria-pressed', String(i === index)));
        onSelect(index);
      },
    });
    el.className = 'ds-tab';
    el.setAttribute('aria-pressed', String(index === 0));
    root.append(el);
    return el;
  });
  return root;
}
export function confirmDialog(options: {
  id: string;
  title: string;
  description: string;
  confirm: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'ds-dialog';
  const title = document.createElement('h2');
  title.id = `${options.id}-title`;
  title.textContent = options.title;
  const body = document.createElement('p');
  body.id = `${options.id}-body`;
  body.textContent = options.description;
  dialog.setAttribute('aria-labelledby', title.id);
  dialog.setAttribute('aria-describedby', body.id);
  const actions = document.createElement('div');
  actions.className = 'ds-actions';
  const cancel = button('취소', { variant: 'outline', onClick: () => dialog.close('cancel') });
  cancel.autofocus = true;
  actions.append(
    cancel,
    button(options.confirm, {
      variant: options.danger ? 'danger' : 'primary',
      onClick: () => {
        dialog.close('confirm');
        options.onConfirm();
      },
    }),
  );
  dialog.append(title, body, actions);
  return dialog;
}

export function stepper({
  label,
  min = 1,
  max,
  value = min,
  onChange,
}: {
  label: string;
  min?: number;
  max: number;
  value?: number;
  onChange?: (value: number) => void;
}) {
  if (![min, max, value].every(Number.isSafeInteger) || min > max || value < min || value > max)
    throw new RangeError('범위 안의 정수로 수량을 지정하세요.');
  const root = document.createElement('div');
  root.className = 'ds-stepper';
  root.role = 'group';
  root.ariaLabel = label;
  const field = document.createElement('input');
  field.type = 'number';
  field.min = String(min);
  field.max = String(max);
  field.ariaLabel = label;
  const minus = button('−', { variant: 'ghost', onClick: () => update(value - 1) });
  const plus = button('+', { variant: 'ghost', onClick: () => update(value + 1) });
  minus.ariaLabel = `${label} 줄이기`;
  plus.ariaLabel = `${label} 늘리기`;
  function update(next: number) {
    const previous = value;
    if (Number.isInteger(next)) value = Math.max(min, Math.min(max, next));
    field.value = String(value);
    minus.disabled = value === min;
    plus.disabled = value === max;
    if (previous !== value) onChange?.(value);
  }
  field.onchange = () => update(field.valueAsNumber);
  field.onkeydown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      update(field.valueAsNumber);
    } else if (event.key === 'Escape') update(value);
  };
  update(value);
  root.append(minus, field, plus);
  return root;
}

export function popover(trigger: HTMLButtonElement, content: Node | string) {
  const panel = document.createElement('div');
  panel.className = 'ds-popover';
  panel.popover = 'auto';
  panel.append(content);
  trigger.popoverTargetElement = panel;
  function place() {
    const box = trigger.getBoundingClientRect();
    const height = panel.offsetHeight;
    const top = box.bottom + 6 + height <= innerHeight ? box.bottom + 6 : box.top - height - 6;
    panel.style.left = `${Math.max(8, Math.min(innerWidth - panel.offsetWidth - 8, box.left))}px`;
    panel.style.top = `${Math.max(8, top)}px`;
  }
  panel.ontoggle = () => {
    if (panel.matches(':popover-open')) {
      place();
      window.addEventListener('resize', place);
      window.addEventListener('scroll', place, true);
    } else {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    }
  };
  return panel;
}

export function rating(label: string, value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 10) throw new RangeError('평점은 0~10입니다.');
  const root = document.createElement('span');
  root.className = 'ds-rating';
  root.role = 'img';
  root.ariaLabel = `${label} 10점 만점에 ${value.toFixed(1)}점`;
  for (let i = 0; i < 5; i++) {
    const star = document.createElement('span');
    star.textContent = '★';
    star.style.setProperty('--fill', `${Math.min(100, Math.max(0, (value / 2 - i) * 100))}%`);
    root.append(star);
  }
  const score = document.createElement('strong');
  score.textContent = value.toFixed(1);
  root.append(score);
  return root;
}

let scoreId = 0;
export function ratingInput(label: string, value = 0, onChange?: (score: number) => void) {
  if (![0, 2, 4, 6, 8, 10].includes(value)) throw new RangeError('별점 입력은 0 또는 2점 단위입니다.');
  const root = document.createElement('fieldset');
  root.className = 'ds-rating-input';
  root.ariaLabel = label;
  const name = `ds-score-${++scoreId}`;
  const result = document.createElement('output');
  function sync(score: number) {
    result.textContent = score ? `${score}점` : '미선택';
    root.querySelectorAll('label').forEach((el, i) => el.classList.toggle('is-filled', i * 2 < score));
  }
  for (let score = 2; score <= 10; score += 2) {
    const star = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = name;
    input.value = String(score);
    input.ariaLabel = `${score}점`;
    input.checked = score === value;
    input.onchange = () => {
      sync(score);
      onChange?.(score);
    };
    star.append('★', input);
    root.append(star);
  }
  root.append(result);
  sync(value);
  return root;
}
