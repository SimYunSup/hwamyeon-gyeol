import type {ElementHandle,JSHandle} from 'playwright';
import {action,interactionFailure,reachable} from './input-gesture.ts';
import type {InputEffects} from './input-checks.ts';
import type {UnitObserver} from './input-effects.ts';
import {
  compatibleUnits,identifyUnit,inferUnitFormat,unitPlan,unitResult,
  type UnitFieldEvidence,type UnitRule,type UnitStudy,type UnitTrial,
} from './unit-rules.ts';

const MAX_UNIT_TRIALS=48;

/** A closed, fully directed group is the only candidate for a unit study. */
function closedGroups(effects:InputEffects) {
  const {nodes}=effects;
  const groups:number[][]=[];
  const seen=new Set<string>();
  for (let node=0;node<nodes.length;node++) {
    if (nodes[node].kind!=='number') continue;
    const group=[node,...nodes[node].affects].sort((a,b)=>a-b);
    if (group.length<2 || group.length>8 || new Set(group).size!==group.length ||
        group.some(member=>nodes[member]?.kind!=='number' ||
          nodes[member].affects.length!==group.length-1 ||
          group.some(other=>other!==member && !nodes[member].affects.includes(other))) ||
        nodes.some((other,index)=>!group.includes(index) && other.affects.some(target=>group.includes(target)))) continue;
    const key=group.join(',');
    if (!seen.has(key)) {seen.add(key);groups.push(group);}
  }
  return groups;
}

/** Probe the same original handles used for direction discovery, never selectors or replacement nodes. */
export async function probeUnits(observer:JSHandle<UnitObserver>,elements:ElementHandle<Element>[],
    effects:InputEffects,originalIds:number[]):Promise<UnitStudy[]|undefined> {
  const studies:UnitStudy[]=[];
  let remaining=MAX_UNIT_TRIALS;
  for (const group of closedGroups(effects)) {
    const candidates=await observer.evaluate((state,ids)=>state.unitCandidates(ids),group.map(node=>originalIds[node]));
    if (candidates.some(candidate=>!candidate)) continue;
    const fields:UnitFieldEvidence[]=[];
    for (let slot=0;slot<group.length;slot++) {
      const candidate=candidates[slot]!;
      const identified=new Set(candidate.labels.map(identifyUnit).filter((unit):unit is string=>!!unit));
      if (identified.size!==1) break;
      fields.push({node:group[slot],unit:[...identified][0],
        ...(candidate.min===undefined?{}:{min:candidate.min}),
        ...(candidate.max===undefined?{}:{max:candidate.max}),
        ...(candidate.step===undefined?{}:{step:candidate.step})});
    }
    if (fields.length!==group.length || !compatibleUnits(fields)) continue;
    const plans=fields.map(unitPlan);
    const cost=plans.reduce((sum,plan)=>sum+plan.calibration.length+plan.holdout.length,0);
    if (plans.some(plan=>plan.calibration.length<2 || plan.holdout.length<2) || cost>remaining) {
      studies.push({fields,status:'insufficient'});
      continue;
    }
    remaining-=cost;
    const sourceIds=group.map(node=>originalIds[node]);
    const samples=fields.map(()=>fields.map(()=>[] as {input:number;output:string}[]));
    const trials:UnitTrial[]=[];
    let status:'confirmed'|'mismatch'|'insufficient'|'notRestored'='confirmed';
    const rules:UnitRule[]=[];
    for (const phase of ['calibration','holdout'] as const) {
      if (phase==='holdout') {
        for (let source=0;source<fields.length && status==='confirmed';source++) for (let target=0;target<fields.length;target++) {
          if (source===target) continue;
          const format=inferUnitFormat(fields[source],fields[target],samples[source][target]);
          if (!format) {status='mismatch';break;}
          rules.push({source:fields[source].node,target:fields[target].node,format});
        }
        if (status!=='confirmed') break;
      }
      for (let source=0;source<fields.length && status==='confirmed';source++) {
        const id=sourceIds[source],control=elements[candidates[source]!.index];
        if (!await reachable(control)) {status='insufficient';break;}
        const inputs=plans[source][phase];
        const initial=await observer.evaluate((state,i)=>state.unitInitial(i),id);
        for (const input of inputs) {
          if (!await observer.evaluate((state,i)=>state.begin(i),id)) {status='insufficient';break;}
          let observation:{status:'ok'|'insufficient'|'mismatch';outputs?:string[]}|undefined;
          let clearStatus:'ok'|'insufficient'|'mismatch'='insufficient';
          let unexpected:unknown;
          try {
            if (initial===String(input)) {
              await control.fill('',action);
              await control.press('Tab',action);
              const emptied=await observer.evaluate((state,args)=>state.unitRead(args[0],args[1],0,true),
                [id,sourceIds] as [number,number[]]);
              if (emptied.status!=='ok') observation=emptied;
              await observer.evaluate(state=>state.unitArm());
            }
            if (!observation) {
              await control.fill(String(input),action);
              await control.press('Tab',action);
              observation=await observer.evaluate((state,args)=>state.unitRead(args[0],args[1],args[2]),
                [id,sourceIds,input] as [number,number[],number]);
            }
          } catch (error) {
            if (!interactionFailure(error)) unexpected=error;
            observation={status:'insufficient'};
          } finally {
            try {
              await observer.evaluate(state=>state.unitArm());
              await control.fill('',action);
              await control.press('Tab',action);
              clearStatus=(await observer.evaluate((state,args)=>state.unitRead(args[0],args[1],0,true),
                [id,sourceIds] as [number,number[]])).status;
              if (initial) {
                await control.fill(initial,action);
                await control.press('Tab',action);
              }
            } catch (error) {
              if (!interactionFailure(error) && !unexpected) unexpected=error;
            } finally {
              await observer.evaluate((state,i)=>state.stop(i),id);
            }
          }
          if ((await observer.evaluate((state,i)=>state.unresolved(i),id)).length) {
            status='notRestored';
            break;
          }
          if (unexpected) throw unexpected;
          if (observation?.status!=='ok' || clearStatus!=='ok' || !observation.outputs) {
            status=observation?.status==='mismatch' || clearStatus==='mismatch'?'mismatch':'insufficient';
            break;
          }
          if (phase==='calibration') {
            for (let target=0;target<fields.length;target++) if (target!==source)
              samples[source][target].push({input,output:observation.outputs[target]});
          } else {
            const expected=fields.map((target,index)=>index===source?String(input):
              unitResult(fields[source],target,input,
                rules.find(rule=>rule.source===fields[source].node && rule.target===target.node)!.format));
            if (observation.outputs.some((output,index)=>output!==expected[index])) {
              status='mismatch';
              break;
            }
            trials.push({source:fields[source].node,input,outputs:observation.outputs});
          }
        }
      }
    }
    studies.push(status==='confirmed'?{fields,status,rules,trials}:{fields,status});
    if (status==='notRestored') break;
  }
  return studies.length?studies:undefined;
}
