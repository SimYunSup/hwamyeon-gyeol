import type { Box, Snapshot } from './observe-screen.ts';
import { effectCount, generatedFact, generatedTogether, inputControls, restoreSummary, type InputCheck, type InputProbe } from './input-checks.ts';
import { regionImages } from './domain-discovery.ts';
import { inputDesigns, type InputDesign } from './input-design.ts';
import { unitLabel } from './unit-rules.ts';
import { taskDesigns, taskSummary, type TaskDesign } from './task-design.ts';

const names = { sliderInput: '슬라이더·숫자 입력', dimensionInput: '너비·높이 입력', hexColorInput: '색상 선택·HEX 입력' } as const;
const verifiedAction: Record<InputCheck['kind'], string> = {
  sliderInput: '슬라이더→숫자 칸, 숫자 칸→슬라이더를 각각 변경하고 양쪽 값의 반응을 확인했습니다. 시작값을 복원했습니다.',
  dimensionInput: '비율 잠금·해제 상태에서 너비와 높이를 각각 변경해 반대쪽 반응을 확인했습니다. 시작값과 잠금 상태를 복원했습니다.',
  hexColorInput: '브라우저의 색상 입력과 HEX 코드를 각각 바꿔 같은 색을 가리키는지 확인한 뒤 시작값을 복원했습니다. 운영체제의 색상 선택 창이나 대비 산식을 검사한 것은 아닙니다.',
};
const results: Record<Exclude<InputCheck['status'], 'verified'>, string> = {
  oneWay: '한쪽 조작에서만 연동이 확인돼 양방향 동작은 미확인입니다.',
  independent: '한쪽을 바꿨을 때 함께 바뀌는 입력이 없었습니다.',
  ambiguous: '조작 뒤 반응을 한 관계로 판단할 수 없어 미확인입니다.',
  unavailable: '대상은 찾았으나 조작 가능 여부나 값의 반응을 확인하지 못했습니다.',
  notRestored: '시작 상태로 복원하지 못했습니다. 안전을 위해 이후 대상은 조작하지 않았습니다.',
  limit: '추가 대상은 확인 한도에 도달해 조작하지 않았습니다.',
};
const badges: Record<InputCheck['status'], string> = {
  verified: '조작 검증', oneWay: '한 방향만', independent: '연동 미확인', ambiguous: '판단 불가',
  unavailable: '조작 불가', notRestored: '복원 실패', limit: '미시도',
};
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const same = (left: Box, right: Box) => left.every((value, index) => value === right[index]);
const screenOf = (screen?: number) => screen ?? 0;

type Images = ReadonlyMap<string,{ref:string}>;
function checkCaptures(images: Images, check: InputCheck, screen: number) {
  const found = new Set<string>();
  return check.boxes.flatMap((box, index) => {
    const ref=images.get(`${screen+1}:${box}`)?.ref;
    if (!ref || found.has(ref)) return [];
    found.add(ref);
    return [{ref, label: `조작 전 원본 · ${inputControls[check.kind][index]}`}];
  });
}

