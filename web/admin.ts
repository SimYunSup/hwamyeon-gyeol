import {randomBytes,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
const token=randomBytes(32).toString('hex');
const digest=createHash('sha256').update(token).digest('hex');
const query=`INSERT INTO admins (digest,expires) VALUES ('${digest}',unixepoch()+43200)`;
execFileSync(process.execPath,[resolve(import.meta.dirname,'node_modules/wrangler/bin/wrangler.js'),'d1','execute','gyol-requests','--remote','--command',query],{cwd:import.meta.dirname,stdio:['ignore','ignore','inherit']});
console.log('관리자 전용 링크입니다. 공유하지 마세요. 12시간 뒤 만료됩니다.');
console.log('https://gyol.ethansup.net/#owner/'+token);
