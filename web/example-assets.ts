import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {extname} from 'node:path';

process.chdir(import.meta.dirname);
const command=process.argv[2];
if(!['pull','push','verify'].includes(command))throw Error('example-assets.ts pull | push | verify');
const manifest='cases/assets.json';
const digest=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
const files:Record<string,string>=existsSync(manifest)?JSON.parse(readFileSync(manifest,'utf8')):{};
const run=promisify(execFile);
const paths=new Set(Object.keys(files));
if(command==='push'){
  for(const dir of readdirSync('cases',{withFileTypes:true})){
    if(!dir.isDirectory())continue;
    const folder=`cases/${dir.name}`;
    for(const name of readdirSync(folder))if(name.endsWith('-data.json'))paths.add(`${folder}/${name}`);
  }
  for(const name of readdirSync('public/og'))if(name.endsWith('.jpg'))paths.add(`public/og/${name}`);
}
if(!paths.size)throw Error('예시 파일 목록이 없습니다.');
mkdirSync('public/og',{recursive:true});
const queue=[...paths].sort();
async function sync(path:string){
  if(!/^(?:cases\/[a-z0-9-]+\/[a-z0-9-]+-data\.json|public\/og\/[a-z0-9-]+\.jpg)$/.test(path))throw Error(`잘못된 예시 경로: ${path}`);
  const local=existsSync(path)?digest(readFileSync(path)):undefined;
  if(command==='pull'&&local){
    if(local!==files[path])throw Error(`${path} 로컬 변경이 있습니다. 발행하려면 bun run assets:push, 복원하려면 변경 파일을 옮긴 후 다시 실행하세요.`);
    return;
  }
  const hash=command==='push'?local:files[path];
  if(!hash||!/^[a-f0-9]{64}$/.test(hash))throw Error(`예시 파일 또는 해시가 없습니다: ${path}`);
  const key=`examples/${hash}${extname(path)}`;
  if(command==='push'&&hash!==files[path]){
    await run('node',['node_modules/wrangler/bin/wrangler.js','r2','object','put',`gyol-studies/${key}`,'--remote','--file',path,'--content-type',path.endsWith('.jpg')?'image/jpeg':'application/json']);
  }
  const response=await fetch(`https://gyol.ethansup.net/${key}`,{redirect:'error'});
  if(!response.ok)throw Error(`${path}: HTTP ${response.status}`);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(digest(bytes)!==hash)throw Error(`${path}: SHA-256 불일치`);
  if(command==='pull')writeFileSync(path,bytes,{flag:'wx'});
  files[path]=hash;
  console.log(command,path);
}
// Concurrent Wrangler processes can race when refreshing the same OAuth session.
await Promise.all(Array.from({length:command==='push'?1:4},async()=>{
  for(let path=queue.shift();path;path=queue.shift())await sync(path);
}));
if(command==='push'){
  writeFileSync(manifest+'.tmp',JSON.stringify(files,Object.keys(files).sort(),2)+'\n');
  renameSync(manifest+'.tmp',manifest);
}
