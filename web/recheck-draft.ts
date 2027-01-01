import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import type {ScreenModel} from './cases/models.ts';
import {boundaries,type StudySite} from './study-boundaries.ts';
import runs from './design-runs.json' with {type:'json'};

// Only a difference between two readings can be called a mismatch. A timeout,
// missing element or incomplete run is not evidence of a wrong value.
export type Trial = {id:string} & (
  | {status:'match'}
  | {status:'invalid';width:number;reason:string}
  | {status:'mismatch';width:number;action:string;expected:string;actual:string}
);
export type Draft = {generated:string;protocol:string;trials:Trial[]};

class Difference extends Error {
  readonly action:string;
  readonly expected:string;
  readonly actual:string;
  constructor(action:string,expected:string,actual:string){
    super(`${action} · 기대: ${expected} · 관찰: ${actual}`);
    this.action=action;
    this.expected=expected;
    this.actual=actual;
  }
}

export function compareReading(action:string,expected:string,actual:string){
  if(expected!==actual)throw new Difference(action,expected,actual);
  return actual;
}

export function stopped(id:string,width:number,error:unknown):Trial{
  if(!(error instanceof Difference)){
    const reason=error instanceof Error&&error.message.includes('EncodingError')?'그림을 불러오지 못했습니다.':
      error instanceof Error&&error.name==='TimeoutError'?'조작 대상이나 결과를 기다리다 검사가 멈췄습니다.':'같은 조건으로 검사를 끝내지 못했습니다.';
    return {id,width,status:'invalid',reason};
  }
  const {action,expected,actual}=error;
  return {id,width,status:'mismatch',action,expected,actual};
}

function digest(folder:string,files:string[]){
  const hash=createHash('sha256');
  for(const name of files.sort())hash.update(name).update('\0').update(readFileSync(`${folder}/${name}`)).update('\0');
  return hash.digest('hex');
}

const protocols=new Map<StudySite,string>();
// The initial run is write-once. Never backfill it from an already repaired bundle.
export function draftFor(site:StudySite,model:ScreenModel,run:string,record:boolean,previous?:Draft){
  const source=runs.find(row=>row.key===model&&row.completed===run&&boundaries[site].tasks.every(([id])=>row.screens.includes(id)));
  assert(source,`${site}/${model}: 설계 실행 기록이 없습니다.`);
  const {generated}=source;
  let protocol=protocols.get(site);
  if(!protocol){
    protocol=digest('.',['../plugin.json','recheck.ts','recheck-draft.ts','recheck-components.ts',`recheck-${site}.ts`,
      'cases/ready-for-capture.ts','study-media.ts','study-boundaries.ts','cases/model-studies.ts',
      'cases/system-samples.ts','cases/system-briefs.ts',`cases/${site}/${site}-context.ts`,
      ...Object.keys(source.facts).map(name=>`cases/${site}/${name==='editions.json'?'editions.ts':name}`),
      ...source.screens.map(id=>`dist/${id}/before.webp`)]);
    protocols.set(site,protocol);
  }
  const folder=`../out/recheck-drafts/${protocol}`;
  const path=`${folder}/${generated}.json`;
  if(record){
    const dir=`cases/${site}`,prefix=`${site}-${model}`;
    const files=readdirSync(dir).filter(name=>name===`${prefix}.ts`||name.startsWith(`${prefix}-`)&&/\.(ts|json)$/.test(name));
    assert.equal(digest(dir,files),generated,`${prefix}: 최초 생성물과 다릅니다. 교정본을 초안으로 기록할 수 없습니다.`);
    assert(!existsSync(path),`${prefix}: 이미 기록한 초안입니다.`);
    return (trials:Trial[])=>{
      mkdirSync(folder,{recursive:true});
      const draft:Draft={generated,protocol,trials};
      writeFileSync(path,JSON.stringify(draft,null,2)+'\n',{flag:'wx'});
      return draft;
    };
  }
  const initial:Draft|undefined=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):previous;
  return ()=>initial?.generated===generated&&initial.protocol===protocol?initial:undefined;
}
