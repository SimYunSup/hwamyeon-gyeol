import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {cases,previewParts} from './library.ts';
import {renderOffline} from './study-media.ts';
import {readyForCapture} from './cases/ready-for-capture.ts';
import {aladinModels,modelRunAt,screenLabel,screenModels,type ScreenModel} from './cases/models.ts';
import {modelExamples} from './cases/model-studies.ts';
import designs from './cases/model-metrics.json' with {type:'json'};
import archived from './cases/ux-baseline-data.json' with {type:'json'};
import sizes from './cases/ux-metrics.json' with {type:'json'};
import {checkAladin} from './recheck-aladin.ts';
import {checkBikeseoul} from './recheck-bikeseoul.ts';
import {checkWellcoms} from './recheck-wellcoms.ts';

export type CheckResult={summary:string;steps:{action:string;result:string}[]};
const tasks=[
  {id:'books',models:aladinModels,check:checkAladin},
  {id:'aladin',models:aladinModels,check:checkAladin},
  {id:'bikepass',models:['opus','astra'],check:checkBikeseoul},
  {id:'bikeguide',models:['opus','astra'],check:checkBikeseoul},
  {id:'wellcomsjson',models:['astra'],check:checkWellcoms},
  {id:'wellcomscolor',models:['astra'],check:checkWellcoms},
] as const;
const records: (CheckResult & {id:string;models:readonly ScreenModel[];widths:number[]})[]=[];
const browser=await chromium.launch();
try{
  for(const {id,models,check} of tasks){
    const item=cases.find(item=>item.id===id)!;
    const ux=id==='wellcomsjson'||id==='wellcomscolor';
    const source=ux?archived[id].sourceDigest:designs[id].original;
    assert.equal(createHash('sha256').update(readFileSync(`dist/${id}/before.webp`)).digest('hex'),source,`${id}: 저장한 원본과 다릅니다.`);
    const {width,height}=ux?sizes[id]:modelExamples.find(example=>example.id===id)!;
    const viewports=[{width,height},{width:390,height:844}];
    let result:CheckResult|undefined;
    for(const model of models){
      assert(screenModels(id).includes(model));
      for(const viewport of viewports){
        const page=await browser.newPage({viewport,offline:true,locale:'ko-KR',timezoneId:'Asia/Seoul',deviceScaleFactor:1,reducedMotion:'reduce'});
        const errors:string[]=[];
        page.setDefaultTimeout(4500);
        page.on('pageerror',err=>errors.push(err.message));
        try{
          await renderOffline(page,previewParts(item,model));
          await readyForCapture(page);
          const screen=page.locator(`gyol-${id}`);
          await screen.waitFor();
          const current=await check(page,id);
          assert.deepEqual(errors,[]);
          const bounds=await screen.evaluate(el=>[el.scrollWidth,el.clientWidth,document.documentElement.scrollWidth,innerWidth]);
          assert(bounds[0]<=bounds[1]+1&&bounds[2]<=bounds[3]+1,`가로 넘침: ${bounds}`);
          if(result)assert.deepEqual(current,result,'모델 또는 화면 폭에 따라 조작 결과가 달라졌습니다.');
          else result=current;
          console.log(`${id}/${screenLabel(id,model)} ${viewport.width}px · ${current.steps.length}단계 · ${modelRunAt(id,model)?'새 시안':'기존 시안'}`);
        }catch(error){throw new Error(`${id}/${model} ${viewport.width}px: ${errors.join('; ')}`,{cause:error})}
        finally{await page.close()}
      }
    }
    records.push({id,models,widths:viewports.map(v=>v.width),...result!});
  }
}finally{await browser.close()}
// Publish a single report only after every viewport and every model agrees.
const checkedAt=new Date().toISOString();
const path='recheck-results.json';
writeFileSync(`${path}.tmp`,JSON.stringify({checkedAt,records},null,2)+'\n');
renameSync(`${path}.tmp`,path);
