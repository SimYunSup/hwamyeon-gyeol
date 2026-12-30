import type { ElementHandle, Page } from 'playwright';
import type { Box } from './observe-screen.ts';
import type { InputCheck, InputProbe } from './input-checks.ts';
import { action, interactionFailure, reachable } from './input-gesture.ts';

// Generate the fixture outside the inspected document. Never read a local file.
async function sampleImage(page: Page) {
  const scratch=await (page.context().browser() ?? page.context()).newPage();
  try {
    const png=await scratch.evaluate(()=>{
      const canvas=document.createElement('canvas');
      canvas.width=1200; canvas.height=800;
      const ctx=canvas.getContext('2d')!;
      ctx.fillStyle='#d4ebf6';ctx.fillRect(0,0,1200,800);
      ctx.fillStyle='#3669ad';ctx.fillRect(0,520,1200,280);
      ctx.fillStyle='#f6bf58';ctx.beginPath();ctx.arc(830,280,140,0,Math.PI*2);ctx.fill();
      return canvas.toDataURL().split(',')[1];
    });
    return Buffer.from(png,'base64');
  } finally { await scratch.close(); }
}

/** Only in the disposable, network-disabled reader. No general-purpose file picker or submission. */
export async function prepareDimensions(page: Page): Promise<InputProbe['sample']> {
  const choices=await page.locator('input[type=file]').elementHandles();
  const setup=await page.evaluate(files=>{
    const visible=(e:Element)=>e.getClientRects().length>0 && e.checkVisibility({checkVisibilityCSS:true}) && !e.closest('[inert]');
    const heading=[document.title,...Array.from(document.querySelectorAll('h1,h2,[role=heading]')).filter(visible).map(el=>el.textContent)].join(' ');
    if (!/resiz(?:e|ing)|image size|(?:사진|이미지)\s*(?:크기|사이즈|조절)/i.test(heading)) return;
    const fields=Array.from(document.querySelectorAll<HTMLInputElement>('input:not([type]),input[type=text],input[type=number]'))
      .filter(n=>visible(n) && !n.disabled && Number(n.value)>0)
      .map(n=>`${n.name} ${n.id} ${n.ariaLabel} ${n.labels?.[0]?.textContent}`);
    if (fields.some(s=>/width|너비|가로/i.test(s)) && fields.some(s=>/height|높이|세로/i.test(s))) return;
    const safe=files.map((node,i)=>{
      const el=node as HTMLInputElement;
      const label=el.labels?.[0]??el.parentElement;
      const name=`${el.ariaLabel??''} ${el.title} ${label?.innerText?.slice(0,140)??''}`;
      return {el,i,name,shown:visible(el)||!!label&&visible(label)};
    }).filter(({el,name})=>{
      const png=el.accept.split(',').some(t=>/^(?:image\/(?:\*|png)|\.png)$/i.test(t.trim()));
      // Some local editors expose only a single untyped drop target.
      const imageOnly=!el.accept && files.length===1 && /(?:drop|select|choose|browse).{0,25}(?:image|photo)|이미지 선택/i.test(document.body.innerText);
      return !el.disabled && !el.closest('[inert]') && !el.files?.length && (png||imageOnly) &&
        !/watermark|avatar|profile|logo|프로필|워터마크/i.test(`${name} ${el.name} ${el.id}`);
    });
    if (safe.length===1) return safe[0].i;
    const primary=safe.filter(c=>c.shown);
    if (primary.length===1) return primary[0].i;
    const drop=primary.filter(c=>/drag|drop|드롭|끌어/i.test(c.name));
    if (drop.length===1) return drop[0].i;
  },choices);
  if (setup===undefined) return;
  try {
    await choices[setup].setInputFiles({name:'sample.png',mimeType:'image/png',buffer:await sampleImage(page)},action);
    // The input accepting a FileList alone is not proof that the editor decoded it.
    await page.waitForFunction(()=>/sample\.png|1,?200\s*[×x]\s*800/i.test(document.body.innerText) ||
      Array.from(document.images).some(img=>img.naturalWidth===1200 && img.naturalHeight===800) ||
      Array.from(document.querySelectorAll<HTMLInputElement>('input')).some(n=>n.value==='1200' && n.getClientRects().length),
      undefined,{timeout:2200});
    const radios=page.getByRole('radio',{name:/^(?:dimensions?|pixels?|치수|픽셀)(?:\s*\(px\))?$/i});
    if (await radios.count()===1 && !await radios.isChecked()) await radios.check(action);
    const units=page.locator('select:visible').filter({has:page.locator('option:checked').filter({hasText:/^(?:percent(?:age)?|%|퍼센트)$/i})});
    if (await units.count()===1) {
      const pixels=units.locator('option').filter({hasText:/^(?:pixels?|px|픽셀)$/i});
      if (await pixels.count()===1) await units.selectOption({label:await pixels.innerText()},action);
    }
    return 'loaded';
  } catch (error) {
    if (interactionFailure(error)) return 'unavailable';
    throw error;
  }
}

