import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const cli = fileURLToPath(new URL('../src/cli/hwamyeon-gyeol.ts', import.meta.url));
// Resolve TypeScript exactly as the CLI does; launch from the product checkout.
const tsDir = dirname(createRequire(resolve('package.json')).resolve('typescript/package.json'));
test('counts direct imports including aliases, not comments, shadowed bindings, or untouched paths', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'design-consumers-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'node_modules'));
  symlinkSync(
    tsDir,
    join(dir, 'node_modules', 'typescript'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'commit.gpgsign', 'false');
  const commit = () => {
    git('add', '--', 'header.tsx');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'sample');
    return git('rev-parse', 'HEAD');
  };
  writeFileSync(join(dir, 'header.tsx'), 'export const header = <header/>;');
  const before = commit();
  writeFileSync(
    join(dir, 'header.tsx'),
    "import {Logo as Brand} from 'ui/brand';\n// <Brand/>\nfunction local(Brand: () => null){return <Brand/>}\nexport const actual = <Brand muted {...opts}/>;\n",
  );
  const after = commit();
  const run = (path: string) =>
    spawnSync(process.execPath, [cli, 'consumers', before, after, '--module', 'ui/brand', '--export', 'Logo', path], {
      cwd: dir,
      encoding: 'utf8',
    });
  const result = run('header.tsx');
  assert.equal(result.status, 0, result.stderr);
  const report: { consumers: { before: { uses: unknown }; after: { uses: unknown } }[] } = JSON.parse(
    result.stdout,
  );
  const [c] = report.consumers;
  assert.ok(c);
  assert.deepEqual(c.before.uses, []);
  assert.deepEqual(c.after.uses, [{ line: 4, props: ['muted', '...'] }]);
  assert.equal(run('typo.tsx').status, 2);
});
