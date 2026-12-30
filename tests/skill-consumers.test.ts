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

test('같은 화면 클래스의 메서드와 콜백은 한 사용처이고 별칭·배럴을 거쳐도 구현 파일과 소유자를 구분한다', t => {
  const dir=mkdtempSync(join(import.meta.dirname,'owners-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const write=(name:string,body:string)=>writeFileSync(join(dir,name),body);
  write('tsconfig.json',JSON.stringify({compilerOptions:{baseUrl:'.',paths:{'@kit/*':['./*']}}}));
  write('part.tsx',`export default () => <button/>;`);
  write('kit.ts',`export { default as Action } from './part.tsx';`);
  write('pages.tsx',`import * as UI from '@kit/kit';
    export class Results {
      narrow() { return <UI.Action/>; }
      wide = () => <UI.Action/>;
    }
    export class Detail { narrow() { return <UI.Action/>; } }
    export function Examples() { return <UI.Action/>; }`);
  write('preview.stories.tsx',`import * as UI from '@kit/kit'; export function Story() { return <UI.Action/>; }`);
  const run=(...args:string[])=>spawnSync(process.execPath,[cli,'--project','tsconfig.json','--require','part.tsx#default','pages.tsx',...args],{cwd:dir,encoding:'utf8'});
  const single=run('--owner','pages.tsx#Results');
  assert.equal(single.status,1,single.stderr);
  assert.deepEqual(JSON.parse(single.stdout).components[0].consumers,[{file:'pages.tsx',owner:'Results',lines:[3,4]}]);
  const both=run('--owner','pages.tsx#Results','--owner','pages.tsx#Detail');
  assert.equal(both.status,0,both.stderr);
  assert.deepEqual(JSON.parse(both.stdout).components[0].consumers.map((x:{owner:string})=>x.owner),['Results','Detail']);
  assert.equal(run('--owner','pages.tsx#Typo').status,2);
  assert.equal(run('preview.stories.tsx').status,2);
});

test('타입 전용 참조와 소문자 JSX 태그는 실제 구현을 사용한 두 번째 소비처가 아니다', t => {
  const dir=mkdtempSync(join(import.meta.dirname,'imports-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,'part.ts'),'export function Link(){return null;}');
  writeFileSync(join(dir,'use.tsx'),`import {Link} from './part.ts'; export default () => <Link/>;`);
  writeFileSync(join(dir,'types.ts'),`export type * from './part.ts';`);
  writeFileSync(join(dir,'named.ts'),`export type {Link as Reexport} from './part.ts'; export type * as API from './part.ts';`);
  writeFileSync(join(dir,'other.tsx'),`import type {Link as TypeLink} from './part.ts';
    import {Link as link} from './part.ts';
    import type * as UI from './part.ts';
    import {Link} from './types.ts';
    import {Reexport,API} from './named.ts';
    export const Invalid = () => <TypeLink/>;
    export const Native = () => <link/>;
    export const Namespace = () => <UI.Link/>;
    export const Barrel = () => Link();
    export const Named = () => <Reexport/>;
    export const Alias = () => API.Link();`);
  const result=spawnSync(process.execPath,[cli,'--require','part.ts#Link','use.tsx','other.tsx'],{cwd:dir,encoding:'utf8'});
  assert.equal(result.status,1,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).components[0].consumers,[{file:'use.tsx',owner:'default',lines:[1]}]);
});

test('한 파일에서 같은 소유자로 보고되는 지역 선언을 별도 사용처로 세지 않는다',t=>{
  const dir=mkdtempSync(join(import.meta.dirname,'callers-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,'part.ts'),'export function Control(){return null;}');
  writeFileSync(join(dir,'page.ts'),`import {Control} from './part.ts'; declare const compact:boolean;
    if (compact) { function Card(){return Control()} Card(); }
    else { function Card(){return Control()} Card(); }`);
  const run=spawnSync(process.execPath,[cli,'--require','part.ts#Control','page.ts'],{cwd:dir,encoding:'utf8'});
  assert.equal(run.status,1,run.stderr);
  assert.deepEqual(JSON.parse(run.stdout).components[0].consumers,[{file:'page.ts',owner:'Card',lines:[2,3]}]);
});
