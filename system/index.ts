import { tabTarget } from './tab-target.ts';
export { cardCheckbox, cardRadio } from './card-choice.ts';
export type { CardCheckboxProps, CardRadioProps } from './card-choice-props.ts';
export { dimensionInput, sliderInput } from './number-inputs.ts';
export type { DimensionInputProps, SliderInputProps } from './number-inputs.ts';
export { hexColorInput, type HexColorInputProps } from './hex-color-input.ts';
export { inputComposition } from './input-composition.ts';
export type { InputComposition, InputCompositionProps } from './input-composition.ts';
export { unitInputs } from './unit-inputs.ts';
export type { UnitInputDefinition, UnitInputProps } from './unit-inputs.ts';

export type ButtonVariant = 'primary' | 'outline' | 'soft' | 'ghost' | 'danger';
export const buttonSizes = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
export type Size = (typeof buttonSizes)[number];
export type Tone = 'brand' | 'success' | 'danger' | 'neutral' | 'attention';
export interface StatusBannerProps {
  title: string;
  description: string;
  action: HTMLAnchorElement | HTMLButtonElement;
}

/** Static context with one separate, native link or button. */
export function statusBanner({title, description, action}: StatusBannerProps): HTMLElement {
  const root = document.createElement('div');
  root.className = 'ds-status-banner';
  root.setAttribute('role', 'note');
  const inner = document.createElement('div');
  inner.className = 'ds-status-banner__inner';
  const message = document.createElement('div');
  message.className = 'ds-status-banner__message';
  const heading = document.createElement('strong');
  heading.className = 'ds-status-banner__title';
  heading.textContent = title;
  const body = document.createElement('span');
  body.className = 'ds-status-banner__description';
  body.textContent = description;
  message.append(heading, body);
  action.classList.add('ds-status-banner__action');
  inner.append(message, action);
  root.append(inner);
  return root;
}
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
  if (!label.trim()) throw new Error('버튼에는 접근 가능한 이름이 필요합니다.');
  if (options.iconOnly && !options.icon) {
    throw new Error('아이콘 전용 버튼에는 아이콘과 접근 가능한 이름이 필요합니다.');
  }
  const el = document.createElement('button');
  el.className = 'ds-button';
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
export function toggleSwitch(label: string, checked: boolean, change: (checked: boolean) => void) {
  const control = button(label, {
    variant: 'ghost',
    onClick() {
      checked = !checked;
      control.setAttribute('aria-checked', String(checked));
      change(checked);
    },
  });
  control.classList.add('ds-switch');
  control.setAttribute('role', 'switch');
  control.setAttribute('aria-checked', String(checked));
  return control;
}

export function pagination(label: string, pages: number, initial: number, change: (page: number) => void) {
  if (!Number.isSafeInteger(pages) || !Number.isSafeInteger(initial) || initial < 1 || initial > pages)
    throw new RangeError('유효한 쪽 번호를 지정하세요.');
  const root = document.createElement('nav');
  root.ariaLabel = label;
  root.className = 'ds-pagination';
  let current = initial;
  function render() {
    const start = Math.max(1, Math.min(current - 2, pages - 4));
    root.replaceChildren();
    function link(page: number, text: string, selected = false) {
      const control = button(text, {
        variant: selected ? 'primary' : 'ghost',
        disabled: page < 1 || page > pages,
        onClick() {
          if (page === current) return;
          current = page;
          render();
          root.querySelector<HTMLButtonElement>('[aria-current]')!.focus();
          change(page);
        },
      });
      if (selected) control.setAttribute('aria-current', 'page');
      root.append(control);
    }
    link(current - 1, '이전');
    for (let page = start; page <= Math.min(pages, start + 4); page++)
      link(page, String(page), current === page);
    link(current + 1, '다음');
  }
  render();
  return root;
}

