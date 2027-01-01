import {esc} from './escape.ts';
import {harnessDiagram} from './harness-diagram.ts';
import {pluginComparison} from './plugin-comparison.ts';
import {frame,libraryPath,repository,services} from './library.ts';
import {requestStarter} from './requests.ts';
import {designLabel,studyModels,modelLabel,modelQuery,modelFor,latestRunAt,type ScreenModel as Model} from './cases/models.ts';
import {analysisStamp} from './cases/run-dates.ts';
import {componentRole} from './component-index.ts';

const original='/media/aladin/before.webp?v=8';
const link=(model:Model,view='compare')=>`/?case=aladin&amp;view=${view}${modelQuery(model)}`;
const sourceWidth=1680,sourceHeight=1570;
// Rectangles are in the original capture's coordinates, not the resized landing page.
const regions=[
  {id:'badge',x:305,y:253,w:162,h:32,demo:'<gyol-aladin-astra-badges detail></gyol-aladin-astra-badges>'},
  {id:'price',x:974,y:704,w:375,h:69,demo:'<gyol-aladin-astra-price sample="purchase"></gyol-aladin-astra-price>'},
  {id:'rating',x:865,y:1019,w:299,h:32,demo:'<gyol-aladin-astra-rating></gyol-aladin-astra-rating>'},
  {id:'button',x:866,y:1193,w:222,h:66,demo:'<gyol-aladin-astra-order></gyol-aladin-astra-order>'},
];
const crop={x:292,y:107,w:1096,h:1168};
const cropSvg=(view:string,label:string)=>`<svg role="img" aria-label="${esc(label)}" viewBox="${view}"><use href="#aladin-capture"/></svg>`;
function diagram(){
  const lines=regions.map(({x,y,w,h},index)=>{
    const start=x+w-crop.x,top=y+h/2-crop.y,end=crop.h*(index+.5)/regions.length;
    return `<g><path d="M${start} ${top} H${crop.w} C1250 ${top} 1250 ${end} 1400 ${end}"/><circle cx="1400" cy="${end}" r="6"/></g>`;
  }).join('');
  const examples=regions.map(({id,demo},i)=>`<div class="extracted">
    <a href="/components/aladin#${id}"><span>${i+1}</span>${componentRole(id).name} ↗</a>
    <div class="map-demo">${demo}</div></div>`).join('');
  return `<figure class="component-map" aria-label="알라딘 전자책 상세 원본과 개선한 컴포넌트">
    <figcaption><span>알라딘 · 기존 화면</span><span>개선한 컴포넌트</span></figcaption>
    <div class="map-layout">
    <a class="map-source" href="${link('astra')}" aria-label="알라딘 전자책 상세 전후 비교">
      <svg viewBox="${crop.x} ${crop.y} ${crop.w} ${crop.h}" role="img" aria-label="알라딘 전자책 상세 원본">
        <defs><image id="aladin-capture" width="${sourceWidth}" height="${sourceHeight}" href="${original}"/></defs>
        <use href="#aladin-capture"/>
        ${regions.map(({x,y,w,h},i)=>`<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/><g class="map-index" transform="translate(${x+w+62>crop.x+crop.w?x-34:x+w+34} ${y+h/2})"><circle r="28"/><text y="12" text-anchor="middle">${i+1}</text></g></g>`).join('')}
      </svg>
    </a>
    <svg class="leaders" viewBox="0 0 2320 ${crop.h}" aria-hidden="true">${lines}</svg>
    <div class="map-items">${examples}</div>
    </div></figure>`;
}
function introduction(){
  return `<section class="landing-intro" aria-labelledby="lead-title">
    <div class="welcome"><div><h1 id="lead-title">디자인 시스템 하네스</h1>
      <p>기존 화면에서 컴포넌트를 역할별로 분류하고, 각 부품에 쓰인 디자인 토큰을 찾아 디자인 시스템을 제안하는 Codex·Claude Code 플러그인입니다.</p></div>
      <div class="welcome-actions"><a href="${libraryPath(1)}">사례 둘러보기 ↗</a>${repository}${requestStarter()}</div></div>
    ${pluginComparison}
    <section class="harness-overview" aria-labelledby="harness-goal">
      <div class="harness-goal">
        <h2 id="harness-goal">하네스의 목표</h2>
        <p>각 컴포넌트가 맡은 일과 예외를 원본에서 찾아, 다음 화면을 만들 때 같은 실수를 반복하지 않게 합니다.</p>
        <a href="https://github.com/SimYunSup/hwamyeon-gyeol/blob/main/docs/roadmap.md">로드맵 ↗</a>
      </div>
      ${harnessDiagram}
      <aside class="harness-credits" id="credits" aria-labelledby="credit-title">
        <div><h2 id="credit-title">참고한 하네스</h2>
          <a href="https://github.com/SimYunSup/hwamyeon-gyeol/blob/main/docs/roadmap.md#참고한-하네스와-감사의-말">화면결에 적용한 방법 ↗</a></div>
        <p>설계와 실험을 공개해 주신 분들께 감사드립니다.</p>
        <ul>
          <li><a href="https://github.com/sam-b-rose/design-system-harness">Design System Harness ↗</a><span>Sam Rose</span>부품의 사용 규칙을 알려 주고 구현한 뒤 다시 검사하는 방법</li>
          <li><a href="https://github.com/sanity-labs/design-system-agent-tester">Design System Agent Tester ↗</a><span>PJ Onori · Sanity</span>같은 과제를 여러 에이전트에게 따로 맡겨 결과를 비교하는 방법</li>
          <li><a href="https://harborframework.com/docs/tasks">Harbor ↗</a><span>Harbor 팀</span>과업과 실행 환경, 검사를 나눠 같은 조건에서 다시 실행하는 방법</li>
          <li><a href="https://github.com/QoderAI/better-harness/blob/main/roadmap.md">Better Harness ↗</a><span>Qoder</span>한 번 고친 문제가 다른 과제에서도 줄어드는지 판단하는 기준</li>
        </ul>
      </aside>
    </section>
    ${diagram()}
  </section>`;
}
function chapter(model:Model){
  const tag=`gyol-aladin-${model}-offers`;
  const label=modelLabel(model);
  return `<article class="chapter" id="${model}" aria-labelledby="${model}-title"><div>
    <h3 id="${model}-title">${label}</h3>
    <div class="live-part"><${tag}></${tag}></div>
    <nav aria-label="${label} 시안"><a href="/components/aladin?model=${model}#radio">컴포넌트</a><a href="${link(model)}">전후 비교</a><a href="${link(model,'live')}">미리보기</a><a href="${link(model,'proof')}">변경 근거</a></nav>
  </div></article>`;
}
export function landing(){
  const slides=studyModels.map(key=>`<div class="study-slide" data-slide="${key}" data-link="${link(key)}" aria-hidden="true">
    <iframe src="/preview/aladin?model=${key}" title="${modelLabel(key)} 알라딘 전자책 상세" width="1440" loading="lazy" inert tabindex="-1" scrolling="no"></iframe>
  </div>`).join('');
  return `<div class="landing">${introduction()}
    <section id="designs" aria-labelledby="designs-title">
      <div class="study-head"><h2 id="designs-title">모델별 화면 비교</h2><span>알라딘 · 전자책 상세 · ${esc(designLabel('aladin','astra',true))}　${analysisStamp('aladin',latestRunAt('aladin'))}</span></div>
      <p class="study-method">이전 시안 · <a href="#plugin-comparison">최신 컴포넌트 비교 ↑</a></p>
      <nav class="study-cases" aria-label="다른 과업의 모델 비교">
        <a href="/?case=books&amp;view=compare">알라딘 도서 목록 ↗</a>
        <a href="/?case=bikepass&amp;view=compare">따릉이 이용권 ↗</a>
        <a href="/?case=bikeguide&amp;view=compare">따릉이 안전 수칙 ↗</a>
        <a href="/?case=kamisprice&amp;view=compare">KAMIS 주간 가격 ↗</a>
        <a href="/?case=kamisitem&amp;view=compare">KAMIS 유통비용 ↗</a>
      </nav>
      <nav class="model-jump" aria-label="모델별 시안 바로가기">${studyModels.map(key=>`<a href="#${key}">${modelLabel(key)}</a>`).join('')}</nav>
      <gyol-study-scroll>
        <div class="study-stage"><a class="study-window" href="${link('astra')}">
          <div class="study-slide" data-slide="original" data-link="${link('astra')}"><img src="${original}" alt="알라딘 전자책 상세 원본" width="${sourceWidth}" height="${sourceHeight}"></div>${slides}
        </a></div>
        <div class="study-steps">
          <article class="chapter brief" id="original"><div><h3>원본 화면</h3>
            <div class="live-part">${cropSvg('864 1140 514 123','원본의 대여·구매 선택과 상품금액')}</div>
            <nav><a href="${link('astra')}">전후 비교</a></nav></div></article>
          ${studyModels.map(chapter).join('')}
        </div>
      </gyol-study-scroll>
    </section>
  </div>`;
}

export function moreCases(){
  const pool=services.filter(service=>service.slug!=='aladin');
  const pages=Array.from({length:Math.min(3,pool.length)},()=>{
    const index=Math.floor(Math.random()*pool.length);
    const [{screens}]=pool.splice(index,1);
    return screens[Math.floor(Math.random()*screens.length)];
  });
  return `<section class="other-cases" aria-labelledby="more-title"><div class="more-head">
    <h2 id="more-title"><a href="${libraryPath(1)}">다른 사례 살펴보기</a></h2><a href="${libraryPath(1)}">전체 ${services.length}개 서비스 ↗</a></div>
    <div class="other-grid">${pages.map(item=>`<article><a class="page-link" href="/?case=${item.id}&amp;view=live">
      <div class="canvas">${frame(item,true)}<div class="preview-cover" aria-hidden="true"></div></div>
      <h3>${esc(item.category.startsWith(item.name)?item.category:`${item.name} · ${item.category}`)} ↗</h3>
      <span class="design-version">${esc(designLabel(item.id,modelFor(item.id,null),true))}</span></a></article>`).join('')}</div>
  </section>`;
}
