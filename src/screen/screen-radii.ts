import type { Snapshot } from './observe-screen.ts';
import type { Scale } from './screen-scales.ts';

type Shape = 'square' | 'rounded' | 'pill' | 'circle' | 'partial' | 'ellipse' | 'unmeasured';
type Generation = 'modern' | 'legacy' | 'unknown';
interface Choice {
  shape: Shape;
  token?: string;
  values: string[];
  variants: number[];
  screens: number[];
  independent: number;
  count: number;
  ratio?: [number, number];
}
export interface RadiusReport {
  component: string;
  generation: Generation;
  status: 'supported' | 'proposal' | 'hold';
  reason: string;
  recommended?: string;
  choices: Choice[];
}

// CSS clamps a uniform circular radius to half the shorter edge. A percentage
// instead resolves against both axes, so 50% on a rectangle is an ellipse.
function classify(raw: string, width: number, height: number): { shape: Shape; ratio?: number } {
  const [horizontal, vertical] = raw.split(/\s*\/\s*/);
  const corners = horizontal.split(/\s+/);
  if (new Set(corners).size > 1 || (vertical && new Set(vertical.split(/\s+/)).size > 1))
    return { shape: 'partial' };
  if (vertical && vertical !== horizontal) return { shape: 'ellipse' };
  const m = /^(\d+(?:\.\d+)?)(px|%)$/.exec(corners[0]);
  if (!m || !width || !height) return { shape: 'unmeasured' };
  const n = Number(m[1]);
  if (!n) return { shape: 'square', ratio: 0 };
  const square = Math.abs(width - height) <= 1;
  if (m[2] === '%' && !square) return { shape: 'ellipse' };
  const radius = m[2] === '%' ? (n * height) / 100 : n;
  const ratio = Math.min(radius, width / 2, height / 2) / height;
  if (radius >= Math.min(width, height) / 2) return { shape: square ? 'circle' : 'pill', ratio };
  return { shape: 'rounded', ratio };
}

const controls = new Set([
  'button',
  'link',
  'input',
  'spinbutton',
  'colorInput',
  'slider',
  'select',
  'textarea',
  'checkbox',
  'radio',
  'toggle',
  'tab',
  'menuitem',
  'summary',
]);

export function radiusReports(snapshot: Snapshot, scales: Scale[]): RadiusReport[] {
  const stops = new Map<string, string>();
  for (const scale of scales)
    if (scale.name === 'radius' || scale.name === 'radius-percent') {
      for (const step of scale.steps)
        if (step.observed) stops.set(step.value, step.name.slice('--scale-'.length));
    }
  type Vote = { choice: Choice; sources: Set<string | number> };
  const families = new Map<string, { component: string; generation: Generation; votes: Map<string, Vote> }>();
  for (const [id, v] of snapshot.variants.entries()) {
    const raw = v.style['border-radius'];
    if (v.contextOnly || !raw || (!v.radiusRole && !controls.has(v.role))) continue;
    const transparent = v.style['background-color'] === 'rgba(0, 0, 0, 0)';
    const noLine = v.style['border-style'] === 'none' || v.style['border-width'] === '0px';
    const bare = (transparent && noLine) || (v.role === 'input' && noLine);
    const component = v.radiusRole ?? (bare ? `bare-${v.role}` : v.role === 'input' ? 'field' : v.role);
    const generation = v.generation?.kind ?? 'unknown';
    const key = `${component}:${generation}`;
    const screen = v.screen ?? 0;
    const source = snapshot.captures?.[screen]?.source ?? screen;
    let family = families.get(key);
    if (!family) families.set(key, (family = { component, generation, votes: new Map() }));
    const sizes = v.radiusSizes ?? [
      [v.sample?.width ?? v.box?.[2] ?? 0, v.sample?.height ?? v.box?.[3] ?? 0, v.count],
    ];
    for (const [w, h, count] of sizes) {
      const { shape, ratio } = classify(raw, w, h);
      const token =
        shape === 'pill' || shape === 'circle' || shape === 'square'
          ? shape
          : shape === 'rounded'
            ? stops.get(raw)
            : undefined;
      const value = token ?? `${shape}:${raw}`;
      let vote = family.votes.get(value);
      if (!vote) {
        const choice: Choice = {
          shape,
          token,
          values: [],
          variants: [],
          screens: [],
          independent: 0,
          count: 0,
        };
        family.votes.set(value, (vote = { choice, sources: new Set() }));
      }
      const c = vote.choice;
      vote.sources.add(source);
      c.independent = vote.sources.size;
      c.count += count;
      if (!c.values.includes(raw)) c.values.push(raw);
      if (c.variants.at(-1) !== id) c.variants.push(id);
      if (!c.screens.includes(screen)) c.screens.push(screen);
      if (ratio !== undefined)
        c.ratio = c.ratio ? [Math.min(c.ratio[0], ratio), Math.max(c.ratio[1], ratio)] : [ratio, ratio];
    }
  }
  const reports: RadiusReport[] = [];
  for (const { component, generation, votes } of families.values()) {
    const choices = [...votes.values()]
      .map((v) => v.choice)
      .sort((a, b) => b.independent - a.independent || b.count - a.count);
    const regular = choices.filter((c) => ['rounded', 'square', 'pill'].includes(c.shape));
    const best = regular[0];
    const common = { component, generation, choices };
    if (!best || generation === 'legacy') {
      reports.push({
        ...common,
        status: 'hold',
        reason: generation === 'legacy' ? '이전 구현은 비교 근거로만 사용' : '일반형 치수 근거 부족',
      });
    } else if (best.independent === regular[1]?.independent) {
      reports.push({ ...common, status: 'hold', reason: '독립 화면 수 동률 · 반복 횟수로 확정하지 않음' });
    } else if (!best.token) {
      reports.push({ ...common, status: 'hold', reason: '일치하는 실측 단계 없음 · 원본 유지' });
    } else {
      const supported = generation === 'modern' && best.independent >= 2;
      reports.push({
        ...common,
        recommended: best.token,
        status: supported ? 'supported' : 'proposal',
        reason:
          best.independent < 2
            ? '독립 화면 1개'
            : supported
              ? '서로 다른 모던 화면에서 반복'
              : '구현 세대 미확인',
      });
    }
  }
  return reports;
}