function effectPanel(snapshot:Snapshot, probe:InputProbe, screen:number, images:Images, designs:InputDesign[]) {
  if (!probe.effects) return '';
  const effects=probe.effects;
  const {nodes,attempted,limited,notRestored}=effects;
  const together=generatedTogether(probe);
  const labels={number:'숫자 칸',slider:'슬라이더',output:'결과 표시',code:'CSS 코드',preview:'미리보기'};
  const studies=effects.units ?? [];
  const unitNames=new Map(studies.flatMap(study=>study.fields.map(f=>[f.node,unitLabel(f.unit)] as const)));
  const mutual=nodes.length>1 && nodes.every(node=>node.affects.length===nodes.length-1);
  const rows=nodes.map(({box,kind,affects},i)=>{
    const ref=images.get(`${screen+1}:${box}`)?.ref;
    const region=affects.length ? snapshot.domainRegions?.findIndex(r=>screenOf(r.screen)===screen &&
      r.signals.includes('inputResponse') && same(r.box,box)) : undefined;
    const generation=affects.length?generatedFact(effects,i):'';
    const both=[],forward=[];
    for (const target of affects) {
      if (nodes[target].affects.includes(i)) both.push(target+1);
      else forward.push(target+1);
    }
    return `<div class="effect-node" id="input-effects-${screen}-${i}">
      <div class="effect-original">${ref?`<span data-capture="${ref}"></span>`:`<small>위치 ${box[0]}, ${box[1]}</small>`}</div>
      <div><b>${i+1}. ${unitNames.get(i) ?? labels[kind]}</b>
      ${generation?`<p class="effect-generation">${generation}</p>`:''}
      ${!mutual && both.length?`<p>양방향 확인 · ${both.join(', ')}번</p>`:''}
      ${forward.length?`<p>바꾸면 ${forward.join(', ')}번이 반응</p>`:''}
      ${!affects.length?`<p>${nodes.flatMap((node,j)=>node.affects.includes(i)?[j+1]:[]).join(', ')}번 입력에 반응</p>`:''}</div>
      ${region!==undefined && region>=0?`<a href="#region-${region+1}">${i+1}번과 함께 바뀐 원본 보기</a>`:''}
    </div>`;
  }).join('');
  return `<section class="input-effects" id="input-effects-${screen}" aria-labelledby="effects-title-${screen}">
    <h3 id="effects-title-${screen}">입력 반응 · ${attempted}곳 조작 · ${effectCount(probe)}개 방향 확인</h3>
    ${effects.unreachable?`<p class="effect-stop">입력란 ${effects.unreachable}곳이 가려져 있거나 조작할 수 없었습니다. 입력에 반응하지 않는다는 뜻은 아닙니다.</p>`:''}
    ${studies.map(study=>{
      const status=study.status==='confirmed' ? `표준 환산식과 표시 자릿수 확인 · 별도 시험값 ${study.trials.length}개` :
        study.status==='mismatch' ? '표준 환산과 다름 · 계산 적용 안 함' :
        study.status==='notRestored' ? '원본 복원 실패 · 단위 검사 중단' : '시험 근거 부족 · 계산 미검증';
      const cases = study.status === 'confirmed' ? study.recovery : undefined;
      const recovery = cases?.length
        ? ` · 오류와 복구 ${cases.filter(c => !c.issue).length}/${cases.length}건 관찰`
        : study.status === 'confirmed' ? ' · 오류와 복구 미확인' : '';
      return `<p>${study.fields.map(f=>f.unit).join(' · ')} — ${status}${recovery}</p>`;
    }).join('')}
    ${designs.filter(d=>d.screen===screen).map(d=>`<a class="effect-design" href="#component-${d.id}">${d.title} 설계안 보기 · ${d.label}</a>`).join('')}
    ${together?`<p class="effect-generation">입력 ${together}곳에서 CSS 코드와 미리보기가 함께 바뀌었습니다. 생성된 코드를 따로 실행해 결과를 대조한 것은 아닙니다.</p>`:''}
    ${mutual?`<p><b>입력 ${nodes.length}곳 모두 양방향으로 연결됩니다.</b> 어느 한 곳에 서로 다른 두 값을 넣어도 나머지 ${nodes.length-1}곳이 따라 바뀌었고, 매번 처음 상태로 돌아왔습니다.</p>`:
      nodes.length?'<p>아래 번호는 조작 전 원본입니다. 서로 다른 두 값을 넣고 매번 처음 상태로 돌렸습니다. 두 곳을 각각 바꿔 같은 관계를 확인한 경우에만 양방향으로 표시합니다.</p>':
      notRestored?'':'<p>다른 입력이나 결과 표시가 일관되게 따라 바뀌는지 확인하지 못했습니다.</p>'}
    ${notRestored?`<p class="effect-stop"><b>${restoreSummary(effects)}</b><br>이 화면의 추가 조작을 중단했습니다. 마지막 조작은 집계에서 제외했습니다.</p>`:''}
    ${limited?'<p>검사 한도에 도달해 일부 위치는 확인하지 않았습니다.</p>':''}
    ${rows}
  </section>`;
}

