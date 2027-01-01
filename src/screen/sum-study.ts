import type {InputEffects} from './input-checks.ts';
import type {UnitFormat} from './unit-rules.ts';

export type SumField = {node:number;min?:number;max?:number;step?:number|'any'};
export type SumStep = {source:number|null;values:number[];output:string;focus:number|null};
export type SumStudy = {kind:'sum';fields:SumField[];target:number} & (
  {status:'confirmed';format:UnitFormat;steps:SumStep[]} |
  {status:'mismatch'|'insufficient'|'notRestored'|'unreachable'}
);

// Embedded in downloaded modules: keep this function independent of imports and module state.
export function sumText(values:readonly number[],format:UnitFormat):string {
  const total=Number((values.reduce((sum,value)=>sum+value,0)).toFixed(8));
  if (format.digits==='raw') return String(total);
  const text=total.toFixed(format.digits);
  return format.trim ? String(Number(text)) : text;
}

/** Closed sources each affect precisely the same sole numeric display. */
export function sumGroups(effects:InputEffects):{fields:number[];target:number}[] {
  const {nodes}=effects;
  if (!Array.isArray(nodes) || nodes.some(node=>!node || !Array.isArray(node.affects))) return [];
  const groups:{fields:number[];target:number}[]=[];
  for (let target=0;target<nodes.length;target++) {
    if (nodes[target].kind!=='output' || nodes[target].affects.length) continue;
    const fields=nodes.flatMap((node,index)=>node.affects.includes(target)?[index]:[]);
    if (fields.length<2 || fields.length>6 || fields.some(index=>nodes[index].kind!=='number' ||
        nodes[index].affects.length!==1 || nodes[index].affects[0]!==target ||
        nodes.some((node,other)=>other!==index && node.affects.includes(index)))) continue;
    groups.push({fields,target});
  }
  // An overlapping graph cannot identify an independent group.
  return groups.filter(group=>groups.every(other=>group===other ||
    !group.fields.some(field=>other.fields.includes(field)) && group.target!==other.target));
}

function accepts(field:SumField,value:number):boolean {
  if (!Number.isFinite(value) || Math.abs(value)>1e6 ||
      Math.abs(value*1e6-Math.round(value*1e6))>1e-5 ||
      field.min!==undefined && value<field.min-1e-9 ||
      field.max!==undefined && value>field.max+1e-9) return false;
  const step=field.step===undefined?1:field.step;
  if (step==='any') return true;
  const quotient=(value-(field.min??0))/step;
  return Math.abs(quotient-Math.round(quotient))<1e-7;
}

/** A bounded, original-value-independent plan, shared by probing and snapshot validation. */
export function sumPlan(fields:readonly SumField[]):{calibration:number[][];steps:Pick<SumStep,'source'|'values'|'focus'>[]}|undefined {
  if (fields.length<2 || fields.length>6) return;
  const choices=fields.map(field=>{
    const step=field.step===undefined?1:field.step;
    const base=field.min??0;
    const candidates=[0,1.25,2.5,3.75,1,2,3,4,5,7,-1,-2,10,25,0.5,0.75,1.5,2.25,4.25,7.5,
      ...[0,1,2,3,4,8,12].map(n=>Number((base+n*(step==='any'?0.25:step)).toFixed(6)))];
    return [...new Set(candidates)].filter(value=>accepts(field,value)).slice(0,10);
  });
  if (choices.some(values=>values.length<4)) return;
  const baseline=choices.map(values=>values[0]);
  const calibration=[choices.map((values,slot)=>values[1+slot%2]),
    choices.map((values,slot)=>values[Math.min(slot%2?4:5,values.length-1)])];
  const steps:Pick<SumStep,'source'|'values'|'focus'>[]=[{source:null,values:baseline,focus:null}];
  const current=[...baseline];
  // Reach the same total from both directions. A handler that reads a
  // cached first field can otherwise pass the forward edits and their undo.
  for (const reversed of [false,true]) {
    for (let i=0;i<fields.length*2;i++) {
      const undo=i>=fields.length;
      const offset=undo ? fields.length*2-1-i : i;
      const slot=reversed ? fields.length-1-offset : offset;
      current[slot]=undo ? baseline[slot] : choices[slot][Math.min(3+slot,choices[slot].length-1)];
      const source=fields[slot].node;
      steps.push({source,values:[...current],focus:source});
    }
  }
  // No calibration vector may recur in the held-out sequence.
  const overlaps=(values:number[])=>steps.some(step=>values.every((value,i)=>step.values[i]===value));
  const calibrationTotal=Number(calibration[0].reduce((sum,value)=>sum+value,0).toFixed(8));
  const distinct=(values:number[])=>!overlaps(values) &&
    Number(values.reduce((sum,value)=>sum+value,0).toFixed(8))!==calibrationTotal;
  if (!distinct(calibration[1])) {
    for (let slot=0;slot<fields.length && !distinct(calibration[1]);slot++)
      for (const value of choices[slot]) {
        if (value===calibration[0][slot] || value===calibration[1][slot]) continue;
        const alternative=[...calibration[1]];
        alternative[slot]=value;
        if (distinct(alternative)) {calibration[1]=alternative;break;}
      }
  }
  if (overlaps(calibration[0]) || !distinct(calibration[1])) return;
  return {calibration,steps};
}