// Hover can open a disclosure while keyboard focus is elsewhere, even in a
// shadow tree. Listen only while open, and never move unrelated focus.
function watchDisclosure(root: HTMLElement, dismiss: (returnFocus: boolean) => void, outsideClick = false) {
  const controller = new AbortController();
  const { signal } = controller;
  const doc = root.ownerDocument;
  doc.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    dismiss(root.matches(':focus-within'));
  }, { capture: true, signal });
  if (outsideClick) doc.addEventListener('pointerdown', event => {
    if (!event.composedPath().includes(root)) dismiss(false);
  }, { signal });
  const removal = new MutationObserver(() => {
    if (!root.isConnected) dismiss(false);
  });
  // Only removal of the control or one of its ancestors matters.
  for (let node = root.parentNode; node; node = node instanceof ShadowRoot ? node.host : node.parentNode) {
    removal.observe(node, { childList: true });
  }
  return () => {
    controller.abort();
    removal.disconnect();
  };
}

export function tooltip(trigger: HTMLButtonElement, description: string) {
  const root = document.createElement('span');
  root.className = 'ds-tooltip';
  const tip = document.createElement('span');
  tip.id = `tip-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`;
  tip.role = 'tooltip';
  tip.textContent = description;
  tip.hidden = true;
  const previous = trigger.getAttribute('aria-describedby');
  trigger.setAttribute('aria-describedby', previous ? `${previous} ${tip.id}` : tip.id);
  let stop: (() => void) | undefined;
  function show() {
    if (!tip.hidden) return;
    tip.hidden = false;
    stop = watchDisclosure(root, hide);
  }
  function hide() {
    tip.hidden = true;
    stop?.();
    stop = undefined;
  }
  root.addEventListener('mouseenter', show);
  trigger.addEventListener('focus', show);
  root.addEventListener('mouseleave', () => {
    if (!trigger.matches(':focus')) hide();
  });
  trigger.addEventListener('blur', () => {
    if (!root.matches(':hover')) hide();
  });
  root.append(trigger, tip);
  return root;
}

export function stepIndicator(labels: readonly string[], current: number) {
  if (!Number.isInteger(current) || current < 0 || current >= labels.length)
    throw new RangeError('유효한 단계를 지정하세요.');
  const steps = document.createElement('ol');
  steps.className = 'ds-steps';
  labels.forEach((text, i) => {
    const item = document.createElement('li');
    const number = document.createElement('span');
    number.className = 'ds-step-number';
    number.textContent = String(i + 1).padStart(2, '0');
    number.setAttribute('aria-hidden', 'true');
    item.append(number, text);
    if (i < current) item.dataset.completed = '';
    if (i === current) item.setAttribute('aria-current', 'step');
    steps.append(item);
  });
  return steps;
}

export function spinner(label: string) {
  const status = document.createElement('span');
  status.role = 'status';
  status.className = 'ds-spinner';
  status.textContent = label;
  return status;
}

export function notification() {
  const root = document.createElement('div');
  root.className = 'ds-message';
  const status = document.createElement('span');
  status.role = 'status';
  root.append(status);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let returnFocus: HTMLElement | null = null;
  function clear() {
    clearTimeout(timer);
    const action = status.nextElementSibling;
    const restore = action?.matches(':focus-within');
    const trigger = returnFocus;
    returnFocus = null;
    status.textContent = '';
    action?.remove();
    if (!restore) return;
    if (trigger && !trigger.matches('[aria-disabled="true"]')) trigger.focus();
    if (!trigger?.matches(':focus-within')) {
      status.textContent = '알림이 닫혔습니다.';
      root.tabIndex = -1;
      root.focus();
    }
  }
  function show(text: string, action?: { label: string; run: () => void }) {
    clear();
    status.textContent = text;
    if (action) {
      let opener = document.activeElement;
      while (opener?.shadowRoot?.activeElement) opener = opener.shadowRoot.activeElement;
      if (opener instanceof HTMLElement && opener !== document.body && !root.contains(opener)) returnFocus = opener;
      const control = button(action.label, {
        variant: 'ghost',
        size: 'sm',
        onClick() {
          action.run();
          if (status.nextElementSibling === control) clear();
        },
      });
      root.append(control);
    } else timer = setTimeout(clear, 5000);
  }
  return { root, show, clear };
}

