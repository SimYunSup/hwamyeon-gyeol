import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync, renameSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const cli = resolve(import.meta.dirname, '../src/cli/hwamyeon-gyeol.ts');
function product(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'contract fixture-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'commit.gpgsign', 'false');
  function save() {
    git('add', '--all');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture');
    return git('rev-parse', 'HEAD');
  }
  function run(status: number, ...args: string[]) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: 'utf8' });
    assert.equal(result.status, status, result.stdout + result.stderr);
    return JSON.parse(result.stdout);
  }
  return { dir, save, run, git };
}
function fixture(t: TestContext) {
  const f = product(t);
  mkdirSync(join(f.dir, '.design'));
  const file = join(f.dir, 'row');
  writeFileSync(file, 'ok');
  const policy = join(f.dir, '.design/contract.json');
  const cfg = {
    regions: [
      { id: 'table', files: ['row'], mode: 'replace', basis: 'existing save contract', checks: ['save'] },
    ],
    checks: {
      save: [
        process.execPath,
        '-e',
        `process.exitCode=require('node:fs').readFileSync('row','utf8')==='ok'?0:1`,
      ],
    },
    rules: [],
  };
  const update = () => writeFileSync(policy, JSON.stringify(cfg));
  update();
  return { ...f, base: f.save(), cfg, update, file };
}
test('작업 디렉터리가 아닌 지정 커밋의 파일로 검증하고 worktree를 정리한다', (t) => {
  const { file, base, save, run, git } = fixture(t);
  writeFileSync(file, 'broken');
  const head = save();
  writeFileSync(file, 'ok');
  const report = run(1, 'verify', base, head);
  assert.equal(report.status, 'blocked');
  assert.equal(report.results[0].exit, 1);
  assert.equal(run(0, 'verify', base, base).status, 'passed');
  assert.equal(git('worktree', 'list', '--porcelain').split('worktree ').length, 2);
});
test('HEAD의 계약으로 범위를 넓힐 수 없다', (t) => {
  const { cfg, dir, update, base, run, save } = fixture(t);
  cfg.regions[0].files.push('outside');
  update();
  writeFileSync(join(dir, 'outside'), 'new');
  const report = run(1, 'verify', base, save());
  assert(report.errors.includes('outside implementation contract: outside'));
  assert.deepEqual(report.results, []);
});
test('이름 변경은 원본 삭제와 새 경로 생성으로 검사한다', (t) => {
  const { dir, file, base, run, save } = fixture(t);
  renameSync(file, join(dir, 'elsewhere'));
  const report = run(1, 'verify', base, save());
  assert.deepEqual(report.changed.sort(), ['elsewhere', 'row']);
  assert.equal(report.status, 'blocked');
});
test('검사 실행 파일이 없으면 차단, 잘못된 계약은 입력 오류로 구분한다', (t) => {
  const { cfg, update, run, save } = fixture(t);
  cfg.checks.save = ['absent-program-71930'];
  update();
  const base = save();
  const report = run(1, 'verify', base, base);
  assert.equal(report.results[0].exit, null);
  assert.equal(report.status, 'blocked');
  cfg.regions[0].files.push('row');
  update();
  assert.equal(run(2, 'inspect', save()).status, 'invalid');
});
test('예제의 검색과 필수 검사 세 개를 실행하고 보호한 HTML 변경을 거절한다', (t) => {
  const { dir, save, run, git } = product(t);
  const source = resolve(import.meta.dirname, '../example');
  cpSync(join(source, 'base'), dir, { recursive: true });
  const base = save();
  assert.equal(run(0, 'inspect', base).regions.length, 3);
  assert.equal(run(0, 'search', base, 'TABLE read-only').matches[0].id, 'stock-table');
  const spec = run(0, 'spec', base, 'TABLE read-only');
  assert.equal(spec.components[0].source.blob, git('rev-parse', `${base}:index.html`));
  const missing = spawnSync(process.execPath, [cli, 'spec', base, 'absent'], {cwd: dir, encoding:'utf8'});
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /no components match/);
  cpSync(join(source, 'change'), dir, { recursive: true });
  const head = save();
  const report = run(0, 'verify', base, head);
  assert.deepEqual(
    report.results.map((r: { exit: number }) => r.exit),
    [0, 0, 0],
  );
  const board = JSON.parse(execFileSync(process.execPath, ['board.ts'], { cwd: dir, encoding: 'utf8' }));
  assert.equal(board.sections[0].rows[0][0], 'TAPE-25');
  assert.deepEqual(board.sections[1].rows, [[2, 12]]);
  const html = join(dir, 'index.html');
  writeFileSync(html, readFileSync(html, 'utf8').replace('id="policy"', 'id="rules"'));
  const blocked = run(1, 'verify', base, save());
  assert.equal(blocked.errors.length, 2);
  assert.deepEqual(blocked.results, []);
});
