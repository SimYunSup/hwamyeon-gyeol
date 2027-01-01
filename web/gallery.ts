import {cases,services,screenName,catalogUrl,frame,serviceFor} from './library.ts';

import {decisionsFor} from './cases/decisions.ts';
import {roleReasonsFor} from './cases/role-reasons.ts';
import {designLabel,screenModels,screenLabel,screenVersion,modelFor,modelRunAt,latestRunAt,hasAlternatives,screenQuery,screenFile,type ScreenModel as Model} from './cases/models.ts';
import {recheckProof,recheckedAt} from './recheck-view.ts';
import {proposal,proofFor} from './cases/model-reviews.ts';
import {hasRedesign} from './cases/ux-briefs.ts';
import {purposes} from './cases/purposes.ts';
import {analysisDay,analysisStamp} from './cases/run-dates.ts';
import {revisionFor} from './cases/revisions.ts';
import {focusTop} from './cases/revision-proof.ts';
import {componentRole} from './component-index.ts';
import type {ScreenId} from './cases/screens-registry.ts';
import {esc} from './escape.ts';

type Example = typeof cases[number];
const number = (n: number) => String(n).padStart(2, '0');
const href = (item: Example) => `/?case=${encodeURIComponent(item.id)}`;
const analyzedAt=(item:Example,key:Model)=>modelRunAt(item.id,key)??revisionFor(item.id,key)?.run.analyzedAt??item.analyzedAt;
const media=(item:Example,name:string,at=item.analyzedAt)=>`/media/${encodeURIComponent(item.id)}/${name}?v=${analysisDay(serviceFor(item).slug,at)}`;
const cropTop=(item:Example,key:Model)=>revisionFor(item.id,key)?focusTop(item.id):item.comparisonFocus?.after;

function icon(path: string) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${path}"/></svg>`;
}

const pickerSize=5;
function pickerItem({screens}:typeof services[number],selected:Example){
  const current=screens.includes(selected);
  const item=current?selected:screens[0];
  return `<a href="${href(item)}"${current?' aria-current="page"':''}>
    <span class="mini" inert aria-hidden="true">${frame(item,true)}</span>
    <span>${esc(item.name)}<small>${screens.map(screenName).map(esc).join(' · ')}</small></span>
  </a>`;
}
function picker(index: number) {
  const selected=cases[index];
  const prev = cases[(index + cases.length - 1) % cases.length];
  const next = cases[(index + 1) % cases.length];
  const active=Math.floor(services.indexOf(serviceFor(selected))/pickerSize);
  const pages=Array.from({length:Math.ceil(services.length/pickerSize)},(_,i)=>{
    const start=i*pickerSize;
    return services.slice(start,start+pickerSize).map(service=>pickerItem(service,selected)).join('');
  });
  return `<gyol-case-picker class="case-picker" role="navigation" aria-label="사례 선택">
    <div class="case-browse"><h2>사례 둘러보기</h2>
      <a href="${href(prev)}" rel="prev" aria-keyshortcuts="ArrowLeft" aria-label="이전 사례: ${esc(prev.name)}">${icon('M20 12H4m7-7-7 7 7 7')}</a>
      <a href="${href(next)}" rel="next" aria-keyshortcuts="ArrowRight" aria-label="다음 사례: ${esc(next.name)}">${icon('M4 12h16m-7-7 7 7-7 7')}</a>
    </div>
    <div class="case-thumbs" aria-live="polite">${pages[active]}</div>
    ${pages.map((html,i)=>`<template>${i===active?'':html}</template>`).join('')}
    ${pages.length>1?`<div class="picker-pages" role="group" aria-label="사례 목록 페이지">${pages.map((_,i)=>
      `<button type="button" aria-label="사례 목록 ${i+1}페이지"${i===active?' aria-current="page"':''}>${i+1}</button>`).join('')}</div>`:''}
  </gyol-case-picker>`;
}

