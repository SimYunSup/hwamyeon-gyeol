import type { DecisionStory } from '../../system/decision.ts';
import type { Snapshot } from './observe-screen.ts';
import type { ObservedToken, Scale } from './screen-scales.ts';
import type { Strategy, Plan } from './screen-structure.ts';
import { matchScreens } from './screen-matches.ts';
import { generationBoundary, groupGeneration, type generationIndex } from './screen-generations.ts';
import { guardrail } from './screen-evidence.ts';
import type { Disposition, Guardrail } from './screen-evidence.ts';
import { groupKind } from './screen-inventory.ts';
import type { ChildSource } from './screen-children.ts';
import type { InputDesign } from './input-design.ts';
import type { TaskDesign } from './task-design.ts';

export interface Candidate {
  title: string;
  generation?: 'legacy' | 'modern' | 'mixed';
  screenIds?: number[];
  controlRole?: string;
  child?: ChildSource;
  boundary?: string;
  guardrail?: Guardrail;
  count: number;
  // Indexes into the source capture, never renumbered by a reviewer.
  groups: number[];
  variants: number[];
}
export type Status = 'pending' | 'approved' | 'rejected';
interface Decision {
  title: string;
  sources: number[];
  strategies: (Strategy | null)[];
  status: Status;
  disposition: Disposition;
  story?: DecisionStory;
}
export interface ReviewInput {
  fingerprint: string;
  generations?: ReturnType<typeof generationIndex>;
  inputDesigns?: InputDesign[];
  taskDesigns?: TaskDesign[];
  project?: string;
  screens?: string[];
  variantScreens?: number[];
  variantCounts?: number[];
  captureSources?: (string|null)[];
  styleIds?: number[];
  candidates: Candidate[];
  plans: Plan[];
  branches?: { candidates: Candidate[]; plans: Plan[] };
  groups: Snapshot['groups'];
  rules: string[];
  classes: string[];
  tokens: ObservedToken[];
  scales: Scale[];
}
const names: Record<string, string> = {
  card: '카드 목록',
  media: '이미지 바로가기',
  menu: '메뉴',
  form: '입력 양식',
  navigation: '탐색 영역',
  toolbar: '조작 그룹',
  buttonGroup: '선택 버튼 그룹',
  dialog: '대화상자',
  section: '콘텐츠 영역',
  tabs: '탭 목록',
};

