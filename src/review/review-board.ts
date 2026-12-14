#!/usr/bin/env node
// Usage: node src/review/review-board.ts review.json board.svg
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
const [input, output] = process.argv.slice(2);
const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => entities[c] ?? c);

type Consumer = { flow: string; source: string };
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const consumer = (value: unknown): value is Consumer =>
  object(value) && text(value.flow) && text(value.source);
function requireFields<K extends string>(
  value: unknown,
  fields: K[],
  prefix: string,
): asserts value is Record<string, unknown> & Record<K, string> {
  for (const field of fields) {
    if (!object(value) || !text(value[field])) throw Error(`${prefix}${field}`);
  }
}
try {
  if (!input || !output) throw Error('usage: review-board.ts review.json board.svg');
  const r: unknown = JSON.parse(readFileSync(input, 'utf8'));
  requireFields(
    r,
    ['title', 'capture', 'provenance', 'revision', 'decision', 'exception', 'unverified'],
    'missing ',
  );
  const { consumers, action } = r;
  if (!Array.isArray(consumers) || !consumers.length || !consumers.every(consumer))
    throw Error('consumer flow and source required');
  if (action !== 'reuse' && action !== 'extract' && action !== 'local') throw Error('unknown action');
  if (
    action !== 'local' &&
    (['flow', 'source'] as const).some((k) => new Set(consumers.map((c) => c[k].trim())).size < 2)
  )
    throw Error('shared recommendation needs independent flows and source paths');
  const extraction: [string, string][] = [];
  if (action === 'extract') {
    const e = r.extractionEvidence;
    requireFields(
      e,
      ['existingComposition', 'remainingGap', 'observableImprovement', 'evidenceSource'],
      'extract requires extractionEvidence.',
    );
    extraction.push(
      ['기존 조합', e.existingComposition],
      ['남은 문제', e.remainingGap],
      ['개선 판단 기준', e.observableImprovement],
      ['검토 근거', e.evidenceSource],
    );
  }
  const img = readFileSync(resolve(dirname(input), r.capture));
  if (!img.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) throw Error('PNG capture required');
  let y = 318;
  const line = (s: string, size = 16, x = 24) =>
    `<text x="${x}" y="${(y += size + 9)}" font-size="${size}">${esc(s)}</text>`;
  const sections: [string, ...string[]][] = [
    ['관찰 출처', r.provenance],
    ['코드 기준', r.revision],
    ['호출부', ...consumers.map((c) => `${c.flow} · ${c.source}`)],
    ['판단 · ' + action, r.decision],
    ...extraction,
    ['이관하지 않을 예외', r.exception],
    ['아직 검증하지 않은 것', r.unverified],
  ];
  const rows = sections
    .map(([heading, ...values]) => line(heading, 18) + values.map((v) => line(v, 15, 36)).join(''))
    .join('');
  writeFileSync(
    output,
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1120" height="${y + 28}" viewBox="0 0 1120 ${y + 28}" font-family="Malgun Gothic, sans-serif"><title>${esc(r.title)}</title><rect width="100%" height="100%" fill="white"/><text x="24" y="40" font-size="25" font-weight="bold">${esc(r.title)}</text><image x="24" y="60" width="405" height="252" preserveAspectRatio="xMinYMin meet" xlink:href="data:image/png;base64,${img.toString('base64')}"/>${rows}</svg>`,
  );
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 2;
}