export function inferSumFormat(samples:readonly {values:readonly number[];output:string}[]):UnitFormat|undefined {
  if (samples.length<2 || samples[0].output===samples[1].output ||
      samples.some(sample=>!/^[-]?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(sample.output))) return;
  const matches=(format:UnitFormat)=>samples.every(sample=>sumText(sample.values,format)===sample.output);
  if (matches({digits:'raw'})) return {digits:'raw'};
  for (let digits=0;digits<=8;digits++) {
    if (matches({digits})) return {digits};
    if (matches({digits,trim:true})) return {digits,trim:true};
  }
}

export function validSumStudies(effects:InputEffects):boolean {
  if (!effects || typeof effects!=='object' || !Array.isArray(effects.nodes)) return false;
  const studies=effects.sums;
  if (studies===undefined) return true;
  if (!Array.isArray(studies) || studies.length>2 || effects.limited || effects.unreachable || effects.notRestored) return false;
  const groups=sumGroups(effects),seen=new Set<number>();
  if (!studies.length) return !groups.length;
  const keys=(value:object)=>Object.keys(value).sort().join(',');
  for (const study of studies) {
    if (!study || typeof study!=='object' || study.kind!=='sum' ||
        !Number.isSafeInteger(study.target) || seen.has(study.target) ||
        study.status==='notRestored' && studies.at(-1)!==study) return false;
    seen.add(study.target);
    const group=groups.find(group=>group.target===study.target);
    if (!group || !Array.isArray(study.fields) || study.fields.length!==group.fields.length ||
        study.fields.some((field,index)=>{
          if (!field || typeof field!=='object' ||
              keys(field)!==['node',...(['min','max','step'] as const).filter(key=>key in field)].sort().join(',') ||
              field.node!==group.fields[index]) return true;
          const {min,max,step}=field;
          return min!==undefined && (!Number.isFinite(min) || Math.abs(min)>1e6) ||
            max!==undefined && (!Number.isFinite(max) || Math.abs(max)>1e6) ||
            min!==undefined && max!==undefined && min>=max ||
            step!==undefined && step!=='any' && (!Number.isFinite(step) || step<=0 || step>1e6);
        })) return false;
    const plan=sumPlan(study.fields);
    if (study.status==='confirmed') {
      if (!plan || keys(study)!=='fields,format,kind,status,steps,target' ||
          !study.format || typeof study.format!=='object' || keys(study.format)!==('trim' in study.format?'digits,trim':'digits') ||
          study.format.trim!==undefined && study.format.trim!==true ||
          study.format.digits!=='raw' && (!Number.isInteger(study.format.digits) || study.format.digits<0 || study.format.digits>8) ||
          !Array.isArray(study.steps) || study.steps.length!==plan.steps.length) return false;
      for (let i=0;i<plan.steps.length;i++) {
        const actual=study.steps[i],expected=plan.steps[i];
        if (!actual || keys(actual)!=='focus,output,source,values' ||
            actual.source!==expected.source || actual.focus!==expected.focus ||
            !Array.isArray(actual.values) || actual.values.length!==expected.values.length ||
            actual.values.some((value,index)=>value!==expected.values[index]) ||
            actual.output!==sumText(expected.values,study.format)) return false;
      }
      const format=inferSumFormat(study.steps.map(({values,output})=>({values,output})));
      if (!format || keys(format)!==keys(study.format) || format.digits!==study.format.digits ||
          format.trim!==study.format.trim) return false;
    } else if (!['mismatch','insufficient','notRestored','unreachable'].includes(study.status) ||
        keys(study)!=='fields,kind,status,target') return false;
  }
  return true;
}