export function badge(label: string, tone: Tone = 'brand') {
  const el = document.createElement('span');
  el.className = 'ds-badge';
  el.dataset.tone = tone;
  el.textContent = label;
  return el;
}
export function cardLink(href: string, content: readonly (Node | string)[], current = false) {
  const link = document.createElement('a');
  link.className = 'ds-card-link';
  link.href = href;
  if (current) link.setAttribute('aria-current', 'page');
  link.append(...content);
  return link;
}

let dropdownId = 0;
// The current destination remains a link. The adjacent disclosure only opens sibling links.
export function linkDropdown(
  label: string,
  current: string,
  options: readonly { name: string; href: string }[],
) {
  const root = document.createElement('div');
  root.className = 'ds-link-dropdown';
  const active = options.find((option) => option.href === current);
  if (!active) throw new Error('현재 링크가 선택지에 없습니다.');
  const destination = document.createElement('a');
  destination.href = active.href;
  destination.textContent = active.name;
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.ariaLabel = label;
  const panel = document.createElement('nav');
  panel.ariaLabel = label;
  panel.id = `ds-dropdown-${++dropdownId}`;
  trigger.setAttribute('aria-controls', panel.id);
  for (const option of options) {
    const link = document.createElement('a');
    link.href = option.href;
    link.textContent = option.name;
    if (option.href === current) link.setAttribute('aria-current', 'true');
    panel.append(link);
  }
  let stop: (() => void) | undefined;
  function setOpen(open: boolean) {
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
      stop = watchDisclosure(root, returnFocus => {
        setOpen(false);
        if (returnFocus) trigger.focus();
      }, true);
    } else {
      stop?.();
      stop = undefined;
    }
  }
  trigger.onclick = () => setOpen(panel.hidden);
  destination.onpointerenter = (event) => {
    if (event.pointerType === 'mouse') setOpen(true);
  };
  root.onpointerleave = () => {
    if (!root.matches(':focus-within')) setOpen(false);
  };
  root.addEventListener('focusout', (event) => {
    if (!root.contains(event.relatedTarget as Node | null)) setOpen(false);
  });
  root.onkeydown = (event) => {
    if (event.key === 'ArrowDown' && event.target === trigger) {
      event.preventDefault();
      setOpen(true);
      panel.querySelector('a')!.focus();
    }
  };
  setOpen(false);
  root.append(destination, trigger, panel);
  return root;
}

export function card(...children: (Node | string)[]) {
  const el = document.createElement('div');
  el.className = 'ds-card';
  el.append(...children);
  return el;
}
export function dataTable(
  label: string,
  headings: readonly string[],
  rows: readonly (readonly string[])[],
  {rowHeader = 0, emphasis}: {rowHeader?: number; emphasis?: number} = {},
) {
  const region = document.createElement('div');
  region.className = 'ds-table-region';
  region.role = 'region';
  region.ariaLabel = `${label} 가로 스크롤`;
  region.tabIndex = 0;
  const table = document.createElement('table');
  table.className = 'ds-table';
  table.ariaLabel = label;
  const header = table.createTHead().insertRow();
  headings.forEach((title, i) => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = title;
    if (i === rowHeader) th.className = 'ds-row-heading';
    header.append(th);
  });
  const body = table.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    values.forEach((value, i) => {
      const cell = document.createElement(i === rowHeader ? 'th' : 'td');
      if (i === rowHeader) {
        cell.scope = 'row';
        cell.className = 'ds-row-heading';
      } else if (i === emphasis) cell.className = 'ds-emphasis';
      cell.textContent = value;
      row.append(cell);
    });
  }
  region.append(table);
  return region;
}

