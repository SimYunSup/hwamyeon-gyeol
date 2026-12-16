#!/usr/bin/env node
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluateRules, parseContract, record, requireThat, text } from './contract.ts';

const contract = '.design/contract.json';
const registry = '.design/components.json';
const usage = `hwamyeon-gyeol inspect BASE
hwamyeon-gyeol search BASE QUERY
hwamyeon-gyeol verify BASE HEAD`;
function git(...args: string[]) {
  return execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024 });
}
function commit(ref: string) {
  return git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).toString().trim();
}
function search(base: string, query: string) {
  const entries: unknown = JSON.parse(git('show', `${base}:${registry}`).toString());
  requireThat(Array.isArray(entries), 'component registry must be a list');
  const seen = new Set<string>();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = entries.filter((entry) => {
    requireThat(
      record(entry) && text(entry.id) && text(entry.source) && text(entry.useWhen) && text(entry.avoidWhen),
      'invalid component entry',
    );
    requireThat(!seen.has(entry.id), 'duplicate component ID');
    seen.add(entry.id);
    const description = [entry.id, entry.source, entry.useWhen, entry.avoidWhen].join(' ').toLowerCase();
    if (!words.every((word) => description.includes(word))) return false;
    requireThat(
      git('cat-file', '-t', `${base}:${entry.source}`).toString().trim() === 'blob',
      'component source must be a tracked file: ' + entry.source,
    );
    return true;
  });
  return { schema: 1, base, registry, matches };
}
async function check(cwd: string, id: string, argv: string[]) {
  const start = performance.now();
  let outputTail = '';
  const append = (chunk: string) => {
    outputTail = (outputTail + chunk).slice(-8000);
  };
  const exit = await new Promise<number | null>((resolve) => {
    const child = spawn(argv[0], argv.slice(1), {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    child.stdout.setEncoding('utf8').on('data', append);
    child.stderr.setEncoding('utf8').on('data', append);
    let failed = false;
    const timer = setTimeout(() => {
      failed = true;
      child.kill('SIGKILL');
      child.stdout.destroy();
      child.stderr.destroy();
      append('\nCheck timed out after 120 seconds');
    }, 120000);
    child.on('error', (err) => {
      failed = true;
      append(err.message);
    });
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      if (signal && !failed) append(`\nStopped by ${signal}`);
      resolve(failed ? null : code);
    });
  });
  return { id, argv, exit, outputTail, seconds: Math.round(performance.now() - start) / 1000 };
}
async function run(args: string[]) {
  const [command, ref, arg] = args;
  requireThat(
    (command === 'inspect' && args.length === 2) ||
      (['search', 'verify'].includes(command) && args.length === 3),
    usage,
  );
  const base = commit(ref);
  if (command === 'search') return search(base, arg);
  const bytes = git('show', `${base}:${contract}`);
  const { regions, checks, rules, owners, commands } = parseContract(JSON.parse(bytes.toString()));
  const report = {
    schema: 1,
    base,
    contract,
    contractSha256: createHash('sha256').update(bytes).digest('hex'),
  };
  if (command === 'inspect') {
    evaluateRules(rules, []);
    return { ...report, regions, checks, rules };
  }
  const head = commit(arg);
  git('merge-base', '--is-ancestor', base, head);
  const changed = git('diff', '--name-only', '-z', '--no-renames', base, head, '--')
    .toString()
    .split('\0')
    .filter(Boolean);
  const { errors, warnings } = evaluateRules(rules, changed);
  for (const path of changed) {
    const region = owners.get(path);
    if (!region || path === contract) errors.push(`outside implementation contract: ${path}`);
    else if (region.mode === 'preserve') errors.push(`protected region ${region.id}: ${path}`);
    else if (region.mode === 'create' && git('ls-tree', '-z', base, '--', `:(literal)${path}`).length)
      errors.push(`create requires a previously absent file: ${path}`);
  }
  const results = [];
  if (!errors.length) {
    const temp = mkdtempSync(join(tmpdir(), 'hwamyeon-'));
    const tree = join(temp, 'product');
    try {
      git('worktree', 'add', '--detach', '--quiet', tree, head);
      try {
        for (const [id, argv] of commands) {
          const result = await check(tree, id, argv);
          results.push(result);
          if (result.exit !== 0) errors.push('required check did not pass: ' + id);
        }
      } finally {
        git('worktree', 'remove', '--force', tree);
      }
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  }
  return {
    ...report,
    head,
    changed,
    requiredChecks: [...commands.keys()],
    results,
    errors,
    warnings,
    status: errors.length ? 'blocked' : 'passed',
    nextAction: errors.length
      ? 'resolve findings and rerun on the new commit'
      : 'review evidence and visual/UX requirements before merge',
  };
}
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) console.log(usage);
else
  try {
    const result = await run(args);
    console.log(JSON.stringify(result, null, 2));
    if ('status' in result && result.status === 'blocked') process.exitCode = 1;
  } catch (error) {
    console.log(
      JSON.stringify(
        { schema: 1, status: 'invalid', errors: [error instanceof Error ? error.message : String(error)] },
        null,
        2,
      ),
    );
    process.exitCode = 2;
  }
