import assert from 'node:assert/strict';
import type {Page} from 'playwright';
import {composedText} from './cases/ready-for-capture.ts';
import type {CheckResult} from './recheck.ts';
import {compareReading} from './recheck-draft.ts';

// A single-item confirmation can show the same amount on the line and in
// the total. A different price anywhere in that confirmation is not the same.
export function cartReading(text:string){
  const message=text.replace(/\s/g,'');
  const prices=message.match(/[\d,]+원/g);
  assert(prices,'장바구니에서 금액을 읽을 수 없습니다.');
  const book=message.includes('버지니아울프산문선')?'버지니아 울프 산문선':message.includes('듄')?'듄':'상품명 없음';
  const method=message.includes('대여')?'대여':message.includes('구매')?'구매':'이용 방식 없음';
  return `${book} · ${method} ${[...new Set(prices)].join(', ')}`;
}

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
    const labels=await order.evaluateAll(composedText);
    const prices=label.match(/[\d,]+원/g);
    const commands=labels.flatMap(text=>text.match(/바로(?:구매|대여)/g)??[]);
    assert(prices&&commands.length,'주문 금액과 버튼을 읽을 수 없습니다.');
    const result=compareReading(action??'처음 열기',`상품금액 ${amount} · ${button}`,
      `상품금액 ${prices.join(', ')} · ${commands.join(', ')}`);
    if(action)steps.push({action,result});
  }
  const price=(await screen.locator(`${tag}:visible`).evaluateAll(composedText)).map(text=>text.replace(/\s/g,''));
  assert(price.some(text=>text.includes('18,000원')),`구매가를 가격 부품에서 찾을 수 없습니다. ${price}`);
  assert(price.every(text=>!text.includes('8,500원')&&!text.includes('15,300원')));
  await measure(false);
  await choices.first().check();
  await measure(true,'90일 대여 선택');
  await choices.first().press('ArrowRight');
  compareReading('오른쪽 방향키로 구매 선택','구매에 초점',await choices.last().evaluate(el=>el.matches(':focus'))?'구매에 초점':'구매로 초점이 이동하지 않음');
  await measure(false,'방향키로 구매 선택');
  await page.keyboard.press('ArrowLeft');
  await measure(true,'방향키로 90일 대여 복귀');
  const edition=(name:RegExp)=>screen.locator('button:visible,[role=tab]:visible').filter({hasText:name}).first();
  await edition(/세트|버지니아 울프/).click();
  await choices.last().check();
  await measure(false,'세트로 바꿔 구매 선택',true);
  await choices.last().press('ArrowLeft');
  await measure(true,'세트 50년 대여 선택',true);
  const options=(await screen.locator('[data-measure=choice]').evaluateAll(composedText)).join(' ');
  assert.doesNotMatch(options,/90일|10,000|18,000/,'세트에 단권 이용 조건이 남았습니다.');
  const cart=screen.getByRole('button',{name:'장바구니 담기',exact:true});
  const dialog=screen.getByRole('dialog');
  async function confirmCart(action:string,title:string,choice:string,amount:string){
    await cart.press('Enter');
    const result=compareReading(action,`${title} · ${choice} ${amount}`,cartReading(await dialog.innerText()));
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    const focused=await cart.evaluate(el=>el.matches(':focus'));
    compareReading(`${action} 후 Esc`,'장바구니 버튼에 초점',focused?'장바구니 버튼에 초점':'장바구니 버튼으로 돌아오지 않음');
    steps.push({action,result:`${result} · Esc로 버튼 복귀`});
  }
  await confirmCart('세트 대여를 장바구니에서 확인','버지니아 울프 산문선','대여','19,600원');
  await edition(/단권|듄/).click();
  await choices.last().check();
  await measure(false,'단권으로 돌아와 구매 선택');
  await confirmCart('단권 구매를 장바구니에서 다시 확인','듄','구매','18,000원');
  return {summary:'세트 대여에서 단권 구매로 돌아오면 장바구니의 책과 금액도 바뀝니다. 안내를 닫으면 누른 버튼으로 돌아옵니다.',steps};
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
    compareReading(action??'처음 열기',expected.join(', ')||'선택 없음',selected.join(', ')||'선택 없음');
    const group=await all.evaluate(el=>({checked:(el as HTMLInputElement).checked,partial:(el as HTMLInputElement).indeterminate}));
    const state=group.partial?'일부':group.checked?'모두':'해제';
    const wanted=expected.length===titles.length?'모두':expected.length?'일부':'해제';
    const text=(await summary.evaluateAll(composedText)).join('').replace(/\s/g,'');
    const count=text.match(/\d+권/g),prices=text.match(/[\d,]+원/g);
    assert(count&&prices,`선택 수나 합계를 읽을 수 없습니다: ${text}`);
    const result=compareReading(action??'처음 열기',`${expected.length}권 · ${amount}원 · 전체선택 ${wanted}`,
      `${count.join(', ')} · ${prices.join(', ')} · 전체선택 ${state}`);
    assert(!group.partial||!group.checked,'일부를 골랐을 때 전체선택의 체크가 남았습니다.');
    if(action)steps.push({action,result});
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
  const third=screen.getByRole('checkbox',{name:/싯다르타/});
  await third.press('Space');
  await measure(['매거진 조이','가호','서늘한 대화'],'58,950','전체선택에서 싯다르타만 해제');
  compareReading('싯다르타 해제 후','싯다르타에 초점',await third.evaluate(el=>el.matches(':focus'))?'싯다르타에 초점':'조작한 책에서 초점이 벗어남');
  await page.keyboard.press('Space');
  await measure(['매거진 조이','가호','싯다르타','서늘한 대화'],'66,150','같은 자리에서 Space로 다시 선택');
  await all.press('Space');
  await measure([],'0','전체 해제');
  return {summary:'한 권만 해제하면 다른 책은 선택된 채로 남고, 마지막 책을 해제하면 전체선택 표시도 꺼집니다.',steps};
}

export async function checkAladin(page:Page,id:string,tag:string):Promise<CheckResult>{
  if(id==='aladin')return checkOffer(page,tag);
  assert.equal(id,'books');
  return checkBooks(page,tag);
}
