import type { Snapshot } from './observe-screen.ts';

// A generation belongs to an implementation, not a page, a visual style or a review decision.
export interface GenerationEvidence {
  kind: 'legacy' | 'modern';
  task: string;
  source: string;
  revision: string;
  reason: string;
}

export function validateGeneration(value?: GenerationEvidence) {
  if (value === undefined) return;
  if (
    !value ||
    !['legacy', 'modern'].includes(value.kind) ||
    ![value.task, value.source, value.revision, value.reason].every((s) => typeof s === 'string' && s.trim())
  )
    throw Error('구현 세대에는 legacy/modern, 과업, 출처, 버전과 판정 근거가 필요합니다.');
}

export function groupGeneration(snapshot: Snapshot, group: Snapshot['groups'][number]) {
  const own = group.generation?.kind;
  let first = own;
  for (const id of group.parts) {
    const kind = snapshot.variants[id].generation?.kind;
    if (!kind) continue;
    if (first && first !== kind) return 'mixed';
    first = kind;
  }
  // A dated child does not date its container.
  return own;
}

// Keep the original boundary for unannotated captures, including saved reviews.
export function generationBoundary(boundary: string, evidence?: GenerationEvidence, isolatedGroup?: number) {
  if (isolatedGroup !== undefined) return JSON.stringify([boundary, 'isolated', isolatedGroup]);
  return evidence ? JSON.stringify([boundary, evidence.task, evidence.kind]) : boundary;
}

export function generationIndex(snapshot: Snapshot) {
  const { variants, groups } = snapshot;
  type Bucket = { variants: number[]; groups: number[] };
  const bucket = (): Bucket => ({ variants: [], groups: [] });
  const byGeneration = { legacy: bucket(), modern: bucket(), mixed: bucket(), unknown: bucket() };
  const tasks = new Map<string, { legacy: Bucket; modern: Bucket }>();
  const labels = new Map<string, { role: string; label: string; variants: number[] }>();
  function record(evidence: GenerationEvidence, type: keyof Bucket, id: number) {
    let task = tasks.get(evidence.task);
    if (!task) {
      task = { legacy: bucket(), modern: bucket() };
      tasks.set(evidence.task, task);
    }
    task[evidence.kind][type].push(id);
  }
  for (const [id, variant] of variants.entries()) {
    const { generation, role, sample } = variant;
    byGeneration[generation?.kind ?? 'unknown'].variants.push(id);
    if (generation) record(generation, 'variants', id);
    const label = sample?.runs
      .map((run) => run.text)
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    if (!label) continue;
    const key = `${role}:${label}`;
    const matches = labels.get(key);
    if (matches) matches.variants.push(id);
    else labels.set(key, { role, label, variants: [id] });
  }
  for (const [id, group] of groups.entries()) {
    const kind = groupGeneration(snapshot, group) ?? 'unknown';
    byGeneration[kind].groups.push(id);
    if (group.generation && kind !== 'mixed') record(group.generation, 'groups', id);
  }
  // Same wording is only a lead. State, placement and task must be checked before dating it.
  const differences = [];
  for (const match of labels.values()) {
    const ids = match.variants;
    if (ids.length < 2) continue;
    const first = variants[ids[0]];
    const properties = new Set(ids.flatMap((id) => Object.keys(variants[id].style)));
    const changed = [...properties].filter((prop) =>
      ids.some((id) => variants[id].style[prop] !== first.style[prop]),
    );
    if (!changed.length) continue;
    differences.push({ ...match, changed });
  }
  return { byGeneration, tasks: Object.fromEntries(tasks), differences };
}

export function generationPanel(snapshot: Snapshot, index: ReturnType<typeof generationIndex>) {
  const { tasks, differences, byGeneration } = index;
  const escape = (text: string) =>
    text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const screen = (id = 0) => escape(snapshot.screens?.[id] ?? '단일 화면');
  const comparisons = Object.entries(tasks).map(([task, sides]) => {
    const columns = (['legacy', 'modern'] as const).map((kind) => {
      const entries = (['variants', 'groups'] as const).flatMap((type) =>
        sides[kind][type].map((id) => {
          const item = snapshot[type][id];
          const evidence = item.generation!;
          const ref = type === 'variants' ? `요소 ${id}` : `조합 ${id}`;
          const preview =
            type === 'variants'
              ? `<div data-sample-id="${id}"></div>`
              : `<div data-composition-id="${id}"></div>`;
          return `<div><b>${screen(item.screen)} · ${ref}</b>${preview}<p>${escape(evidence.reason)}</p><small>${escape(evidence.source)} · ${escape(evidence.revision)}</small></div>`;
        }),
      );
      return `<section><h4>${kind === 'legacy' ? '레거시' : '모던'}</h4>${entries.join('') || '근거 없음'}</section>`;
    });
    return `<h3>${escape(task)}</h3><div class=\"generation-row\">${columns.join('')}</div>`;
  });
  for (const { label, role, variants, changed } of differences) {
    const examples = variants.map((id) => {
      const v = snapshot.variants[id];
      const props = changed.map((key) => `${key}: ${v.style[key] ?? '—'}`).join(' · ');
      return `<section><b>${screen(v.screen)} · 요소 ${id}</b><div data-sample-id=\"${id}\"></div><small>${escape(props)}</small></section>`;
    });
    comparisons.push(
      `<h3>${escape(label)} · ${escape(role)} · 차이 대조</h3><div class=\"generation-row\">${examples.join('')}</div>`,
    );
  }
  const mixed = byGeneration.mixed.groups;
  if (!comparisons.length && !mixed.length) return '';
  return `<section class="tokens generations"><h2>레거시 / 모던 대조</h2>
    <p>근거 있는 과업 ${Object.keys(tasks).length} · 혼재 조합 ${mixed.length} · 스타일 차이 ${differences.length}</p>
    <p>같은 문구의 스타일 차이는 비교 단서입니다. 위치·강조·상태 차이를 배포 세대로 판정하지 않습니다.</p>
    ${mixed.length ? `<p>혼재 · ${mixed.map((id) => `${screen(snapshot.groups[id].screen)} 조합 ${id}`).join(', ')}</p>` : ''}
    ${comparisons.join('')}</section>`;
}
