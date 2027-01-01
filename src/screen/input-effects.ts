import type { Page } from 'playwright';
import type { Box } from './observe-screen.ts';
import { action, interactionFailure, reachable } from './input-gesture.ts';
import { maxEffectSources, maxEffectNodes, type InputEffects, type PreviewProperty, type RestoreIssue } from './input-checks.ts';
import { generatedOutputs, type GeneratedOutput } from './generated-effects.ts';
import { probeUnits } from './unit-probe.ts';
import { probeSums } from './sum-probe.ts';
import type {UnitFrame} from './unit-recovery.ts';

type ResponseTarget = {id:number; properties?:PreviewProperty[]};
type EffectField = {
  el:Element; box:Box; kind:InputEffects['nodes'][number]['kind'];
  initial:string; index:number; generated?:GeneratedOutput; live?:boolean;
};

// Runs in the offline page. Keep the original nodes and values here: a rerender
// must never redirect the next gesture to a replacement at the same position.
function watchEffects({elements, reserved, paired, generated, limit, sumOnly}: {
  elements:Element[]; reserved:Box[]; paired:Box[]; generated:GeneratedOutput[]; limit:number; sumOnly:boolean;
}) {
  const excluded=generated.length?reserved:reserved.concat(paired);
  const occupied = new Set(excluded.map(String));
  const numeric = /^-?(?:0|[1-9]\d{0,7})(?:\.\d+)?$/;
  const sensitive = /password|passcode|secret|token|\botp\b|verification|captcha|credit|card.?number|\bcvc\b|\bcvv\b|phone|mobile|postal|zip.?code|비밀번호|인증|연락처|휴대폰|우편번호/i;
  const visible = (e:Element) => e.isConnected && e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) &&
    !e.closest('[inert],[aria-hidden=true],[aria-disabled=true],a[href],button,[contenteditable=true]');
  const read = (el:Element) => el instanceof HTMLInputElement ? el.value :
    el.matches('[role=slider]') ? el.getAttribute('aria-valuenow')??'' :
    el instanceof HTMLMeterElement || el instanceof HTMLProgressElement ? String(el.value) : el.textContent?.trim() ?? '';
  function readLive(el:Element) {
    if (!(el instanceof HTMLElement)) return read(el);
    for (const child of el.querySelectorAll('*'))
      if (!visible(child) && /\S/.test(child.textContent??'')) return '';
    return el.innerText.trim();
  }
  const fields:EffectField[]=[];
  const guards=new Map<Element,string>();
  function hitThumb(el:HTMLInputElement) {
    // A CSS thumb may be hit-testable even when the native track is height 0.
    // A large parent row alone is not evidence that the thumb is reachable.
    const r=el.getBoundingClientRect(),min=Number(el.min||0),max=Number(el.max||100);
    const root=el.getRootNode() as Document|ShadowRoot;
    const start=(el.valueAsNumber-min)/(max-min);
    const fraction=getComputedStyle(el).direction==='rtl'?1-start:start;
    return el.tabIndex>=0 && max>min && root.elementFromPoint(r.left+fraction*r.width,r.top)===el;
  }
  let limited = false;
  for (const [index,el] of elements.entries()) {
    if (!visible(el) || el.matches(':disabled')) continue;
    const initial = read(el);
    let kind:InputEffects['nodes'][number]['kind'] = 'output';
    if (!(el instanceof HTMLInputElement) && el.matches('[role=slider]')) {
      if (!(el instanceof HTMLElement) || el.tabIndex<0 || el.ariaReadOnly==='true' || !numeric.test(initial)) continue;
      kind='slider';
    } else if (el instanceof HTMLInputElement) {
      if (el.autocomplete && el.autocomplete !== 'off' || el.form?.querySelector('input[type=password]') ||
          sensitive.test([el.id,el.name,el.placeholder,el.ariaLabel,el.labels?.[0]?.textContent].join(' '))) continue;
      if (initial ? !numeric.test(initial) : el.type === 'text' && !['decimal','numeric'].includes(el.inputMode)) continue;
      if (!el.readOnly && el.ariaReadOnly !== 'true') {
        if (!el.validity.valid || el.matches('[role=searchbox]')) continue;
        kind = el.type === 'range' ? 'slider' : 'number';
      }
    } else if (initial.length>120 || el.querySelector('input,output,meter,progress,pre,code')) continue;
    const r=el.getBoundingClientRect();
    let {left,right,top,bottom}=r;
    if (kind==='slider') {
      const cx=r.left+scrollX+r.width/2,cy=r.top+scrollY+r.height/2;
      if (excluded.some(([x,y,w,h])=>cx>=x && cx<x+w && cy>=y && cy<y+h)) continue;
      if (!r.height && (!(el instanceof HTMLInputElement) || !hitThumb(el))) continue;
      if ((!r.height || r.width<50) && el.parentElement) {
        const row=el.parentElement.getBoundingClientRect();
        if (row.width>=r.width && row.height<=80 && el.parentElement.querySelectorAll('input,[role=slider]').length===1) {
          left=Math.min(left,row.left);right=Math.max(right,row.right);
          top=Math.min(top,row.top);bottom=Math.max(bottom,row.bottom);
        }
      }
    }
    const x=Math.floor(scrollX+left),y=Math.floor(scrollY+top);
    const box:Box=[x,y,Math.ceil(scrollX+right)-x,Math.ceil(scrollY+bottom)-y];
    if (x<0 || y<0 || !r.width || bottom<=top) continue;
    if (occupied.has(String(box))) {
      if (generated.length && kind==='number') guards.set(el,initial);
      continue;
    }
    if (fields.length===limit) { limited=true; break; }
    occupied.add(String(box));
    fields.push({el,box,kind,initial,index});
  }
  for (const output of generated) {
    if (fields.length===limit) { limited=true; break; }
    const {el,box,kind}=output;
    if (occupied.has(String(box))) continue;
    occupied.add(String(box));
    fields.push({el,box,kind,index:-1,initial:output.read(),generated:output});
  }
  // A live reading need not use <output>. Only consider a short, visible
  // number with an optional unit near the controls, never whole paragraphs.
  const displays=/^[+-]?(?:\d+(?:[.,]\d+)?|\.\d+)(?:\s*:\s*1|\s*(?:%|°?[\p{L}]{1,10}))?$/u;
  const inputs=fields.filter(f=>f.kind==='number'||f.kind==='slider');
  if (inputs.length && !limited) {
    const roots=new Set(inputs.map(f=>f.el.getRootNode()));
    const seen=new Set<Element>();
    scan: for (const root of roots) {
      const text=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      for (let node=text.nextNode();node;node=text.nextNode()) {
        const parent=node.parentElement;
        if (!parent || !/\d/.test(node.nodeValue??'') || !visible(parent)) continue;
        // The live region is the identity of a result whose numeric children
        // can be replaced. Never mistake a number inside live prose for one.
        const el=parent.closest('[aria-live]:not([aria-live=off])')??parent;
        if (seen.has(el) || el===parent && el.childElementCount>1 ||
            el.closest('label,output,meter,progress,[role=status],[role=slider],pre,code,button,[role=button],a,select,nav,table,script,style,noscript') ||
            el.querySelector('input,output,meter,progress,[role=slider],button,a,select')) continue;
        seen.add(el);
        if ((el.textContent?.length??0)>32) continue;
        const live=el.matches('[aria-live]:not([aria-live=off])');
        const initial=live?readLive(el):read(el);
        if (initial.length>32 || !displays.test(initial) || !visible(el)) continue;
        const r=el.getBoundingClientRect(),x=Math.floor(scrollX+r.left),y=Math.floor(scrollY+r.top);
        if (!r.width || !r.height || x<0 || y<0 || !inputs.some(f=>Math.abs(f.box[1]-y)<=innerHeight)) continue;
        const box:Box=[x,y,Math.ceil(scrollX+r.right)-x,Math.ceil(scrollY+r.bottom)-y];
        if (occupied.has(String(box))) continue;
        if (fields.length===limit) { limited=true; break scan; }
        occupied.add(String(box));
        fields.push({el,box,kind:'output',initial,index:-1,live});
      }
    }
  }
  if (sumOnly) {
    const watched=new Set(fields.map(field=>field.el));
    for (const el of elements) if (visible(el) && !watched.has(el)) guards.set(el,read(el));
  }
  const sources=[];
  for (const [id,{el,kind,initial,index}] of fields.entries()) {
    if (fields.length<2 || (kind!=='number' && kind!=='slider') ||
        sumOnly && (!(el instanceof HTMLInputElement) || el.type!=='number' || el.form ||
          el.closest('dialog,[role=dialog]') ||
          /결제|계좌|동의|인증|주문|구독|구매|credit|payment|checkout|consent|subscribe|account/i.test(
            [el.id,el.name,el.ariaLabel,el.labels?.[0]?.textContent,el.closest('fieldset')?.querySelector('legend')?.textContent].join(' ')))) continue;
    const rail=kind==='slider',native=el instanceof HTMLInputElement?el:undefined;
    const min=Number((native?native.min:el.ariaValueMin)||(rail?0:-Infinity));
    const max=Number((native?native.max:el.ariaValueMax)||(rail?100:Infinity));
    // Decimal keyboards are also used on integer-only editors. Preserve the
    // displayed precision unless this is a fractional or unit-interval value.
    const decimal=native?.type==='text' && native.inputMode==='decimal' && (initial.includes('.') || Math.abs(Number(initial))===1);
    const step=!native || native.step==='any' ? Math.min(1,(max-min)/100) :
      Number(native.step)>0 ? Number(native.step) : decimal?0.01:1;
    const start=initial ? Number(initial) : Math.max(min,Math.min(max,0));
    const edits:{value:number; steps:number}[]=[];
    const decrease=rail ? start>(min+max)/2 : decimal && start>=1;
    for (const steps of !initial ? [1,2,-1,-2,0] : decrease ? [-1,-2,1,2] : [1,2,-1,-2]) {
      const value=Number((start+steps*step).toPrecision(12));
      if (!Number.isFinite(value) || value<min || value>max || (initial && value===start) ||
          edits.some(edit=>edit.value===value)) continue;
      edits.push({value,steps});
      if (edits.length===2) break;
    }
    const horizontal=!native && el.ariaOrientation!=='vertical';
    const rtl=horizontal && getComputedStyle(el).direction==='rtl';
    if (edits.length===2) sources.push({id,index,initial,edits,rail,
      flat:rail && !!native && !el.getBoundingClientRect().height,
      increase:horizontal?(rtl?'ArrowLeft':'ArrowRight'):'ArrowUp',
      decrease:horizontal?(rtl?'ArrowRight':'ArrowLeft'):'ArrowDown'});
  }
  const reading=(f:EffectField)=>f.generated?f.generated.read():f.live?readLive(f.el):read(f.el);
  function baseline() {
    for (const [el,value] of guards) if (!visible(el) || read(el)!==value) return false;
    return fields.every(f=>visible(f.el) && reading(f)===f.initial);
  }
  let trusted=false;
  function onInput(event:Event) {
    if (event.isTrusted && (!(event instanceof KeyboardEvent) || /^Arrow(Up|Down|Left|Right)$/.test(event.key))) trusted=true;
  }
  function begin(id:number) {
    const {el}=fields[id];
    if (!baseline() || el.matches(':disabled,[readonly],[aria-readonly=true]')) return false;
    trusted=false;
    el.addEventListener(el instanceof HTMLInputElement?'input':'keydown',onInput,true);
    return true;
  }
  function stop(id:number) {
    const el=fields[id].el;
    el.removeEventListener(el instanceof HTMLInputElement?'input':'keydown',onInput,true);
  }
  const first=new Map<number,string>();
  async function observe(id:number,trial:number) {
    const deadline=performance.now()+(generated.length?800:500);
    const required=generated.length?6:3;
    let values=fields.map(f=>f.initial),stable=0;
    do {
      await new Promise<number>(requestAnimationFrame);
      const next=fields.map(reading);
      if (next.some((v,i)=>i!==id && v!==fields[i].initial) && next.every((v,i)=>v===values[i])) stable++;
      else stable=0;
      values=next;
    } while (stable<required && performance.now()<deadline);
    if (!trusted || stable<required || !numeric.test(values[id]) || (fields[id].initial && Number(values[id])===Number(fields[id].initial)) ||
        trial===1 && Number(values[id])===Number(first.get(id))) return [];
    if (trial===0) {
      first.clear();
      first.set(id,values[id]);
    }
    const targets:ResponseTarget[]=[];
    const siblings=new Map<Element,Set<string>>();
    for (const [i,f] of fields.entries()) {
      const value=values[i];
      if (i===id || value===f.initial || trial===1 && (!first.has(i) || value===first.get(i)) || !visible(f.el)) continue;
      const target:ResponseTarget={id:i};
      if (f.generated?.pixels) {
        if (!value) continue;
        target.properties=['pixels'];
      } else if (f.kind==='preview') {
        if (trial===1) {
          const before=JSON.parse(f.initial),a=JSON.parse(first.get(i)!),b=JSON.parse(value);
          const properties=(Object.keys(before) as PreviewProperty[]).filter(k=>
            before[k]!==a[k] && before[k]!==b[k] && a[k]!==b[k]);
          if (!properties.length) continue;
          // Repeated decorative tiles can show exactly the same effect. Keep
          // a single original per sibling set, only after testing both edits.
          const parent=f.el.parentElement;
          if (parent) {
            const key=JSON.stringify(properties.map(k=>[k,before[k],a[k],b[k]]));
            let seen=siblings.get(parent);
            if (!seen) siblings.set(parent,seen=new Set());
            if (seen.has(key)) continue;
            seen.add(key);
          }
          target.properties=properties;
        }
      } else if (f.kind==='code') {
        if (!f.generated?.valid?.(value)) continue;
      } else if (f.kind==='output') {
        if (f.index===-1 && !f.generated ? !displays.test(value) : !/\d/.test(value)) continue;
      } else if (!numeric.test(value) || f.initial && Number(value)===Number(f.initial) ||
          trial===1 && Number(value)===Number(first.get(i))) continue;
      if (trial===0) first.set(i,value);
      targets.push(target);
    }
    return targets;
  }
  async function unresolved(id:number) {
    const deadline=performance.now()+(generated.length?900:550);
    let stable=0;
    do {
      await new Promise<number>(requestAnimationFrame);
      stable=baseline()?stable+1:0;
      if (stable===3) return [];
    } while (performance.now()<deadline);
    const issues=new Set<RestoreIssue>();
    for (const [el,value] of guards) {
      if (!visible(el)) issues.add('missing');
      else if (read(el)!==value) issues.add('linked');
    }
    for (const [i,f] of fields.entries()) {
      if (!visible(f.el)) issues.add('missing');
      else if (reading(f)!==f.initial) issues.add(i===id?'source':
        f.kind==='number'||f.kind==='slider'?'linked':f.kind);
    }
    // A last-frame match without three stable readings is not a restoration.
    if (!issues.size) issues.add('unstable');
    return [...issues];
  }
  const unitNumeric=/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;
  function unitCandidates(ids:number[]) {
    return ids.map(id=>{
      const field=fields[id],el=field.el;
      if (field.kind!=='number' || !(el instanceof HTMLInputElement) ||
          !visible(el) || el.matches(':disabled,[readonly],[aria-readonly=true]')) return null;
      // For a text editor, require an explicit numeric keyboard and a real
      // label. Neither a numeric example nor a placeholder establishes a unit.
      const decimal=el.type==='text' && el.inputMode==='decimal' && !el.hasAttribute('pattern');
      if (el.type!=='number' && !decimal) return null;
      const labels=[
        ...Array.from(el.labels ?? [], label => {
          if (!label.querySelector('button,a,select,[role=button]')) return label.textContent?.trim() ?? '';
          const text = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
          let name = '';
          for (let child = text.nextNode(); child; child = text.nextNode()) {
            if (!child.parentElement?.closest('button,a,select,[role=button]')) name += child.nodeValue;
          }
          return name.trim();
        }),
        el.getAttribute('aria-label')??'',
        ...((el.getAttribute('aria-labelledby')??'').split(/\s+/).filter(Boolean).map(ref=>
          (el.getRootNode() as Document|ShadowRoot).getElementById(ref)?.textContent?.trim()??'')),
        decimal?'':el.getAttribute('placeholder')??'',
      ].filter(Boolean);
      if (!labels.length || labels.some(label=>sensitive.test(label))) return null;
      const metadata:{min?:number;max?:number;step?:number|'any'}={};
      if (decimal) return {index:field.index,labels,...metadata};
      for (const key of ['min','max','step'] as const) {
        const raw=el.getAttribute(key);
        if (raw===null) continue;
        if (key==='step' && raw==='any') metadata.step='any';
        else {
          const value=Number(raw);
          if (!raw.trim() || !Number.isFinite(value) || key==='step' && value<=0) return null;
          if (key==='min') metadata.min=value;
          else if (key==='max') metadata.max=value;
          else metadata.step=value;
        }
      }
      return {index:field.index,labels,...metadata};
    });
  }
  function unitArm() { trusted=false; }
  function unitInitial(id:number) { return fields[id].initial; }
  function unitStale(id:number,group:number[]) {
    return reading(fields[id])===fields[id].initial &&
      group.some(member=>reading(fields[member])!==fields[member].initial);
  }
  const initialHints = new Map<Element,string>();
  // Record only the original controls and error-message presence, never message text.
  async function unitFrame(id:number,group:number[],expected:string,requireEdit:boolean):
      Promise<{frame?:UnitFrame;issue?:'interrupted'|'incomplete'|'unstable';retryable?:boolean}> {
    const deadline=performance.now()+700;
    const included=new Set(group);
    let previous='',stable=0,frame:UnitFrame|undefined;
    const linked = new Set<Element>();
    do {
      await new Promise<number>(requestAnimationFrame);
      if (group.some(node=>!visible(fields[node].el)) ||
          [...guards].some(([el,value])=>!visible(el)||read(el)!==value)) return {issue:'interrupted'};
      if (!requireEdit) initialHints.clear();
      linked.clear();
      const values=group.map(i=>reading(fields[i]));
      const active=(fields[id].el.getRootNode() as Document|ShadowRoot).activeElement;
      const focus=active===document.body || !active ? null :
        group.findIndex(i=>fields[i].el===active);
      const invalid:number[]=[];const described:number[]=[];
      for (let slot=0;slot<group.length;slot++) {
        const el=fields[group[slot]].el as HTMLInputElement;
        const validity=el.validity;
        const bad=validity.rangeUnderflow||validity.rangeOverflow||validity.badInput||
          validity.customError||el.getAttribute('aria-invalid')==='true'||
          el.hasAttribute('step')&&validity.stepMismatch;
        if (bad) invalid.push(slot);
        const root=el.getRootNode() as Document|ShadowRoot;
        let explained=false;
        for (const attribute of ['aria-errormessage','aria-describedby']) {
          for (const ref of el.getAttribute(attribute)?.split(/\s+/) ?? []) {
            const message=root.getElementById(ref);
            if (!message) continue;
            linked.add(message);
            const text=visible(message) ? message.textContent?.trim() : '';
            if (!text) continue;
            if (!requireEdit) initialHints.set(message,text);
            if (bad && (attribute==='aria-errormessage' || initialHints.get(message)!==text ||
                message.matches('[role=alert]'))) explained=true;
          }
        }
        if (explained) described.push(slot);
      }
      // A live error region may itself be one of the observed outputs. Do not
      // confuse its change with an unrelated editor mutation.
      if (fields.some((f,i)=>!included.has(i) && !(f.kind==='output' && linked.has(f.el)) &&
          (!visible(f.el) || reading(f)!==f.initial))) return {issue:'interrupted'};
      frame={values,focus:focus===null?null:focus<0?'outside':focus,invalid,described};
      const signature=JSON.stringify(frame);
      stable=signature===previous?stable+1:0;
      previous=signature;
      if (stable>=10 && (!requireEdit||trusted) && values[group.indexOf(id)]===expected) return {frame};
    } while (performance.now()<deadline);
    if (!frame) return {issue:'incomplete' as const,retryable:true};
    if (frame.values[group.indexOf(id)]!==expected) return {issue:'incomplete' as const};
    return {issue:stable<10?'unstable' as const:'incomplete' as const,retryable:true};
  }
  async function unitRead(id:number,group:number[],input:number,clear=false) {
    const deadline=performance.now()+700;
    let previous:string[]|undefined,stable=0,values:string[]=[];
    do {
      await new Promise<number>(requestAnimationFrame);
      values=fields.map(reading);
      if (previous && values.every((value,i)=>value===previous![i])) stable++;
      else stable=0;
      previous=values;
      if (stable>=8 && (clear ? group.every(i=>values[i]==='') :
          values[id]===String(input) && group.every(i=>unitNumeric.test(values[i])))) break;
    } while (performance.now()<deadline);
    if (!trusted || stable<8) return {status:'insufficient' as const};
    if (fields.some(f=>!visible(f.el)) || [...guards].some(([el,value])=>!visible(el)||read(el)!==value))
      return {status:'mismatch' as const};
    const included=new Set(group);
    if (values.some((value,i)=>!included.has(i) && value!==fields[i].initial)) return {status:'mismatch' as const};
    if (clear) return {status:group.every(i=>values[i]==='')?'ok' as const:'mismatch' as const};
    if (values[id]!==String(input) || group.some(i=>!unitNumeric.test(values[i])))
      return {status:'mismatch' as const};
    return {status:'ok' as const,outputs:group.map(i=>values[i])};
  }
  function sumCandidate(id:number) {
    const field=fields[id],el=field?.el;
    if (!field || field.kind!=='number' || !(el instanceof HTMLInputElement) ||
        el.type!=='number' || field.index<0 || !visible(el) ||
        el.matches(':disabled,[readonly],[aria-readonly=true]') || !el.validity.valid) return null;
    const metadata:{min?:number;max?:number;step?:number|'any'}={};
    for (const key of ['min','max','step'] as const) {
      const raw=el.getAttribute(key);
      if (raw===null) continue;
      if (key==='step' && raw==='any') metadata.step='any';
      else {
        const value=Number(raw);
        if (!raw.trim() || !Number.isFinite(value) || Math.abs(value)>1e6 ||
            key==='step' && value<=0) return null;
        if (key==='min') metadata.min=value;
        else if (key==='max') metadata.max=value;
        else metadata.step=value;
      }
    }
    if (metadata.min!==undefined && metadata.max!==undefined && metadata.min>=metadata.max) return null;
    return {index:field.index,...metadata};
  }
  function sumArm(id:number) {
    const el=fields[id]?.el;
    if (!(el instanceof HTMLInputElement) || !visible(el) ||
        el.matches(':disabled,[readonly],[aria-readonly=true]')) return false;
    trusted=false;
    el.addEventListener('input',onInput,true);
    return true;
  }
  async function sumFrame(group:number[],target:number,expected:(number|string)[],source:number|null,numericOutput=true) {
    const deadline=performance.now()+700;
    const included=new Set([...group,target]);
    const plain=/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
    let stable=0,previous='',output='';
    do {
      await new Promise<number>(requestAnimationFrame);
      if ([...included].some(i=>!visible(fields[i].el)) ||
          [...guards].some(([el,value])=>!visible(el)||read(el)!==value)) return {status:'mismatch' as const};
      const values=group.map(i=>reading(fields[i]));
      output=reading(fields[target]);
      if (fields.some((field,i)=>!included.has(i) &&
          (!visible(field.el)||reading(field)!==field.initial))) return {status:'mismatch' as const};
      if (group.some((id,slot)=>{
        const el=fields[id].el as HTMLInputElement;
        return !el.validity.valid || el.getAttribute('aria-invalid')==='true' ||
          values[slot]!==String(expected[slot]);
      })) return {status:'mismatch' as const};
      const active=(fields[group[0]].el.getRootNode() as Document|ShadowRoot).activeElement;
      if (source===null ? group.some(id=>fields[id].el===active) : fields[source].el!==active)
        return {status:'mismatch' as const};
      if (numericOutput && !plain.test(output)) return {status:'mismatch' as const};
      const signature=JSON.stringify([values,output]);
      stable=signature===previous?stable+1:0;
      previous=signature;
      if (stable>=8 && (source===null || trusted)) return {status:'ok' as const,output};
    } while (performance.now()<deadline);
    return {status:'insufficient' as const};
  }
  return {plan:{sources,limited,nodes:fields.map(({box,kind})=>({box,kind}))},begin,stop,observe,unresolved,
    hitThumb,dirty:(id:number)=>reading(fields[id])!==fields[id].initial,
    unitCandidates,unitArm,unitInitial,unitStale,unitFrame,unitRead,
    sumCandidate,sumArm,sumFrame,
    sumOrigin:(group:number[])=>({
      values:group.map(id=>fields[id].initial),
      focus:group.findIndex(id=>fields[id].el===(fields[id].el.getRootNode() as Document|ShadowRoot).activeElement),
    })};
}

