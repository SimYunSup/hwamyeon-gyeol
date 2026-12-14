#!/usr/bin/env node
// Compare Figma Desktop MCP get_metadata text exports. No network or model calls.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { outerScreens, type Screen } from './figma-metadata.ts';

type Pair = {
  name: string;
  base: string[];
  target: string[];
  status: 'ambiguous' | 'unmatched' | 'no-target' | 'same-name-candidate' | 'reviewed-task-pair';
  baseName?: string;
  targetName?: string;
  basis?: string;
  instanceNameCountChanges?: { name: string; before: number; after: number }[];
};

function inventory(path: string, minWidth: number, minHeight: number) {
  const data = readFileSync(path, 'utf8');
  return {
    ...outerScreens(data, minWidth, minHeight),
    sha256: createHash('sha256').update(data).digest('hex'),
  };
}
const group = (screens: Screen[]) => {
  const m = new Map<string, Screen[]>();
  for (const s of screens) {
    const k = s.name.normalize('NFC').trim().replace(/\s+/g, ' ');
    const existing = m.get(k);
    if (existing) existing.push(s);
    else m.set(k, [s]);
  }
  return m;
};
try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      'min-width': { type: 'string', default: '1024' },
      'min-height': { type: 'string', default: '600' },
      mapping: { type: 'string' },
    },
  });
  if (positionals.length < 1 || positionals.length > 2)
    throw Error(
      'usage: node src/figma/compare-pages.ts BASE.txt [TARGET.txt] [--mapping FILE] [--min-width 1024 --min-height 600]',
    );
  const dims = [Number(values['min-width']), Number(values['min-height'])] as const;
  if (!dims.every((n) => Number.isFinite(n) && n > 0)) throw Error('dimensions must be positive');
  const pages = positionals.map((p) => inventory(p, ...dims));
  const report = {
    scope: { minWidth: dims[0], minHeight: dims[1] },
    pages: pages.map(({ pageId, pageName, sha256, screens }) => ({
      pageId,
      pageName,
      sha256,
      screenCount: screens.length,
    })),
    pairs: [] as Pair[],
  };
  if (pages[1] && pages[0].pageId === pages[1].pageId)
    throw Error('same page is not a cross-page comparison');
  const used = pages.map(() => new Set());
  const compare = (a: Screen, b: Screen) =>
    [...new Set([...a.instances.keys(), ...b.instances.keys()])].sort().flatMap((name) => {
      const before = a.instances.get(name) || 0,
        after = b.instances.get(name) || 0;
      return before === after ? [] : [{ name, before, after }];
    });
  if (values.mapping) {
    if (pages.length !== 2) throw Error('--mapping needs both pages');
    const map: { pages: unknown; pairs: { task: string; basis: string; base: string; target: string }[] } =
      JSON.parse(readFileSync(values.mapping, 'utf8'));
    if (
      !Array.isArray(map.pages) ||
      map.pages.length !== 2 ||
      !map.pages.every((hash, i) => hash === pages[i].sha256)
    )
      throw Error('mapping snapshot mismatch: use the ordered SHA-256 values from the report');
    if (!Array.isArray(map.pairs) || !map.pairs.length) throw Error('mapping needs reviewed pairs');
    const lookup = pages.map((p) => new Map(p.screens.map((s) => [s.id, s])));
    for (const pair of map.pairs) {
      if (!pair || ![pair.task, pair.basis].every((s) => typeof s === 'string' && s.trim()))
        throw Error('mapping needs task and review basis');
      const ids = [pair.base, pair.target];
      const [a, b] = ids.map((id, i) => {
        const screen = lookup[i].get(id);
        if (!screen || used[i].has(id)) throw Error(`unknown or reused mapped node: ${id}`);
        used[i].add(id);
        return screen;
      });
      report.pairs.push({
        name: pair.task,
        base: [a.id],
        target: [b.id],
        baseName: a.name,
        targetName: b.name,
        basis: pair.basis,
        status: 'reviewed-task-pair',
        instanceNameCountChanges: compare(a, b),
      });
    }
  }
  const [left, right] = pages.map((p, i) =>
    group(used[i].size ? p.screens.filter((s) => !used[i].has(s.id)) : p.screens),
  );
  for (const name of new Set([...left.keys(), ...(right?.keys() || [])])) {
    const a = left.get(name) || [],
      b = right?.get(name) || [];
    const row: Pair = {
      name,
      base: a.map((s) => s.id),
      target: b.map((s) => s.id),
      status: right ? 'unmatched' : 'no-target',
    };
    if (a.length > 1 || b.length > 1) row.status = 'ambiguous';
    else if (a.length && b.length) {
      row.status = 'same-name-candidate';
      row.instanceNameCountChanges = compare(a[0], b[0]);
    }
    report.pairs.push(row);
  }
  console.log(JSON.stringify(report, null, 2));
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 2;
}
