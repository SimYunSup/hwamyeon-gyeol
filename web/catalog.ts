import {components} from './component-index.ts';
import {createTheme} from '../system/theme.ts';
import {esc} from './escape.ts';
import {cases, services, screenName} from './library.ts';

const presets:Record<string,[string,number,number,number,number]> = {
  common:['#292833',8,8,999,8],clubs:['#002063',4,2,0,0],baseball:['#002063',4,2,0,0],
  filter:['#045023',999,10,0,20],garden:['#3e603a',6,6,0,6],
};
const special = [
  ['clubs','구단 소개','구단별 창단 연도와 역대 우승 기록을 비교하고 상세 정보를 엽니다.'],
  ['baseball','팀 순위','날짜와 시즌에 따라 다른 순위표를 표시합니다.'],
  ['standings','순위표','팀별 기록과 상대 전적을 같은 열 순서로 비교합니다.'],
  ['filter','게임 탐색','인원과 플레이 시간 등 여러 조건을 선택하고 적용합니다.'],
  ['choice-group','추천 인원','인원별 체크박스로 여러 조건을 고릅니다.'],
  ['garden','공간 예약','지점과 날짜를 선택해 회차를 확인합니다.'],
  ['steps','예약 단계','예약 절차와 현재 위치를 표시합니다.'],
  ['sessions','회차 선택','마감된 시간을 제외하고 한 회차를 선택합니다.'],
].map(([tag,name,description])=>({id:`gyol-${tag}`,name,description,group:'서비스 특화'}));
const all = [...components,...special];
const groups = Array.from(Map.groupBy(all,c=>c.group));
function example({id,name,description}:typeof all[number]) {
  const custom = id.startsWith('gyol-');
  return `<article class="spec${custom?' special':''}" id="${id}" data-search="${esc(`${name} ${id} ${description}`)}">
    <h3><a href="#${id}">${esc(name)}</a> <code>${id}</code></h3><p>${esc(description)}</p>
    <div class="spec-view">${custom?`<${id}></${id}>`:`<gyol-example component="${id}"></gyol-example>`}</div>
  </article>`;
}
export function catalog(selected:string) {
  const item = cases.find(c=>c.id===selected);
  const [brand,button,field,badge,group] = presets[item?.id??'common'];
  const theme = Object.entries(createTheme(brand).tokens).map(([key,value])=>`${key}:${value}`).join(';');
  const list = groups.map(([name,items])=>`<strong>${esc(name)}</strong>${items.map(c=>`<a href="#${c.id}">${esc(c.name)}</a>`).join('')}`).join('');
  const body = groups.map(([name,items])=>`<section><h2>${esc(name)} <small>${items.length}</small></h2><div class="spec-grid">${items.map(example).join('')}</div></section>`).join('');
  return `<div class="manual" style="${theme};--ds-button-radius:${button}px;--ds-field-radius:${field}px;--ds-badge-radius:${badge}px;--ds-group-radius:${group}px">
    <aside><nav aria-label="컴포넌트 목록"><a href="#overview" aria-current="page">전체 보기</a>${list}</nav></aside>
    <div class="docs"><h1 id="overview">컴포넌트</h1>
      <p>공통 컴포넌트 ${components.length}개와 서비스 특화 컴포넌트 ${special.length}개를 직접 조작해 보세요.</p>
      <div class="doc-controls">
        <input id="find-spec" type="search" placeholder="컴포넌트 검색" aria-label="컴포넌트 검색">
        <label>공통 컴포넌트 스타일 <select id="preset"><option value="">기본</option>${services.map(([first])=>`<option value="${first.id}" ${first.name===item?.name?'selected':''}>${esc(first.name)}</option>`).join('')}</select></label>
      </div>
      ${item?`<p class="return-case">${esc(item.name)} · ${services.find(s=>s[0].name===item.name)!.map(c=>`<a href="/?case=${c.id}&amp;view=live">${esc(screenName(c))} 보기 ↗</a>`).join(' · ')}</p>`:''}
      <div class="doc-body">${body}</div><p id="no-spec" hidden>일치하는 항목이 없습니다.</p>
    </div></div>`;
}
