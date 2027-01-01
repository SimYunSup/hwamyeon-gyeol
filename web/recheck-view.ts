import {esc} from './escape.ts';
import {modelQuery,modelRunAt,screenLabel,type ScreenModel} from './cases/models.ts';
import {analysisDay} from './cases/run-dates.ts';
import report from './recheck-results.json' with {type:'json'};

const {checkedAt,records}=report;
const day=analysisDay('aladin',checkedAt);
const stamp=`<time datetime="${day}">${day.replaceAll('-','.')}</time>`;
const groups=[
  {name:'알라딘',tasks:[['books','도서 선택·해제'],['aladin','대여·구매 전환']]},
  {name:'서울자전거 따릉이',tasks:[['bikepass','이용권 요금 비교'],['bikeguide','안전 수칙 이동']]},
  {name:'웰컴스 개발자 도구',tasks:[['wellcomsjson','JSON 오류 복구'],['wellcomscolor','HEX 색상 수정']]},
];
export function recheckOverview(){
  const studies=groups.map(({name,tasks})=>{
    const [first]=tasks[0];
    const {models}=records.find(record=>record.id===first)!;
    const credits=models.map(model=>screenLabel(first,model as ScreenModel)).join(' · ');
    const links=tasks.map(([id,label])=>{
      const record=records.find(item=>item.id===id)!;
      return `<li><a href="/?case=${id}&amp;view=proof${modelQuery(record.models[0] as ScreenModel)}">${label} ↗</a><p>${esc(record.summary)}</p></li>`;
    }).join('');
    return `<article><h3>${name}</h3><p class="checked-models">${credits}</p><ul>${links}</ul></article>`;
  }).join('');
  return `<section id="rechecks" aria-labelledby="rechecks-title">
    <header class="study-head"><h2 id="rechecks-title">다시 검사한 동작</h2><span>검사일 ${stamp}</span></header>
    <p>저장한 원본을 기준으로 만든 시안을 데스크톱과 모바일 폭에서 조작했습니다. 실제 서비스에 접속하거나 주문하지 않았습니다.</p>
    <div class="recheck-studies">${studies}</div>
  </section>`;
}

export function recheckProof(id:string,model:ScreenModel){
  const record=records.find(item=>item.id===id&&item.models.includes(model));
  if(!record)return '';
  const rows=record.steps.map(({action,result})=>`<tr><th scope="row">${esc(action)}</th><td>${esc(result)}</td></tr>`).join('');
  return `<section class="reasons recheck"><h2>다시 검사한 동작</h2>
    <p>${esc(record.summary)}</p><table><caption>${screenLabel(id,model)} · ${modelRunAt(id,model)?'새 시안':'기존 시안'} · ${record.widths.join('px / ')}px · 검사일 ${stamp}</caption>
    <thead><tr><th scope="col">조작 순서</th><th scope="col">화면에서 확인한 결과</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="context">두 화면 폭에서 같은 결과를 확인했습니다. 실제 서비스가 아니라 시안을 검사한 기록입니다.</p></section>`;
}
