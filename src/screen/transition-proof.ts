import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import type { retentionFor, observationIssue, pointerLabels, ExtractionEvidence, Observation } from './screen-evidence.ts';
import type { ReviewInput } from './screen-review.ts';

// Only an explicit local CLI option authorizes reading captures. Never infer
// a folder from a snapshot, a web upload, or a consumer's source path.
export function transitionImages(input:ReviewInput, directory?:string) {
  if (directory===undefined) return null;
  if (!directory.trim()) throw Error('동작 원본 폴더를 지정하세요.');
  const root=realpathSync(directory);
  if (!statSync(root).isDirectory()) throw Error('동작 원본에는 PNG가 든 폴더가 필요합니다.');
  const byName:Record<string,number>=Object.create(null);
  const unique=new Map<string,number>();
  const owners=new Map<string,string>(), repeated=new Set<string>();
  const signature=Buffer.from('89504e470d0a1a0a','hex');
  function load(name:string) {
    if (Object.hasOwn(byName,name)) return byName[name];
    let file:string;
    try {
      file=realpathSync(join(root,name));
    } catch (error) {
      // A missing attachment should not hide the other recorded states.
      if ((error as NodeJS.ErrnoException).code!=='ENOENT') throw error;
      byName[name]=-1;
      return -1;
    }
    const local=relative(root,file);
    if (isAbsolute(local) || local==='..' || local.startsWith('..'+sep) ||
        !local.toLowerCase().endsWith('.png') || !statSync(file).isFile())
      throw Error(`지정한 폴더 안의 PNG만 열 수 있습니다: ${name}`);
    const bytes=readFileSync(file);
    if (!bytes.subarray(0,8).equals(signature)) throw Error(`동작 원본이 PNG가 아닙니다: ${name}`);
    const url='data:image/png;base64,'+bytes.toString('base64');
    let id=unique.get(url);
    if (id===undefined) {
      id=unique.size;
      unique.set(url,id);
    }
    byName[name]=id;
    return id;
  }
  function attach(observation:Observation) {
    for (const event of observation.transitions) {
      if (event.verification==='unverified' || !event.before || !event.after) continue;
      const a=load(event.before), b=load(event.after);
      if (a<0 || b<0 || a===b) continue;
      // Closing a disclosure can return to exactly its starting pixels. Only
      // flag identical pairs across sources, including reversed copies.
      const pair=a<b ? `${a}:${b}` : `${b}:${a}`;
      const owner=owners.get(pair);
      if (owner===undefined) owners.set(pair,observation.source);
      else if (owner!==observation.source) repeated.add(pair);
    }
  }
  for (const candidates of [input.candidates,input.branches?.candidates ?? []])
    for (const candidate of candidates) for (const entry of candidate.guardrail?.evidence ?? []) {
      attach(entry);
      if (entry.extraction) attach(entry.extraction.counterexample.observation);
    }
  return {byName,photos:[...unique.keys()],repeated:[...repeated]};
}

