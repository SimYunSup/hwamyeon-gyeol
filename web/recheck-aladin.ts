import assert from 'node:assert/strict';
import type {Page} from 'playwright';
import {composedText} from './cases/ready-for-capture.ts';
import type {CheckResult} from './recheck.ts';

async function checkOffer(page:Page,tag:string):Promise<CheckResult>{
  const screen=page.locator('gyol-aladin');
  const choices=screen.locator('[data-measure=choice] input[type=radio]');
  const total=screen.locator('.total:visible');
  const order=screen.locator('button:visible,a:visible').filter({hasText:/바로(구매|대여)/});
  const steps:CheckResult['steps']=[];
  async function measure(renting:boolean,action?:string,bundle=false){
    const choice=renting?(bundle?'50년 대여':'90일 대여'):'구매';
    const amount=bundle?(renting?'19,600원':'39,200원'):(renting?'10,000원':'18,000원');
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
  const price=(await screen.locator(`${tag}:visible`).evaluateAll(composedText)).map(text=>text.replace(/\s/g,''));
  assert(price.some(text=>text.includes('18,000원')),`구매가를 가격 부품에서 찾을 수 없습니다. ${price}`);
  assert(price.every(text=>!text.includes('8,500원')&&!text.includes('15,300원')));
  await measure(false);
  await choices.first().check();
  await measure(true,'90일 대여 선택');
  await choices.first().press('ArrowRight');
  await measure(false,'방향키로 구매 선택');
  await choices.last().press('ArrowLeft');
  await measure(true,'방향키로 90일 대여 복귀');
  const edition=(name:RegExp)=>screen.locator('button:visible,[role=tab]:visible').filter({hasText:name}).first();
  await edition(/세트|버지니아 울프/).click();
  await choices.last().check();
  await measure(false,'세트로 바꿔 구매 선택',true);
  await choices.last().press('ArrowLeft');
  await measure(true,'세트 50년 대여 선택',true);
  const options=(await screen.locator('[data-measure=choice]').evaluateAll(composedText)).join(' ');
  assert.doesNotMatch(options,/90일|10,000|18,000/,'세트에 단권 이용 조건이 남았습니다.');
  await edition(/단권|듄/).click();
  await choices.last().check();
  await measure(false,'단권으로 돌아와 구매 선택');
  return {summary:'대여와 구매를 바꾸면 금액과 주문 문구가 함께 바뀝니다. 세트에서는 단권의 90일 대여 조건이 사라집니다.',steps};
}

async function checkBooks(page:Page,tag:string):Promise<CheckResult>{
  const screen=page.locator('gyol-books');
  const choices=screen.getByRole('checkbox',{name:/매거진 조이|가호|싯다르타|서늘한 대화/});
  const all=screen.getByRole('checkbox',{name:/전체\s*선택/});
  const prices=(await screen.locator(`${tag}:visible`).evaluateAll(composedText)).map(text=>text.replace(/\s/g,''));
  assert(prices.some(text=>text.includes('16,650원')&&!text.includes('920원')),'가호 판매가와 적립액이 분리되지 않았습니다.');
  const summary=screen.locator('[data-selection-summary]:visible');
  const first=screen.getByRole('checkbox',{name:/매거진 조이/});
  const second=screen.getByRole('checkbox',{name:/가호/});
  const steps:CheckResult['steps']=[];
  async function measure(expected:string[],amount:string,action?:string){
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
    const text=(await summary.evaluateAll(composedText)).join('').replace(/\s/g,'');
    assert(text.match(/\d+권/g)?.includes(`${expected.length}권`) && text.match(/[\d,]+원/g)?.includes(`${amount}원`),`${action}: 선택한 도서와 종이책 합계가 다릅니다. ${text}`);
    if(action)steps.push({action,result:`${selected.length}권 · ${amount}원 · 전체선택 ${group.checked?'모두':group.partial?'일부':'해제'}`});
  }
  await measure([],'0');
  await first.check();
  await measure(['매거진 조이'],'22,500','매거진 조이 선택');
  await second.press('Space');
  await measure(['매거진 조이','가호'],'39,150','가호 추가 선택');
  await first.uncheck();
  await measure(['가호'],'16,650','매거진 조이 선택 해제');
  await second.uncheck();
  await measure([],'0','가호 선택 해제');
  await all.press('Space');
  await measure(['매거진 조이','가호','싯다르타','서늘한 대화'],'66,150','전체선택');
  await all.press('Space');
  await measure([],'0','전체 해제');
  return {summary:'한 권만 해제하면 다른 책은 선택된 채로 남고, 마지막 책을 해제하면 전체선택 표시도 꺼집니다.',steps};
}

export async function checkAladin(page:Page,id:string,tag:string):Promise<CheckResult>{
  if(id==='aladin')return checkOffer(page,tag);
  assert.equal(id,'books');
  return checkBooks(page,tag);
}