type Control = ElementHandle<HTMLElement | SVGElement>;
type Target = { index:number; box:Box };
type Field = Target & { initial:number; next:number };
type Pair = { width:Field; height:Field; lock:Target; toggle:number };
const controls='input[type=number],input[type=text],input:not([type]),input[type=checkbox],label,button,[role=checkbox],[role=switch],[role=button],[aria-pressed],[tabindex],[class*="lock" i][class*="aspect" i],[class*="lock" i][class*="ratio" i]';

// Work with stable element handles (including open shadow trees). An unrelated
// DPI, quality or percentage field is not one of the two axes.
function discover(nodes:(HTMLElement|SVGElement)[]):Pair[] {
  const visible=(e:Element)=>!e.closest('[inert],[aria-disabled=true],a[href],[role=link]') &&
    !e.matches(':disabled,[readonly],[aria-readonly=true]') && e.getClientRects().length>0 && e.checkVisibility({checkVisibilityCSS:true});
  function bounds(el:Element):Box {
    const r=el.getBoundingClientRect(),x=Math.floor(scrollX+r.left),y=Math.floor(scrollY+r.top);
    return [x,y,Math.ceil(scrollX+r.right)-x,Math.ceil(scrollY+r.bottom)-y];
  }
  function name(el:Element) {
    const label=el instanceof HTMLInputElement ? el.labels?.[0]?.textContent : '';
    const labelled=el.getAttribute('aria-labelledby')?.split(/\s+/).map(id=>(el.getRootNode() as Document|ShadowRoot).getElementById(id)?.textContent).join(' ');
    return [el.ariaLabel,label,labelled,el.getAttribute('title'),el.getAttribute('name'),el.getAttribute('placeholder'),el.id]
      .filter(Boolean).join(' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ');
  }
  const widths:Field[]=[],heights:Field[]=[],locks:(Target & {toggle:number})[]=[];
  for (const [index,el] of nodes.entries()) {
    if (el instanceof HTMLLabelElement || el.matches(':disabled,[aria-disabled=true],[inert]')) continue;
    if (el instanceof HTMLInputElement && ['text','number'].includes(el.type)) {
      const initial=Number(el.value);
      if (!visible(el) || !el.checkVisibility({checkOpacity:true}) || !el.validity.valid || !Number.isFinite(initial) || initial<=0) continue;
      let text=name(el);
      if (el.parentElement?.childElementCount===2 && el.previousElementSibling && !el.previousElementSibling.matches('input,button')) {
        const caption=el.previousElementSibling.textContent?.trim();
        if (caption && caption.length<35) text+=' '+caption;
      }
      const w=/\b(?:width|breite|ancho|largeur|larghezza)\b|너비|가로/i.test(text);
      const h=/\b(?:height|höhe|altura|hauteur|altezza)\b|높이|세로/i.test(text);
      if (w===h) continue;
      const min=Math.max(0,Number(el.min)||0),max=Number(el.max)||100000,step=Number(el.step)||1;
      const steps=Math.max(1,Math.round(initial*.18/step));
      const change=Math.min(steps,Math.floor((initial-min)/step));
      const next=Number((change && initial-change*step>0 ? initial-change*step : initial+Math.min(steps,Math.floor((max-initial)/step))*step).toFixed(8));
      if (next<=0 || next===initial || next>max) continue;
      (w?widths:heights).push({index,initial,next,box:bounds(el)});
      continue;
    }
    if (el instanceof HTMLInputElement && el.type!=='checkbox' || el instanceof HTMLButtonElement && el.form && el.type!=='button') continue;
    const toggle=el instanceof HTMLInputElement ? el.labels?.[0] : undefined;
    const target=toggle && visible(toggle) && !toggle.querySelector('a,button') ? toggle : el;
    if (!visible(target)) continue;
    const text=`${name(el)} ${el.textContent?.trim().slice(0,64)} ${el.getAttribute('class')??''}`.replace(/[-_]/g,' ');
    if (!/\baspect\b|\b(?:lock|keep|fixed|maintain|constrain)\s*(?:ratio|proportions?)\b|비율|종횡비/i.test(text) ||
        /download|upload|submit|export|결제|제출|저장/i.test(text)) continue;
    if (!el.matches('button,input[type=checkbox],[role=switch],[role=button],[role=checkbox],[aria-pressed]') && !/lock|잠금|고정/i.test(text)) continue;
    const toggleIndex=nodes.indexOf(target);
    if (toggleIndex>=0) locks.push({index,toggle:toggleIndex,box:bounds(target)});
  }
  const result:Pair[]=[];
  for (const {toggle,index,box} of locks) {
    const root=nodes[toggle].getRootNode();
    for (let area=nodes[toggle].parentElement;area;area=area.parentElement) {
      const within=(field:Target)=>area!.contains(nodes[field.index]);
      const ws=widths.filter(within),hs=heights.filter(within);
      if (!ws.length || !hs.length) continue;
      if (ws.length!==1 || hs.length!==1 || locks.filter(within).length!==1) break;
      const width=ws[0],height=hs[0];
      if ([width,height].every(field=>{
        const n=nodes[field.index];
        return n.getRootNode()===root && n.closest('form')===nodes[toggle].closest('form') &&
          Math.abs(field.box[0]-box[0])<650 && Math.abs(field.box[1]-box[1])<300;
      }) && [width.box,height.box,box].every(b=>b[0]>=0 && b[1]>=0 && b[2]>0 && b[3]>0))
        result.push({width,height,lock:{index,box},toggle});
      break;
    }
  }
  return result;
}

