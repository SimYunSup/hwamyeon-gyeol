import type { CardCheckboxProps, CardRadioProps } from './card-choice-props.ts';

// Standalone for offline renderers that embed this factory from Function.toString().
export function createCardChoice(type: 'checkbox', props: CardCheckboxProps): HTMLLabelElement;
export function createCardChoice(type: 'radio', props: CardRadioProps): HTMLLabelElement;
export function createCardChoice(type: 'checkbox' | 'radio', props: CardCheckboxProps | CardRadioProps): HTMLLabelElement {
  const root = document.createElement('label');
  root.className = 'ds-card-choice';
  const input = document.createElement('input');
  input.type = type;
  input.name = props.name;
  input.value = props.value;
  input.defaultChecked = props.checked ?? false;
  input.disabled = props.disabled ?? false;
  if (type === 'checkbox') input.indeterminate = (props as CardCheckboxProps).indeterminate ?? false;

  const text = document.createElement('span');
  text.className = 'ds-card-choice-text';
  text.textContent = props.label;
  root.append(input, text);
  input.setAttribute('aria-label', props.label);
  if (props.hint) {
    const hint = document.createElement('small');
    hint.className = 'ds-card-choice-hint';
    const counter = createCardChoice as typeof createCardChoice & { nextHintId?: number };
    hint.id = `ds-card-choice-hint-${counter.nextHintId ?? 0}`;
    counter.nextHintId = (counter.nextHintId ?? 0) + 1;
    hint.textContent = props.hint;
    text.append(hint);
    input.setAttribute('aria-describedby', hint.id);
  }
  if (props.onChange) input.addEventListener('change', () => {
    if (type === 'checkbox') (props as CardCheckboxProps).onChange?.(input.checked, input.value);
    else if (input.checked) (props as CardRadioProps).onChange?.(input.value);
  });
  return root;
}

export function cardCheckbox(props: CardCheckboxProps): HTMLLabelElement {
  return createCardChoice('checkbox', props);
}

export function cardRadio(props: CardRadioProps): HTMLLabelElement {
  return createCardChoice('radio', props);
}
