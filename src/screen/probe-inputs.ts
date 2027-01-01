import type { ElementHandle, Page } from 'playwright';
import { action, interactionFailure, reachable } from './input-gesture.ts';
import { probeDimensions } from './dimension-probe.ts';
import { probeHexColors } from './hex-color-probe.ts';
import type { InputCheck, InputProbe } from './input-checks.ts';
import { discoverInputEffects } from './input-effects.ts';
import { probeSelections } from './selection-study.ts';
import type { Box, Snapshot } from './observe-screen.ts';
import { watchSliderInputs } from './slider-observation.ts';

const maxTracks = 32;

async function probeSliders(page: Page, reserved: Box[]): Promise<InputCheck[]> {
  const checks: InputCheck[] = [];
  const kind = 'sliderInput';
  if (!await page.locator('input[type=range],[role=slider]').count()) return checks;
  const controls = await page.$$('input[type=range],[role=slider],input[type=number],input[role=spinbutton],input[inputmode=decimal],input[inputmode=numeric]');
  const observer = await page.evaluateHandle(watchSliderInputs);
  try {
    const tracks = await observer.evaluate((state,els)=>state.discover(els),controls);
    const restored = (el:ElementHandle<Element>)=>observer.evaluate((state,node)=>state.restored(node),el);
    async function step(el:ElementHandle<Element>,operate:()=>Promise<void>) {
      await observer.evaluate(state=>state.begin());
      try {
        await operate();
        return await observer.evaluate((state,node)=>state.effect(node),el);
      } finally {
        await observer.evaluate(state=>state.stop());
      }
    }
    for (const {index,box,key,undo} of tracks) {
      if (checks.length===maxTracks) {
        checks.push({kind,status:'limit',boxes:[]});
        break;
      }
      const rail=controls[index];
      const check:InputCheck={kind,status:'unavailable',boxes:[box]};
      checks.push(check);
      if (!await reachable(rail) || !await restored(rail)) continue;
      const forward = await step(rail,()=>rail.press(key,action));
      if (forward.changed) {
        check.status = forward.linked.length ? 'ambiguous' : 'independent';
        // Pick by observed causality, never by order, label, equality alone
        // or a nearest-neighbour guess. Do not write to multiple followers.
        if (forward.linked.length>1) for (const field of forward.linked) reserved.push(field.box);
        if (forward.linked.length===1) {
          const source=forward.linked[0];
          const field=controls[source.index];
          check.boxes.push(source.box);
          check.status='unavailable';
          if (await reachable(field)) {
            const back=await step(field,async()=>{
              await field.fill(source.text,action);
              await field.press('Tab',action);
            });
            if (back.linked.length>1) check.status='ambiguous';
            else check.status=back.linked[0]?.index===index?'verified':'oneWay';
          }
        }
      }
      // On a one-way or unrelated control only the rail may still be dirty.
      // Use its inverse gesture, never assign a value or dispatch a fake event.
      if (!await restored(rail) && await reachable(rail)) {
        await step(rail,()=>rail.press(undo,action));
      }
      const peers=forward.linked.map(link=>controls[link.index]);
      if (!await observer.evaluate((state,nodes)=>nodes.every(node=>state.restored(node)),[rail,...peers])) {
        check.status='notRestored';
        break;
      }
    }
    return checks;
  } finally {
    await observer.dispose();
    await Promise.all(controls.map(control=>control.dispose()));
  }
}

