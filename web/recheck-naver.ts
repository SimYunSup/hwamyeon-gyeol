import assert from 'node:assert/strict';
import type {Page} from 'playwright';
import type {CheckResult} from './recheck.ts';
import type {ScreenModel} from './cases/models.ts';

const step=(action:string,result:string)=>({action,result});

async function widgets(page:Page,model:ScreenModel):Promise<CheckResult>{
  const steps:CheckResult['steps']=[];
  const press=page.locator(model==='sol'?'gyol-naverwidgets .press-grid':'gyol-naver-news .press');
  const news=page.locator(model==='sol'?'gyol-naverwidgets .news':'gyol-naver-news');
  const shop=page.locator(model==='sol'?'gyol-naverwidgets .shop':'gyol-naver-live');
  const board=page.locator(model==='sol'?'gyol-naverwidgets .widgets':'gyol-naver-board');
  const first=press.getByRole('link').first();
  const initial=await first.getAttribute('href');
  assert(initial?.startsWith('https://newsstand.naver.com/'),'처음 언론사의 원본 주소가 없습니다.');
  const shopLink=shop.locator('a.feature');
  const shoppingBefore=await shopLink.getAttribute('href');
  assert(shoppingBefore?.startsWith('https://'),'대표 쇼핑라이브 목적지가 없습니다.');
  const shopSelection=model==='sol'?shop.locator('.shows [role=radio][aria-checked=true]'):shop.locator('.shows button[aria-pressed=true]');
  const showBefore=await shopSelection.first().getAttribute('aria-label')??await shopSelection.first().getAttribute('title');
  assert(showBefore,'선택된 쇼핑라이브 방송이 없습니다.');
  const boardTrack=model==='sol'?board.locator('.vibe-grid gyol-naver-sol-story a').first():board.locator('gyol-naver-track a').first();
  const trackBefore=await boardTrack.getAttribute('href');
  assert(trackBefore?.startsWith('https://'),'위젯의 재생 목적지가 없습니다.');
  const next=news.getByRole('button',{name:'언론사 다음 페이지'});
  await next.press('Enter');
  const changed=await press.getByRole('link').first().getAttribute('href');
  assert(changed?.startsWith('https://newsstand.naver.com/')&&changed!==initial,'다음 언론사 묶음으로 바뀌지 않았습니다.');
  assert.equal(await shopLink.getAttribute('href'),shoppingBefore,'언론사를 넘길 때 쇼핑라이브가 바뀌었습니다.');
  assert.equal(await shopSelection.first().getAttribute('aria-label')??await shopSelection.first().getAttribute('title'),showBefore,'쇼핑라이브의 선택 방송이 바뀌었습니다.');
  assert.equal(await boardTrack.getAttribute('href'),trackBefore,'위젯의 재생 항목이 바뀌었습니다.');
  steps.push(step('언론사 다음 페이지를 Enter로 넘김','첫 언론사 원본 링크가 달라졌고 쇼핑라이브 대표 링크·선택 방송과 위젯 재생 목적지는 그대로입니다.'));
  await news.getByRole('button',{name:'언론사 이전 페이지'}).click();
  assert.equal(await first.getAttribute('href'),initial,'이전 언론사 목록이 복원되지 않았습니다.');
  steps.push(step('언론사 이전 페이지를 누름','처음 언론사의 원본 링크가 복원됩니다.'));
  if(model==='sol'){
    const list=news.getByRole('radio',{name:'리스트형'});
    await list.click();
    assert.equal(await press.getByRole('img').count(),0,'리스트형에 로고가 남아 있습니다.');
    assert.equal(await first.getAttribute('href'),initial);
    await list.press('ArrowRight');
    const thumbnails=news.getByRole('radio',{name:'썸네일형'});
    assert.equal(await thumbnails.getAttribute('aria-checked'),'true');
    assert(await thumbnails.evaluate(el=>el.matches(':focus')),'보기 방식을 바꾼 뒤 키보드 초점이 선택 항목으로 이동하지 않았습니다.');
    assert((await press.getByRole('img').count())>0,'썸네일형의 로고가 복원되지 않았습니다.');
    steps.push(step('리스트형을 고르고 오른쪽 방향키로 썸네일형 복귀','언론사 이름만 보였다가 로고가 복원되며 선택 방식에 키보드 초점이 놓입니다.'));
    const boardNext=board.getByRole('button',{name:'위젯 다음 페이지'});
    await boardNext.click();
    const dictionary=board.getByRole('link',{name:/영어사전/});
    assert.equal(await dictionary.getAttribute('href'),'https://en.dict.naver.com/#/mini/main');
    await board.getByRole('button',{name:'위젯 이전 페이지'}).click();
    assert.equal(await board.getByRole('heading',{name:'캘린더'}).count(),1);
    steps.push(step('위젯 두 번째 페이지를 열고 다시 돌아옴','영어사전 원본 목적지를 읽고 캘린더 페이지가 복원됩니다.'));
  }else{
    const list=news.getByRole('button',{name:'리스트형'});
    await list.click();
    assert.equal(await press.getByRole('img').count(),0,'리스트형에 로고가 남아 있습니다.');
    assert.equal(await first.getAttribute('href'),initial);
    const thumbnails=news.getByRole('button',{name:'썸네일형'});
    await thumbnails.click();
    assert.equal(await thumbnails.getAttribute('aria-pressed'),'true');
    assert(await thumbnails.evaluate(el=>el.matches(':focus')),'썸네일형으로 돌아온 뒤 선택 버튼에 초점이 없습니다.');
    assert((await press.getByRole('img').count())>0,'썸네일형의 로고가 복원되지 않았습니다.');
    steps.push(step('리스트형을 고르고 썸네일형 복귀','언론사 이름만 보였다가 로고가 복원되며 선택 버튼에 초점이 놓입니다.'));
    const carousel=board.locator('gyol-naver-carousel');
    await carousel.getByRole('button',{name:'다음 페이지'}).click();
    assert.equal(await board.getByRole('link',{name:'영어사전'}).getAttribute('href'),'https://en.dict.naver.com/#/mini/main');
    await carousel.getByRole('button',{name:'이전 페이지'}).click();
    assert.equal(await board.getByRole('heading',{name:'캘린더'}).count(),1);
    steps.push(step('위젯 두 번째 페이지를 열고 다시 돌아옴','영어사전 원본 목적지를 읽고 캘린더 페이지가 복원됩니다.'));
  }
  return {summary:'언론사 목록을 넘겨도 쇼핑라이브와 위젯 내용은 유지되고, 되돌리면 처음 목록이 복원됩니다.',steps};
}

