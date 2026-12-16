import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { serveReview } from '../src/review/review-server.ts';
import { observed } from './fixtures/screen-evidence.ts';

const cli = fileURLToPath(new URL('../src/review/review.ts', import.meta.url));
test('결정 재개 시 병합으로 사라진 번호를 다른 후보에 적용하지 않고 이전 CSS도 제거한다', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'review-cards-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const source = join(dir, 'screen.json');
  const behavior = observed('toolbar');
  const snapshot = {
    schema: 'screen-styles/1',
    viewport: [800, 600],
    captures: [{ run: behavior.run, source: behavior.source }],
    groups: [[0, 1], [1, 2]].map((parts, i) => ({
      kind: 'toolbar', align: 'left', count: 1, family: i + 1, parts, behavior,
    })),
    variants: ['button', 'text', 'button', 'input'].map((role, i) => ({
      role, count: 1, style: { 'font-size': `${12 + i}px` },
    })),
  };
  writeFileSync(source, JSON.stringify(snapshot));
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [cli, source, ...args], { cwd: dir, encoding: 'utf8' });
  const approve = run('approve', '1', '2');
  assert.equal(approve.status, 0, approve.stderr);
  const css = join(dir, 'out', 'screen', 'approved.css');
  assert.match(readFileSync(css, 'utf8'), /ui-button-2/);
  assert.equal(run('merge', '통합 액션', '1', '2').status, 0);
  assert.equal(readFileSync(css, 'utf8'), '');
  const discussion = run('discuss', '1');
  assert.equal(discussion.status, 0, discussion.stderr);
  assert.doesNotMatch(discussion.stdout, /통합 액션|font-size|fingerprint/);
  const { members } = JSON.parse(discussion.stdout);
  assert.deepEqual(members.map((m: {regions:{roles:string[]}[]})=>m.regions.flatMap(r=>r.roles)),
    [['button','text'],['text','button']]);
  assert.equal(run('discuss', '2').status, 2);
  assert.equal(readFileSync(css, 'utf8'), '');
  assert.equal(run('approve', '3', '2').status, 2);
  assert.match(run('list').stdout, /#3\s+입력\s+·\s+대기/);
  assert.equal(run('approve', '1').status, 0);
  const exported = run('export');
  assert.equal(exported.stdout, readFileSync(css, 'utf8'));
  assert.match(exported.stdout, /ui-button-1/);
  assert.match(exported.stdout, /ui-button-2/);
  assert.doesNotMatch(exported.stdout, /ui-input-1/);
  writeFileSync(source, JSON.stringify({ ...snapshot, viewport: [375, 600] }));
  assert.equal(run('approve', '3').status, 2);
  assert.equal(readFileSync(css, 'utf8'), exported.stdout);
});

test('웹 검토는 서버에서 승인 CSS를 다시 만들고 오래된 탭의 덮어쓰기를 거부한다', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'review-web-'));
  const server = serveReview(undefined, dir, 0, false);
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const origin = `http://127.0.0.1:${address.port}`;
  const headers = { 'Content-Type': 'application/json', Origin: origin };
  const path = join(dir, 'input.json');
  const behavior = observed('input');
  const body = JSON.stringify({
    schema: 'screen-styles/1',
    viewport: [800, 600],
    captures: [{ run: behavior.run, source: behavior.source }],
    groups: [],
    variants: [{ role: 'input', count: 1, behavior, style: { color: 'red' } }],
  });
  writeFileSync(path, body);
  const post = (body: string) => fetch(origin + '/snapshot', { method: 'POST', headers, body });
  assert.equal((await post('bad JSON')).status, 400);
  assert.equal((await post(body)).status, 204);
  assert.equal((await post(body)).status, 409);
  const initial = await fetch(origin + '/review');
  const etag = initial.headers.get('etag')!;
  assert.equal(await initial.json(), null);
  const cliResult = spawnSync(process.execPath, [cli, path, '--out', join(dir, 'other'), 'approve', '1']);
  assert.equal(cliResult.status, 0);
  const data = JSON.parse(readFileSync(join(dir, 'other', 'review.json'), 'utf8'));
  data.decisions[0].classes = ['forged'];
  const put = (value: unknown) =>
    fetch(origin + '/review', {
      method: 'PUT',
      headers: { ...headers, 'If-Match': etag },
      body: JSON.stringify(value),
    });
  assert.equal((await put({ ...data, fingerprint: 'wrong' })).status, 400);
  assert.equal((await put(data)).status, 204);
  data.decisions[0].status = 'rejected';
  assert.equal((await put(data)).status, 409);
  const restored = await (await fetch(origin + '/review')).json();
  assert.equal(restored.decisions[0].status, 'approved');
  assert.deepEqual(restored.decisions[0].classes, ['ui-input-1']);
  assert.match(readFileSync(join(dir, 'approved.css'), 'utf8'), /\.ui-input-1/);
});
