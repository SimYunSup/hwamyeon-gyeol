import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
const fixture = (t: TestContext) => {
  const root = mkdtempSync(join(tmpdir(), 'capture-plan-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, 'snapshot');
  mkdirSync(dir, { recursive: true });
  for (const f of ['figma-metadata.ts', 'capture.ts'])
    copyFileSync(new URL(`../src/figma/${f}`, import.meta.url), join(root, f));
  const meta =
    '<canvas id="3:2" name="UI 작업완료">' +
    [1, 2, 3].map((n) => `<frame id="1:${n}" name="screen${n}" width="1440" height="900"/>`).join('') +
    '</canvas>';
  writeFileSync(join(dir, 'metadata.txt'), meta);
  const index = join(dir, 'index.json');
  writeFileSync(index, JSON.stringify({ fileKey: 'sample', page: '3:2', frames: [] }));
  const png = readFileSync(new URL('fixtures/pixel.png', import.meta.url)).toString('base64');
  writeFileSync(
    join(root, 'transport.ts'),
    `import {appendFileSync} from 'node:fs';globalThis.fetch=async(_,request)=>{const req=JSON.parse(request.body),tool=req.params?.name;appendFileSync('calls.log',JSON.stringify([req.method,tool,req.params?.arguments])+ '\\n');const result=tool==='get_metadata'?{content:[{type:'text',text:${JSON.stringify(meta)}}]}:tool==='get_screenshot'?{content:process.env.REFUSE?[{type:'text',text:'rate limit'}]:[{type:'image',data:${JSON.stringify(png)}}]}:{};return new Response(JSON.stringify({result}));};`,
  );
  const run = (args: string[], refuse = false) =>
    spawnSync(
      process.execPath,
      [
        '--import',
        './transport.ts',
        'capture.ts',
        dir,
        'https://www.figma.com/design/sample/page?node-id=3-2',
        ...args,
      ],
      {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, REFUSE: refuse ? '1' : '' },
      },
    );
  return { dir, run, index };
};
test('no request on plan, stops at first refusal, resumes selected captures only', (t) => {
  const { dir, run, index } = fixture(t);
  const plan = run(['--plan']);
  assert.equal(plan.status, 0, plan.stderr);
  assert.equal(JSON.parse(plan.stdout).counts.pending, 3);
  assert.throws(() => readFileSync(join(dir, 'calls.log')), { code: 'ENOENT' });
  const statuses = () =>
    JSON.parse(readFileSync(index, 'utf8')).frames.map((f: { status: string }) => f.status);
  assert.equal(run(['1:1', '1:2'], true).status, 1);
  assert.deepEqual(statuses(), ['failed', 'pending', 'pending']);
  assert.equal(run(['1:2']).status, 0);
  assert.deepEqual(statuses(), ['failed', 'captured', 'pending']);
  const calls = () => readFileSync(join(dir, 'calls.log'), 'utf8');
  const previous = calls();
  assert.equal(run(['1:2']).status, 0);
  assert.equal(calls(), previous);
  assert.notEqual(run(['unknown']).status, 0);
  assert.equal(calls(), previous);
});
