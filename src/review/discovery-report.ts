import { readFileSync } from 'node:fs';
import { locationLabel, questions, regionImages, titles } from '../screen/domain-discovery.ts';
import type { Box, Snapshot } from '../screen/observe-screen.ts';
import type { evaluateDiscovery, ReviewUnit, StateComparison } from './domain-eval.ts';
import { mountFeedback, type ReviewNote } from './discovery-feedback.ts';
import { brandReview } from './brand.ts';

type Result = Extract<ReturnType<typeof evaluateDiscovery>, { readings: unknown }>;
type Finding = Result['readings'][number]['findings'][number];
const names = {
  reuse: '기본 요소 재사용', variant: '기존 부품의 변형', compose: '화면에서 조합', composite: '범용 복합 후보',
  domain: '서비스 특화 후보', pattern: '과업 흐름', exclude: '제외', hold: '보류',
} satisfies Record<Finding['decision'], string>;

type Location = { box: Box; image?: string; context?: true; label?: string; fact?: string };
type Entry = {
  model: string; role: string; observation: string; decision: string;
  readingId?: number;
  peers?: number[];
  reasons: [string, string][];
  locations: Location[];
  regionIds?: number[];
  missed?: { id: number; models: string[]; locations: Location[] }[];
  rechecks?: { model:string; decision:string; result:string; reason:string;
    citations:{ requirement:number; factId:number; quote:string; basis:string; stage?:'before'|'after' }[];
    missing:number[]; repeated:number[]; unanswered:number[] }[];
  checkId?: number;
  edited?: true;
  unit?: ReviewUnit;
  comparison?: StateComparison;
  requiredEvidence?: string[];
  unresolved?: string[];
  counterexamples?: string[];
  flags: string[];
};

