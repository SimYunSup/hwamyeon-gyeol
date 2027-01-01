import assert from 'node:assert/strict';
import type {Page,Locator} from 'playwright';
import type {CheckResult} from './recheck.ts';
import type {ScreenModel} from './cases/models.ts';

const projectLinks=[
  ['KOIN','Team Lead · Android Developer','https://github.com/BCSDLab/KOIN_ANDROID'],
  ['Koreatech Board','Developer','https://github.com/kongwoojin/koreatech-board-android'],
  ['Local Balance Trip','Android Developer','https://github.com/HD-GZ/LOCAL_BALANCE_TRIP_ANDROID'],
  ['LineageOS for EF65S','Device Maintainer','https://github.com/sky-vega-dev-team'],
  ['gobuild','Developer','https://github.com/kongwoojin/gobuild'],
] as const;
const contributions=[
  ['Tailscale Android','719','피어 목록 내비게이션 바 inset 수정','tailscale/tailscale-android'],
  ['Tempus','887','뒤로가기 처리 개선','eddyizm/tempus'],
  ['Tempus','817','장르 검색 오류 수정','eddyizm/tempus'],
  ['Tempus','97','한국어 번역 보완','eddyizm/tempus'],
  ['NEIS API','12','학사 일정 조회 오류 수정','agemor/neis-api'],
] as const;
const clean=(value:string)=>value.replace(/\s+/g,' ').trim();
async function text(locator:Locator){return clean(await locator.innerText())}
async function link(locator:Locator,href:string){assert.equal(await locator.getAttribute('href'),href);assert(await locator.isVisible())}

async function gallery(screen:Locator,model:ScreenModel,name:string,titles:readonly string[],steps:CheckResult['steps']){
  const figure=screen.getByRole('figure',{name:`${name} 앱 화면`,exact:true});
  const prev=figure.getByRole('button',{name:`${name} 이전 이미지`});
  const next=figure.getByRole('button',{name:`${name} 다음 이미지`});
  async function reading(index:number){
    const title=titles[index];
    const img=model==='astra'?figure.locator('img[data-current]'):figure.locator('img');
    const alt=`${name} 화면 ${index+1} · ${title}`;
    assert.equal(await img.getAttribute('alt'),alt);
    const src=await img.getAttribute('src');
    assert(src?.startsWith('/study-media/')||src?.startsWith('data:image/'),`${name}: 실제 화면 이미지가 없습니다.`);
    assert(await img.evaluate(async node=>{const picture=node as HTMLImageElement;await picture.decode();return picture.naturalWidth>0}));
    if(model==='sol'){
      assert.equal(await text(figure.getByRole('status')),`${title}, ${index+1} / 3`);
      assert.equal(await text(figure.locator('.count')),`${index+1} / 3`);
    }else assert.equal((await text(figure.locator('figcaption span'))).replace(/\s/g,''),`${title}${index+1}/3`.replace(/\s/g,''));
    return src;
  }
  const home=await reading(0);
  await next.click();
  const second=await reading(1);
  assert.notEqual(second,home);
  steps.push({action:`${name} 다음 이미지 클릭`,result:`홈 1 / 3 → ${titles[1]} 2 / 3; 표시 이미지도 변경`});
  await next.click();
  const third=await reading(2);
  assert(new Set([home,second,third]).size===3);
  steps.push({action:`${name} 다음 이미지 다시 클릭`,result:`${titles[2]} 3 / 3; 세 이미지가 각각 다름`});
  await prev.click();
  assert.equal(await reading(1),second);
  await prev.click();
  assert.equal(await reading(0),home);
  steps.push({action:`${name} 이전 이미지 두 번 클릭`,result:'홈 1 / 3 및 처음 이미지로 복귀'});
  return async()=>assert.equal(await reading(0),home);
}