export interface FieldOptions {
  id: string;
  label: string;
  name?: string;
  type?: 'text' | 'date' | 'email' | 'search' | 'textarea';
  hint?: string;
  placeholder?: string;
  borderless?: boolean;
  required?: boolean;
  disabled?: boolean;
  maxLength?: number;
}
export function field(options: FieldOptions) {
  const root = document.createElement('div');
  root.className = 'ds-field';
  const label = document.createElement('label');
  label.htmlFor = options.id;
  label.textContent = options.required ? `${options.label} (필수)` : options.label;
  const input =
    options.type === 'textarea' ? document.createElement('textarea') : document.createElement('input');
  if (input instanceof HTMLInputElement) input.type = options.type ?? 'text';
  input.id = options.id;
  input.name = options.name ?? options.id;
  input.className = 'ds-input';
  if (options.borderless) input.dataset.borderless = '';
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
export function selection(label: string, items: readonly string[], onSelect: (index: number) => void, initial = 0) {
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
    el.setAttribute('aria-pressed', String(index === initial));
    root.append(el);
    return el;
  });
  return root;
}
let tabSetId = 0;
export function tabs(label: string, items: readonly { label: string; panel: HTMLElement }[]) {
  const root = document.createElement('div');
  const list = document.createElement('div');
  list.role = 'tablist';
  list.ariaLabel = label;
  root.className = 'ds-tabs';
  root.append(list);
  const prefix = `ds-tabs-${++tabSetId}`;
  const triggers = items.map(({ label, panel }, index) => {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.role = 'tab';
    trigger.textContent = label;
    trigger.id = `${prefix}-${index}`;
    panel.id = `${trigger.id}-panel`;
    panel.role = 'tabpanel';
    panel.tabIndex = 0;
    panel.setAttribute('aria-labelledby', trigger.id);
    trigger.setAttribute('aria-controls', panel.id);
    trigger.onclick = () => activate(index);
    trigger.onkeydown = (event) => {
      const target = tabTarget(event.key, index, items.length);
      if (target === undefined) return;
      event.preventDefault();
      activate(target);
      triggers[target].focus();
    };
    list.append(trigger);
    root.append(panel);
    return trigger;
  });
  function activate(index: number) {
    triggers.forEach((trigger, i) => {
      trigger.tabIndex = i === index ? 0 : -1;
      trigger.ariaSelected = String(i === index);
      items[i].panel.hidden = i !== index;
    });
  }
  activate(0);
  return root;
}

export function modal(options: {
  id: string;
  title: string;
  content: Node;
  actions?: Node;
  presentation?: 'standard' | 'media';
}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'ds-dialog';
  dialog.dataset.presentation = options.presentation ?? 'standard';
  const heading = document.createElement('h2');
  heading.id = `${options.id}-title`;
  heading.textContent = options.title;
  dialog.setAttribute('aria-labelledby', heading.id);
  const close = button('닫기', {
    variant: 'ghost',
    onClick: () => dialog.close('cancel'),
  });
  close.classList.add('ds-modal-close');
  close.setAttribute('aria-label', '닫기');
  close.textContent = '×';
  const header = document.createElement('div');
  header.className = 'ds-modal-header';
  header.append(heading, close);
  dialog.append(header, options.content);
  if (options.actions) {
    if (options.presentation === 'media') header.insertBefore(options.actions, close);
    else dialog.append(options.actions);
  }
  return dialog;
}

