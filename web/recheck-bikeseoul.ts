import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import bike from './cases/bikeseoul/bikeseoul-data.json' with {type:'json'};
import type {Locator,Page} from 'playwright';
import {composedText} from './cases/ready-for-capture.ts';
import type {CheckResult} from './recheck.ts';

async function checkImage(slide:Locator,src:string){
  const image=await slide.locator('img:visible').first().evaluate(async el=>{
    const img=el as HTMLImageElement;
    await img.decode();
    return img.currentSrc;
  });
  if(image===src)return;
  const path=`/study-media/${createHash('sha256').update(src).digest('hex')}.${src.slice(11,src.indexOf(';'))}`;
  assert.equal(new URL(image).pathname,path,'현재 안내와 그림이 다릅니다.');
}

export async function checkGalleryBoundary(gallery:Locator,guide:boolean){
  const slides=guide?bike.bikeguide.slides:bike.bikepass.sections[2].options[1].slides;
  const control=(key:string)=>gallery.locator(`[data-test="${key}"]:visible`);
  async function matches(index:number){
    const expected=slides[index];
    const text=(await control('slide').evaluateAll(composedText)).join(' ').replace(/\s/g,'');
    for(const label of [expected.title,...expected.lines])assert(text.includes(label.replace(/\s/g,'')),`설명 불일치: ${label}`);
    const counter=(await control('counter').innerText()).replace(/\s/g,'');
    assert(counter.includes(`${index+1}/${slides.length}`),counter);
    await checkImage(control('slide'),expected.src);
  }
  if(guide){
    await matches(0);
    await control('previous').press('Enter');
    await matches(slides.length-1);
    await control('next').press('Space');
    await matches(0);
  }else{
    for(let i=0;i<slides.length;i++){
      if(i)await control('next').click();
      await matches(i);
    }
    const next=control('next');
    assert(await next.isDisabled(),'결제 절차가 끝난 뒤에도 다음 버튼이 활성화되어 있습니다.');
    if(!await next.evaluate(el=>el.matches(':disabled')))await next.press('Enter');
    await matches(slides.length-1);
  }
}

export async function checkBikeseoul(page:Page, id:string,tag:string):Promise<CheckResult> {
  const control = (test:string)=>page.locator(`[data-test="${test}"]:visible`);
  const steps:CheckResult['steps'] = [];
  if (id==='bikepass') {
    const regular=control('tab-l'), daily=control('tab-m');
    async function fare(period:string, duration:string, expected:string) {
      const table=control('fare-table');
      const column=(await table.locator('thead th[scope=col]').allInnerTexts()).findIndex(s=>s.trim()===duration);
      assert(column>=0,`요금표에 ${duration} 열이 없습니다.`);
      const rows=table.locator('tbody tr');
      const row=period ? rows.filter({hasText:period}) : rows;
      assert.equal(await row.count(),1);
      const value=await row.locator('th,td').nth(column).innerText();
      assert.equal(value.trim(),expected,`${period || '일일권'} ${duration}의 금액`);
      steps.push({action:`${period ? `정기권 ${period}` : '일일권'} · ${duration}`,result:value.trim()});
    }
    await fare('30일권','2시간권','7,000원');
    await regular.press('ArrowRight');
    assert.equal(await daily.getAttribute('aria-selected'),'true');
    assert(await daily.evaluate(el=>el.matches(':focus')));
    assert.doesNotMatch(await control('fare-table').innerText(),/365일권/);
    await fare('','3시간권','3,000원');
    await daily.press('ArrowLeft');
    assert.equal(await regular.getAttribute('aria-selected'),'true');
    assert(await regular.evaluate(el=>el.matches(':focus')));
    await fare('30일권','2시간권','7,000원');
    await control('tab-2').click();
    await control('tab-e').click();
    await checkGalleryBoundary(page.locator(`${tag}:visible`),false);
    steps.push({action:'추가요금 안내의 마지막 장까지 이동',result:'5/5 · 다음 이동 비활성화'});
    return {summary:'요금표를 바꾸면 초점과 요금이 함께 이동합니다. 추가요금 납부 안내는 마지막 장에서 멈춥니다.',steps};
  }
  assert.equal(id,'bikeguide');
  async function slide(action:string, index:number, title:string, group:number) {
    const reading=(await control('slide').evaluateAll(composedText)).join(' ').replace(/\s+/g,' ');
    assert(reading.includes(title),`${action}: ${title}이 없습니다.`);
    const counter=(await control('counter').innerText()).replace(/\s/g,'');
    assert(counter.includes(`${index}/10`),`${action}: ${counter}`);
    assert.equal(await control(`group-${group}`).getAttribute('aria-pressed'),'true');
    await checkImage(control('slide'),bike.bikeguide.slides[index-1].src);
    steps.push({action,result:`${index}/10 · ${title} · 그림 일치`});
  }
  await control('group-4').press('Enter');
  await slide('주행 중 수칙 열기',5,'주행 중 휴대전화 사용 금지',4);
  await control('previous').click();
  await slide('이전 수칙으로 이동',4,'어린이 이용 시 보호자 의무 준수',0);
  await control('group-8').click();
  await control('next').press('Space');
  await slide('반납 후 마지막 수칙으로 이동',10,'반납 메시지 및 개인소지품 확인',8);
  await control('next').press('Space');
  await slide('마지막에서 다음 수칙으로 이동',1,'출발 전 점검',0);
  await checkGalleryBoundary(page.locator(`${tag}:visible`),true);
  return {summary:'마지막 수칙에서 다음을 누르면 첫 수칙으로 돌아가고, 번호·설명·그림이 함께 바뀝니다.',steps};
}
