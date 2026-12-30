import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const cli = fileURLToPath(new URL('../src/cli/hwamyeon-gyeol.ts', import.meta.url));
import type { TestContext } from 'node:test';
function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'page-pairs-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (f: string, s: string) => writeFileSync(join(dir, f), s);
  const input = (id: number, name: string, extra: boolean) =>
    `<canvas id="${id}:1" name="page">\n  <frame id="${id}:2" name="${name}" width="1200" height="900">\n    <instance id="${id}:4" name="field" />\n${extra ? '    <instance id="2:5" name="error" />\n' : ''}  </frame>\n</canvas>`;
  const inputs = [input(1, '가입', false), input(2, '회원 등록', true)];
  inputs.forEach((s, i) => write(`${i}.xml`, s));
  const pair = { base: '1:2', target: '2:2', task: '회원 등록', basis: '사용자가 계정을 생성하는 동일 단계' };
  const spec = { pages: inputs.map((s) => createHash('sha256').update(s).digest('hex')), pairs: [pair] };
  const run = (mapping?: typeof spec) => {
    if (mapping) write('pairs.json', JSON.stringify(mapping));
    return spawnSync(
      process.execPath,
      [cli, 'figma', 'compare', '0.xml', '1.xml', ...(mapping ? ['--mapping', 'pairs.json'] : [])],
      { cwd: dir, encoding: 'utf8' },
    );
  };
  return { run, spec, pair, write };
}
test('renamed tasks require evidence and return a measured instance change', (t) => {
  const { run, spec } = fixture(t);
  assert.deepEqual(
    JSON.parse(run().stdout).pairs.map((r: { status: string }) => r.status),
    ['unmatched', 'unmatched'],
  );
  const [r] = JSON.parse(run(spec).stdout).pairs;
  assert.equal(r.status, 'reviewed-task-pair');
  assert.deepEqual(r.instanceNameCountChanges, [{ name: 'error', before: 0, after: 1 }]);
});
test('hidden instances and hidden descendants do not count as a redesign change', (t) => {
  const { run, write } = fixture(t);
  write(
    '0.xml',
    '<canvas id="1:1" name="old">\n  <frame id="1:2" name="회원 등록" width="1200" height="900">\n    <section id="1:3" name="hidden" hidden="true">\n      <instance id="1:4" name="error"/>\n    </section>\n    <instance id="1:5" name="field"/>\n  </frame>\n</canvas>',
  );
  const [r] = JSON.parse(run().stdout).pairs;
  assert.deepEqual(r.instanceNameCountChanges, [{ name: 'error', before: 0, after: 1 }]);
});
test('refuses stale evidence or mapping a consumer twice', (t) => {
  const { run, spec, pair } = fixture(t);
  for (const input of [
    { ...spec, pages: [...spec.pages].reverse() },
    { ...spec, pairs: [pair, pair] },
    { ...spec, pairs: [{ ...pair, base: '1:99' }] },
    { ...spec, pairs: [{ ...pair, basis: '' }] },
  ]) {
    const result = run(input);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
  }
});
