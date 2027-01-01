#!/usr/bin/env node
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { auditDialog } from '../audit/dialog-audit.ts';
import { auditFields } from '../audit/field-audit.ts';
import { auditRender, renderAssessment } from '../audit/render-audit.ts';
import { captureFigma } from '../figma/capture.ts';
import { comparePages } from '../figma/compare-pages.ts';
import { probeCommand } from '../review/probe.ts';
import { renderReviewSVG } from '../review/review-board.ts';
import { reviewCommand } from '../review/review.ts';
import { captureCommand } from '../screen/capture-screen.ts';
import { compareConsumers } from './compare-consumers.ts';
import { evaluateRules, parseContract, record, requireThat, text } from './contract.ts';
import { designSpec } from './design-spec.ts';

const contract = '.design/contract.json';
const registry = '.design/components.json';
const usage = `화면결 · hwamyeon-gyeol <명령> [옵션]

  probe URL...   입력을 조작해 컴포넌트 설계안 만들기
  probe --example temperature  외부 사이트 없이 온도 입력 오류와 복구 비교하기
  probe --example inputs  탐방 준비 예제로 숫자 합계와 준비물 선택 비교하기
  probe URL --task sum --task selection  지정한 주소에서 합계와 선택 동작만 확인하기
  review [FILE]  사이트 조사 또는 저장한 관찰 검토
  review --components  직접 조작하고 이 브라우저에 판단 남기기

사용 예
  npm run gyol -- probe https://example.org/editor --out out/probe
  npm run gyol -- review --url https://example.org/ --out out/site
  npm run gyol -- review out/site/screens.json --static --out out/design

상세 옵션: probe --help, review --help
추가 도구: help tools`;
const tools = `화면결 · hwamyeon-gyeol <명령> [옵션]

개별 자료 수집과 검사
  capture URL --out FILE | --snippet
  audit field META CASES | dialog TRACE | render FILE [SELECTOR] [--standard both|kwcag|wcag]
  figma compare BASE [TARGET] [--mapping FILE] [--min-width N] [--min-height N]
  figma capture DIR PAGE_URL [--plan | NODE_ID...]
  svg INPUT.json OUTPUT.svg

제품 저장소에서 실행
  inspect BASE | search BASE QUERY | verify BASE HEAD
  spec BASE [QUERY...] [--profile FILE] [--format json|md]
  consumers BASE HEAD --module PATH [--export NAME] FILE.tsx...`;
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
async function audit([kind, ...args]: string[]) {
  const { positionals, values } = parseArgs({
    args, allowPositionals: true, options: { standard: { type: 'string' } },
  });
  const [path, option, ...extra] = positionals;
  if (!path || extra.length || kind !== 'render' && values.standard !== undefined) throw Error(tools);
  if (kind === 'field' && option) {
    return auditFields(readFileSync(path, 'utf8'), readFileSync(option, 'utf8'));
  }
  if (kind === 'dialog' && option === undefined) {
    const bytes = readFileSync(path);
    const report = auditDialog(JSON.parse(bytes.toString('utf8')));
    process.exitCode = { observed: 0, mismatch: 1, incomplete: 3 }[report.status];
    return { ...report, traceSha256: createHash('sha256').update(bytes).digest('hex') };
  }
  if (kind !== 'render') throw Error(tools);
  const standard = values.standard?.toLowerCase() ?? 'both';
  if (standard !== 'wcag' && standard !== 'kwcag' && standard !== 'both')
    throw Error('--standard에는 both, kwcag, wcag 중 하나를 지정하세요.');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ locale: 'ko-KR' });
    await page.goto(pathToFileURL(resolve(path)).href);
    const report = renderAssessment(await auditRender(page, option ?? 'body'), standard);
    if ('violations' in report && report.violations.length) process.exitCode = 1;
    if ('criteria' in report && report.criteria.some(item => item.evidence.length)) process.exitCode = 3;
    return report;
  } finally {
    await browser.close();
  }
}

const argv = process.argv.slice(2);
const [command, ...args] = argv;
const productCheck = ['inspect', 'search', 'verify'].includes(command);
try {
  if (command === 'review') await reviewCommand(args);
  else if (command === 'probe') await probeCommand(args);
  else if (command === 'capture') await captureCommand(args);
  else if (command === 'help' && args[0] === 'tools') console.log(tools);
  else if (!command || command === 'help' || command === '--help' || command === '-h') console.log(usage);
  else if (args.includes('--help') || args.includes('-h')) console.log(tools);
  else if (command === 'audit') console.log(JSON.stringify(await audit(args), null, 2));
  else if (command === 'figma' && args[0] === 'compare') comparePages(args.slice(1));
  else if (command === 'figma' && args[0] === 'capture') await captureFigma(args.slice(1));
  else if (command === 'svg') renderReviewSVG(args);
  else if (command === 'consumers') compareConsumers(args);
  else if (command === 'spec') designSpec(args);
  else if (productCheck) {
    const result = await run(argv);
    console.log(JSON.stringify(result, null, 2));
    if ('status' in result && result.status === 'blocked') process.exitCode = 1;
  } else throw Error(usage);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (productCheck) console.log(JSON.stringify({ schema: 1, status: 'invalid', errors: [message] }, null, 2));
  else {
    const stderr = error instanceof Error && 'stderr' in error ? error.stderr : undefined;
    console.error(stderr?.toString().trim() || message);
  }
  process.exitCode = 2;
}
