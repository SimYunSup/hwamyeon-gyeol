import type { Snapshot } from './observe-screen.ts';
import { generationBoundary } from './screen-generations.ts';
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
  slider: 'Slider',
  spinbutton: 'SpinButton',
  colorInput: 'ColorInput',
  tab: 'Tab',
  menuitem: 'MenuItem',
};

// Layout alone is not a second review task. Leave ordinary occurrences in the
// parent inspector; only an independently recorded action can have a branch.
export function childCandidates(snapshot: Snapshot, candidates: Candidate[], plans: Plan[]) {
  const result: Candidate[] = [];
  for (const [parent, candidate] of candidates.entries()) {
    const branches = new Map<string, Candidate>();
    const plan = plans[parent];
    for (const group of candidate.groups) {
      const g = snapshot.groups[group];
      if (!g.partBehavior) continue;
      const actions = new Map(g.links?.map((link) => [link.part, link.action]));
      for (const [part, variant] of g.parts.entries()) {
        const evidence = g.partBehavior[part];
        if (!evidence) continue;
        const { role: native, contextOnly } = snapshot.variants[variant];
        if (contextOnly || !Object.hasOwn(controls, native)) continue;
        const action = actions.get(part);
        const role = action === 'command' ? 'button' : native;
        const pattern = role === 'link' ? snapshot.variants[variant].pattern : undefined;
        const area =
          plan.groupKeys[group]?.[g.regions?.findIndex((r) => part >= r.start && part < r.end) ?? -1];
        const region = plan.regions.find((r) => r.key === area);
        const rule = guardrail([evidence]);
        const generation = snapshot.variants[variant].generation;
        const boundary = generationBoundary(JSON.stringify(['child', pattern ?? role, area]), generation);
        const key = JSON.stringify([boundary, rule.key ?? [group, part]]);
        let child = branches.get(key);
        if (!child) {
          const title = [candidate.title, region?.label, pattern ?? controls[role]].filter(Boolean).join(' › ');
          child = {
            title,
            controlRole: role,
            generation: generation?.kind,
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
