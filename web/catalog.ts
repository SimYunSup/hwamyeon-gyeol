import {componentCode,componentId,componentRole,components} from './component-index.ts';
import {createTheme} from '../system/theme.ts';
import {colorsFor,frequentAccent} from './color-usage.ts';
import {esc} from './escape.ts';
import {frame,services,screenName,type Service} from './library.ts';
import {profiles} from './cases/profile-registry.ts';
import {usage,type ScreenId} from './cases/screens-registry.ts';
import {commonRole,controls,partsFor,references,variantFor} from './cases/catalog-registry.ts';
import {componentSources} from '../system/observations.ts';
import type {DecisionStory} from '../system/decision.ts';
import {decisionsFor} from './cases/decisions.ts';
import {purposes} from './cases/purposes.ts';
import {analysisStamp} from './cases/run-dates.ts';
import {samples,type SampleSite} from './cases/system-samples.ts';
import {sampleTypes} from './cases/system-briefs.ts';
import {systems} from './cases/design-systems.ts';
import {modelKeys,modelLabel,modelQuery,models,type Model} from './cases/models.ts';

type Screen=Service['screens'][number];
type Spec=typeof components[number]&{tags?:string[];screen?:Screen;sources?:readonly string[];modeled?:boolean};
const carouselExamples:Partial<Record<Service['slug'],string>>={
  kbo:'홈 배너의 넘김 동작을 구단 카드에 적용한 예시입니다.',
  aladin:'카드리뷰의 넘김 동작을 도서 표지에 적용한 예시입니다.',
  museum:'«읽기의 기술» 전시 자료 11장을 넘겨 보고 이미지를 눌러 확대합니다.',
  travel:'북항친수공원 여행 사진 11장을 넘겨 보고 확대합니다.',
};

// One public entry per interaction contract. Source-specific renderers are variants, not new roles.
function inventory({slug,screens}:Service,model:Model){
  const reference=references[slug];
  const evidence=componentSources([
    ...screens.map(item=>({source:item.id,components:usage[item.id as ScreenId]})),
    ...(reference?[{source:reference.label,components:reference.components}]:[]),
  ]);
  const specs=new Map<string,Spec>();
  const variant=variantFor(slug);
  if(variant){
    const pair=sampleTypes[slug as SampleSite];
    const role=componentRole(componentId(pair.role));
    specs.set(role.id,{...role,description:pair.intro,sources:screens.map(item=>item.id)});
    for(const [id,parts] of Map.groupBy(variant.modelParts[model],part=>part.id)){
      specs.set(id,{...componentRole(id),description:parts.map(p=>p.description).join(' '),
        tags:parts.map(p=>p.tag),sources:[...new Set(parts.flatMap(p=>p.sources))],modeled:true});
    }
  }
  for(const component of components){
    const {id}=component;
    if(!evidence[id]||specs.has(id)||!commonRole(slug,id))continue;
    const control=controls[slug]?.[id];
    const description=control?.[1]??(id==='carousel'?carouselExamples[slug]:undefined)??component.description;
    specs.set(id,{...component,description,sources:evidence[id],tags:control?[`gyol-${slug}-${control[0]}`]:[]});
  }
  for(const [tag,role,description,sources] of partsFor(slug)){
    const id=componentId(role);
    const current=specs.get(id);
    if(current?.modeled)continue;
    if(!current){
      specs.set(id,{...componentRole(id),description,sources,tags:[`gyol-${tag}`]});
      continue;
    }
    const tags=current.tags!;
    if(!tags.includes(`gyol-${tag}`)){
      current.description=tags.length?`${current.description} ${description}`:description;
      tags.push(`gyol-${tag}`);
    }
    if(sources)current.sources=[...new Set([...(current.sources??[]),...sources])];
  }
  for(const item of screens){
    const id=`screen-${item.id}`;
    specs.set(id,{id,screen:item,name:screenName(item),description:purposes[slug].checks[item.id as ScreenId]!,group:'화면 미리보기'});
  }
  return Map.groupBy(specs.values(),spec=>spec.group);
}

