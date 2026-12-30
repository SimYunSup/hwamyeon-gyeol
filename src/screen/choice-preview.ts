import type { ChoiceExample, ChoiceKind, choiceCode } from './component-contract.ts';
import type * as system from '../../system/index.ts';

// Also embedded verbatim in local review files. No site JS, stored labels or page inputs are executed.
export function mountChoicePreview(
  sheet: HTMLElement, kind: ChoiceKind, example: ChoiceExample,
  components: Pick<typeof system, ChoiceKind>, codeFor: typeof choiceCode,
) {
  const stage = sheet.querySelector<HTMLElement>('.api-stage')!;
  const code = sheet.querySelector('pre code')!;
  const multiple = kind === 'cardCheckbox';
  const form = document.createElement('form');
  form.className = 'choice-playground';
  form.autocomplete = 'off';
  form.onsubmit = event => event.preventDefault();
  form.innerHTML = `<fieldset><legend></legend><div class="choice-options"></div></fieldset>
    <output aria-live="polite"></output>
    <div class="choice-settings"><b>첫 번째 카드 설정</b><button type="button">초기화</button></div>
    <div class="choice-edit">
      <label>label<input type="text" required></label><label>hint<input type="text"></label>
      <label>value<input type="text" required></label><label>name · 그룹<input type="text" required></label>
    </div>
    <div class="choice-flags"><label><input type="checkbox">checked</label><label><input type="checkbox">disabled</label>${multiple ? '<label><input type="checkbox">indeterminate</label>' : ''}</div>`;
  const options = form.querySelector('.choice-options')!;
  const [label,hint,value,group] = form.querySelectorAll<HTMLInputElement>('.choice-edit input');
  const [checked,disabled,mixed] = form.querySelectorAll<HTMLInputElement>('.choice-flags input');
  const output = form.querySelector('output')!;
  form.querySelector('legend')!.textContent = example.legend;
  const first = () => options.querySelector('input')!;
  const props = () => ({name: group.value.trim() || example.name, value: value.value || example.items[0][1], label: label.value.trim() || example.items[0][0],
    checked: checked.checked, disabled: disabled.checked, hint: hint.value.trim(), indeterminate: mixed?.checked});
  const print = () => { code.textContent = codeFor(kind, props(), example.items[1]); };
  function changed(value: string, state?: boolean) {
    checked.checked = first().checked;
    if (mixed) mixed.checked = first().indeterminate;
    const args = state === undefined ? '' : `${state}, `;
    output.value = `onChange(${args}${JSON.stringify(value)})`;
    print();
  }
  function build([text,value]: readonly [string,string], index: number) {
    const item = index ? {name:group.value, label:text, value} : props();
    return multiple
      ? components.cardCheckbox({...item, onChange:(state,key)=>changed(key,state)})
      : components.cardRadio({...item, onChange:changed});
  }
  function reset() {
    [label.value,value.value] = example.items[0];
    group.value = example.name;
    hint.value = '';
    checked.checked = disabled.checked = false;
    if (mixed) mixed.checked = false;
    options.replaceChildren(...example.items.map(build));
    output.value = multiple ? '두 카드를 함께 선택해 보세요.' : '다른 카드를 고르면 이전 선택이 풀립니다.';
    print();
  }
  function apply() {
    options.firstElementChild!.replaceWith(build(example.items[0], 0));
    output.value = '설정을 반영했습니다. 직접 선택하면 onChange 값이 표시됩니다.';
    print();
  }
  label.oninput = hint.oninput = value.oninput = apply;
  group.oninput = () => {
    const {name} = props();
    for (const option of options.querySelectorAll('input')) option.name = name;
    apply();
  };
  group.onblur = () => { group.value = props().name; };
  label.onblur = () => { label.value = props().label; };
  value.onblur = () => { value.value = props().value; };
  checked.onchange = disabled.onchange = apply;
  if (mixed) mixed.onchange = apply;
  form.querySelector('button')!.onclick = reset;
  reset();
  stage.replaceChildren(form);
}
