import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {chromium,type Page} from 'playwright';
import {cases,previewParts} from './library.ts';
import {renderOffline} from './study-media.ts';
import {readyForCapture} from './cases/ready-for-capture.ts';
import {studyModels,modelRunAt,screenLabel,screenModels,type ScreenModel} from './cases/models.ts';
import {modelExamples} from './cases/model-studies.ts';
import designs from './cases/model-metrics.json' with {type:'json'};
import archived from './cases/ux-baseline-data.json' with {type:'json'};
import sizes from './cases/ux-metrics.json' with {type:'json'};
import {checkAladin} from './recheck-aladin.ts';
import {checkBikeseoul} from './recheck-bikeseoul.ts';
import {checkKamis} from './recheck-kamis.ts';
import {checkWellcoms} from './recheck-wellcoms.ts';
import {boundaries,studySites,type StudySite} from './study-boundaries.ts';
import {componentTag,definition,checkStandalone} from './recheck-components.ts';

export type CheckResult={summary:string;steps:{action:string;result:string}[]};
type RecordEntry=CheckResult&{id:string;models:readonly ScreenModel[];widths:number[]};
const checks={aladin:checkAladin,bikeseoul:checkBikeseoul,kamis:checkKamis};
const args=process.argv.slice(2);
for(const arg of args)assert(studySites.some(site=>arg===site)||arg==='wellcoms'||studyModels.some(key=>key===arg),`재검사 대상이 아닙니다: ${arg}`);
const models=studyModels.filter(model=>!args.some(arg=>studyModels.some(key=>key===arg))||args.includes(model));
const sites=[...studySites,'wellcoms' as const];
const selected=sites.filter(site=>!args.some(arg=>sites.some(key=>key===arg))||args.includes(site));
const browser=await chromium.launch();

async function inspect<T>(width:number,height:number,check:(page:Page)=>Promise<T>){
  const page=await browser.newPage({viewport:{width,height},offline:true,locale:'ko-KR',timezoneId:'Asia/Seoul',deviceScaleFactor:1,reducedMotion:'reduce'});
  const errors:string[]=[];
  page.setDefaultTimeout(4500);
  page.on('pageerror',err=>errors.push(err.message));
  try{
    const value=await check(page);
    assert.deepEqual(errors,[]);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${width}px: 가로 넘침`);
    return value;
  }finally{await page.close()}
}

function sourceSize(id:typeof boundaries[StudySite]['tasks'][number][0]|'wellcomsjson'|'wellcomscolor'){
  const ux=id==='wellcomsjson'||id==='wellcomscolor';
  const expected=ux?archived[id].sourceDigest:designs[id].original;
  assert.equal(createHash('sha256').update(readFileSync(`dist/${id}/before.webp`)).digest('hex'),expected,`${id}: 저장한 원본과 다릅니다.`);
  const {width,height}=ux?sizes[id]:modelExamples.find(example=>example.id===id)!;
  return [{width,height},{width:390,height:844}];
}

async function replaySite(site:StudySite|'wellcoms'){
  const records:RecordEntry[]=[];
  const components:{site:StudySite;model:ScreenModel;tag:string;definition:string;screens:string[];run:string}[]=[];
  const tasks=site==='wellcoms'?[['wellcomsjson'],['wellcomscolor']] as const:boundaries[site].tasks;
  const input=tasks.map(([id])=>({id,item:cases.find(item=>item.id===id)!,viewports:sourceSize(id)}));
  const keys=site==='wellcoms'?models.filter(model=>model==='astra'):models;
  const failures:Error[]=[];
  for(const model of keys){
    let context='단독 표본';
    try{
      const tag=site==='wellcoms'?'':componentTag(site,model);
      const implementation=site==='wellcoms'?null:await inspect(320,844,page=>checkStandalone(page,site,model));
      const screens=new Set<string>();
      for(const {id,item,viewports} of input){
        assert(screenModels(id).includes(model));
        for(const {width,height} of viewports){
          context=`${id} ${width}px`;
          const result=await inspect(width,height,async page=>{
            await renderOffline(page,previewParts(item,model));
            await readyForCapture(page);
            const screen=page.locator(`gyol-${id}`);
            await screen.waitFor();
            const current=site==='wellcoms'?await checkWellcoms(page,id):await checks[site](page,id,tag);
            if(implementation){
              const usage=screen.locator(`${tag}:visible`);
              assert(await usage.count(),`${tag}: 실제 과업에서 쓰이지 않는 표본입니다.`);
              assert.equal(await definition(usage),implementation,`${id}: 단독 표본과 구현이 다릅니다.`);
            }
            assert(await screen.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'본문 가로 넘침');
            return current;
          });
          const previous=records.find(entry=>entry.id===id);
          if(previous)assert.deepEqual(result,{summary:previous.summary,steps:previous.steps},'모델 또는 화면 폭에 따라 조작 결과가 달라졌습니다.');
          else records.push({id,models:keys,widths:viewports.map(v=>v.width),...result});
          console.log(`${id}/${screenLabel(id,model)} ${width}px · ${result.steps.length}단계`);
        }
        screens.add(id);
      }
      if(site!=='wellcoms'&&implementation){
        assert.equal(screens.size,2);
        const run=modelRunAt(input[0].id,model);
        assert(run&&input.every(({id})=>modelRunAt(id,model)===run),'같은 설계 실행에서 나온 두 과업이어야 합니다.');
        components.push({site,model,tag,definition:implementation,screens:[...screens],run});
      }
    }catch(error){failures.push(new Error(`${site}/${model} ${context}`,{cause:error}))}
  }
  return {records,components,failures};
}
try{
  const results=await Promise.all(selected.map(replaySite));
  const failures=results.flatMap(r=>r.failures);
  if(failures.length)throw new AggregateError(failures,`${failures.length}개 설계의 검사를 마치지 못했습니다.`);
  // A focused check is useful while iterating but can never replace the complete report.
  if(!args.length){
    const report={checkedAt:new Date().toISOString(),records:results.flatMap(r=>r.records),components:results.flatMap(r=>r.components)};
    const path='recheck-results.json';
    writeFileSync(`${path}.tmp`,JSON.stringify(report,null,2)+'\n');
    renameSync(`${path}.tmp`,path);
  }
}finally{await browser.close()}
