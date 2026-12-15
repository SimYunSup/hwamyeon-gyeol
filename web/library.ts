import archive from './cases.json' with {type:'json'};
import clubs from './clubs.json' with {type:'json'};
import {esc} from './escape.ts';

export const cases = [clubs, ...archive];
export type Example = typeof cases[number];
export const services = Array.from(Map.groupBy(cases,item=>item.name).values());
export const screenName = (item: Example) => item.id === 'baseball' ? '팀 순위' : item.category;

function tile(group: Example[]) {
  const first = group[0];
  return `<article class="tile">
    <div class="tile-title"><h2>${esc(first.name)}</h2>${group.length === 1 ? `<span>${esc(screenName(first))}</span>` : `<div class="screen-switch" role="group" aria-label="${esc(first.name)} 화면">${group.map((item,i)=>`<button data-screen="${item.id}" aria-pressed="${i===0}">${esc(screenName(item))}</button>`).join('')}</div>`}</div>
    ${group.map((item,i)=>`<section data-id="${item.id}" ${i?'hidden':''}>
      <div class="preview" role="region" aria-label="${esc(item.name + ' ' + screenName(item))} 미리보기">
        <div class="canvas"><gyol-${item.id}></gyol-${item.id}></div>
      </div>
      <div class="caption"><a href="/?case=${item.id}&amp;view=live">화면 보기 ↗</a>
        <a href="/?case=${item.id}">전후 비교</a><a href="/?case=${item.id}&amp;view=proof">변경 근거</a>
        <a href="/components?case=${item.id}">디자인 시스템</a>
      </div></section>`).join('')}
  </article>`;
}

export function library(form: string) {
  return `<section id="library" aria-labelledby="library-title">
    <div class="intro"><div><h1 id="library-title">사례 둘러보기</h1>
      <p>화면결은 실제 웹사이트를 분석해 디자인 토큰과 컴포넌트로 정리합니다.</p></div>${form}</div>
    <div class="library-tools"><strong>서비스 ${services.length}개 · 화면 ${cases.length}개</strong>
      <div class="toggle" role="group" aria-label="미리보기 너비">
        <button data-preview="wide" aria-pressed="true">데스크톱</button><button data-preview="narrow" aria-pressed="false">모바일</button>
      </div>
    </div>
    <div class="tiles">${services.map(tile).join('')}</div>
  </section>`;
}