function taskPanel(probe:InputProbe, screen:number, images:Images, tasks:TaskDesign[]) {
  if (probe.skipped) return '';
  const rows = tasks.filter(d=>d.screen===screen).map(({id,label,study})=>{
    const boxes = study.kind==='sum'
      ? [...study.fields.map(field=>field.node),study.target].map(node=>probe.effects!.nodes[node].box)
      : [...study.boxes, study.countBox, ...(study.noticeBox ? [study.noticeBox] : [])];
    const captures=boxes.map((box,i)=>{
      const ref=images.get(`${screen+1}:${box}`)?.ref;
      const inputCount=study.kind==='sum'?study.fields.length:study.boxes.length;
      const name=i<inputCount ? `${i+1}번 ${study.kind==='sum'?'입력':'선택지'}` :
        study.kind==='sum'?'합계':i===inputCount?'선택 개수':'안내 문구';
      return `<div class="effect-node"><div class="effect-original">${ref?`<span data-capture="${ref}"></span>`:`<small>위치 ${box[0]}, ${box[1]}</small>`}</div><b>${name}</b></div>`;
    }).join('');
    return `<a class="effect-design" href="#component-${id}">${label} 설계안 보기</a>${captures}`;
  });
  const unavailable=probe.effects?.unreachable ? `<p>가려졌거나 조작할 수 없는 입력란 ${probe.effects.unreachable}곳을 제외했습니다.</p>` : '';
  const stopped=probe.effects?.notRestored ? `<p>${restoreSummary(probe.effects)} · 검사 중단</p>` : '';
  return `<section class="input-effects" id="input-effects-${screen}"><h3>원본에서 확인한 동작</h3>
    <p>${escape(taskSummary(probe,tasks))}</p>${unavailable}${stopped}${rows.join('')}
    ${!rows.length?'<p>입력과 결과를 안전하게 확인하지 못한 경우에는 예시 계산이나 임의의 안내를 대신 넣지 않습니다.</p>':''}</section>`;
}

function scope(probe: InputProbe | null | undefined) {
  if (!probe) return '검증 기록 없음 · 이전에 수집한 화면';
  if (probe.skipped === 'structureOnly') return '구조만 기록한 화면 · 입력 조작 제외';
  if (probe.skipped === 'foreground') return '전경 화면 제약 · 입력 조작 제외';
  if (probe.skipped === 'interrupted') return '수집 중단 · 이후 입력 조작 제외';
  if (probe.sample === 'unavailable') return '오프라인 예제 이미지를 열지 못해 입력 조작 제외';
  if (probe.effects?.unreachable && !probe.effects.attempted) return `조작 불가 · 입력란 ${probe.effects.unreachable}곳`;
  if (probe.tasks) return '요청한 동작 검사';
  if (!probe.checks.length && !probe.effects) return '자동 조작 대상 없음';
  return '';
}

