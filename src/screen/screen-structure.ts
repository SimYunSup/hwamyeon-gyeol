import type { Snapshot } from './observe-screen.ts';
import type { Candidate } from './screen-review.ts';
import { groupKind } from './screen-inventory.ts';

export type Strategy = 'primitive' | 'composite' | 'slot' | 'hybrid' | 'managed' | 'layered';
interface Region {
  key: string;
  label: string;
  roles: string[];
  observed: number;
  shapes: number;
  optional: boolean;
  variable: boolean;
  variants: number[];
  dataType?: string;
}
export interface Plan {
  name: string;
  parent?: string;
  count: number;
  direction: 'row' | 'column';
  measured: boolean;
  recommended?: Strategy;
  reason?: string;
  regions: Region[];
  groupKeys: Record<number, string[]>;
  options: Partial<Record<Strategy, { api: string; usage: string; composition: string; bindings: string[] }>>;
}
const components: Record<string, string> = {
  card: 'CardRow',
  form: 'FormFields',
  menu: 'LinkMenu',
  toolbar: 'ControlGroup',
  buttonGroup: 'ButtonGroup',
  section: 'ContentSection',
  media: 'MediaLink',
  navigation: 'Navigation',
  dialog: 'DialogContent',
  tabs: 'TabList',
};
const definitions: Record<string, [string, string?]> = {
  selection: ['선택', '{ label: string; checked: boolean; onChange: (checked: boolean) => void }'],
  media: ['미디어', '{ src: string; alt: string; href?: string }'],
  content: ['본문', '{ title: string; description?: string; href?: string }'],
  actions: ['액션'],
  links: ['링크'],
  input: ['입력', '{ label: string; value: string; onChange: (value: string) => void }'],
  slider: ['슬라이더', '{ label: string; min: number; max: number; step?: number | "any"; value: number; onChange: (value: number) => void }'],
  spinbutton: ['숫자 조절', '{ label: string; min?: number; max?: number; step?: number | "any"; value: string; onChange: (draft: string) => void }'],
  colorInput: ['색상 선택', '{ label: string; value: string; onChange: (color: string) => void }'],
  options: ['선택지', '{ label: string; value: string; options: readonly string[]; onChange: (value: string) => void }'],
  label: ['레이블', 'string'],
  heading: ['제목', 'string'],
  notice: ['안내', 'string'],
  text: ['텍스트', 'string'],
  button: ['버튼'],
  link: ['링크'],
  meter: ['측정 막대', '{ label: string; min: number; max: number; value: number }'],
  progress: ['진행 막대', '{ label: string; max: number; value?: number }'],
  statusHistoryBar: ['상태 이력 막대', '{ label: string; segments: ReadonlyArray<{ date: string; status: string; color: string }> }'],
  visual: ['표시 영역', 'ReactNode'],
  supplement: ['보조 정보', 'string'],
  items: ['항목'],
};
function isIndicator(role: string) {
  return role === 'meter' || role === 'progress' || role === 'statusHistoryBar';
}

function isValueControl(role:string) {
  return role === 'slider' || role === 'spinbutton' || role === 'colorInput';
}

function regionRole(roles: string[], trailing: boolean) {
  // Preserve a measured mixed region as one replaceable view, not a list of links.
  if (roles.some(isIndicator)) return roles.length === 1 ? roles[0] : 'visual';
  const control = roles.findIndex(isValueControl);
  if (control >= 0) return roles.every((role,i) => i === control || role === 'label') ? roles[control] : 'visual';
  if (
    roles.every((r) => ['checkbox', 'radio', 'toggle', 'label'].includes(r)) &&
    roles.some((r) => r !== 'label')
  )
    return 'selection';
  if (trailing && roles.includes('input') && roles.includes('button')) return 'actions';
  if (roles.includes('input') || roles.includes('textarea')) return 'input';
  if (roles.includes('select')) return 'options';
  if (roles.every((r) => r === 'notice')) return 'notice';
  if (roles.every((r) => r === 'label')) return 'label';
  if (roles.every((r) => r === 'heading')) return 'heading';
  if (roles.some((r) => r === 'text' || r === 'heading')) return 'content';
  if (trailing && roles.some((r) => r === 'link' || r === 'button')) return 'actions';
  if (roles.includes('image')) return 'media';
  if (roles.includes('button') || trailing) return 'actions';
  return 'links';
}

