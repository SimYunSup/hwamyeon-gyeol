import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import type {Locator,Page} from 'playwright';
import {sampleTypes} from './cases/system-briefs.ts';
import {samples} from './cases/system-samples.ts';
import {composedText,readyForCapture} from './cases/ready-for-capture.ts';
import {renderOffline} from './study-media.ts';
import type {ScreenModel} from './cases/models.ts';
import type {StudySite} from './study-boundaries.ts';
import {checkGalleryBoundary} from './recheck-bikeseoul.ts';

export const componentTag=(site:StudySite,model:ScreenModel)=>`gyol-${site}-${model}-${sampleTypes[site].component}`;

// Editions, rows and viewport changes never count as separate consumers.
// Compare the actual registered class in the independent browser bundles.
export async function definition(usage:Locator){
  const source=await usage.first().evaluate(el=>{
    const component=customElements.get(el.localName);
    if(!component||el.constructor!==component||!el.shadowRoot?.childElementCount)throw Error(`${el.localName}: 실사용 부품이 아닙니다.`);
    return Function.prototype.toString.call(component);
  });
  return createHash('sha256').update(source).digest('hex');
}

async function checkPrices(page:Page){
  for(const [key,values,discounted] of [
    ['books',['가호','18,500원','16,650원','1,850원','10%'],true],
    ['purchase',['듄','20,000원','18,000원','2,000원','10%'],true],
    ['aladin',['90일','10,000원'],false],['standard',['39,200원'],false],
  ] as const){
    const slot=page.locator(`.sample-slot > [sample=${key}]`);
    const value=(await slot.evaluateAll(composedText)).join('').replace(/\s/g,'');
    for(const expected of values)assert(value.includes(expected),`${key}: ${expected} 없음 · ${value}`);
    if(!discounted)assert.doesNotMatch(value,/할인|%/);
    assert.doesNotMatch(value,/(?<![\d,])(?:8,500|15,300|920)원|마일리지/);
  }
}

async function checkTables(page:Page){
  for(const [key,heading,expected] of [
    ['kamisprice',['품목','단위','지난주','이번주'],['딸기설향','500g','14,752','11,929','-19.1%']],
    ['kamisitem',['연도','비용별','단계별'],['1998','15.9','7.4','4.6','3.9','15.9','5.8','2.4','7.7']],
  ] as const){
    const table=page.locator(`.sample-slot > [sample=${key}] table:visible`);
    assert.equal(await table.count(),1);
    const labels=(await table.locator('thead').evaluateAll(composedText)).join('').replace(/\s/g,'');
    for(const title of heading)assert(labels.includes(title),`${key}: 열 제목 ${title} 누락 · ${labels}`);
    const rows=(await table.locator('tbody tr').evaluateAll(composedText)).map(text=>text.replace(/\s/g,'').replaceAll('−','-').replaceAll(',',''));
    assert(rows.some(row=>row.includes(expected.join('').replaceAll(',',''))),`${key}: 기준 행의 값과 열이 일치하지 않습니다.`);
  }
}

export async function checkStandalone(page:Page,site:StudySite,model:ScreenModel){
  const tag=componentTag(site,model);
  await renderOffline(page,{markup:`<main>${samples(site,model)}</main>`,scripts:[`${site}-${model}-parts`]});
  await readyForCapture(page);
  const slots=page.locator(`.sample-slot > ${tag}`);
  assert.equal(await slots.count(),site==='aladin'?4:2);
  if(site==='aladin')await checkPrices(page);
  else if(site==='bikeseoul'){
    const payment=page.locator(`${tag}[sample=bikepass]`);
    const guide=page.locator(`${tag}[sample=bikeguide]`);
    await checkGalleryBoundary(payment,false);
    assert.match(await guide.locator('[data-test=counter]').innerText(),/1\s*\/\s*10/);
    await checkGalleryBoundary(guide,true);
    assert.match(await payment.locator('[data-test=counter]').innerText(),/5\s*\/\s*5/);
  }else await checkTables(page);
  return definition(slots);
}
