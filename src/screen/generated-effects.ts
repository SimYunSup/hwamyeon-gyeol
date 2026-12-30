import type { Box } from './observe-screen.ts';
import type { PreviewProperty } from './input-checks.ts';

export type GeneratedOutput = {
  el: Element;
  box: Box;
  kind: 'code' | 'preview';
  read: () => string;
  valid?: (text:string) => boolean;
  pixels?: true;
};

// Serialized into the isolated document. Code and style values stay inside it;
// the report receives only positions and the names of changed properties.
export async function generatedOutputs(elements:Element[]):Promise<GeneratedOutput[]> {
  const outputs:GeneratedOutput[]=[];
  const roots=new Set<Document|ShadowRoot>();
  const controls:number[]=[];
  for (const el of elements) {
    if (!el.matches('input:not([readonly]),[role=slider]') || el.matches(':disabled') ||
        !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
    const root=el.getRootNode();
    if (root instanceof Document || root instanceof ShadowRoot) roots.add(root);
    controls.push(el.getBoundingClientRect().top);
  }
  function bounds(el:Element) {
    if (el.closest('a,button,nav,[role=button],[role=slider],[aria-hidden=true],[inert],[contenteditable=true]') ||
        !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) return;
    const r=el.getBoundingClientRect();
    if (r.width<36 || r.height<12 || r.width*r.height>innerWidth*innerHeight ||
        !controls.some(y=>Math.abs(y-r.top)<=innerHeight*1.5)) return;
    const x=Math.floor(scrollX+r.left),y=Math.floor(scrollY+r.top);
    if (x<0 || y<0 || r.left>=innerWidth || r.right<=0) return;
    return [x,y,Math.ceil(scrollX+r.right)-x,Math.ceil(scrollY+r.bottom)-y] as Box;
  }
  function style(el:Element) {
    const s=getComputedStyle(el);
    const values:Partial<Record<PreviewProperty,string>>={
      background:`${s.backgroundColor} ${s.backgroundImage}`,
      shadow:s.boxShadow, radius:s.borderRadius, border:`${s.borderColor} ${s.borderWidth}`,
      filter:`${s.filter} ${s.backdropFilter}`, size:`${s.width} ${s.height}`,
    };
    return JSON.stringify(values);
  }
  function isCSS(text:string) {
    if (text.length>4096 || !/\d/.test(text) || /url\s*\(|@import|https?:\/\/[^*\n]*[?#]/i.test(text)) return false;
    const css=text.replace(/\/\*[^]*?\*\//g,'').trim();
    for (const [,key,value] of css.matchAll(/(?:^|[;{])\s*([a-z][-a-z]*)\s*:\s*([^;{}]+)/gi)) {
      if (CSS.supports(key,value.trim())) return true;
    }
    return CSS.supports('animation-timing-function',css) || CSS.supports('background-image',css);
  }
  const interactive='button,input,select,textarea,script,style,a,[contenteditable=true]';
  const codeBlocks=new Set<Element>();
  for (const root of roots) {
    for (const leaf of root.querySelectorAll('pre,code,samp,textarea[readonly],input[readonly],div,span')) {
      if (outputs.length>=8) break;
      const plain=leaf.matches('div,span');
      if (plain && (leaf.childElementCount>1 || leaf.closest('pre,code,samp') || !/[:(]/.test(leaf.textContent??''))) continue;
      if (leaf.matches('pre code') || leaf.querySelector(interactive)) continue;
      const text=leaf instanceof HTMLTextAreaElement || leaf instanceof HTMLInputElement ? leaf.value : leaf.textContent?.trim()??'';
      if (!isCSS(text)) continue;
      const box=bounds(leaf);
      if (!box) continue;
      // Syntax highlighting can rebuild every line. Observe the same passive
      // declaration block throughout, never reselect a replacement control.
      let el=leaf;
      if (plain) for (let depth=0;depth<3;depth++) {
        const parent=el.parentElement;
        if (!parent?.matches('div,span') || parent.querySelector(interactive)) break;
        const css=parent.textContent?.trim()??'';
        if (css.length>4096 || (css!==el.textContent?.trim() &&
            !css.split(';').every(line=>!line.trim() || /^\s*[-\w]+\s*:[^{}]+$/.test(line)))) break;
        el=parent;
      }
      if (codeBlocks.has(el)) continue;
      codeBlocks.add(el);
      const read=()=>el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el.value : el.textContent?.trim()??'';
      outputs.push({el,box:el===leaf?box:bounds(el)??box,kind:'code',read,valid:isCSS});
    }
    // Sample geometry, not every icon or computed position on the page.
    for (const el of root.querySelectorAll('svg')) {
      if (outputs.length>=12) break;
      const box=bounds(el);
      if (!box || box[2]<80 || box[3]<60) continue;
      const shapes=el.querySelectorAll('path[d],polyline[points],polygon[points]');
      if (!shapes.length || shapes.length>32) continue;
      const read=()=>JSON.stringify({geometry:Array.from(el.querySelectorAll('path[d],polyline[points],polygon[points]'),
        n=>n.getAttribute('d')??n.getAttribute('points')).join('|')});
      if (read().length<=8192) outputs.push({el,box,kind:'preview',read});
    }
    if (!outputs.some(o=>o.kind==='code')) continue;
    // Draw into a private, reduced surface, never call getContext on the source.
    // Only a stable original can be used for a later exact restoration check.
    const canvases:GeneratedOutput[]=[];
    for (const el of root.querySelectorAll('canvas')) {
      if (canvases.length===3) break;
      const box=bounds(el);
      if (!box || box[2]<80 || box[3]<60 || !el.width || !el.height) continue;
      const ctx=new OffscreenCanvas(96,96).getContext('2d',{willReadFrequently:true})!;
      const read=()=>{
        try {
          ctx.clearRect(0,0,96,96);
          ctx.drawImage(el,0,0,96,96);
          const {data}=ctx.getImageData(0,0,96,96);
          return String.fromCharCode(...new Uint16Array(data.buffer));
        } catch (error) {
          if (error instanceof DOMException && ['SecurityError','InvalidStateError'].includes(error.name)) return '';
          throw error;
        }
      };
      canvases.push({el,box,kind:'preview',read,pixels:true});
    }
    if (canvases.length) {
      const initial=canvases.map(canvas=>canvas.read());
      for (let i=0;i<3;i++) await new Promise<number>(requestAnimationFrame);
      canvases.forEach((canvas,i)=>{
        if (initial[i] && initial[i]===canvas.read()) outputs.push(canvas);
      });
    }
    // Do not count the control's focus decoration, container reflow or the
    // highlighter rendering the generated code as its own visual preview.
    for (const el of root.querySelectorAll('div,span,figure,section,[role=img]')) {
      if (outputs.length>=20) break;
      if (el.childElementCount || (el.textContent?.length??0)>80 ||
          el.closest('pre,code,label,output,[role=status],svg')) continue;
      const box=bounds(el);
      if (!box || box[2]<48 || box[3]<36 || el.getAnimations().length) continue;
      const s=getComputedStyle(el);
      if (s.boxShadow==='none' && s.backgroundImage==='none' && s.backgroundColor==='rgba(0, 0, 0, 0)' &&
          s.borderTopStyle==='none' && s.backdropFilter==='none' && s.filter==='none') continue;
      if (s.boxShadow!=='none') {
        // Include the outside edge in the pre-action crop, not only its fill.
        const page=document.scrollingElement??document.documentElement;
        const pad=Math.min(24,box[0],box[1],page.scrollWidth-box[0]-box[2],page.scrollHeight-box[1]-box[3]);
        if (pad>0 && (box[2]+2*pad)*(box[3]+2*pad)<=innerWidth*innerHeight) {
          box[0]-=pad;box[1]-=pad;box[2]+=2*pad;box[3]+=2*pad;
        }
      }
      outputs.push({el,box,kind:'preview',read:()=>style(el)});
    }
  }
  return outputs;
}
