import {esc} from './escape.ts';
import {modelQuery,modelRunAt,screenLabel,screenQuery,type ScreenModel} from './cases/models.ts';
import {analysisDay} from './cases/run-dates.ts';
import {boundaries,studySites,type StudySite} from './study-boundaries.ts';
import {sampleTypes} from './cases/system-briefs.ts';
import report from './recheck-results.json' with {type:'json'};
import runs from './design-runs.json' with {type:'json'};
import type {Draft,Trial} from './recheck-draft.ts';

const {checkedAt,records,pluginVersion}=report;
const day=analysisDay('aladin',checkedAt);
const stamp=`<time datetime="${day}">${day.replaceAll('-','.')}</time>`;
const proofLink=(id:string,model:ScreenModel)=>`/?case=${id}&amp;view=proof${screenQuery(id,model)}`;

function evidenceFor(id:string,model:ScreenModel){
  const run=modelRunAt(id,model);
  return report.components.find(row=>row.model===model&&row.run===run&&row.screens.includes(id));
}

function trialFor(id:string,model:ScreenModel){
  const evidence=evidenceFor(id,model) as {draft?:Draft}|undefined;
  return evidence?.draft?.trials.find(trial=>trial.id===id);
}

function draftSummary(){
  const trials=studySites.flatMap(site=>boundaries[site].tasks.flatMap(([id])=>{
    const record=records.find(row=>row.id===id)!;
    return record.models.flatMap(key=>{
      const model=key as ScreenModel;
      const trial=trialFor(id,model);
      return trial?[{model,trial}]:[];
    });
  }));
  if(!trials.length)return '';
  const differences=trials.filter(({trial})=>trial.status==='mismatch');
  const blocked=trials.filter(({trial})=>trial.status==='invalid');
  const matched=trials.length-differences.length-blocked.length;
  const example=differences[0]??blocked[0];
  return `<div class="draft-summary"><strong>고치기 전 초안 ${trials.length}개 화면</strong>
    <span>일치 ${matched} · 불일치 ${differences.length} · 검사 중단 ${blocked.length}</span>
    ${example?`<a href="${proofLink(example.trial.id,example.model)}">${differences.length?'처음 달라진 동작':'검사가 멈춘 이유'} 보기 ↗</a>`:''}
    <p>화면마다 두 너비를 검사해 처음 멈춘 지점을 기록했습니다. 중단은 오답으로 세지 않습니다. 아래 결과는 공개본을 다시 검사한 기록입니다.</p></div>`;
}

function draftNote(id:string,model:ScreenModel){
  const trial:Trial|undefined=trialFor(id,model);
  if(!trial)return '';
  if(trial.status==='match')return '<p class="trial-result"><strong>초안부터 일치</strong> 처음 만든 시안과 공개본 모두 아래 순서에서 같은 결과가 나왔습니다.</p>';
  const execution:{correction?:string;generated:string}|undefined=runs.find(run=>
    run.key===model&&run.completed===modelRunAt(id,model)&&run.screens.includes(id));
  if(trial.status==='invalid')return `<p class="trial-result"><strong>초안 검사 중단 · ${trial.width}px</strong>
    ${esc(trial.reason)} ${esc(execution?.correction??'공개본에서는 아래 순서를 끝까지 확인했습니다.')}</p>`;
  return `<div class="trial-result"><strong>처음 달라진 동작 · ${trial.width}px</strong>
    <p>${esc(trial.action)}</p><dl><dt>초안</dt><dd>${esc(trial.actual)}</dd>
    <dt>재검사</dt><dd>${esc(trial.expected)}</dd></dl>${execution?.correction?`<p>${esc(execution.correction)}</p>`:''}</div>`;
}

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
    <header class="study-head"><h2 id="rechecks-title">다시 검사한 동작</h2><span>화면결 v${esc(pluginVersion)} · 검사일 ${stamp}</span></header>
    <p>저장한 원본을 기준으로 만든 시안을 데스크톱과 모바일 폭에서 조작했습니다. 실제 서비스에 접속하거나 주문하지 않았습니다.</p>
    ${draftSummary()}
    <div class="recheck-studies">${studies}</div>
  </section>`;
}

const recording=(id:string,model:ScreenModel)=>records.find(item=>item.id===id&&item.models.includes(model));
export const recheckedAt=(id:string,model:ScreenModel)=>recording(id,model)?checkedAt:undefined;

export function recheckProof(id:string,model:ScreenModel){
  const record=recording(id,model);
  if(!record)return '';
  const site=studySites.find(key=>boundaries[key].tasks.some(([screen])=>screen===id));
  if(site&&!evidenceFor(id,model))return '<section class="reasons recheck"><h2>동작 재검사 전</h2><p>이 시안에서 확인한 기록이 아직 없습니다.</p></section>';
  const link=site?` <a data-catalog-link href="/components/${site}${modelQuery(model).replace('&amp;','?')}#${boundaries[site].role}">${boundaries[site].name} 부품이 맡는 일과 반례 ↗</a>`:'';
  const rows=record.steps.map(({action,result})=>`<tr><th scope="row">${esc(action)}</th><td>${esc(result)}</td></tr>`).join('');
  return `<section class="reasons recheck"><h2>다시 검사한 동작</h2>
    <p>${esc(record.summary)}</p>${draftNote(id,model)}
    <table><caption>${screenLabel(id,model)} · ${modelRunAt(id,model)?'독립 설계':'이전 시안'} · ${record.widths.join('px / ')}px · 화면결 v${esc(pluginVersion)}로 재검사 · ${stamp}</caption>
    <thead><tr><th scope="col">조작 순서</th><th scope="col">화면에서 확인한 결과</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="context">두 화면 폭에서 같은 결과를 확인했습니다. ${site?'실제 서비스가 아니라 시안을 검사한 기록입니다.':'당시 자료로 만든 이전 시안을 검사했습니다. 현재 원본 사이트의 동작이나 이용 가능 여부를 보장하지 않습니다.'}${link}</p></section>`;
}