export function candidatesFor(snapshot: Snapshot, labels: ReadonlyMap<string, string>) {
  const { variants, groups } = snapshot;
  const families = new Map<string, Candidate>();
  const covered = new Set<number>();
  for (const [i, g] of groups.entries()) {
    // Keep search as source context, not a reusable boundary. Its controls remain eligible.
    if (g.kind === 'search') continue;
    // Recorded child decisions need their original parent and occurrence IDs.
    const recorded = g.behavior || g.partBehavior?.some(Boolean);
    let kind = groupKind(g, variants);
    if (kind === null) {
      if (!recorded) continue;
      kind = g.kind;
    }
    const roles = [...new Set(g.parts.map((part) => variants[part].role))];
    if (!recorded && roles.every(role => ['text','heading','notice','label','image','icon','cell'].includes(role))) continue;
    const local = g.family === undefined ? 'roles:' + roles.join(',') : `family:${g.family}:${kind}`;
    const actions = [...new Set(g.links?.map((link) =>
      JSON.stringify([link.action, link.newWindow, link.samePath, link.expanded !== undefined])))].sort();
    const generation = groupGeneration(snapshot, g);
    const boundary = generationBoundary(
      JSON.stringify(['group', kind ?? roles, actions]), g.generation,
      generation === 'mixed' || (!generation && g.parts.some(part => variants[part].generation)) ? i : undefined,
    );
    const key = JSON.stringify([g.screen ?? 0, local, boundary, guardrail([g.behavior]).key,
      g.behavior && [g.behavior.contract.role, g.behavior.contract.action, g.behavior.contract.result]]);
    const title =
      kind && Object.hasOwn(names, kind) ? names[kind] : roles.map((role) => labels.get(role)).join(' · ');
    let c = families.get(key);
    if (!c) {
      c = { title, boundary, generation, groups: [], variants: [], count: 0 };
      families.set(key, c);
    }
    c.groups.push(i);
    c.count += g.count;
    for (const id of g.parts) {
      covered.add(id);
      if (!c.variants.includes(id)) c.variants.push(id);
    }
  }
  // A chart or meter keeps its own meaning inside a larger component.
  const indicators = new Set(['progress', 'meter', 'statusHistoryBar']);
  const standalone = [
    'button',
    'link',
    'input',
    'checkbox',
    'radio',
    'toggle',
    'slider',
    'spinbutton',
    'colorInput',
    'select',
    'textarea',
    'summary',
    'tab',
    'menuitem',
  ];
  for (const [id, v] of variants.entries()) {
    if (v.contextOnly || (!indicators.has(v.role) && (covered.has(id) || !standalone.includes(v.role)))) continue;
    const rule = guardrail([v.behavior]);
    const boundary = generationBoundary(JSON.stringify(['control', v.pattern ?? v.role]), v.generation);
    // Display readings and selection states can have different crops with the
    // same style. Keep the samples, not a separate decision per current value.
    const byStyle = indicators.has(v.role) || ['checkbox', 'radio', 'toggle', 'slider','spinbutton','colorInput'].includes(v.role);
    const sample = byStyle && !v.behavior ? v.style : id;
    const key = JSON.stringify([v.screen ?? 0, boundary, rule.key ?? sample]);
    let c = families.get(key);
    if (!c) {
      c = { title: v.pattern ?? labels.get(v.role)!, boundary, generation: v.generation?.kind, groups: [], variants: [], count: 0 };
      families.set(key, c);
    }
    c.variants.push(id);
    c.count += v.count;
  }
  const local = [...families.values()];
  for (const c of local) {
    c.guardrail = guardrail(c.groups.length
      ? c.groups.map((id) => groups[id].behavior)
      : c.variants.map((id) => variants[id].behavior));
  }
  const result = snapshot.screens ? matchScreens(snapshot, local) : local;
  const totals = new Map<string, number>();
  for (const c of result) {
    if (snapshot.screens && c.groups.length) {
      const group = groups[c.groups[0]];
      const kind = groupKind(group, variants);
      const roles = group.parts.map((i) => variants[i].role);
      const box = group.box;
      if (kind === 'card' && c.count > 1)
        c.title = roles.includes('checkbox')
          ? '선택형 카드 목록'
          : box && box[2] > box[3] * 1.5
            ? '가로 카드 목록'
            : '카드 그리드';
      else if (kind === 'card') c.title = '미디어와 상세 정보';
      else if (kind === 'form' && roles.includes('input') && roles.includes('button') && roles.length <= 3)
        c.title = '입력·실행 도구';
    }
    c.groups.sort((a, b) => groups[b].count - groups[a].count);
    c.variants.sort((a, b) => variants[b].count - variants[a].count);
    const number = (totals.get(c.title) ?? 0) + 1;
    totals.set(c.title, number);
    if (number > 1) c.title += ` ${number}`;
  }
  const priority: Record<Disposition, number> = { reuse: 0, compose: 1, extract: 2, local: 3, hold: 4 };
  return result.sort((a, b) => priority[a.guardrail!.allowed[0]] - priority[b.guardrail!.allowed[0]]);
}

