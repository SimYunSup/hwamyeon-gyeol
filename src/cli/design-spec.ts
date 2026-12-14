#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const registry = '.design/components.json';
const sections = ['api', 'structure', 'tokens', 'accessibility'] as const;
type Evidence = { path: string; blob: string };
type Claim = { statement: string; evidence: Evidence[] };
type Component = {
  id: string;
  source: Evidence;
  useWhen: string;
  avoidWhen: string;
} & Partial<Record<(typeof sections)[number], Claim[]>>;
type Report = {
  schema: 1;
  base: string;
  origin: { kind: string; sha256: string };
  components: Component[];
};

const text = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && !/[\r\n\0]/u.test(value);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const array = (value: unknown): value is unknown[] => Array.isArray(value);
function requireThat(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
function git(...args: string[]) {
  return execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'] });
}
function parseEntries(value: unknown, readEvidence: (path: unknown) => Evidence): Component[] {
  requireThat(array(value), 'registry must be an array');
  const ids = new Set<string>();
  return value.map((entry) => {
    requireThat(
      object(entry) && typeof entry.id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(entry.id),
      'invalid component id',
    );
    requireThat(!ids.has(entry.id), `duplicate component: ${entry.id}`);
    ids.add(entry.id);
    const { id, source, useWhen, avoidWhen, spec } = entry;
    requireThat(text(useWhen) && text(avoidWhen), `${id}: expected useWhen and avoidWhen`);
    const result: Component = { id, source: readEvidence(source), useWhen, avoidWhen };
    if (spec === undefined) return result;
    requireThat(
      object(spec) && Object.keys(spec).every((key) => sections.some((section) => section === key)),
      `${id}: invalid spec sections`,
    );
    for (const key of sections) {
      const claims = spec[key];
      requireThat(array(claims) && claims.length, `${id}: missing ${key} claims`);
      result[key] = claims.map((claim) => {
        requireThat(object(claim) && text(claim.statement), `${id}: invalid ${key} statement`);
        requireThat(array(claim.evidence) && claim.evidence.length, `${id}: ${key} claim requires evidence`);
        return { statement: claim.statement, evidence: [...new Set(claim.evidence)].map(readEvidence) };
      });
    }
    return result;
  });
}

function markdown({ base, origin, components }: Report) {
  const lines = [
    '# Component implementation guide',
    '',
    `Source commit: ${base}`,
    `Registry: ${origin.kind} · SHA-256 ${origin.sha256}`,
    '',
    'Review aid only; source presence does not verify claims, behavior, accessibility, or visual parity.',
  ];
  for (const entry of components) {
    lines.push(
      '',
      `## ${entry.id}`,
      '',
      `- Source: ${JSON.stringify(entry.source.path)}`,
      `- Use when: ${entry.useWhen}`,
      `- Avoid when: ${entry.avoidWhen}`,
    );
    if (!entry.api) lines.push('', 'No structured spec recorded.');
    for (const key of sections) {
      if (!entry[key]) continue;
      lines.push(
        '',
        `### ${key}`,
        '',
        ...entry[key].map(
          ({ statement, evidence }) =>
            `- ${statement} (evidence: ${evidence.map(({ path }) => JSON.stringify(path)).join(', ')})`,
        ),
      );
    }
  }
  return lines.join('\n');
}

try {
  const {
    values,
    positionals: [ref, ...query],
  } = parseArgs({
    allowPositionals: true,
    options: {
      profile: { type: 'string' },
      format: { type: 'string', default: 'json' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log('Usage: design-spec BASE [QUERY...] [--profile registry.json] [--format json|md]');
  } else {
    requireThat(
      ref && (values.format === 'json' || values.format === 'md'),
      'expected BASE and --format json|md (see --help)',
    );
    const base = git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).toString().trim();
    const evidence = new Map<string, Evidence>();
    const readEvidence = (path: unknown): Evidence => {
      requireThat(
        text(path) &&
          !/[\\:]/u.test(path) &&
          path.split('/').every((part) => part && part !== '.' && part !== '..'),
        `invalid repo-relative evidence path: ${path}`,
      );
      const cached = evidence.get(path);
      if (cached) return cached;
      const row = git('ls-tree', '-z', base, '--', `:(literal)${path}`).toString();
      const blob = /^100(?:644|755) blob ([a-f0-9]+)\t/u.exec(row)?.[1];
      requireThat(blob, `evidence must be a tracked regular file at BASE: ${path}`);
      const source = { path, blob };
      evidence.set(path, source);
      return source;
    };
    const bytes = values.profile ? readFileSync(values.profile) : git('show', `${base}:${registry}`);
    const origin = {
      kind: values.profile ? 'local-profile' : 'committed-registry',
      sha256: createHash('sha256').update(bytes).digest('hex'),
    };
    const words = query.join(' ').toLowerCase().split(/\s+/u).filter(Boolean);
    const components = parseEntries(JSON.parse(bytes.toString('utf8')), readEvidence).filter(
      ({ id, source, useWhen, avoidWhen }) => {
        const haystack = `${id} ${source.path} ${useWhen} ${avoidWhen}`.toLowerCase();
        return words.every((word) => haystack.includes(word));
      },
    );
    requireThat(!words.length || components.length, `no components match: ${query.join(' ')}`);
    const report: Report = { schema: 1, base, origin, components };
    console.log(values.format === 'md' ? markdown(report) : JSON.stringify(report, null, 2));
  }
} catch (error) {
  const stderr = error instanceof Error && 'stderr' in error ? error.stderr : undefined;
  console.error(
    `design-spec: ${stderr?.toString().trim() || (error instanceof Error ? error.message : String(error))}`,
  );
  process.exitCode = 2;
}
