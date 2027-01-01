import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {chromium} from 'playwright';

const origin='https://gyol.test';
const path='/plugin-comparison/aladin/';
test('검사기에서 같은 행과 할인 반례를 양쪽에 연결하고 시안·폭을 바꿔도 근거가 뒤섞이지 않는다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:1450,height:1050},reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  const errors:string[]=[];
  const scripts:Record<string,Buffer>={};
  for(const name of ['extraction-inspector','extraction-frame']){
    scripts[`/${name}.js`]=execFileSync('bun',['build',`${name}.ts`,'--target=browser','--format=iife'],{cwd:import.meta.dirname});
  }
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin){errors.push(url.origin);return route.abort()}
    if(scripts[url.pathname])return route.fulfill({contentType:'text/javascript',body:scripts[url.pathname]});
    const file=url.pathname===path?`${path}index.html`:url.pathname;
    return route.fulfill({path:import.meta.dirname+'/public'+file});
  });
  await page.goto(origin+path);
  const active=page.locator('.pane:visible');
  const both=async(text:string)=>{
    await page.waitForFunction(text=>{
      const panels=[...document.querySelectorAll<HTMLElement>('.pane')].filter(el=>el.offsetWidth);
      return panels.length===2&&panels.every(el=>el.innerText.includes(text));
    },text);
  };
  const choose=(name:string,value:string)=>page.getByRole('combobox',{name,exact:true}).selectOption(value);
  await both('#DD2483');
  const frames=page.locator('iframe');
  const left=frames.first().contentFrame(),right=frames.last().contentFrame();
  for(const frame of await frames.all())assert(await frame.evaluate(node=>(node as HTMLIFrameElement).contentDocument===null));
  await choose('부품','rating');await both('319,565');
  await active.first().getByRole('heading',{name:'증정 안내와 독자 평가'}).waitFor();
  await active.last().getByRole('heading',{name:'평점과 리뷰 수'}).waitFor();
  await active.last().getByRole('heading',{name:'세일즈포인트'}).waitFor();
  await choose('부품','dispatch');await both('4주차');
  await active.last().getByRole('heading',{name:'배송과 출고 예외'}).waitFor();
  await choose('모델','opus');await both('4주차');
  await both('상품 행에 포함해 표시');
  await choose('부품','rating');await both('319,565');
  await active.first().getByRole('heading',{name:'순위 상품 행'}).waitFor();
  await active.last().getByRole('heading',{name:/RatingText/}).waitFor();
  await choose('부품','row-cart');await both('싯다르타 · 7,200원');
  const single=left.getByRole('button',{name:/싯다르타.*장바구니/});
  await single.press('Enter');
  await active.first().locator('header b').filter({hasText:'7,200원'}).waitFor();
  assert(!/매거진 조이|가호/.test(await left.getByRole('dialog').innerText()));
  await page.keyboard.press('Escape');await both('39,150원');
  await page.getByRole('button',{name:'화면에서 선택'}).click();
  await right.getByRole('button',{name:/장바구니.*가호/}).click();
  await both('가호 · 16,650원');
  assert.equal(new URL(page.url()).searchParams.get('row'),'2');
  assert.equal(await right.getByRole('dialog').count(),0);
  await choose('모델','astra');await both('가호 · 16,650원');
  await choose('부품','sale-2');await both('#DD2483');
  await left.locator('#pick-1').press('Space');await both('16,650원');
  assert(!await right.locator('#pick-1').isChecked());
  await choose('선택 도서','1,2,3,4');await both('66,150원');
  await choose('선택 도서','1,2,4');await both('58,950원');
  await page.getByRole('button',{name:'화면에서 선택'}).click();
  await right.locator('#books-cart').click();
  await both('#DF2F7F');
  assert.equal(await right.getByRole('dialog').count(),0);
  await choose('검사 항목','tokens');await both('#DF2F7F');await both('글자 대비');
  await choose('부품','rental-price');await choose('이용 조건','set-rent');await both('19,600원');await both('24px');
  assert.match(await left.locator('#detail').innerText(),/50년 대여 시 전자책 정가의 50% 할인/);
  assert.doesNotMatch(await right.locator('#detail').innerText(),/50% 할인/);
  await page.getByRole('checkbox',{name:'할인 규칙 변경 후'}).check();await both('19,600원');await both('24px');
  assert.doesNotMatch(await left.locator('#detail').innerText(),/50% 할인/);
  await choose('검사 항목','source');await both('제출 코드 전체 보기');
  assert.match(await active.last().locator('pre').last().innerText(),/pricePair/);
  await choose('모델','opus');await both('19,600원');
  await choose('검사 항목','design');await choose('부품','detail-cart');await both('#DF307F');
  await choose('이용 조건','single-rent');await both('10,000원');
  await choose('부품','dialog');await right.getByRole('dialog').waitFor();
  assert.match(await right.getByRole('dialog').innerText(),/10,000원/);
  await choose('부품','books-total');await both('58,950원');
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});
    await choose('시안','off');
    await active.locator('header b').filter({hasText:'58,950원'}).waitFor();
    await choose('시안','on');
    await active.locator('header b').filter({hasText:'58,950원'}).waitFor();
    assert.equal(await active.count(),1);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await choose('검사 항목','inventory');await active.getByText(/컴포넌트 \d+개/).first().waitFor();
  assert.equal(await active.locator('details.variable').count(),JSON.parse(readFileSync(new URL('./public/plugin-comparison/aladin/opus-on-change.system.json',import.meta.url),'utf8')).tokens.length);
  await choose('검사 항목','checks');await active.getByText(/선택.*싯다르타/).first().waitFor();

  // Changing the model must align books, not merely replay the same number of clicks.
  await page.setViewportSize({width:1450,height:1000});
  await page.getByRole('checkbox',{name:'할인 규칙 변경 후'}).uncheck();
  await choose('검사 항목','design');
  await choose('선택 도서','1,2');
  await choose('모델','helium');await both('39,150원');
  for(const frame of [left,right]){
    assert.deepEqual(await frame.locator('#books input[id^=pick-]').evaluateAll(list=>list.map(el=>(el as HTMLInputElement).checked)),[true,true,false,false]);
  }
  await choose('부품','row-cart');await both('가호 · 16,650원');
  await choose('모델','fable');await both('개별 담기 버튼 없음');
  await choose('부품','books-dialog');await both('예약 여부만 표시');
  await choose('모델','opus');
  await active.last().getByText('주문 시각별 발송 예외까지 표시').waitFor();
  assert.doesNotMatch(await left.getByRole('dialog').innerText(),/4주차/);
  assert.match(await right.getByRole('dialog').innerText(),/4주차/);
  await choose('부품','books-total');await both('판매가 토큰을 합계에도 적용');
  await choose('모델','sol');await both('판매가와 다른 색을 적용');
  await active.first().locator('.reading').filter({hasText:'#444444'}).waitFor();
  await active.last().locator('.reading').filter({hasText:'#333333'}).waitFor();
  await choose('모델','neon');await both('판매가 토큰을 합계에도 적용');
  await choose('부품','rating');await both('319,565');
  await active.last().getByText(/평점·세일즈포인트·전자책 참고가는 읽기 전용/).waitFor();
  await choose('모델','astra');await choose('부품','books-total');
  await active.first().locator('.reading').filter({hasText:'--title-ink'}).waitFor();
  await active.last().locator('.reading').filter({hasText:'--print-sale'}).waitFor();
  await choose('부품','edition-badges');
  await choose('이용 조건','set-buy');
  await active.first().getByText('버지니아 울프 산문선 · ePub 표시',{exact:true}).waitFor();
  await active.last().getByText('버지니아 울프 산문선 · ePub 미표시',{exact:true}).waitFor();
  assert(await left.getByText('ePub',{exact:true}).isVisible());
  assert(!await right.getByText('ePub',{exact:true}).isVisible());
  assert.match(await active.first().locator('.reading').innerText(),/대여\s*ePub\s*소득공제/);
  assert.match(await active.last().locator('.reading').innerText(),/대여\s*소득공제/);
  await choose('이용 조건','single-buy');await both('듄 1부 : 듄 · ePub 표시');
  assert(await right.getByText('ePub',{exact:true}).isVisible());
  await choose('모델','sol');await choose('부품','detail-cart');await both('.cart-action');
  await active.first().getByText('목록과 상세를 별도 항목으로 기록').waitFor();
  await choose('모델','opus');await choose('부품','books-dialog');
  await page.getByRole('checkbox',{name:'할인 규칙 변경 후'}).check();
  await both('변경 후 확인창의 절약액');
  await active.first().getByText('책별 미표시').waitFor();
  await active.last().getByText('각각 2,500원 · 1,850원').waitFor();
  assert.doesNotMatch(await left.getByRole('dialog').innerText(),/절약/);
  assert.match(await right.getByRole('dialog').innerText(),/총 4,350원 절약/);
  assert.deepEqual(errors,[]);
});
