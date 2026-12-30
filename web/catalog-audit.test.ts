import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {auditCatalog,catalogLabels,previewBacklinks} from './catalog-audit.ts';

const example=(code:string,body:string,title=catalogLabels[code])=>`
  <article class="spec" id="${code}"><h3><a>${title}</a> <code>${code}</code></h3>
  <div class="spec-view"><demo-control><template shadowrootmode="open">${body}</template></demo-control></div></article>`;
test('미리보기의 원본 우회 링크를 실제 인용·라이선스·복사 동작과 구분한다',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.setContent(`<demo-preview><template shadowrootmode="open">
    <a href="/map">다른 역 정보는 원문에서 보기</a><figcaption>원본 역 이용안내도</figcaption>
    <a href="/info" aria-label="원본에서 다시 확인">확인</a>
    <a href="/terms">제작자의 라이선스 원문</a><button>원문 링크 복사</button><a href="/posting">공고 원문</a>
  </template></demo-preview>`);
  const redirects=await page.locator('a,button,figcaption').evaluateAll(previewBacklinks);
  assert.deepEqual(redirects,['다른 역 정보는 원문에서 보기','원본 역 이용안내도','원본에서 다시 확인']);
});

const menu='<nav><a href="/">메뉴</a></nav>';
const tab='<div role="tablist" aria-label="분류"><button id="first" role="tab" aria-selected="true" aria-controls="panel">첫째</button><button role="tab" id="second" tabindex="-1" aria-selected="false" aria-controls="panel">둘째</button></div>';
const panel='<div role="tabpanel" id="panel" aria-labelledby="first"><a href="/">대표 항목</a></div>';
const table='<table><tr><th>시각</th><td>09:00</td></tr></table>';
const slide='<button>이전</button><span>첫째 역</span><button>다음</button>';

