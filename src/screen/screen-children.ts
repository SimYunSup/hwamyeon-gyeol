import type { Snapshot } from './observe-screen.ts';
import type { Candidate } from './screen-review.ts';
import type { Plan } from './screen-structure.ts';
import { guardrail } from './screen-evidence.ts';

export interface ChildSource {
  parent: number;
  area?: string;
  samples: { group: number; part: number; variant: number }[];
}

const controls: Record<string, string> = {
  button: 'Button',
  link: 'Link',
  input: 'Input',
  textarea: 'Textarea',
  select: 'Select',
  checkbox: 'Checkbox',
  radio: 'Radio',
  toggle: 'Switch',
  tab: 'Tab',
  menuitem: 'MenuItem',
};

// A branch is available for review, not another top-level proposal. Keep the
// exact occurrence so identical text styles in two regions show the right UI.
export function childCandidates(snapshot: Snapshot, candidates: Candidate[], plans: Plan[]) {
  const result: Candidate[] = [];
  for (const [parent, candidate] of candidates.entries()) {
    const branches = new Map<string, Candidate>();
    const plan = plans[parent];
    for (const group of candidate.groups) {
      const g = snapshot.groups[group];
      const actions = new Map(g.links?.map((link) => [link.part, link.action]));
      for (const [part, variant] of g.parts.entries()) {
        const native = snapshot.variants[variant].role;
        if (!Object.hasOwn(controls, native)) continue;
        const action = actions.get(part);
        const role = action === 'command' ? 'button' : native;
        const area =
          plan.groupKeys[group]?.[g.regions?.findIndex((r) => part >= r.start && part < r.end) ?? -1];
        const region = plan.regions.find((r) => r.key === area);
        const evidence = g.partBehavior?.[part] ?? undefined;
        const rule = guardrail([evidence]);
        const boundary = JSON.stringify(['child', role, area]);
        const key = JSON.stringify([boundary, rule.key ?? [group, part]]);
        let child = branches.get(key);
        if (!child) {
          const title = [candidate.title, region?.label, controls[role]].filter(Boolean).join(' › ');
          child = {
            title,
            controlRole: role,
            boundary,
            child: { parent, area, samples: [] },
            count: 0,
            groups: [],
            variants: [],
          };
          if (snapshot.screens) child.screenIds = [];
          branches.set(key, child);
          result.push(child);
        }
        child.count += g.count;
        if (!child.variants.includes(variant)) child.variants.push(variant);
        child.child!.samples.push({ group, part, variant });
        if (g.screen !== undefined && !child.screenIds!.includes(g.screen)) child.screenIds!.push(g.screen);
      }
    }
  }
  for (const child of result)
    child.guardrail = guardrail(child.child!.samples.map(({ group, part }) =>
      snapshot.groups[group].partBehavior?.[part] ?? undefined));
  return result;
}

export function linkListTitle(g: Snapshot['groups'][number]) {
  const links = g.links;
  if (!links?.length) return;
  const boxes = links.flatMap((l) => (g.partBoxes?.[l.part] ? [g.partBoxes[l.part]] : []));
  const row =
    boxes.length > 1 &&
    boxes.filter((b) => Math.abs(b[1] - boxes[0][1]) < Math.min(b[3], boxes[0][3])).length >=
      boxes.length * 0.8;
  const column = boxes.length > 1 && boxes.every((b) => Math.abs(b[0] - boxes[0][0]) < 12);
  const layout = row ? '가로' : column ? '세로' : '복합';
  // Prefer a descriptive name when public labels are available.
  const words = links.map((l) => l.label?.trim() ?? '').filter(Boolean);
  if (words.filter((w) => /^\d+(?:위|쪽|페이지)?$/.test(w)).length >= 3) return '페이지 이동';
  if (
    words.some((w) => /^(로그인|로그아웃|sign in|sign out)$/i.test(w)) &&
    words.some((w) => /회원가입|마이페이지|주문|account|register/i.test(w))
  )
    return '계정·회원 메뉴';
  if (words.some((w) => /개인정보|privacy/i.test(w)) && words.some((w) => /이용약관|terms/i.test(w)))
    return '정책·서비스 안내';
  if (row && links.length >= 5 && links.some((l) => l.current || l.selected || l.marker))
    return links.every((l) => l.samePath) ? '분야별 필터' : '선택형 탐색 메뉴';
  if (words.filter((w) => /[?？]$/.test(w)).length >= 2) return '자주 묻는 질문';
  if (column && links.length >= 10) return '분류 탐색';
  if (links.every((l) => l.action === 'command')) return `${layout} 실행 메뉴`;
  if (links.some((l) => l.expanded !== undefined)) return `${layout} 펼침 메뉴`;
  if (links.every((l) => l.samePath && l.action === 'internal')) return `${layout} 조건 탐색`;
  if (links.every((l) => l.newWindow || l.action === 'external')) return `${layout} 외부 연결 메뉴`;
  if (links.some((l) => l.action === 'command')) return `${layout} 이동·실행 메뉴`;
  if (links.every((l) => l.icon)) return `${layout} 아이콘 링크`;
  return `${layout} 이동 메뉴`;
}