export function carousel(label: string, items: readonly HTMLElement[], perPage = 1) {
  if (!Number.isSafeInteger(perPage) || perPage < 1) throw new RangeError('묶음 크기는 양의 정수입니다.');
  const root = document.createElement('div');
  root.className = 'ds-carousel';
  root.role = 'region';
  root.ariaLabel = label;
  root.ariaRoleDescription = '캐러셀';
  const track = document.createElement('div');
  track.className = 'ds-carousel-track';
  track.style.gridTemplateColumns = `repeat(${perPage}, minmax(0, 1fr))`;
  track.append(...items);
  root.append(track);
  const count = Math.ceil(items.length / perPage);
  if (count < 2) return root;
  let current = 0;
  const controls = document.createElement('div');
  controls.className = 'ds-carousel-controls';
  const arrow = (step: number, name: string) => {
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 20 20');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', step < 0 ? 'M13 4l-6 6 6 6' : 'M7 4l6 6-6 6');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.6');
    path.setAttribute('fill', 'none');
    icon.append(path);
    return button(name, {
      variant: 'ghost',
      icon,
      iconOnly: true,
      onClick: () => show(current + step),
    });
  };
  const prev = arrow(-1, '이전 묶음');
  const next = arrow(1, '다음 묶음');
  const dots = Array.from({ length: count }, (_, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'ds-button ds-carousel-dot';
    dot.dataset.variant = 'ghost';
    dot.ariaLabel = `총 ${count}개 중 ${i + 1}번째 묶음`;
    dot.addEventListener('click', () => show(i));
    return dot;
  });
  const announcement = document.createElement('span');
  announcement.className = 'ds-carousel-status';
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-live', 'polite');
  announcement.setAttribute('aria-atomic', 'true');
  function show(index: number) {
    const nextIndex = Math.min(count - 1, Math.max(0, index));
    if (nextIndex === current && announcement.textContent) return;
    current = nextIndex;
    items.forEach((item, i) => {
      item.hidden = Math.floor(i / perPage) !== current;
    });
    prev.setAttribute('aria-disabled', String(current === 0));
    next.setAttribute('aria-disabled', String(current === count - 1));
    dots.forEach((dot, i) => {
      if (current === i) dot.setAttribute('aria-current', 'page');
      else dot.removeAttribute('aria-current');
    });
    announcement.textContent = `${count}개 중 ${current + 1}번째 묶음`;
  }
  controls.onkeydown = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(current + (event.key === 'ArrowRight' ? 1 : -1));
  };
  controls.append(prev, ...dots, next);
  root.append(controls, announcement);
  show(0);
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
  const body = document.createElement('p');
  body.id = `${options.id}-body`;
  body.textContent = options.description;
  const actions = document.createElement('div');
  actions.className = 'ds-actions';
  const dialog = modal({
    id: options.id,
    title: options.title,
    content: body,
    actions,
  });
  dialog.setAttribute('aria-describedby', body.id);
  const cancel = button('취소', {
    variant: 'outline',
    onClick: () => dialog.close('cancel'),
  });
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
  field.step = '1';
  field.required = true;
  field.ariaLabel = label;
  const feedback = document.createElement('span');
  feedback.id = `ds-stepper-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`;
  feedback.className = 'ds-stepper-feedback';
  feedback.setAttribute('aria-live', 'polite');
  field.setAttribute('aria-describedby', feedback.id);
  const minus = button('−', {
    variant: 'ghost',
    onClick: () => {
      if (feedback.textContent) field.focus();
      else update(value - 1);
    },
  });
  const plus = button('+', {
    variant: 'ghost',
    onClick: () => {
      if (feedback.textContent) field.focus();
      else update(value + 1);
    },
  });
  minus.ariaLabel = `${label} 줄이기`;
  plus.ariaLabel = `${label} 늘리기`;
  function update(next: number) {
    if (next < min || next > max || next === value) return;
    value = next;
    field.value = String(value);
    minus.setAttribute('aria-disabled', String(value === min));
    plus.setAttribute('aria-disabled', String(value === max));
    onChange?.(value);
  }
  function commit() {
    const next = field.valueAsNumber;
    if (!field.validity.valid || !Number.isSafeInteger(next) || next < min || next > max) {
      feedback.textContent = `${min}부터 ${max}까지의 정수를 입력하세요.`;
      field.setAttribute('aria-invalid', 'true');
      return;
    }
    feedback.textContent = '';
    field.removeAttribute('aria-invalid');
    update(next);
  }
  field.addEventListener('change', commit);
  field.addEventListener('input', () => {
    if (feedback.textContent && field.validity.valid && Number.isSafeInteger(field.valueAsNumber)) {
      feedback.textContent = '';
      field.removeAttribute('aria-invalid');
    }
  });
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Escape') {
      field.value = String(value);
      feedback.textContent = '';
      field.removeAttribute('aria-invalid');
    }
  });
  field.value = String(value);
  minus.setAttribute('aria-disabled', String(value === min));
  plus.setAttribute('aria-disabled', String(value === max));
  root.append(minus, field, plus, feedback);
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

interface RatingScale {
  count?: number;
  max?: number;
}

