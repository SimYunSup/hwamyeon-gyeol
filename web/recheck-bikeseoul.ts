import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import bike from './cases/bikeseoul/bikeseoul-data.json' with {type:'json'};
import type {Page} from 'playwright';
import {composedText} from './cases/ready-for-capture.ts';
import type {CheckResult} from './recheck.ts';

export async function checkBikeseoul(page:Page, id:string):Promise<CheckResult> {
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
    return {summary:'방향키로 일일권을 확인한 뒤 정기권으로 돌아오면 시간권별 요금과 초점이 함께 돌아옵니다.',steps};
  }
  assert.equal(id,'bikeguide');
  async function slide(action:string, index:number, title:string, group:number) {
    const reading=(await control('slide').evaluateAll(composedText)).join(' ').replace(/\s+/g,' ');
    assert(reading.includes(title),`${action}: ${title}이 없습니다.`);
    const counter=(await control('counter').innerText()).replace(/\s/g,'');
    assert(counter.includes(`${index}/10`),`${action}: ${counter}`);
    assert.equal(await control(`group-${group}`).getAttribute('aria-pressed'),'true');
    const src=bike.bikeguide.slides[index-1].src;
    const image=await control('slide').locator('img:visible').first().evaluate(async el=>{
      const img=el as HTMLImageElement;
      await img.decode();
      return img.currentSrc;
    });
    const path=`/study-media/${createHash('sha256').update(src).digest('hex')}.${src.slice(11,src.indexOf(';'))}`;
    assert(image===src||new URL(image).pathname===path,`${index}: 이전 그림이 남았습니다.`);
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
  return {summary:'마지막 수칙에서 다음을 누르면 첫 수칙으로 돌아가고, 번호·설명·그림이 함께 바뀝니다.',steps};
}