// Paired captures can be refreshed together without changing the older model's credit.
const afterUrl=(item:Example,key:Model)=>{
  const run=modelRunAt(item.id,key);
  const url=media(item,screenFile(item.id,key),run??revisionFor(serviceFor(item).screens[0].id)?.run.analyzedAt??item.analyzedAt);
  const measured=run??recheckedAt(item.id,key);
  return measured?`${url}&amp;run=${Date.parse(measured)}`:url;
};
function modelChoices(item:Example,current:Model,view:string){
  const {id}=item;
  if(!hasAlternatives(id))return '';
  return `<div class="model-choices"><nav aria-label="제안 모델 선택" style="--models:${screenModels(id).length}">
    ${screenModels(item.id).map(key=>`<a data-model="${key}" data-model-version="${screenVersion(id,key)}" data-day="${analysisDay(serviceFor(item).slug,analyzedAt(item,key))}"${item.comparisonFocus?` data-top="${cropTop(item,key)}"`:''} data-after="${afterUrl(item,key)}" data-title="${esc(proposal(item,key).title)}" href="${href(item)}&amp;view=${view}${screenQuery(id,key)}"${key===current?' aria-current="true"':''}>${screenLabel(item.id,key)}</a>`).join('')}
  </nav><p>${latestRunAt(id)?'여섯 모델이 같은 원본과 자료로 처음부터 따로 설계했습니다. 이전 시안의 코드나 다른 모델의 결과는 제공하지 않았습니다.':hasRedesign(id)?'같은 원본으로 비교합니다. Astra는 Sol의 이전 시안을 UX 연구와 대조해 다시 설계했습니다.':`동일한 원본을 ${screenModels(id).length}개 모델이 각각 분석하고 구현했습니다.`}${id==='aladin'?` <a class="read-story" href="/#${current}">설계 과정 읽기 ↗</a>`:''}</p></div>`;
}
function notes(item:Example,model:Model){
  const {id}=item;
  const content=(desc:string,metrics:string[])=>`<p>${esc(desc)}</p><ul>${metrics.map(value=>`<li>${esc(value)}</li>`).join('')}</ul>`;
  if(!hasAlternatives(id))return content(item.desc,item.metrics);
  return screenModels(item.id).map(key=>{
    const r=proposal(item,key);
    return `<div data-review="${key}"${key===model?'':' hidden'}>${content(r.desc,r.metrics)}</div>`;
  }).join('');
}
function relatedComponents(item:Example,model:Model){
  const revision=revisionFor(item.id,model);
  const links=revision
    ?new Map(revision.parts.filter(p=>p.sources.includes(item.id)).map(({id})=>[id,componentRole(id).name]))
    :new Map(Object.entries(decisionsFor(item.id,model)??{}).map(([id,story])=>[id,story.rule]));
  const reasons=roleReasonsFor(item.id,model);
  if(!links.size&&!reasons.length)return '';
  const link=(id:string,label:string)=>`<a data-catalog-link href="${catalogUrl(item,model)}#${id}">${esc(label)} ↗</a>`;
  for(const [id] of reasons)links.delete(id);
  return `<nav class="decision-links" aria-label="관련 컴포넌트">
    ${reasons.length?`<h3>컴포넌트 분류 근거</h3>${reasons.map(([id,reason])=>
      `<p>${link(id,componentRole(id).name)} ${esc(reason)}</p>`).join('')}`:''}
    ${links.size?`<h3>${revision?'화면에 쓰인 컴포넌트':'컴포넌트 설계 기준'}</h3>${[...links].map(([id,label])=>link(id,label)).join('')}`:''}</nav>`;
}
function stage(item: Example, view: string, model:Model) {
  const screens = serviceFor(item).screens;
  const {id}=item;
  const focus=item.comparisonFocus,top=cropTop(item,model);
  const before = media(item,'before.webp');
  // A clipped, offset original may never intersect Chromium's lazy-load viewport.
  const loading=view==='compare'||focus?'eager':'lazy';
  const after = afterUrl(item,model);
  const proof=screenModels(id).map(key=>`<div data-review="${key}"${key===model?'':' hidden'}>${recheckProof(item.id,key)}${proofFor(item,key)}${relatedComponents(item,key)}</div>`).join('');
  const preview = `<gyol-playground id="playground" ${view==='live'?'':'hidden'} role="region" aria-label="미리보기">
    <div class="run-bar"><strong>${esc(item.name)} · ${esc(screenName(item))}</strong><button type="button" id="reset-demo">초기화</button></div>
    <div id="demo" data-initial="${model}">${frame(item,false,model)}</div>
  </gyol-playground>`;
  const navigation = `<nav class="screen-switch" aria-label="${esc(item.name)} 화면">${screens.map(c=>`<a href="${href(c)}&amp;view=${view}${screenQuery(c.id,model)}" data-models="${screenModels(c.id).join(' ')}" ${item===c?'aria-current="page"':''}>${esc(screenName(c))}</a>`).join('')}</nav>`;
  return `<div class="case-stage"><div class="stage-heading">${navigation}
    <gyol-feedback data-label="${esc(item.name+' · '+screenName(item))}" data-screen="${item.id}"></gyol-feedback></div>
    <div class="case-tools">
      <div class="case-views" role="group" aria-label="검토 자료 선택">
        ${[['compare','전후 비교'],['live','미리보기'],['proof','변경 근거']].map(([key,label])=>`<a data-view="${key}" href="${href(item)}&amp;view=${key}${screenQuery(id,model)}" ${key===view?'aria-current="true"':''}>${label}</a>`).join('')}
        <a data-catalog-link href="${catalogUrl(item,model)}">컴포넌트 ↗</a>
      </div>
      <button id="open-zoom" type="button" aria-haspopup="dialog" aria-label="확대 보기" ${view==='compare'?'':'hidden'}>${icon('M14 4h6v6M4 14v6h6M20 4l-7 7M4 20l7-7')}<span>확대 보기</span></button>
    </div>
    ${modelChoices(item,model,view)}
    <gyol-comparison id="comparison" ${view==='compare'?'':'hidden'}${focus?` data-focused data-x="${focus.x}" data-before="${focus.before}" data-after="${top}" data-height="${focus.height}"
      style="--crop-ratio:${focus.width}/${focus.height};--crop-width:${100*focus.pageWidth/focus.width}%;--crop-x:${-100*focus.x/focus.width}%;--crop-before:${-100*focus.before/focus.height}%;--crop-after:${-100*top!/focus.height}%"`:''}>
      ${focus?`<div class="focus-tools" role="group" aria-label="비교 범위">
        <button type="button" aria-pressed="true" data-scope="part">${esc(focus.label)}</button>
        <button type="button" aria-pressed="false" data-scope="page">전체 화면</button>
      </div>`:''}
      ${item.comparisonScope?`<p class="comparison-scope">부품 비교 · ${esc(item.comparisonScope.label)}<br>미리보기에서 직접 조작해 보세요.</p>`:''}
      <div class="case-sides">
        <a href="${before}" data-split="100">기존 화면</a>
        <button type="button" data-split="50" title="반씩 보기">${icon('M2 12h20m-5-5 5 5-5 5M7 7l-5 5 5 5')}<span>좌우로 끌어 비교</span></button>
        <a href="${after}" data-split="0">${screenLabel(item.id,model)}</a>
      </div>
      <div class="case-frame">
        <img id="after" src="${after}" loading="${loading}" alt="${esc(item.name)} ${screenLabel(item.id,model)} 수정 제안">
        <div class="before-mask"><img id="before" src="${before}" loading="${loading}" alt="${esc(item.name)} 기존 화면"></div>
        <div class="case-divider" aria-hidden="true">${icon('m9 7-5 5 5 5m6-10 5 5-5 5')}</div>
        <input id="case-split" type="range" min="0" max="100" value="50" aria-label="기존 화면 비율" aria-valuetext="기존 화면 50%, 수정 제안 50%">
      </div>
    </gyol-comparison>
    <div id="case-proof" ${view==='proof'?'':'hidden'}>${proof}</div>
    ${preview}
  </div>`;
}

