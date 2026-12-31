import { button, buttonSizes, badge, field, dataTable, type ButtonOptions, type Tone } from '../../system/index.ts';
import { componentSources } from '../../system/observations.ts';
import type { Scale } from '../screen/screen-scales.ts';
import { controlExamples, type PreviewItem, type RatingExample } from './control-examples.ts';
import { applyReviewTheme, reviewRadii, type ReviewTheme } from './review-theme.ts';

type ButtonExample = { label: string } & Pick<ButtonOptions, 'variant' | 'icon' | 'iconOnly' | 'disabled'>;

interface Product extends ReviewTheme {
  name: string;
  sources: Readonly<Record<string,readonly string[]>>;
  buttons: readonly (string | ButtonExample)[];
  statuses: readonly (string | { label: string; tone: Tone })[];
  links: [string, string][];
  previews: PreviewItem[];
  rating?: RatingExample;
  query: string;
  choices: string[];
  sortOptions?: [string, string, string];
  steps?: readonly [string,string,string,...string[]];
  actions: string;
  statusUse: string;
}
function el(tag: string, text = '', cls = '') {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  return n;
}
function title(project: string, heading: string, note: string) {
  const box = el('div', '', 'primary-head');
  box.append(el('b', project), el('strong', heading), el('span', note));
  return box;
}
function colorCode(value: string) {
  return value.replace(
    /^rgba?\((\d+), (\d+), (\d+)(?:, .*)?\)$/,
    (_, r, g, b) =>
      '#' +
      [r, g, b]
        .map((x) => Number(x).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase(),
  );
}
function strip(scale: Scale) {
  const line = el('div', '', 'scale-line');
  line.dataset.scale = scale.name;
  line.append(el('b', scale.title));
  for (const [i, step] of scale.steps.entries()) {
    const sample = el('div', '', 'sample-stop');
    sample.title = `${step.name} · ${step.observed ? '실측' : '제안'}`;
    const code = el('span', String(i + 1).padStart(2, '0'));
    const value = el('code', colorCode(step.value));
    if (step.observed) value.style.fontWeight = 'bold';
    else value.style.color = '#677382';
    const meter = el('i');
    const css = `var(${step.name})`;
    if (step.value.startsWith('rgb')) meter.style.backgroundColor = css;
    else if (scale.name === 'weight') {
      meter.textContent = '가';
      meter.style.fontWeight = css;
    } else {
      meter.style.backgroundColor = 'var(--ds-brand)';
      meter.style.width = `min(100%, ${css})`;
      meter.style.height = '6px';
    }
    sample.append(code, meter, value);
    line.append(sample);
  }
  return line;
}
export function foundations(product: Product, scales: Scale[]) {
  const base = el('section', '', 'baseboard'),
    sheet = el('section', '', 'ramps');
  const style = el(
    'style',
    `.baseboard,.ramps{margin:0;padding:30px 36px 38px;background:white;color:#1c2938;font:16px/1.5 var(--ds-font,sans-serif);border-top:4px solid var(--ds-brand)}.primary-head{display:flex;align-items:center;flex-wrap:wrap;gap:22px;margin-bottom:24px}.primary-head b,.piece b{color:var(--ds-accent-ink)}.primary-head strong{font-size:29px}.primary-head span{margin-left:auto;color:#536071;font-size:14px}.piece{display:grid;grid-template-columns:200px 1fr;gap:22px;padding:23px 0;border-top:1px solid #d8dfe6}.piece b{font-size:19px}.piece small,.piece code{display:block;font-size:14px;margin-top:6px;color:#536071}.piece .choices-row{display:flex;align-items:center;flex-wrap:wrap;gap:14px 20px}.piece .choices-row+.choices-row{margin-top:18px}.piece .choices-row>span:first-child:not(.ds-badge){width:94px;font-size:14px;color:#536071}.piece label{display:inline-flex;align-items:center;gap:7px;min-height:40px}.piece :is(input,select){accent-color:var(--ds-brand)}.piece :is(input[type=radio],input[type=checkbox]){width:17px;height:17px;margin:0}.piece a{color:var(--ds-accent-ink);text-decoration:underline;text-underline-offset:4px}.piece .ds-field{width:min(260px,100%)}.piece .ds-field label{min-height:0}.piece select{height:40px;padding:0 14px;border:1px solid #bec7d0;border-radius:5px}.piece button.ds-button:not(.ds-removable-chip){box-shadow:none}.piece:where(:not([data-component=Button])) button.ds-button:not(.ds-removable-chip){border-radius:var(--scale-radius-03);min-height:var(--ds-md);padding:6px 20px;font:600 var(--scale-size-05)/1.35 var(--ds-font);border:1px solid transparent}.piece:where(:not([data-component=Button])) .ds-button[data-size=sm]{min-height:32px;padding:4px 14px}.piece:where(:not([data-component=Button])) .ds-button[data-size=lg]{min-height:48px}.piece:where(:not([data-component=Button])) .ds-button[data-size=xl]{min-height:56px;padding:8px 30px;font-size:18px}.piece .ds-button[data-variant=primary]{background:var(--ds-brand);color:var(--ds-on-brand)}.piece .ds-button[data-variant=outline]:not(.ds-removable-chip){border-color:var(--ds-accent-ink);color:var(--ds-accent-ink);background:white}.piece .ds-button[data-variant=soft]{background:var(--ds-subtle);color:var(--ds-accent-ink)}.piece .ds-button:disabled{opacity:1;background:#ebedf0;color:#65717d}.piece .ds-button:enabled:hover{box-shadow:inset 0 0 0 2px var(--ds-accent-ink)}.piece .ds-button:enabled:active{transform:translateY(1px)}.piece output{color:var(--ds-accent-ink);font-size:14px}.scale-line{display:grid;grid-template-columns:128px repeat(12,minmax(0,1fr));align-items:center;border-top:1px solid #e0e4e8;padding:10px 0}.scale-line>b{font-size:15px}.sample-stop{height:78px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;color:#293544;font:14px/1.25 Consolas,monospace}.sample-stop i{display:block;width:100%;height:34px;font:normal 20px/34px var(--ds-font);text-align:center}.sample-stop span{color:#687789}.sample-stop code{font:inherit;letter-spacing:-.4px}@media(max-width:1150px){.scale-line{grid-template-columns:repeat(6,1fr)}.scale-line>b{grid-column:1/-1;margin-bottom:10px}.sample-stop{margin-bottom:10px}}@media(max-width:740px){.baseboard,.ramps{padding:16px 10px}.scale-line{grid-template-columns:repeat(3,1fr)}.piece{grid-template-columns:1fr}.piece .choices-row{gap:10px}.primary-head{gap:6px;align-items:flex-start;flex-direction:column}.primary-head span{margin-left:0}}`,
  );
  document.head.append(style);
  const checks = applyReviewTheme(base, scales, product);
  applyReviewTheme(sheet, scales, product);
  style.textContent += `
 .baseboard .piece select,.baseboard .ds-input:not([aria-invalid=true],[data-borderless]){border-color:var(--ds-control-line);background:#fff}
 .baseboard .piece .ds-button:not(.ds-chip){border-radius:var(--ds-button-radius,var(--ds-radius-sm))}
 .baseboard .piece select{border-radius:var(--ds-field-radius,var(--ds-radius-sm))}
 .baseboard .ds-input-group{padding-inline:12px;max-width:100%}
 .baseboard .ds-input-group span{font-size:14px;color:var(--ds-body)}
 .baseboard .piece .ds-input[aria-invalid=true]{border-color:var(--ds-negative-ink)}
 .baseboard .piece b,.baseboard .piece output,.baseboard .primary-head b,.ramps .primary-head b{color:var(--ds-neutral-ink)}
 .baseboard .piece .ds-button[data-variant=outline]{color:var(--ds-neutral-ink);border-color:var(--ds-control-line)}
 .baseboard .piece :is(input[type=checkbox],input[type=radio],input[type=range]){accent-color:var(--ds-accent-ink)}
 .baseboard .piece .ds-button[data-variant=primary]:enabled:hover{background:var(--ds-hover);color:var(--ds-on-hover)}
 .baseboard .piece .ds-button[data-variant=primary]:enabled:active{background:var(--ds-pressed);color:var(--ds-on-pressed)}
 .baseboard .piece>div{min-width:0}
 .baseboard .piece[data-component=Button] .ds-button{flex:none}
 .baseboard .primary-head a{color:var(--ds-accent-ink);text-underline-offset:4px}
 .baseboard .piece .control-example{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
 .baseboard .control-example nav:not([hidden]):not(.ds-link-dropdown nav){display:flex;flex-wrap:wrap;gap:12px}
 .baseboard .control-example a{color:var(--ds-accent-ink);text-decoration:underline;text-underline-offset:3px}
 .baseboard .control-example :is(summary,a){min-height:28px;line-height:28px;cursor:pointer}
 .baseboard .control-example .preview-item{display:flex;align-items:center;gap:14px;text-align:left;overflow-wrap:anywhere;line-height:1.4;text-decoration:none;font-weight:600}
 .baseboard .control-example .preview-item img{object-fit:contain;width:72px;height:92px}
 .baseboard .control-example .preview-item small{font-weight:400;font-size:14px;color:var(--ds-body)}
 .baseboard .control-example details a{margin-top:8px}
 .baseboard .control-example .ds-dialog:not(:modal){position:static;margin:0;max-width:100%;padding:12px 18px 18px}
 .baseboard .control-example .ds-tabs{max-width:100%;overflow-wrap:anywhere}
 .baseboard .control-example .ds-carousel{width:min(100%,760px);text-align:center}
 .baseboard .control-example .ds-carousel .ds-button{padding:0}
 .baseboard .control-example .ds-rating-input label:not(.is-filled){color:var(--ds-control-line)}
 .baseboard .control-example .ds-button{padding-inline:12px}
 .baseboard .ds-step-slider{width:min(440px,100%)}
 .baseboard .ds-step-slider .ds-button,.baseboard .ds-stepper .ds-button{padding:0}
 .baseboard .ds-pagination .ds-button{padding-inline:7px;min-width:30px}
 .baseboard .ds-message .ds-button{color:white}
 .baseboard .ds-message .ds-button:hover{background:var(--ds-subtle);color:var(--ds-accent-ink)}
 .baseboard .control-example .ds-field{width:min(400px,100%)}
 .baseboard .control-example textarea{height:80px}
 .baseboard .piece .ds-switch{border:1px solid var(--ds-line);color:var(--ds-ink)}
 .baseboard .ds-pagination [aria-current=page]{text-decoration:underline;text-underline-offset:4px}
 .baseboard .piece .ds-button[aria-pressed=true]{text-decoration:underline;color:var(--ds-accent-ink)}
 .baseboard .piece .ds-switch:focus-visible,.baseboard :focus-visible{outline:3px solid var(--ds-accent-ink);outline-offset:2px}
 .baseboard .piece .ds-tooltip button{border-color:var(--ds-line)}
 .baseboard .piece .ds-field .ds-error{color:var(--ds-negative-ink)}
 .ramps .checked-pairs{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:18px}
 .ramps .contrast-pair{flex:1;min-width:200px;border:1px solid var(--ds-line);padding:14px;border-radius:6px}
 .ramps .contrast-pair span{display:block;font-size:14px}
 .ramps .contrast-pair b{display:block;font-size:18px}
 `;
  const observations = Object.entries(product.sources).flatMap(([code,names]) =>
    names.map(source=>({source,components:[code]})));
  if (product.rating) observations.push({source:product.rating.source,components:['Rating']});
  const sources = componentSources(observations);
  base.dataset.components = JSON.stringify(Object.keys(sources));
  const heading = title(product.name, '제안 디자인 시스템', '원본 사용 사례가 있는 부품의 기본형과 상태');
  const scaleHeading = title(product.name, '공통 토큰 · 계열별 12단계',
    '굵은 값은 실측 · 나머지는 제안 · 반투명 색상은 계열명에 불투명도 표기');
  scaleHeading.id = 'review-scales';
  const jump = document.createElement('a');
  jump.href = `#${scaleHeading.id}`;
  jump.textContent = '공통 토큰 보기';
  heading.append(jump);
  base.append(heading);
  let number = 0;
  function add(label:string, code:string, note:string, ...contents:HTMLElement[]) {
    const line = el('div','','piece');
    line.dataset.component = code;
    line.dataset.source = sources[code].join(' · ');
    const info = el('div');
    info.append(el('b',`${String(++number).padStart(2,'0')}　${label}`),el('code',code),el('small',note),
      el('small',`출처 · ${line.dataset.source}`));
    const box = el('div');
    box.append(...contents);
    line.append(info,box);
    base.append(line);
  }
  const row = (caption: string, ...nodes: HTMLElement[]) => {
    const r = el('div', '', 'choices-row');
    if (caption) r.append(el('span', caption));
    r.append(...nodes);
    return r;
  };
  if (sources.Button && product.buttons.length) {
    const result = el('output');
    const forms = Array.from(new Set(product.buttons), (item): ButtonExample =>
      typeof item === 'string' ? { label: item } : item);
    const sizes = buttonSizes.map((size) => {
      const caption = size.toUpperCase();
      const examples = row(caption, ...forms.map(({ label, variant, disabled, icon, iconOnly }) =>
        button(label, {
          size, variant, disabled, iconOnly,
          icon: icon?.cloneNode(true) as Element | undefined,
          onClick: () => { result.textContent = `선택: ${label} · ${caption} (시안)`; },
        })));
      examples.role = 'group';
      examples.ariaLabel = caption;
      return examples;
    });
    add('버튼', 'Button', `${product.actions} · 크기 제안`, ...sizes, result);
  }
  if (sources.Badge && product.statuses.length) add('배지','Badge',product.statusUse,
    row('읽기 전용', ...product.statuses.map((item) =>
      typeof item === 'string' ? badge(item) : badge(item.label, item.tone))));
  if (sources.Link) add('링크','Link','실행이 아닌 목적지 이동',row('페이지 이동',...product.links.map(([text,url])=>{
    const a=document.createElement('a');
    a.href=url;
    a.textContent=text;
    return a;
  })));
  if (sources['Text input']) {
    const input = field({ id: 'base-input', label: '기본', placeholder: '내용을 입력하세요' });
    const filled = field({ id: 'base-filled', label: '입력 후' });
    filled.input.value = product.query;
    const invalid = field({ id: 'base-error', label: '오류' });
    invalid.setError('필수 항목입니다.');
    add('텍스트 입력','Text input','기본 · 입력 후 · 오류',row('',input.root,filled.root,invalid.root));
  }
  if (sources['Input group']) {
    const bare=field({id:'base-inline',label:'그룹 안 입력',placeholder:'example.org',borderless:true});
    const group=el('div','','ds-input-group');
    group.append(el('span','https://'),bare.input);
    bare.root.insertBefore(group,bare.root.querySelector('.ds-error'));
    add('입력 그룹','Input group','그룹 안 무테형',bare.root);
  }
  const choice = (text: string, type: string, i: number) => {
    const label = el('label');
    const input = document.createElement('input');
    input.type = type;
    input.name = `basic-${type}`;
    input.checked = i === 0;
    label.append(input, text);
    return label;
  };
  if (sources.Checkbox) add('체크박스','Checkbox','여러 값 선택',
    row('독립 선택',...product.choices.map((text,i)=>choice(text,'checkbox',i))));
  const order = product.sortOptions ?? product.choices;
  if (sources['Radio button']) add('라디오 버튼','Radio button','하나만 선택',
    row('단일 선택',...order.map((text,i)=>choice(text,'radio',i))));
  if (sources.Select) {
    const select= document.createElement('select');
    select.ariaLabel='정렬';
    for (const key of order) select.append(new Option(key,key));
    add('셀렉트','Select','목록에서 하나 선택',row('정렬',select));
  }
  if (sources.Table) add('표','Table','항목별 정보 비교',
    dataTable('항목별 정보',['항목','설명'],product.previews.map(item=>[item.name,item.description])));
  for (const item of controlExamples(product.choices,product.links,product.previews,product.steps,product.rating,sources))
    add(item.name,item.code,item.note,item.root);
  if (!number) base.append(el('p','수집한 화면에서 근거가 확인된 공통 부품이 없습니다.'));
  const summary = el('div', '', 'checked-pairs');
  for (const pair of checks) {
    const box = el('div', '', 'contrast-pair');
    box.dataset.pass = String(pair.pass);
    const label = el('b', pair.name);
    label.style.backgroundColor = pair.background;
    label.style.color = pair.threshold === 3 ? 'var(--ds-ink)' : pair.foreground;
    if (pair.threshold === 3) label.style.border = `2px solid ${pair.foreground}`;
    box.append(
      label,
      el('span', `${Math.floor(pair.ratio * 100) / 100}:1 · 기준 ${pair.threshold}:1 · ${pair.pass ? '충족' : '미달'}`),
      el('span', `${colorCode(pair.foreground)} / ${colorCode(pair.background)}`),
    );
    summary.append(box);
  }
  if (product.accents?.length) {
    const sources=el('div','','checked-pairs');
    for(const {token,source} of product.accents){
      const step=scales.flatMap(s=>s.steps).find(x=>x.name===`--scale-${token}`);
      if(!step?.observed)throw Error(`실측한 색상이 아닙니다: ${token}`);
      const item=el('div','','contrast-pair');
      item.style.borderTop=`8px solid var(${step.name})`;
      item.append(el('b',colorCode(step.value)),el('span',source));
      sources.append(item);
    }
    sheet.append(title(product.name,'색상 출처','같은 계열에서도 배경과 글자 역할을 구분했습니다.'),sources);
  }
  const shapes=el('div','','checked-pairs');
  const roles={button:'버튼',field:'입력',badge:'배지',group:'입력 그룹'};
  for(const r of reviewRadii(product,scales)){
    const cell=el('div','','contrast-pair');
    const example=el('b',`${roles[r.role]}　${r.display}`);
    Object.assign(example.style,{background:'var(--ds-subtle)',color:'var(--ds-accent-ink)',borderRadius:r.css,padding:'8px 12px'});
    cell.append(example,el('span',`${r.status} · ${r.screens ? `${r.screens}개 출처 · `:''}${r.reason}`));
    if(r.ratio)cell.append(el('span','반경 / 높이　'+[...new Set(r.ratio.map(n=>`${+(n*100).toFixed(1)}%`))].join(' ~ ')));
    shapes.append(cell);
  }
  sheet.append(
    title(product.name, '컴포넌트에 적용한 색상', '일반 글자 4.5:1 · 조작에 필요한 테두리와 표시 3:1'),
    summary,
    title(product.name,'모서리 선택','원형과 부분 모서리는 일반형에서 제외 · 독립 화면 우선 · 근거 부족 시 제안'),
    shapes,
    scaleHeading,
    ...scales.map(strip),
  );
  return { base, sheet };
}