async function projects(screen:Locator,model:ScreenModel):Promise<CheckResult>{
  const steps:CheckResult['steps']=[];
  const stable=await gallery(screen,model,'Koreatech Board',['홈','공지 목록','공지 상세'],steps);
  // The second carousel must remain unchanged while the first advances.
  const koin=screen.getByRole('figure',{name:'KOIN 앱 화면',exact:true});
  const koinImage=()=>model==='astra'?koin.locator('img[data-current]'):koin.locator('img');
  async function koinReading(index:number,title:string){
    const image=koinImage();
    assert.equal(await image.getAttribute('alt'),`KOIN 화면 ${index} · ${title}`);
    const label=model==='astra'?await text(koin.locator('figcaption span')):await text(koin.getByRole('status'));
    assert.equal(label.replace(/\s/g,''),`${title}${model==='sol'?',':''}${index}/3`.replace(/\s/g,''));
    assert(await image.evaluate(async node=>{const picture=node as HTMLImageElement;await picture.decode();return picture.naturalWidth>0}));
    return image.getAttribute('src');
  }
  const koinNext=koin.getByRole('button',{name:'KOIN 다음 이미지'});
  const koinPrev=koin.getByRole('button',{name:'KOIN 이전 이미지'});
  const home=await koinReading(1,'홈');
  await koinNext.click();
  const second=await koinReading(2,'전체 서비스');
  assert.notEqual(second,home);
  await stable();
  steps.push({action:'KOIN 다음 이미지 클릭 후 Koreatech Board 확인',result:'KOIN은 전체 서비스 2 / 3, Koreatech Board는 홈 1 / 3 유지'});
  await koinNext.click();
  const third=await koinReading(3,'학교 게시판');
  assert(new Set([home,second,third]).size===3);
  await stable();
  steps.push({action:'KOIN 다음 이미지 다시 클릭',result:'학교 게시판 3 / 3; Koreatech Board는 홈 유지'});
  await koinPrev.click();
  assert.equal(await koinReading(2,'전체 서비스'),second);
  await koinPrev.click();
  assert.equal(await koinReading(1,'홈'),home);
  steps.push({action:'KOIN 이전 이미지 두 번 클릭',result:'전체 서비스 경유 후 홈 1 / 3 및 처음 이미지로 복귀'});
  const cards=model==='astra'?screen.locator('gyol-kongjak-card'):screen.locator('.feature,.project-row');
  assert.equal(await cards.count(),5);
  for(const [index,[name,role,url]] of projectLinks.entries()){
    const card=cards.nth(index);
    assert((await text(card.locator(model==='astra'?'h3':index<2?'h2':'h3'))).startsWith(name));
    if(model==='astra')assert((await text(card.locator('.role'))).includes(role));
    else assert(await card.getByText(role,{exact:true}).isVisible());
    await link(card.getByRole('link',{name:new RegExp(`${name}.*GitHub`)}),url);
  }
  steps.push({action:'정적 관찰: 프로젝트 5건의 역할·저장소 연결',result:'KOIN, Koreatech Board, Local Balance Trip, LineageOS for EF65S, gobuild의 역할과 각 GitHub 주소 확인'});
  return {summary:'두 앱 화면이 독립적으로 전환·복귀하며, 다섯 프로젝트의 역할과 저장소 링크가 서로 맞습니다.',steps};
}

async function portfolio(screen:Locator,model:ScreenModel):Promise<CheckResult>{
  const steps:CheckResult['steps']=[];
  const rows=screen.locator(model==='astra'?'gyol-kongjak-timeline li':'gyol-kongjak-sol-timeline li');
  assert.equal(await rows.count(),6);
  for(const [index,role,team,url] of [
    [0,'Android Developer','Local Balance Trip',''],
    [1,'KOIN Team Lead','BCSD Lab','https://bcsdlab.com/'],
    [2,model==='astra'?'Android Education Lead':'Android Track Lead','BCSD Lab','https://bcsdlab.com/'],
    [3,model==='astra'?'Android Track Lead':'Android Education Lead','BCSD Lab','https://bcsdlab.com/'],
    [4,'KOIN Android Developer','BCSD Lab','https://bcsdlab.com/'],
    [5,'Vega Pop-Up Note Maintainer','SKY VEGA DEV TEAM',''],
  ] as const){
    const row=rows.nth(index);
    assert(await row.getByText(role,{exact:true}).isVisible());
    if(url)await link(row.getByRole('link',{name:/BCSD Lab/}),url);
    else {assert((await text(row)).includes(team));assert.equal(await row.getByRole('link').count(),0)}
  }
  steps.push({action:'정적 관찰: 활동 이력',result:'여섯 역할·소속을 대조하고 BCSD Lab 활동 네 건의 소속 링크 확인'});
  const groups=screen.locator(model==='astra'?'gyol-kongjak-contributions section':'.repo-group');
  assert.equal(await groups.count(),3);
  for(const [index,repo] of ['Tailscale Android','Tempus','NEIS API'].entries())
    assert.equal(await text(groups.nth(index).getByRole('heading',{name:repo,exact:true})),repo);
  for(const [repo,number,description,path] of contributions){
    const group=groups.nth(['Tailscale Android','Tempus','NEIS API'].indexOf(repo));
    const anchor=group.getByRole('link',{name:new RegExp(description)});
    assert((await text(anchor)).includes(`#${number}`));
    await link(anchor,`https://github.com/${path}/pull/${number}`);
  }
  assert.equal(await groups.nth(1).getByRole('link').count(),3);
  steps.push({action:'정적 관찰: 오픈소스 기여',result:'Tailscale Android #719, Tempus #887·#817·#97, NEIS API #12의 설명·저장소·변경 요청 주소 확인'});
  return {summary:'활동 이력 여섯 건과 저장소별 기여 다섯 건의 화면 표시 및 실제 목적지 주소가 일치합니다.',steps};
}