// Model pairs point back to the same findings. Display each finding once; a shared
// rectangle is not evidence that the models were describing the same role.
function reviewScreens(result: Result, snapshot?: Snapshot) {
  const crops = snapshot && regionImages(snapshot);
  const manual = !result.readings.length && !result.checks?.some(item => item.boundary.length);
  const notes: ReviewNote[] = [];
  const images: Record<string, string> = {};
  function locations(item: Pick<Finding, 'screen' | 'box' | 'regionIds' | 'targets'>) {
    const boxes = new Map<string, Box>();
    const add = (box: Box) => boxes.set(box.join(','), box);
    add(item.box);
    for (const target of item.targets ?? []) add(target);
    for (const id of item.regionIds ?? []) {
      const region = result.regions[id - 1];
      add(region.box);
      for (const box of region.targets ?? []) add(box);
    }
    function locate(box: Box): Location {
      const crop = crops?.get(`${item.screen}:${box}`);
      if (crop) images[crop.ref] = crop.image;
      return { box, image: crop?.ref };
    }
    const linked = Array.from(boxes.values(), locate);
    if (item.regionIds?.length === 1) {
      const source = snapshot?.domainRegions?.[item.regionIds[0] - 1];
      if (source && String(item.box) === String(source.box)) {
        for (const [index, place] of linked.entries()) place.label = locationLabel(source,index);
        linked[0].fact = result.regions[item.regionIds[0] - 1].fact;
      }
      const cell = source?.dayCell;
      if (cell && !boxes.has(cell.join(','))) {
        const context = locate(cell);
        if (context.image) linked.push({ ...context, context: true });
      }
    }
    return linked;
  }
  const screens = result.screens.map(({ screen, width, height, limit }) => ({
    screen, width, height, limit, entries: [] as Entry[], flags: [] as string[], gaps: [] as string[], priority: !!limit,
    structureOnly:false, path:'', aliases:0,
  }));
  // Route names are local navigation aids, never part of the model packet.
  const routes = snapshot?.survey?.pages;
  for (const page of routes ?? []) {
    if (page.screen === undefined) continue;
    const item = screens[page.screen];
    if (page.structureOnly) item.structureOnly = true;
    if (page.result==='captured') item.path = page.name;
    else item.aliases++;
  }
  const runs = new Map<string, Entry[]>();
  let readingId=0;
  const missedBy = new Map<number, string[]>();
  for (const reading of result.readings) {
    const { model } = reading;
    for (const id of reading.unexamined) {
      const models = missedBy.get(id);
      if (models) models.push(model);
      else missedBy.set(id, [model]);
    }
    for (const screen of reading.emptyScreens) {
      screens[screen - 1].priority = true;
      screens[screen - 1].gaps.push(`${model} · 관찰 없음`);
    }
    runs.set(model, reading.findings.map(f => {
      const entry: Entry = {
        model, role: f.role, observation: f.observed, decision: names[f.decision], locations: locations(f), regionIds:f.regionIds,
        readingId:++readingId,
        flags: f.decision === 'hold' ? ['근거 보류'] : [],
        reasons: [['지켜야 할 관계', f.invariant], ['사용자 결과', f.outcome], ['화면에 남길 것', f.pageOwns],
          ['더 작은 대안', f.alternative], ['반례', f.counterexample], ['추가 확인', f.unknown]],
      };
      screens[f.screen - 1].entries.push(entry);
      return entry;
    }));
  }
  // If everyone skipped the same kind of evidence, comparison alone cannot
  // expose it. Keep one inspectable question per screen, not a list of IDs per run.
  if (missedBy.size || manual) {
    const groups = new Map<string, { screen: number; count: number; entry: Entry }>();
    for (const { id, screen, box, fact } of result.regions) {
      const signals = snapshot?.domainRegions?.[id-1].signals;
      const key = `${screen}:${signals?.slice().sort().join(',') ?? ''}:${fact ?? ''}`;
      let group = groups.get(key);
      if (!group) {
        const role = signals?.map(signal => titles[signal]).join(' · ') ?? '관찰 위치';
        const entry: Entry = {
          role, model:'원본 단서', observation:'', decision:'', locations:[], flags:[], missed:[],
          reasons: signals?.map(signal => ['확인할 점', questions[signal]]) ?? [],
        };
        group = { screen, entry, count:0 };
        groups.set(key, group);
      }
      group.count++;
      const models = manual ? [] : missedBy.get(id);
      if (!models) continue;
      group.entry.missed!.push({ id, models, locations: locations({screen, box, regionIds:[id]}) });
    }
    for (const { screen, count, entry } of groups.values()) {
      const missed = entry.missed!;
      if (!missed.length) continue;
      if (manual) {
        entry.decision = `${count}곳`;
        entry.observation = entry.reasons.map(([,question]) => question).join(' ');
        entry.reasons = [];
      } else {
        const unseen = missed.length === count && missed.every(m => m.models.length === result.readings.length);
        entry.decision = unseen ? '모두 미대조' : '일부 미대조';
        entry.flags.push(entry.decision);
        entry.observation = unseen
          ? `이 질문의 ${count}곳을 인용한 판정이 없습니다. 별도 부품이 필요한지는 원본에서 확인하세요.`
          : `같은 질문의 ${count}곳 중 ${missed.length}곳은 대조하지 않은 실행이 있습니다.`;
      }
      screens[screen - 1].entries.push(entry);
    }
  }
  function flag(entry: Entry, reason: string) {
    if (!entry.flags.includes(reason)) entry.flags.push(reason);
  }
  const matched = new Set<Entry>(), nested = new Set<Entry>(), basic = new Set<Entry>();
  for (const comparison of result.comparisons) {
    const left = runs.get(comparison.left)!, right = runs.get(comparison.right)!;
    for (const id of comparison.onlyLeft) flag(left[id - 1], '관찰 차이');
    for (const id of comparison.onlyRight) flag(right[id - 1], '관찰 차이');
    for (const pair of comparison.pairs) {
      const a=left[pair.left-1], b=right[pair.right-1];
      if (result.source==='image' && (pair.differentExtent || pair.differentDecision) &&
          (a.locations.length!==b.locations.length ||
           a.locations.some(loc=>!b.locations.some(other=>String(loc.box)===String(other.box))))) {
        (a.peers ??= []).push(b.readingId!);
        (b.peers ??= []).push(a.readingId!);
      }
      for (const entry of [a,b]) {
        if (!pair.differentExtent) {
          matched.add(entry);
          if (pair.basicComposition) basic.add(entry);
          else if (pair.differentDecision) flag(entry, '판정 차이');
        } else if (pair.differentDecision) nested.add(entry);
      }
    }
  }
  // A broad observation in a third report must not mark two matching details
  // as disputed. All raw pairings remain available in the machine-readable result.
  for (const entry of nested) if (!matched.has(entry)) flag(entry, '범위 차이');
  // A third reading can still propose a different contract at the same spot.
  for (const entry of basic) if (!entry.flags.includes('판정 차이')) flag(entry,'기본 구성 차이');
  for (const check of result.checks ?? []) {
    const entry: Entry = {
      model: '검수 기준', role: check.role, observation: check.observed,
      decision: check.accepted.map(d => names[d]).join(' / '), locations: locations(check),
      regionIds:check.citedRegionIds, checkId:check.id, comparison:check.comparison, unit:check.unit,
      requiredEvidence:check.requiredEvidence, unresolved:check.unresolved,
      counterexamples:check.counterexamples, flags: [], reasons: [],
    };
    const { screen, box, role, observed, note } = check;
    notes.push({ target:{ screen, box, role, checkId:check.id, regionIds:check.citedRegionIds, locations:entry.locations },
      observed, decision:check.accepted[0], accept:check.accepted.slice(1), note, comparison:check.comparison,
      unit:check.unit, requiredEvidence:check.requiredEvidence, unresolved:check.unresolved,
      counterexamples:check.counterexamples });
    if (note) entry.reasons.push(['검수 메모',note]);
    for (const [index, requirement] of check.requiredEvidence.entries())
      entry.reasons.push([`필수 근거 ${index+1}`,requirement]);
    for (const condition of check.unresolved) entry.reasons.push(['남은 확인',condition]);
    for (const counterexample of check.counterexamples) entry.reasons.push(['반례',counterexample]);
    for (const item of check.discovery) {
      entry.reasons.push([`${item.model} · 처음 찾은 위치`, item.next]);
      if (!item.matches.length) flag(entry, item.nested.length ? '범위 차이' : '검수 위치 누락');
      else if (item.matches.length > 1) flag(entry, '관찰 차이');
    }
    for (const { model, decision, reason, next, citations, missing, repeated, unanswered, differs } of check.boundary) {
      const label = names[decision];
      (entry.rechecks ??= []).push({ model, decision:label, result:differs ? `기준과 다름 · ${next}` : next,
        reason, citations, missing, repeated, unanswered });
      if (repeated.length) flag(entry, '같은 인용 재검토');
      if (differs) flag(entry, '경계 이견');
      if (next === '근거 없는 단정') flag(entry, '근거 없는 단정');
      else if (next === '불필요한 보류 검토') flag(entry, '보류 재검토');
      else if (next === '보류 조건 확인' || next === '근거 미검증')
        flag(entry, '근거 보류');
    }
    screens[check.screen - 1].entries.push(entry);
  }
  const priority = ['근거 없는 단정', '같은 인용 재검토', '보류 재검토', '경계 이견', '검수 위치 누락', '판정 차이',
    '미대조', '관찰 제한', '모두 미대조', '근거 보류', '관찰 차이', '일부 미대조', '범위 차이', '기본 구성 차이'];
  const rank = (entry: Entry) => entry.flags.length ? priority.indexOf(entry.flags[0]) : priority.indexOf('일부 미대조');
  for (const screen of screens) {
    for (const entry of screen.entries) entry.flags.sort((a,b) => priority.indexOf(a) - priority.indexOf(b));
    screen.entries.sort((a, b) => rank(a) - rank(b));
    screen.priority ||= screen.entries.some(entry => entry.flags.some(reason =>
      reason !== '범위 차이' && reason !== '일부 미대조' && reason !== '기본 구성 차이'));
    screen.flags = priority.filter(flag => flag === '미대조' ? screen.gaps.length>0
      : flag === '관찰 제한' ? !!screen.limit : screen.entries.some(e => e.flags.includes(flag)));
    if (screen.entries.some(e=>e.comparison)) screen.flags.push('전후 비교');
    if (screen.entries.some(e=>e.rechecks)) screen.flags.push('같은 사실 대조');
  }
  const queue=screens.filter(s=>s.priority)
    .sort((a,b)=>priority.indexOf(a.flags[0])-priority.indexOf(b.flags[0])).map(s=>s.screen);
  const units:Record<ReviewUnit,string>={appearance:'보이는 구성',behavior:'조작과 상태'};
  const unavailable = routes?.filter(p=>p.screen===undefined).length ?? 0;
  return { screens, queue, images, manual, notes, labels:names, units, fingerprint:result.fingerprint,
    counts:result.counts, routeCount:routes?.length, unavailable };
}

