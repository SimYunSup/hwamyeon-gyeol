#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { observeScreen } from './observe-screen.ts';
import { createHash } from 'node:crypto';
import { candidatesFor, createReview } from './screen-review.ts';
import type { ReviewInput } from './screen-review.ts';
import { buildScales } from './screen-scales.ts';
import { radiusReports } from './screen-radii.ts';
import { currentSystem } from './screen-baseline.ts';
import { mountBoard } from './screen-board.ts';
import { componentInventory, pieceLabel } from './screen-inventory.ts';
import { mountInventory } from './inventory-board.ts';
import { researchFor } from './ux-research.ts';
import { surveyPanel } from './survey-panel.ts';
import { inspectImage } from './screen-inspector.ts';
import { buildPlans } from './screen-structure.ts';
import { styleKeys } from './screen-matches.ts';
import { generationIndex, generationPanel, validateGeneration } from './screen-generations.ts';
import { childCandidates } from './screen-children.ts';
import { guardrail, validateEvidence } from './screen-evidence.ts';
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
    (!s.variants.length && !s.pieces?.length) ||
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
  function checkBehavior(entry: ExtractionEvidence | undefined, screen?: number) {
    validateEvidence(entry);
    if (!entry) return;
    const capture = s.captures?.[screen ?? 0];
    if (capture?.run !== entry.run || capture.source !== entry.source)
      throw Error('동작 근거와 화면의 수집 회차·출처가 일치하지 않습니다.');
  }
  function checkSource(index?: number) {
    if (s.screens ? !Number.isSafeInteger(index) || !s.screens[index!] : index !== undefined)
      throw Error('관찰 화면 번호가 잘못되었습니다.');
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
    if (v.pattern !== undefined && (v.role !== 'link' || !['LinkDropdown', 'CardLink'].includes(v.pattern)))
      throw Error('잘못된 링크 조작 유형');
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
      // Legacy encodings can leave replacement characters inside quoted font names.
      const literal = key === 'font-family'
        ? value.replace(/"[-\p{L}\p{N} .,'?%\uFFFD]+"/gu, 'font')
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
    for (const target of snapshot.transitionTargets ?? [])
      (combined.transitionTargets ??= []).push({ ...target, screen });
    for(const piece of snapshot.pieces??[])(combined.pieces??=[]).push({...piece,screen});
    if(snapshot.adExclusions){
      combined.adExclusions??=Array(sources.length).fill(null);
      combined.adExclusions![screen]=snapshot.adExclusions[0];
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
  const fingerprint = createHash('sha256').update(JSON.stringify({ snapshot, candidates })).digest('hex');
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
    ...(snapshot.screens
      ? { screens: snapshot.screens, variantScreens: variants.map((v) => v.screen!), styleIds }
      : {}),
    groups,
    rules,
    classes,
    tokens: all,
    scales: buildScales(all),
  };
}

export function renderBoard(snapshot: Snapshot, compiled: ReviewInput, hosted = false) {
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
    if (role === 'meter' || role === 'progress' || role === 'statusHistoryBar')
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
        const match = /^rgba?\((\d+), (\d+), (\d+)(?:, [\d.]+)?\)$/.exec(value);
        const label = match
          ? '#' +
            match
              .slice(1)
              .map((c) => Number(c).toString(16).padStart(2, '0'))
              .join('')
              .toUpperCase()
          : value;
        const swatch = match ? `<i style="background:var(${name})"></i>` : '';
        return `<div class="stop${observed ? ' measured' : ''}" title="${name} · ${value}"><small>${i + 1} · ${observed ? '실측' : '생성'}</small>${swatch}<code>${label}</code></div>`;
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
    return `<template id="variant-${i}"><div class="example"><div><b>${labels.get(v.role)} · ${v.count}회</b><small>${classes[i]}</small></div><div class="sample${dark ? ' dark' : ''}" inert>${render(i)}</div></div></template>`;
  });
  const { generations, ...review } = compiled;
  const input = JSON.stringify(review).replaceAll('<', '\\u003c');
  const components = componentInventory(snapshot);
  const families = JSON.stringify(components).replaceAll('<', '\\u003c');
  const research = JSON.stringify(researchFor(components, snapshot.screens?.length ?? 1)).replaceAll('<', '\\u003c');
  const pieces = (snapshot.pieces??[]).map((piece,id)=>
    `<template id="piece-${id}">${piece.image?`<img class="captured" src="${piece.image}" alt="">`:''}</template>`).join('');
  const ads = snapshot.adExclusions?.map((n,i)=>n===null?'':`화면 ${i+1} · 광고 영역 ${n}개 제외`).filter(Boolean).join(' / ');
  const template = readFileSync(new URL('./screen-board.html', import.meta.url), 'utf8');
  const html = template
    .replace(
      '<!-- workspace -->',
      () => `<style>${readFileSync(new URL('./screen-board.css', import.meta.url), 'utf8')}\n${readFileSync(new URL('./inventory-board.css',import.meta.url),'utf8')}</style>`,
    )
    .replace('</head>', () => `<style>${css}</style></head>`)
    .replace('<!-- survey -->', () => surveyPanel(snapshot.survey))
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
    ${blocks.join('')}${examples.join('')}${pieces}`,
    )
    .replace(
      '<!-- board-script -->',
      () => `<script>(${mountBoard.toString()})(${input},(input) => (${createReview.toString()})(input,${guardrail.toString()}),${hosted},${inspectImage.toString()},${mountInventory.toString()},${families},${research})</script>`,
    );
  return { html, css };
}

// Index observations, not candidates: nested roles and single-screen variants still matter.
function inventory(snapshot: Snapshot, fingerprint: string) {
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
  return { schema: 'screen-inventory/1', project: snapshot.project, fingerprint, screens, survey: snapshot.survey,
    components, research:researchFor(components,screens.length), adExclusions:snapshot.adExclusions, transitionTargets:snapshot.transitionTargets ?? [] };
}

function generate(snapshot: Snapshot, dir: string) {
  const compiled = compileScreen(snapshot);
  const { html, css } = renderBoard(snapshot, compiled);
  const { fingerprint, candidates, classes, tokens: all } = compiled;
  const { viewport, variants, groups } = snapshot;
  mkdirSync(dir, { recursive: true });
  const radii = radiusReports(snapshot, compiled.scales);
  const index = { ...inventory(snapshot, fingerprint), generations: compiled.generations, radii };
  writeFileSync(join(dir, 'current.json'), JSON.stringify({fingerprint,...currentSystem(snapshot,radii,labels)}));
  writeFileSync(join(dir, 'inventory.json'), JSON.stringify(index, null, 2));
  writeFileSync(join(dir, 'system.css'), css);
  writeFileSync(join(dir, 'index.html'), html);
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
        groups,
      },
      null,
      2,
    ),
  );
}
if (import.meta.main) {
  try {
    const [path, dir, ...extra] = process.argv.slice(2);
    if (path === '--combine' && dir) {
      const combined = readScreens(extra);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'screens.json'), JSON.stringify(combined));
      generate(combined, dir);
    } else if (path === '--snippet' && (!dir || dir === '--labels') && !extra.length)
      console.log(`copy(JSON.stringify((${observeScreen.toString()})(${dir === '--labels'})))`);
    else if (path && path !== '--snippet' && dir && !extra.length)
      generate(JSON.parse(readFileSync(path, 'utf8')), dir);
    else
      throw Error(
        'usage: node src/screen/screen-system.ts --snippet [--labels] | SNAPSHOT.json OUTPUT_DIR | --combine OUTPUT_DIR NAME=FILE NAME=FILE ...',
      );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  }
}