// Also embedded in the offline board. All state changes replace, rather than mutate, decisions.
export function createReview(input: ReviewInput, assess = guardrail) {
  const { fingerprint, classes, rules, tokens } = input;
  const candidates = input.branches ? input.candidates.concat(input.branches.candidates) : input.candidates;
  const plans = input.branches ? input.plans.concat(input.branches.plans) : input.plans;
  const unknown = assess([]);
  function policy(sources: number[]) {
    const first = candidates[sources[0]];
    if (sources.length === 1) return first.guardrail ?? unknown;
    if (!first.guardrail?.key || sources.some((id) => {
      const candidate = candidates[id];
      return candidate.boundary !== first.boundary ||
        candidate.guardrail?.key !== first.guardrail!.key ||
        candidate.child?.parent !== first.child?.parent ||
        candidate.child?.area !== first.child?.area ||
        (candidate.child !== undefined) !== (first.child !== undefined);
    })) throw Error('구현 세대·경계·회차·역할·동작·결과가 확인된 동일 후보만 합칠 수 있습니다.');
    return assess(sources.flatMap((id) => candidates[id].guardrail!.evidence));
  }
  function original(id: number, strategy: Strategy | null = null): Decision {
    return {
      title: candidates[id].title, sources: [id], strategies: [strategy], status: 'pending',
      disposition: policy([id]).allowed[0],
    };
  }
  function strategyFor(row: Decision, position: number) {
    return row.strategies[position] ??
      (row.disposition === 'extract' ? plans[row.sources[position]].recommended : undefined);
  }
  function approvalIssue(row: Decision, rule = policy(row.sources)) {
    if (!rule.contract || !rule.allowed.includes(row.disposition)) return rule.reason;
    if (row.disposition === 'hold') return '보류를 해제하고 근거가 있는 판정을 선택하세요.';
  }
  function validateStrategy(id: number, strategy: Strategy) {
    if (typeof strategy !== 'string' || !Object.hasOwn(plans[id].options, strategy))
      throw Error('이 후보에 사용할 수 없는 구성 방식입니다.');
  }
  const recordKeys = [
    'trigger', 'alternatives', 'evidence', 'cost', 'outcome', 'revisit', 'owner', 'reviewDate',
  ] as const;
  function checkedStory(value: DecisionStory): DecisionStory {
    function text(field: string | undefined, message: string) {
      const trimmed = typeof field === 'string' && field.trim();
      if (!trimmed) throw Error(message);
      return trimmed;
    }
    const story: DecisionStory = {
      rule: text(value?.rule, '규칙을 입력하세요.'),
      reason: text(value?.reason, '짧은 이유를 입력하세요.'),
    };
    if (value.record !== undefined) {
      const record = {} as NonNullable<DecisionStory['record']>;
      for (const key of recordKeys) {
        const field = value.record?.[key];
        if (key === 'owner' || key === 'reviewDate') {
          if (field === undefined) continue;
          record[key] = text(field, '담당자와 검토일에는 빈 값 대신 내용을 입력하거나 항목을 생략하세요.');
        } else record[key] = text(field, '결정 배경을 기록하려면 계기부터 재검토 조건까지 모두 입력하세요.');
      }
      const date = record.reviewDate;
      if (date && (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toJSON()?.slice(0, 10) !== date))
        throw Error('검토일은 유효한 날짜(YYYY-MM-DD)로 입력하세요.');
      story.record = record;
    }
    return story;
  }
  let rows = input.candidates.map((_, i) => original(i));
  const history: Decision[][] = [];
  function commit(next: Decision[]) {
    history.push(rows);
    rows = next;
  }
  function restore(raw: string, initial = false) {
    const data = JSON.parse(raw);
    if (
      data?.schema !== 'screen-review/1' ||
      data.fingerprint !== fingerprint ||
      !Array.isArray(data.decisions)
    )
      throw Error('다른 화면의 검토 기록입니다.');
    const seen = new Set<number>();
    const next: Decision[] = data.decisions.map((row: Decision & {members?: {plan?:Plan}[]}) => {
      if (
        typeof row?.title !== 'string' ||
        !row.title.trim() ||
        !['approved', 'pending', 'rejected'].includes(row.status) ||
        !Array.isArray(row.sources) ||
        !row.sources.length
      )
        throw Error('잘못된 결정입니다.');
      const { sources, strategies } = row;
      if (strategies !== undefined && (!Array.isArray(strategies) || strategies.length !== sources.length))
        throw Error('후보별 구성 방식이 일치하지 않습니다.');
      const choices = sources.map((id,position)=>{
        if (!Number.isInteger(id) || !candidates[id] || seen.has(id))
          throw Error('중복되거나 잘못된 후보입니다.');
        seen.add(id);
        const strategy = strategies?.[position] ?? null;
        // A saved automatic default is not a reviewer decision.
        if (strategy && !plans[id].recommended && row.members?.[position]?.plan?.recommended===strategy)
          return null;
        if (strategy!==null) validateStrategy(id,strategy);
        return strategy;
      });
      const rule = policy(sources);
      const requested = row.disposition ?? rule.allowed[0];
      const disposition = rule.allowed.includes(requested) ? requested : 'hold';
      const decision: Decision = {
        title: row.title, status: row.status, sources, disposition,
        strategies: choices,
      };
      if (row.story !== undefined) decision.story = checkedStory(row.story);
      if (decision.status === 'approved' && approvalIssue(decision, rule)) decision.status = 'pending';
      return decision;
    });
    if (input.candidates.some((_, i) => !seen.has(i))) throw Error('누락된 후보가 있습니다.');
    if (initial) {
      rows = next;
      history.length = 0;
    } else commit(next);
  }
  function resolve(row: Decision) {
    const variants = [...new Set(row.sources.flatMap((id) => candidates[id].variants))];
    const groups = row.sources.flatMap((id) => candidates[id].groups);
    return { variants, groups };
  }
  function tokenCSS(used?: Set<string>) {
    const scales = input.scales.filter((s) => !used || s.sources.some((name) => used.has(name)));
    const vars = scales.flatMap((s) => s.steps.map((t) => `  ${t.name}: ${t.value};`));
    for (const t of tokens) {
      if (!used || used.has(t.name)) vars.push(`  ${t.name}: ${t.alias ?? t.value};`);
    }
    return vars.length ? `:root {\n${vars.join('\n')}\n}\n\n` : '';
  }
  return {
    candidates,
    plans,
    strategyFor,
    promote(id: number) {
      const child = candidates[id]?.child;
      if (!child) throw Error('하위 후보를 선택하세요.');
      const existing = rows.findIndex((r) => r.sources.includes(id));
      if (existing !== -1) return existing;
      const index = rows.findIndex((r) => r.sources.includes(child.parent)) + 1;
      commit(rows.toSpliced(index, 0, original(id)));
      return index;
    },
    get rows() {
      return rows;
    },
    get canUndo() {
      return history.length > 0;
    },
    dispositions(index: number) {
      return policy(rows[index].sources).allowed;
    },
    setStory(index: number, value?: DecisionStory) {
      const row = rows[index];
      if (!row) throw Error('검토할 후보를 선택하세요.');
      const story = value === undefined ? undefined : checkedStory(value);
      if (
        row.story?.rule === story?.rule &&
        row.story?.reason === story?.reason &&
        recordKeys.every((key) => row.story?.record?.[key] === story?.record?.[key])
      ) return;
      const next = { ...row };
      if (story) next.story = story;
      else delete next.story;
      commit(rows.with(index, next));
    },
    setDisposition(index: number, disposition: Disposition) {
      const row = rows[index];
      if (!policy(row.sources).allowed.includes(disposition)) throw Error('이 판정을 뒷받침할 근거가 없습니다.');
      if (row.disposition !== disposition) commit(rows.with(index, { ...row, disposition, status: 'pending' }));
    },
    approvalIssue(index: number) {
      return approvalIssue(rows[index]);
    },
    decide(index: number | number[], status: Status) {
      const selected = new Set(typeof index === 'number' ? [index] : index);
      if (status === 'approved') {
        for (const i of selected) {
          const issue = rows[i] && approvalIssue(rows[i]);
          if (issue) throw Error(issue);
        }
      }
      if (![...selected].some((i) => rows[i] && rows[i].status !== status)) return;
      commit(rows.map((r, i) => (selected.has(i) ? { ...r, status } : r)));
    },
    choose(index: number, source: number, strategy: Strategy | null) {
      const row = rows[index];
      const position = row?.sources.indexOf(source) ?? -1;
      if (position < 0) throw Error('해당 결정에 포함되지 않은 후보입니다.');
      if (strategy !== null) validateStrategy(source, strategy);
      if (row.strategies[position] === strategy) return;
      const strategies = row.strategies.with(position, strategy);
      commit(rows.with(index, { ...row, strategies, status: 'pending' }));
    },
    merge(indexes: number[], name: string, discardStories = false) {
      const selected = new Set(indexes);
      if (selected.size < 2 || !name.trim() || indexes.some((i) => !rows[i]))
        throw Error('후보 두 개 이상과 이름이 필요합니다.');
      const merged: Decision = { title: name.trim(), sources: [], strategies: [], status: 'pending', disposition: 'hold' };
      for (const [i, row] of rows.entries()) {
        if (!selected.has(i)) continue;
        if (row.story && !discardStories) throw Error('합치기 전에 기존 결정 기록의 삭제를 확인하세요.');
        merged.sources.push(...row.sources);
        merged.strategies.push(...row.strategies);
      }
      merged.disposition = policy(merged.sources).allowed[0];
      const first = Math.min(...selected);
      commit(rows.flatMap((row, i) => (i === first ? [merged] : selected.has(i) ? [] : [row])));
    },
    split(index: number, discardStory = false) {
      const row = rows[index];
      if (!row || row.sources.length < 2) throw Error('합친 후보만 분리할 수 있습니다.');
      if (row.story && !discardStory) throw Error('분리하기 전에 병합한 후보의 결정 기록 삭제를 확인하세요.');
      const originals = row.sources.map((id, i) => original(id, row.strategies[i]));
      const next = rows.filter((_, i) => i !== index).concat(originals);
      commit(next.sort((a, b) => a.sources[0] - b.sources[0]));
    },
    undo() {
      rows = history.pop() ?? rows;
    },
    restore,
    resolve,
    tokenCSS,
    snapshot() {
      return {
        schema: 'screen-review/1',
        fingerprint,
        project: input.project,
        decisions: rows.map((row) => {
          const { variants, groups } = resolve(row);
          return {
            ...row,
            members: row.sources.map((id, i) => {
              const strategy = strategyFor(row, i);
              const { options, recommended, reason, ...structure } = plans[id];
              const design = row.disposition==='extract' && recommended ? {...structure,recommended,reason} : structure;
              const guardrail = candidates[id].guardrail;
              return {
                source: id,
                title: candidates[id].title,
                generation: candidates[id].generation ?? 'unknown',
                child: candidates[id].child,
                controlRole: candidates[id].controlRole,
                screens: candidates[id].screenIds?.map((screen) => ({
                  name: input.screens![screen],
                  classes: candidates[id].variants
                    .filter((v) => input.variantScreens![v] === screen)
                    .map((v) => classes[v]),
                  compositions: candidates[id].groups
                    .filter((g) => input.groups[g].screen === screen)
                    .map((g) => `ui-composition-${g + 1}`),
                })),
                strategy,
                guardrail,
                plan: strategy ? { ...design, contract: options[strategy] } : design,
                classes: candidates[id].variants.map((i) => classes[i]),
                compositions: candidates[id].groups.map((i) => `ui-composition-${i + 1}`),
              };
            }),
            classes: variants.map((i) => classes[i]),
            compositions: groups.map((i) => `ui-composition-${i + 1}`),
          };
        }),
      };
    },
    approvedCSS() {
      const ids = new Set<number>();
      for (const row of rows) {
        if (row.status !== 'approved') continue;
        const { variants, groups } = resolve(row);
        for (const id of variants) ids.add(id);
        for (const id of groups) ids.add(classes.length + id);
      }
      if (!ids.size) return '';
      const css = [...ids].map((i) => rules[i]).join('\n\n');
      const used = new Set(css.match(/--ui-[\w-]+/g));
      return tokenCSS(used) + css + '\n';
    },
  };
}