export type UnitObserver = ReturnType<typeof watchEffects>;

/** Measure directions, not component types. A → B never implies B → A. */
export async function discoverInputEffects(page:Page, reserved:Box[], paired:Box[],
    checkSums=false):Promise<InputEffects|undefined> {
  const elements=await page.$$('input[type=number],input[type=range],input[type=text],input:not([type]),[role=slider],output,meter,progress,[role=status]');
  if (!elements.length) return;
  const generated=await page.evaluateHandle(generatedOutputs,elements);
  const observer=await page.evaluateHandle(watchEffects,{elements,reserved,paired,generated,limit:maxEffectNodes,sumOnly:checkSums});
  try {
    const {sources,limited,nodes}=await observer.evaluate(state=>state.plan);
    if (!sources.length && !limited) return;
    const effects:InputEffects={attempted:0,nodes:[]};
    const links=new Map<number,ResponseTarget[]>();
    if (limited || sources.length>maxEffectSources) effects.limited=true;
    for (const {id,index,edits,initial,rail,flat,increase,decrease} of sources.slice(0,maxEffectSources)) {
      const control=elements[index];
      const canReach=()=>flat
        ? observer.evaluate((state,el)=>state.hitThumb(el as HTMLInputElement),control)
        : reachable(control);
      if (!await canReach()) {
        effects.unreachable=(effects.unreachable??0)+1;
        continue;
      }
      const change=async(trial:number,reset:boolean)=>{
        const {value,steps}=edits[trial];
        if (rail) {
          const up=reset ? steps<0 : steps>0;
          for (let i=0;i<Math.abs(steps);i++) await control.press(up?increase:decrease,action);
        } else {
          await control.fill(reset?initial:String(value),action);
          await control.press('Tab',action);
        }
      };
      for (let trial=0;trial<2;trial++) {
        if (!await observer.evaluate((state,i)=>state.begin(i),id)) break;
        if (trial===0) effects.attempted++;
        let affected:ResponseTarget[]=[];
        try {
          await change(trial,false);
          affected=await observer.evaluate((state,[i,t])=>state.observe(i,t),[id,trial]);
        } catch (error) {
          if (!interactionFailure(error)) throw error;
        } finally {
          await observer.evaluate((state,i)=>state.stop(i),id);
        }
        try {
          if (await observer.evaluate((state,i)=>state.dirty(i),id) && await canReach()) await change(trial,true);
        } catch (error) {
          if (!interactionFailure(error)) throw error;
        }
        const unresolved=await observer.evaluate((state,i)=>state.unresolved(i),id);
        if (unresolved.length) {
          effects.notRestored=nodes[id].box;
          effects.unresolved=unresolved;
          break;
        }
        if (!affected.length) break;
        if (trial===1) links.set(id,affected);
      }
      if (effects.notRestored) break;
    }
    // Compact the graph before binding any unit evidence to its positions.
    const used=new Set<number>();
    for (const [source,targets] of links) { used.add(source); for (const target of targets) used.add(target.id); }
    const ids=Array.from(used).sort((a,b)=>a-b);
    effects.nodes=ids.map(id=>({...nodes[id],affects:[]}));
    for (const [id,targets] of links) {
      const source=ids.indexOf(id);
      for (const target of targets) {
        const index=ids.indexOf(target.id);
        effects.nodes[source].affects.push(index);
        if (target.properties) (effects.nodes[index].changes??=[]).push({source,properties:target.properties});
      }
    }
    if (!effects.limited && !effects.notRestored && effects.nodes.length &&
        (!checkSums || !effects.unreachable)) {
      if (checkSums) {
        const sums=await probeSums(observer,elements,effects,ids);
        if (sums) effects.sums=sums;
      } else {
        const units=await probeUnits(observer,elements,effects,ids,page);
        if (units) effects.units=units;
      }
    }
    return effects;
  } finally {
    await Promise.all([observer.dispose(),generated.dispose(),...elements.map(el=>el.dispose())]);
  }
}
