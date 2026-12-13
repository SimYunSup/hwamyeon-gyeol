import type { Snapshot } from './observe-screen.ts';
import type { Candidate } from './screen-review.ts';
import { guardrail } from './screen-evidence.ts';

// Visual signatures describe measured styles, never interaction identity.
export function styleKeys(variants: Snapshot['variants']) {
  const signatures = new Map<string, number>();
  return variants.map(({ role, style }) => {
    const key = JSON.stringify([
      role,
      Object.keys(style).sort().map((k) => [k, style[k]]),
    ]);
    if (!signatures.has(key)) signatures.set(key, signatures.size);
    return signatures.get(key)!;
  });
}

export function matchScreens(snapshot: Snapshot, local: Candidate[]) {
  const clusters = new Map<string, Candidate[]>();
  const origins = local.map((c) => snapshot.variants[c.variants[0]].screen!);
  const keys = local.map((c, i) => {
    c.screenIds = [origins[i]];
    if (!c.guardrail?.key) return;
    const key = JSON.stringify([c.boundary, c.guardrail.key]);
    const hits = clusters.get(key);
    if (hits) hits.push(c);
    else clusters.set(key, [c]);
    return key;
  });
  const handled = new Set<string>();
  return local.flatMap((c, i) => {
    const key = keys[i];
    if (!key) return [c];
    const hits = clusters.get(key)!;
    if (hits.length === 1) return [c];
    const screenIds = hits.map((h) => h.screenIds![0]);
    // Identical contracts do not resolve two competing boundaries on one screen.
    if (new Set(screenIds).size !== hits.length) return [c];
    if (handled.has(key)) return [];
    handled.add(key);
    return [{
      ...c,
      screenIds,
      count: hits.reduce((sum, h) => sum + h.count, 0),
      groups: hits.flatMap((h) => h.groups),
      variants: hits.flatMap((h) => h.variants),
      guardrail: guardrail(hits.flatMap((h) => h.guardrail!.evidence)),
    }];
  });
}
