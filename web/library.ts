import archive from './cases.json' with {type:'json'};
import ballpark from './ballpark.json' with {type:'json'};
import {esc} from './escape.ts';

export const cases = [ballpark, ...archive.filter(c => c.id !== 'baseball'), ...archive.filter(c => c.id === 'baseball')];

function tile(item: typeof cases[number]) {
  const href = `/?case=${item.id}`;
  return `<article class="tile" data-id="${item.id}">
    <div class="preview" role="region" aria-label="${esc(item.name + ' ' + item.category)} 미리보기">
      <div class="canvas"><gyol-${item.id}></gyol-${item.id}></div>
    </div>
    <div class="caption"><a href="${href}&amp;view=live"><strong>${esc(item.name)}</strong><small>${esc(item.category)}</small></a>
      <a class="play" href="${href}" aria-label="${esc(item.name + ' ' + item.category)} 전후 비교">전후 비교</a>
      <a class="play" href="${href}&amp;view=live" aria-label="${esc(item.name + ' ' + item.category)} 디자인 시스템">코드 보기 ↗</a>
    </div>
  </article>`;
}

export function library(form: string) {
  return `<section class="intro" aria-labelledby="intro-title">
    <h1 id="intro-title">실제 웹 화면에서 찾은<br>디자인 시스템<span>.</span></h1>
    <p>화면결은 웹사이트의 색상과 컴포넌트를 분석합니다.<br>바꾸기 전후를 비교하고, 제안한 UI를 직접 써보세요.</p>
    ${form}
  </section>
  <section id="library" aria-labelledby="library-title">
    <div class="head"><h2 id="library-title">디자인 사례</h2>
      <div class="toggle" role="group" aria-label="미리보기 너비">
        <button data-preview="wide" aria-pressed="true">데스크톱</button><button data-preview="narrow" aria-pressed="false">모바일</button>
      </div>
    </div>
    <div class="tiles">${cases.map(tile).join('')}</div>
  </section>`;
}
