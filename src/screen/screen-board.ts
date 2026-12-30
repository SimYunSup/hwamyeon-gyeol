import type { DecisionStory } from '../../system/decision.ts';
import type { createReview, ReviewInput, Status } from './screen-review.ts';
import type { inspectImage, Target } from './screen-inspector.ts';
import type { Plan, Strategy } from './screen-structure.ts';
import type { LinkEvidence } from './observe-screen.ts';
import type { ComponentFamily } from './screen-inventory.ts';
import type { mountInventory } from './inventory-board.ts';
import type { researchFor } from './ux-research.ts';
import type { mountTransitionProof } from './transition-proof.ts';

type Disposition = 'reuse' | 'compose' | 'extract' | 'local' | 'hold';

// Serialized into the page; the standalone HTML never contacts a server.
export async function mountBoard(
  input: ReviewInput,
  makeReview: typeof createReview,
  hosted: boolean,
  inspect: typeof inspectImage,
  browse: typeof mountInventory,
  families: ComponentFamily[],
  research: ReturnType<typeof researchFor>,
  proof: ReturnType<typeof mountTransitionProof>,
  mountExample: ((root: HTMLElement, kind: string) => void) | null,
) {
  const review = makeReview(input);
  const key = `screen-review/1:${input.fingerprint}`;
  const get = (id: string) => document.getElementById(id)!;
  const button = (id: string) => get(id) as HTMLButtonElement;
  const grid = get('candidates');
  const filter = get('filter') as HTMLSelectElement;
  const screenFilter = get('screenFilter') as HTMLSelectElement;
  const { screens } = input;
  screenFilter.hidden = !screens;
  const find = get('find') as HTMLInputElement;
  const stateButtons = document.querySelectorAll<HTMLButtonElement>('[data-status]');
  const pageButtons: HTMLButtonElement[] = [];
  let activePage = -1;
  get('project').textContent = input.project ?? '로컬 검토';
  if (input.project) document.title = `${input.project} · 컴포넌트와 사용 근거`;
  function generationLabel(kind?: string) {
    return kind === 'legacy' ? '레거시' : kind === 'modern' ? '모던' : kind === 'mixed' ? '혼재' : '미확인';
  }
  const generations = document.querySelector<HTMLElement>('.generations');
  if (generations) {
    for (const slot of generations.querySelectorAll<HTMLElement>('[data-sample-id]')) {
      const template = get(`variant-${slot.dataset.sampleId}`) as HTMLTemplateElement;
      slot.append(template.content.querySelector('.sample')!.cloneNode(true));
    }
    for (const slot of generations.querySelectorAll<HTMLElement>('[data-composition-id]')) {
      const id = Number(slot.dataset.compositionId);
      const image = input.groups[id].image;
      if (image) {
        const preview = new Image();
        preview.className = 'captured';
        preview.alt = `조합 ${id} 원본`;
        preview.src = image;
        slot.append(preview);
      } else {
        slot.textContent = input.groups[id].parts.map(part => input.classes[part]).join(' · ');
      }
    }
  }
  get('pageNav').hidden = !screens;
  for (const b of stateButtons)
    b.onclick = () => {
      filter.value = b.dataset.status!;
      draw('');
      window.scrollTo(0, 0);
    };
  for (const [index, label] of ['모든 화면', ...(screens ?? [])].entries()) {
    const b = document.createElement('button');
    const span = document.createElement('span');
    span.textContent = label;
    b.title = label;
    b.append(span, document.createElement('b'));
    b.onclick = () => {
      activePage = index - 1;
      draw('');
      window.scrollTo(0, 0);
    };
    pageButtons.push(b);
    get('pages').append(b);
  }
  for (const id of ['tiles', 'rows'])
    button(id).onclick = () => {
      grid.classList.toggle('rows', id === 'rows');
      for (const mode of ['tiles', 'rows']) button(mode).setAttribute('aria-pressed', String(mode === id));
    };
  find.oninput = () => draw('');
  function resetFilters() {
    filter.value = screenFilter.value = '';
    activePage = -1;
    find.value = '';
  }
  const merge = get('mergeDialog') as HTMLDialogElement;
  const name = get('mergeName') as HTMLInputElement;
  const labels: Record<Status, string> = { pending: '검토 대기', approved: '승인', rejected: '거절' };
  const dispositionLabels: Record<Disposition, string> = {
    reuse: '기존 재사용',
    compose: '기존 구성 조합',
    extract: '공통 추출',
    local: '화면 전용',
    hold: '보류',
  };
  const selected = new Set<number>();
  const storageWarning = '브라우저에 저장할 수 없습니다. 검토 JSON을 저장하세요.';
  let notice = '';
  let version = '';
  const main = document.querySelector('main')!;
  if (hosted) {
    main.inert = true;
    try {
      const response = await fetch('/review');
      if (!response.ok) throw Error('load');
      version = response.headers.get('etag')!;
      const saved = await response.text();
      if (saved !== 'null') review.restore(saved, true);
      notice =
        saved === 'null' ? '변경 사항은 이 컴퓨터에 자동 저장됩니다.' : '저장된 검토를 이어서 시작합니다.';
    } catch {
      get('notice').textContent =
        '검토 기록을 불러오지 못했습니다. 서버와 관찰 파일을 확인하고 새로고침하세요.';
      return;
    }
    main.inert = false;
  } else {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        review.restore(saved, true);
        notice = '이 화면의 이전 결정을 불러왔습니다.';
      }
    } catch {
      notice = storageWarning;
    }
  }
  function selection() {
    get('bulk').hidden = selected.size === 0;
    get('selectionCount').textContent = `${selected.size}개 선택`;
    const blocked = [...selected].map((i) => review.approvalIssue(i)).filter((issue) => issue !== undefined);
    for (const action of document.querySelectorAll<HTMLButtonElement>('[data-bulk]')) {
      action.disabled = !selected.size || (action.dataset.bulk === 'approved' && blocked.length > 0);
      if (action.dataset.bulk === 'approved') action.title = blocked.join(' · ');
    }
    if (blocked.length) get('notice').textContent = `선택한 후보를 승인할 수 없습니다: ${blocked.join(' · ')}`;
    else if (get('notice').textContent?.startsWith('선택한 후보를 승인할 수 없습니다:'))
      get('notice').textContent = '';
    button('merge').disabled = selected.size < 2;
    button('merge').textContent = selected.size ? `선택 ${selected.size}개 합치기` : '선택 합치기';
  }
  async function update(message: string) {
    const body = JSON.stringify(review.snapshot());
    if (!hosted) {
      try {
        localStorage.setItem(key, body);
      } catch {
        message = storageWarning;
      }
      draw(message);
      return;
    }
    draw('저장 중…');
    main.inert = true;
    try {
      const response = await fetch('/review', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'If-Match': version },
        body,
      });
      if (!response.ok) {
        get('notice').textContent = '저장되지 않았습니다. ' + (await response.text());
        return;
      }
      version = response.headers.get('etag')!;
      get('notice').textContent = message + ' · 저장 완료';
    } catch {
      get('notice').textContent = '서버 연결 실패 · 저장되지 않았습니다. 검토 JSON을 내려받아 보관하세요.';
    } finally {
      main.inert = false;
    }
  }
  function preview(group: boolean, id: number) {
    const template = get(`${group ? 'group' : 'variant'}-${id}`) as HTMLTemplateElement;
    return template.content.cloneNode(true);
  }
  const storyDialog = get('storyDialog') as HTMLDialogElement;
  const storyForm = storyDialog.querySelector('form')!;
  const storyError = get('storyError');
  const storyRule = storyForm.querySelector<HTMLTextAreaElement>('[name="rule"]')!;
  const storyReason = storyForm.querySelector<HTMLTextAreaElement>('[name="reason"]')!;
  const recordFields = Array.from(storyForm.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('.story-fields [name]'),
    (field) => ({
      field,
      key: field.name as keyof NonNullable<DecisionStory['record']>,
      label: field.labels![0].textContent!,
    }),
  );
  button('cancelStory').onclick = () => storyDialog.close();
  storyForm.oninput = () => { storyError.textContent = ''; };
  function openStory(index: number, position: number) {
    const { title, status, story } = review.rows[index];
    get('storyTarget').textContent = `${title} · ${labels[status]}`;
    storyError.textContent = '';
    storyRule.value = story?.rule ?? '';
    storyReason.value = story?.reason ?? '';
    for (const { field, key } of recordFields) field.value = story?.record?.[key] ?? '';
    function save(value?: DecisionStory) {
      try {
        review.setStory(index, value);
      } catch (error) {
        storyError.textContent = error instanceof Error ? error.message : String(error);
        return;
      }
      storyDialog.close();
      void update(`${title} · 결정 기록을 ${value ? '저장' : '삭제'}했습니다.`).then(() => {
        grid.children[position]?.querySelector<HTMLButtonElement>('.editStory')?.focus({ preventScroll: true });
      });
    }
    button('removeStory').hidden = !story;
    button('removeStory').onclick = () => save();
    storyForm.onsubmit = (event) => {
      event.preventDefault();
      const value: DecisionStory = { rule: storyRule.value, reason: storyReason.value };
      for (const { field, key } of recordFields) {
        if (!field.value.trim()) continue;
        value.record ??= {} as NonNullable<DecisionStory['record']>;
        value.record[key] = field.value;
      }
      save(value);
    };
    storyDialog.showModal();
    storyDialog.scrollTop = 0;
  }
  function showStory(card: HTMLElement, story: DecisionStory) {
    const block = (get('story') as HTMLTemplateElement).content.cloneNode(true) as DocumentFragment;
    block.querySelector('b')!.textContent = story.rule;
    block.querySelector('p')!.textContent = story.reason;
    if (story.record) {
      block.querySelector('section')!.hidden = false;
      const list = block.querySelector('dl')!;
      for (const { key, label } of recordFields) {
        const value = story.record[key];
        if (!value) continue;
        const term = document.createElement('dt');
        const description = document.createElement('dd');
        term.textContent = label;
        description.textContent = value;
        list.append(term, description);
      }
    }
    card.querySelector('.actions')!.before(block);
  }
  const storyRemovalWarning =
    '후보 구성이 바뀌면 기존 결정 기록은 삭제됩니다. 보관하려면 취소 후 검토 JSON을 저장하세요. 삭제하고 계속할까요?';
  const strategyNames: Record<Strategy, string> = {
    primitive: 'Props',
    managed: 'Managed',
    layered: 'Layered',
    composite: 'Composite',
    slot: 'Slot',
    hybrid: 'Composite + Slot',
  };
  const policy: Record<Strategy, string> = {
    primitive: '하나의 요소에 값과 이벤트를 전달합니다. 별도 슬롯은 만들지 않습니다.',
    managed:
      '데이터만 넘기면 기본 UI와 동작을 제공합니다. 필요한 경우 상태와 이벤트를 호출부에서 제어합니다.',
    layered:
      '① 데이터로 기본 UI 사용 → ② slotProps로 일부 설정 변경 → ③ slots로 영역 구현 교체. 같은 컴포넌트를 단계별로 확장합니다.',
    composite: '컴포넌트가 하위 요소와 순서를 소유합니다. 호출부는 데이터와 콜백만 넘깁니다.',
    slot: '컴포넌트는 영역의 배치만 맡습니다. 호출부가 각 영역의 UI를 만들어 넘깁니다.',
    hybrid: '고정 영역은 컴포넌트가 렌더링하고, 교체할 영역만 호출부에서 UI로 넘깁니다.',
  };
  const bindingLabel: Record<string, string> = {
    fixed: '내부 조합',
    slot: '슬롯',
    prop: '값',
    managed: '기본 제공',
    override: '기본 제공 · 교체 가능',
  };
  const design = get('design') as HTMLDialogElement;
  const designForm = design.querySelector('form')!;
  const modes = get('modes');
  button('dismissDesign').onclick = () => design.close();
  const behavior: Record<LinkEvidence['action'], string> = {
    internal: '내부 이동',
    external: '외부 이동',
    anchor: '문서 내 이동',
    command: '실행형 링크',
    download: '다운로드',
    other: '기타 연결',
  };
  function describeLink(link: LinkEvidence) {
    return [
      behavior[link.action],
      link.newWindow ? '새 창' : '',
      link.current ? '현재 위치' : '',
      link.selected ? '선택됨' : '',
      link.marker && !link.current && !link.selected ? '강조 표시 추정' : '',
      link.disabled ? '비활성' : '',
      link.icon ? '아이콘' : '',
      link.expanded === undefined ? '' : link.expanded ? '펼침' : '접힘',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const controlNames = new Map<number,string>();
  for (const family of families) {
    if (family.category==='데이터 표시' || family.category==='피드백') continue;
    for (const sample of family.examples) if (sample.source==='variant') controlNames.set(sample.id,family.name);
  }
  for (const choice of document.querySelectorAll<HTMLTemplateElement>('template[data-choice]'))
    controlNames.set(Number(choice.id.slice('variant-'.length)),choice.dataset.choice!);
  const picked = new Map<number, { group: number; part: number; variant: number }>();
  function childPicture(host: Element, source: number, variant: number) {
    const child = review.candidates[source].child;
    const exact = picked.get(source);
    const record = exact?.variant === variant ? exact : child?.samples.find((v) => v.variant === variant);
    if (!record) return false;
    const group = input.groups[record.group];
    const box = group.partBoxes?.[record.part];
    if (!group.image || !group.box || !box) return false;
    const [x, y, w, h] = box;
    const crop = document.createElement('div');
    crop.className = 'child-crop';
    crop.style.width = `${w}px`;
    crop.style.aspectRatio = `${w} / ${h}`;
    const image = new Image();
    image.src = group.image;
    image.alt = review.candidates[source].title;
    image.style.width = `${(group.box[2] * 100) / w}%`;
    image.style.left = `${(-x * 100) / w}%`;
    image.style.top = `${(-y * 100) / h}%`;
    crop.append(image);
    const label = document.createElement('small');
    label.textContent = `${input.classes[variant]} · ${w} × ${h} px`;
    host.replaceChildren(crop, label);
    return true;
  }
  function showCapture(
    host: Element,
    plan: Plan,
    mode: Strategy | undefined,
    grouped: boolean,
    part: number,
    large = false,
    onPick?: (part: number | undefined) => void,
    subject = plan.name,
  ) {
    const group = grouped ? input.groups[part] : undefined;
    const title = !mode ? subject : plan.parent ? `${plan.parent} → ${plan.name}` : plan.name;
    const table = large ? get('regions') : undefined;
    if (!group?.image || !group.box) {
      const sample = preview(grouped, part) as DocumentFragment;
      const picture = sample.querySelector<HTMLImageElement>('img.captured');
      if (picture && picture.dataset.width && picture.dataset.height) {
        inspect(
          host,
          picture.src,
          [0, 0, Number(picture.dataset.width), Number(picture.dataset.height)],
          [],
          [],
          title,
          table,
        );
      } else {
        const note = document.createElement('small');
        note.textContent = '원본 캡처 없음 · 관찰 정보';
        host.replaceChildren(note, sample);
      }
      return;
    }
    const regionKeys = plan.groupKeys[part] ?? [];
    const targets: Target[] = (group.regionBoxes ?? []).map((box, i) => {
      const key = regionKeys[i];
      const position = plan.regions.findIndex((r) => r.key === key);
      const region = plan.regions[position];
      const binding = mode && plan.options[mode]?.bindings[position];
      const label = region
        ? `${region.label} · ${region.key}${binding ? ` · ${bindingLabel[binding]} 제안` : ''}`
        : `영역 ${i + 1}`;
      return { key, label, box };
    });
    const parts: Target[] = (group.partBoxes ?? []).map((box, i) => {
      const index = group.regions?.findIndex((r) => i >= r.start && i < r.end) ?? -1;
      const link = group.links?.find((l) => l.part === i);
      const label = link
        ? `${link.label || input.classes[group.parts[i]]} · ${describeLink(link)}`
        : input.classes[group.parts[i]];
      return { box, key: regionKeys[index], label, part: i };
    });
    inspect(host, group.image, group.box, targets, parts, title, table, onPick);
  }
  function screenFor(grouped: boolean, part: number) {
    return grouped ? input.groups[part].screen! : input.variantScreens![part];
  }
  function openDesign(index: number, id: number, grouped: boolean, part: number) {
    const plan = review.plans[id];
    const row = review.rows[index];
    const subject = review.candidates[id].title;
    const position = row.sources.indexOf(id);
    const initial = row.strategies[position];
    let selectedMode = initial;
    const recommended = row.disposition==='extract' ? plan.recommended : undefined;
    const options = get('designOptions') as HTMLDetailsElement;
    options.hidden = !Object.keys(plan.options).length;
    options.open = !!initial;
    get('designTitle').textContent = `${subject} · 원본 구조`;
    if (screens) get('designTitle').textContent += ` · ${screens[screenFor(grouped, part)]}`;
    get('basis').textContent = plan.parent
      ? `${plan.parent}: 목록 순서·항목 키${plan.regions.some((r) => r.key === 'selection') ? '·선택 상태' : ''} 관리. ${plan.name}: 한 항목의 배치와 표시.`
      : `${plan.name}: ${grouped ? '구성' : '요소'}의 표시를 맡고, 상태와 업무 처리는 호출부에 둡니다.`;
    get('recommendation').hidden = !recommended;
    get('recommendation').textContent = recommended ? `공통 추출 · ${strategyNames[recommended]} — ${plan.reason}` : '';
    get('origin').textContent = plan.measured
      ? `DOM 영역 경계와 ${plan.direction === 'row' ? '가로' : '세로'} 배치를 관찰했습니다.`
      : '요소의 순서와 역할로 구분한 영역입니다. 실제 경계는 원본과 대조하세요.';
    modes.replaceChildren();
    function selectMode(choice: Strategy | null) {
      selectedMode = choice;
      const mode = choice ?? recommended;
      const contract = mode && plan.options[mode];
      for (const option of modes.querySelectorAll('button'))
        option.setAttribute('aria-pressed', String(option.value === (choice ?? '')));
      for (const key of ['basis','policy','apiSection','codeGrid']) get(key).hidden = !contract;
      design.querySelector<HTMLElement>('.api-column')!.hidden = !contract;
      design.querySelector<HTMLElement>('.implementation-column')!.hidden = !contract;
      get('policy').textContent = mode ? policy[mode] : '';
      if (!childPicture(get('architecture'), id, part))
        showCapture(get('architecture'), plan, mode, grouped, part, true, undefined, subject);
      const table = get('regions');
      table.replaceChildren();
      for (const [i, r] of plan.regions.entries()) {
        const tr = document.createElement('tr');
        tr.dataset.key = r.key;
        const binding = contract?.bindings[i];
        const handler =
          binding === 'slot'
            ? '호출부가 UI 전달'
            : binding === 'fixed'
              ? `${plan.name} 내부에서 렌더링`
              : binding === 'managed'
                ? '내부 렌더링과 상태 관리'
                : binding === 'override'
                  ? 'slotProps 설정 또는 slots 교체'
                  : '호출부가 값 전달';
        for (const [column, value] of [
          `${r.label} · ${r.key}${r.optional ? '?' : ''}`,
          `${r.observed}/${plan.count}회 · 구조 ${r.shapes}종`,
          binding ? `${bindingLabel[binding]} · ${handler}` : '',
          binding === 'slot'
            ? 'ReactNode'
            : binding === 'managed' || binding === 'override'
              ? `${plan.name}Data['${r.key}']`
              : r.dataType ?? '',
        ].entries()) {
          const td = document.createElement('td');
          td.hidden = !contract && column >= 2;
          td.textContent = value;
          tr.append(td);
        }
        table.append(tr);
      }
      get('api').textContent = contract?.api ?? '';
      get('composition').textContent = contract?.composition ?? '';
      get('compositionBlock').hidden = !contract?.composition;
      get('usage').textContent = contract?.usage ?? '';
      design.querySelector('footer')!.hidden = choice === initial;
      button('applyDesign').textContent = choice ? '적용하고 대기로' : '직접 선택 해제';
    }
    for (const mode of [null, ...Object.keys(plan.options) as Strategy[]]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.value = mode ?? '';
      btn.textContent = mode ? strategyNames[mode] : recommended ? '공통 추출안' : '원본만 보기';
      btn.onclick = () => selectMode(mode);
      modes.append(btn);
    }
    selectMode(initial);
    designForm.onsubmit = (event) => {
      event.preventDefault();
      if (selectedMode === initial) return;
      review.choose(index, id, selectedMode);
      design.close();
      void update(`${row.title} · ${selectedMode ? strategyNames[selectedMode]+' 적용' : '직접 선택 해제'}. 다시 검토해 주세요.`);
    };
    design.showModal();
    design.scrollTop = 0;
  }
  const branches = new Map<number, number[]>();
  for (const [id, candidate] of review.candidates.entries()) {
    if (!candidate.child) continue;
    const parent = candidate.child.parent;
    const children = branches.get(parent) ?? [];
    children.push(id);
    branches.set(parent, children);
  }
  function goToSource(id: number, part?: number) {
    const index = review.rows.findIndex((r) => r.sources.includes(id));
    if (index === -1) return;
    const row = review.rows[index];
    if (part !== undefined) activeVariants.set(id,part);
    if (row.sources.length > 1) displayed.set(row.sources[0], id);
    if (part !== undefined || filter.value || screenFilter.value || row.sources.length > 1 || activePage !== -1 || find.value) {
      resetFilters();
      draw('');
    }
    const target = grid.children[index] as HTMLElement;
    target.scrollIntoView({ block: 'center' });
    target.querySelector('input')?.focus({ preventScroll: true });
  }
  function controlPanel(pane: HTMLElement, source: number, groupIndex: number) {
    const panel = pane.querySelector<HTMLElement>('.controls-panel')!;
    const menu = pane.querySelector<HTMLElement>('.child-menu')!;
    const links = pane.querySelector<HTMLElement>('.link-list')!;
    const group = input.groups[groupIndex];
    const item = review.candidates[source];
    menu.replaceChildren();
    links.replaceChildren();
    const byPart = new Map<number,number>();
    for (const id of branches.get(source) ?? []) {
      for (const sample of review.candidates[id].child!.samples)
        if (sample.group===groupIndex) byPart.set(sample.part,id);
    }
    const buttons = new Map<number, HTMLButtonElement>();
    let pinnedPart: number | undefined;
    if (item.child) {
      const back = document.createElement('button');
      back.textContent = '← 상위 구성 보기';
      back.onclick = () => goToSource(item.child!.parent);
      menu.append(back);
    }
    for (const id of new Set(byPart.values())) {
      const c = review.candidates[id];
      const existing = review.rows.some((r) => r.sources.includes(id));
      const button = document.createElement('button');
      button.className = 'derive';
      button.dataset.role = c.controlRole!;
      const preferred = c.child!.samples.find(sample=>sample.group===groupIndex)!;
      const action = group.partBehavior![preferred.part]!.contract.action;
      button.textContent = `${c.controlRole} · ${action} ${existing ? '보기' : '검토'}`;
      button.onclick = async () => {
        const part = pinnedPart!==undefined && byPart.get(pinnedPart)===id ? pinnedPart : preferred.part;
        const variant = group.parts[part];
        picked.set(id, {group:groupIndex, part, variant});
        activeVariants.set(id,variant);
        if (existing) draw('');
        if (!existing) {
          review.promote(id);
          resetFilters();
          await update(`${c.title} 후보를 추가했습니다.`);
        }
        goToSource(id);
      };
      menu.append(button);
      buttons.set(id, button);
    }
    panel.hidden = !menu.childElementCount;
    if (!item.groups.length) return;
    const rows = document.createElement('div');
    rows.className = 'link-rows';
    const linksHere = group.links ?? [];
    function highlight(part: number | undefined) {
      pinnedPart = part;
      const active = part === undefined ? undefined : byPart.get(part);
      for (const [id, btn] of buttons) btn.classList.toggle('matched', id === active);
      for (const [n, l] of linksHere.entries()) rows.children[n].classList.toggle('matched', l.part === part);
    }
    if (!group.links?.length) return highlight;
    const summary = document.createElement('strong');
    const totals = new Map<string, number>();
    for (const link of group.links) totals.set(link.action, (totals.get(link.action) ?? 0) + 1);
    summary.textContent =
      `링크 조사 ${group.links.length}개 · ` +
      [...totals].map(([kind, n]) => `${behavior[kind as LinkEvidence['action']]} ${n}`).join(' / ');
    for (const [n, link] of group.links.entries()) {
      const entry = document.createElement('button');
      const label = document.createElement('b');
      label.textContent = `${n + 1}. ${link.label || input.classes[group.parts[link.part]]}`;
      const info = document.createElement('span');
      info.textContent = describeLink(link);
      entry.append(label, info);
      entry.onclick = () => {
        pane.querySelector<HTMLButtonElement>('.inspect-switch button:last-child')?.click();
        const target = pane.querySelector<HTMLSpanElement>(`.hit-area[data-part="${link.part}"]`);
        if (target) {
          target.click();
          target.scrollIntoView({ block: 'center' });
        } else highlight(link.part);
      };
      rows.append(entry);
    }
    const note = document.createElement('p');
    note.textContent =
      '항목을 누르면 원본 위치를 표시합니다. 이동 유형은 마크업 기준이며 실제 실행하지 않습니다.';
    links.append(summary, note, rows);
    return highlight;
  }
  const displayed = new Map<number, number>();
  const activeVariants = new Map<number, number>();
  function makePane(index: number, initial: number, excludedScreen?: number) {
    const row = review.rows[index];
    const primary = excludedScreen === undefined;
    const pane = (get('pane') as HTMLTemplateElement).content.firstElementChild!.cloneNode(
      true,
    ) as HTMLElement;
    const picker = pane.querySelector<HTMLSelectElement>('.member')!;
    const screen = pane.querySelector<HTMLSelectElement>('.screen')!;
    const previousScreen = activePage;
    const choice = pane.querySelector<HTMLSelectElement>('.choice')!;
    const stage = pane.querySelector('.stage')!;
    const summary = pane.querySelector('.observation-count')!;
    const evidence = pane.querySelector('.evidence')!;
    const parts = pane.querySelector<HTMLDetailsElement>('.part-evidence')!;
    const open = pane.querySelector<HTMLButtonElement>('.openDesign')!;
    const decision = pane.querySelector<HTMLElement>('.decision')!;
    const guardrail = pane.querySelector<HTMLElement>('.guardrail')!;
    const openProof = pane.querySelector<HTMLButtonElement>('.open-proof')!;
    if (!primary) screen.setAttribute('aria-label', '비교 화면');
    picker.hidden = row.sources.length === 1;
    for (const [n, id] of row.sources.entries()) {
      const candidate = review.candidates[id];
      if (!primary && !candidate.screenIds!.some((s) => s !== excludedScreen)) continue;
      const title = `${n + 1}/${row.sources.length} · ${candidate.title}`;
      picker.add(new Option(title, String(id), false, id === initial));
    }
    picker.disabled = picker.length === 1;
    function selectMember() {
      const id = Number(picker.value);
      if (primary) displayed.set(row.sources[0], id);
      const source = review.candidates[id];
      const plan = review.plans[id];
      const position=row.sources.indexOf(id);
      const strategy=review.strategyFor(row,position);
      decision.textContent = strategy
        ? `${strategyNames[strategy]} · ${row.strategies[position] ? '직접 선택' : '공통 추출안'}`
        : '';
      const contract = source.guardrail?.contract;
      const records=source.guardrail?.evidence ?? [];
      open.textContent = strategy ? '구조·API 보기' : '원본 구조 보기';
      const grouped = source.groups.length > 0;
      const ids = grouped ? source.groups : source.variants;
      const label = grouped ? '구성' : '스타일';
      const last = activeVariants.get(id) ?? ids[0];
      if (screens) {
        const activeScreen =
          primary && source.screenIds?.includes(previousScreen) ? previousScreen : screenFor(grouped, last);
        screen.replaceChildren();
        for (const s of source.screenIds!) {
          if (s !== excludedScreen) screen.add(new Option(screens[s], String(s), false, s === activeScreen));
        }
        screen.disabled = screen.length === 1;
        screen.hidden = screen.disabled && picker.hidden && primary && source.screenIds!.length === 1;
      }
      function showVariant() {
        const part = Number(choice.value);
        if (primary) activeVariants.set(id, part);
        const selectedScreen=screens ? screenFor(grouped,part) : 0;
        const capture=input.captureSources?.[selectedScreen];
        proof.bind(openProof,records,source.title,capture);
        const callers=new Set<string>();
        for (const record of records) {
          if (record.source!==capture || !record.implementation) continue;
          const {file,owner,lines}=record.implementation.consumer;
          callers.add(`${file}:${lines[0]} (${owner})`);
        }
        const existing=records.find(r=>r.source===capture)?.existing;
        guardrail.textContent=[
          source.generation && `구현 세대 · ${generationLabel(source.generation)}`,
          contract && `${contract.action} → ${contract.result}`,
          existing?.reference,
          callers.size ? `호출부 · ${[...callers].join(' / ')}` : '',
        ].filter(Boolean).join(' · ');
        const highlight = controlPanel(pane, id, part);
        if (!childPicture(stage, id, part))
          showCapture(stage, plan, strategy, grouped, part, false, highlight, source.title);
        open.onclick = () => openDesign(index, id, grouped, part);
        const multiple=(source.screenIds?.length ?? 0)>1;
        const localIds = multiple ? ids.filter(v=>screenFor(grouped,v)===selectedScreen) : ids;
        const localCount = !multiple ? '' : source.child
          ? source.child.samples.reduce((n,{group})=>n+(input.groups[group].screen===selectedScreen ? input.groups[group].count : 0),0)
          : localIds.reduce((n,v)=>n+(grouped ? input.groups[v].count : input.variantCounts![v]),0);
        summary.textContent = `${multiple ? `이 화면 ${localCount}회 · 전체 ` : ''}${source.count}회 관찰 · ${label} ${localIds.length}종`;
        evidence.replaceChildren();
        parts.hidden=!grouped;
        if (grouped) {
          const elements=input.groups[part].parts;
          const counts=new Map<string,number>();
          for (const v of elements) {
            const label=controlNames.get(v);
            if (label) counts.set(label,(counts.get(label)??0)+1);
          }
          parts.querySelector('summary')!.textContent=['원본 요소 보기',
            ...Array.from(counts,([name,n])=>`${name} ${n}개`)].join(' · ');
          const showParts=()=>{
            if (!parts.open || evidence.childElementCount) return;
            for (const v of new Set(elements)) evidence.append(preview(false,v));
          };
          parts.ontoggle=showParts;
          showParts();
        }
      }
      function selectScreen() {
        const selectedScreen = Number(screen.value);
        choice.replaceChildren();
        for (const part of ids) {
          if (screens && screenFor(grouped, part) !== selectedScreen) continue;
          const title = grouped
            ? `구성 ${choice.length + 1} · ${input.groups[part].count}회`
            : input.classes[part];
          choice.add(new Option(title, String(part), false, part === last));
        }
        choice.disabled = choice.length === 1;
        choice.hidden = choice.disabled;
        showVariant();
      }
      choice.onchange = showVariant;
      screen.onchange = selectScreen;
      selectScreen();
    }
    picker.onchange = selectMember;
    selectMember();
    function styles() {
      const id = Number(picker.value);
      const part = Number(choice.value);
      const variants = review.candidates[id].groups.length ? input.groups[part].parts : [part];
      return new Set(variants.map((v) => input.styleIds![v]));
    }
    return { pane, picker, screen, styles };
  }
  function draw(message: string) {
    grid.replaceChildren();
    selected.clear();
    selection();
    get('notice').textContent = message;
    button('undo').disabled = !review.canUndo;
    const counts = { pending: 0, approved: 0, rejected: 0 };
    let sharedCount = 0;
    const pageCounts = (screens ?? []).map(() => 0);
    const query = find.value.trim().toLowerCase();
    for (const [i, row] of review.rows.entries()) {
      counts[row.status]++;
      const first = row.sources[0];
      const merged = row.sources.length > 1;
      const screenIds =
        screens && merged
          ? [...new Set(row.sources.flatMap((id) => review.candidates[id].screenIds!))]
          : review.candidates[first].screenIds;
      const shared = (screenIds?.length ?? 0) > 1;
      if (shared) sharedCount++;
      for (const screen of screenIds ?? []) pageCounts[screen]++;
      if (activePage !== -1 && !screenIds?.includes(activePage)) continue;
      if (
        query &&
        !row.title.toLowerCase().includes(query) &&
        !row.sources.some((id) => {
          const c = review.candidates[id];
          return (
            c.title.toLowerCase().includes(query) ||
            generationLabel(c.generation).includes(query) ||
            review.plans[id].name.toLowerCase().includes(query) ||
            branches.get(id)?.some((child) => review.candidates[child].title.toLowerCase().includes(query)) ||
            c.groups.some((g) => input.groups[g].links?.some((l) => l.label?.toLowerCase().includes(query)))
          );
        })
      )
        continue;
      if (filter.value && row.status !== filter.value) continue;
      if (screenFilter.value && screenFilter.value !== (shared ? 'shared' : 'single')) continue;
      const position = grid.childElementCount;
      const card = (get('card') as HTMLTemplateElement).content.firstElementChild!.cloneNode(
        true,
      ) as HTMLElement;
      card.dataset.state = row.status;
      card.classList.toggle('derived', !!review.candidates[first].child);
      const checkbox = card.querySelector('input')!;
      checkbox.onchange = () => {
        if (checkbox.checked) selected.add(i);
        else selected.delete(i);
        selection();
      };
      card.querySelector('strong')!.textContent = row.title;
      card.querySelector('.state')!.textContent = labels[row.status];
      const disposition = card.querySelector<HTMLSelectElement>('.disposition')!;
      for (const value of review.dispositions(i))
        disposition.add(new Option(dispositionLabels[value], value, false, value === row.disposition));
      disposition.onchange = () => {
        review.setDisposition(i, disposition.value as Disposition);
        void update(`${row.title} → ${dispositionLabels[disposition.value as Disposition]}. 다시 검토해 주세요.`);
      };
      const approvalIssue = review.approvalIssue(i);
      const issue = card.querySelector<HTMLElement>('.approval-issue')!;
      issue.hidden = !approvalIssue;
      issue.textContent = approvalIssue ? `승인 불가 · ${approvalIssue}` : '';
      const editStory = card.querySelector<HTMLButtonElement>('.editStory')!;
      if (row.story) {
        showStory(card, row.story);
        editStory.textContent = '결정 기록 수정';
      }
      editStory.onclick = () => openStory(i, position);
      const split = card.querySelector<HTMLButtonElement>('.split')!;
      card.classList.toggle('merged', merged);
      split.hidden = !merged;
      const panes = card.querySelector('.panes')!;
      const start = displayed.get(first) ?? first;
      const member =
        activePage < 0 || review.candidates[start].screenIds?.includes(activePage)
          ? start
          : row.sources.find((id) => review.candidates[id].screenIds?.includes(activePage))!;
      const primary = makePane(i, member);
      panes.append(primary.pane);
      if (screens && screenIds) {
        const origins = card.querySelector<HTMLElement>('.origins')!;
        origins.hidden = false;
        origins.classList.toggle('shared', shared);
        const scope = shared
          ? `${screenIds.length}개 화면 · ${merged ? '직접 병합' : '같은 동작 관찰'}`
          : '단일 화면';
        origins.textContent = `${scope} · ${screenIds.map((s) => screens[s]).join(' · ')}`;
      }
      if (shared) {
        const compare = card.querySelector<HTMLButtonElement>('.compare')!;
        compare.hidden = false;
        const difference = document.createElement('p');
        difference.className = 'difference';
        difference.hidden = true;
        panes.after(difference);
        let secondary: typeof primary | undefined;
        function summarize() {
          if (!secondary) return;
          const left = primary.styles(),
            right = secondary.styles();
          const common = [...left].filter((key) => right.has(key)).length;
          difference.textContent = `선택한 구성의 스타일 · 공통 ${common}종 / 첫 화면에만 ${left.size - common}종 / 두 번째 화면에만 ${right.size - common}종`;
        }
        primary.pane.addEventListener('change', summarize);
        function refreshComparison() {
          panes.children[1]?.remove();
          difference.hidden = !card.classList.contains('comparing');
          if (difference.hidden) {
            secondary = undefined;
            return;
          }
          secondary = makePane(i, Number(primary.picker.value), Number(primary.screen.value));
          panes.append(secondary.pane);
          secondary.pane.addEventListener('change', summarize);
          summarize();
        }
        compare.onclick = () => {
          const expanded = card.classList.toggle('comparing');
          compare.setAttribute('aria-expanded', String(expanded));
          compare.textContent = expanded ? '비교 닫기' : '화면 비교';
          refreshComparison();
        };
        primary.screen.addEventListener('change', refreshComparison);
        primary.picker.addEventListener('change', refreshComparison);
      }
      split.onclick = () => {
        if (row.story && !window.confirm(storyRemovalWarning)) return;
        review.split(i, !!row.story);
        resetFilters();
        void update(`${row.title} → 원본 ${row.sources.length}개로 분리했습니다. 다시 검토해 주세요.`);
      };
      for (const b of card.querySelectorAll<HTMLButtonElement>('[data-action]')) {
        const status = b.dataset.action as Status;
        b.hidden = status === row.status;
        b.disabled = status === 'approved' && !!approvalIssue;
        if (b.disabled) b.title = approvalIssue!;
        b.onclick = async () => {
          review.decide(i, status);
          await update(`${row.title} → ${labels[status]}`);
          const next = grid.children[Math.min(grid.childElementCount - 1, position)];
          (next?.querySelector('input') ?? filter).focus({ preventScroll: true });
        };
      }
      grid.append(card);
    }
    const total = review.rows.length;
    const done = total - counts.pending;
    const percent = total ? Math.round((100 * done) / total) : 0;
    for (const b of stateButtons) {
      const status = b.dataset.status as Status | '';
      b.setAttribute('aria-pressed', String(filter.value === status));
      b.querySelector('b')!.textContent = String(status ? counts[status] : total);
    }
    for (const [i, b] of pageButtons.entries()) {
      b.setAttribute('aria-pressed', String(activePage === i - 1));
      b.querySelector('b')!.textContent = String(i ? pageCounts[i - 1] : total);
    }
    get('percent').textContent = percent + '%';
    (get('progress') as HTMLProgressElement).value = percent;
    get('reviewed').textContent = `${total}개 중 ${done}개 검토 완료`;
    get('results').textContent = `후보 ${grid.childElementCount}개`;
    get('count').textContent = screens
      ? `화면 ${screens.length}개 · 여러 화면에서 관찰 ${sharedCount}개 · 한 화면에서 관찰 ${total - sharedCount}개`
      : `전체 후보 ${total}개 · 검토 대기 ${counts.pending}개`;
    get('empty').hidden = grid.childElementCount > 0;
    get('empty').textContent = review.rows.length
      ? '이 상태에 해당하는 후보가 없습니다.'
      : '독립적인 조작부나 구성 후보가 없습니다. 관찰한 스타일은 토큰에 남아 있습니다.';
    button('export').disabled = !counts.approved;
  }
  filter.onchange = screenFilter.onchange = () => draw('');
  for (const action of document.querySelectorAll<HTMLButtonElement>('[data-bulk]')) {
    const status = action.dataset.bulk as Status;
    action.onclick = () => {
      if (status === 'approved') {
        const blocked = [...selected].map((i) => review.approvalIssue(i)).filter((issue) => issue !== undefined);
        if (blocked.length) {
          get('notice').textContent = `선택한 후보를 승인할 수 없습니다: ${blocked.join(' · ')}`;
          return;
        }
      }
      review.decide([...selected], status);
      void update(`${selected.size}개 → ${labels[status]}`);
    };
  }
  button('merge').onclick = () => {
    const rows = [...selected].map((i) => review.rows[i]);
    const chosen = get('chosen');
    chosen.replaceChildren();
    for (const row of rows) {
      const line = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = row.title;
      const members = document.createElement('small');
      members.textContent = row.sources.map((id) => review.candidates[id].title).join(' · ');
      line.append(title);
      if (row.sources.length > 1) line.append(members);
      chosen.append(line);
    }
    name.value = rows[0].title;
    merge.showModal();
    name.select();
  };
  merge.querySelector('form')!.onsubmit = (event) => {
    event.preventDefault();
    if (!name.value.trim()) {
      name.focus();
      return;
    }
    const target = Math.min(...selected);
    const indexes = [...selected];
    const hasStory = indexes.some((index) => review.rows[index].story);
    if (hasStory && !window.confirm(storyRemovalWarning)) return;
    try {
      review.merge(indexes, name.value, hasStory);
    } catch (error) {
      merge.close();
      get('notice').textContent = `합칠 수 없습니다: ${error instanceof Error ? error.message : String(error)}`;
      return;
    }
    merge.close();
    resetFilters();
    void update(`${name.value.trim()} 후보로 합쳤습니다. 원본을 전환해 확인하세요.`).then(() => {
      grid.children[target]?.scrollIntoView({ block: 'center' });
    });
  };
  button('cancel').onclick = () => merge.close();
  button('undo').onclick = () => {
    review.undo();
    resetFilters();
    update('직전 변경을 되돌렸습니다.');
  };
  function download(filename: string, data: string, type: string) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([data], { type }));
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  button('export').onclick = () => download('approved.css', review.approvedCSS(), 'text/css');
  button('tokenCss').onclick = () => download('tokens.css', review.tokenCSS(), 'text/css');
  button('tokenJson').onclick = () =>
    download(
      'tokens.json',
      JSON.stringify({ tokens: input.tokens, scales: input.scales }, null, 2),
      'application/json',
    );
  button('save').onclick = () =>
    download('review.json', JSON.stringify(review.snapshot(), null, 2), 'application/json');
  const file = get('import') as HTMLInputElement;
  button('load').onclick = () => file.click();
  file.onchange = async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    try {
      review.restore(await chosen.text());
    } catch (error) {
      get('notice').textContent =
        `검토 기록을 불러올 수 없습니다. 기존 결정을 유지합니다. ${error instanceof Error ? error.message : String(error)}`;
      return;
    } finally {
      file.value = '';
    }
    resetFilters();
    void update('검토 기록을 불러왔습니다.');
  };
  draw(notice);
  browse(families,input,review,goToSource,research,mountExample,proof);
  function openJourney() {
    const match=/^#flow-([1-9]\d*)$/.exec(location.hash);
    if (!match) return;
    const candidate=review.candidates[Number(match[1])-1];
    const entries=candidate?.guardrail?.evidence;
    const journey=entries?.find(e=>e.journey);
    if (!entries || !journey) return;
    proof.open(entries,candidate.title,journey.source);
  }
  window.addEventListener('hashchange',openJourney);
  openJourney();
  // The initial view scrolls to the top after loading saved reviews.
  document.querySelector('#tokenPanel:target, #tokenPanel .ramp:target')?.scrollIntoView();
}