function lightbox(item: Example,model:Model) {
  return `<gyol-case-zoom><dialog id="case-zoom" aria-labelledby="zoom-title">
    <div class="head"><h2 id="zoom-title">${esc(item.name)} · 전후 비교</h2>
      <button type="button" class="close" aria-label="닫기">×</button>
    </div>
    <div class="zoom-tools">
      <div id="zoom-versions" role="group" aria-label="화면 전환">
        <button type="button" data-version="before">기존 화면</button>
        <button type="button" data-version="after">수정 제안</button>
      </div>
      ${hasAlternatives(item.id)?`<select id="zoom-model" aria-label="확대 보기 모델">${screenModels(item.id).map(key=>`<option value="${key}"${key===model?' selected':''}>${screenLabel(item.id,key)}</option>`).join('')}</select>`:''}
      <div class="zoom-scale" role="group" aria-label="배율 조절">
        <button type="button" id="zoom-out" aria-label="축소" aria-keyshortcuts="-">−</button>
        <output id="zoom-percent" aria-label="배율"></output>
        <button type="button" id="zoom-in" aria-label="확대" aria-keyshortcuts="+">+</button>
        <button type="button" id="zoom-fit" aria-keyshortcuts="0">폭 맞춤</button>
      </div>
    </div>
    <div id="zoom-pan" role="region" tabindex="0" autofocus aria-label="끌거나 방향키로 이미지 이동"></div>
  </dialog></gyol-case-zoom>`;
}

