import type { Page } from 'playwright';
import type { Box } from './observe-screen.ts';
import { action, interactionFailure, reachable } from './input-gesture.ts';
import { maxEffectSources, maxEffectNodes, type InputEffects } from './input-checks.ts';

// Runs in the offline page. Keep the original nodes and values here: a rerender
// must never redirect the next gesture to a replacement at the same position.
function watchEffects({elements, reserved, limit}: {elements:Element[]; reserved:string[]; limit:number}) {
  const occupied = new Set(reserved);
  const numeric = /^-?(?:0|[1-9]\d{0,7})(?:\.\d+)?$/;
  const sensitive = /password|passcode|secret|token|\botp\b|verification|captcha|credit|card.?number|\bcvc\b|\bcvv\b|phone|mobile|postal|zip.?code|비밀번호|인증|연락처|휴대폰|우편번호/i;
  const visible = (e:Element) => e.isConnected && e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) &&
    !e.closest('[inert],[aria-hidden=true],[aria-disabled=true],a[href],button,[contenteditable=true]');
  const read = (el:Element) => el instanceof HTMLInputElement ? el.value :
    el instanceof HTMLMeterElement || el instanceof HTMLProgressElement ? String(el.value) : el.textContent?.trim() ?? '';
  const fields: {el:Element; box:Box; kind:InputEffects['nodes'][number]['kind']; initial:string; index:number}[] = [];
  let limited = false;
  for (const [index,el] of elements.entries()) {
    if (!visible(el) || el.matches(':disabled')) continue;
    const initial = read(el);
    let kind:InputEffects['nodes'][number]['kind'] = 'output';
    if (el instanceof HTMLInputElement) {
      if (el.autocomplete && el.autocomplete !== 'off' || el.form?.querySelector('input[type=password]') ||
          sensitive.test([el.id,el.name,el.placeholder,el.ariaLabel,el.labels?.[0]?.textContent].join(' '))) continue;
      if (initial ? !numeric.test(initial) : el.type === 'text' && !['decimal','numeric'].includes(el.inputMode)) continue;
      if (!el.readOnly && el.ariaReadOnly !== 'true') {
        if (!el.validity.valid || el.matches('[role=searchbox]')) continue;
        kind = el.type === 'range' ? 'slider' : 'number';
      }
    } else if (initial.length>120 || el.querySelector('input,output,meter,progress')) continue;
    const r=el.getBoundingClientRect(),x=Math.floor(scrollX+r.left),y=Math.floor(scrollY+r.top);
    const box:Box=[x,y,Math.ceil(scrollX+r.right)-x,Math.ceil(scrollY+r.bottom)-y];
    if (x<0 || y<0 || !r.width || !r.height || occupied.has(String(box))) continue;
    if (fields.length===limit) { limited=true; break; }
    occupied.add(String(box));
    fields.push({el,box,kind,initial,index});
  }
  // A live reading need not use <output>. Only consider a short, visible
  // number with an optional unit near the controls, never whole paragraphs.
  const inputs=fields.filter(f=>f.kind!=='output');
  if (inputs.length && !limited) {
    const displays=/^[+-]?(?:\d+(?:[.,]\d+)?|\.\d+)\s*(?:%|°?[\p{L}]{1,10})?$/u;
    const roots=new Set(inputs.map(f=>f.el.getRootNode()));
    scan: for (const root of roots) {
      const text=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      for (let node=text.nextNode();node;node=text.nextNode()) {
        const el=node.parentElement;
        if (!el || !/\d/.test(node.nodeValue??'') || el.childElementCount>1 ||
            el.closest('label,output,meter,progress,[role=status],button,[role=button],a,select,nav,table,script,style,noscript')) continue;
        const initial=read(el);
        if (initial.length>32 || !displays.test(initial) || !visible(el)) continue;
        const r=el.getBoundingClientRect(),x=Math.floor(scrollX+r.left),y=Math.floor(scrollY+r.top);
        if (!r.width || !r.height || x<0 || y<0 || !inputs.some(f=>Math.abs(f.box[1]-y)<=innerHeight)) continue;
        const box:Box=[x,y,Math.ceil(scrollX+r.right)-x,Math.ceil(scrollY+r.bottom)-y];
        if (occupied.has(String(box))) continue;
        if (fields.length===limit) { limited=true; break scan; }
        occupied.add(String(box));
        fields.push({el,box,kind:'output',initial,index:-1});
      }
    }
  }
  const sources=[];
  for (const [id,{el,kind,initial,index}] of fields.entries()) {
    if (fields.length<2 || kind==='output' || !(el instanceof HTMLInputElement)) continue;
    const rail=kind==='slider';
    const min=el.min ? Number(el.min) : rail ? 0 : -Infinity;
    const max=el.max ? Number(el.max) : rail ? 100 : Infinity;
    const step=el.step==='any' ? Math.min(1,(max-min)/100) : Number(el.step)>0 ? Number(el.step) : 1;
    const start=initial ? Number(initial) : Math.max(min,Math.min(max,0));
    const edits:{value:number; steps:number}[]=[];
    for (const steps of initial ? [1,2,-1,-2] : [1,2,-1,-2,0]) {
      const value=Number((start+steps*step).toPrecision(12));
      if (!Number.isFinite(value) || value<min || value>max || (initial && value===start) ||
          edits.some(edit=>edit.value===value)) continue;
      edits.push({value,steps});
      if (edits.length===2) break;
    }
    if (edits.length===2) sources.push({id,index,initial,edits,rail});
  }
  const baseline=()=>fields.every(({el,initial})=>visible(el) && read(el)===initial);
  let trusted=false;
  function onInput(event:Event) { if (event.isTrusted) trusted=true; }
  function begin(id:number) {
    const {el}=fields[id];
    if (!baseline() || el.matches(':disabled,[readonly],[aria-readonly=true]')) return false;
    trusted=false;
    el.addEventListener('input',onInput,true);
    return true;
  }
  const stop=(id:number)=>fields[id].el.removeEventListener('input',onInput,true);
  const first=new Map<number,string>();
  async function observe(id:number,trial:number) {
    const deadline=performance.now()+500;
    let values=fields.map(f=>f.initial),stable=0;
    do {
      await new Promise<number>(requestAnimationFrame);
      const next=fields.map(f=>read(f.el));
      if (next.some((v,i)=>i!==id && v!==fields[i].initial) && next.every((v,i)=>v===values[i])) stable++;
      else stable=0;
      values=next;
    } while (stable<3 && performance.now()<deadline);
    if (!trusted || stable<3 || !numeric.test(values[id]) || (fields[id].initial && Number(values[id])===Number(fields[id].initial)) ||
        trial===1 && Number(values[id])===Number(first.get(id))) return [];
    if (trial===0) {
      first.clear();
      first.set(id,values[id]);
    }
    const targets:number[]=[];
    for (const [i,f] of fields.entries()) {
      const value=values[i];
      if (i===id || value===f.initial || trial===1 && (!first.has(i) || value===first.get(i)) || !visible(f.el)) continue;
      if (f.kind==='output') {
        if (!/\d/.test(value)) continue;
      } else if (!numeric.test(value) || f.initial && Number(value)===Number(f.initial) ||
          trial===1 && Number(value)===Number(first.get(i))) continue;
      if (trial===0) first.set(i,value);
      targets.push(i);
    }
    return targets;
  }
  async function restored() {
    const deadline=performance.now()+550;
    let stable=0;
    do {
      await new Promise<number>(requestAnimationFrame);
      stable=baseline()?stable+1:0;
    } while (stable<3 && performance.now()<deadline);
    return stable===3;
  }
  return {plan:{sources,limited,nodes:fields.map(({box,kind})=>({box,kind}))},begin,stop,observe,restored};
}