async function services(page:Page,model:ScreenModel):Promise<CheckResult>{
  const steps:CheckResult['steps']=[];
  const letters=page.getByRole('region',{name:model==='sol'?/^ㅅ\s+13$/:/^ㅅ$/});
  const letter=letters.getByRole('link',{name:'사전',exact:true});
  const original=await letter.getAttribute('href');
  assert.equal(original,'https://dict.naver.com/');
  const switcher=page.getByRole(model==='sol'?'radiogroup':'group',{name:'서비스 분류'});
  const topic=model==='sol'?switcher.getByRole('radio',{name:'주제별'}):switcher.getByRole('button',{name:'주제별'});
  const alphabetical=model==='sol'?switcher.getByRole('radio',{name:'가나다순'}):switcher.getByRole('button',{name:'가나다순'});
  await topic.click();
  const topics=page.getByRole('region',{name:model==='sol'?/^사전∙지식\s+14$/:/^사전∙지식$/});
  const same=topics.getByRole('link',{name:'사전',exact:true});
  assert.equal(await same.getAttribute('href'),original,'주제별 사전이 다른 서비스로 향합니다.');
  assert.equal(await topics.getByRole('link',{name:'국어사전',exact:true}).getAttribute('href'),'https://ko.dict.naver.com/');
  assert.equal(await letters.count(),0,'가나다순 목록이 주제별과 함께 남았습니다.');
  steps.push(step('가나다순에서 주제별로 변경','사전은 두 보기에서 같은 https://dict.naver.com/으로 연결되고, 국어사전은 별도 목적지입니다.'));
  if(model==='sol')await topic.press('ArrowLeft');
  else await alphabetical.click();
  assert.equal(await letter.getAttribute('href'),original,'가나다순 사전 링크가 복원되지 않았습니다.');
  assert.equal(await topics.count(),0);
  assert.equal(await alphabetical.getAttribute(model==='sol'?'aria-checked':'aria-pressed'),'true');
  steps.push(step(model==='sol'?'왼쪽 방향키로 가나다순 복귀':'가나다순을 다시 선택','ㅅ 묶음의 사전과 가나다순 선택 상태가 복원됩니다.'));
  if(model==='sol'){
    const trigger=page.getByRole('button',{name:'서비스 더보기'});
    await trigger.click();
    const search=page.getByRole('searchbox',{name:'서비스 검색'});
    await search.fill('사진');
    assert.equal(await page.getByText('일치하는 서비스가 없습니다.',{exact:true}).count(),1);
    await search.fill('사전');
    const result=page.getByRole('list',{name:'서비스 검색 결과'}).getByRole('link',{name:'사전',exact:true});
    assert.equal(await result.getAttribute('href'),original);
    await search.press('ArrowDown');
    assert(await result.evaluate(el=>el.matches(':focus')),'검색 결과에 키보드 초점이 이동하지 않았습니다.');
    await page.keyboard.press('Escape');
    assert(await trigger.evaluate(el=>el.matches(':focus')),'검색을 닫은 뒤 더보기 버튼으로 초점이 돌아오지 않았습니다.');
    steps.push(step('서비스 더보기에서 사진과 사전을 검색한 뒤 Escape','사진은 결과가 없고 사전은 같은 원본 주소입니다. 방향키로 결과에 초점을 옮기고 닫으면 더보기 버튼에 초점이 복원됩니다.'));
  }
  return {summary:'가나다순과 주제별의 사전은 같은 원본으로 향하며, 분류를 되돌리면 목록과 선택 상태가 복원됩니다.',steps};
}

