import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../skills/design-change/scripts/consumers.ts', import.meta.url));

test('하나의 구현을 쓰는 TS와 JSX 소비처만 연결하고 반복·동명이인·복사본은 제외한다', (t) => {
  const dir = mkdtempSync(join(import.meta.dirname, 'consumers-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (name: string, text: string) => writeFileSync(join(dir, name), text);
  write('part.ts', 'export const Action = () => null;');
  write('copy.ts', 'export const Action = () => null;');
  write(
    'list.ts',
    `import {Action as Run} from './part.ts';
    export function List() { Run(); return [1,2].map(() => Run()); }
    function Local(Run: () => null) { return Run(); }`,
  );
  write(
    'detail.tsx',
    `import {Action as Open} from './part.ts';
    import {Action} from './copy.ts';
    export const Detail = () => <Open/>;
    export function Aside() {return <Action/>;}`,
  );
  const run = (...files: string[]) =>
    spawnSync(process.execPath, [cli, '--require', 'part.ts#Action', ...files], {
      cwd: dir,
      encoding: 'utf8',
    });
  const one = run('list.ts', './list.ts');
  assert.equal(one.status, 1, one.stderr);
  assert.deepEqual(JSON.parse(one.stdout).insufficient, ['part.ts#Action']);
  const both = run('list.ts', 'detail.tsx');
  assert.equal(both.status, 0, both.stderr);
  assert.deepEqual(JSON.parse(both.stdout).components, [
    {
      id: 'part.ts#Action',
      consumers: [
        { file: 'list.ts', owner: 'List', lines: [2, 2] },
        { file: 'detail.tsx', owner: 'Detail', lines: [3] },
      ],
    },
  ]);
  assert.equal(run('list.ts', 'detail.stories.tsx').status, 2);
  assert.equal(run('list.ts', 'missing.ts').status, 2);
});