export function gallery(selected: string, requested: string | null, requestedModel:string|null=null): string {
  const index = cases.findIndex(item => item.id === selected);
  const item = cases[index];
  const view = requested === 'live' || requested === 'proof' ? requested : 'compare';
  const model=modelFor(item.id,requestedModel);
  const title=proposal(item,model).title;
  const {slug}=serviceFor(item);
  const purpose=purposes[slug];
  return `<gyol-case-gallery id="cases" role="region" aria-labelledby="case-title" data-service-name="${esc(item.name)}">
    <div class="case-sidebar">
      <div class="case-heading">
        <p><span>${number(index + 1)} / ${number(cases.length)}</span>${esc(item.name)} · ${esc(screenName(item))}</p>
        <h1 id="case-title">${esc(title)}</h1>
        <div class="case-credit" aria-live="polite"><span>제안 모델 <b data-model-version="${screenVersion(item.id,model)}">${screenLabel(item.id,model)}</b></span>${analysisStamp(slug,analyzedAt(item,model))}
          ${screenModels(item.id).map(key=>`<span class="design-version" data-review="${key}"${model===key?'':' hidden'}>${esc(designLabel(item.id,key))}</span>`).join('')}
        </div>
      </div>
      <div class="case-notes">
        <div class="case-goal"><strong>디자인 시스템의 목적</strong>${revisionFor(item.id)?screenModels(item.id).map(key=>`<p data-review="${key}"${model===key?'':' hidden'}>${esc(revisionFor(item.id,key)?.system.purpose??purpose.goal)}</p>`).join(''):`<p>${esc(purpose.goal)}</p>`}</div>
        <strong>이 화면에서 확인할 점</strong>
        <p>${esc(purpose.checks[item.id as ScreenId])}</p>
        ${notes(item,model)}
        <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">원본 사이트 ${icon('M5 19 19 5M6 5h13v13')}</a>
      </div>
      ${picker(index)}
    </div>
    ${stage(item,view,model)}
    ${lightbox(item,model)}
  </gyol-case-gallery>`;
}
