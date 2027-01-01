import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isSurfaceLimit } from './observe-screen.ts';
import { createHash } from 'node:crypto';
import { candidatesFor, createReview } from './screen-review.ts';
import type { ReviewInput } from './screen-review.ts';
import { buildScales } from './screen-scales.ts';
import { radiusReports } from './screen-radii.ts';
import { currentSystem } from './screen-baseline.ts';
import { mountBoard } from './screen-board.ts';
import { brandReview } from '../review/brand.ts';
import { replayDesigns } from '../review/design-replay.ts';
import { componentInventory, pieceLabel } from './screen-inventory.ts';
import { mountInventory } from './inventory-board.ts';
import { componentLibrary } from './component-library.ts';
import { mountTransitionProof, transitionImages } from './transition-proof.ts';
import { research as studies, researchFor } from './ux-research.ts';
import { surveyPanel } from './survey-panel.ts';
import { inputCheckPanel } from './input-check-panel.ts';
import { conversionBlocked, inputDesigns, type InputDesign } from './input-design.ts';
import { validUnitStudies } from './unit-evidence.ts';
import { validSumStudies } from './sum-study.ts';
import { validSelectionStudies } from './selection-study.ts';
import { taskDesigns } from './task-design.ts';
import { inputControls, maxEffectNodes, maxEffectSources, previewProperties, restoreIssues } from './input-checks.ts';
import { discoveryPanel, discoveryRegions, questions, questionsFor, structures } from './domain-discovery.ts';
import { inspectImage } from './screen-inspector.ts';
import { buildPlans } from './screen-structure.ts';
import { styleKeys } from './screen-matches.ts';
import { generationIndex, generationPanel, validateGeneration } from './screen-generations.ts';
import { childCandidates } from './screen-children.ts';
import { guardrail, observationIssue, pointerLabels, retentionFor, validateEvidence } from './screen-evidence.ts';
import type { ExtractionEvidence } from './screen-evidence.ts';