async function exercise(page:Page, nodes:Control[], pair:Pair):Promise<InputCheck> {
  const {width,height,lock}=pair;
  const result:InputCheck={kind:'dimensionInput',status:'unavailable',boxes:[width.box,height.box,lock.box]};
  const w=nodes[width.index],h=nodes[height.index],button=nodes[pair.toggle];
  for (const control of [w,h,button]) if (!await reachable(control)) return result;
  const state=async()=>page.evaluate(({w,h,lock})=>{
    if (![w,h,lock].every(e=>e.isConnected) || [w,h].some(e=>e.matches(':disabled,[readonly]'))) return null;
    const attr=lock.getAttribute('aria-pressed')??lock.getAttribute('aria-checked');
    const locked=lock instanceof HTMLInputElement ? lock.checked : attr==='true'?true:attr==='false'?false:null;
    return {width:Number((w as HTMLInputElement).value),height:Number((h as HTMLInputElement).value),locked};
  },{w,h,lock:nodes[lock.index]});
  const initial=await state();
  if (!initial || initial.width!==width.initial || initial.height!==height.initial) return result;
  const restored=async()=>{
    const now=await state();
    return now && now.width===initial.width && now.height===initial.height && now.locked===initial.locked;
  };
  async function edit(field:Control,n:number,peerBefore?:number) {
    const peer=field===w?h:w;
    await field.click(action);
    await field.press('ControlOrMeta+a',action);
    for (const digit of String(n)) await field.press(digit,action);
    // Some editors debounce keyup and cancel the calculation on blur. Leave
    // focus in place until the other field responds, then check blur handlers.
    if (peerBefore!==undefined) await peer.evaluate(async (node,before)=>{
      const deadline=performance.now()+1400;
      while (node.isConnected && Number((node as HTMLInputElement).value)===before && performance.now()<deadline)
        await new Promise<number>(requestAnimationFrame);
    },peerBefore);
    await field.press('Tab',action);
    await peer.evaluate(async node=>{
      const end=performance.now()+180;
      while (node.isConnected && performance.now()<end) await new Promise<number>(requestAnimationFrame);
    });
  }
  const direction=async (axis:'width'|'height')=>{
    const field=pair[axis],other=axis==='width'?'height':'width';
    await edit(nodes[field.index],field.next,initial[other]);
    const changed=await state();
    if (!changed || changed[axis]!==field.next) return 'unknown';
    await edit(nodes[field.index],field.initial,changed[other]===initial[other]?undefined:changed[other]);
    const reset=await state();
    if (!reset || reset.width!==initial.width || reset.height!==initial.height) return 'unknown';
    if (changed[other]===initial[other]) return 'free';
    const expected=initial[other]*field.next/field.initial;
    return Math.abs(changed[other]-expected)<=1 && Math.abs(expected-initial[other])>1 ? 'locked':'unknown';
  };
  async function mode() {
    const horizontal=await direction('width');
    if (horizontal==='unknown') return horizontal;
    const vertical=await direction('height');
    return horizontal===vertical?horizontal:'oneWay';
  }
  let switched=false;
  try {
    const before=await mode();
    if (before!=='unknown' && await restored()) {
      await button.click(action); switched=true;
      const after=await mode();
      await button.click(action); switched=false;
      const linked=(before==='locked' && after==='free') || (before==='free' && after==='locked');
      if (linked && (initial.locked===null || initial.locked===(before==='locked'))) {
        // For icon-only controls there is no checked state to re-read. Recheck the actual behavior.
        if (initial.locked!==null || await direction('width')===before) {
          result.locked=before==='locked';result.status='verified';
        }
      } else result.status=before==='free' && after==='free'?'independent':before==='oneWay'||after==='oneWay'?'oneWay':'ambiguous';
    }
  } catch (error) {
    if (!interactionFailure(error)) throw error;
  }
  try {
    if (switched) await button.click(action);
    const now=await state();
    if (now && (now.width!==initial.width || now.height!==initial.height)) {
      if (now.locked) await button.click(action);
      if (now.width!==initial.width) await edit(w,initial.width);
      if (now.height!==initial.height) await edit(h,initial.height);
      if (now.locked) await button.click(action);
    }
    if (await restored()) return result;
  } catch (error) {
    if (!interactionFailure(error)) throw error;
  }
  result.status='notRestored';
  return result;
}

export async function probeDimensions(page:Page):Promise<InputCheck[]> {
  const nodes=await page.$$(controls);
  const checks:InputCheck[]=[];
  try {
    const pairs=await page.evaluate(discover,nodes);
    for (const pair of pairs) {
      if (checks.length===3) { checks.push({kind:'dimensionInput',status:'limit',boxes:[]}); break; }
      const check=await exercise(page,nodes,pair);
      checks.push(check);
      if (check.status==='notRestored') break;
    }
    return checks;
  } finally {
    await Promise.all(nodes.map(node=>node.dispose()));
  }
}
