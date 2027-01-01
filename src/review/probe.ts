import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { captureProbedPage, captureSettings, captureViewport } from '../screen/capture-screen.ts';
import { surveyScreens } from '../screen/screen-survey.ts';
import { generate } from '../screen/screen-system.ts';
import { replaySummary } from '../screen/input-design.ts';
import { effectCount, generatedTogether, inputControls, probeTasks, restoreSummary, verifiedInputs, type InputProbe } from '../screen/input-checks.ts';
import { taskSummary } from '../screen/task-design.ts';
import { findingHTML, type Finding } from '../screen/task-finding.ts';
import { regionImages } from '../screen/domain-discovery.ts';
import { brandReview } from './brand.ts';

const usage=`hwamyeon-gyeol probe URL [URL ...] [--task sum] [--task selection] [--out DIR] [--viewport 390x844] [--hide-ads]
  --task sum: 여러 숫자 칸과 합계를 검사합니다.
  --task selection: 안전한 선택 묶음의 개수와 안내 변화를 검사합니다. 두 옵션을 함께 쓰면 두 동작만 검사합니다.
hwamyeon-gyeol probe --example temperature|inputs [--out DIR] [--viewport 390x844]`;
const examples = {temperature:'온도 변환', inputs:'탐방 인원과 준비물'};
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
type Result={host:string; route?:string; path?:string; topic?:string; probe?:InputProbe; issue?:string; preview?:string;
  designs?: {id:string; title:string; finding?:Finding}[]; replay?: string};

