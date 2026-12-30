import type { Box } from '../screen/observe-screen.ts';
import type { ReviewUnit, StateComparison } from './domain-eval.ts';

export interface ReviewTarget {
  screen: number;
  role: string;
  box?: Box;
  regionIds?: number[];
  checkId?: number;
  locations: { box: Box; image?: string; context?: true; label?: string }[];
}
export interface ReviewNote {
  target: ReviewTarget;
  observed: string;
  decision: string;
  accept: string[];
  note?: string;
  requiredEvidence?: string[];
  unresolved?: string[];
  counterexamples?: string[];
  unit?: ReviewUnit;
  comparison?: StateComparison;
}
interface Source {
  fingerprint: string;
  labels: Record<string, string>;
  units: Record<ReviewUnit,string>;
  originals?: string[];
  images: Record<string,string>;
  sizes: { width: number; height?: number }[];
  notes: ReviewNote[];
}

// Serialized into the offline report. Keep observations separate from the suggested
// boundary and rationale: only the facts may go into a blind second pass.
export function mountFeedback({ fingerprint, labels, units, originals, images, sizes, notes }: Source,
  changed: (note:ReviewNote, removed?:boolean) => void) {
  let nextId = notes.length + 1;
  const get = (id:string) => document.getElementById(id)!;
  const button = (id:string) => get(id) as HTMLButtonElement;
  const dialog = get('editor') as HTMLDialogElement;
  const form = get('noteForm') as HTMLFormElement;
  const role = get('noteRole') as HTMLInputElement;
  const observed = get('observed') as HTMLTextAreaElement;
  const why = get('why') as HTMLTextAreaElement;
  const requiredEvidence = get('requiredEvidence') as HTMLTextAreaElement;
  const unresolved = get('unresolved') as HTMLTextAreaElement;
  const counterexamples = get('counterexamples') as HTMLTextAreaElement;
  const lines = (field:HTMLTextAreaElement) => field.value.split('\n').map(v=>v.trim()).filter(Boolean);
  const decision = get('decision') as HTMLSelectElement;
  const unit = get('unit') as HTMLSelectElement;
  for (const [value,label] of Object.entries(units)) unit.add(new Option(label,value));
  const alternatives = get('alternatives');
  const area = get('scopePhoto');
  const photo = get('scopeImage') as HTMLImageElement;
  const marker = get('scopeBox');
  const more = get('more') as HTMLDetailsElement;
  const notesPanel = get('notes') as HTMLDetailsElement;
  const afterScreen = get('afterScreen') as HTMLSelectElement;
  const trigger = get('trigger') as HTMLInputElement;
  const first = button('editBefore'), second = button('editAfter');
  get('chooseAfter').hidden = !originals || originals.length < 2;
  for (let i=1; i <= (originals?.length ?? 0); i++) afterScreen.add(new Option(`화면 ${i}`,String(i)));
  const extra = new Map<string,HTMLInputElement>();
  for (const [value, name] of Object.entries(labels)) {
    decision.add(new Option(name,value));
    if (value === 'hold') continue;
    const label = document.createElement('label');
    const control = document.createElement('input');
    control.type = 'checkbox';
    control.value = value;
    extra.set(value,control);
    label.append(control,name);
    alternatives.append(label);
  }
  function updateChoices() {
    alternatives.hidden = !decision.value || decision.value === 'hold';
    for (const [value, input] of extra) {
      input.disabled = alternatives.hidden || value === decision.value;
      input.parentElement!.hidden = input.disabled;
      if (input.disabled) input.checked = false;
    }
  }
  decision.onchange = updateChoices;

  let target: ReviewTarget, editing: ReviewNote | undefined;
  let box: Box, original: Box[], ranges: Box[];
  let beforeBoxes: Box[], afterBoxes: Box[] | undefined;
  const boxIndex=get('boxIndex') as HTMLSelectElement;
  const otherBoxes=get('otherBoxes');
  let showingAfter = false;
  let width = 0, height = 0;
  let drag: { id:number; x:number; y:number; rect:DOMRect; before:Box } | undefined;
  function place(mark:HTMLElement,[x,y,w,h]:Box) {
    mark.style.cssText = `left:${x*100/width}%;top:${y*100/height}%;width:${w*100/width}%;height:${h*100/height}%`;
  }
  function setBox(next: Box) {
    box = ranges[boxIndex.selectedIndex] = next;
    const [x,y,w,h] = box;
    place(marker,box);
    get('boxHelp').textContent='';
    get('scopeSize').textContent = `x ${x}, y ${y} · ${w} × ${h}`;
  }
  const clamp = (v:number, max:number) => Math.max(0,Math.min(v,max));
  area.onpointerdown = event => {
    if (event.pointerType==='touch' && area.classList.contains('panning')) return;
    if (event.button !== 0 || !event.isPrimary || drag) return;
    area.setPointerCapture(event.pointerId);
    drag = { id:event.pointerId, x:event.clientX, y:event.clientY, rect:area.getBoundingClientRect(), before:box };
  };
  area.onpointermove = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const { x, y, rect } = drag;
    if (Math.abs(event.clientX-x) < 2 || Math.abs(event.clientY-y) < 2) return;
    const left = clamp(Math.floor((Math.min(x,event.clientX)-rect.left)*width/rect.width),width-1);
    const top = clamp(Math.floor((Math.min(y,event.clientY)-rect.top)*height/rect.height),height-1);
    const right = clamp(Math.ceil((Math.max(x,event.clientX)-rect.left)*width/rect.width),width);
    const bottom = clamp(Math.ceil((Math.max(y,event.clientY)-rect.top)*height/rect.height),height);
    setBox([left,top,Math.max(1,right-left),Math.max(1,bottom-top)]);
  };
  area.onpointerup = event => { if (drag?.id === event.pointerId) drag = undefined; };
  area.onlostpointercapture = () => {
    if (drag) setBox(drag.before);
    drag = undefined;
  };
  area.onkeydown = event => {
    if (!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const [x,y,w,h] = box;
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    setBox(event.shiftKey
      ? [x,y,Math.max(1,clamp(w+dx,width-x)),Math.max(1,clamp(h+dy,height-y))]
      : [clamp(x+dx,width-w),clamp(y+dy,height-h),w,h]);
    if (viewport.classList.contains('expanded')) {
      const view=viewport.getBoundingClientRect(), mark=marker.getBoundingClientRect();
      const offset=(edge:number,start:number,end:number)=>edge-Math.min(end-5,Math.max(start+5,edge));
      viewport.scrollBy(dx && offset(event.shiftKey||dx>0 ? mark.right : mark.left,view.left,view.right),
        dy && offset(event.shiftKey||dy>0 ? mark.bottom : mark.top,view.top,view.bottom));
    }
  };
  const viewport = get('scopeWindow');
  const resize = button('resizeView');
  const touchMode=get('touchMode'), pan=button('panScope'), drawScope=button('drawScope');
  const dragHelp=get('dragHelp'), originalHelp=dragHelp.textContent;
  function panMode(on:boolean) {
    area.classList.toggle('panning',on);
    pan.setAttribute('aria-pressed',String(on));
    drawScope.setAttribute('aria-pressed',String(!on));
    dragHelp.textContent=on ? '사진을 밀어 원하는 위치로 이동한 뒤 ‘범위 지정’을 선택하세요.' : originalHelp;
  }
  pan.onclick=()=>panMode(true);
  drawScope.onclick=()=>panMode(false);
  new ResizeObserver(()=>{
    if (dialog.open && !viewport.classList.contains('expanded')) resize.hidden=width<=area.clientWidth;
  }).observe(area);
  function zoom(expanded: boolean) {
    viewport.classList.toggle('expanded',expanded);
    touchMode.hidden=!expanded || !navigator.maxTouchPoints;
    panMode(!touchMode.hidden);
    resize.textContent = expanded ? '한눈에 보기' : '실제 크기';
    if (expanded) {
      const [x,y,w,h] = box;
      viewport.scrollTo(w >= viewport.clientWidth ? x : x+(w-viewport.clientWidth)/2,
        h >= viewport.clientHeight ? y : y+(h-viewport.clientHeight)/2);
    }
  }
  resize.onclick = () => zoom(!viewport.classList.contains('expanded'));
  function chooseBox(index:number,reveal=true) {
    drag=undefined;
    otherBoxes.replaceChildren();
    boxIndex.replaceChildren();
    for (const [i,bounds] of ranges.entries()) {
      boxIndex.add(new Option(`위치 ${i+1} / ${ranges.length}`,String(i)));
      if (i===index) continue;
      const mark=document.createElement('span');
      place(mark,bounds);
      otherBoxes.append(mark);
    }
    boxIndex.selectedIndex=index;
    boxIndex.hidden=button('removeBox').hidden=ranges.length===1;
    setBox(ranges[index]);
    if (reveal && viewport.classList.contains('expanded')) zoom(true);
  }
  boxIndex.onchange=()=>chooseBox(boxIndex.selectedIndex);
  button('addBox').onclick=()=>{
    // Start with the same dimensions for keyboard users; moving or redrawing
    // this copy is required before it can be recorded.
    ranges.push(box);
    chooseBox(ranges.length-1,false);
    panMode(false);
    get('boxHelp').textContent='새 위치를 끌어 그리거나 방향키로 옮기세요. 기존 위치는 점선으로 남습니다.';
    area.focus({preventScroll:true});
  };
  button('removeBox').onclick=()=>{
    const at=boxIndex.selectedIndex;
    ranges.splice(at,1);
    chooseBox(Math.min(at,ranges.length-1));
    (boxIndex.hidden ? button('addBox') : boxIndex).focus();
  };
  button('resetBox').onclick = () => {
    ranges.splice(0,ranges.length,...original);
    zoom(false);
    chooseBox(0);
  };
  function initialBoxes(id:number,after:boolean):Box[] {
    const comparison=editing?.comparison;
    if (after && comparison?.screen===id) return [comparison.box,...(comparison.targets??[])];
    if (!after && target.locations.length) return target.locations.map(location=>location.box);
    return [[0,0,sizes[id-1].width,sizes[id-1].height!]];
  }

  function showStage(after: boolean) {
    showingAfter = after;
    const id = after ? Number(afterScreen.value) : target.screen;
    const size = sizes[id-1];
    width = size.width;
    height = size.height!;
    original=initialBoxes(id,after);
    ranges=after ? (afterBoxes??=original.slice()) : beforeBoxes;
    area.style.setProperty('--ratio',String(width/height));
    area.style.setProperty('--original',`${width}px`);
    photo.src = originals![id-1];
    photo.alt = `화면 ${id} 검수 원본`;
    zoom(false);
    chooseBox(0);
    first.setAttribute('aria-pressed',String(!after));
    second.setAttribute('aria-pressed',String(after));
    if (dialog.open) resize.hidden = width <= area.clientWidth;
  }
  function preparePair() {
    const enabled = !!afterScreen.value;
    get('stagePicker').hidden = get('triggerField').hidden = !enabled;
    trigger.required = enabled;
    first.textContent = `조작 전 · 화면 ${target.screen}`;
    second.textContent = `조작 후 · 화면 ${afterScreen.value}`;
    const range = enabled ? `${target.screen} → ${afterScreen.value}` : String(target.screen);
    get('noteHeading').textContent = `화면 ${range} · ${editing ? '메모 수정' : '확인한 사실 적기'}`;
  }
  first.onclick = () => { if (showingAfter) showStage(false); };
  second.onclick = () => { if (!showingAfter) showStage(true); };
  afterScreen.onchange = () => {
    afterBoxes = undefined;
    trigger.value = '';
    preparePair();
    showStage(!!afterScreen.value);
  };

  function open(at: ReviewTarget, saved?: ReviewNote, after=false) {
    editing = saved;
    target = at;
    drag = undefined;
    form.reset();
    role.value = at.role;
    // Never copy a model's opinion or prose into the fact field.
    observed.value = saved?.observed ?? '';
    why.value = saved?.note ?? '';
    requiredEvidence.value = saved?.requiredEvidence?.join('\n') ?? '';
    unresolved.value = saved?.unresolved?.join('\n') ?? '';
    counterexamples.value = saved?.counterexamples?.join('\n') ?? '';
    decision.value = saved?.decision ?? '';
    updateChoices();
    for (const key of saved?.accept ?? []) {
      const input = extra.get(key);
      if (input && !input.disabled) input.checked = true;
    }
    unit.value = saved?.unit ?? '';
    more.open = !!why.value || !!saved?.accept.length || !!saved?.unit ||
      !!requiredEvidence.value || !!unresolved.value || !!counterexamples.value;
    get('noteError').textContent = '';
    get('noteHeading').textContent = `화면 ${at.screen} · ${saved ? '메모 수정' : '확인한 사실 적기'}`;
    const url = originals?.[at.screen-1];
    get('imageEditor').hidden = !url;
    const parts = get('noteParts');
    parts.replaceChildren();
    parts.hidden = !!url;
    if (url) {
      for (const option of afterScreen.options) option.disabled = option.value === String(at.screen);
      afterScreen.value = saved?.comparison ? String(saved.comparison.screen) : '';
      trigger.value = saved?.comparison?.trigger ?? '';
      beforeBoxes=initialBoxes(at.screen,false);
      afterBoxes=saved?.comparison ? initialBoxes(saved.comparison.screen,true) : undefined;
      preparePair();
      showStage(after && !!saved?.comparison);
    } else {
      for (const [i,loc] of at.locations.entries()) {
        const caption = loc.context ? '같은 날짜 칸 · 맥락' : loc.label ?? (i ? `함께 볼 위치 ${i}` : '관찰 위치');
        const part = document.createElement('figure');
        if (loc.image) {
          const image = new Image();
          image.src = images[loc.image];
          image.alt = caption;
          part.append(image);
        }
        const label = document.createElement('figcaption');
        label.textContent = caption + (loc.image ? '' : ' · 이미지 미수집');
        part.append(label);
        parts.append(part);
      }
      const legend = document.createElement('p');
      legend.textContent = at.regionIds?.length ? `영역 ${at.regionIds.join(', ')}` : `위치 ${at.box!.join(', ')}`;
      parts.append(legend);
    }
    dialog.showModal();
    if (url) resize.hidden = width <= area.clientWidth;
    dialog.scrollTop = 0;
  }
  button('cancelNote').onclick = () => dialog.close();
  dialog.onclose = () => {
    if (dialog.open) return;
    drag = undefined;
    photo.removeAttribute('src');
    get('noteParts').replaceChildren();
  };

  function draw(dirty = false) {
    notesPanel.hidden = !notes.length;
    get('noteCount').textContent = `관찰 메모 ${notes.length}개`;
    button('saveNotes').hidden = !notes.length;
    get('saveStatus').textContent = dirty && notes.length ? '이 창에만 반영됐습니다. 닫기 전에 파일로 저장하세요.' : '';
    const list = get('noteList');
    list.replaceChildren();
    for (const item of notes) {
      const entry = document.createElement('li');
      const caption = document.createElement('strong');
      const after = item.comparison ? ` → ${item.comparison.screen}` : '';
      const scope=item.unit ? ` · ${units[item.unit]}` : '';
      caption.textContent = `화면 ${item.target.screen}${after} · ${item.target.role}${scope} · ${labels[item.decision]}`;
      const facts = document.createElement('p');
      facts.textContent = item.observed;
      const criteria = document.createElement('small');
      criteria.textContent = `필수 근거 ${item.requiredEvidence?.length ?? 0}개 · 남은 조건 ${item.unresolved?.length ?? 0}개 · 반례 ${item.counterexamples?.length ?? 0}개`;
      const edit = document.createElement('button');
      edit.textContent = '수정';
      edit.setAttribute('aria-label',`${item.target.role} 수정`);
      edit.onclick = () => open(item.target,item);
      const remove = document.createElement('button');
      remove.textContent = '제외';
      remove.setAttribute('aria-label',`${item.target.role} 검수 파일에서 제외`);
      remove.onclick = () => {
        const index = notes.indexOf(item);
        notes.splice(index,1);
        draw(true);
        changed(item,true);
        const undo = document.createElement('button');
        undo.textContent = '제외 취소';
        undo.onclick = () => {
          notes.splice(index,0,item);
          draw(true);
          changed(item);
          notesPanel.querySelector('summary')!.focus();
        };
        get('saveStatus').append(' ',undo);
        undo.focus();
      };
      entry.append(caption,facts,criteria,edit,remove);
      list.append(entry);
    }
  }
  form.onsubmit = event => {
    event.preventDefault();
    const name = role.value.trim(), fact = observed.value.trim();
    if (!name || !fact) {
      get('noteError').textContent = '역할과 원본에서 확인한 사실을 적으세요.';
      (!name ? role : observed).focus();
      return;
    }
    if (originals) {
      for (const group of [beforeBoxes,afterBoxes]) {
        if (!group || group.length<2) continue;
        const seen=new Set<string>();
        const at=group.findIndex(r=>{
          const key=String(r);
          if (seen.has(key)) return true;
          seen.add(key);
          return false;
        });
        if (at<0) continue;
        showStage(group===afterBoxes);
        chooseBox(at);
        get('boxHelp').textContent='같은 위치가 두 번 표시됐습니다. 선택한 위치를 옮기거나 빼세요.';
        area.focus();
        return;
      }
    }
    let comparison: StateComparison | undefined;
    if (afterScreen.value) {
      const action = trigger.value.trim();
      if (!action) {
        get('noteError').textContent = '어떤 조작으로 결과 화면이 나타났는지 적으세요.';
        trigger.focus();
        return;
      }
      comparison = { screen:Number(afterScreen.value), trigger:action, box:afterBoxes![0],
        ...(afterBoxes!.length>1 ? {targets:afterBoxes!.slice(1)} : {}) };
    }
    const selection = originals
      ? { ...target, role:name, box:beforeBoxes[0], locations:beforeBoxes.map(box=>({box})) }
      : { ...target, role:name };
    const position=(t:ReviewTarget)=>originals ? t.locations.map(l=>l.box.join(',')).sort().join(';')
      : String(t.regionIds ?? t.box);
    const key=position(selection);
    if (notes.some(item => item !== editing && item.target.screen === selection.screen && item.target.role === name &&
        item.comparison?.screen === comparison?.screen && (item.unit ?? '') === unit.value &&
        !!item.target.regionIds === !!selection.regionIds && position(item.target) === key)) {
      get('noteError').textContent = '같은 위치와 역할의 기록이 있습니다. 관찰 메모에서 수정하세요.';
      return;
    }
    const item: ReviewNote = { target:selection, observed:fact, decision:decision.value, comparison,
      unit:(unit.value || undefined) as ReviewUnit|undefined,
      accept:[...extra.values()].filter(input => !input.disabled && input.checked).map(input => input.value),
      note:why.value.trim() || undefined, requiredEvidence:lines(requiredEvidence),
      unresolved:lines(unresolved), counterexamples:lines(counterexamples) };
    if (editing) notes[notes.indexOf(editing)] = item;
    else {
      item.target.checkId = nextId++;
      notes.push(item);
    }
    draw(true);
    dialog.close();
    changed(item);
  };
  button('saveNotes').onclick = () => {
    const findings = notes.map(({target:{screen,box,regionIds,role,locations},observed,decision,accept,note,
      comparison,unit,requiredEvidence,unresolved,counterexamples}) => ({
      ...(regionIds ? { regionIds } : { screen,box }), role, observed, decision, comparison, unit,
      ...(originals && locations.length>1 ? {targets:locations.slice(1).map(loc=>loc.box)} : {}),
      ...(accept.length ? {accept} : {}), note,
      ...(requiredEvidence?.length ? {requiredEvidence} : {}),
      ...(unresolved?.length ? {unresolved} : {}),
      ...(counterexamples?.length ? {counterexamples} : {}),
    }));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify({fingerprint,findings},null,2)],{type:'application/json'}));
    link.download = 'feedback.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),1000);
    get('saveStatus').textContent = '검수 파일 다운로드를 요청했습니다. 이미지와 모델 원문은 포함하지 않습니다.';
  };
  draw();
  return (at:ReviewTarget,after=false) => {
    const add = button('addNote');
    add.hidden = !originals && !at.box;
    add.textContent = at.checkId ? '메모 수정' : '확인한 사실 적기';
    button('newNote').hidden = !originals || !at.checkId;
    button('newNote').onclick = () => open({ screen:at.screen, role:'', locations:[] });
    add.onclick = () => {
      const saved = at.checkId ? notes.find(item=>item.target.checkId === at.checkId) : undefined;
      open(saved?.target ?? at,saved,after);
    };
  };
}