export function inputCheckPanel(snapshot: Snapshot, designs = inputDesigns(snapshot), tasks = taskDesigns(snapshot)): string {
  const probes = snapshot.inputProbes;
  if (!probes) return '';
  const images=regionImages(snapshot);
  const directions=probes.reduce((sum,p)=>sum+effectCount(p),0);
  const stopped=probes.some(p=>p?.effects?.notRestored);
  const all = probes.flatMap(probe => probe?.checks ?? []);
  const verified = all.filter(check => check.status === 'verified').length;
  const uncertain = all.filter(check => ['oneWay', 'independent', 'ambiguous', 'notRestored'].includes(check.status)).length;
  const unavailable = all.filter(check => check.status === 'unavailable').length;
  const notRestored = all.filter(check => check.status === 'notRestored').length;
  const limited = all.filter(check => check.status === 'limit').length;
  // Static observations overlap with probes: they are not additional verified controls.
  const staticCount = probes.reduce((n,p)=>n+(p?.structural??0),0);
  const runnable = new Set(snapshot.pieces?.map(p=>`${p.screen??0}:${p.kind}`));
  const rows = probes.map((probe, screen) => {
    const label = snapshot.screens?.[screen] ?? `화면 ${screen + 1}`;
    const checks = probe?.checks ?? [];
    const count = checks.filter(check => check.status === 'verified').length;
    const note = scope(probe);
    const shown=new Set<InputCheck['kind']>();
    const entries = checks.map((check, index) => {
      const repeat=check.status==='verified' && shown.has(check.kind);
      if (check.status==='verified') shown.add(check.kind);
      const id = `input-check-screen-${screen}-result-${index}`;
      const image = check.status === 'verified' ? checkCaptures(images, check, screen) : [];
      const figures = image.map(({ref, label}) =>
        `<figure><span data-capture="${ref}"></span><figcaption>${label}</figcaption></figure>`).join('');
      const demo = !repeat && runnable.has(`${screen}:${check.kind}`) && check.status === 'verified'
        ? `<a href="#component-${check.kind}">실행 가능한 ${names[check.kind]} 보기</a>` : '';
      return `<li id="${id}" data-input-kind="${check.kind}" data-input-status="${check.status}" tabindex="-1">
        <div class="input-check-result"><b>${check.status === 'limit' ? '추가 대상' : `${index+1}. ${names[check.kind]}`}</b>
          <span class="input-check-badge${check.status === 'verified' ? ' verified' : ''}">${badges[check.status]}</span>${demo}</div>
        ${repeat?'':`<p>${check.status === 'verified' ? verifiedAction[check.kind] : results[check.status]}</p>`}
        ${check.status === 'verified' ? `<div class="input-check-images" aria-label="조작 전 원본 이미지">${figures || '<small>조작 전 원본 이미지 미수집</small>'}</div>` : ''}
      </li>`;
    }).join('');
    return `<details class="input-check-screen" data-input-screen="${screen}">
      <summary><b><bdi>${escape(label)}</bdi></b><span>${note || `조합 검증 ${count}건 · 미확인 ${checks.length - count - checks.filter(check => check.status === 'limit').length}건${checks.some(check => check.status === 'limit') ? ' · 추가 대상 미시도' : ''}`}${probe?.effects && !probe.tasks?` · 입력 반응 ${effectCount(probe)}개 방향`:''}${probe?.effects?.notRestored?' · 복원 실패':''}</span></summary>
      ${probe?.sample==='loaded'?'<p>하네스가 만든 1,200 × 800 PNG를 네트워크 차단 후 열었습니다.</p>':''}
      ${entries ? `<ul>${entries}</ul>` : ''}
      ${probe?.tasks ? taskPanel(probe,screen,images,tasks) : probe ? effectPanel(snapshot,probe,screen,images,designs) : ''}
    </details>`;
  }).join('');
  const focused = probes.filter(probe=>probe?.tasks).length;
  const matched = tasks.filter(task=>task.replay?.status==='match').length;
  const onlyTasks = focused > 0 && probes.every(probe=>!probe || probe.tasks);
  const summary = [
    focused && `동작 검사 ${focused}개 화면 · 설계안 ${matched}건 일치`,
    !onlyTasks && `조작 검증 ${verified}건 · 시도 후 미확인 ${uncertain}건${notRestored ? ` (복원 실패 ${notRestored}건 포함)` : ''}`,
    unavailable && `조작 미확인 ${unavailable}건`,
    limited && `추가 대상 미시도 ${limited}건`,
    !onlyTasks && directions && `입력 반응 ${directions}개 방향`,
    stopped && '입력 반응 검사 중 복원 실패',
  ].filter(Boolean).join(' · ');
  const description = onlyTasks ? '설계안에서 원본과 같은 조작을 반복한 결과와 초점을 대조합니다. 원본 이미지는 조작하기 전에 수집합니다.' :
    `조작 전 구조로 추정한 입력 ${staticCount}곳. 네트워크를 끊고 조작한 뒤 시작 상태까지 복원한 경우만 셉니다. 입력 반응은 확인한 변화의 방향이며, 새 컴포넌트나 공용화 승인을 뜻하지 않습니다.`;
  return `<details id="inputChecks" class="input-checks" aria-labelledby="inputChecksTitle">
    <summary><strong id="inputChecksTitle">자동 입력 검증</strong>
      <span>${summary}</span></summary>
    <div class="input-check-body">
      <p>${description}</p>
      ${rows || '<p>입력 검증 기록이 있는 화면이 없습니다.</p>'}
    </div>
  </details>`;
}