async function skills(screen:Locator):Promise<CheckResult>{
  const names=['Kotlin','Jetpack Compose','Java','Room','Retrofit','MVI','Clean Architecture','Coroutines','Maestro','GitHub Actions','Go','Python','FastAPI','Linux','Git'];
  const badges=screen.locator('.list li gyol-kongjak-tech');
  assert.deepEqual((await badges.allInnerTexts()).map(clean),names);
  assert.equal(await screen.getByRole('button').count(),1);
  const bridge=screen.locator('.bridge');
  await link(bridge.getByRole('link',{name:/프로젝트/}),'https://kongjak.dev/#projects');
  await link(bridge.getByRole('link',{name:/블로그/}),'https://blog.kongjak.dev/');
  const steps=[{action:'정적 관찰: 읽기 전용 기술과 작업 연결',result:'Kotlin부터 Git까지 기술 15개 원문 순서, 프로젝트와 블로그 목적지 확인'}];
  return {summary:'기술 15개는 선택지가 아닌 읽기 전용이며 프로젝트·블로그로 이어지는 링크를 표시합니다.',steps};
}

async function blogSearch(screen:Locator,steps:CheckResult['steps']){
  const open=screen.getByRole('button',{name:'검색 열기'});
  await open.click();
  const input=screen.getByRole('textbox',{name:'SEARCH'});
  assert(await input.isVisible());
  assert(await input.evaluate(el=>el.matches(':focus')));
  assert.equal(await screen.getByRole('button',{name:'검색 닫기'}).getAttribute('aria-expanded'),'true');
  steps.push({action:'검색 열기 클릭',result:'검색 입력창 표시·초점 이동, 열림 상태 표시'});
  await screen.getByRole('button',{name:'검색 닫기'}).click();
  assert(await input.isHidden());
  assert.equal(await open.getAttribute('aria-expanded'),'false');
  steps.push({action:'검색 닫기 클릭',result:'검색 입력창 숨김, 닫힘 상태로 복귀'});
}

