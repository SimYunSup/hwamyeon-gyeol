import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assets from './cases/assets.json' with {type:'json'};
import { execFileSync } from 'node:child_process';
import { getPlatformProxy } from 'wrangler';
import type { R2Bucket } from '@cloudflare/workers-types';
import {cases} from './library.ts';
import {comparisonFiles} from './cases/models.ts';

process.chdir(import.meta.dirname);
const selected=new Set(process.argv.slice(2).filter(arg=>arg.startsWith('--case=')).map(arg=>arg.slice(7)));
const previous=process.argv.find(arg=>arg.startsWith('--since='))?.slice(8);
if(previous&&!/^[0-9a-f]{64}$/.test(previous))throw Error('이전 이미지 목록의 SHA-256을 지정하세요.');
const unchanged=new Set<string>();
for(const id of selected)if(!cases.some(c=>c.id===id))throw Error(`알 수 없는 사례입니다: ${id}`);
if(process.argv.includes('--remote')){
  // Check every target before replacing the first public object.
  const index=(hash:string):Record<string,string>=>JSON.parse(readFileSync(`.wrangler/case-index/${hash}.json`,'utf8'));
  const archived=index(assets.images);
  const earlier=previous?index(previous):undefined;
  for(const {id} of cases){
    if(selected.size&&!selected.has(id))continue;
    for(const name of comparisonFiles(id)){
      const path=`dist/${id}/${name}`;
      if(archived[path]!==createHash('sha256').update(readFileSync(path)).digest('hex'))
        throw Error(`${path}: 비공개 백업과 다릅니다. 먼저 bun run assets:push를 실행하세요.`);
      if(earlier?.[path]===archived[path])unchanged.add(path);
    }
  }
}
const local = process.argv.includes('--remote') ? null : await getPlatformProxy<{STUDIES:R2Bucket}>();
try {
  for (const {id} of cases) {
    if (selected.size && !selected.has(id)) continue;
    for (const name of comparisonFiles(id)) {
      const key = `${id}/${name}`;
      const path = `dist/${key}`;
      if(unchanged.has(path))continue;
      const contentType = 'image/webp';
      if (local) await local.env.STUDIES.put(key, readFileSync(path), {httpMetadata:{contentType}});
      else execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js','r2','object','put',`gyol-studies/${key}`,'--file',path,'--content-type',contentType,'--remote'], {stdio:'inherit'});
    }
  }
} finally {
  await local?.dispose();
}