function index(results:Result[], example:boolean, focused:boolean) {
  const findings=results.flatMap(r=>r.designs?.flatMap(d=>d.finding?[d.finding]:[])??[]);
  const passing=findings.filter(f=>f.outcome==='preserved').length;
  const totals=verifiedInputs(results.flatMap(r=>r.probe?.checks??[]));
  const responses=results.reduce((sum,r)=>sum+effectCount(r.probe),0);
  const joint=results.reduce((sum,r)=>sum+generatedTogether(r.probe),0);
  const rows=results.map(({host,route,path,topic,probe,issue,preview,designs,replay},i)=>{
    const confirmed=verifiedInputs(probe?.checks??[]);
    const messages=[];
    if (issue) messages.push(escape(issue));
    if (probe?.skipped==='structureOnly') messages.push('개인정보 보호 · 구조만 수집');
    if (probe?.skipped==='foreground') messages.push('다른 화면이 가려 조작하지 않음');
    if (probe?.skipped==='interrupted') messages.push('조작 중 화면이 바뀌거나 중단됨');
    if (probe?.sample==='unavailable') messages.push('오프라인 예제 열기 실패');
    if (probe?.effects?.unreachable) messages.push(`입력란 ${probe.effects.unreachable}곳이 가려져 있거나 조작할 수 없어 확인하지 못함`);
    if (confirmed) messages.push(confirmed);
    const uncertain=probe?.checks.filter(c=>c.status!=='limit'&&c.status!=='verified').length??0;
    if (uncertain) messages.push(`미확인 ${uncertain}건`);
    const directions=effectCount(probe);
    const together=generatedTogether(probe);
    if (together) messages.push(`코드와 미리보기가 함께 바뀐 입력 ${together}곳`);
    const nodes=probe?.effects?.nodes;
    if (!focused) {
      if (directions && nodes?.every(n=>n.affects.length===nodes.length-1)) messages.push(`입력 ${nodes.length}곳 모두 양방향 연동`);
      else if (directions) messages.push(`입력 반응 ${directions}개 방향`);
      else if (probe?.effects?.attempted && !probe.effects.notRestored) messages.push(`추가 입력 ${probe.effects.attempted}곳에서 반응 미확인`);
    }
    if (probe?.effects?.notRestored) messages.push(`${restoreSummary(probe.effects)} · 검사 중단`);
    else if (probe?.checks.some(c=>c.status==='notRestored')) messages.push('원상복구 실패로 중단');
    if (probe?.effects?.limited || probe?.checks.some(c=>c.status==='limit')) messages.push('일부 한도 초과');
    if (!messages.length && !focused) messages.push('조작할 수 있는 입력 조합을 찾지 못함');
    const details = designs?.flatMap(({id,title,finding})=>finding ?
      [`<div class="finding">${findingHTML(finding)}<a href="${path}#component-${id}">${escape(title)} · 단계별로 보기 ↗</a></div>`] : []).join('');
    return `<article${focused?' class="focused"':''}><div>${results.length>1?`<small>${i+1} / ${results.length}</small>`:''}<h2>${escape(host)}</h2>
      ${route && route!=='/'?`<small>${escape(route)}</small>`:''}
      ${messages.length ? `<p class="${!focused && (confirmed||directions)?'ok':''}">${messages.join(' · ')}</p>` : ''}
      ${replay ? `<p>${escape(replay)}</p>` : ''}
      ${!focused && probe?.structural?`<small>조작 전 구조 추정 ${probe.structural}곳</small>`:''}</div>
      ${focused ? '' : preview?`<a class="preview" href="${path}${topic}"><img src="${preview}" alt="자동 검사 전 원본"></a>`:'<span></span>'}
      ${path?`<div style="display:grid;gap:8px">${designs?.filter(d=>!d.finding).map(d=>`<a class="open" href="${path}#component-${d.id}">${escape(d.title)} 설계안 ↗</a>`).join('')??''}
        ${focused ? `<a class="open" href="${path}${probe?.tasks && !probe.skipped?'#input-effects-0':'#inputChecks'}">검사 근거 보기 ↗</a>` : `
        ${confirmed||!directions?`<a class="open" href="${path}${topic}">${confirmed?'컴포넌트와 근거':'검사 내역'} 보기 ↗</a>`:''}
        ${directions?`<a class="open" href="${path}#input-effects-0">입력 반응 보기 ↗</a>`:''}`}</div>`:''}${details??''}</article>`;
  }).join('');
  return brandReview(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>화면결 · 입력 자동 검사</title><!-- brand-style -->
    <style>
      @media(min-width:701px){article.focused{grid-template-columns:minmax(0,1fr) auto}}
      .finding{grid-column:1/-1;border-top:1px solid #dce5ee;padding:18px 0 4px;line-height:1.6}
      .finding strong{color:#124f8e;font-size:18px}.finding [data-outcome=withheld] strong{color:#8d401a}
      .finding dl{margin:10px 0 12px;display:grid;grid-template-columns:5em minmax(0,1fr);gap:6px 10px}
      .finding dt,.finding a{font-weight:700}.finding dd{margin:0;color:#344d67}
      @media(max-width:500px){.finding dl{grid-template-columns:1fr;gap:2px}.finding dd{margin-bottom:6px}}
    </style>
    <style>*{box-sizing:border-box}body{margin:0;background:#f6f8fb;color:#1d2838;font:16px/1.5 var(--font-ui);word-break:keep-all;overflow-wrap:anywhere}header{background:white;border-bottom:1px solid #dae2ec}header>div,main{width:min(92vw,1050px);margin:auto}header>div{display:flex;align-items:center;gap:18px;padding:16px 0;color:#50637a}main{padding:32px 0}h1{font-size:clamp(22px,3vw,32px);line-height:1.35;margin:0;letter-spacing:-.04em}h2{font-size:19px;margin:3px 0}p{color:#465c74;margin:6px 0}main>p{margin:12px 0 24px}article{display:grid;grid-template-columns:minmax(0,1fr) 33% 180px;gap:18px;align-items:center;border:1px solid #dce5ee;background:white;border-radius:13px;padding:18px 22px;margin:12px 0}small{color:#536a85}a{color:#165798;text-underline-offset:4px}.open{justify-self:end;font-weight:700}.preview{display:grid;place-items:center;background:#f5f7f9;padding:10px;border-radius:9px}.preview img{max-width:100%;max-height:116px}.ok{color:#03604e;font-weight:700}@media(max-width:700px){article{grid-template-columns:100%;gap:10px;padding:16px}.open{justify-self:start}article>span{display:none}}</style></head>
    <body><header><div><span class="wordmark"><!-- wordmark --></span>입력 자동 검사</div></header><main>
    <h1>${focused ? passing ? `원본과 같은 동작 ${passing}건` : '원본과 일치한 설계안이 없습니다' :
      findings.some(f=>f.outcome==='changed') ? '원본에서 바꾼 동작과 검사 결과' : [totals && `${totals} 확인`,
      joint?`코드와 미리보기가 함께 바뀐 입력 ${joint}곳`:'',responses?`입력 반응 ${responses}개 방향`:''].filter(Boolean).join(' · ')||'검증된 입력 조합이나 반응이 없습니다'}</h1>
    <p>${example ? '화면결의 <a href="original.html">연습용 원본</a>을 오프라인에서 조사했습니다. 실제 서비스의 결과가 아닙니다.' : `주소 ${results.length}개를 각각 새 브라우저에서 조사했습니다.`}
    ${focused ? '원본에서 입력 순서와 결과를 기록한 뒤, 설계안에 같은 조작을 반복했습니다. 원본을 복원하지 못한 동작은 제외했습니다.' :
      '네트워크를 끊고 조작한 뒤 원래 상태로 돌린 경우만 셉니다. 입력 반응은 바꾼 곳에서 따라 바뀐 곳으로 한 방향씩 세며, 새 컴포넌트 수나 검출률이 아닙니다.'}</p>${rows}</main></body></html>`);
}

// The bundled exercise is opt-in, never a substitute for an inaccessible URL.
async function bundledExample(root: string, example:keyof typeof examples, viewport?: string) {
  const inputs = example === 'inputs';
  const original = readFileSync(new URL(inputs ? './forms-original.html' : './temperature-original.html', import.meta.url), 'utf8');
  const size = captureViewport(viewport);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({...captureSettings, viewport:size, offline:true, serviceWorkers:'block'});
    await page.setContent(original);
    const data = await captureProbedPage(page, false, undefined, inputs ? ['sum','selection'] : undefined);
    data.project = `화면결 연습용 원본 · ${examples[example]}`;
    mkdirSync(root, {recursive:true});
    writeFileSync(join(root,'original.html'), original, {mode:0o600});
    return data;
  } finally {
    await browser.close();
  }
}

export async function probeCommand(args: string[]) {
  const {values,positionals}=parseArgs({args,allowPositionals:true,options:{out:{type:'string'},viewport:{type:'string'},
    'hide-ads':{type:'boolean'},example:{type:'string'},task:{type:'string',multiple:true},help:{type:'boolean',short:'h'}}});
  if (values.help) {console.log(usage);return;}
  const tasks=probeTasks(values.task);
  if (values.example!==undefined && (values.example!=='temperature' && values.example!=='inputs' ||
      positionals.length || values['hide-ads'] || tasks)) throw Error(usage);
  const example=values.example;
  const focused=!!tasks || example==='inputs';
  const urls=positionals.map(s=>{
    const url=URL.parse(s);
    if (!url || !['https:','http:'].includes(url.protocol) || url.username || url.password) throw Error(usage);
    return url;
  });
  if (!urls.length && !example) throw Error(usage);
  if (new Set(urls.map(u=>u.href)).size!==urls.length) throw Error('같은 URL은 한 번만 입력하세요.');
  const root=values.out??'out/probe';
  if (!root.trim()) throw Error('--out 저장 위치가 필요합니다.');
  const targets = example ? [null] : urls;
  const results:Result[]=new Array(targets.length);
  const queue=targets.entries();
  async function next() {
    for (const [i,url] of queue) {
      const host=url?.host ?? `화면결 연습용 원본 · ${examples[example!]}`;
      let data;
      try {
        // Never pool origins, decisions, authentication or browser state.
        data=url ? await surveyScreens([url.href],{scope:'listed',probeInputs:true,tasks,viewport:values.viewport,hideAds:values['hide-ads']})
          : await bundledExample(root,example!,values.viewport);
      } catch (error) {
        if (!(error instanceof Error)) throw error;
        const issue=error.message.startsWith('지원하지 않는 스타일 값:') ? '지원하지 않는 스타일로 보드 생성 제외'
          : error.message.startsWith('수집된 화면이 없습니다.') ? error.message : undefined;
        if (!issue) throw error;
        results[i]={host,issue};
        console.log(`${host} · ${issue}`);
        continue;
      }
      const probe=data.inputProbes![0]!;
      const first=data.pieces?.find(p=>p.variant==='linked' && Object.hasOwn(inputControls,p.kind));
      const dir=join(root,String(i+1));
      const {inputDesigns, taskDesigns}=await generate(data,dir);
      const replay=focused ? taskSummary(probe,taskDesigns) : replaySummary(inputDesigns);
      const designs=[
        ...inputDesigns.map(({id,title,replay})=>({id,title,finding:replay?.finding})),
        ...taskDesigns.map(({id,label,finding})=>({id,title:label,finding})),
      ];
      writeFileSync(join(dir,'screens.json'),JSON.stringify(data),{mode:0o600});
      const box=focused ? undefined : probe.effects?.nodes.find(node=>node.affects.length)?.box;
      const preview=first?.image??(box?regionImages(data).get(`1:${box}`)?.image:undefined);
      results[i]={host,route:data.survey?.pages[0].name,probe,path:`${i+1}/index.html`,preview,designs,replay,
        topic:first?`#component-${first.kind}`:designs.length?`#component-${designs[0].id}`:probe.effects?'#input-effects-0':'#inputChecks'};
      const blocked = probe.skipped==='structureOnly' ? '개인정보 보호 · 구조만 수집' :
        probe.skipped==='foreground' ? '다른 화면이 가려 조작하지 않음' :
        probe.skipped==='interrupted' ? '조작 중단' :
        probe.effects?.unreachable ? `입력란 ${probe.effects.unreachable}곳 조작 불가` : '';
      const summary=focused ? '' : `${verifiedInputs(probe.checks)||'검증한 입력 조합 없음'} · 입력 반응 ${effectCount(probe)}개 방향 · 코드와 미리보기 함께 변경 ${generatedTogether(probe)}곳 · `;
      console.log(`${host} · ${blocked ? `${blocked} · ` : ''}${summary}자동 설계안 ${designs.length}개${replay ? ` · ${replay}` : ''}${probe.effects?.notRestored?` · ${restoreSummary(probe.effects)} · 검사 중단`:''}`);
      for (const {finding} of designs) if (finding?.outcome==='changed') console.log(`바꾼 동작 · ${finding.source} → ${finding.proposal} ${finding.evidence}`);
    }
  }
  await Promise.all(Array.from({length:Math.min(3,targets.length)},next));
  mkdirSync(root,{recursive:true});
  const output=join(root,'index.html');
  writeFileSync(output,index(results,!!example,focused),{mode:0o600});
  console.log('입력 자동 검사 · '+output);
  if (!results.some(r=>r.path)) process.exitCode=2;
}
