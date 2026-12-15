import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { getPlatformProxy } from 'wrangler';
import cases from './cases.json' with {type:'json'};

process.chdir(import.meta.dirname);
const local = process.argv.includes('--remote') ? null : await getPlatformProxy<{STUDIES:R2Bucket}>();
try {
  for (const {id} of cases) {
    for (const name of ['before.webp','after.webp','proof.png','system.png','tokens.png']) {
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
