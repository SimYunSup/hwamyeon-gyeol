import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {chromium,type Page} from 'playwright';
import {cases,previewParts,services} from './library.ts';
import plugin from '../plugin.json' with {type:'json'};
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
import {checkNaver} from './recheck-naver.ts';
import {checkKongjak} from './recheck-kongjak.ts';
import {checkSeoulyeyak} from './recheck-seoulyeyak.ts';
import {boundaries,studySites,type StudySite} from './study-boundaries.ts';
import {componentTag,definition,checkStandalone} from './recheck-components.ts';
import {draftFor,stopped,type Draft,type Trial} from './recheck-draft.ts';

export type CheckResult={summary:string;steps:{action:string;result:string}[]};
type RecordEntry=CheckResult&{id:string;models:readonly ScreenModel[];widths:number[]};
const checks={aladin:checkAladin,bikeseoul:checkBikeseoul,kamis:checkKamis};
const requestedChecks={naver:checkNaver,seoulyeyak:checkSeoulyeyak,kongjak:checkKongjak};
type RequestedSite=keyof typeof requestedChecks;
const requestedSites=Object.keys(requestedChecks) as RequestedSite[];
const recordDraft=process.argv.includes('--draft');
const args=process.argv.slice(2).filter(arg=>arg!=='--draft');
const sites=recordDraft?studySites:[...studySites,'wellcoms' as const,...requestedSites];
for(const arg of args)assert(sites.some(site=>arg===site)||studyModels.some(key=>key===arg),`재검사 대상이 아닙니다: ${arg}`);
const modelArgs=studyModels.filter(model=>args.includes(model));
const models=modelArgs.length?modelArgs:studyModels;
const selected=sites.filter(site=>!args.some(arg=>sites.some(key=>key===arg))||args.includes(site));
type ComponentRecord={site:StudySite;model:ScreenModel;tag:string;definition:string;screens:string[];run:string;draft?:Draft};
const published:ComponentRecord[]=!recordDraft&&!args.length?JSON.parse(readFileSync('recheck-results.json','utf8')).components:[];
if(recordDraft)execFileSync('bun',['run','bundle'],{stdio:['ignore','ignore','inherit']});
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

// Older submitted designs have different interactions per model. Keep their
// recordings separate rather than projecting one model's steps onto another.
async function replayRequested(site:RequestedSite){
  const records:RecordEntry[]=[];
  const failures:Error[]=[];
  const {screens}=services.find(service=>service.slug===site)!;
  const widths=[1440,390];
  for(const item of screens){
    const {id}=item;
    for(const model of screenModels(id)){
      if(!models.includes(model))continue;
      let desktop:CheckResult|undefined;
      for(const width of widths){
        try{
          const result=await inspect(width,900,async page=>{
            await renderOffline(page,previewParts(item,model));
            await readyForCapture(page);
            await page.locator(`gyol-${id}`).waitFor();
            return requestedChecks[site](page,id,model);
          });
          assert(result.steps.length,`${id}: 확인한 단계 없음`);
          if(desktop)assert.deepEqual(result,desktop,`${id}/${model}: 너비에 따라 관찰 결과가 다릅니다.`);
          else desktop=result;
          console.log(`${id}/${screenLabel(id,model)} ${width}px · ${result.steps.length}단계`);
        }catch(error){failures.push(new Error(`${id}/${model} ${width}px`,{cause:error}))}
      }
      if(desktop)records.push({id,models:[model],widths,...desktop});
    }
  }
  return {records,components:[],failures};
}

async function replaySite(site:StudySite|'wellcoms'){
  const records:RecordEntry[]=[];
  const components:ComponentRecord[]=[];
  const tasks=site==='wellcoms'?[['wellcomsjson'],['wellcomscolor']] as const:boundaries[site].tasks;
  const input=tasks.map(([id])=>({id,item:cases.find(item=>item.id===id)!,viewports:sourceSize(id)}));
  const keys=site==='wellcoms'?models.filter(model=>model==='astra'):models;
  const failures:Error[]=[];
  for(const model of keys){
    const tag=site==='wellcoms'?'':componentTag(site,model);
    const trials:Trial[]=[];
    const run=modelRunAt(input[0].id,model);
    let implementation:string|undefined;
    let collect:ReturnType<typeof draftFor>|undefined;
    if(site!=='wellcoms'){
      assert(run&&input.every(({id})=>modelRunAt(id,model)===run),'같은 설계 실행에서 나온 두 과업이어야 합니다.');
      const previous=published.find(p=>p.site===site&&p.model===model&&p.run===run);
      collect=draftFor(site,model,run,recordDraft,previous?.draft);
      try{
        implementation=await inspect(320,844,page=>checkStandalone(page,site,model));
        trials.push({id:'sample',status:'match'});
      }catch(error){
        trials.push(stopped('sample',320,error));
        failures.push(new Error(`${site}/${model} 단독 표본`,{cause:error}));
      }
    }
    // A broken specimen or task must not hide observations from the other task.
    for(const {id,item,viewports} of input){
      assert(screenModels(id).includes(model));
      let first:Trial|undefined;
      for(const {width,height} of viewports){
        try{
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
        }catch(error){
          first??=stopped(id,width,error);
          failures.push(new Error(`${id}/${model} ${width}px`,{cause:error}));
        }
      }
      trials.push(first??{id,status:'match'});
    }
    const draft=collect?.(trials);
    if(site!=='wellcoms'&&implementation&&run){
      const screens=input.map(({id})=>id);
      assert.equal(new Set(screens).size,2);
      components.push({site,model,tag,definition:implementation,screens,run,draft});
    }
  }
  return {records,components,failures};
}
try{
  const results=await Promise.all(selected.map(site=>site==='wellcoms'||Object.hasOwn(checks,site)
    ? replaySite(site as StudySite|'wellcoms'):replayRequested(site as RequestedSite)));
  const failures=results.flatMap(r=>r.failures);
  if(failures.length)throw new AggregateError(failures,`${failures.length}건의 검사를 마치지 못했습니다.`);
  const records=results.flatMap(r=>r.records);
  assert(records.length,'선택한 서비스와 모델에 검사할 시안이 없습니다.');
  // A focused check or raw submission can never replace the complete report.
  if(!args.length&&!recordDraft){
    const report={pluginVersion:plugin.version,checkedAt:new Date().toISOString(),records,components:results.flatMap(r=>r.components)};
    const path='recheck-results.json';
    writeFileSync(`${path}.tmp`,JSON.stringify(report,null,2)+'\n');
    renameSync(`${path}.tmp`,path);
  }
}finally{await browser.close()}