async function fonts(page:Page):Promise<CheckResult>{
  const root=page.locator('gyol-naverfonts');
  const cards=root.locator('article.font-card');
  assert.equal(await cards.count(),3);
  const family=await cards.locator('h3').allInnerTexts();
  assert.equal(new Set(family).size,3);
  const destinations=await cards.locator('.actions a').evaluateAll(links=>links.map(a=>({text:a.textContent?.trim(),url:(a as HTMLAnchorElement).href})));
  const downloads=destinations.filter(a=>a.text?.includes('↓'));
  assert.equal(downloads.length,3);
  assert.equal(new Set(downloads.map(a=>a.url)).size,3);
  assert(downloads.every(a=>a.url.startsWith('https://hangeul.naver.com/hangeul_static/webfont/zips/')&&a.url.endsWith('.zip')));
  const license=root.locator('.license');
  assert.equal(await license.locator('p').count(),8);
  assert.equal(await license.getByRole('link').first().getAttribute('href'),'https://help.naver.com/service/30016/contents/18088');
  const navigation=root.getByRole('navigation',{name:'네이버 서비스 탐색'});
  const menu=navigation.locator('details');
  await menu.locator('summary').click();
  assert.equal(await menu.getAttribute('open'),'');
  assert((await menu.getByRole('link').count())>1);
  const sub=await menu.getByRole('link').first().getAttribute('href');
  assert(sub?.startsWith('https://'));
  await menu.locator('summary').click();
  assert.equal(await menu.getAttribute('open'),null);
  return {summary:'세 글꼴 계열의 서로 다른 ZIP 배포처와 사용 조건, 펼쳐지는 하위 목적지를 확인했습니다.',steps:[step('글꼴 카드와 저작권 안내를 읽음','서로 다른 세 ZIP 목적지, 여덟 안내 문단과 라이선스 원문 링크를 확인한 정적 관찰입니다. 파일은 받지 않았습니다.'),step('상단 하위 메뉴를 열고 닫음','하위 목적지가 나타났다가 접히며 외부 링크는 열지 않았습니다.')]};
}

async function help(page:Page):Promise<CheckResult>{
  const root=page.locator('gyol-naverhelp');
  const steps:CheckResult['steps']=[];
  const form=root.getByRole('search');
  assert.equal(await form.getAttribute('action'),'https://help.naver.com/search/searchAll.help');
  assert.equal(await form.locator('input').getAttribute('name'),'searchText');
  const categories=root.getByRole('group',{name:'도움말 주제'});
  const first=root.locator('gyol-naver-extra-disclosure').first();
  const firstQuestion=await first.getByRole('button').innerText();
  await first.getByRole('button').click();
  assert.equal(await first.getByRole('button').getAttribute('aria-expanded'),'true');
  const detail=await first.getByRole('link',{name:/도움말 자세히 보기/}).getAttribute('href');
  assert(detail?.startsWith('https://help.naver.com/service/'));
  assert((await first.locator('.answer').innerText()).length>10);
  await first.getByRole('button').click();
  assert.equal(await first.getByRole('link').count(),0);
  steps.push(step('첫 공개 도움말을 펼쳐 읽고 접음','질문에 붙은 답변과 별도의 원문 도움말 목적지가 나타났다가 닫힙니다.'));
  const secondCategory=categories.getByRole('button').nth(1);
  await secondCategory.click();
  assert.equal(await secondCategory.getAttribute('aria-pressed'),'true');
  assert.notEqual(await root.locator('gyol-naver-extra-disclosure').first().getByRole('button').innerText(),firstQuestion);
  await categories.getByRole('button').first().click();
  assert.equal(await first.getByRole('button').innerText(),firstQuestion);
  steps.push(step('다른 도움말 주제를 선택하고 복귀','질문이 바뀌고 첫 주제를 다시 고르면 원래 질문이 복원됩니다.'));
  const services=root.locator('.services');
  const initial=await services.getByRole('link').count();
  assert.equal(initial,18);
  const serviceLinks=await services.getByRole('link').evaluateAll(links=>links.map(a=>(a as HTMLAnchorElement).href));
  assert(new Set(serviceLinks).size>1&&serviceLinks.every(url=>url.startsWith('https://')));
  await root.getByRole('button',{name:'서비스 전체보기'}).click();
  assert((await services.getByRole('link').count())>initial);
  await root.getByRole('button',{name:'서비스 접기'}).click();
  assert.equal(await services.getByRole('link').count(),initial);
  assert.equal(await root.locator('gyol-naver-extra-resource').count(),3);
  steps.push(step('서비스 바로가기를 펼쳤다가 접음','서로 다른 서비스 목적지가 추가되고 처음 18개 링크로 복원됩니다. 검색 경로와 세 문의 수단은 별도로 표시됩니다.'));
  return {summary:'도움말 주제·서비스 바로가기·검색·문의는 각각 구분되며 공개 답변은 펼쳤다가 복원됩니다.',steps};
}

