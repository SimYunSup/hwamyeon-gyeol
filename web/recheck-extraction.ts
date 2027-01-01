import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {chromium,type ElementHandle,type Locator} from 'playwright';
import {compareExtraction,readExtraction,readTokenTarget,type Extraction,type Reading} from './extraction-evidence.ts';
import {bookPart,lineParts,previewTotal,separateBook,totalBinding} from './extraction-targets.ts';
import study from './public/plugin-comparison/aladin/measurements.json' with {type:'json'};
import observed from './public/plugin-comparison/aladin/observations.json' with {type:'json'};

const root=new URL('./public/plugin-comparison/aladin/',import.meta.url);
const origin='https://local-study.invalid/';
function bytes(file:string,hash:string){
  const body=readFileSync(new URL(file,root));
  assert.equal(createHash('sha256').update(body).digest('hex'),hash,`기록과 다른 파일: ${file}`);
  return body;
}
const assets=new Map(Object.entries(study.presented).filter(([name])=>/\.(webp|jpeg|js)$/.test(name)).map(([name,hash])=>[
  origin+name,{body:bytes(name,hash),contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.webp')?'image/webp':'image/jpeg'},
]));
bytes('observations.json',study.presented['observations.json']);
const observations=observed.observations;
const scope=process.argv.slice(2);
type Design=typeof study.models[number]['runs'][number];
const designs=study.models.flatMap<Design>(model=>model.runs).filter(run=>!scope.length||scope.includes(run.key));
for(const key of scope)assert(designs.some(run=>run.key===key),`알 수 없는 시안: ${key}`);
const browser=await chromium.launch();

async function check(run:Design,phase:'initial'|'change'){
  const key=`${run.key}-${phase}`;
  const code=bytes(`${key}.txt`,run[phase].srcHash);
  const parts:Extraction=JSON.parse(bytes(`${key}.system.json`,run[phase].inventoryHash).toString());
  const proof=JSON.parse(readFileSync(new URL(`${key}.proof.json`,root),'utf8'));
  const facts=run[phase].observations;
  const readings:Reading[]=[];
  const selectors=parts.components.map(part=>part.selector);
  const classifications=new Map<string,string>();
  function record(label:string,result:string,width:number){
    if(classifications.has(label))assert.equal(result,classifications.get(label),`${key} · ${width}px · ${label}`);
    classifications.set(label,result);
  }
  for(const [width,height] of study.viewports){
    const page=await browser.newPage({viewport:{width,height},offline:true,serviceWorkers:'block',locale:'ko-KR',reducedMotion:'reduce'});
    page.setDefaultTimeout(2500);
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(url===origin&&route.request().isNavigationRequest())return route.fulfill({body:code,contentType:'text/html; charset=utf-8',headers:{
        'Content-Security-Policy':`default-src 'none'; img-src ${origin} data:; script-src ${origin} 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; sandbox allow-scripts`,
      }});
      const asset=assets.get(url);
      if(asset)return route.fulfill(asset);
      errors.push('입력에 없는 요청');return route.abort();
    });
    const books=page.locator('#books'),detail=page.locator('#detail');
    const measured=proof.levels.find((row:{width:number})=>row.width===width);
    const read=async(screen:string)=>readings.push(await readExtraction(page,screen,parts));
    async function token(key:string,target:Locator){
      const expected=measured.targets[key];
      assert.deepEqual(await readTokenTarget(target.first(),expected.property),expected,`${key} · ${width}px · 적용 토큰이 달라졌습니다.`);
    }
    async function price(target:Locator,amount:string){
      assert.equal((await target.innerText()).replace(/\s/g,''),amount);
    }
    async function inspectLine(label:string,target:ElementHandle<HTMLElement>,expected?:string[]){
      assert(await target.isVisible(),`${key} · ${label} 표시 누락`);
      const claims=await target.evaluate(lineParts,selectors);
      const names=claims.map(i=>parts.components[i].name);
      if(expected)assert.deepEqual(names,expected,`${key} · ${label}의 설계 기록`);
      const description=names.join(' · ')||'표시됨, 줄에 직접 연결한 항목 없음';
      record(label,description,width);
      return (await target.innerText()).replace(/\s/g,'');
    }
    const cartStyle=(button:ElementHandle<Element>)=>button.evaluate((node,selectors)=>({
      classes:[...node.classList].filter(name=>name.includes('cart')),
      parts:selectors.flatMap((selector,i)=>node.matches(selector)?[i]:[]),
    }),selectors);
    async function preview(screen:string,button:ElementHandle,amount:string,lines:{title:string;price:string}[],mode?:string){
      await button.press('Enter');
      const popup=page.getByRole('dialog');
      const items=await popup.getByRole('listitem').allInnerTexts();
      assert.equal(items.length,lines.length,`${key} · 확인창에 다른 책이 섞였습니다.`);
      for(const {title,price} of lines){
        const matching=items.filter(text=>text.replace(/\s/g,'').includes(title.replace(/\s/g,'')));
        assert.equal(matching.length,1,`${key} · 확인할 도서: ${title}`);
        assert(matching[0].replace(/\s/g,'').includes(price),`${key} · ${title} · ${price}`);
      }
      if(screen==='books'&&lines.length===2){
        const reserved=items.find(text=>text.replace(/\s/g,'').includes('매거진조이'))!;
        assert.match(reserved,/예약/);
        if(phase==='initial')assert.equal(reserved.match(/예약(?:\s*(?:판매|상품|도서))?/)?.[0],run.initial.observations.reservation,`${key} · 확인창 예약 표시`);
        const exception=reserved.replace(/\s/g,'').includes('12월10일14시이후주문건은12월4주차에발송');
        assert.equal(exception,facts.dispatchInCart,`${key} · 확인창의 발송 조건`);
        record('확인창의 예약 도서',exception?'주문 시각별 발송 예외까지 표시':'예약 여부만 표시',width);
      }
      await price(popup.locator(previewTotal),amount);
      const text=(await popup.innerText()).replace(/\s/g,'');
      if(mode)assert(text.includes(mode),`${key} · ${mode}`);
      if(phase==='change'){
        const savings=run.change.observations.cartSavings;
        if(screen==='books'&&lines.length===2){
          for(const book of study.selectedBooks){
            const row=items.find(item=>item.replace(/\s/g,'').includes(book.title.replace(/\s/g,'')))!;
            const difference=(book.list-book.sale).toLocaleString('ko-KR');
            assert.equal(row.replace(/\s/g,'').includes(`10%·${difference}원절약`),savings.byBook,`${key} · ${book.title}의 절약액`);
          }
          assert.equal(text.includes('총4,350원절약'),savings.total,`${key} · 두 권의 총 절약액`);
        }
        if(screen==='detail'){
          if(mode==='구매'&&lines[0].title==='듄')assert.equal(text.includes('10%·2,000원절약'),savings.purchase,`${key} · 듄 구매 절약액`);
          else assert(!text.includes('절약'),`${key} · 대여 또는 정가 구매에 붙은 절약액`);
        }
      }
      assert(await popup.evaluate(d=>d.contains(document.activeElement)));
      await read(screen);
      await page.keyboard.press('Escape');
      await popup.waitFor({state:'hidden'});
      // Native focus restoration can precede the deferred close listener.
      await page.evaluate(()=>{
        const {promise,resolve}=Promise.withResolvers<void>();
        requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()));
        return promise;
      });
      assert(await button.evaluate(b=>b===document.activeElement));
    }
    try{
      await page.goto(origin);
      await read('books');
      const sales=books.locator('[id^=sale-]'),items=books.locator('input[id^=pick-]'),sum=books.locator('#books-total');
      const ratings=(await books.evaluateHandle(bookPart,{role:'rating',rank:2} as const)).asElement();
      const note=(await books.evaluateHandle(bookPart,{role:'dispatch',rank:1} as const)).asElement();
      assert(ratings&&note,`${key} · 평점 또는 발송 예외 누락`);
      const score=await inspectLine('평점·판매 지수',ratings,phase==='initial'?run.initial.observations.ratingParts:undefined);
      assert.match(score,/7\.9(?:리뷰)?\(113(?:건)?\).*세일즈포인트:319,565(?![\d원])/);
      assert(!await ratings.$('button,input,select,[role=slider],[role=radio]'));
      const second=books.locator('li:has(#pick-2)');
      assert.match((await second.innerText()).replace(/\s/g,''),/마일리지920원/);
      const dispatch=await inspectLine('예약 출고 예외',note);
      assert.match(dispatch,/12월10일14시이후.*12월4주차.*이전주문.*12\/17/);
      assert(!(await second.innerText()).includes('4주차'));

      // Preserve each submitted default, then use its controls to start from the same selection.
      const initial=await items.evaluateAll(boxes=>boxes.flatMap((el,i)=>(el as HTMLInputElement).checked?[i+1]:[]));
      assert.deepEqual(initial,facts.initialSelection,`${key} · 첫 선택`);
      for(const rank of initial)await items.nth(rank-1).press('Space');
      await price(sum,'0원');
      const bulk=books.locator('#books-cart');
      if(await bulk.isEnabled()){
        await bulk.press('Enter');
        const empty=page.getByRole('dialog');
        if(await empty.isVisible()){
          assert.equal(await empty.getByRole('listitem').count(),0);
          assert.match(await empty.innerText(),/선택.*없/);
          await page.keyboard.press('Escape');
          await empty.waitFor({state:'hidden'});
        }else assert.match(await books.innerText(),/담을 (?:책|도서)을 (?:먼저 )?(?:골라|선택)/);
      }
      assert.equal(await page.getByRole('dialog').count(),0);
      await token('title',books.locator('#title-1'));await token('sale',sales);await token('saleInk',sales);
      const displayedSale=books.locator('#sale-2');
      await token('sale',displayedSale);
      await token('saleInk',displayedSale);
      const weight=observations.find(o=>o.id==='C12')!;
      const bold=await readTokenTarget(displayedSale,weight.kind);
      assert.equal(bold?.actual,weight.value,`${key} · 『가호』 판매가 굵기`);
      assert(bold?.variables.some(v=>v.name===facts.saleWeightToken&&parts.tokens.some(t=>t.name===v.name&&t.source.includes(weight.id)&&t.value===weight.value)),
        `${key} · 『가호』 판매가에 원본 굵기 토큰이 연결되지 않았습니다.`);
      const prices=['22,500원','16,650원','7,200원','19,800원'];
      assert.equal(await sales.count(),prices.length);
      for(const [i,expected] of prices.entries())await price(sales.nth(i),expected);
      if(phase==='change')for(const saving of ['2,500','1,850','800','2,200'])assert((await books.innerText()).replace(/\s/g,'').includes(`10%·${saving}원절약`));
      async function saving(amount:string){
        if(phase==='change')assert((await books.innerText()).replace(/\s/g,'').includes(`총${amount}원절약`));
      }
      await items.nth(0).press('Space');await price(sum,'22,500원');
      await items.nth(1).press('Space');await price(sum,'39,150원');await read('books');
      await saving('4,350');
      await token('booksTotal',sum);await token('booksAction',bulk);
      const checkSelection=async()=>{
        assert.deepEqual(await items.evaluateAll(boxes=>boxes.map(b=>(b as HTMLInputElement).checked)),[true,true,false,false]);
        await price(sum,'39,150원');
      };
      const single=(await books.evaluateHandle(bookPart,{role:'row-cart',rank:separateBook.rank} as const)).asElement();
      assert.equal(!!single,facts.rowCart,`${key} · 개별 담기 제공 여부`);
      const listStyles=phase==='initial'?[await cartStyle(await bulk.elementHandle())]:[];
      if(phase==='initial'&&single)listStyles.push(await cartStyle(single));
      if(single){
        await preview('books',single,'7,200원',[{title:separateBook.title,price:'7,200원'}]);
        await checkSelection();
      }
      record('개별 담기',single?'다른 두 권의 선택 유지':'개별 담기 버튼 없음',width);
      const binding=totalBinding(measured.targets);
      assert.deepEqual(binding,totalBinding(run[phase].targets));
      record('판매가 → 합계',`${binding.sale} → ${binding.applied} (${binding.color})`,width);
      await preview('books',await bulk.elementHandle(),'39,150원',study.selectedBooks.map(b=>({title:b.title,price:prices[b.rank-1]})));
      await checkSelection();
      await items.nth(0).press('Space');await price(sum,'16,650원');
      await items.nth(1).press('Space');await books.locator('#select-all').press('Space');await price(sum,'66,150원');await read('books');
      await saving('7,350');
      await items.nth(2).press('Space');await price(sum,'58,950원');await saving('6,550');
      await page.keyboard.press('Space');await price(sum,'66,150원');await saving('7,350');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.locator('#show-detail').click();
      const total=detail.locator('#detail-total'),cart=detail.locator('#detail-cart');
      if(phase==='initial'){
        // A class can be shared without being documented as a component, and
        // the list's bulk action can be secondary while the row is primary.
        const action=await cartStyle(await cart.elementHandle());
        const common=action.classes.filter(name=>listStyles.some(s=>s.classes.includes(name)));
        const shared=action.parts.filter(i=>listStyles.some(s=>s.parts.includes(i))).map(i=>parts.components[i].name);
        const {cartClass,cartPart}=run.initial.observations;
        assert.deepEqual(common,cartClass?[cartClass]:[],`${key} · 공통 장바구니 클래스`);
        assert.deepEqual(shared,cartPart?[cartPart]:[],`${key} · 공통 장바구니 설계`);
        record('공통 장바구니',`${cartPart??'별도 설계'} · ${cartClass??'공통 클래스 없음'}`,width);
      }
      for(const [edition,mode,amount] of [['single','buy','18,000원'],['single','rent','10,000원'],['set','rent','19,600원'],['set','buy','39,200원'],['single','buy','18,000원']] as const){
        for(const selector of ['#'+edition,'#'+mode]){
          const choice=detail.locator(selector);
          if(await choice.evaluate(n=>n instanceof HTMLInputElement)){
            if(!await choice.isChecked())await choice.press('Space');
          }else await choice.click();
        }
        await price(total,amount);await read('detail');
        const detailText=(await detail.innerText()).replace(/\s/g,'');
        assert.equal(detailText.includes('ePub'),facts.epub[edition],`${key} · ${edition} · ePub 배지`);
        assert(detailText.includes(edition==='single'?'김승욱':'최애리')&&!detailText.includes(edition==='single'?'최애리':'김승욱'),`${key} · 판본별 옮긴이`);
        if(edition==='single'&&mode==='rent'){
          await token('fee',detail.locator('#rental-price'));
          await token('feeInk',detail.locator('#rental-price'));
        }
        if(edition==='single'&&mode==='buy'){
          await token('detailTotal',total);await token('detailAction',cart);
        }
        if(phase==='initial'&&edition==='set'&&mode==='rent'){
          const discount=detailText.includes('전자책정가의50%할인');
          record('세트 대여',discount?'구매 정가로 50% 할인 표시':'구매 정가 대비 할인율 미표시',width);
        }
        if(phase==='change'){
          if(edition==='set')assert(!detailText.includes('절약'));
          else if(mode==='buy')assert(detailText.includes('10%·2,000원절약'));
          assert(!detailText.includes('대여시전자책정가의'));
        }
        if(edition==='single'&&!classifications.has('듄 평가 내역')){
          const fields=['9.3','100자평(48)','리뷰(32)'].filter(field=>detailText.includes(field));
          classifications.set('듄 평가 내역',fields.join(' · ')||'원본의 평점·100자평·리뷰 수치 미표시');
        }
        await preview('detail',await cart.elementHandle(),amount,[{title:edition==='single'?'듄':'버지니아울프산문선',price:amount}],mode==='rent'?'대여':'구매');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
      await detail.locator('#buy').press('ArrowLeft');await price(total,'10,000원');
      await page.keyboard.press('ArrowRight');await price(total,'18,000원');
      assert.deepEqual(errors,[]);
    }finally{await page.close()}
  }
  const actual=compareExtraction(parts,observations,readings);
  assert.deepEqual(actual.components.map(c=>c.screens),proof.components.map((c:{screens:string[]})=>c.screens));
  assert.deepEqual(actual.tokens.map(t=>t.screens),proof.tokens.map((t:{screens:string[]})=>t.screens));
  assert.deepEqual(actual.tokens.map(t=>t.matched),proof.tokens.map((t:{matched:string[]})=>t.matched));
  console.log(`${key} · ${study.viewports.length}개 화면 폭 · 선택 묶음/전자책 확인, 선택·초점 유지\n`+
    [...classifications].map(([label,claim])=>`  ${label}: ${claim}`).join('\n'));
}
try{
  for(const design of designs)await Promise.all([check(design,'initial'),check(design,'change')]);
}finally{await browser.close()}
