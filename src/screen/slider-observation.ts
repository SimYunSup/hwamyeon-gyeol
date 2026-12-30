import type { Box, Snapshot } from './observe-screen.ts';

// Only a trusted gesture can establish a direction of change. Numeric values
// are transient; the report retains control positions, not their contents.
export function watchSliderInputs() {
  const scale = 'input[type=range],[role=slider]';
  const numeric = 'input[type=number],input[role=spinbutton],input[inputmode=decimal],input[inputmode=numeric]';
  const selector = `${scale},${numeric}`;
  // In automatic mode keep the actual nodes, not nth-child selectors. An app
  // replacing a field during a gesture must not redirect our next action.
  const originals = new Map<Element,{index:number; box:Box; value:number; text:string}>();
  let controls: Element[] | undefined;
  const edges = new Map<Element, Set<Element>>();
  const starts = new Map<Element, number>();
  const operated = new Set<Element>();
  function value(el: Element) {
    const raw = el instanceof HTMLInputElement ? el.value : el.getAttribute('aria-valuenow');
    return raw?.trim() ? Number(raw) : NaN;
  }
  function available(el: Element) {
    // A visible pointer rail can be hidden from assistive technology when
    // the corresponding spinbutton is the keyboard entry point.
    if (el instanceof HTMLInputElement && !['range','number','text'].includes(el.type)) return false;
    return el.isConnected && !el.matches(':disabled,[readonly],[aria-readonly=true]') &&
      !el.closest('[inert],[aria-disabled=true],a[href],button,[contenteditable=true]') &&
      el.checkVisibility({checkVisibilityCSS:true}) && el.getClientRects().length > 0;
  }
  function record(event: Event) {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    if (event instanceof KeyboardEvent && !/^(?:Arrow(?:Left|Right|Up|Down)|Page(?:Up|Down)|Home|End)$/.test(event.key)) return;
    for (const el of event.composedPath()) {
      if (el instanceof Element && starts.has(el)) { operated.add(el); break; }
    }
  }
  const events = ['input','keydown','pointerdown'];
  function begin() {
    starts.clear();operated.clear();
    for (const el of controls ?? document.querySelectorAll(selector)) {
      const start = value(el);
      if (Number.isFinite(start) && available(el)) starts.set(el,start);
    }
    for (const name of events) document.addEventListener(name,record,true);
  }
  function stop() {
    for (const name of events) document.removeEventListener(name,record,true);
  }
  function sample() {
    if (operated.size!==1) return;
    const source = operated.values().next().value!;
    const end = value(source);
    if (!available(source) || !Number.isFinite(end) || starts.get(source)===end) return;
    const targets = matches(source,end);
    if (targets.length) {
      let linked=edges.get(source);
      if (!linked) edges.set(source,linked=new Set());
      for (const target of targets) linked.add(target);
    }
    return {source,targets};
  }
  function matches(source:Element,end:number) {
    const other = source.matches(scale) ? numeric : scale;
    const targets:Element[] = [];
    for (const [el,initial] of starts) {
      if (el!==source && initial===starts.get(source) && el.matches(other) && value(el)===end && available(el))
        targets.push(el);
    }
    return targets;
  }
  function bounds(el: Element): Box {
    const r=el.getBoundingClientRect();
    let {left,right,top,bottom}=r;
    // An ARIA slider is often just the thumb. Include the single rail in
    // the crop, but never the entire row, its field or neighbouring scales.
    if (el.matches('[role=slider]') && r.width<64) {
      for (let node=el.parentElement,depth=0; node&&depth<3; node=node.parentElement,depth++) {
        const lane=node.getBoundingClientRect();
        if (lane.height>84 || node.querySelector(numeric) || node.querySelectorAll(scale).length!==1) break;
        if (lane.width<Math.max(90,r.width*3)) continue;
        left=Math.min(left,lane.left);right=Math.max(right,lane.right);
        top=Math.min(top,lane.top);bottom=Math.max(bottom,lane.bottom);
        break;
      }
    }
    const x=Math.floor(scrollX+left),y=Math.floor(scrollY+top);
    return [x,y,Math.ceil(scrollX+right)-x,Math.ceil(scrollY+bottom)-y];
  }
  function pairs() {
    const result: [Box,Box][]=[];
    for (const [track,targets] of edges) {
      if (!track.matches(scale) || !available(track)) continue;
      const linked=Array.from(targets).filter(n=>edges.get(n)?.has(track)&&available(n)&&value(n)===value(track));
      if (linked.length!==1) continue;
      const number=linked[0];
      if (Array.from(edges.get(number)!).some(other=>other!==track&&edges.get(other)?.has(number))) continue;
      result.push([bounds(track),bounds(number)]);
    }
    return result;
  }
  function discover(nodes:Element[]) {
    const fieldValues=new Set<number>();
    for (const [index,el] of nodes.entries()) {
      if (!available(el)) continue;
      const current=value(el);
      if (!Number.isFinite(current)) continue;
      const box=bounds(el);
      if (box[0]<0 || box[1]<0 || !box[2] || !box[3]) continue;
      const field=!el.matches(scale);
      if (field) {
        if (!(el instanceof HTMLInputElement) || !el.matches(numeric) || !el.validity.valid ||
            el.autocomplete && el.autocomplete!=='off' || !el.checkVisibility({checkOpacity:true})) continue;
        fieldValues.add(current);
      }
      originals.set(el,{index,box,value:current,text:field?(el as HTMLInputElement).value:''});
    }
    controls=Array.from(originals.keys());
    const tracks=[];
    for (const [el,original] of originals) {
      if (!el.matches(scale) || !fieldValues.has(original.value)) continue;
      const native=el instanceof HTMLInputElement;
      const max=Number((native?el.max:el.getAttribute('aria-valuemax')) || 100);
      const min=Number((native?el.min:el.getAttribute('aria-valuemin')) || 0);
      if (!(min<max && original.value>=min && original.value<=max)) continue;
      const vertical=el.getAttribute('aria-orientation')==='vertical';
      const increase=vertical?'ArrowUp':'ArrowRight',decrease=vertical?'ArrowDown':'ArrowLeft';
      const higher=(original.value<(min+max)/2)!==(!vertical && getComputedStyle(el).direction==='rtl');
      tracks.push({index:original.index,box:original.box,key:higher?increase:decrease,undo:higher?decrease:increase});
    }
    return tracks;
  }
  // Wait for the consumer's input/change handler, including deferred commits.
  // A trusted edit with no matching change is not evidence of a relationship.
  async function effect(source:Element) {
    const start=starts.get(source);
    const deadline=performance.now()+500;
    let stable=0;
    do {
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
      if (!source.isConnected) break;
      const end=value(source);
      if (end!==start && matches(source,end).length) stable++;
      else stable=0;
    } while (stable<2 && performance.now()<deadline);
    const result=sample();
    const changed=value(source)!==start;
    const linked=result?.source===source ? result.targets.map(el=>originals.get(el)!) : [];
    return {changed,linked};
  }
  function restored(el:Element) {
    const original=originals.get(el);
    return !!original && available(el) && value(el)===original.value;
  }
  return {begin,sample,stop,pairs,discover,effect,restored};
}

export function includeSliderEvidence(snapshot: Snapshot, pairs: [Box,Box][]) {
  const inside=([x,y,w,h]:Box,[a,b,u,v]:Box)=>x+w/2>=a && x+w/2<=a+u && y+h/2>=b && y+h/2<=b+v;
  for (const [track,field] of pairs) {
    if (snapshot.domainRegions?.some(r=>r.signals.includes('sliderInput') && inside(track,r.box) &&
        r.targets?.some(t=>inside(field,t)))) continue;
    const x=Math.min(track[0],field[0]), y=Math.min(track[1],field[1]);
    const w=Math.max(track[0]+track[2],field[0]+field[2])-x;
    const h=Math.max(track[1]+track[3],field[1]+field[3])-y;
    if (x<0 || y<0 || w*h>snapshot.viewport[0]*snapshot.viewport[1]) continue;
    (snapshot.domainRegions??=[]).push({box:track,signals:['sliderInput'],count:1,targets:[field]});
    const existing=snapshot.pieces?.find(p=>p.kind==='sliderInput'&&p.variant==='linked');
    if (existing) existing.count++;
    else (snapshot.pieces??=[]).push({kind:'sliderInput',variant:'linked',count:1,box:[x,y,w,h]});
  }
}