function decisionContext(story:DecisionStory,source:string,model:Model){
  const {record}=story;
  if(!record)return '';
  const fields=[
    ['계기',record.trigger],['다른 방법',record.alternatives],['판단 근거',record.evidence],
    ['감수한 점',record.cost],['결과',record.outcome],['다시 검토할 때',record.revisit],
    ['담당',record.owner],['검토일',record.reviewDate],
  ];
  return `<section class="decision-context"><h4>결정 배경</h4>
    <dl>${fields.map(([title,text])=>text?`<div><dt>${title}</dt><dd>${esc(text)}</dd></div>`:'').join('')}</dl>
    <a href="/?case=${source}&amp;view=proof${modelQuery(model)}">화면 변경 근거 ↗</a>
  </section>`;
}
function specimen({id,screen,tags,modeled}:Spec,slug:Service['slug'],model:Model){
  if(screen)return frame(screen,false,model,'eager');
  if(!tags)return `<div class="sample-pair">${samples(slug as SampleSite,model)}</div>`;
  const controls=tags.map(tag=>`<${tag}${modeled?` model="${model}"`:''}></${tag}>`).join('');
  if(id==='button')return `<gyol-button-gallery>${controls}</gyol-button-gallery>`;
  if(!controls)return `<gyol-example component="${id}"></gyol-example>`;
  return (slug==='garden'?'<label class="original-choice"><input type="checkbox"> 기존 화면 스타일</label>':'')+controls;
}
function example(spec:Spec,{slug,screens}:Service,model:Model) {
  const {id,name,description,screen}=spec;
  const sources=screens.filter(item=>spec.sources?.includes(item.id));
  const reference=references[slug];
  const origin=sources.find(item=>decisionsFor(item.id)?.[id]);
  const story=origin&&decisionsFor(origin.id)![id];
  const code=componentCode(id);
  const search=[name,screen?'':code,description,story?.rule,story?.reason].join(' ');
  return `<article class="spec" id="${id}" data-search="${esc(search)}"${screen?' data-preview':sources.length?' data-sourced':''}${spec.modeled?' data-model-part':''}>
    <h3><a href="#${id}">${esc(name)}</a>${screen?'':` <code>${esc(code)}</code>`}</h3>
    ${story?`<p class="decision-rule">${esc(story.rule)}</p><p class="decision-reason">${esc(story.reason)}</p>`:`<p>${esc(description)}</p>`}
    ${sources.length?`<div class="spec-sources">${sources.map(item=>`<a href="/?case=${item.id}&amp;view=live${modelQuery(model)}">${esc(screenName(item))} ↗</a>`).join('')}</div>`:''}
    ${reference?.components.includes(id)?`<div class="spec-sources"><a href="${reference.url}" target="_blank" rel="noopener noreferrer">${esc(reference.label)} ↗</a></div>`:''}
    ${screen?`<div class="spec-sources"><a href="/?case=${screen.id}&amp;view=compare${modelQuery(model)}">전후 비교 ↗</a><a href="/?case=${screen.id}&amp;view=proof${modelQuery(model)}">변경 근거 ↗</a></div>`:''}
    ${story?decisionContext(story,origin!.id,model):''}
    <div class="spec-view">${specimen(spec,slug,model)}</div>
  </article>`;
}
function modelTabs(slug:Service['slug'],active:Model,desktop:boolean){
  return `<div class="catalog-tabs" role="tablist" aria-label="컴포넌트 제안 모델">${modelKeys.map(key=>{
    const params=new URLSearchParams();
    if(key!=='astra')params.set('model',key);
    if(desktop)params.set('desktop','1');
    const url=`/components/${slug}${params.size?'?'+params:''}`;
    return `<a id="tab-${key}" role="tab" aria-label="${modelLabel(key)}" aria-controls="catalog-panel" aria-selected="${key===active}" tabindex="${key===active?'0':'-1'}" data-model="${key}" href="${esc(url)}"><span>${modelLabel(key)}</span><b>${models[key].name} ${models[key].version}</b></a>`;
  }).join('')}</div>`;
}
const comparisonModels=esc(modelKeys.map(modelLabel).join(' · '));
function serviceOption({slug,screens:[screen]}:Service,current:Service['slug']){
  const compare=modelKeys.length>1&&variantFor(slug);
  return `<a href="/components/${slug}" title="${compare?comparisonModels:modelLabel('astra')}"${slug===current?' aria-current="page"':''}>
    <span class="service-name"><strong>${esc(screen.name)}</strong>${compare?`<span class="model-count">${modelKeys.length}개 모델 비교</span>`:''}</span>
    <small>${esc(new URL(screen.url).hostname)}</small>${analysisStamp(slug)}
  </a>`;
}
export function catalog(service:Service,model:Model,desktop:boolean) {
  const {slug,screens}=service;
  const {name,color,radii:[button,field,badge,group]}=profiles[slug];
  const purpose=purposes[slug];
  const variant=variantFor(slug);
  const system=variant&&systems[slug as SampleSite][model];
  const accent=frequentAccent(colorsFor(slug,model),variant?.modelColors[model]??color);
  const theme=Object.entries(createTheme(accent).tokens).map(([key,value])=>`${key}:${value}`).join(';');
  const groups=Array.from(inventory(service,model));
  const list=groups.map(([label,items])=>`<strong>${esc(label)}</strong>${items.map(c=>`<a href="#${c.id}">${esc(c.name)}</a>`).join('')}`).join('');
  const tokens=`<gyol-token-panel id="tokens" role="region" aria-labelledby="token-heading">
    <h2 id="token-heading">공통 토큰 · 12단계</h2><div class="token-sheet"></div>
  </gyol-token-panel>`;
  const body=groups.map(([label,items])=>`${items[0].screen?tokens:''}<section><h2>${esc(label)} <small>${items.length}</small></h2><div class="spec-grid">${items.map(c=>example(c,service,model)).join('')}</div></section>`).join('');
  return `<gyol-catalog data-model="${model}" data-model-version="${models[model].version}"><gyol-service-picker><dialog id="service-picker" aria-labelledby="picker-title">
    <div class="head"><h2 id="picker-title">서비스 선택</h2><button type="button" class="close" aria-label="닫기">×</button></div>
    <input type="search" id="find-service" aria-label="서비스 검색" placeholder="서비스 이름, 주소 또는 모델 검색" autofocus>
    <nav aria-label="서비스별 카탈로그">${services.map(s=>serviceOption(s,slug)).join('')}</nav>
    <p id="no-service" role="status" hidden>일치하는 서비스가 없습니다.</p>
  </dialog></gyol-service-picker>
  <div class="manual" style="${theme};--ds-button-radius:${button}px;--ds-field-radius:${field}px;--ds-badge-radius:${badge}px;--ds-group-radius:${group}px">
    <aside><button id="choose-service" type="button" aria-haspopup="dialog" aria-controls="service-picker" aria-label="${esc(name)} · 서비스 변경">${esc(name)}<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button>
      <nav aria-label="컴포넌트 목록"><a href="#overview" aria-current="page">전체 보기</a><a href="#tokens">공통 토큰</a>${list}</nav></aside>
    <div class="docs"><div class="catalog-heading"><h1 id="overview">${esc(name)} 디자인 시스템</h1>${analysisStamp(slug)}</div>
      ${variant?modelTabs(slug,model,desktop)+`<div role="tabpanel" tabindex="0" id="catalog-panel" aria-labelledby="tab-${model}">`:`<p class="model-credit">제안 모델 <strong>${modelLabel(model)}</strong></p>`}
      <section class="catalog-purpose" aria-label="디자인 시스템 제안의 목적">
        <h2>어떤 문제를 해결하나요?</h2>
        <p>${esc(purpose.problem)}</p>
        <p>${esc(purpose.goal)}</p>
        ${system?`<strong>${esc(system.principle)}</strong>`:''}
      </section>
      <gyol-desktop-catalog></gyol-desktop-catalog>
      <div class="doc-controls"><input id="find-spec" type="search" placeholder="컴포넌트 검색" aria-label="컴포넌트 검색">
      <a href="#tokens">공통 토큰 · 12단계 ↓</a>
      ${screens.map(item=>`<a data-screen-link href="/?case=${item.id}&amp;view=live${modelQuery(model)}">${esc(screenName(item))} 보기 ↗</a>`).join('')}
      <gyol-feedback catalog data-screen="${screens[0].id}" data-label="${esc(name)}"></gyol-feedback></div>
      <p id="no-spec" hidden>일치하는 항목이 없습니다.</p><div class="doc-body">${body}</div>
      ${variant?'</div>':''}
    </div></div></gyol-catalog>`;
}
