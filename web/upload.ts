import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { getPlatformProxy } from 'wrangler';
import {cases} from './library.ts';

process.chdir(import.meta.dirname);
const selected = process.argv.find(arg => arg.startsWith('--case='))?.slice(7);
if (selected !== undefined && !cases.some(c => c.id === selected)) throw Error('알 수 없는 사례입니다.');
const local = process.argv.includes('--remote') ? null : await getPlatformProxy<{STUDIES:R2Bucket}>();
try {
  for (const {id} of cases) {
    if (selected && selected !== id) continue;
    const files = ['before.webp','after.webp'];
    if (id !== 'ballpark') files.push('proof.png','system.png','tokens.png');
    for (const name of files) {
      const key = `${id}/${name}`;
      const path = `dist/${key}`;
      const contentType = name.endsWith('.png') ? 'image/png' : 'image/webp';
      if (local) await local.env.STUDIES.put(key, readFileSync(path), {httpMetadata:{contentType}});
      else execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js','r2','object','put',`gyol-studies/${key}`,'--file',path,'--content-type',contentType,'--remote'], {stdio:'inherit'});
    }
  }
} finally {
  await local?.dispose();
}
