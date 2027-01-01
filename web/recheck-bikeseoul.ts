import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import bike from './cases/bikeseoul/bikeseoul-data.json' with {type:'json'};
import type {Locator,Page} from 'playwright';
import {composedText} from './cases/ready-for-capture.ts';
import type {CheckResult} from './recheck.ts';
import {compareReading} from './recheck-draft.ts';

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

const payment=bike.bikepass.sections[2].options[1].slides;
async function checkSlide(gallery:Locator,slides:typeof payment,index:number,action:string){
  const expected=slides[index];
  const slide=gallery.locator('[data-test=slide]:visible');
  const counter=(await gallery.locator('[data-test=counter]:visible').innerText()).replace(/\s/g,'').match(/\d+\/\d+/);
  assert(counter,'현재 장 번호를 읽을 수 없습니다.');
  const position=compareReading(action,`${index+1}/${slides.length}`,counter[0]);
  const text=(await slide.evaluateAll(composedText)).join(' ').replace(/\s/g,'');
  for(const label of [expected.title,...expected.lines])assert(text.includes(label.replace(/\s/g,'')),`설명 불일치: ${label}`);
  await checkImage(slide,expected.src);
  return position;
}

export async function checkGalleryBoundary(gallery:Locator,guide:boolean){
  const slides=guide?bike.bikeguide.slides:payment;
  const control=(key:string)=>gallery.locator(`[data-test="${key}"]:visible`);
  const matches=(index:number)=>checkSlide(gallery,slides,index,guide?'안전 수칙 순환':`추가요금 ${index+1}번째 안내`);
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
      const action=`${period ? `정기권 ${period}` : '일일권'} · ${duration}`;
      steps.push({action,result:compareReading(action,expected,value.trim())});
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
    const gallery=page.locator(`${tag}:visible`);
    await checkGalleryBoundary(gallery,false);
    steps.push({action:'추가요금 안내의 마지막 장까지 이동',result:'5/5 · 다음 이동 비활성화'});
    await control('previous').press('Enter');
    await checkSlide(gallery,payment,3,'결제 안내에서 한 장 뒤로');
    await control('tutorial').click();
    const tutorial=gallery.filter({hasText:'모바일 앱 다운로드'});
    await tutorial.locator('[data-test=next]').press('Enter');
    const moved=gallery.filter({hasText:'회원가입 후 로그인'});
    const app=await checkSlide(moved,bike.bikepass.tutorial.slides,1,'앱 안내만 다음 장으로 이동');
    await checkSlide(gallery.filter({hasText:'비회원인 경우'}),payment,3,'앱 안내와 결제 안내를 함께 열기');
    steps.push({action:'결제 안내 4장에 머물며 앱 안내 넘기기',result:`앱 안내 ${app} · 회원가입 후 로그인`});
    await control('tutorial').click();
    const kept=await checkSlide(gallery,payment,3,'앱 안내 닫기');
    steps.push({action:'앱 안내 닫기',result:`결제 안내 ${kept} 유지 · 비회원 추가요금`});
    await control('tab-8').click();
    await control('tab-2').click();
    const restored=await checkSlide(gallery,payment,3,'이용권을 보고 결제 안내로 복귀');
    steps.push({action:'이용권을 보고 결제 안내로 복귀',result:`결제 안내 ${restored} 복귀 · 그림 일치`});
    return {summary:'추가요금 안내는 끝에서 멈춥니다. 앱 안내를 따로 넘기거나 다른 주제를 보고 돌아와도 읽던 장을 유지합니다.',steps};
  }
  assert.equal(id,'bikeguide');
  async function slide(action:string, index:number, title:string, group:number) {
    const current=await checkSlide(page.locator(`${tag}:visible`),bike.bikeguide.slides,index-1,action);
    const groups=await page.locator('[data-test^=group-][aria-pressed=true]:visible').allInnerTexts();
    assert.equal(groups.length,1,`선택된 분류: ${groups.join(', ')}`);
    assert.equal(await control(`group-${group}`).getAttribute('aria-pressed'),'true');
    steps.push({action,result:`${current} · ${title} · 그림 일치`});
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
  compareReading('안전 수칙이 처음으로 돌아온 직후','다음 버튼에 초점',await control('next').evaluate(el=>el.matches(':focus'))?'다음 버튼에 초점':'초점이 다음 버튼에서 벗어남');
  await page.keyboard.press('Space');
  await slide('다시 Space로 계속 읽기',2,'자전거 이용시 안전모 착용',0);
  await control('previous').press('Enter');
  await slide('첫 수칙으로 한 장 뒤로',1,'출발 전 점검',0);
  await page.keyboard.press('Enter');
  await slide('같은 자리에서 Enter로 이전 수칙 열기',10,'반납 메시지 및 개인소지품 확인',8);
  await control('next').press('Space');
  await slide('다음으로 출발 전 점검 복귀',1,'출발 전 점검',0);
  return {summary:'마지막 수칙에서 다음을 누르면 첫 수칙으로 돌아가고, 번호·설명·그림이 함께 바뀝니다.',steps};
}