/** Only run inside the offline survey context, after capturing the original. */
export async function probeInputs(page:Page, snapshot:Snapshot, sample?:InputProbe['sample'], tasks?:InputProbe['tasks']) {
  const structural=snapshot.domainRegions?.filter(r=>r.signals.includes('sliderInput') || r.signals.includes('dimensionInput')).length??0;
  const result:InputProbe={checks:[],structural};
  if (sample) result.sample=sample;
  if (tasks) result.tasks=tasks;
  snapshot.inputProbes=[result];
  if (snapshot.surfaceLimits?.[0]) {
    result.skipped='foreground';
    return;
  }
  if (sample==='unavailable') return;
  try {
    const reserved:Box[]=[];
    const stopped=()=>result.checks.some(c=>c.status==='notRestored'||c.status==='limit');
    if (!tasks) {
      result.checks=await probeDimensions(page);
      if (!stopped()) result.checks.push(...await probeHexColors(page));
      if (!stopped()) result.checks.push(...await probeSliders(page,reserved));
    }
    if (!stopped() && (!tasks || tasks.includes('sum'))) {
      const paired:Box[]=[];
      for (const check of result.checks) {
        // Keep a verified rail available for downstream previews, not its
        // numeric twin. Neither is another independent input relationship.
        if (check.kind==='sliderInput' && check.status==='verified') {
          paired.push(check.boxes[0]);
          reserved.push(check.boxes[1]);
        } else if (check.kind!=='sliderInput' || check.status!=='independent') reserved.push(...check.boxes);
      }
      const effects=await discoverInputEffects(page,reserved,paired,!!tasks);
      if (effects) {
        result.effects=effects;
        for (const {box,affects} of effects.nodes) {
          if (!affects.length) continue;
          const targets=affects.map(id=>effects.nodes[id].box);
          (snapshot.domainRegions??=[]).push({box,targets,signals:['inputResponse'],count:targets.length});
        }
      }
    }
    if (tasks?.includes('selection') && !result.effects?.notRestored &&
        !result.effects?.sums?.some(s=>s.status==='notRestored')) {
      result.selections=await probeSelections(page);
      for (const study of result.selections) {
        if (study.status!=='confirmed') continue;
        const [box,...other]=study.boxes;
        const targets=[...other,study.countBox];
        if (study.noticeBox) targets.push(study.noticeBox);
        (snapshot.domainRegions??=[]).push({box,targets,signals:['choiceResult'],count:study.boxes.length});
      }
    }
  } catch (error) {
    if (!interactionFailure(error)) throw error;
    if (!result.effects) result.skipped='interrupted';
  }
  // In active mode a structural candidate is still a discovery hint, not
  // a confirmed composition. Only restored pairs enter the component library.
  const tested=new Set<string>(result.checks.filter(c=>c.status!=='limit').map(c=>c.kind));
  if (!tested.size) return;
  if (snapshot.pieces) snapshot.pieces=snapshot.pieces.filter(p=>!tested.has(p.kind));
  if (snapshot.domainRegions) snapshot.domainRegions=snapshot.domainRegions.filter(region=>{
    if (region.signals.length!==1 || !tested.has(region.signals[0])) return true;
    const [x,y,w,h]=region.box;
    return !result.checks.some(c=>{
      if (c.kind!==region.signals[0] || !c.boxes.length || c.status==='unavailable') return false;
      const [a,b,u,v]=c.boxes[0];
      return a+u/2>=x && a+u/2<x+w && b+v/2>=y && b+v/2<y+h;
    });
  });
  for (const {kind,status,boxes} of result.checks) {
    if (status!=='verified') continue;
    const [box,...targets]=boxes;
    (snapshot.domainRegions??=[]).push({box,targets,signals:[kind],count:targets.length});
    const existing=snapshot.pieces?.find(p=>p.kind===kind&&p.variant==='linked');
    if (existing) { existing.count++; continue; }
    const x=Math.min(...boxes.map(b=>b[0])),y=Math.min(...boxes.map(b=>b[1]));
    const w=Math.max(...boxes.map(b=>b[0]+b[2]))-x,h=Math.max(...boxes.map(b=>b[1]+b[3]))-y;
    const crop=w*h<=snapshot.viewport[0]*snapshot.viewport[1]?[x,y,w,h] as const:box;
    (snapshot.pieces??=[]).push({kind,variant:'linked',count:1,box:[...crop]});
  }
}
