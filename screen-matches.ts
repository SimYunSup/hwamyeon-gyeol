import type { Snapshot } from './observe-screen.ts';
import type { Candidate } from './screen-review.ts';

// Family numbers and variant indices are local to each capture. Never compare them directly.
export function styleKeys(variants: Snapshot['variants']) {
  const signatures = new Map<string, number>();
  return variants.map(({ role, style }) => {
    const key = JSON.stringify([
      role,
      Object.keys(style)
        .sort()
        .map((k) => [k, style[k]]),
    ]);
    if (!signatures.has(key)) signatures.set(key, signatures.size);
    return signatures.get(key)!;
  });
}
export function matchScreens(snapshot: Snapshot, local: Candidate[], styleIds: number[]) {
  const { groups } = snapshot;
  function layout(id: number) {
    const g = groups[id];
    const direction =
      g.regions?.[0]?.direction ?? (g.box ? (g.box[2] >= g.box[3] ? 'row' : 'column') : 'unknown');
    const sections = g.regions ?? [{ start: 0, end: g.parts.length, below: false }];
    const structure = sections.map(({ start, end, below }) => {
      const parts = g.parts.slice(start, end).map((v) => styleIds[v]);
      // Repeated controls can change the action, so collapse only runs of navigation links.
      const collapse = g.kind === 'navigation' || g.kind === 'menu' || g.kind === 'tabs';
      return [
        !!below,
        collapse
          ? parts.filter(
              (v, i) =>
                i === 0 || v !== parts[i - 1] || snapshot.variants[g.parts[start + i]].role !== 'link',
            )
          : parts,
      ];
    });
    return JSON.stringify([g.kind, g.align, direction, structure]);
  }
  // Only group families with a common measured variant. Ignore repeated equal siblings
  // (e.g. 6 vs 7 links), not differences in the order of controls, style or layout.
  const origins = local.map((c) => snapshot.variants[c.variants[0]].screen!);
  const keys = local.map((c) => {
    if (!c.groups.length)
      return new Set([
        'leaf:' +
          c.variants
            .map((i) => styleIds[i])
            .sort((a, b) => a - b)
            .join(','),
      ]);
    const matches = new Set<string>();
    for (const index of c.groups) {
      const g = groups[index];
      const behavior = JSON.stringify([...new Set(g.links?.map((l) => `${l.action}:${l.newWindow}`))].sort());
      matches.add(behavior + layout(index));
      if (g.kind === 'menu' && g.links && g.links.length >= 3 && g.links.every((l) => l.label) && g.box) {
        const names = g.links.map((l) => [l.label, l.action, l.newWindow]);
        matches.add(JSON.stringify(['labeled-menu', names, g.box[2], g.box[3]]));
      }
      // Equal measured controls can differ in incidental padding or inherited colors.
      // Keep their exact sizes and type metrics, not the page-specific control labels.
      if (g.box && g.partBoxes && ['form', 'search', 'navigation', 'menu', 'media'].includes(g.kind ?? '')) {
        const controls = g.parts.map((v, i) => {
          const { role, style } = snapshot.variants[v];
          return [
            role,
            ...g.partBoxes![i],
            role === 'image' ? null : style['font-size'],
            role === 'image' ? null : style['font-weight'],
            style['border-radius'],
          ];
        });
        matches.add(behavior + JSON.stringify(['controls', g.kind, g.box.slice(2), controls]));
      }
      if (g.kind !== 'card' || !g.regions || g.regions.length < 3 || c.count < 2) continue;
      // A repeated row may have extra detail lines. Only relax the middle body;
      // preserve the measured leading/trailing regions and their style signatures.
      const regions = g.regions.filter((region) => !region.below);
      // An optional rank column and a preview underneath the cover do not
      // change a row with the same media, title style and control cluster.
      if (regions.length < 3) continue;
      const last = regions.at(-1)!;
      const actions = g.parts.slice(last.start, last.end);
      if (
        actions.some((v) => snapshot.variants[v].role === 'checkbox') &&
        actions.some((v) => snapshot.variants[v].role === 'input') &&
        actions.some((v) => snapshot.variants[v].role === 'button')
      ) {
        const media = g.parts.slice(0, last.start).filter((v) => snapshot.variants[v].role === 'image');
        const bodyLinks = g.parts.slice(0, last.start).filter((v) => snapshot.variants[v].role === 'link');
        if (media.length && bodyLinks.length) {
          const title = bodyLinks.reduce((a, b) =>
            parseFloat(snapshot.variants[b].style['font-size']) >
            parseFloat(snapshot.variants[a].style['font-size'])
              ? b
              : a,
          );
          matches.add(
            JSON.stringify([
              'selectable-row',
              g.box?.[2],
              regions[0].direction,
              styleIds[media[0]],
              styleIds[title],
              actions.map((v) => styleIds[v]),
              g.links?.filter((l) => l.part >= last.start).map((l) => l.action),
            ]),
          );
        }
      }
      const body = regions.length - 2;
      const shape = regions.map(({ start, end }, i) => {
        const ids = g.parts.slice(start, end);
        if (i !== body) return ids.map((v) => styleIds[v]);
        const text = ids.filter((v) => ['text', 'heading', 'link'].includes(snapshot.variants[v].role));
        if (!text.length) return ids.map((v) => styleIds[v]);
        const title = text.reduce((a, b) =>
          parseFloat(snapshot.variants[a].style['font-size']) >=
          parseFloat(snapshot.variants[b].style['font-size'])
            ? a
            : b,
        );
        return ['body', styleIds[title]];
      });
      matches.add(behavior + JSON.stringify(['row', g.align, regions[0].direction, shape]));
    }
    return matches;
  });
  const byKey = new Map<string, Map<number, number>>();
  for (const [i, signatures] of keys.entries())
    for (const signature of signatures) {
      const page = origins[i];
      const hits = byKey.get(signature) ?? new Map<number, number>();
      hits.set(page, hits.has(page) ? -1 : i);
      byKey.set(signature, hits);
    }
  const result: Candidate[] = [];
  const assigned = new Set<number>();
  for (const [i, c] of local.entries()) {
    if (assigned.has(i)) continue;
    const screenIds = [origins[i]];
    const merged = { ...c, groups: [...c.groups], variants: [...c.variants], screenIds };
    result.push(merged);
    const possible = new Map<number, Set<number>>();
    for (const key of keys[i]) {
      const hits = byKey.get(key)!;
      if (hits.get(origins[i]) !== i) continue;
      for (const [screen, j] of hits) {
        if (screen === origins[i] || j < 0) continue;
        const ids = possible.get(screen) ?? new Set<number>();
        ids.add(j);
        possible.set(screen, ids);
      }
    }
    let common = keys[i];
    for (const [screen, ids] of possible) {
      if (ids.size !== 1) continue;
      const [j] = ids;
      if (j < i || assigned.has(j)) continue;
      // A candidate may overlap two different families via two of its variants.
      // Do not pick one just because that screen was passed first.
      if (
        [...keys[j]].some((key) => {
          const other = byKey.get(key)!.get(origins[i]);
          return other !== undefined && other !== i;
        })
      )
        continue;
      const same = new Set(
        [...common].filter(
          (k) => keys[j].has(k) && byKey.get(k)!.get(screen) === j && byKey.get(k)!.get(origins[i]) === i,
        ),
      );
      if (!same.size) continue;
      common = same;
      assigned.add(j);
      screenIds.push(screen);
      merged.count += local[j].count;
      merged.groups.push(...local[j].groups);
      merged.variants.push(...local[j].variants);
    }
  }
  return result;
}