// Earlier snapshots contain only ordered leaves. Infer a proposal, never claim a measured layout.
function inferParts(parts: number[], roles: string[], card: boolean) {
  if (card && !roles.some(isIndicator) && !roles.some(isValueControl)) {
    let left = 0,
      right = parts.length;
    const chunks: number[][] = [];
    if (['checkbox', 'radio', 'toggle'].includes(roles[left])) chunks.push([parts[left++]]);
    const start = left;
    while (left < right && roles[left] === 'image') left++;
    if (left > start) chunks.push(parts.slice(start, left));
    while (right > left && ['link', 'button'].includes(roles[right - 1])) right--;
    if (right > left) chunks.push(parts.slice(left, right));
    if (right < parts.length) chunks.push(parts.slice(right));
    return chunks;
  }
  const chunks: number[][] = [];
  let last = '';
  for (const [i, id] of parts.entries()) {
    const key = regionRole([roles[i]], false);
    if (key !== last || isIndicator(key) || isValueControl(key)) chunks.push([]);
    chunks.at(-1)!.push(id);
    last = key;
  }
  return chunks;
}

function capitalized(key: string) {
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function regionKind(key: string) {
  return key.replace(/\d+$/, '');
}

function isCollection(kind: string) {
  return kind === 'items' || kind === 'actions' || kind === 'links';
}

// Only mixed collections need a discriminator. Managed controls dispatch by id
// instead of storing callbacks alongside the data.
function controlType(roles: string[], mode: 'primitive' | 'collection' | 'managed') {
  const common = `${mode === 'primitive' ? '' : 'id: string; '}label: string; icon?: string; disabled?: boolean`;
  const link = 'href: string; newWindow?: boolean; current?: boolean; download?: boolean';
  const action = `${mode === 'managed' ? '' : 'onPress: () => void; '}expanded?: boolean`;
  const item = !roles.includes('button')
    ? `{ ${common}; ${link} }`
    : !roles.includes('link')
      ? `{ ${common}; ${action} }`
      : `{ ${common} } & ({ kind: 'link'; ${link} } | { kind: 'action'; ${action} })`;
  return mode === 'primitive' ? item : `ReadonlyArray<${item}>`;
}

function controlView(roles: string[], onAction?: string) {
  const label = '{item.icon && <img src={item.icon} alt="" />}{item.label}';
  let prefix = '';
  if (roles.includes('button')) {
    const press = onAction ? `() => ${onAction}(item.id)` : 'item.onPress';
    const button = `<button type="button" disabled={item.disabled} aria-expanded={item.expanded} onClick={${press}}>${label}</button>`;
    if (!roles.includes('link')) return button;
    prefix = `item.kind === 'action' ? ${button} : `;
  }
  // aria-disabled alone leaves an anchor navigable via keyboard or context menu.
  const click = onAction ? `\n  onClick={item.disabled ? undefined : () => ${onAction}?.(item.id)}` : '';
  return `${prefix}<a
  href={item.disabled ? undefined : item.href}
  role={item.disabled ? 'link' : undefined}
  aria-disabled={item.disabled}
  aria-current={item.current ? 'page' : undefined}
  target={!item.disabled && item.newWindow ? '_blank' : undefined}
  rel={!item.disabled && item.newWindow ? 'noopener noreferrer' : undefined}
  download={item.disabled ? undefined : item.download}${click}
>${label}{!item.disabled && item.newWindow && ' (새 창)'}</a>`;
}

function valueControlView(kind: string, data: string, value: string, change: string, attrs = '') {
  const type = kind === 'slider' ? 'range' : kind === 'spinbutton' ? 'number' : 'color';
  const bounds = type === 'color' ? '' : ` min={${data}.min} max={${data}.max} step={${data}.step}`;
  return `<label${attrs}>
  {${data}.label}
  <input type="${type}"${bounds} value={${value}} onChange={e => ${change}} />
</label>`;
}

function fieldView(kind: string, roles: string[], data: string, value: string, change: string, attrs = '') {
  if (kind === 'selection') {
    const radio = roles.includes('radio');
    const type = radio ? `type="radio" name={${data}.name}` : `type="checkbox"${roles.includes('toggle') ? ' role="switch"' : ''}`;
    return `<label${attrs}>
  <input ${type} checked={${value}} onChange={e => ${change}} />
  {${data}.label}
</label>`;
  }
  const select = kind === 'options';
  const tag = select ? 'select' : roles.includes('textarea') ? 'textarea' : 'input';
  const options = select
    ? `>{${data}.options.map(option => <option key={option}>{option}</option>)}</select>`
    : ' />';
  return `<label${attrs}>
  {${data}.label}
  <${tag} value={${value}} onChange={e => ${change}}${options}
</label>`;
}

function indicatorView(kind: string, data: string, attrs = '') {
  if (kind === 'statusHistoryBar')
    return `<figure${attrs}>
  <figcaption>{${data}.label}</figcaption>
  <div aria-hidden="true" style={{ display: 'flex' }}>
    {${data}.segments.map(segment => (
      <span key={segment.date} style={{ flex: 1, height: '1em', backgroundColor: segment.color }} />
    ))}
  </div>
  <details>
    <summary>날짜별 상태 보기</summary>
    <ul>{${data}.segments.map(segment => (
      <li key={segment.date}>{segment.date}: {segment.status}</li>
    ))}</ul>
  </details>
</figure>`;
  const min = kind === 'meter' ? ` min={${data}.min}` : '';
  return `<label${attrs}>
  {${data}.label}
  <${kind}${min} max={${data}.max} value={${data}.value} />
</label>`;
}

function collectionView(roles: string[], data: string, attrs = '', onAction?: string) {
  const item = controlView(roles, onAction);
  return `<ul${attrs}>{${data}.map(item => (
  <li key={item.id}>
${indent(`{${item}}`, 4)}
  </li>
))}</ul>`;
}

// Keep callbacks and live control values out of the caller's data model. The
// same native view serves as a managed default and as a replaceable part.
function defaultPart(region: Region, layered: boolean) {
  const { key, optional, roles } = region;
  const kind = regionKind(key);
  const data = layered ? 'data' : `data.${key}`;
  const attrs = layered ? ' {...view}' : '';
  const value = layered ? 'value' : `state.${key}`;
  const field = kind === 'selection' ? 'checked' : kind === 'slider' ? 'valueAsNumber' : 'value';
  const change = layered
    ? `onChange(e.currentTarget.${field})`
    : `update({ ...state, ${key}: e.currentTarget.${field} })`;
  const collection = isCollection(kind);
  let dataType = region.dataType;
  let initial: string | undefined;
  let body: string;
  if (kind === 'selection') {
    dataType = roles.includes('radio') ? '{ label: string; name: string }' : '{ label: string }';
    initial = 'false';
    body = fieldView(kind, roles, data, value, change, attrs);
  } else if (isValueControl(kind)) {
    if (kind === 'slider') {
      dataType = '{ label: string; min: number; max: number; step?: number | "any" }';
      initial = optional ? `data.${key}?.min ?? 0` : `data.${key}.min`;
    } else if (kind === 'colorInput') {
      dataType = '{ label: string; initialColor: string }';
      initial = optional ? `data.${key}?.initialColor ?? ''` : `data.${key}.initialColor`;
    } else {
      // An empty number field is not zero. Leave validation and parsing to the consumer.
      dataType = '{ label: string; min?: number; max?: number; step?: number | "any" }';
      initial = `''`;
    }
    body = valueControlView(kind, data, value, change, attrs);
  } else if (kind === 'input' || kind === 'options') {
    const select = kind === 'options';
    dataType = select ? '{ label: string; options: readonly string[] }' : '{ label: string }';
    initial = select ? `data.${key}${optional ? '?' : ''}.options[0] ?? ''` : `''`;
    body = fieldView(kind, roles, data, value, change, attrs);
  } else if (isIndicator(kind)) {
    body = indicatorView(kind, data, attrs);
  } else if (collection) {
    dataType = controlType(roles, 'managed');
    body = collectionView(roles, data, attrs, layered ? 'onAction' : 'props.onAction');
  } else if (kind === 'media') {
    body = `<a${attrs} href={${data}.href}><img src={${data}.src} alt={${data}.alt} /></a>`;
  } else if (kind === 'content') {
    body = `<div${attrs}>\n  <a href={${data}.href}>{${data}.title}</a>\n  {${data}.description && <p>{${data}.description}</p>}\n</div>`;
  } else {
    const tag = kind === 'heading' ? 'h2' : kind === 'notice' ? 'aside' : 'span';
    body = `<${tag}${attrs}>{${data}}</${tag}>`;
  }
  return { key, optional, dataType, initial, collection, body };
}

function indent(text: string, spaces: number) {
  return text.replace(/^/gm, ' '.repeat(spaces));
}

function managedContract(name: string, parent: string | undefined, regions: Region[], layered: boolean) {
  const parts = regions.map((r) => defaultPart(r, layered));
  const controls = parts.filter((p) => p.initial !== undefined);
  const actions = parts.some((p) => p.collection);
  const requiredAction = regions.some((r, i) => parts[i].collection && r.roles.includes('button'));
  const action = `onAction${requiredAction ? '' : '?'}: (id: string) => void`;
  const imports = [controls.length && 'useState', layered && 'type ComponentType',
    parts.some(p => p.dataType === 'ReactNode') && 'type ReactNode'].filter(Boolean);
  const api: string[] = [];
  if (imports.length) api.push(`import { ${imports.join(', ')} } from 'react';`);
  const fields = parts.map((p) => `  ${p.key}${p.optional ? '?' : ''}: ${p.dataType};`);
  api.push(`type ${name}Data = {\n${fields.join('\n')}\n};`);
  const props = [`  data: ${name}Data;`];
  const setup: string[] = [];
  if (controls.length) {
    const state = controls.map(
      ({ key }) => `  ${key}: ${regionKind(key) === 'selection' ? 'boolean' : regionKind(key) === 'slider' ? 'number' : 'string'};`,
    );
    api.push(`type ${name}State = {\n${state.join('\n')}\n};`);
    props.push(
      `  state?: ${name}State;`,
      `  defaultState?: Partial<${name}State>;`,
      `  onStateChange?: (next: ${name}State) => void;`,
    );
    setup.push(`  const [local, setLocal] = useState<${name}State>(() => ({
${controls.map((p) => `    ${p.key}: ${p.initial},`).join('\n')}
    ...props.defaultState,
  }));
  const state = props.state ?? local;
  function update(next: ${name}State) {
    if (props.state === undefined) setLocal(next);
    props.onStateChange?.(next);
  }`);
  }
  if (actions) props.push(`  ${action};`);
  const children: string[] = [];
  const slots: string[] = [];
  const defaults: string[] = [];
  for (const { key, optional, initial, collection, body } of parts) {
    let child = body;
    if (layered) {
      const part = capitalized(key);
      const field = `${name}Data['${key}']`;
      const types = [`data: ${optional ? `NonNullable<${field}>` : field}`];
      const args = ['data'];
      const attrs = [`data={data.${key}}`];
      if (initial !== undefined) {
        const type = `${name}State['${key}']`;
        types.push(`value: ${type}`, `onChange: (next: ${type}) => void`);
        args.push('value', 'onChange');
        attrs.push(`value={state.${key}}`, `onChange={next => update({ ...state, ${key}: next })}`);
      }
      if (collection) {
        types.push(action);
        args.push('onAction');
        attrs.push('onAction={props.onAction}');
      }
      slots.push(`  ${key}: ComponentType<SlotProps & { ${types.join('; ')} }>;`);
      defaults.push(`  ${key}: ({ ${args.join(', ')}, ...view }) => (\n${indent(body, 4)}\n  ),`);
      setup.push(`  const ${part} = props.slots?.${key} ?? defaults.${key};`);
      child = `<${part} {...props.slotProps?.${key}} ${attrs.join(' ')} />`;
    }
    children.push(indent(optional ? `{data.${key} != null && (${child})}` : child, 6));
  }
  if (layered) {
    api.push(
      `type SlotProps = { className?: string; title?: string };`,
      `type ${name}Slots = {\n${slots.join('\n')}\n};`,
    );
    props.push(
      `  slotProps?: Partial<Record<keyof ${name}Slots, SlotProps>>;`,
      `  slots?: Partial<${name}Slots>;`,
    );
  }
  api.push(`type ${name}Props = {\n${props.join('\n')}\n};`);
  const tag = name === 'CardRow' ? 'article' : 'div';
  const composition =
    (layered ? `const defaults: ${name}Slots = {\n${defaults.join('\n')}\n};\n\n` : '') +
    `function ${name}(props: ${name}Props) {
  const { data } = props;
${setup.length ? setup.join('\n') + '\n' : ''}  return (
    <${tag}>
${children.join('\n')}
    </${tag}>
  );
}`;
  const base = `<${name} data={${parent ? 'item' : 'data'}}${requiredAction ? ' onAction={handleAction}' : ''}`;
  let usage = `// 1. 기본 사용\nconst standard = ${base} />;`;
  if (layered) {
    const { key } = regions.find((r) => r.variable) ?? regions.find((r) => !r.optional) ?? regions[0];
    const part = `Custom${capitalized(key)}`;
    const style = `slotProps={{ ${key}: { className: 'compact' } }}`;
    const custom =
      regionKind(key) === 'content'
        ? `({ data, ...view }) => (\n  <strong {...view}>{data.title}</strong>\n);`
        : `props => (\n  <div className="frame"><defaults.${key} {...props} /></div>\n);`;
    usage += `\n\n// 2. 기본 영역의 속성만 변경\nconst styled = ${base}\n  ${style}\n/>;`;
    usage += `\n\n// 3. 같은 속성을 받는 영역 컴포넌트로 교체\nconst ${part}: ${name}Slots['${key}'] = ${custom}\nconst custom = ${base}\n  ${style}\n  slots={{ ${key}: ${part} }}\n/>;`;
  } else if (controls.length) {
    usage += `\n\n// 2. 상태를 외부에서 관리할 때\nconst controlled = ${base}\n  state={state}\n  onStateChange={setState}\n/>;`;
  }
  return {
    api: api.join('\n\n'),
    usage,
    composition,
    bindings: parts.map(() => (layered ? 'override' : 'managed')),
  };
}

function contract(name: string, parent: string | undefined, regions: Region[], strategy: Strategy) {
  if (strategy === 'managed' || strategy === 'layered')
    return managedContract(name, parent, regions, strategy === 'layered');
  const custom = regions.find((r) => r.key === 'content') ?? regions.at(-1);
  const hasVariation = regions.some((r) => r.variable) && regions.some((r) => !r.variable);
  const fields: string[] = [];
  const children: string[] = [];
  const props: string[] = [];
  const bindings = regions.map((r) => {
    const slot = strategy === 'slot' || (strategy === 'hybrid' && (hasVariation ? r.variable : r === custom));
    const key = r.key;
    const kind = regionKind(key);
    const part = capitalized(kind);
    fields.push(`  ${key}${r.optional ? '?' : ''}: ${slot ? 'ReactNode' : r.dataType};`);
    const field = `props.${key}`;
    let child: string;
    if (slot || kind === 'visual') child = `{${field}}`;
    else if (isValueControl(kind) || ['selection', 'input', 'options'].includes(kind)) {
      const value = kind === 'selection' ? 'checked' : 'value';
      const change = `${field}${r.optional ? '?' : ''}.onChange(e.currentTarget.${kind === 'slider' ? 'valueAsNumber' : value})`;
      child = isValueControl(kind)
        ? valueControlView(kind, field, `${field}.value`, change)
        : fieldView(kind, r.roles, field, `${field}.${value}`, change);
    } else if (isIndicator(kind)) child = indicatorView(kind, field);
    else if (isCollection(kind)) child = collectionView(r.roles, field);
    else child = `<${part} value={${field}} />`;
    children.push(r.optional && !slot && kind !== 'visual' ? `{${field} != null && ${child}}` : child);
    const value = slot
      ? `<${part} ${parent ? 'item={item}' : 'data={data}'} />`
      : `${parent ? 'item' : 'data'}.${key}`;
    props.push(`  ${key}={${value}}`);
    return slot ? 'slot' : strategy === 'primitive' ? 'prop' : 'fixed';
  });
  const api =
    (bindings.includes('slot') || regions.some(r => r.dataType === 'ReactNode')
      ? `import type { ReactNode } from 'react';\n\n` : '') +
    `type ${name}Props = {\n${fields.join('\n')}\n};`;
  const element = `<${name}\n${props.join('\n')}\n/>`;
  const usage = parent
    ? `<ul>\n  {items.map(item => (\n    <li key={item.id}>\n${indent(element, 6)}\n    </li>\n  ))}\n</ul>`
    : element;
  const tag = name === 'CardRow' ? 'article' : 'div';
  let composition = '';
  if (strategy !== 'primitive') {
    composition = `function ${name}(props: ${name}Props) {
  return (
    <${tag}>
${indent(children.join('\n'), 6)}
    </${tag}>
  );
}`;
  } else if (isIndicator(regions[0].key) || isValueControl(regions[0].key) ||
    ['selection', 'input', 'options'].includes(regions[0].key)) {
    composition = `function ${name}(props: ${name}Props) {
  return (
${indent(children[0], 4)}
  );
}`;
  } else if (regions[0].key === 'button' || regions[0].key === 'link') {
    composition = `function ${name}(props: ${name}Props) {
  const item = props.${regions[0].key};
  return (
${indent(controlView(regions[0].roles), 4)}
  );
}`;
  }
  return { api, usage, composition, bindings };
}

export function buildPlans(snapshot: Snapshot, candidates: Candidate[]): Plan[] {
  const { variants, groups } = snapshot;
  return candidates.map((candidate) => {
    const rule = candidate.guardrail;
    const canDesign = rule?.contract && !rule.allowed.includes('reuse') && !rule.allowed.includes('compose');
    const observations = candidate.groups.map((i) => groups[i]);
    const first = observations[0];
    const primitive = !first;
    const role = candidate.controlRole ?? variants[candidate.variants[0]].role;
    const kind = first && (groupKind(first, variants) ?? first.kind);
    const isCard = kind === 'card';
    const name = primitive
      ? role === 'toggle' ? 'Switch' : role === 'progress' ? 'ProgressBar' :
        role === 'link' ? variants[candidate.variants[0]].pattern ?? 'Link' : capitalized(role)
      : kind && Object.hasOwn(components, kind)
        ? components[kind]
        : 'Item';
    // Two pages showing one card each do not establish a repeated list.
    const perScreen = new Map<number, number>();
    for (const group of observations) {
      const screen = group.screen ?? 0;
      perScreen.set(screen, (perScreen.get(screen) ?? 0) + group.count);
    }
    const parent = isCard && [...perScreen.values()].some((n) => n > 1) ? 'CardList' : undefined;
    const measured = observations.length > 0 && observations.every((o) => o.regions?.length);
    const direction = first?.regions?.[0].direction ?? (isCard ? 'row' : 'column');
    const regions = new Map<string, Omit<Region, 'dataType'>>();
    const groupKeys: Plan['groupKeys'] = {};
    const shapes = new Map<string, Set<string>>();
    const examples = primitive
      ? [{ parts: candidate.variants, count: candidate.count, regions: undefined, links: undefined }]
      : observations;
    for (const [index, group] of examples.entries()) {
      const keys: string[] | undefined = group.regions ? [] : undefined;
      if (keys) groupKeys[candidate.groups[index]] = keys;
      const roles = group.parts.map((id) => (primitive ? role : variants[id].role));
      const collection = !primitive && !group.regions && ['LinkMenu', 'Navigation', 'TabList'].includes(name) &&
        !roles.some(isIndicator) && !roles.some(isValueControl);
      const chunks =
        primitive || collection
          ? [group.parts]
          : (group.regions?.map((region) => group.parts.slice(region.start, region.end)) ??
            inferParts(group.parts, roles, isCard));
      // Preserve observed structure for grouping. One style can serve both
      // commands and destinations, even within a single region.
      if (group.links) {
        for (const link of group.links) if (link.action === 'command') roles[link.part] = 'button';
      }
      let part = 0;
      const names = new Map<string, number>();
      for (const [i, ids] of chunks.entries()) {
        const childRoles = ids.map((id) => variants[id].role);
        const lastMain = chunks.length - 1 - (group.regions?.at(-1)?.below ? 1 : 0);
        const key = collection
          ? 'items'
          : group.regions?.[i]?.below && !childRoles.some(isIndicator) && !childRoles.some(isValueControl)
            ? 'supplement'
            : primitive && Object.hasOwn(definitions, role)
              ? role
              : regionRole(childRoles, isCard && i === lastMain && i > 0);
        const num = (names.get(key) ?? 0) + 1;
        names.set(key, num);
        const suffix = num > 1 ? String(num) : '';
        const field = key + suffix;
        keys?.push(field);
        let region = regions.get(field);
        if (!region) {
          const [label] = definitions[key];
          region = {
            key: field,
            label: label + suffix,
            roles: [],
            observed: 0,
            shapes: 0,
            optional: false,
            variable: false,
            variants: [],
          };
          regions.set(field, region);
          shapes.set(field, new Set());
        }
        region.observed += group.count;
        for (const id of ids) {
          if (!region.variants.includes(id)) region.variants.push(id);
          const effectiveRole = roles[part++];
          if (!region.roles.includes(effectiveRole)) region.roles.push(effectiveRole);
        }
        // Different colors, labels or counts of identical links are not new extension points.
        const signature = collection
          ? [...new Set(childRoles)].sort().join('/')
          : childRoles.filter((r, n) => n === 0 || r !== childRoles[n - 1]).join('/');
        shapes.get(field)!.add(signature);
      }
    }
    const list = Array.from(regions.values(), (r) => {
      r.shapes = shapes.get(r.key)!.size;
      r.optional = r.observed < candidate.count;
      r.variable = r.shapes > 1;
      const kind = regionKind(r.key);
      if (kind === 'links' && r.roles.includes('button'))
        r.label = (r.roles.includes('link') ? '버튼과 링크' : '버튼') + r.key.slice(kind.length);
      if (!canDesign) return r;
      const dataType = kind === 'selection' && r.roles.includes('radio')
        ? '{ label: string; name: string; checked: boolean; onChange: (checked: boolean) => void }'
        : definitions[kind][1] ?? controlType(r.roles, isCollection(kind) ? 'collection' : 'primitive');
      return { ...r, dataType };
    });
    const plan: Plan = {
      name, parent, count: candidate.count, direction, measured,
      regions: list, groupKeys, options: {},
    };
    if (!canDesign) return plan;
    const strategies: Strategy[] = primitive ? ['primitive'] : ['composite', 'slot'];
    if (list.length > 1) strategies.push('hybrid');
    if (!primitive || isValueControl(list[0].key) || ['input', 'options', 'selection'].includes(list[0].key))
      strategies.push('managed', 'layered');
    for (const strategy of strategies) plan.options[strategy] = contract(name, parent, list, strategy);

    // Alternatives for a deliberate local design are not recommendations.
    // Repetition in a single task cannot establish a shared implementation.
    if (primitive || !measured || !rule.allowed.includes('extract')) return plan;
    const changed = list.filter(r => r.variable);
    const stable = list.filter(r => !r.variable);
    plan.recommended = !changed.length ? 'composite' : stable.length ? 'hybrid' : 'slot';
    plan.reason = !changed.length
      ? '독립 사용처에서 영역의 역할 순서가 같습니다. 값과 개수 차이만 입력으로 받습니다.'
      : !stable.length
        ? `${changed.map(r=>r.label).join('·')}의 자식 구성이 달라집니다. 외부에서 내용을 채우고 배치만 공통화합니다.`
        : `역할 순서가 일정한 영역(${stable.map(r=>r.label).join(' · ')})은 내부에서 조합하고 ${changed.map(r=>r.label).join(' · ')}만 슬롯으로 받습니다.`;
    return plan;
  });
}
