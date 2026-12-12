export type ButtonVariant = 'primary' | 'outline' | 'soft' | 'ghost' | 'danger';
export type Size = 'sm' | 'md' | 'lg';
export type Tone = 'brand' | 'success' | 'danger' | 'neutral';
export interface ButtonOptions {
  variant?: ButtonVariant;
  size?: Size;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  onClick?: (event: MouseEvent) => void;
}
export function button(label: string, options: ButtonOptions = {}) {
  const el = document.createElement('button');
  el.className = 'ds-button';
  el.textContent = label;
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