function validateScale(count: number, max: number, value: number) {
  if (!Number.isSafeInteger(count) || count < 1 || !Number.isFinite(max) || max <= 0 ||
      !Number.isFinite(value) || value < 0 || value > max) throw new RangeError('표시 단위와 점수 범위를 확인하세요.');
}

export function rating(label: string, value: number, {
  count = 5, max = 10, unit = '점', icon, showValue = true,
}: RatingScale & {unit?: string; icon?: (filled: boolean) => HTMLElement; showValue?: boolean} = {}) {
  validateScale(count, max, value);
  const root = document.createElement('span');
  root.className = 'ds-rating';
  root.role = 'img';
  const display = unit === '점' ? value.toFixed(1) : String(value);
  root.ariaLabel = unit === '점' ? `${label} ${max}점 만점에 ${display}점` : `${label} ${max}${unit} 중 ${display}${unit}`;
  if (icon) root.dataset.symbol = 'custom';
  for (let i = 0; i < count; i++) {
    const symbol = document.createElement('span');
    const fill = Math.min(1, Math.max(0, value * count / max - i));
    if (icon) {
      symbol.dataset.filled = String(fill > 0);
      symbol.append(icon(fill > 0));
    } else {
      symbol.textContent = '★';
      symbol.style.setProperty('--fill', `${fill * 100}%`);
    }
    root.append(symbol);
  }
  if (showValue) {
    const score = document.createElement('strong');
    score.textContent = display;
    root.append(score);
  }
  return root;
}

export function stepSlider({
  label,
  options,
  index = 0,
  onChange,
}: {
  label: string;
  options: readonly string[];
  index?: number;
  onChange?: (index: number) => void;
}) {
  if (options.length < 2) throw new RangeError('눈금이 두 개 이상 필요합니다.');
  const root = document.createElement('div');
  root.className = 'ds-step-slider';
  const field = document.createElement('input');
  field.type = 'range';
  field.min = '0';
  field.max = String(options.length - 1);
  field.ariaLabel = label;
  const ticks = document.createElement('div');
  root.style.setProperty('--steps', String(options.length));
  function set(next: number) {
    if (!Number.isInteger(next) || next < 0 || next >= options.length)
      throw new RangeError('잘못된 눈금입니다.');
    index = next;
    field.value = String(index);
    field.setAttribute('aria-valuetext', options[index]);
    Array.from(ticks.children).forEach((tick, i) => tick.setAttribute('aria-pressed', String(i === index)));
  }
  function choose(next: number) {
    if (next === index) return;
    set(next);
    onChange?.(index);
  }
  options.forEach((option, i) => {
    const tick = button(option, { variant: 'ghost', onClick: () => choose(i) });
    ticks.append(tick);
  });
  field.oninput = () => choose(field.valueAsNumber);
  set(index);
  root.append(field, ticks);
  return { root, set };
}

export function removableChip(label: string, onRemove: () => void) {
  const chip = button(label, { variant: 'outline', onClick: onRemove });
  chip.classList.add('ds-chip', 'ds-removable-chip');
  chip.ariaLabel = `${label} 해제`;
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '×';
  chip.append(icon);
  return chip;
}

let scoreId = 0;
export function ratingInput(label: string, value = 0, onChange?: (score: number) => void,
  {count = 5, max = 10}: RatingScale = {}) {
  validateScale(count, max, value);
  if (!Number.isInteger(value * count / max)) throw new RangeError('선택 가능한 점수 단위가 아닙니다.');
  const root = document.createElement('fieldset');
  root.className = 'ds-rating-input';
  root.ariaLabel = label;
  const name = `ds-score-${++scoreId}`;
  const result = document.createElement('output');
  function sync(score: number) {
    result.textContent = score ? `${score}점` : '미선택';
    root.querySelectorAll('label').forEach((el, i) => {
      const filled = i * max / count < score;
      el.classList.toggle('is-filled', filled);
      el.firstChild!.textContent = filled ? '★' : '☆';
    });
  }
  for (let i = 1; i <= count; i++) {
    const score = i * max / count;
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
