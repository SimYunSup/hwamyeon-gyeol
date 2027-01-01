import {esc} from './escape.ts';
import {modelQuery,modelRunAt,screenLabel,screenQuery,type ScreenModel} from './cases/models.ts';
import {analysisDay} from './cases/run-dates.ts';
import {boundaries,studySites,type StudySite} from './study-boundaries.ts';
import {sampleTypes} from './cases/system-briefs.ts';
import report from './recheck-results.json' with {type:'json'};

const {checkedAt,records}=report;
const day=analysisDay('aladin',checkedAt);
const stamp=`<time datetime="${day}">${day.replaceAll('-','.')}</time>`;
const proofLink=(id:string,model:ScreenModel)=>`/?case=${id}&amp;view=proof${screenQuery(id,model)}`;

export function componentBoundary(site:string,role:string,model:ScreenModel){
  if(!Object.hasOwn(boundaries,site))return '';
  const contract=boundaries[site as StudySite];
  if(role!==contract.role)return '';
  const evidence=report.components.find(entry=>entry.site===site&&entry.model===model);
  const verified=evidence&&contract.tasks.every(([id])=>evidence.screens.includes(id)&&modelRunAt(id,model)===evidence.run);
  const confirmation=verified?`<div class="boundary-evidence"><strong>단독 표본과 두 과업에서 같은 구현 확인</strong>
    ${contract.tasks.map(([id,task])=>`<a href="${proofLink(id,model)}">${task} 검사 ↗</a>`).join('')}</div>
    <p class="boundary-scope">${stamp} · 이 모델의 시안에서 확인한 결과입니다. 원래 서비스의 내부 구현과 사용자 조사 결과는 확인하지 않았습니다.</p>`
    :'<p class="boundary-scope">공통 사용 후보 · 단독 표본과 두 과업의 대조가 필요합니다.</p>';
  return `<div class="boundary"><dl>
    <div><dt>부품이 맡는 일</dt><dd>${esc(contract.responsibility)}</dd></div>
    <div><dt>화면에서 결정</dt><dd>${esc(contract.policy)}</dd></div>
    <div><dt>반례</dt><dd>${esc(contract.counterexample)}</dd></div>
  </dl>${confirmation}</div>`;
}

export function recheckOverview(){
  const groups=[...studySites.map(site=>({name:sampleTypes[site].name,tasks:boundaries[site].tasks,component:`<a class="checked-part" href="/components/${site}#${boundaries[site].role}">${boundaries[site].name} 설계 근거 ↗</a>`})),
    {name:'웰컴스 개발자 도구',tasks:[['wellcomsjson','JSON 오류 복구'],['wellcomscolor','HEX 색상 수정']],component:''}];
  const studies=groups.map(({name,tasks,component})=>{
    const [first]=tasks[0];
    const {models}=records.find(record=>record.id===first)!;
    const credits=models.length===1?`${screenLabel(first,models[0] as ScreenModel)} · 기존 시안`:`${models.length}개 모델 · 독립 설계`;
    const links=tasks.map(([id,label])=>{
      const record=records.find(item=>item.id===id)!;
      return `<li><a href="${proofLink(id,record.models[0] as ScreenModel)}">${label} ↗</a><p>${esc(record.summary)}</p></li>`;
    }).join('');
    return `<article><h3>${name}</h3><p class="checked-models">${credits}</p><ul>${links}</ul>${component}</article>`;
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
  const site=studySites.find(key=>boundaries[key].tasks.some(([screen])=>screen===id));
  const link=site?` <a data-catalog-link href="/components/${site}${modelQuery(model).replace('&amp;','?')}#${boundaries[site].role}">${boundaries[site].name} 부품이 맡는 일과 반례 ↗</a>`:'';
  const rows=record.steps.map(({action,result})=>`<tr><th scope="row">${esc(action)}</th><td>${esc(result)}</td></tr>`).join('');
  return `<section class="reasons recheck"><h2>다시 검사한 동작</h2>
    <p>${esc(record.summary)}</p><table><caption>${screenLabel(id,model)} · ${modelRunAt(id,model)?'독립 설계':'기존 시안'} · ${record.widths.join('px / ')}px · 검사일 ${stamp}</caption>
    <thead><tr><th scope="col">조작 순서</th><th scope="col">화면에서 확인한 결과</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="context">두 화면 폭에서 같은 결과를 확인했습니다. 실제 서비스가 아니라 시안을 검사한 기록입니다.${link}</p></section>`;
}
