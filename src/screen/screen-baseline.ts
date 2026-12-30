import type { Box, Snapshot } from './observe-screen.ts';
import type { RadiusReport } from './screen-radii.ts';
import { styleKeys } from './screen-matches.ts';
import { componentSources } from '../../system/observations.ts';

const family = new Map(Object.entries({
  button:'Button', badge:'Badge', link:'Link', input:'Text input', checkbox:'Checkbox',
  radio:'Radio button', select:'Select', textarea:'Textarea', toggle:'Switch', summary:'Disclosure',
  tab:'Tabs', dialog:'Dialog', table:'Table', slider:'Slider', spinbutton:'SpinButton',colorInput:'ColorInput',
  meter:'Meter', progress:'ProgressBar', statusHistoryBar:'StatusHistoryBar',
}));

function graphic(role: string) {
  return role === 'image' || role === 'icon';
}

// A style variant captures only its first occurrence. Keep the actual sequence
// from the group crop: equally styled marks can have different filled states.
function visualGroups({ groups, variants }: Snapshot) {
  const result = [];
  for (const [id, group] of groups.entries()) {
    const { parts, partBoxes: boxes, image, box } = group;
    if (!image || !box || !boxes) continue;
    const strips: { start: number; count: number; crop: Box }[] = [];
    for (let start = 0; start < parts.length; start++) {
      if (variants[parts[start]].contextOnly || !graphic(variants[parts[start]].role)) continue;
      const [x, y, w, h] = boxes[start];
      let left = x, right = x + w, top = y, bottom = y + h;
      let end = start + 1;
      for (; end < parts.length && !variants[parts[end]].contextOnly && graphic(variants[parts[end]].role); end++) {
        const [nextX, nextY, width, height] = boxes[end];
        // Capture edges are rounded outwards; do not count stacked layers as units.
        const gap = Math.max(nextX - right, left - nextX - width);
        if (
          Math.abs(nextY - y) > 1 || Math.abs(width - w) > 1 || Math.abs(height - h) > 1 ||
          gap < -1 || gap > w
        ) break;
        left = Math.min(left, nextX);
        right = Math.max(right, nextX + width);
        top = Math.min(top, nextY);
        bottom = Math.max(bottom, nextY + height);
      }
      if (end === start + 1) continue;
      // Include an aligned caption below the marks, without counting it as a mark.
      if (end < parts.length && ['text', 'label'].includes(variants[parts[end]].role)) {
        const [cx, cy, cw, ch] = boxes[end];
        if (cx >= left && cx + cw <= right && cy >= bottom && cy <= bottom + h)
          bottom = cy + ch;
      }
      strips.push({ start, count: end - start, crop: [left, top, right - left, bottom - top] });
      start = end - 1;
    }
    if (strips.length) result.push({ id, screen: group.screen ?? 0, image, box, strips });
  }
  return result;
}

export function currentSystem(
  snapshot: Snapshot,
  radii: RadiusReport[],
  labels: ReadonlyMap<string, string>,
) {
  const { variants, screens = ['단일 화면'], captures } = snapshot;
  const styles = styleKeys(variants);
  const clusters = new Map<string, number[]>();
  const shapes = new Map<number, string[]>();
  for (const report of radii)
    for (const choice of report.choices)
      for (const id of choice.variants) {
        const values = shapes.get(id);
        if (values) values.push(choice.shape);
        else shapes.set(id, [choice.shape]);
      }
  for (const [i, v] of variants.entries()) {
    // Image assets and navigation landmarks are raw evidence. Only a
    // functional role, not a tag or matching styles, warrants a family.
    if (v.contextOnly || v.role === 'image' || v.role === 'navigation') continue;
    // Shared CSS alone does not identify a logo, glyph or other artwork.
    const key = JSON.stringify([styles[i], v.pattern, v.generation?.kind, v.radiusRole, shapes.get(i)?.sort()])
      + (graphic(v.role) ? v.image ?? '' : '');
    const ids = clusters.get(key);
    if (ids) ids.push(i);
    else clusters.set(key, [i]);
  }
  function row(ids: number[]) {
    const sources = new Set<string | number>();
    const names = ids.map((id) => {
      const screen = variants[id].screen ?? 0;
      sources.add(captures?.[screen]?.source ?? screen);
      return screens[screen];
    });
    const v = variants[ids[0]];
    return {
      role: v.role,
      title: labels.get(v.role) ?? v.role,
      pattern: v.pattern,
      generation: v.generation?.kind ?? 'unknown',
      style: v.style,
      ids,
      screens: names,
      sourceCount: sources.size,
      samples: ids.map((id) => {
        const item = variants[id];
        return {
          image: item.image,
          width: item.box?.[2] ?? item.sample?.width,
          height: item.box?.[3] ?? item.sample?.height,
          label: item.sample?.runs.map((r) => r.text).join(''),
        };
      }),
    };
  }
  const repeated = [], singleSource = [];
  for (const ids of clusters.values()) {
    const item = row(ids);
    if (item.sourceCount > 1) repeated.push(item);
    else singleSource.push(item);
  }
  const observed = screens.map(source=>({source,components:new Set<string>()}));
  for (const v of variants) {
    if (v.contextOnly) continue;
    const set = observed[v.screen ?? 0].components;
    const code = family.get(v.role);
    if (code) set.add(code);
    if (v.pattern) set.add(v.pattern);
  }
  for (const group of snapshot.groups) {
    if (group.interaction === 'submenu') observed[group.screen ?? 0].components.add('Navigation');
  }
  for (const target of snapshot.transitionTargets ?? []) {
    if (target.kind === 'carousel') observed[target.screen ?? 0].components.add('Carousel');
  }
  for(const piece of snapshot.pieces??[]){
    const code=piece.kind[0].toUpperCase()+piece.kind.slice(1);
    observed[piece.screen??0].components.add(code);
  }
  const sources = componentSources(observed.map(({source,components})=>({source,components:[...components]})));
  return { project: snapshot.project, screens, survey: snapshot.survey, surfaceLimits: snapshot.surfaceLimits,
    inputProbes:snapshot.inputProbes, captures, radii, repeated, singleSource, sources, visualGroups: visualGroups(snapshot) };
}
export type CurrentSystem = ReturnType<typeof currentSystem>;
