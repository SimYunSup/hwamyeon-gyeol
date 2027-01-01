import type { cardCheckbox, inputComposition } from '../../system/index.ts';
import type { InputComposition } from '../../system/input-composition.ts';
import { sumText, type SumStudy } from './sum-study.ts';
import type { TaskDesign } from './task-design.ts';

type SumConfig = {
  kind: 'sum';
  definition: InputComposition;
  values: Record<string,number>;
  format: Extract<SumStudy,{status:'confirmed'}>['format'];
};
type SelectionConfig = { kind: 'selection'; size:number; notices?: string[] };
type Options = { label?: string; labels?: string[] };

// Derive only the screen-owned inputs to the kit, not a script or selector from the site.
export function taskConfig({study}: TaskDesign): SumConfig | SelectionConfig {
  if (study.kind === 'sum') {
    const fields = study.fields.map(({min, max, step}, i) => ({
      id: `input${i + 1}`, kind:'number' as const, label:`숫자 ${i + 1}`, targets:['total'],
      min: min ?? null, max: max ?? null, step: step ?? 1,
    }));
    return {
      kind:'sum', definition:{fields, outputs:[{id:'total', label:'합계', kind:'output'}]},
      values:Object.fromEntries(fields.map((field,i) => [field.id, study.steps[0].values[i]])), format:study.format,
    };
  }
  // The first sweep supplies the rule. Reverse-order and deselection steps
  // are independent observations; they are never input to the implementation.
  const size = study.boxes.length;
  return {kind:'selection', size, ...(study.noticeBox ? {notices:study.steps.slice(0,size + 1).map(s => s.notice!)} : {})};
}

// These two functions run verbatim in both the local board and the downloaded module.
export function createSum(config:SumConfig, compose:typeof inputComposition, format:typeof sumText, props:Options = {}) {
  const { fields, outputs } = config.definition;
  const named = props.labels ? fields.map((field,i) => ({...field, label:props.labels![i] ?? field.label})) : fields;
  return compose({fields:named, outputs})({
    label:props.label ?? '숫자 합계', values:config.values,
    render:(_, values) => format(Object.values(values), config.format),
  });
}

export function createSelection(config:SelectionConfig, checkbox:typeof cardCheckbox, props:Options = {}) {
  const element = document.createElement('fieldset');
  element.className = 'ds-input-composition';
  const legend = document.createElement('legend');
  legend.textContent = props.label ?? '항목 선택';
  const group = document.createElement('div');
  group.className = 'ds-composition-fields';
  const count = document.createElement('output');
  count.setAttribute('aria-label','선택 개수');
  const notice = config.notices ? document.createElement('output') : null;
  notice?.setAttribute('aria-label','선택 안내');
  const results = document.createElement('div');
  results.className = 'ds-composition-results';
  results.append(count);
  if (notice) results.append(notice);
  const inputs: HTMLInputElement[] = [];
  for (let i = 0; i < config.size; i++) {
    const control = checkbox({name:'items', value:String(i + 1), label:props.labels?.[i] ?? `항목 ${i + 1}`});
    inputs.push(control.querySelector('input')!);
    group.append(control);
  }
  function refresh() {
    const selected = inputs.reduce((n, el) => n + Number(el.checked), 0);
    count.value = `${selected}/${inputs.length}`;
    if (notice) notice.value = config.notices![selected];
  }
  group.addEventListener('change',refresh);
  element.append(legend, group, results);
  refresh();
  return {element, reset() {for (const input of inputs) input.checked = false; refresh();}};
}

export function taskModule(design: TaskDesign) {
  const config = taskConfig(design);
  const sum = config.kind === 'sum';
  return `import { ${sum ? 'inputComposition' : 'cardCheckbox'} } from 'hwamyeon-gyeol';
import 'hwamyeon-gyeol/styles.css';

const config = ${JSON.stringify(config,null,2)};
${sum ? `${sumText}\n${createSum}` : createSelection}
export function ${design.id}(props) {
  return ${sum ? 'createSum(config, inputComposition, sumText, props)' : 'createSelection(config, cardCheckbox, props)'};
}`;
}
