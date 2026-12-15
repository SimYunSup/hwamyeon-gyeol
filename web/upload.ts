import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { getPlatformProxy } from 'wrangler';
import {cases} from './library.ts';

process.chdir(import.meta.dirname);
const selected = process.argv.find(arg => arg.startsWith('--case='))?.slice(7);
if (selected !== undefined && !cases.some(c => c.id === selected)) throw Error('알 수 없는 사례입니다.');
const local = process.argv.includes('--remote') ? null : await getPlatformProxy<{STUDIES:R2Bucket}>();
try {
  for (const {id,previewOnly} of cases) {
    if (previewOnly || (selected && selected !== id)) continue;
    for (const name of ['before.webp','after.webp']) {
      const key = `${id}/${name}`;
      const path = `dist/${key}`;
      const contentType = 'image/webp';
      if (local) await local.env.STUDIES.put(key, readFileSync(path), {httpMetadata:{contentType}});
      else execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js','r2','object','put',`gyol-studies/${key}`,'--file',path,'--content-type',contentType,'--remote'], {stdio:'inherit'});
    }
  }
} finally {
  await local?.dispose();
}