export function discoveryReport(result: Result, snapshot?: Snapshot, originals?: string[]) {
  const data = { ...reviewScreens(result, snapshot), originals };
  const template = brandReview(readFileSync(new URL('./discovery-report.html', import.meta.url), 'utf8'));
  return template.replace('<!-- review -->', () =>
    `<script>(${mountReport.toString()})(${JSON.stringify(data).replaceAll('<', '\\u003c')},${mountFeedback.toString()})</script>`);
}

// Serialized into the offline report. Only the original evidence can supply image URLs.
function mountReport(data: ReturnType<typeof reviewScreens> & { originals?: string[] }, editor:typeof mountFeedback) {
  const { screens, images, originals, manual } = data;
  const selectEvidence = editor({ ...data, sizes:screens }, updateNote);
  const get = (id: string) => document.getElementById(id)!;
  const text = (tag: string, value: string) => {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  };
  const filter = get('filter') as HTMLSelectElement;
  const list = get('screens'), body = get('findings'), surface = get('source');
  const dialog = get('zoom') as HTMLDialogElement;
  const full = get('full');
  const magnify = get('magnify') as HTMLButtonElement;
  function zoomMode(actual:boolean) {
    full.classList.toggle('actual',actual);
    magnify.textContent = actual ? '전체 맞춤' : '더 크게';
    full.scrollTo(0,0);
    const scope = full.querySelector('i');
    if (!actual || !scope || !lines.checked) return;
    const mark = scope.getBoundingClientRect(), frame = full.getBoundingClientRect();
    // Center a small mark. For a region larger than the viewport keep the
    // start of the rows and their labels in view, not a slice through the middle.
    full.scrollTo(mark.left-frame.left-Math.max(8,(full.clientWidth-mark.width)/2),
      mark.top-frame.top-Math.max(8,(full.clientHeight-mark.height)/2));
  }
  magnify.onclick = () => zoomMode(!full.classList.contains('actual'));
  const scaleLabel = get('zoomScale');
  const zoomSize = new ResizeObserver(([{target,contentRect}]) => {
    const image = target as HTMLImageElement;
    if (image.naturalWidth && contentRect.width) scaleLabel.textContent =
      `${image.alt} · ${Math.round(100*contentRect.width/image.naturalWidth)}%`;
  });
  const evidence = get('evidence');
  const permalink = get('selected') as HTMLAnchorElement;
  const column = body.parentElement!;
  const compact = matchMedia('(max-width: 839px)');
  const selected = new Map<number, Entry>();
  const position = new Map<Entry, number>();
  const enlarge = get('enlarge') as HTMLButtonElement;
  const expanded = new Set<Entry>();
  const lines = get('lines') as HTMLInputElement;
  const peer = get('peer') as HTMLSelectElement;
  const peerSelection = new Map<Entry,number>();
  lines.parentElement!.hidden = !originals;
  lines.onchange = () => document.body.classList.toggle('plain', !lines.checked);
  function arrange() {
    const active = compact.matches ? body.querySelector('article:has(button[aria-pressed=true])') : null;
    // Keep a single source view next to its actual finding, without moving or
    // collapsing the other reports. Never pin a tall image over mobile controls.
    (active ?? column).before(evidence);
  }
  compact.addEventListener('change', arrange);
  const stages = new Set<Entry>();
  function pairCount() {
    let count=0;
    for (const screen of screens) for (const entry of screen.entries) if (entry.comparison) count++;
    return count;
  }
  const pairs = pairCount();
  const flagged = data.queue.map(id=>screens[id-1]);
  get('total').textContent = flagged.length
    ? `전체 ${screens.length}개 화면 중 ${flagged.length}개 먼저 확인`
    : `전체 ${screens.length}개 화면 · 우선 확인할 이견 없음`;
  for (const flag of new Set(screens.flatMap(s => s.flags))) {
    const count=flag==='전후 비교' ? pairs : screens.filter(s=>s.flags.includes(flag)).length;
    filter.add(new Option(`${flag} · ${count}`,flag));
  }
  const routine=screens.filter(screen=>screen.flags.includes('기본 구성 차이')).length;
  if (routine) {
    get('total').append(` · 기본 구성 차이 ${routine}개`);
    get('intro').textContent = '기본 요소 재사용과 화면에서 조합은 모두 새 부품을 제안하지 않습니다. 기본 구성 차이에서 두 판정이 어디까지 포함했는지 확인하세요. 판정은 자동 승인되지 않습니다.';
  }
  filter.options[0].disabled = !flagged.length;
  filter.value = flagged.length ? 'attention' : 'all';
  const compared = screens.some(s => s.entries.some(e => e.rechecks));
  if (compared) {
    let units=0, disputed=0, reviewed=0;
    for (const screen of screens) {
      if (!screen.flags.includes('같은 사실 대조')) continue;
      reviewed++;
      for (const entry of screen.entries) if (entry.rechecks) {
        units++;
        if (entry.flags.includes('경계 이견')) disputed++;
      }
    }
    filter.value = data.counts?.unsupported ? '근거 없는 단정' : data.counts?.repeated ? '같은 인용 재검토' :
      data.counts?.unnecessaryHolds ? '보류 재검토' : disputed ? '경계 이견' : '같은 사실 대조';
    filter.options[0].text = `원본 이견 포함 · ${flagged.length}`;
    const counts = data.counts;
    get('total').textContent = `${screens.length}개 화면 중 ${reviewed}개 대조 · 판정 단위 ${units}개 · 경계 이견 ${disputed}개` +
      (counts ? ` · 답변 ${counts.answers}건 · 단정 ${counts.claims}건 중 근거 부족 ${counts.unsupported}건 · 판단 가능 ${counts.decidable}건 중 보류 ${counts.unnecessaryHolds}건` +
        (counts.repeated ? ` · 같은 인용 재검토 ${counts.repeated}건` : '') +
        (counts.unresolved ? ` · 미해결 ${counts.unresolved}건` : '') + (counts.unjudged ? ` · 기준 미지정 ${counts.unjudged}건` : '') : '');
    get('intro').textContent = '인용은 원문과 판정 단위의 일치만 확인합니다. 판단의 타당성·대안의 적합성·보류 필요성은 사람이 검토하세요. 집계는 답변 건수 기준이며 승인이나 모델 점수가 아닙니다.';
  }
  if (manual) {
    filter.value = pairs ? '전후 비교' : 'all';
    filter.options[0].hidden = true;
    filter.hidden = !pairs && !flagged.length;
    get('intro').textContent = originals
      ? '확인한 사실 적기에서 필요한 부분만 표시하세요. 기록한 항목만 검수 파일에 담기며 자동 승인되지 않습니다.'
      : '질문과 위치를 골라 원본을 대조하세요. 확인한 사실을 적은 항목만 검수 파일에 담기며 자동 승인되지 않습니다.';
  }
  let current = 0;
  function updateNote(note:ReviewNote, removed = false) {
    // Only manual inspection is live. A comparison was made against the
    // loaded facts, so editing them cannot silently re-score an older answer.
    if (!manual) {
      get('saveStatus').textContent = '파일에 저장할 기준이 바뀌었습니다. 현재 대조는 불러온 기준을 사용합니다.';
      return;
    }
    const {screen,role,checkId,locations,regionIds} = note.target;
    const item = screens[screen-1];
    const index = item.entries.findIndex(e=>e.checkId===checkId);
    if (index >= 0) {
      const [prior] = item.entries.splice(index,1);
      expanded.delete(prior);
      stages.delete(prior);
      if (selected.get(screen) === prior) selected.delete(screen);
    }
    if (!removed) {
      const entry:Entry = { model:'검수 기준', role, checkId, regionIds, edited:true, comparison:note.comparison, unit:note.unit,
        locations, observation:note.observed, requiredEvidence:note.requiredEvidence,
        unresolved:note.unresolved, counterexamples:note.counterexamples,
        decision:[note.decision,...note.accept].map(key=>data.labels[key as keyof typeof data.labels]).join(' / '),
        flags:[], reasons:[
          ...(note.note ? [['검수 메모',note.note] as [string,string]] : []),
          ...(note.requiredEvidence ?? []).map((value,i):[string,string]=>[`필수 근거 ${i+1}`,value]),
          ...(note.unresolved ?? []).map((value):[string,string]=>['남은 확인',value]),
          ...(note.counterexamples ?? []).map((value):[string,string]=>['반례',value]),
        ] };
      item.entries.splice(Math.max(0,index),0,entry);
      selected.set(screen,entry);
      current=screen;
    }
    item.flags = item.flags.filter(f=>f!=='전후 비교');
    if (item.entries.some(e=>e.comparison)) item.flags.push('전후 비교');
    const count = pairCount();
    const old = filter.value;
    const pairOption = Array.from(filter.options).find(o=>o.value==='전후 비교');
    pairOption?.remove();
    if (count) filter.add(new Option(`전후 비교 · ${count}`,'전후 비교'));
    filter.hidden = !count && !flagged.length;
    filter.value = old === '관찰 제한' && item.limit ? old :
      old === '전후 비교' && count && (removed || note.comparison) ? '전후 비교' : 'all';
    render();
  }
  function render() {
    const paired = manual && filter.value === '전후 비교';
    document.body.classList.toggle('paired',paired);
    if (manual) {
      document.querySelector('h1')!.textContent = paired ? '전후 관찰' : '원본 검수';
      get('total').textContent = data.routeCount
        ? `경로·상태 ${data.routeCount}개 · 고유 화면 ${screens.length}개${data.unavailable ? ` · 미수집 ${data.unavailable}개` : ''}`
        : paired ? `원본 ${screens.length}장` : `원본 ${screens.length}개 화면`;
    }
    const comparing=filter.value==='전후 비교';
    const rechecking=filter.value==='같은 사실 대조';
    const visible = filter.value === 'attention' ? flagged : filter.value === 'all' ? screens
      : screens.filter(s=>s.flags.includes(filter.value));
    if (!visible.some(s => s.screen === current)) current = visible[0].screen;
    const screen = screens[current - 1];
    const previous = selected.get(current);
    const matches = (entry: Entry) => comparing ? !!entry.comparison
      : rechecking ? !!entry.rechecks : entry.flags.includes(filter.value);
    const initial = previous && matches(previous) ? previous : screen.entries.find(matches) ?? previous ?? screen.entries[0];
    list.replaceChildren();
    function appendScreen(item:typeof screen,pair?:Entry) {
      const button = document.createElement('button');
      if (originals) {
        const thumb = new Image();
        thumb.alt = '';
        thumb.loading = 'lazy';
        thumb.src = originals[item.screen-1];
        button.append(thumb);
      }
      const tag=rechecking ? `판정 단위 ${item.entries.filter(e=>e.rechecks).length}개` : item.flags.join(' · ');
      button.append(text('b', pair ? `화면 ${item.screen} → ${pair.comparison!.screen}` : `화면 ${item.screen}`));
      if (item.path) button.append(text('bdi',item.path));
      button.append(text('small', pair ? pair.role : tag || (manual && !item.entries.length ? '원본' : `기록 ${item.entries.length}건`)));
      button.setAttribute('aria-pressed', String(item.screen === current && (!pair || pair===initial)));
      button.onclick = () => {
        current = item.screen;
        if (pair) selected.set(current,pair);
        render();
        const active = list.querySelector<HTMLButtonElement>('button[aria-pressed=true]')!;
        active.focus({preventScroll:true});
        active.scrollIntoView({block:'nearest',inline:'center'});
      };
      list.append(button);
    }
    for (const item of visible) {
      if (!comparing) appendScreen(item);
      else for (const entry of item.entries) if (entry.comparison) appendScreen(item,entry);
    }
    column.before(evidence);
    body.replaceChildren();
    const standalone = manual && !!originals && !initial;
    column.hidden = standalone;
    column.parentElement!.classList.toggle('original-only', standalone);
    lines.parentElement!.hidden = !originals || !initial;
    function preview(entry?: Entry) {
      const pair = entry?.comparison;
      get('heading').textContent = paired ? '관찰 메모' : pair ? `화면 ${current} → ${pair.screen} · 전후 검수`
        : `화면 ${current} · ${screen.limit ?? (manual ? '원본 검수' : '판정과 근거')}`;
      const after = pair && stages.has(entry) ? pair : undefined;
      const frame = after ? screens[after.screen-1] : screen;
      const image = originals?.[frame.screen-1];
      get('route').textContent = frame.path + (frame.aliases ? ` · 같은 구성 ${frame.aliases}건 더` : '');
      const sample = entry?.missed?.[position.get(entry) ?? 0];
      const start = sample?.locations ?? entry?.locations ?? [];
      const places:Location[] = after ? [after.box,...(after.targets??[])].map(box=>({box})) : start;
      get('structureFact').textContent = places[0]?.fact ?? '';
      get('compareLocations').hidden=true;
      peer.onchange=null;
      get('zoomPeer').textContent='';
      // A fragment refers to this saved report, not to unsaved edits or model prose.
      permalink.removeAttribute('href');
      if (sample) permalink.href=`#region-${sample.id}`;
      else if (entry?.readingId) permalink.href=`#reading-${entry.readingId}`;
      else if (entry?.checkId && !entry.edited) permalink.href=`#check-${entry.checkId}${after ? '-after' : ''}`;
      selectEvidence({ screen:current, box:start[0]?.box, role:entry?.role ?? '', checkId:entry?.checkId,
        regionIds:sample ? [sample.id] : entry?.regionIds, locations:start },!!after);
      const switcher = get('stages');
      switcher.hidden = !pair;
      get('zoomStages').hidden = !pair;
      if (pair && entry) {
        const before = get('before'), next = get('after');
        get('action').textContent = pair.trigger;
        before.setAttribute('aria-pressed',String(!after));
        next.setAttribute('aria-pressed',String(!!after));
        get('zoomBefore').setAttribute('aria-pressed',String(!after));
        get('zoomAfter').setAttribute('aria-pressed',String(!!after));
        before.onclick = () => { if (stages.delete(entry)) preview(entry); };
        next.onclick = () => { if (!stages.has(entry)) { stages.add(entry); preview(entry); } };
      }
      surface.replaceChildren();
      surface.scrollTop = 0;
      enlarge.hidden = !image;
      const put = (url: string, alt: string) => {
        const button = document.createElement('button');
        const img = new Image();
        const size = (width: number, height: number) => {
          button.style.setProperty('--original', `${width}px`);
          button.style.setProperty('--ratio', String(width / height));
          img.style.aspectRatio = `${width} / ${height}`;
        };
        if (image && frame.height) size(frame.width, frame.height);
        else img.onload = () => size(img.naturalWidth, img.naturalHeight);
        img.src = url; img.alt = alt;
        button.append(img);button.setAttribute('aria-label', `${alt} 확대`);button.setAttribute('aria-haspopup','dialog');
        button.onclick = () => {
          const expanded = button.cloneNode(true) as HTMLButtonElement;
          expanded.disabled = true;
          scaleLabel.textContent = alt;
          zoomSize.disconnect();
          full.replaceChildren(expanded);
          const actual = dialog.open && full.classList.contains('actual');
          if (!dialog.open) dialog.showModal();
          zoomMode(actual);
          zoomSize.observe(expanded.querySelector('img')!);
        };
        if (image) {
          surface.append(button);
          enlarge.onclick = () => button.click();
        } else {
          const figure = document.createElement('figure');
          figure.append(button, text('figcaption',`${alt} · 확대`));
          surface.append(figure);
        }
        return button;
      };
      if (image) {
        const button = put(image, `화면 ${frame.screen} 원본`);
        function outline({box:[x,y,w,h]}:Location,dashed=false) {
          const mark = document.createElement('i');
          if (dashed) mark.className='peer';
          mark.style.cssText = `left:${100*x/frame.width}%;top:${100*y/frame.height!}%;width:${100*w/frame.width}%;height:${100*h/frame.height!}%`;
          button.append(mark);
        }
        for (const place of places) outline(place);
        if (entry?.peers) {
          const ids=entry.peers;
          const others=screen.entries.filter(item=>item.readingId && ids.includes(item.readingId));
          get('compareLocations').hidden=false;
          peer.replaceChildren(new Option('선택한 판정만','0'));
          for (const other of others) peer.add(new Option(`${other.model} · ${other.role}`,String(other.readingId)));
          const active=entry;
          peer.value=String(peerSelection.get(active) ?? (filter.value==='기본 구성 차이' && others.length===1 ? others[0].readingId : 0));
          // The dashed overlay is contextual only; never add it to the note.
          function compare() {
            for (const mark of button.querySelectorAll('.peer')) mark.remove();
            const other=others.find(item=>item.readingId===Number(peer.value));
            permalink.href=`#reading-${active.readingId}${other ? `-vs-${other.readingId}` : ''}`;
            get('zoomPeer').textContent=other ? `실선: ${active.model} · 점선: ${other.model}` : '';
            if (other) for (const place of other.locations) outline(place,true);
          }
          peer.onchange=()=>{ peerSelection.set(active,Number(peer.value)); compare(); };
          compare();
        }
      } else {
        if (!entry) surface.append(text('p','대조할 관찰이 없습니다.'));
        else if (!places.some(loc=>loc.image)) {
          surface.append(text('p',screen.structureOnly
            ? '개인정보 보호를 위해 구조만 기록했습니다. 원본에서 아래 위치를 확인하세요.'
            : '이 위치의 원본 이미지 미수집'));
        } else for (const [i, loc] of places.entries()) {
          const title = loc.context ? '같은 날짜 칸' : loc.label ?? (i ? `연결 위치 ${i}` : '관찰 영역');
          if (!loc.image) surface.append(text('p', `${title} · 이 위치의 원본 이미지 미수집`));
          else {
            const figure=put(images[loc.image], title).parentElement!;
            if (loc.box[2]>=250 && loc.box[2]>4*loc.box[3]) figure.className='row-crop';
          }
        }
      }
      get('coords').textContent = places.filter(p => !p.context).map(({box:[x,y,w,h]}) => `x ${x}, y ${y} · ${w} × ${h}`).join(' / ');
      permalink.replaceChildren(`화면 ${frame.screen} 원본${sample ? ` · 영역 ${sample.id}` : ''}`);
      if (entry && !paired) permalink.append(text('span', ` · ${entry.model} · ${entry.role}`));
    }
    const entries=rechecking ? screen.entries.filter(e=>e.rechecks) : screen.entries;
    // A single observation can be judged as a layout and as an interaction.
    // Share its text only for the exact same source and unaltered observation.
    const shared = rechecking && entries.length>1 && entries.every(entry=>entry.unit && !entry.comparison &&
      entry.role===initial.role && entry.observation===initial.observation &&
      entry.locations.length===initial.locations.length &&
      entry.locations.every((loc,i)=>String(loc.box)===String(initial.locations[i].box)));
    get('sharedFact').hidden=!shared;
    get('commonObservation').textContent=shared ? initial.observation : '';
    for (const entry of entries) {
      if (comparing && entry!==initial && (paired || entry.comparison)) continue;
      const card = document.createElement('article');
      const show = document.createElement('button');
      if (entry.checkId) card.className = 'review-note';
      show.append(text('small', entry.unit ? `판정 단위 · ${data.units[entry.unit]}` :
        entry.checkId ? '기록된 의견 · 자동 판정 아님' : entry.model),
        text('b', entry.role), text('span', entry.decision));
      show.setAttribute('aria-pressed', String(entry === initial));
      show.setAttribute('aria-controls', 'evidence');
      function activate() {
        body.querySelector('article > button[aria-pressed=true]')?.setAttribute('aria-pressed','false');
        show.setAttribute('aria-pressed','true');
        selected.set(current, entry);
        arrange();
        preview(entry);
        if (compact.matches) evidence.scrollIntoView({block:'start'});
      }
      show.onclick = activate;
      card.append(show);
      if (!entry.missed && entry.flags.length) {
        const minor=entry.flags[0]==='범위 차이'||entry.flags[0]==='기본 구성 차이';
        card.append(text(minor ? 'small' : 'em', entry.flags.join(' · ')));
      }
      if (!shared) {
        if (entry.checkId) card.append(text('strong','① 무엇을 봤나 · 위치와 관찰'));
        card.append(text('p', entry.observation));
      }
      if (entry.rechecks) {
        const comparison = text('div', '');
        comparison.className = 'rechecks';
        comparison.append(text('strong','② 무엇을 공유하거나 남기나 · 답과 인용'));
        for (const answer of entry.rechecks) {
          const row = text('div','');
          row.append(text('small',answer.model),text('span',answer.decision),
            text(answer.result.startsWith('기준과 다름') ? 'em' : 'small',answer.result));
          row.append(text('p',`판정 이유: ${answer.reason}`));
          for (const cite of answer.citations)
            row.append(text('small',`필수 근거 ${cite.requirement} · ${cite.stage === 'after' ? '조작' : '관찰'} 원문: “${cite.quote}” · 연결 설명: ${cite.basis}`));
          if (answer.missing.length) row.append(text('small',`인용 누락: ${answer.missing.join(', ')}`));
          if (answer.repeated.length) row.append(text('strong',`같은 구절을 ${answer.repeated.join('·')}번에 인용했습니다. 각 조건을 모두 뒷받침하는지 확인하세요.`));
          if (answer.unanswered.length) row.append(text('small',`미확인: ${answer.unanswered.join(', ')}`));
          comparison.append(row);
        }
        card.append(comparison);
      }
      if (entry.missed?.length===1) {
        if (!manual) card.append(text('small',`미대조: ${entry.missed[0].models.join(' · ')}`));
      } else if (entry.missed) {
        const samples = entry.missed;
        const place = document.createElement('select');
        place.setAttribute('aria-label',`${entry.role} ${manual ? '원본' : '미대조'} 위치`);
        for (const [index, sample] of samples.entries())
          place.add(new Option(`${index+1} / ${samples.length} · 영역 ${sample.id}`,String(index)));
        place.selectedIndex = position.get(entry) ?? 0;
        const models = text('small', '');
        function showMissing() {
          models.textContent = `미대조: ${samples[place.selectedIndex].models.join(' · ')}`;
        }
        if (!manual) showMissing();
        place.onchange = () => {
          position.set(entry, place.selectedIndex);
          if (!manual) showMissing();
          activate();
        };
        const row = text('div', '');
        row.className = 'gap-location';
        row.append(place, models);
        card.append(row);
      }
      const reasons = document.createElement('details');
      reasons.append(text('summary', entry.missed ? '확인할 점' : paired ? '추가 확인과 한계' :
        entry.checkId ? '③ 남은 검증 · 필수 근거와 반례' : '근거와 반례'));
      reasons.open = expanded.has(entry);
      reasons.ontoggle = () => {
        if (reasons.open) {
          if (!expanded.has(entry) && compact.matches && reasons.matches(':focus-within'))
            reasons.querySelector('p')?.scrollIntoView({ block:'nearest' });
          expanded.add(entry);
        } else expanded.delete(entry);
      };
      for (const [label, value] of entry.reasons) {
        if (label === '지켜야 할 관계') card.append(text('p', value));
        else if (entry.missed) reasons.append(text('p', value));
        else reasons.append(text('strong',label),text('p',value));
      }
      if (entry.reasons.length) card.append(reasons);
      body.append(card);
    }
    for (const gap of screen.gaps) body.append(text('p', gap));
    if (!standalone && !body.childElementCount) body.append(text('p',manual
      ? '확인할 원본 조각이 없습니다. 직접 표시하려면 원본 이미지로 시작하세요.'
      : '이 화면에 제출된 판정이 없습니다.'));
    preview(initial);
    arrange();
  }
  filter.onchange = render;
  for (const [zoomed,normal] of [['zoomBefore','before'],['zoomAfter','after']]) {
    get(zoomed).onclick = () => {
      get(normal).click();
      surface.querySelector('button')!.click();
    };
  }
  get('close').onclick = () => dialog.close();
  dialog.onclose = () => {
    if (dialog.open) return;
    zoomSize.disconnect();
    full.replaceChildren();
  };
  function followLink() {
    const match=/^#(check|reading|region)-([1-9]\d*)(?:-(after|vs-([1-9]\d*)))?$/.exec(location.hash);
    if (!match) return false;
    const [,kind,number,suffix,other]=match;
    const id=Number(number);
    for (const screen of screens) for (const entry of screen.entries) {
      if (kind==='region') {
        const index=entry.missed?.findIndex(sample=>sample.id===id) ?? -1;
        if (index<0 || suffix) continue;
        position.set(entry,index);
      } else if (kind==='reading') {
        if (entry.readingId!==id || (suffix && !entry.peers?.includes(Number(other)))) continue;
        peerSelection.set(entry,Number(other ?? 0));
      } else {
        if (entry.edited || entry.checkId!==id || (suffix && (suffix!=='after' || !entry.comparison))) continue;
        if (suffix) stages.add(entry);
        else stages.delete(entry);
      }
      current=screen.screen;
      selected.set(current,entry);
      filter.value=entry.comparison ? '전후 비교' : entry.rechecks ? '같은 사실 대조'
        : entry.flags.includes('기본 구성 차이') ? '기본 구성 차이' : 'all';
      render();
      list.querySelector('button[aria-pressed=true]')!.scrollIntoView({block:'nearest',inline:'center'});
      if (compact.matches) evidence.scrollIntoView({block:'nearest'});
      return true;
    }
    return false;
  }
  window.addEventListener('hashchange',()=>{
    if (location.hash!==permalink.hash) followLink();
  });
  if (!followLink()) render();
}