async function writing(screen:Locator):Promise<CheckResult>{
  const steps:CheckResult['steps']=[];
  const categories=screen.locator('aside gyol-kongjak-category-link');
  assert.equal(await categories.count(),7);
  await link(categories.nth(2).getByRole('link',{name:'안드로이드 (5)'}),'https://blog.kongjak.dev/category/%EA%B0%9C%EB%B0%9C/%EC%95%88%EB%93%9C%EB%A1%9C%EC%9D%B4%EB%93%9C');
  const posts=screen.locator('.posts gyol-kongjak-post-link');
  assert.equal(await posts.count(),8);
  for(const [index,title,date,url] of [
    [0,'Offline-first: 네트워크 없이도 작동하는 앱 만들기','2026.10.07','https://blog.kongjak.dev/43'],
    [1,'난독화와 R8 Full mode 적용하기','2026.09.13','https://blog.kongjak.dev/42'],
  ] as const){
    const post=posts.nth(index),anchor=post.getByRole('link');
    assert(await anchor.getByRole('heading',{name:title,exact:true}).isVisible());
    assert((await text(anchor)).includes(date));
    assert((await text(anchor)).includes('개발/안드로이드'));
    await link(anchor,url);
  }
  const pages=screen.locator('gyol-kongjak-blog-pages');
  assert.equal(await pages.getByRole('link',{name:'1페이지'}).getAttribute('aria-current'),'page');
  await link(pages.getByRole('link',{name:'다음 페이지'}),'https://blog.kongjak.dev/?page=2');
  steps.push({action:'정적 관찰: 분류·글·페이지',result:'분류 7개, 글 8개 중 첫 두 제목·날짜·분류·원문 주소, 현재 1페이지와 다음 2페이지 링크 확인'});
  await blogSearch(screen,steps);
  assert.equal(await posts.nth(1).getByRole('link').getAttribute('href'),'https://blog.kongjak.dev/42');
  return {summary:'첫 페이지의 분류·글·페이지 목적지가 유지되고 검색창을 열었다 닫아도 글 주소가 유지됩니다.',steps};
}

async function article(screen:Locator):Promise<CheckResult>{
  const steps:CheckResult['steps']=[];
  assert(await screen.getByRole('heading',{name:'난독화와 R8 Full mode 적용하기',exact:true}).isVisible());
  await link(screen.locator('.article-head gyol-kongjak-category-link').getByRole('link'),'https://blog.kongjak.dev/category/%EA%B0%9C%EB%B0%9C/%EC%95%88%EB%93%9C%EB%A1%9C%EC%9D%B4%EB%93%9C');
  const codes=screen.locator('.body gyol-kongjak-code');
  assert.equal(await codes.count(),5);
  assert.equal(await text(codes.first().locator('code')),'android.enableR8.fullMode = false');
  assert(await codes.nth(2).locator('code').innerText().then(value=>value.includes('in.koreatech.koin.domain.model.timetable.response')));
  assert.equal(await codes.getByRole('button',{name:'코드 복사'}).count(),5);
  const table=screen.getByRole('region',{name:'R8 적용 전후 비교 표'});
  assert.deepEqual((await table.locator('tbody tr').allInnerTexts()).map(clean),[
    'Release APK 크기 164.55 MB 113.20 MB 51.35 MB (31.21%) 감소',
    'DEX 크기 59.82 MB 10.97 MB 48.85 MB (81.66%) 감소',
    '리소스 수 2,453개 1,772개 681개 (27.76%) 감소',
    '리소스 크기 10.36 MB 7.99 MB 2.37 MB (22.84%) 감소',
  ]);
  await link(screen.locator('.article-head').getByRole('link',{name:'댓글 0'}),'https://blog.kongjak.dev/42#comments');
  await link(screen.locator('.related').getByRole('link',{name:'Offline-first: 네트워크 없이도 작동하는 앱 만들기'}),'https://blog.kongjak.dev/43');
  steps.push({action:'정적 관찰: R8 기술 글·결과 표',result:'원문 코드 5개와 COPY 조작, APK 164.55→113.20 MB·DEX 59.82→10.97 MB 등 비교 4행 및 관련 글·댓글 목적지 확인'});
  await blogSearch(screen,steps);
  assert.equal(await text(table.locator('tbody tr').first()),'Release APK 크기 164.55 MB 113.20 MB 51.35 MB (31.21%) 감소');
  return {summary:'R8 글의 코드·적용 전후 비교표와 관련 목적지를 읽고 검색창 전환 후에도 결과 수치가 유지됩니다.',steps};
}

export async function checkKongjak(page:Page,id:string,model:ScreenModel):Promise<CheckResult>{
  const screen=page.locator(`gyol-${id}`);
  if(id==='projects'&&(model==='astra'||model==='sol'))return projects(screen,model);
  if(id==='portfolio'&&(model==='astra'||model==='sol'))return portfolio(screen,model);
  if(model==='sol'){
    if(id==='kongjakskills')return skills(screen);
    if(id==='kongjakwriting')return writing(screen);
    if(id==='kongjakarticle')return article(screen);
  }
  throw new Error(`Kongjak 검사 대상이 아닙니다: ${id}/${model}`);
}