async function access(page:Page):Promise<CheckResult>{
  const root=page.locator('gyol-naveraccess');
  const steps:CheckResult['steps']=[];
  const hero=root.locator('.hero');
  const headline=await hero.getByRole('heading',{level:1}).innerText();
  const counter=hero.locator('.page');
  const initial=await counter.innerText();
  await hero.getByRole('button',{name:'다음 배너'}).click();
  assert.notEqual(await hero.getByRole('heading',{level:1}).innerText(),headline);
  assert.notEqual(await counter.innerText(),initial);
  await hero.getByRole('button',{name:'이전 배너'}).click();
  assert.equal(await hero.getByRole('heading',{level:1}).innerText(),headline);
  steps.push(step('소개 배너 다음과 이전을 누름','제목과 페이지 번호가 바뀌고 처음 제목으로 복원됩니다.'));
  const disclosure=root.locator('gyol-naver-extra-disclosure').first();
  const title=await disclosure.getByRole('button').innerText();
  assert.equal(await disclosure.getByRole('button').getAttribute('aria-expanded'),'true');
  assert((await disclosure.locator('.answer').innerText()).length>10);
  await disclosure.getByRole('button').click();
  assert.equal(await disclosure.locator('.answer').count(),0);
  await disclosure.getByRole('button').click();
  assert.equal(await disclosure.getByRole('button').innerText(),title);
  steps.push(step('검색 기능 설명을 접고 다시 엶','같은 기능 설명이 복원됩니다.'));
  const custom=root.locator('.custom-card');
  const feature=await custom.getByRole('heading').innerText();
  await root.getByRole('button',{name:'맞춤 기능 다음 배너'}).click();
  assert.notEqual(await custom.getByRole('heading').innerText(),feature);
  await root.getByRole('button',{name:'맞춤 기능 이전 배너'}).click();
  assert.equal(await custom.getByRole('heading').innerText(),feature);
  steps.push(step('맞춤 기능을 넘기고 돌아옴','기능 제목이 바뀌었다가 복원됩니다.'));
  const assistance=root.locator('article.assistance');
  assert.equal(await assistance.count(),3);
  assert.equal(await assistance.getByRole('link').count(),1);
  assert.equal(await assistance.getByRole('link').first().getAttribute('href'),'https://help.naver.com/service/30032/category/bookmark');
  steps.push(step('지원 카드의 목적지를 확인함','세 지원 카드 중 접근성 고객센터만 이동 링크인 정적 관찰입니다. 링크를 열지 않았습니다.'));
  return {summary:'접근성 기능 설명과 두 배너의 수동 이동·복원, 지원 카드의 실제 이동 경로를 확인했습니다.',steps};
}

export async function checkNaver(page:Page,id:string,model:ScreenModel):Promise<CheckResult>{
  if(id==='naverwidgets'&&(model==='astra'||model==='sol'))return widgets(page,model);
  if(id==='naverservices'&&(model==='astra'||model==='sol'))return services(page,model);
  if(model==='sol'){
    if(id==='naverfonts')return fonts(page);
    if(id==='naverhelp')return help(page);
    if(id==='naveraccess')return access(page);
  }
  assert.fail(`확인 대상이 아닙니다: ${id}/${model}`);
}
