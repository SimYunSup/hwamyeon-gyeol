import type {ElementHandle,JSHandle} from 'playwright';
import {action,interactionFailure,reachable} from './input-gesture.ts';
import type {InputEffects} from './input-checks.ts';
import type {UnitObserver} from './input-effects.ts';
import {inferSumFormat,sumGroups,sumPlan,sumText,type SumField,type SumStep,type SumStudy} from './sum-study.ts';

const MAX_GROUPS=2;
const MAX_EDITS=48;

/** Probe only retained original handles; the page never receives synthetic DOM events or code. */
export async function probeSums(observer:JSHandle<UnitObserver>,elements:ElementHandle<Element>[],
    effects:InputEffects,originalIds:number[]):Promise<SumStudy[]|undefined> {
  const studies:SumStudy[]=[];
  let budget=MAX_EDITS;
  for (const group of sumGroups(effects).slice(0,MAX_GROUPS)) {
    const ids=group.fields.map(node=>originalIds[node]);
    const candidates=await observer.evaluate((state,ids)=>ids.map(id=>state.sumCandidate(id)),ids);
    if (candidates.some(candidate=>candidate===null)) continue;
    const fields:SumField[]=group.fields.map((node,slot)=>{
      const {index,...metadata}=candidates[slot]!;
      return {node,...metadata};
    });
    const study={kind:'sum' as const,fields,target:group.target};
    const plan=sumPlan(fields);
    // Two calibration sweeps, a controlled start, both orders plus undo,
    // and at most one extra clear per field if already at the first value.
    const cost=fields.length*4+(plan ? plan.steps.length-1 : 0);
    if (!plan || cost>budget) {
      studies.push({...study,status:'insufficient'});
      continue;
    }
    budget-=cost;
    const controls=candidates.map(candidate=>elements[candidate!.index]);
    if ((await Promise.all(controls.map(reachable))).some(ok=>!ok)) {
      studies.push({...study,status:'unreachable'});
      continue;
    }
    if ((await observer.evaluate((state,id)=>state.unresolved(id),ids[0])).length) {
      studies.push({...study,status:'insufficient'});
      break;
    }
    const origin=await observer.evaluate((state,ids)=>state.sumOrigin(ids),ids);
    const values=origin.values.slice();
    let status:'confirmed'|'mismatch'|'insufficient'|'notRestored'='confirmed';
    const samples:{values:number[];output:string}[]=[];
    const steps:SumStep[]=[];
    let mutated=false;
    let unexpected:unknown;
    const apply=async(slot:number,value:number,expected:(number|string)[],numericOutput=true)=>{
      const id=ids[slot],control=controls[slot];
      if (!await observer.evaluate((state,id)=>state.sumArm(id),id)) return {status:'mismatch' as const};
      try {
        mutated=true;
        if (values[slot]===String(value)) await control.fill('',action);
        await control.fill(String(value),action);
        values[slot]=String(value);
        return await observer.evaluate((state,args)=>state.sumFrame(...args),
          [ids,originalIds[group.target],expected,id,numericOutput] as [number[],number,(number|string)[],number,boolean]);
      } finally {
        await observer.evaluate((state,id)=>state.stop(id),id);
      }
    };
    try {
      for (const calibration of plan.calibration) {
        for (let slot=0;slot<fields.length;slot++) {
          // Unedited peers may still contain blank or private original values.
          const expected=values.slice();
          expected[slot]=String(calibration[slot]);
          const frame=await apply(slot,calibration[slot],expected,slot===fields.length-1);
          if (frame.status!=='ok') {status=frame.status;break;}
          if (slot===fields.length-1) samples.push({values:[...calibration],output:frame.output});
        }
        if (status!=='confirmed') break;
      }
      const format=status==='confirmed'?inferSumFormat(samples):undefined;
      if (status==='confirmed' && !format)
        status=samples[0]?.output===samples[1]?.output?'insufficient':'mismatch';
      if (status==='confirmed' && format) {
        for (let slot=0;slot<fields.length;slot++) {
          const baseline=plan.steps[0].values;
          const expected=values.slice();
          expected[slot]=String(baseline[slot]);
          const frame=await apply(slot,baseline[slot],expected);
          if (frame.status!=='ok') {status=frame.status;break;}
        }
        if (status==='confirmed') {
          await controls[fields.length-1].press('Tab',action);
          const baseline=plan.steps[0];
          const frame=await observer.evaluate((state,args)=>state.sumFrame(...args),
            [ids,originalIds[group.target],baseline.values,null] as [number[],number,number[],null]);
          if (frame.status!=='ok' || frame.output!==sumText(baseline.values,format)) status=frame.status==='ok'?'mismatch':frame.status;
          else steps.push({...baseline,output:frame.output});
        }
        for (const trial of plan.steps.slice(1)) {
          if (status!=='confirmed') break;
          const slot=fields.findIndex(field=>field.node===trial.source);
          const frame=await apply(slot,trial.values[slot],trial.values);
          if (frame.status!=='ok' || frame.output!==sumText(trial.values,format)) {
            status=frame.status==='ok'?'mismatch':frame.status;
            break;
          }
          steps.push({...trial,output:frame.output});
        }
      }
      if (status==='confirmed' && format) {
        // A format that only the calibration values distinguish would not
        // be reproducible from the saved, non-private verification steps.
        const verified=inferSumFormat(steps);
        if (verified && verified.digits===format.digits && verified.trim===format.trim)
          studies.push({...study,status,format,steps});
        else studies.push({...study,status:'insufficient'});
      }
      else studies.push({...study,status:status==='confirmed'?'mismatch':status});
    } catch (error) {
      if (interactionFailure(error)) studies.push({...study,status:'insufficient'});
      else unexpected=error;
    } finally {
      if (mutated) {
        for (let slot=fields.length-1;slot>=0;slot--) {
          try {
            if (!await observer.evaluate((state,id)=>state.dirty(id),ids[slot])) continue;
            await controls[slot].fill(origin.values[slot],action);
            await controls[slot].press('Tab',action);
          } catch (error) {
            if (!interactionFailure(error) && !unexpected) unexpected=error;
            break;
          }
        }
        if (origin.focus>=0) {
          try { await controls[origin.focus].focus(); }
          catch (error) { if (!interactionFailure(error) && !unexpected) unexpected=error; }
        }
        const unresolved=await observer.evaluate((state,id)=>state.unresolved(id),ids[0]);
        if (unresolved.length) {
          if (studies.at(-1)?.target===study.target) studies[studies.length-1]={...study,status:'notRestored'};
          else studies.push({...study,status:'notRestored'});
          return studies;
        }
      }
    }
    if (unexpected) throw unexpected;
  }
  return studies.length?studies:undefined;
}
