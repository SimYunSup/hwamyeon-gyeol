import {components} from './component-index.ts';
import {createTheme} from '../system/theme.ts';
import {esc} from './escape.ts';
import {frame,services,screenName,type Service} from './library.ts';
import {profiles,type ProfileId} from './cases/profile-registry.ts';
import {studies,usage,type ScreenId} from './cases/screens-registry.ts';
import {componentSources} from '../system/observations.ts';

type Spec = typeof components[number];
// Additional observed consumers outside the paired previews.
const references:Partial<Record<ProfileId,{label:string;url:string;components:string[]}>>={
  kbo:{label:'KBO 홈 · 하이라이트와 배너',url:'https://www.koreabaseball.com/Default.aspx',components:['carousel']},
  aladin:{label:'도서 상세 · 카드리뷰와 관련 행사',url:'https://www.aladin.co.kr/shop/wproduct.aspx?ItemId=403216369',components:['carousel']},
};
const parts:Record<Exclude<ProfileId,keyof typeof studies>,string[][]> = {
  kbo:[],
  boardlife:[
    ['choice-group','추천 인원','인원별 체크박스로 여러 조건을 고릅니다.'],
    ['game-weight','게임 난이도','규칙을 익히는 난이도와 평가 분포를 확인합니다.'],
    ['game-rating','게임 평점','게임 난이도와 별도로 표시하는 평가입니다.'],
  ],
  garden:[
    ['garden-logo','로고','비밀의 화원 원본 브랜드 표식입니다.'],
    ['garden-header','상단 내비게이션','로고, 주요 메뉴와 소셜 링크를 함께 표시합니다.'],
    ['garden-branches','지점 선택','지점을 바꾸고 현재 선택한 지점의 표식을 확인합니다.'],
    ['garden-rating','난이도 표시','지점마다 다른 난이도를 원본의 빨간 장미와 빈 장미로 표시합니다.'],
    ['garden-date','날짜 선택과 예약 조회','회차를 조회할 날짜와 기존 예약 확인을 구분합니다.'],
    ['garden-poster','테마 포스터','지점별 테마 사진과 원본 표식을 확인합니다.'],
    ['garden-theme','테마 안내','포스터와 제목, 주제, 이야기와 난이도를 함께 표시합니다.'],
    ['steps','예약 단계','예약 절차와 현재 위치를 표시합니다.'],
    ['sessions','회차 선택','마감된 시간을 제외하고 한 회차를 선택합니다.'],
  ],
  aladin:[
    ['book-cover','도서 표지','목록에서 책의 표지를 크게 열어 봅니다.'],
    ['aladin-prices','대여·구매 가격표','판매가와 카드 혜택을 대여 조건별로 비교합니다.'],
    ['aladin-order','구매 방식 선택','대여와 구매를 전환하면 상품 금액도 함께 바뀝니다.'],
  ],
  danawa:[
    ['danawa-logo','다나와 로고','상품 목록의 브랜드 표식입니다.'],
    ['danawa-rating','리뷰 점수','별 한 개 옆에 5점 기준의 점수와 리뷰 수를 표시합니다.'],
    ['coffee-offers','상품별 구성 비교','포장 단위별 가격과 배송 조건을 나란히 비교합니다.'],
    ['danawa-category','카테고리 경로','현재 분류를 확인하고 같은 단계의 다른 분류를 펼칩니다.'],
    ['danawa-prices','판매처별 가격 비교','배송비와 카드 할인 조건을 바꿔 판매가를 비교합니다.'],
    ['danawa-bundles','묶음 선택 카드','포장 단위와 수량별 상품을 카드 링크로 구분합니다.'],
    ['danawa-trend','가격 추이','기간을 바꿔 최저가 변화를 확인합니다.'],
    ['danawa-related','관련 상품 캐러셀','함께 둘러본 상품을 세 개씩 넘겨 봅니다.'],
  ],
};
// Reuse the control from the preview when its content or interaction differs from the generic demo.
const controls:Partial<Record<ProfileId,Record<string,[tag:string,name:string,description:string]>>> = {
  poclanos:studies.poclanos.controls,
  siff:studies.siff.controls,
  fonts:studies.fonts.controls,
  events:studies.events.controls,
  outdoors:studies.outdoors.controls,
  indie:{
    cardLink:['card','도서 표지 링크','표지와 제목, 작가, 가격을 한 링크로 묶어 유어마인드 상품 페이지를 엽니다.'],
    stepper:['quantity','도서 수량','한 권씩 더하거나 수량을 직접 입력합니다.'],
    modal:['size','A4 판형 비교','책과 A4 용지를 같은 축척으로 비교합니다.'],
  },
  kongjak:{
    button:['theme','테마 전환 버튼','달과 해 아이콘으로 밝은 테마와 어두운 테마를 전환합니다.'],
    badge:['tech','기술 이름','프로젝트에 사용한 기술을 표시합니다. 선택하거나 삭제하는 필터가 아닙니다.'],
    card:['card','프로젝트 카드','Local Balance Trip의 역할, 작업 내용과 사용 기술을 함께 읽습니다.'],
    carousel:['gallery','앱 화면 캐러셀','화살표로 KOIN의 앱 화면 세 장을 넘겨 봅니다.'],
  },
};
function example({id,name,description}:Spec, service:Service, evidence:Record<string,string[]>) {
  const screen=service.screens.find(item=>'gyol-'+item.id===id);
  const special=id.startsWith('gyol-');
  const control=controls[service.slug]?.[id];
  const tag=control?`gyol-${service.slug}-${control[0]}`:'gyol-example';
  const common = control?`<${tag}></${tag}>`:`<gyol-example component="${id}"></gyol-example>`;
  const compare = service.slug==='garden' && special && !screen && !['gyol-garden-header','gyol-garden-logo'].includes(id);
  const demo = screen ? frame(screen) : special ? `<${id}></${id}>` : common;
  const sources = service.screens.filter(item=>evidence[id]?.includes(item.id));
  const reference=references[service.slug];
  return `<article class="spec${special?' special':''}" id="${id}" data-search="${esc(`${name} ${id} ${control?tag:''} ${description}`)}">
    <h3><a href="#${id}">${esc(name)}</a> <code>${control?tag:id}</code></h3><p>${esc(description)}</p>
    ${sources.length?`<div class="spec-sources">${sources.map(item=>`<a href="/?case=${item.id}&amp;view=live">${esc(screenName(item))} ↗</a>`).join('')}</div>`:''}
    ${reference?.components.includes(id)?`<div class="spec-sources"><a href="${reference.url}" target="_blank" rel="noopener noreferrer">${esc(reference.label)} ↗</a></div>`:''}
    <div class="spec-view">${compare?'<label class="original-choice"><input type="checkbox"> 기존 화면 스타일</label>':''}${demo}</div>
  </article>`;
}
export function catalog(service:Service) {
  const {slug,screens}=service;
  const {name,noun,color,radii:[button,field,badge,group]}=profiles[slug];
  const theme=Object.entries(createTheme(color).tokens).map(([key,value])=>`${key}:${value}`).join(';');
  const carousel=components.find(c=>c.id==='carousel')!;
  const reference=references[slug];
  const evidence=componentSources([
    ...screens.map(item=>({source:item.id,components:usage[item.id as ScreenId]})),
    ...(reference?[{source:reference.label,components:reference.components}]:[]),
  ]);
  const carouselExamples:Partial<Record<ProfileId,[string,string]>>={
    kbo:['구단 캐러셀','홈 배너의 넘김 동작을 구단 카드에 적용한 예시입니다.'],
    aladin:['도서 캐러셀','카드리뷰의 넘김 동작을 도서 표지에 적용한 예시입니다.'],
    museum:['작품 자료 캐러셀','«읽기의 기술» 전시 자료 11장을 넘겨 보고 이미지를 눌러 확대합니다.'],
    travel:['여행 사진 캐러셀','북항친수공원 여행 사진 11장을 넘겨 보고 확대합니다.'],
  };
  const [carouselName,description]=carouselExamples[slug]??[`${noun} 캐러셀`,`화살표나 아래 점으로 ${noun} 목록을 넘겨 봅니다.`];
  const serviceParts = slug in studies ? studies[slug as keyof typeof studies].parts : parts[slug as keyof typeof parts];
  const featured:Spec[]=[
    ...(evidence.carousel ? [{...carousel,name:carouselName,group:'주요 컴포넌트',description}] : []),
    ...serviceParts.map(([tag,label,description])=>({id:`gyol-${tag}`,name:label,description,group:'주요 컴포넌트'})),
  ];
  const full=screens.map(item=>({id:`gyol-${item.id}`,name:screenName(item),description:item.desc,group:'화면 미리보기'}));
  const common = components.filter(c=>c!==carousel && evidence[c.id]).map(c=>{
    if(slug==='garden'&&c.id==='rating') return {...c,name:'난이도 척도',description:'장미의 채움 상태로 난이도를 표시하는 읽기 전용 척도입니다.'};
    return c;
  });
  const specs=[...featured,...common,...full].map(spec=>{
    const control=controls[slug]?.[spec.id];
    return control?{...spec,name:control[1],description:control[2]}:spec;
  });
  const groups=Array.from(Map.groupBy(specs,c=>c.group));
  const list=groups.map(([label,items])=>`<strong>${esc(label)}</strong>${items.map(c=>`<a href="#${c.id}">${esc(c.name)}</a>`).join('')}`).join('');
  const body=groups.map(([label,items])=>`<section><h2>${esc(label)} <small>${items.length}</small></h2><div class="spec-grid">${items.map(c=>example(c,service,evidence)).join('')}</div></section>`).join('');
  return `<gyol-catalog><gyol-service-picker><dialog id="service-picker" aria-labelledby="picker-title">
    <div class="head"><h2 id="picker-title">서비스 선택</h2><button type="button" class="close" aria-label="닫기">×</button></div>
    <input type="search" id="find-service" aria-label="서비스 검색" placeholder="서비스 이름 또는 주소 검색" autofocus>
    <nav aria-label="서비스별 카탈로그">${services.map(s=>`<a href="/components/${s.slug}" ${slug===s.slug?'aria-current="page"':''}><strong>${esc(s.screens[0].name)}</strong><small>${esc(new URL(s.screens[0].url).hostname)}</small></a>`).join('')}</nav>
    <p id="no-service" role="status" hidden>일치하는 서비스가 없습니다.</p>
  </dialog></gyol-service-picker>
  <div class="manual" style="${theme};--ds-button-radius:${button}px;--ds-field-radius:${field}px;--ds-badge-radius:${badge}px;--ds-group-radius:${group}px">
    <aside><button id="choose-service" type="button" aria-haspopup="dialog" aria-controls="service-picker" aria-label="${esc(name)} · 서비스 변경">${esc(name)}<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button>
      <nav aria-label="컴포넌트 목록"><a href="#overview" aria-current="page">전체 보기</a>${list}</nav></aside>
    <div class="docs"><h1 id="overview">${esc(name)} 컴포넌트</h1>
      <gyol-desktop-catalog></gyol-desktop-catalog>
      <div class="doc-controls"><input id="find-spec" type="search" placeholder="컴포넌트 검색" aria-label="컴포넌트 검색">
      ${screens.map(item=>`<a data-screen-link href="/?case=${item.id}&amp;view=live">${esc(screenName(item))} 보기 ↗</a>`).join('')}
      <gyol-feedback catalog data-screen="${screens[0].id}" data-label="${esc(name)}"></gyol-feedback></div>
      <div class="doc-body">${body}</div><p id="no-spec" hidden>일치하는 항목이 없습니다.</p>
    </div></div></gyol-catalog>`;
}