test('카탈로그는 단일 역할만 허용하고 실제 화면은 미리보기에서만 허용한다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  const inspect=async(html:string)=>{
    await page.setContent(`<!doctype html>${html}`);
    return page.evaluate(auditCatalog,catalogLabels);
  };
  const preview='<article class="spec" data-preview id="screen-demo"><div class="spec-view"><gyol-screen-frame><iframe class="screen-frame" src="/preview/demo"></iframe></gyol-screen-frame></div></article>';
  const expandable='<nav><details><summary>공연</summary><a href="/list">목록</a></details></nav>';
  assert.deepEqual(await inspect(example('Navigation',expandable)+example('DataTable',table)+example('Carousel',slide)+
    example('Tabs',tab+panel+'<dialog><form>검색</form></dialog>')+preview),[]);
  assert.deepEqual(await inspect(example('Badge','<span>품절</span>')+
    example('Switch','<label><input type="checkbox" role="switch" checked>배송비 포함</label>')),[]);
  const portrait='<img width="64" height="64" alt="기사 사진">';
  const selectable='<label><input type="checkbox"><b>피아노</b><span>1,500원</span></label>';
  const scale='<fieldset><legend>규모</legend><label><input name="size" type="radio">작음</label><label><input name="size" type="radio">큼</label></fieldset>';
  assert.deepEqual(await inspect(example('CardRadio',scale)),[]);
  const regions=`<svg role="radiogroup" aria-label="지역 선택">
    <rect x="0" width="24" height="24" role="radio" aria-label="서울" aria-checked="true" tabindex="0"/>
    <rect x="30" width="24" height="24" role="radio" aria-label="부산" aria-checked="false" tabindex="-1"/></svg>`;
  assert.deepEqual(await inspect(example('Avatar',portrait)+example('CardCheckbox',selectable)+example('RegionMap',regions)),[]);
  const paired=(body:string)=>`<article class="spec" id="comparisonTable"><h3><a>비교표</a><code>ComparisonTable</code></h3>
    <div class="spec-view"><div class="sample-pair">${['가격','비용'].map(label=>`<div class="sample-slot">
      <demo-table sample="${label}"><template shadowrootmode="open">${body}</template></demo-table>
    </div>`).join('')}</div></div></article>`;
  assert.deepEqual(await inspect(paired(table)),[]);
  assert((await inspect(paired(table+table))).length>0);
  const recordLink='<form action="/detail" method="post"><input type="hidden" name="id" value="17"><button type="submit" role="link">항목 열기</button></form>';
  assert.deepEqual(await inspect(example('DataTable',table.replace('09:00',recordLink))),[]);
  const invalid=[
    example('Image','<img width="100" height="80" alt="좌석 배치도">','이미지'),
    example('Avatar',portrait.replace('기사 사진','앨범 표지')),
    example('RegionMap','<img width="320" height="240" alt="지역 지도">'),
    example('RegionMap',regions.replace('부산','서울')),
    example('RegionMap',regions.replace('aria-checked="false"','aria-checked="true"')),
    example('CardCheckbox','<article>피아노 1,500원</article>'),
    example('CardCheckbox',selectable+selectable),
    example('CardRadio',selectable),
    example('CardCheckbox',scale),
    example('CardRadio',scale.replace('큼','큼<a href="/detail">설명</a>')),
    example('Card',selectable),
    example('Navigation','<nav><a href="/list" aria-current="page">목록</a><a href="/about">소개</a></nav>'),
    example('InPageNavigation',tab+panel),
    example('Navigation',`<header><img alt="로고" width="50" height="20">${menu}</header><h1>운행안내</h1>`),
    example('Tabs',tab+panel+'<result-list><template shadowrootmode="open"><input type="search"><article>항목</article><article>항목</article></template></result-list>'),
    example('Tabs',tab),
    example('Tabs',tab+panel.replace('labelledby="first"','labelledby="second"')),
    example('Tabs',tab.replace('selected="false"','selected="true"')+panel),
    example('Tabs','<button aria-pressed="true">최신순</button><button aria-pressed="false">인기순</button>'),
    example('Badge','<button aria-pressed="true">선택 해제</button>'),
    example('Switch','<button role="switch" aria-checked="mixed">배송비 포함</button>'),
    example('Carousel',slide+table),
    example('Tooltip',`<div role="group">${'<i style="display:inline-block;width:8px;height:14px;background:green"></i>'.repeat(7)}</div>`),
    example('Tooltip','<meter value=".4"></meter>'),
    example('ScoreMeter','<meter value=".4"></meter>').replace('class="spec"','class="spec" data-sourced'),
    example('Logo','<img alt="서비스">','로고'),
    example('Diagram','<img width="100" height="80" alt="좌석 배치도">','도해'),
    example('RouteMap','<img width="260" height="80" alt="노선도">'),
    example('RouteMap',`<div data-track><b data-station>서쪽</b><b data-station>중앙</b><b data-station>동쪽</b></div>${table}`),
    example('LineChart','<img width="100" height="80" alt="가격 추이">'),
    example('CopyButton','<button>복사</button>','복사 버튼'),
    example('IconList','<a href="/">홈</a>','아이콘 목록'),
    example('Metadata','<b>제공처</b>','메타데이터'),
    example('Subnavigation',menu,'하위 내비게이션'),
    `<gyol-catalog data-model="fable">${preview}</gyol-catalog>`,
    example('DataTable',`<div role="group"><button aria-pressed="true">출발지</button></div>${table}`),
    example('DataTable',`<form><label>찾을 이름<input name="name"></label><button>조회</button></form>${table}`),
    example('DataTable',`<form><select><option>개인전</option></select></form>${table}`),
    example('Card','<main>검색 결과</main>'),
    example('Carousel',slide,'조리 사진 넘기기'),
    example('gyol-service-photos',slide,'캐러셀'),
    example('Button','<button>저장</button>')+example('Button','<button>예약</button>'),
    preview.replace('gyol-screen-frame','div'),
  ];
  for(const html of invalid)assert((await inspect(html)).length>0,html);
});