/** Measure directions, not component types. A → B never implies B → A. */
export async function discoverInputEffects(page:Page, reserved:Box[]):Promise<InputEffects|undefined> {
  const elements=await page.$$('input[type=number],input[type=range],input[type=text],input:not([type]),output,meter,progress,[role=status]');
  if (!elements.length) return;
  const observer=await page.evaluateHandle(watchEffects,{elements,reserved:reserved.map(String),limit:maxEffectNodes});
  try {
    const {sources,limited,nodes}=await observer.evaluate(state=>state.plan);
    if (!sources.length && !limited) return;
    const effects:InputEffects={attempted:0,nodes:[]};
    const links=new Map<number,number[]>();
    if (limited || sources.length>maxEffectSources) effects.limited=true;
    for (const {id,index,edits,initial,rail} of sources.slice(0,maxEffectSources)) {
      const control=elements[index];
      if (!await reachable(control)) continue;
      const change=async(trial:number,reset:boolean)=>{
        const {value,steps}=edits[trial];
        if (rail) {
          const up=reset ? steps<0 : steps>0;
          for (let i=0;i<Math.abs(steps);i++) await control.press(up?'ArrowUp':'ArrowDown',action);
        } else {
          await control.fill(reset?initial:String(value),action);
          await control.press('Tab',action);
        }
      };
      for (let trial=0;trial<2;trial++) {
        if (!await observer.evaluate((state,i)=>state.begin(i),id)) break;
        if (trial===0) effects.attempted++;
        let affected:number[]=[];
        try {
          await change(trial,false);
          affected=await observer.evaluate((state,[i,t])=>state.observe(i,t),[id,trial]);
        } catch (error) {
          if (!interactionFailure(error)) throw error;
        } finally {
          await observer.evaluate((state,i)=>state.stop(i),id);
        }
        try {
          if (await reachable(control) && await control.inputValue()!==initial) await change(trial,true);
        } catch (error) {
          if (!interactionFailure(error)) throw error;
        }
        if (!await observer.evaluate(state=>state.restored())) {
          effects.notRestored=nodes[id].box;
          break;
        }
        if (!affected.length) break;
        if (trial===1) links.set(id,affected);
      }
      if (effects.notRestored) break;
    }
    // Persist only participating positions and directed edges, never trial values.
    const used=new Set<number>();
    for (const [source,targets] of links) { used.add(source); for (const target of targets) used.add(target); }
    const ids=Array.from(used).sort((a,b)=>a-b);
    effects.nodes=ids.map(id=>({...nodes[id],affects:(links.get(id)??[]).map(target=>ids.indexOf(target))}));
    return effects;
  } finally {
    await observer.dispose();
    await Promise.all(elements.map(el=>el.dispose()));
  }
}
