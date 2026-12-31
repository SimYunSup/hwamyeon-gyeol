import type { Page } from 'playwright';
import type { Box } from './observe-screen.ts';
import type { InputCheck } from './input-checks.ts';
import { action, interactionFailure, reachable } from './input-gesture.ts';

type Entry = { index:number; type:'color'|'text'; value:string; box:Box; candidates:number[] };
type Reading = (string | null)[];
const palette = ['#17a3c5','#d64982','#43b96e','#be7929','#6458d4','#e05d57','#238b97','#a74daf'];
const hex = (value:string | null) => /^#?[0-9a-f]{6}$/i.test(value ?? '') ? `#${value!.replace(/^#/,'').toLowerCase()}` : null;

/** Mutations are confined to a visible picker and the one follower it demonstrably changes. */
export async function probeHexColors(page:Page):Promise<InputCheck[]> {
  if (!await page.locator('input[type=color]').count()) return [];
  const nodes=await page.$$('input[type=color],input[type=text],input:not([type])');
  try {
    const entries=await page.evaluate((elements):Entry[]=>{
      const box=(el:Element):Box=>{
        const r=el.getBoundingClientRect(),x=Math.floor(scrollX+r.left),y=Math.floor(scrollY+r.top);
        return [x,y,Math.ceil(scrollX+r.right)-x,Math.ceil(scrollY+r.bottom)-y];
      };
      const safe=(el:HTMLInputElement)=>{
        if (!el.isConnected || el.matches(':disabled,[readonly],[aria-readonly=true],[role=searchbox]') ||
            el.form?.querySelector('input[type=password]') ||
            el.closest('[inert],[hidden],[aria-hidden=true],[aria-disabled=true],a[href],button,[contenteditable=true]') ||
            !el.getClientRects().length || !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) return false;
        const words=[el.name,el.id,el.placeholder,el.title,el.getAttribute('aria-label'),el.labels?.[0]?.textContent,
          el.getAttribute('aria-labelledby')?.split(/\s+/).map(id=>(el.getRootNode() as Document|ShadowRoot).getElementById(id)?.textContent).join(' ')].join(' ');
        if (/password|passcode|secret|token|credential|api[\s_-]*key|authenticat|verification|captcha|credit|card\s*(?:number|code)|cvv|cvc|social\s*security|\bssn\b|\botp\b|\bpin\b|email|phone|address|비밀번호|인증|계좌|연락처|휴대폰|우편번호|보안코드/i.test(words)) return false;
        return !el.autocomplete || el.autocomplete==='off';
      };
      const all=elements.map((element,index)=>({element:element as HTMLInputElement,index}));
      const colors=all.filter(({element})=>element.type==='color' && safe(element));
      const texts=all.filter(({element})=>element.type==='text' && safe(element) && /^#?[0-9a-f]{6}$/i.test(element.value));
      return [...colors,...texts].map(({element,index}):Entry=>{
        const isColor=element.type==='color';
        const b=box(element);
        const candidates=isColor ? texts.filter(({element:other})=>{
          const r=other.getBoundingClientRect(),p=element.getBoundingClientRect();
          let local=false;
          for (let parent=element.parentElement;parent && parent!==document.body;parent=parent.parentElement) {
            if (parent.matches('label,fieldset,section,article,div,li,td,form') && parent.contains(other)) {
              local=true;break;
            }
          }
          return local && other.getRootNode()===element.getRootNode() && other.form===element.form &&
            Math.abs(r.left+r.width/2-p.left-p.width/2)<650 &&
            Math.abs(r.top+r.height/2-p.top-p.height/2)<350 &&
            other.value.replace(/^#/,'').toLowerCase()===element.value.slice(1).toLowerCase() &&
            other.closest('dialog,[role=dialog]')===element.closest('dialog,[role=dialog]');
        }).map(({index})=>index) : [];
        return {index,type:isColor?'color':'text',value:element.value,box:b,candidates};
      });
    },nodes);
    const colors=entries.filter(e=>e.type==='color' && e.candidates.length);
    if (!colors.length) return [];
    const tracked=entries.map(e=>nodes[e.index]);
    const initial=entries.map(e=>e.value);
    const state=async(phase:'before'|'edit'|'restore'='before'):Promise<Reading>=>page.evaluate(async({tracked,initial,phase})=>{
      const deadline=performance.now()+500;
      let previous:Reading=[], stable=0;
      do {
        const values=tracked.map(node=>{
          const el=node as HTMLInputElement;
          return el.isConnected && (el.type==='color'||el.type==='text') &&
            !el.matches(':disabled,[readonly],[aria-readonly=true]') &&
            !el.closest('[inert],[hidden],[aria-hidden=true],[aria-disabled=true]') &&
            el.getClientRects().length>0 && el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) ? el.value : null;
        });
        if (phase==='before') return values;
        const changed=values.filter((v,i)=>v!==initial[i]).length;
        const expected=phase==='edit'?changed>=2:!changed;
        stable=previous.length && values.every((v,i)=>v===previous[i]) ? stable+1 : 0;
        if (expected && stable>=4) return values;
        previous=values;
        await new Promise<number>(requestAnimationFrame);
      } while (performance.now()<deadline);
      return stable>=4 ? previous : previous.map(()=>null);
    },{tracked,initial,phase});
    const same=(reading:Reading)=>reading.every((value,i)=>value===initial[i]);
    const checks:InputCheck[]=[];
    const used=new Set(entries.map(e=>hex(e.value)));
    const targets=palette.filter(color=>!used.has(color));
    for (const picker of colors) {
      if (checks.length===4 || picker.candidates.length>6 || entries.length>32) {
        checks.push({kind:'hexColorInput',status:'limit',boxes:[]});break;
      }
      const sole=picker.candidates.length===1 ? entries.find(e=>e.index===picker.candidates[0]) : undefined;
      const result:InputCheck={kind:'hexColorInput',status:'unavailable',boxes:sole?[picker.box,sole.box]:[picker.box]};
      checks.push(result);
      if (!await reachable(nodes[picker.index])) continue;
      const before=await state();
      if (!same(before)) {result.status='notRestored';break;}
      const original=hex(picker.value)!;
      if (targets.length<2) {result.status='limit';break;}
      let follower:Entry|undefined;
      let touched=false;
      const fillPicker=async(color:string)=>{
        touched=true;
        await nodes[picker.index].fill(color,action);
      };
      const fillText=async(field:Entry,color:string)=>{
        const value=color===hex(field.value) ? field.value :
          (field.value.startsWith('#')?color:color.slice(1)).toUpperCase();
        touched=true;
        await nodes[field.index].fill(value,action);
        await nodes[field.index].press('Tab',action);
      };
      const restore=async()=>{
        const current=await state();
        if (!touched || same(current)) return same(current);
        if (current[entries.indexOf(picker)]!==original && await reachable(nodes[picker.index])) {
          await fillPicker(original);
          if (same(await state('restore'))) return true;
        }
        if (!follower || !await reachable(nodes[follower.index])) return false;
        await fillText(follower,original);
        return same(await state('restore'));
      };
      let failure:unknown;
      try {
        await fillPicker(targets[0]);
        const after=await state('edit');
        const pickerPosition=entries.indexOf(picker);
        const changed=entries.filter((e,i)=>i!==pickerPosition && after[i]!==before[i]);
        const matching=changed.filter(e=>e.type==='text' && picker.candidates.includes(e.index) && hex(after[entries.indexOf(e)])===targets[0]);
        if (hex(after[pickerPosition])!==targets[0] || changed.some(e=>e.type==='color') ||
            changed.length!==matching.length || matching.length>1) result.status='ambiguous';
        else if (!matching.length) result.status='independent';
        else {
          follower=matching[0];
          if (!sole) result.boxes.push(follower.box);
          if (!await reachable(nodes[follower.index])) result.status='unavailable';
          else if (!await restore()) result.status='notRestored';
          else {
            await fillText(follower,targets[1]);
            const reverse=await state('edit');
            const followerPosition=entries.indexOf(follower);
            const changedBack=entries.filter((e,i)=>i!==followerPosition && reverse[i]!==initial[i]);
            const accepted=hex(reverse[followerPosition])===targets[1];
            result.status=accepted && hex(reverse[pickerPosition])===targets[1] &&
              changedBack.length===1 && changedBack[0]===picker ? 'verified' :
              !accepted || changedBack.some(e=>e!==picker) || reverse[pickerPosition]!==initial[pickerPosition]
                ? 'ambiguous' : 'oneWay';
          }
        }
      } catch (error) {
        if (!interactionFailure(error)) failure=error;
      }
      if (result.status==='notRestored') break;
      try {
        if (!await restore()) {result.status='notRestored';break;}
      } catch (error) {
        if (!interactionFailure(error)) throw error;
        result.status='notRestored';break;
      }
      if (failure) throw failure;
    }
    return checks;
  } finally { await Promise.all(nodes.map(node=>node.dispose())); }
}
