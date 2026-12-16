import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {auditCatalog,catalogLabels} from './catalog-audit.ts';

const example=(code:string,body:string,title=catalogLabels[code])=>`
  <article class="spec" id="${code}"><h3><a>${title}</a> <code>${code}</code></h3>
  <div class="spec-view"><demo-control><template shadowrootmode="open">${body}</template></demo-control></div></article>`;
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
  assert.deepEqual(await inspect(example('Navigation',menu)+example('DataTable',table)+example('Carousel',slide)+
    example('Tabs',tab+panel+'<dialog><form>검색</form></dialog>')+preview),[]);
  assert.deepEqual(await inspect(example('Badge','<span>품절</span>')+
    example('Switch','<label><input type="checkbox" role="switch" checked>배송비 포함</label>')),[]);
  assert.deepEqual(await inspect(example('Image','<img width="100" height="80" alt="좌석 배치도">')),[]);
  const invalid=[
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
    example('LineChart','<img width="100" height="80" alt="가격 추이">'),
    example('CopyButton','<button>복사</button>','복사 버튼'),
    example('IconList','<a href="/">홈</a>','아이콘 목록'),
    example('Metadata','<b>제공처</b>','메타데이터'),
    example('Subnavigation',menu,'하위 내비게이션'),
    `<gyol-catalog data-model="fable">${preview}</gyol-catalog>`,
    example('DataTable',`<div role="group"><button aria-pressed="true">출발지</button></div>${table}`),
    example('Card','<main>검색 결과</main>'),
    example('Carousel',slide,'조리 사진 넘기기'),
    example('gyol-service-photos',slide,'캐러셀'),
    example('Button','<button>저장</button>')+example('Button','<button>예약</button>'),
    preview.replace('gyol-screen-frame','div'),
  ];
  for(const html of invalid)assert((await inspect(html)).length>0,html);
});