import type { Box, Snapshot } from './observe-screen.ts';
const labels = new Map(
  Object.entries({
    button: '버튼',
    link: '링크',
    heading: '제목',
    text: '본문',
    input: '입력',
    checkbox: '체크박스',
    radio: '라디오',
    toggle: '스위치',
    slider: '슬라이더',
    spinbutton: '숫자 조절',
    colorInput: '색상 선택',
    select: '선택 목록',
    textarea: '여러 줄 입력',
    label: '레이블',
    summary: '접기·펼치기',
    meter: '측정 막대',
    progress: '진행 막대',
    statusHistoryBar: '상태 이력 막대',
    table: '표',
    cell: '표 셀',
    navigation: '탐색',
    dialog: '대화상자',
    card: '카드',
    group: '그룹',
    tab: '탭',
    menuitem: '메뉴 항목',
    icon: '아이콘',
    image: '이미지',
    notice: '안내',
  }),
);
const kinds = new Map(
  Object.entries({
    'font-family': 'font',
    'font-size': 'size',
    'font-weight': 'weight',
    'line-height': 'leading',
    padding: 'inset',
    'border-radius': 'radius',
    'border-width': 'stroke',
    color: 'color',
    'background-color': 'color',
    'border-color': 'color',
  }),
);
function validBox(box: Box) {
  return (
    Array.isArray(box) &&
    box.length === 4 &&
    box.every(Number.isFinite) &&
    box[0] >= 0 &&
    box[1] >= 0 &&
    box[2] > 0 &&
    box[3] > 0
  );
}
function validateCapture(entry: { box?: Box; image?: string }) {
  if (entry.box !== undefined && !validBox(entry.box)) throw Error('잘못된 화면 경계');
  if (
    entry.image !== undefined &&
    (!entry.box ||
      typeof entry.image !== 'string' ||
      !/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(entry.image))
  )
    throw Error('WebP 화면 조각이 필요합니다.');
}
function validateSurvey({survey, screens}: Snapshot) {
  if (survey === undefined) return;
  const invalid = () => Error('화면 조사 범위와 수집된 화면이 일치하지 않습니다.');
  if (!survey || !['site', 'listed'].includes(survey.scope) || !Array.isArray(survey.pages)) throw invalid();
  let captured = 0;
  for (const [i, page] of survey.pages.entries()) {
    if (!page || typeof page.name !== 'string' || !page.name.trim() ||
        (page.manual !== undefined && (page.manual !== true || page.from !== undefined)) ||
        (page.structureOnly !== undefined && (page.structureOnly !== true || page.screen === undefined)) ||
        (page.from !== undefined && (!Number.isSafeInteger(page.from) || page.from < 0 || page.from >= i)))
      throw invalid();
    if (page.result === 'captured') {
      if (page.screen !== captured || (screens && screens[captured] !== page.name)) throw invalid();
      captured++;
    } else if (page.result === 'duplicate') {
      if (!Number.isSafeInteger(page.screen) || page.screen! < 0 || page.screen! >= captured) throw invalid();
    } else if (!['skipped', 'failed', 'pending'].includes(page.result) || page.screen !== undefined ||
               typeof page.reason !== 'string' || !page.reason.trim()) throw invalid();
  }
  if (captured !== (screens?.length ?? 1)) throw invalid();
}
function validate(s: Snapshot) {
  if (
    s?.schema !== 'screen-styles/1' ||
    !Array.isArray(s.variants) ||
    (!s.variants.length && !s.pieces?.length && !s.domainRegions?.length) ||
    !Array.isArray(s.groups) ||
    !Array.isArray(s.viewport) ||
    s.viewport.length !== 2 ||
    !s.viewport.every((n) => Number.isSafeInteger(n) && n > 0)
  )
    throw Error('유효한 화면 관찰이 필요합니다.');
  if (
    s.project !== undefined &&
    (typeof s.project !== 'string' || !s.project.trim() || s.project.length > 80)
  )
    throw Error('프로젝트 이름이 잘못되었습니다.');
  if (
    s.screens !== undefined &&
    (!Array.isArray(s.screens) ||
      s.screens.length < 2 ||
      s.screens.some(
        (n) => typeof n !== 'string' || !n.trim() || n !== n.trim() || /[\x00-\x1f\x7f]/.test(n),
      ) ||
      new Set(s.screens).size !== s.screens.length)
  )
    throw Error('서로 다른 화면 이름이 필요합니다.');
  validateSurvey(s);
  if (s.surfaceLimits !== undefined && (!Array.isArray(s.surfaceLimits) ||
      s.surfaceLimits.length !== (s.screens?.length ?? 1) ||
      s.surfaceLimits.some(limit => limit!==null && !isSurfaceLimit(limit))))
    throw Error('관찰한 전경 상태·양식 단계와 화면이 일치하지 않습니다.');
  const restricted = new Set(s.survey?.pages.filter(p => p.structureOnly).map(p => p.screen));
  if (s.inputProbes!==undefined) {
    const invalid=()=>Error('입력 자동 검사와 수집 화면이 일치하지 않습니다.');
    if (!Array.isArray(s.inputProbes) || s.inputProbes.length!==(s.screens?.length??1)) throw invalid();
    for (const [screen,probe] of s.inputProbes.entries()) {
      if (probe===null) continue;
      if (!probe || !Array.isArray(probe.checks) ||
          (probe.structural!==undefined && (!Number.isSafeInteger(probe.structural)||probe.structural<0)) ||
          (probe.sample!==undefined && !['loaded','unavailable'].includes(probe.sample)) ||
          (probe.skipped!==undefined && !['structureOnly','foreground','interrupted'].includes(probe.skipped)) ||
          (restricted.has(screen) && probe.skipped!=='structureOnly') ||
          (probe.skipped==='structureOnly' && probe.sample!==undefined) ||
          (probe.skipped && probe.skipped!=='interrupted' && probe.checks.length)) throw invalid();
      if (probe.tasks !== undefined && (!Array.isArray(probe.tasks) || !probe.tasks.length ||
          probe.tasks.some(name => name !== 'sum' && name !== 'selection') ||
          new Set(probe.tasks).size !== probe.tasks.length || probe.checks.length || probe.sample)) throw invalid();
      if (probe.selections !== undefined && (!probe.tasks?.includes('selection') || probe.skipped ||
          s.surfaceLimits?.[screen] || !validSelectionStudies(probe.selections))) throw invalid();
      if (probe.effects!==undefined) {
        const effects=probe.effects;
        if (!effects || probe.skipped || probe.sample==='unavailable' || s.surfaceLimits?.[screen] ||
            probe.checks.some(c=>c?.status==='notRestored') ||
            !Number.isSafeInteger(effects.attempted) || effects.attempted<0 || effects.attempted>maxEffectSources ||
            (effects.unreachable!==undefined && (!Number.isSafeInteger(effects.unreachable) || effects.unreachable<1 ||
              effects.unreachable+effects.attempted>maxEffectSources)) ||
            !Array.isArray(effects.nodes) || effects.nodes.length>maxEffectNodes ||
            (effects.limited!==undefined && effects.limited!==true) ||
            (effects.notRestored!==undefined && !validBox(effects.notRestored))) throw invalid();
        if (effects.unresolved!==undefined && (!effects.notRestored || !Array.isArray(effects.unresolved) ||
            !effects.unresolved.length || new Set(effects.unresolved).size!==effects.unresolved.length ||
            effects.unresolved.some(key=>typeof key!=='string' || !Object.hasOwn(restoreIssues,key)))) throw invalid();
        const positions=new Set<string>(), linked=new Set<number>();
        let sources=0;
        for (const [id,node] of effects.nodes.entries()) {
          if (!node || !validBox(node.box) || positions.has(String(node.box)) ||
              !['number','slider','output','code','preview'].includes(node.kind) || !Array.isArray(node.affects) ||
              new Set(node.affects).size!==node.affects.length ||
              node.affects.some(i=>!Number.isSafeInteger(i) || i===id || i<0 || i>=effects.nodes.length)) throw invalid();
          positions.add(String(node.box));
          if (node.affects.length) {
            if ((node.kind!=='number' && node.kind!=='slider') || String(node.box)===String(effects.notRestored)) throw invalid();
            sources++;
            linked.add(id);
            for (const i of node.affects) linked.add(i);
          }
        }
        if (linked.size!==effects.nodes.length || sources+Number(!!effects.notRestored)>effects.attempted) throw invalid();
        for (const [id,{kind,changes}] of effects.nodes.entries()) {
          if (kind!=='preview') {
            if (changes!==undefined) throw invalid();
            continue;
          }
          if (!Array.isArray(changes) || !changes.length) throw invalid();
          const remaining=new Set<number>();
          effects.nodes.forEach((node,i)=>{if (node.affects.includes(id)) remaining.add(i);});
          for (const change of changes) {
            if (!change || !remaining.delete(change.source) || !Array.isArray(change.properties) ||
                !change.properties.length || new Set(change.properties).size!==change.properties.length ||
                change.properties.some(key=>typeof key!=='string' || !Object.hasOwn(previewProperties,key))) throw invalid();
          }
          if (remaining.size) throw invalid();
        }
        if ((probe.tasks && (!probe.tasks.includes('sum') || effects.units !== undefined)) ||
            (effects.sums !== undefined && !probe.tasks?.includes('sum')) || !validSumStudies(effects) || !validUnitStudies(effects) ||
            (probe.selections !== undefined && (effects.notRestored || effects.sums?.some(s=>s.status==='notRestored')))) throw invalid();
      }
      for (const check of probe.checks) {
        if (!check || typeof check.kind!=='string' || !Object.hasOwn(inputControls,check.kind) ||
            !['verified','oneWay','independent','ambiguous','unavailable','notRestored','limit'].includes(check.status) ||
            !Array.isArray(check.boxes) || check.boxes.some(b=>!validBox(b)) ||
            check.boxes.length>inputControls[check.kind].length ||
            (check.locked!==undefined && (check.kind!=='dimensionInput' || typeof check.locked!=='boolean')) ||
            (check.status==='verified' && (check.boxes.length!==inputControls[check.kind].length ||
              new Set(check.boxes.map(String)).size!==check.boxes.length)) ||
            (check.status==='notRestored' && check!==probe.checks.at(-1))) throw invalid();
      }
    }
  }
  if (restricted.size && (s.variants.some(v => restricted.has(v.screen ?? 0) && (v.image || v.sample?.runs?.length)) ||
      s.groups.some(g => restricted.has(g.screen ?? 0) && g.image) ||
      s.pieces?.some(p => restricted.has(p.screen ?? 0) && p.image)))
    throw Error('구조만 관찰한 화면의 수집 범위에 이미지나 문구가 들어 있습니다.');
  if (s.captures !== undefined && (
    !Array.isArray(s.captures) ||
    s.captures.length !== (s.screens?.length ?? 1) ||
    s.captures.some((c) => c !== null && (
      !c || typeof c.run !== 'string' || !c.run.trim() || typeof c.source !== 'string' || !c.source.trim()
    ))
  )) throw Error('수집 회차 및 출처가 잘못되었습니다.');
  if (s.transitionTargets !== undefined && (!Array.isArray(s.transitionTargets) ||
    s.transitionTargets.some(t => !t || !['comparison','terms','period','carousel','steps','image-strip'].includes(t.kind) ||
      !validBox(t.box) || !Number.isSafeInteger(t.count) || t.count < 1 ||
      !Number.isFinite(t.minHeight) || t.minHeight < 0 || !Number.isFinite(t.fontSize) || t.fontSize < 0 ||
      (s.screens ? !Number.isSafeInteger(t.screen) || !s.screens[t.screen!] : t.screen !== undefined))))
    throw Error('잘못된 전환 검토 영역');
  const protectedSources = new Set<string>();
  for (const screen of restricted) {
    const capture = s.captures?.[screen!];
    if (capture) protectedSources.add(capture.source);
  }
  function checkBehavior(entry: ExtractionEvidence | undefined, screen?: number) {
    validateEvidence(entry);
    if (!entry) return;
    if (restricted.has(screen ?? 0) || protectedSources.has(entry.source) ||
        (entry.extraction && protectedSources.has(entry.extraction.counterexample.source)))
      throw Error('구조만 관찰한 화면에는 동작 원본을 연결할 수 없습니다.');
    const capture = s.captures?.[screen ?? 0];
    if (capture?.run !== entry.run || capture.source !== entry.source)
      throw Error('동작 근거와 화면의 수집 회차·출처가 일치하지 않습니다.');
  }
  function checkSource(index?: number) {
    if (s.screens ? !Number.isSafeInteger(index) || !s.screens[index!] : index !== undefined)
      throw Error('관찰 화면 번호가 잘못되었습니다.');
  }
  if (s.domainRegions !== undefined) {
    if (!Array.isArray(s.domainRegions)) throw Error('서비스 조사 영역 목록이 잘못되었습니다.');
    for (const region of s.domainRegions) {
      if (!region || !validBox(region.box) || !Number.isSafeInteger(region.count) || region.count < 1 ||
          (region.targets !== undefined && (!Array.isArray(region.targets) || !region.targets.length ||
            region.targets.some(box => !validBox(box)))) ||
          !Array.isArray(region.signals) || !region.signals.length ||
          region.signals.some(signal => typeof signal !== 'string' || !Object.hasOwn(questions, signal)) ||
          new Set(region.signals).size !== region.signals.length)
        throw Error('서비스 조사 영역의 위치·단서가 잘못되었습니다.');
      const {basis,signals,targets}=region;
      if (signals.includes('hexColorInput') && (signals.length !== 1 || region.count !== 1 ||
          targets?.length !== 1 || !s.inputProbes?.[region.screen ?? 0]?.checks.some(check =>
            check.kind === 'hexColorInput' && check.status === 'verified' &&
            String(check.boxes[0]) === String(region.box) && String(check.boxes[1]) === String(targets[0]))))
        throw Error('색상 선택과 HEX 입력의 검증 위치가 일치하지 않습니다.');
      if (signals.includes('inputResponse')) {
        const nodes=s.inputProbes?.[region.screen??0]?.effects?.nodes;
        const source=nodes?.find(n=>String(n.box)===String(region.box));
        if (!nodes || !source || signals.length!==1 || !targets || targets.length!==region.count ||
            source.affects.length!==targets.length ||
            source.affects.some((id,i)=>String(nodes[id].box)!==String(targets[i])))
          throw Error('입력 반응과 원본 위치가 일치하지 않습니다.');
      }
      const action = signals.includes('actionLimit') || signals.includes('actionScope');
      if (basis !== undefined || action) {
        if (typeof basis!=='string' || !Object.hasOwn(structures,basis) ||
            signals.length!==1 || signals[0]!==structures[basis].signal ||
            (action ? region.count!==1 : region.count<2) ||
            (basis==='comparisonRows' || signals[0]==='actionLimit' ? targets!==undefined : targets?.length!==1) ||
            (signals[0]==='actionScope' && String(targets![0])===String(region.box)))
          throw Error('관찰한 구성과 조사 영역의 단서가 일치하지 않습니다.');
      }
      if (region.swatchRGB !== undefined && (!region.signals.includes('colorDifference') ||
          !Number.isInteger(region.swatchRGB) || region.swatchRGB<0 || region.swatchRGB>0xffffff))
        throw Error('색상 표본의 계산색을 확인하세요.');
      if (region.dayCell !== undefined) {
        if (!validBox(region.dayCell) || !region.signals.some(s => s === 'graphicValue' || s === 'clockTimes' || s === 'paired'))
          throw Error('검토용 날짜 칸의 단서와 위치를 확인하세요.');
        const [x,y,w,h] = region.dayCell;
        const contains = ([left,top,width,height]: Box) =>
          x <= left && y <= top && x+w >= left+width && y+h >= top+height;
        if (w > s.viewport[0] || h > s.viewport[1] || !contains(region.box) || (region.targets && !region.targets.every(contains)))
          throw Error('검토용 날짜 칸이 관찰 위치 또는 수집 범위와 다릅니다.');
      }
      checkSource(region.screen);
    }
  }
  for (const [screen,probe] of s.inputProbes?.entries() ?? []) {
    if (!probe?.tasks) continue;
    for (const study of probe.selections ?? []) {
      if (study.status!=='confirmed') continue;
      const [first,...others]=study.boxes;
      const expected=[...others,study.countBox,...(study.noticeBox?[study.noticeBox]:[])];
      if (!s.domainRegions?.some(region=>(region.screen??0)===screen && region.signals.includes('choiceResult') &&
          String(region.box)===String(first) && region.count===study.boxes.length &&
          region.targets?.length===expected.length && region.targets.every((box,i)=>String(box)===String(expected[i]))))
        throw Error('선택 결과와 원본 위치가 일치하지 않습니다.');
    }
    for (const study of probe.effects?.sums ?? []) {
      if (study.status!=='confirmed') continue;
      const nodes=probe.effects!.nodes;
      if (!study.fields.every(({node})=>s.domainRegions?.some(region=>(region.screen??0)===screen &&
          region.signals.includes('inputResponse') && String(region.box)===String(nodes[node].box))))
        throw Error('합계와 원본 위치가 일치하지 않습니다.');
    }
  }
  if (s.domainCrops !== undefined) {
    if (!Array.isArray(s.domainCrops)) throw Error('서비스 조사 원본 목록이 잘못되었습니다.');
    const areas = new Set<string>();
    for (const { screen = 0, box, targets, dayCell } of s.domainRegions ?? []) {
      areas.add(`${screen}:${box}`);
      if (dayCell) areas.add(`${screen}:${dayCell}`);
      for (const target of targets ?? []) areas.add(`${screen}:${target}`);
    }
    for (const crop of s.domainCrops) {
      if (!crop || !crop.image || !validBox(crop.box)) throw Error('서비스 조사 원본이 필요합니다.');
      checkSource(crop.screen);
      validateCapture(crop);
      const screen = crop.screen ?? 0;
      if (restricted.has(screen) || !areas.delete(`${screen}:${crop.box}`))
        throw Error('서비스 조사 원본의 화면·위치 또는 수집 범위가 잘못되었습니다.');
    }
  }
  if(s.adExclusions!==undefined&&(!Array.isArray(s.adExclusions)||s.adExclusions.length!==(s.screens?.length??1)||
      s.adExclusions.some(n=>n!==null&&(!Number.isSafeInteger(n)||n<0))))throw Error('광고 제외 기록이 잘못되었습니다.');
  if(s.pieces!==undefined){
    if(!Array.isArray(s.pieces))throw Error('컴포넌트 관찰 목록이 잘못되었습니다.');
    for(const p of s.pieces){
      if(!p||typeof p.kind!=='string'||typeof p.variant!=='string'||!pieceLabel(p.kind,p.variant)||
          !Number.isSafeInteger(p.count)||p.count<1)throw Error('컴포넌트 관찰 유형이나 개수가 잘못되었습니다.');
      checkSource(p.screen);
      validateCapture(p);
      if (p.kind === 'hexColorInput' &&
          s.inputProbes?.[p.screen ?? 0]?.checks.filter(c => c.kind === p.kind && c.status === 'verified').length !== p.count)
        throw Error('색상 선택과 HEX 입력을 양방향으로 확인한 기록이 필요합니다.');
    }
  }
  for (const v of s.variants) {
    validateCapture(v);
    checkSource(v.screen);
    validateGeneration(v.generation);
    checkBehavior(v.behavior, v.screen);
    if (v.contextOnly !== undefined &&
      (v.contextOnly !== true || !['link', 'image', 'icon', 'heading', 'text', 'checkbox', 'radio', 'button'].includes(v.role)))
      throw Error('화면 맥락에서만 표시할 수 없는 요소입니다.');
    if (v.pattern !== undefined) {
      const supported = v.pattern==='CardCheckbox' ? v.role==='checkbox' && v.contextOnly :
        v.pattern==='CardRadio' ? v.role==='radio' && v.contextOnly :
        v.role==='link' && (v.pattern==='LinkDropdown' || v.pattern==='CardLink');
      if (!supported) throw Error('요소 역할과 표시 유형이 일치하지 않습니다.');
    }
    if (v.radiusRole !== undefined && !['button','field','badge','group'].includes(v.radiusRole))
      throw Error('잘못된 모서리 역할');
    if (v.radiusSizes !== undefined && (!Array.isArray(v.radiusSizes) ||
      v.radiusSizes.some(size => !Array.isArray(size) || size.length !== 3 ||
        !size.every(n => Number.isFinite(n) && n > 0) || !Number.isSafeInteger(size[2])) ||
      v.radiusSizes.reduce((sum, size) => sum + size[2], 0) !== v.count))
      throw Error('잘못된 모서리 크기 관찰');
    if (
      !labels.has(v.role) ||
      !Number.isSafeInteger(v.count) ||
      v.count < 1 ||
      !v.style ||
      !Object.keys(v.style).length
    )
      throw Error('잘못된 요소 기록');
    if (v.segmentColors !== undefined && (v.role !== 'statusHistoryBar' || !Array.isArray(v.segmentColors) ||
      v.segmentColors.length > 366 || v.segmentColors.some(value =>
        typeof value !== 'string' || !/^(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([-\w.,% /]+\)$/.test(value))))
      throw Error('잘못된 상태 표시 색상입니다.');
    if (v.sample !== undefined) {
      const s = v.sample;
      if (
        !s ||
        ![s.width, s.height].every((n) => Number.isFinite(n) && n > 0) ||
        !Array.isArray(s.runs) ||
        !s.runs.every(
          (r) =>
            r &&
            typeof r.text === 'string' &&
            [r.x, r.y, r.height, r.weight, r.size, r.spacing].every(Number.isFinite),
        )
      )
        throw Error('잘못된 컨트롤 표본');
    }
    for (const [key, value] of Object.entries(v.style)) {
      if (!kinds.has(key) && !['text-align', 'border-style', 'width', 'height', 'display'].includes(key))
        throw Error(`지원하지 않는 속성: ${key}`);
      if (typeof value !== 'string' || !value) throw Error(`지원하지 않는 스타일 값: ${key}`);
      // Legacy font fallbacks may contain modifier letters or typographic punctuation.
      // Accept these only inside quotes; CSS delimiters, escapes and line breaks remain forbidden.
      const literal = key === 'font-family'
        ? value.replace(/"[-\p{L}\p{M}\p{N} .,'?%\u02B0-\u02FF\u2010-\u2027\uFFFD]+"/gu, 'font')
        : value.replace(/(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([-\w.,% /]+\)/g, 'color');
      if (!/^[-\p{L}\p{N} .,'%"]+$/u.test(literal)) throw Error(`지원하지 않는 스타일 값: ${key}`);
    }
  }
  for (const g of s.groups) {
    validateCapture(g);
    checkSource(g.screen);
    validateGeneration(g.generation);
    function checkBoxes(boxes: Box[] | undefined, count: number) {
      if (boxes === undefined) return;
      const bounds = g.box;
      if (
        !bounds ||
        !Array.isArray(boxes) ||
        boxes.length !== count ||
        boxes.some((b) => !validBox(b) || b[0] + b[2] > bounds[2] + 0.01 || b[1] + b[3] > bounds[3] + 0.01)
      )
        throw Error('잘못된 하위 영역 좌표');
    }
    checkBoxes(g.partBoxes, g.parts?.length);
    checkBoxes(g.regionBoxes, g.regions?.length ?? 0);
    if (
      !Number.isSafeInteger(g.count) ||
      g.count < (g.family === undefined ? 2 : 1) ||
      (g.family !== undefined &&
        (!Number.isSafeInteger(g.family) || g.family < 1 || typeof g.kind !== 'string')) ||
      !Array.isArray(g.parts) ||
      g.parts.length < (g.interaction === 'submenu' ? 1 : 2) ||
      g.parts.length > 80 ||
      !g.parts.every(
        (i) =>
          Number.isSafeInteger(i) && s.variants[i]?.count >= g.count && s.variants[i].screen === g.screen,
      ) ||
      ![
        'left',
        'right',
        'start',
        'end',
        'center',
        'justify',
        'match-parent',
        '-webkit-left',
        '-webkit-center',
        '-webkit-right',
      ].includes(g.align)
    )
      throw Error('잘못된 반복 구성');
    if (g.interaction !== undefined && !(g.interaction === 'submenu'
      ? g.kind === 'menu' || g.kind === 'navigation'
      : g.kind === 'toolbar' && (g.interaction === 'selection' || g.interaction === 'sharedTarget')))
      throw Error('구성과 상호작용 유형이 일치하지 않습니다.');
    checkBehavior(g.behavior, g.screen);
    if (g.partBehavior !== undefined) {
      if (!Array.isArray(g.partBehavior) || g.partBehavior.length !== g.parts.length)
        throw Error('하위 요소와 동작 근거가 일치하지 않습니다.');
      for (const entry of g.partBehavior) checkBehavior(entry ?? undefined, g.screen);
    }
    if (g.links !== undefined) {
      if (
        !Array.isArray(g.links) ||
        new Set(g.links.map((l) => l.part)).size !== g.links.length ||
        g.links.some(
          (l) =>
            !Number.isInteger(l.part) ||
            s.variants[g.parts[l.part]]?.role !== 'link' ||
            !['internal', 'external', 'anchor', 'command', 'download', 'other'].includes(l.action) ||
            [l.newWindow, l.current, l.selected, l.disabled, l.marker, l.icon, l.samePath].some(
              (v) => typeof v !== 'boolean',
            ) ||
            (l.expanded !== undefined && typeof l.expanded !== 'boolean') ||
            (l.label !== undefined && typeof l.label !== 'string'),
        )
      )
        throw Error('링크 관찰 기록이 잘못되었습니다.');
      if (restricted.has(g.screen ?? 0) && g.links.some(l=>l.label))
        throw Error('구조만 관찰한 화면에 링크 문구가 들어 있습니다.');
    }
    if (g.regions !== undefined) {
      const regions = g.regions;
      if (
        !Array.isArray(regions) ||
        !regions.length ||
        regions.some(
          (region, i) =>
            !region ||
            (region.below !== undefined && typeof region.below !== 'boolean') ||
            !Number.isInteger(region.end) ||
            region.start !== (i === 0 ? 0 : regions[i - 1].end) ||
            region.end <= region.start ||
            !['row', 'column'].includes(region.direction) ||
            region.direction !== regions[0].direction,
        ) ||
        regions.at(-1)!.end !== g.parts.length
      )
        throw Error('구성 영역이 겹치거나 누락되었습니다.');
    }
  }
}
type Source = { name: string; snapshot: Snapshot };

// Manual comparisons reject duplicates. Discovery instead records the other
// path and visits its outgoing links, without giving its pixels a second vote.
export function screenCollection() {
  const sources: Source[] = [];
  const fingerprints = new Map<string, number>();
  const names = new Set<string>();
  function add({ name, snapshot }: Source) {
    validate(snapshot);
    if (snapshot.screens || snapshot.survey) throw Error('단일 화면 기록만 비교할 수 있습니다.');
    const first = sources[0]?.snapshot;
    if (first && snapshot.project !== first.project) throw Error('서로 다른 프로젝트는 별도 보드에서 검토하세요.');
    if (first && snapshot.viewport.some((value, i) => value !== first.viewport[i]))
      throw Error('같은 뷰포트로 수집한 화면만 비교할 수 있습니다.');
    // Exclusion counts describe the discarded slots, not the measured rendering.
    const {adExclusions, ...observations} = snapshot;
    const hash = createHash('sha256').update(JSON.stringify(observations)).digest('hex');
    const previous = fingerprints.get(hash);
    if (previous !== undefined) return {screen: previous, duplicate: true};
    const label = name.trim();
    if (!label || names.has(label)) throw Error('서로 다른 화면 이름이 필요합니다.');
    const screen = sources.length;
    fingerprints.set(hash, screen);
    names.add(label);
    sources.push({name: label, snapshot});
    return {screen, duplicate: false};
  }
  function finish() {
    if (!sources.length) throw Error('수집된 화면이 없습니다. 조사 범위와 접근 상태를 확인하세요.');
    return sources.length === 1 ? sources[0].snapshot : mergeScreens(sources);
  }
  return {add, finish};
}

export function combineScreens(sources: Source[]): Snapshot {
  if (sources.length < 2) throw Error('비교할 화면이 두 개 이상 필요합니다.');
  const collection = screenCollection();
  for (const source of sources) {
    if (collection.add(source).duplicate) throw Error(`같은 관찰 기록이 중복되었습니다: ${source.name}`);
  }
  return collection.finish();
}

function mergeScreens(sources: Source[]): Snapshot {
  const screens: string[] = [];
  const captures: NonNullable<Snapshot['captures']> = [];
  const {project, viewport} = sources[0].snapshot;
  const combined: Snapshot = {
    schema: 'screen-styles/1',
    viewport,
    screens,
    captures,
    variants: [],
    groups: [],
  };
  if (project) combined.project = project;
  for (const [screen, { name, snapshot }] of sources.entries()) {
    screens.push(name);
    captures.push(snapshot.captures?.[0] ?? null);
    for (const region of snapshot.domainRegions ?? [])
      (combined.domainRegions ??= []).push({ ...region, screen });
    for (const crop of snapshot.domainCrops ?? [])
      (combined.domainCrops ??= []).push({ ...crop, screen });
    for (const target of snapshot.transitionTargets ?? [])
      (combined.transitionTargets ??= []).push({ ...target, screen });
    for(const piece of snapshot.pieces??[])(combined.pieces??=[]).push({...piece,screen});
    if(snapshot.adExclusions){
      combined.adExclusions??=Array(sources.length).fill(null);
      combined.adExclusions![screen]=snapshot.adExclusions[0];
    }
    if (snapshot.surfaceLimits) {
      combined.surfaceLimits ??= Array<null>(sources.length).fill(null);
      combined.surfaceLimits[screen] = snapshot.surfaceLimits[0];
    }
    if (snapshot.inputProbes) {
      combined.inputProbes ??= Array<null>(sources.length).fill(null);
      combined.inputProbes[screen] = snapshot.inputProbes[0];
    }
    const offset = combined.variants.length;
    for (const variant of snapshot.variants) combined.variants.push({ ...variant, screen });
    for (const group of snapshot.groups)
      combined.groups.push({ ...group, screen, parts: group.parts.map((i) => i + offset) });
  }
  return combined;
}

export function readScreen(entry: string): Source {
  const sep = entry.indexOf('=');
  if (sep < 1 || sep === entry.length - 1) throw Error('--screen 이름=파일.json 형식을 사용하세요.');
  return { name: entry.slice(0, sep).trim(), snapshot: JSON.parse(readFileSync(entry.slice(sep + 1), 'utf8')) };
}
export function readScreens(entries: string[]) {
  return combineScreens(entries.map(readScreen));
}
export function compileScreen(snapshot: Snapshot) {
  validate(snapshot);
  const { variants, groups } = snapshot;
  const counts = new Map<string, number>();
  const tokens = new Map<string, { name: string; value: string; count: number }>();
  const rules: string[] = [];
  function tokenReference(kind:string,value:string,count:number) {
    const id = kind + ':' + value;
    let token = tokens.get(id);
    if (!token) {
      const i = (counts.get(kind) ?? 0) + 1;
      counts.set(kind, i);
      token = { name: `--ui-${kind}-${i}`, value, count: 0 };
      tokens.set(id, token);
    }
    token.count += count;
    return `var(${token.name})`;
  }
  const classes = variants.map(({ role, style, count, segmentColors }) => {
    const serial = (counts.get(role) ?? 0) + 1;
    counts.set(role, serial);
    const name = `ui-${role}-${serial}`;
    const declarations = ['box-sizing: border-box'];
    for (const [key, value] of Object.entries(style)) {
      const kind = kinds.get(key);
      if (
        !kind ||
        value === 'rgba(0, 0, 0, 0)' ||
        value === '0px' ||
        (key === 'border-color' && style['border-style'] === 'none')
      ) {
        declarations.push(`${key}: ${value}`);
        continue;
      }
      declarations.push(`${key}: ${tokenReference(kind, value, count)}`);
    }
    segmentColors?.forEach((value,i) => {
      declarations.push(`--segment-fill-${i + 1}: ${tokenReference('color', value, count)}`);
    });
    rules.push(`.${name} {\n  ${declarations.join(';\n  ')};\n}`);
    return name;
  });
  const all = [...tokens.values()];
  const styleIds = snapshot.screens ? styleKeys(variants) : undefined;
  const candidates = candidatesFor(snapshot, labels);
  const plans = buildPlans(snapshot, candidates);
  const children = childCandidates(snapshot, candidates, plans);
  const branches = { candidates: children, plans: buildPlans(snapshot, children) };
  // Saved branch IDs must not be reassigned to a different occurrence.
  const childSources = children.length ? children.map(c=>c.child) : undefined;
  const fingerprint = createHash('sha256').update(JSON.stringify({ snapshot, candidates, childSources })).digest('hex');
  for (const [index, group] of groups.entries()) {
    rules.push(`.ui-composition-${index + 1} { display: grid; gap: 12px; text-align: ${group.align}; }`);
  }
  return {
    fingerprint,
    candidates,
    project: snapshot.project,
    plans,
    branches,
    generations: generationIndex(snapshot),
    inputDesigns: inputDesigns(snapshot),
    taskDesigns: taskDesigns(snapshot),
    captureSources: snapshot.captures?.map(c=>c?.source ?? null),
    ...(snapshot.screens
      ? { screens: snapshot.screens, variantScreens: variants.map(v=>v.screen!), variantCounts:variants.map(v=>v.count), styleIds }
      : {}),
    groups,
    rules,
    classes,
    tokens: all,
    scales: buildScales(all),
  };
}

export function renderBoard(snapshot: Snapshot, compiled: ReviewInput, hosted = false, evidenceDir?:string,
  choices?:Parameters<typeof componentLibrary>[1]) {
  const { variants, groups, viewport } = snapshot;
  const { rules, classes, tokens, scales } = compiled;
  const variables = createReview(compiled).tokenCSS();
  const samples = new Map(
    Object.entries({
      heading: '이번 주 추천',
      input: '검색어 입력',
      text: '새로운 소식',
      notice: '안내 사항을 확인해 주세요.',
    }),
  );
  function render(i: number) {
    const { role, style, sample } = variants[i];
    const image = variants[i].image;
    if (image)
      return `<img class="captured" data-width="${variants[i].box![2]}" data-height="${variants[i].box![3]}" src="${image}" alt="${labels.get(role)} 원본">`;
    if (['meter','progress','statusHistoryBar','slider','spinbutton','colorInput'].includes(role))
      return `<span class="unpainted">${labels.get(role)} · 원본 이미지 미수집</span>`;
    const cls = classes[i];
    if (sample?.runs.length) {
      const runs = sample.runs
        .map((run) => {
          const text = run.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
          return `<span style="position:absolute;white-space:pre;left:${run.x}px;top:${run.y}px;line-height:${run.height}px;font-size:${run.size}px;font-weight:${run.weight};letter-spacing:${run.spacing}px">${text}</span>`;
        })
        .join('');
      return `<div class="${cls} measured-control" style="position:relative;width:${sample.width}px;height:${sample.height}px">${runs}</div>`;
    }
    if (!sample && style['border-radius'] === '50%' && ['button', 'link'].includes(role))
      return '<span class="unpainted">문구·크기 미수집</span>';
    if (role !== 'image' && (style['font-size'] === '0px' || style.color === 'rgba(0, 0, 0, 0)'))
      return `<span class="unpainted">${labels.get(role)} · 표시할 글자 없음</span>`;
    if (role === 'image') return `<div class="${cls} cover"><div aria-label="예시 표지"></div></div>`;
    if (role === 'input') return `<input class="${cls}" aria-label="입력 예시" placeholder="검색어 입력">`;
    if (sample)
      return `<div class="${cls} measured-control" style="width:${sample.width}px;height:${sample.height}px"></div><small>문구 미수집</small>`;
    if (role === 'button') return `<button type="button" class="${cls}">버튼</button>`;
    if (role === 'checkbox' || role === 'radio' || role === 'toggle')
      return `<input class="${cls}" type="${role === 'radio' ? 'radio' : 'checkbox'}" aria-label="${labels.get(role)}">`;
    if (role === 'select')
      return `<select class="${cls}" aria-label="선택 예시"><option>전체</option><option>추천</option></select>`;
    if (role === 'textarea')
      return `<textarea class="${cls}" aria-label="내용 예시" placeholder="내용 입력"></textarea>`;
    return `<div class="${cls}">${samples.get(role) ?? labels.get(role)}</div>`;
  }
  const blocks = groups.map((g, index) => {
    const parts = new Map<string, { count: number; styles: Set<number> }>();
    for (const id of g.parts) {
      const role = variants[id].role;
      const entry = parts.get(role) ?? { count: 0, styles: new Set<number>() };
      entry.count++;
      entry.styles.add(id);
      parts.set(role, entry);
    }
    const rows = [...parts]
      .map(([role, part]) => {
        const colors = new Set<string>();
        for (const id of part.styles) {
          const style = variants[id].style;
          for (const value of [style.color, style['background-color']]) {
            if (value && /^rgba?\([\d., ]+\)$/.test(value) && value !== 'rgba(0, 0, 0, 0)') colors.add(value);
          }
        }
        const dots = [...colors]
          .slice(0, 6)
          .map((c) => `<i style="background:${c}" title="${c}"></i>`)
          .join('');
        return `<div><b>${labels.get(role)} × ${part.count}</b><span>${dots}</span><small>${part.styles.size}종</small></div>`;
      })
      .join('');
    return `<template id="group-${index}"><div class="group">${rows}</div></template>`;
  });
  const css = variables + rules.join('\n\n') + '\n';
  const scaleLinks = scales.map(({ name, title }) => `<a href="#scale-${name}">${title}</a>`).join('');
  const ramps = scales
    .map((scale) => {
      const cells = scale.steps.map(({ name, value, observed }, i) => {
        const match = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(value);
        const attrs = `class="stop${observed ? ' measured' : ''}" title="${name} · ${value}"`;
        const step = `<small>${i + 1} · ${observed ? '실측' : '생성'}</small>`;
        if (!match) return `<div ${attrs}>${step}<code>${value}</code></div>`;
        const bytes = match.slice(1,4).map(Number);
        if (match[4] !== undefined) bytes.push(Math.round(255 * Number(match[4])));
        const label = '#' + bytes.map(byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
        return `<div ${attrs}>${step}<i style="background:var(${name})"></i><code>${label}</code></div>`;
      });
      return `<section class="ramp" id="scale-${scale.name}" tabindex="-1"><h3>${scale.title}</h3><div class="steps">${cells.join('')}</div></section>`;
    })
    .join('');
  const examples = variants.map((v, i) => {
    const background = v.style['background-color'];
    const rgb = v.style.color?.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
    const dark =
      (!background || background === 'rgba(0, 0, 0, 0)') &&
      rgb &&
      Number(rgb[1]) * 0.21 + Number(rgb[2]) * 0.72 + Number(rgb[3]) * 0.07 > 150;
    const choice=v.pattern==='CardCheckbox' || v.pattern==='CardRadio' ? v.pattern : undefined;
    return `<template id="variant-${i}"${choice?` data-choice="${choice}"`:''}><div class="example"><div><b>${choice ?? labels.get(v.role)} · ${v.count}회</b><small>${classes[i]}</small></div><div class="sample${dark ? ' dark' : ''}" inert>${render(i)}</div></div></template>`;
  });
  const { generations, inputDesigns: designs = [], taskDesigns: tasks = [], ...review } = compiled;
  const input = JSON.stringify(review).replaceAll('<', '\\u003c');
  const components = componentInventory(snapshot);
  const library = componentLibrary(components,choices,designs,tasks);
  const families = JSON.stringify(components).replaceAll('<', '\\u003c');
  const research = JSON.stringify(researchFor(components, snapshot)).replaceAll('<', '\\u003c');
  const pictures = JSON.stringify(transitionImages(compiled,evidenceDir)).replaceAll('<','\\u003c');
  const methods=JSON.stringify({pointerLabels,ClickWise:studies.reachability.url,
    'GUI-TELL':studies.recipient.url,WebsiteBench:studies.retention.url});
  const pieces = (snapshot.pieces??[]).map((piece,id)=>
    `<template id="piece-${id}">${piece.image?`<img class="captured" src="${piece.image}" alt="">`:''}</template>`).join('');
  const crops = (snapshot.domainCrops ?? []).map((crop, id) =>
    `<template id="domain-${id}"><img class="captured" src="${crop.image}" alt=""></template>`).join('');
  const ads = snapshot.adExclusions?.map((n,i)=>n===null?'':`화면 ${i+1} · 광고 영역 ${n}개 제외`).filter(Boolean).join(' / ');
  const template = brandReview(readFileSync(new URL('./screen-board.html', import.meta.url), 'utf8'), hosted);
  const html = template
    .replace(
      '<!-- workspace -->',
      () => `<style>${readFileSync(new URL('./screen-board.css', import.meta.url), 'utf8')}\n${library.styles}\n${readFileSync(new URL('./inventory-board.css',import.meta.url),'utf8')}</style>`,
    )
    .replace('</head>', () => `<style>${css}</style></head>`)
    .replace('<!-- survey -->', () => surveyPanel(snapshot.survey, snapshot.surfaceLimits))
    .replace('<!-- input-checks -->', () => inputCheckPanel(snapshot, designs, tasks))
    .replace('<!-- implementations -->', () => library.templates)
    .replace('<!-- discovery -->', () => discoveryPanel(snapshot))
    .replace('<!-- capture-mode -->', () => ads ? `<p class="capture-mode">${ads}</p>` : '')
    .replace('<!-- generations -->', () => generationPanel(snapshot, generations ?? generationIndex(snapshot)))
    .replace(
      '<!-- scales -->',
      () => scales.length
        ? `<p>${scales.length}개 계열 · 계열별 12단계 · 원본 값 ${tokens.length}개</p>
          <p>실측은 원본에서 확인한 값이고, 생성은 빈 단계를 채운 제안입니다. 단계에 없는 원본 값도 내보내기에 포함됩니다.</p>
          <nav aria-label="토큰 계열">${scaleLinks}</nav>${ramps}`
        : '<p>12단계로 정리할 수 있는 계열이 없습니다.</p>',
    )
    .replace(
      '<!-- evidence -->',
      () => `
    <small>원본 ${viewport.join(' × ')} · 스타일 ${variants.length}종</small>
    ${blocks.join('')}${examples.join('')}${pieces}${crops}`,
    )
    .replace(
      '<!-- board-script -->',
      () => `<script>{
        const retention = ${retentionFor};
        const issue = entry => (${observationIssue})(entry,retention);
        const review = (input) => (${createReview})(input, entries => (${guardrail})(entries,issue));
        (${mountBoard})(${input},review,${hosted},${inspectImage},${mountInventory},${families},${research},(${mountTransitionProof})(${pictures},retention,issue,${methods}),${library.runtime})
      }</script>`,
    );
  return { html, css };
}

// Index observations, not candidates: nested roles and single-screen variants still matter.
function inventory(snapshot: Snapshot, fingerprint: string, designs: InputDesign[]) {
  type Index = Record<string, number[]>;
  const screens = (snapshot.screens ?? ['단일 화면']).map((name) => ({
    name,
    variants: Object.create(null) as Index,
    controls: Object.create(null) as Index,
    groups: Object.create(null) as Index,
    linkGroups: Object.create(null) as Index,
  }));
  snapshot.variants.forEach(({ screen = 0, role }, id) => {
    (screens[screen].variants[role] ??= []).push(id);
    const control = snapshot.variants[id].pattern ?? (role === 'toggle' ? 'Switch' : undefined);
    if (control) (screens[screen].controls[control] ??= []).push(id);
  });
  snapshot.groups.forEach(({ screen = 0, kind, links }, id) => {
    const target = screens[screen];
    (target.groups[kind ?? 'group'] ??= []).push(id);
    for (const link of links ?? []) {
      const ids = (target.linkGroups[link.action] ??= []);
      if (ids.at(-1) !== id) ids.push(id);
    }
  });
  const components = componentInventory(snapshot);
  const regions = discoveryRegions(snapshot);
  return { schema: 'screen-inventory/1', project: snapshot.project, fingerprint, screens, survey: snapshot.survey,
    surfaceLimits:snapshot.surfaceLimits, inputProbes:snapshot.inputProbes,
    components, inputDesigns: designs, discovery: { regions, questions:questionsFor(regions) },
    research:researchFor(components,snapshot), adExclusions:snapshot.adExclusions, transitionTargets:snapshot.transitionTargets ?? [] };
}

export async function generate(snapshot: Snapshot, dir: string, evidenceDir?:string) {
  const compiled = compileScreen(snapshot);
  await replayDesigns(snapshot, compiled.inputDesigns, compiled.taskDesigns);
  const { html, css } = renderBoard(snapshot, compiled, false, evidenceDir);
  // Preserve the original evidence and the reason for withholding a candidate,
  // but never ship its runnable conversion config to a JSON consumer.
  for (const design of compiled.inputDesigns) {
    if (conversionBlocked(design)) delete design.conversion;
  }
  const { fingerprint, candidates, classes, tokens: all } = compiled;
  const { viewport, variants, groups } = snapshot;
  mkdirSync(dir, { recursive: true });
  const radii = radiusReports(snapshot, compiled.scales);
  // The original steps already live under inputProbes. Bind the result to
  // that screen and study instead of copying or executing an observed script.
  const tasks = compiled.taskDesigns.map(({study,...design}) => ({...design, kind:study.kind}));
  const index = { ...inventory(snapshot, fingerprint, compiled.inputDesigns), taskDesigns: tasks, generations: compiled.generations, radii };
  writeFileSync(join(dir, 'current.json'), JSON.stringify({fingerprint,...currentSystem(snapshot,radii,labels)}), {mode:0o600});
  writeFileSync(join(dir, 'inventory.json'), JSON.stringify(index, null, 2), {mode:0o600});
  writeFileSync(join(dir, 'system.css'), css, {mode:0o600});
  writeFileSync(join(dir, 'index.html'), html, {mode:0o600});
  writeFileSync(
    join(dir, 'system.json'),
    JSON.stringify(
      {
        schema: 'screen-system/1',
        project: snapshot.project,
        fingerprint,
        candidates,
        viewport,
        tokens: all,
        scales: compiled.scales,
        radii,
        plans: compiled.plans,
        branches: compiled.branches,
        screens: snapshot.screens,
        survey: snapshot.survey,
        variants: variants.map((v, i) => ({ ...v, className: classes[i] })),
        pieces:snapshot.pieces,
        adExclusions:snapshot.adExclusions,
        surfaceLimits:snapshot.surfaceLimits,
        inputProbes:snapshot.inputProbes,
        inputDesigns:compiled.inputDesigns,
        taskDesigns:tasks,
        groups,
      },
      null,
      2,
    ),
    {mode:0o600},
  );
  return {inputDesigns:compiled.inputDesigns, taskDesigns:compiled.taskDesigns};
}
