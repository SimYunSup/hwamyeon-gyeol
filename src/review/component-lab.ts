import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { unitInputs } from '../../system/unit-inputs.ts';
import { componentLibrary } from '../screen/component-library.ts';
import { brandReview } from './brand.ts';
import { mountJudgments, type LabItem } from './component-judgments.ts';
import { reviewTasks, taskCheck, type ReviewTask } from './review-tasks.ts';

// The suggestion belongs to this experiment only. Neither the converter's
// calculation nor the behavior of every numeric input is a reviewer decision.
function temperatureExample(stage: HTMLElement, convert: typeof unitInputs) {
  const fields = [
    {id:'f', label:'화씨 (°F)', scale:1.8, offset:32, min:-459.67},
    {id:'c', label:'섭씨 (°C)', scale:1, offset:0, min:-273.15},
    {id:'k', label:'켈빈 (K)', scale:1, offset:273.15, min:0},
  ];
  const rules = fields.flatMap(({id:source}) => fields.filter(f => f.id !== source)
    .map(({id:target}) => ({source,target,format:{digits:2}})));
  const {element} = convert({fields,rules})({label:'온도 변환'});
  const inputs = [...element.querySelectorAll('input')];
  const markers = inputs.map((input, i) => {
    const marker = document.createElement('span');
    marker.id = `previous-${i}`;
    marker.className = 'previous';
    marker.textContent = '이전 계산값';
    input.closest('label')!.after(marker);
    return marker;
  });
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = true;
  const label = document.createElement('label');
  label.className = 'experiment';
  label.append(toggle,'시안 비교 · 이전 계산값 표시');
  function refresh() {
    const invalid = inputs.find(input => input.ariaInvalid === 'true');
    inputs.forEach((input, i) => {
      const marker = markers[i];
      marker.hidden = !toggle.checked || !invalid || input === invalid || !input.value;
      if (!marker.hidden) input.setAttribute('aria-describedby', marker.id);
      else if (input.getAttribute('aria-describedby') === marker.id) input.removeAttribute('aria-describedby');
    });
  }
  element.addEventListener('input',refresh);
  toggle.onchange = refresh;
  stage.append(element,label);
  for (const value of ['25','-300']) {
    inputs[1].value = value;
    inputs[1].dispatchEvent(new Event('input',{bubbles:true}));
  }
}

// The iframe and the deterministic evaluator use the exact same document.
export function componentPreview(task: ReviewTask) {
  const temperature = task.id === 'unitInputs';
  const kit = componentLibrary(temperature ? [] : [{kind:task.id}]);
  if (!temperature && !kit.templates) throw Error(`실행 예시가 없습니다: ${task.id}`);
  const mount = temperature ? `(${temperatureExample})(stage, ${unitInputs});` : `
    const template = document.querySelector('template[data-component]');
    const root = document.createElement('div');
    root.append(template.content);
    const mount = ${kit.runtime};
    mount(root,template.dataset.component);
    stage.replaceWith(root.querySelector('.api-stage'));
  `;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
    <title>${task.name} · 화면결</title><style>${kit.styles}
    *{box-sizing:border-box}body{margin:0;background:#f5f7fa;color:#192533;font:16px/1.5 system-ui,sans-serif}
    main{padding:4px;max-width:820px;margin:auto;overflow-wrap:anywhere}
    .component-api .api-stage{padding:14px;min-height:${task.id === 'dialog' ? 265 : 142}px;border:0;background:#f5f7fa;gap:12px;--ds-brand:#165da3;--ds-hover:#104c85;--ds-pressed:#0f3b65;--ds-accent-ink:#104e90;--ds-accent-line:#165da3;--ds-subtle:#e6f1ff}
    .api-stage > button{justify-self:start}.api-stage>.ds-field,.api-stage>.ds-hex-color-input,.api-stage>.ds-slider-input,.api-stage>.ds-dimension-input{width:min(100%,470px);justify-self:center}
    .api-stage>output{font-size:15px;color:#294d71}
    .api-stage .choice-playground :is(.choice-edit,.choice-flags,.choice-settings){display:none}
    .api-stage .choice-playground output{font:15px/1.5 system-ui,sans-serif}
    .previous:not([hidden]){display:inline-block;color:#774005;background:#fff1d3;font-size:14px;font-weight:650;padding:2px 7px;margin-top:6px;border-radius:5px}
    .experiment{display:flex;align-items:center;gap:7px;font-size:14px;min-height:34px;cursor:pointer}
    .experiment input{margin:0;width:18px;height:18px;accent-color:#165da3}
    .experiment input:focus-visible{outline:3px solid #165da3;outline-offset:2px}
    @media(max-width:520px){.ds-composition-fields{grid-template-columns:1fr}.api-stage [data-field]{position:relative}.previous:not([hidden]){position:absolute;right:0;top:0;font-size:12px;margin:0;padding:0 5px}}
    </style></head><body><main class="component-api"><div class="api-stage"></div></main>
    ${kit.templates}<script>{const stage=document.querySelector('.api-stage');${mount}}</script></body></html>`;
}

export function serveComponentLab(port = 43812) {
  const pages = new Map<string,string>();
  const items: LabItem[] = reviewTasks.map(task => {
    const preview = componentPreview(task);
    const {checkId} = taskCheck(task);
    const revision = createHash('sha256').update(preview).digest('hex');
    pages.set('/demo/' + task.id, preview);
    return {id:task.id, name:task.name, question:task.question, instruction:task.instruction, checkId, revision};
  });
  const template = brandReview(readFileSync(new URL('./component-lab.html',import.meta.url),'utf8'));
  pages.set('/',template.replace('<!-- lab-script -->', () =>
    `<script>(${mountJudgments})(${JSON.stringify(items).replaceAll('<','\\u003c')})</script>`));
  const server = createServer((req,res) => {
    const address = server.address();
    if (!address || typeof address === 'string' || req.headers.host !== `127.0.0.1:${address.port}`) {
      res.writeHead(403).end(); return;
    }
    if (req.method !== 'GET') { res.writeHead(405,{Allow:'GET'}).end(); return; }
    const html = pages.get(req.url ?? '');
    if (!html) { res.writeHead(404).end(); return; }
    res.writeHead(200, {
      'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
      'Content-Security-Policy':`default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; frame-src 'self'; frame-ancestors ${req.url === '/' ? "'none'" : "'self'"}; connect-src 'none'; base-uri 'none'; form-action 'none'`,
    });
    res.end(html);
  });
  return server.listen(port,'127.0.0.1');
}