// Serialized into the local board. Viewing a record does not change its status.
export function mountTransitionProof(images:ReturnType<typeof transitionImages>, continuity:typeof retentionFor,
  issueFor:typeof observationIssue, methods:{pointerLabels:typeof pointerLabels; ClickWise:string; 'GUI-TELL':string; WebsiteBench:string}) {
  const get=(id:string)=>document.getElementById(id)!;
  const dialog=get('proofDialog') as HTMLDialogElement;
  const choose=get('proofSource') as HTMLSelectElement;
  const frames=get('proofFrames');
  const states=get('proofStates');
  const zoom=get('proofSize') as HTMLButtonElement;
  const compare=get('proofCompare') as HTMLButtonElement;
  const retention=get('proofRetention');
  const prev=get('proofPrev') as HTMLButtonElement;
  const next=get('proofNext') as HTMLButtonElement;
  const pager=get('proofPager');
  const method=get('proofMethod');
  const status={confirmed:'확인 기록',failed:'실패',unverified:'미확인'};
  const text=(tag:string,value:string)=>{const el=document.createElement(tag);el.textContent=value;return el};
  get('proofClose').onclick=()=>dialog.close();
  // Native close is queued: a second source may already be open.
  dialog.onclose=()=>{ if (!dialog.open) frames.replaceChildren(); };
  zoom.onclick=()=>{
    const actual=frames.classList.toggle('actual');
    zoom.textContent=actual?'전체 맞춤':'실제 크기';
    for (const pane of frames.querySelectorAll('figure')) pane.scrollTo(0,0);
  };
  const repeated=new Set(images?.repeated);
  function pictureIssue(event:Observation['transitions'][number]) {
    if (!images || event.verification==='unverified' || !event.before || !event.after) return;
    const a=images.byName[event.before],b=images.byName[event.after];
    if (a<0 || b<0) return '사진 누락';
    if (a===b) return '전후 동일';
    if (repeated.has(a<b ? `${a}:${b}` : `${b}:${a}`)) return '다른 출처와 동일';
  }
  function showMethod(event:Observation['transitions'][number] | undefined) {
    method.replaceChildren();
    function cite(name:'ClickWise'|'GUI-TELL'|'WebsiteBench',fact:string) {
      const line=document.createElement('span');
      const a=document.createElement('a');
      a.href=methods[name];
      a.target='_blank';
      a.rel='noopener noreferrer';
      a.textContent=name;
      line.append(a,' · ',fact);
      method.append(line);
    }
    const p=event?.probe;
    if (p?.after) cite('ClickWise',`같은 위치의 조작 전후: ${methods.pointerLabels[p.state]} → ${methods.pointerLabels[p.after]}`);
    if (p?.cue && p.box) {
      const cue=`${p.cue[2]} × ${p.cue[3]}px`, box=`${p.box[2]} × ${p.box[3]}px`;
      cite('GUI-TELL',p.kind==='label' && p.box[2]>p.cue[2]
        ? `선택 표시 ${cue} · 글자와 여백까지 포함한 칸 ${box}`
        : `안쪽 표시 ${cue} · 누를 수 있는 곳 ${box}`);
    }
    if (event?.retention) cite('WebsiteBench','직전 화면뿐 아니라 앞서 정한 기준 단계와 같은 항목을 대조합니다.');
    method.hidden=!method.childElementCount;
  }
  function showEvent(item:Observation,state:string,againstBaseline=false) {
    const event=item.transitions.find(t=>t.state===state);
    const recorded=event?.verification ?? 'unverified';
    const check=event && continuity(item,event);
    retention.hidden=!check;
    retention.textContent=check?.summary ?? '';
    if (check?.result==='gap') retention.textContent+=' · 직전 결과와 다음 조작 전 사진이 이어지는지, 중간 단계가 모두 확인됐는지 보세요.';
    retention.classList.toggle('warning',!!check && check.result!=='kept');
    compare.hidden=!check?.baseline || check.baseline===event?.before;
    compare.textContent=againstBaseline?'직전 단계와 비교':'유지 기준과 비교';
    compare.onclick=()=>showEvent(item,state,!againstBaseline);
    get('proofAction').textContent=item.journey ? event?.trigger ?? status[recorded]
      : `${state} · ${status[recorded]}${event?.trigger ? ` · ${event.trigger}` : ''}`;
    get('proofOutcome').hidden=!event?.outcome;
    get('proofOutcome').textContent=event?.outcome ?? '';
    showMethod(event);
    frames.replaceChildren();
    frames.classList.remove('actual');
    zoom.hidden=true;
    zoom.textContent='실제 크기';
    const note=get('proofNote');
    note.textContent='';
    if (!event || recorded==='unverified') {
      note.textContent='이 필수 상태는 확인되지 않았습니다.';
      return;
    }
    if (!event.before || !event.after) {
      note.textContent='이 조작의 전후 화면이 모두 기록되지 않았습니다.';
      return;
    }
    const before=againstBaseline ? check!.baseline! : event.before;
    if (!images) {
      note.textContent=`${before} → ${event.after} · 파일 이름만 기록됐습니다. 원본을 보려면 --evidence-dir로 캡처 폴더를 지정하세요.`;
      return;
    }
    // Matching pixels can be the expected result when revisiting a prior state.
    const issue=againstBaseline
      ? (images.byName[before]<0 || images.byName[event.after]<0 ? '사진 누락' : undefined)
      : pictureIssue(event);
    if (issue==='사진 누락') note.textContent='지정한 폴더에 없는 사진이 있어 전후를 대조할 수 없습니다.';
    if (issue==='전후 동일') note.textContent='두 PNG의 내용이 같습니다. 동작 차이는 별도 근거로 확인하세요.';
    if (issue==='다른 출처와 동일') note.textContent='다른 출처에서도 같은 두 사진을 사용합니다. 이 사진만으로 독립된 두 사용처를 확인할 수 없습니다.';
    for (const [label,file] of [[againstBaseline ? `유지 기준 · ${event.retention!.from}` : '조작 전',before],['조작 후',event.after]]) {
      const figure=document.createElement('figure');
      figure.append(text('figcaption',item.journey ? label : `${label} · ${file}`));
      frames.append(figure);
      const id=images.byName[file];
      if (id<0) {
        figure.append(text('p','사진 누락'));
        continue;
      }
      figure.tabIndex=0;
      const photo=new Image();
      photo.alt=`${item.flow} · ${state} · ${label}`;
      photo.onerror=()=>photo.replaceWith(text('p',`이미지를 읽지 못했습니다: ${file}`));
      photo.src=images.photos[id];
      figure.append(photo);
      zoom.hidden=false;
    }
  }
  function open(entries:ExtractionEvidence[],title:string,source:string) {
    const cases:{entry:ExtractionEvidence; sample:Observation; expected?:'match'|'exclude'}[]=[];
    for (const entry of entries) {
      cases.push({entry,sample:entry});
      const test=entry.extraction?.counterexample;
      if (test) cases.push({entry,sample:test.observation,expected:test.expected});
    }
    choose.replaceChildren();
    for (const [i,{sample,expected}] of cases.entries()) {
      const type=expected ? '대조 사례' : '사용처';
      const warning=sample.transitions.some(pictureIssue) ? ' · 사진 확인 필요' : '';
      choose.add(new Option(`${type} · ${sample.flow} · ${sample.source}${warning}`,String(i)));
    }
    choose.selectedIndex=cases.findIndex(c=>!c.expected && c.sample.source===source);
    choose.disabled=cases.length===1;
    function display() {
      const {entry,sample,expected}=cases[choose.selectedIndex];
      const {contract}=sample;
      const journey=!!sample.journey;
      dialog.classList.toggle('journey',journey);
      choose.hidden=journey && choose.disabled;
      pager.hidden=!journey;
      get('proofTitle').textContent=journey ? sample.flow : `${title} · 동작 기록`;
      const summary=get('proofSummary');
      summary.hidden=!journey;
      if (journey) {
        const issue=issueFor(sample);
        get('proofContract').textContent=issue ? `확인할 결과 · ${contract.result}` : contract.result;
        summary.classList.toggle('warning',!!issue);
        summary.textContent=issue ?? `${sample.required.length}단계 연결 확인`;
      } else get('proofContract').textContent=`${contract.role} · ${contract.action} → ${contract.result}`;
      const notes=get('proofBasis');
      notes.replaceChildren();
      if (expected) notes.append(text('p',`대조 대상: ${entry.flow} · 예상: ${expected==='match'?'같은 동작':'구별해야 할 동작'}`));
      else {
        const use=entry.implementation;
        if (use) {
          const {file,owner,lines}=use.consumer;
          notes.append(text('p',`${use.id} · ${use.revision}`),text('p',`${file}:${[...new Set(lines)].join(', ')} · ${owner}`));
        }
        if (entry.existing) notes.append(text('p',`기존 ${entry.existing.kind==='reuse'?'재사용':'조합'} · ${entry.existing.reference}`));
        if (entry.extraction) {
          const {tried,gap,improvement}=entry.extraction;
          notes.append(text('p',`검토한 대안: ${tried}`),text('p',`한계: ${gap}`),text('p',`제안: ${improvement}`));
        }
      }
      states.replaceChildren();
      let firstGap:HTMLButtonElement|undefined, firstIssue:HTMLButtonElement|undefined, retained:HTMLButtonElement|undefined;
      const steps:HTMLButtonElement[]=[];
      for (const [i,state] of sample.required.entries()) {
        const event=sample.transitions.find(t=>t.state===state);
        const verified=event?.verification ?? 'unverified';
        const issue=event && pictureIssue(event);
        const check=event && continuity(sample,event);
        const button=document.createElement('button');
        steps.push(button);
        button.textContent=journey ? `${i+1}. ${state}` : `${state} · ${check?.label ?? status[verified]}`;
        if (journey && (verified!=='confirmed' || (check && check.result!=='kept')))
          button.append(' · '+(check?.label ?? status[verified]));
        if (issue) button.append(` · ${issue}`);
        if (issue) firstIssue??=button;
        if (check) {
          retained??=button;
          if (check.result!=='kept') firstGap??=button;
        }
        button.setAttribute('aria-pressed','false');
        button.onclick=()=>{
          states.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
          button.setAttribute('aria-pressed','true');
          if (journey) {
            get('proofStep').textContent=`${i+1} / ${sample.required.length} · ${state}`;
            prev.disabled=i===0;
            next.disabled=i===sample.required.length-1;
            prev.onclick=()=>steps[i-1].click();
            next.onclick=()=>steps[i+1].click();
            if (dialog.open) {
              button.scrollIntoView({block:'nearest',inline:'nearest'});
              dialog.scrollTop=0;
            }
          }
          showEvent(sample,state);
        };
        if (verified!=='confirmed') firstGap??=button;
        states.append(button);
      }
      (journey ? steps[0] : firstGap ?? firstIssue ?? retained ?? steps[0]).click();
    }
    choose.onchange=display;
    display();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  function bind(button:HTMLButtonElement,entries:ExtractionEvidence[],title:string,source?:string|null) {
    const sample=entries.find(e=>e.source===source);
    button.hidden=!sample;
    const warning=images && entries.some(e=>e.source===source && (e.transitions.some(pictureIssue) ||
      e.extraction?.counterexample.observation.transitions.some(pictureIssue)));
    const label=sample?.journey ? `전체 과정 보기 · ${sample.required.length}단계` : '상태별 동작 기록 보기';
    button.textContent=warning ? label+' · 사진 확인 필요' : label;
    button.onclick=sample ? ()=>open(entries,title,sample.source) : null;
  }
  return {bind,open};
}
