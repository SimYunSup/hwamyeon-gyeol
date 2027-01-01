import assert from 'node:assert/strict';
import type {Page} from 'playwright';
import {composedText} from './cases/ready-for-capture.ts';
import type {CheckResult} from './recheck.ts';

async function checkOffer(page:Page):Promise<CheckResult>{
  const screen=page.locator('gyol-aladin');
  const choices=screen.locator('[data-measure=choice] input[type=radio]');
  const total=screen.locator('.total:visible');
  const order=screen.locator('button:visible,a:visible').filter({hasText:/바로(구매|대여)/});
  const steps:CheckResult['steps']=[];
  async function measure(renting:boolean,action?:string){
    const choice=renting?'90일 대여':'구매';
    const amount=renting?'10,000원':'18,000원';
    const button=renting?'바로대여':'바로구매';
    assert.deepEqual(await choices.evaluateAll(nodes=>nodes.map(n=>(n as HTMLInputElement).checked)),[renting,!renting]);
    const totals=await total.evaluateAll(composedText);
    assert.equal(totals.length,1);
    const label=totals[0].replace(/\s+/g,'');
    assert(label.includes('상품금액')&&label.includes(choice.replace(' ','')),`선택과 상품금액: ${label}`);
    assert.deepEqual(label.match(/[\d,]+원/g),[amount],`상품금액에 다른 조건이 섞였습니다: ${label}`);
    const labels=await order.evaluateAll(composedText);
    assert.deepEqual(labels.flatMap(text=>text.match(/바로(?:구매|대여)/g)??[]),[button]);
    if(action)steps.push({action,result:`상품금액 ${amount} · ${button}`});
  }
  await measure(false);
  await choices.first().check();
  await measure(true,'90일 대여 선택');
  await choices.first().press('ArrowRight');
  await measure(false,'방향키로 구매 선택');
  await choices.last().press('ArrowLeft');
  await measure(true,'방향키로 90일 대여 복귀');
  return {summary:'대여와 구매를 바꿀 때마다 상품금액과 주문 문구가 함께 바뀝니다.',steps};
}

async function checkBooks(page:Page):Promise<CheckResult>{
  const screen=page.locator('gyol-books');
  const choices=screen.getByRole('checkbox',{name:/매거진 조이|가호|싯다르타|서늘한 대화/});
  const all=screen.getByRole('checkbox',{name:/전체\s*선택/});
  const first=screen.getByRole('checkbox',{name:/매거진 조이/});
  const second=screen.getByRole('checkbox',{name:/가호/});
  const steps:CheckResult['steps']=[];
  async function measure(expected:string[],action?:string){
    const actual=await choices.evaluateAll(nodes=>nodes.map(node=>{
      const input=node as HTMLInputElement;
      return {name:input.getAttribute('aria-label')??input.labels![0].innerText,checked:input.checked};
    }));
    const titles=['매거진 조이','가호','싯다르타','서늘한 대화'];
    assert.deepEqual(actual.map(row=>titles.find(t=>row.name.includes(t))),titles,'도서명·순서가 다릅니다.');
    const selected=titles.filter((_,i)=>actual[i].checked);
    assert.deepEqual(selected,expected,action);
    const group=await all.evaluate(el=>({checked:(el as HTMLInputElement).checked,partial:(el as HTMLInputElement).indeterminate}));
    assert.deepEqual(group,{checked:expected.length===titles.length,partial:expected.length>0&&expected.length<titles.length});
    if(action)steps.push({action,result:`${selected.length}권${selected.length?` (${selected.join(' · ')})`:''} · 전체선택 ${group.checked?'모두':group.partial?'일부':'해제'}`});
  }
  await measure([]);
  await first.check();
  await measure(['매거진 조이'],'매거진 조이 선택');
  await second.check();
  await measure(['매거진 조이','가호'],'가호 추가 선택');
  await first.uncheck();
  await measure(['가호'],'매거진 조이 선택 해제');
  await second.uncheck();
  await measure([],'가호 선택 해제');
  return {summary:'한 권만 해제하면 다른 책은 선택된 채로 남고, 마지막 책을 해제하면 전체선택 표시도 꺼집니다.',steps};
}

export async function checkAladin(page:Page,id:string):Promise<CheckResult>{
  if(id==='aladin')return checkOffer(page);
  assert.equal(id,'books');
  return checkBooks(page);
}
