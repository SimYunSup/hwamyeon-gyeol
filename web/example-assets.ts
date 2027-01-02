import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createReadStream,createWriteStream,existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {createGunzip,createGzip} from 'node:zlib';

// Private build inputs are never served through the Worker's /examples or /media routes.
process.chdir(import.meta.dirname);
const command=process.argv[2];
if(!['pull','push','verify','recover-images'].includes(command))throw Error('example-assets.ts pull | push | verify | recover-images SHA256');
const manifest='cases/assets.json';
const common=new Set(['assets.json','bundle.ts','prepare.ts','shared.ts','models.ts']);
const groups=['sources','data','images'] as const;
type Group=typeof groups[number];
// Git stores just three content addresses. File names stay in the private archive.
type Index=Record<Group,string>;
type Members=Record<string,string>;
const index:Index=JSON.parse(readFileSync(manifest,'utf8'));
const cache='.wrangler/case-index';
const digest=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
const hashPattern=/^[a-f0-9]{64}$/;
const originalImage=/^dist\/[a-z]+\/(?:relay\.png|full\.webp|originals\/[a-zA-Z0-9_-]+\.(?:png|jpe?g|webp))$/;
function groupOf(path:string):Group|undefined{
  if(originalImage.test(path)||/^public\/og\/[a-z0-9-]+\.jpg$/.test(path)||/^dist\/[a-z]+\/(?:before|after(?:-[a-z]+)?)\.webp$/.test(path))return 'images';
  if(!/^cases\/(?:[a-z0-9-]+\/)?[a-z0-9-]+\.(?:ts|css|json)$/.test(path)||common.has(path.slice(6)))return;
  return path.endsWith('-data.json')?'data':'sources';
}
async function localFiles(){
  // This registry does not exist on a clean checkout until pull has restored it.
  const {cases,services,siteNames}=await import('./library.ts');
  const {comparisonFiles}=await import('./cases/models.ts');
  const registered=new Set<string>(services.map(({slug})=>siteNames[slug]));
  // WebAIM is a standalone study. Preserve its sources without adding a public route.
  registered.add('webaim');
  const files:Record<Group,Members>={sources:{},data:{},images:{}};
  for(const entry of readdirSync('cases',{recursive:true,encoding:'utf8'}).sort()){
    const path='cases/'+entry.replaceAll('\\','/');
    // Do not mix a work-in-progress service into a release of the existing catalog.
    const folderEnd=path.indexOf('/',6);
    if(folderEnd!==-1&&!registered.has(path.slice(6,folderEnd)))continue;
    const group=groupOf(path);
    if(group&&lstatSync(path).isFile())files[group][path]=digest(readFileSync(path));
  }
  const images=['public/og/home.jpg',...services.map(s=>`public/og/${s.slug}.jpg`),
    ...cases.flatMap(({id})=>comparisonFiles(id).map(file=>`dist/${id}/${file}`))];
  for(const {id} of cases){
    const dir=`dist/${id}`;
    for(const name of readdirSync(dir,{recursive:true,encoding:'utf8'}).sort()){
      const path=`${dir}/${name.replaceAll('\\','/')}`;
      if(originalImage.test(path)&&lstatSync(path).isFile())images.push(path);
    }
  }
  for(const path of images)files.images[path]=digest(readFileSync(path));
  return files;
}
function transfer(action:'put'|'get',archive:string,hash:string){
  if(!hashPattern.test(hash))throw Error('사례 묶음 SHA-256 형식 오류');
  execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','r2','object',action,
    `gyol-studies/private/cases/${hash}.jsonl.gz`,'--remote','--file',archive,
    ...(action==='put'?['--content-type','application/gzip','--cache-control','private, no-store']:[])],{stdio:'inherit'});
}
async function checksum(path:string){
  const hash=createHash('sha256');
  for await(const bytes of createReadStream(path))hash.update(bytes);
  return hash.digest('hex');
}
// One record at a time: never load every site's fonts and images into memory together.
async function pack(archive:string,files:Members){
  function* records(){
    for(const [path,hash] of Object.entries(files)){
      const bytes=readFileSync(path);
      if(digest(bytes)!==hash)throw Error(`묶는 중에 파일이 변경되었습니다: ${path}`);
      yield JSON.stringify([path,hash,bytes.toString(path.startsWith('cases/')?'utf8':'base64')])+'\n';
    }
  }
  await pipeline(records(),createGzip(),createWriteStream(archive));
  return checksum(archive);
}
// JSONL records end at LF only. Node 24 readline also splits on U+2028 and
// U+2029, both of which are valid unescaped characters in captured JSON strings.
async function* archiveRecords(archive:string){
  const input=createReadStream(archive).compose(createGunzip()).setEncoding('utf8');
  let pending='';
  for await(const chunk of input){
    let start=0;
    for(let end=chunk.indexOf('\n');end!==-1;end=chunk.indexOf('\n',start)){
      yield pending+chunk.slice(start,end);
      pending='';
      start=end+1;
    }
    pending+=chunk.slice(start);
  }
  if(pending)yield pending;
}
async function fetchArchive(group:Group,archive:string,sha256:string){
  transfer('get',archive,sha256);
  if(await checksum(archive)!==sha256)throw Error(`${group}: 비공개 묶음 SHA-256 불일치`);
  const files:Members={};
  for await(const line of archiveRecords(archive)){
    const [path,hash,value]:[string,string,string]=JSON.parse(line);
    if(Object.hasOwn(files,path)||groupOf(path)!==group)throw Error(`허용되지 않은 사례 경로: ${path}`);
    const bytes=Buffer.from(value,path.startsWith('cases/')?'utf8':'base64');
    if(digest(bytes)!==hash)throw Error(`${path}: 파일 SHA-256 불일치`);
    files[path]=hash;
    if(command==='pull'||command==='recover-images'){
      const target=command==='pull'?path:`dist/recovery/${sha256}/${path}`;
      for(let parent=dirname(target);parent!=='.';parent=dirname(parent)){
        if(lstatSync(parent,{throwIfNoEntry:false})?.isSymbolicLink())throw Error(`복원 경로에 심볼릭 링크가 있습니다: ${parent}`);
      }
      if(existsSync(target)){
        if(!lstatSync(target).isFile()||digest(readFileSync(target))!==hash)throw Error(`로컬 변경을 보존했습니다. 복원 전에 파일을 별도로 옮기세요: ${target}`);
      }else{
        mkdirSync(dirname(target),{recursive:true});
        writeFileSync(target,bytes,{flag:'wx'});
      }
    }
    if(command==='verify'&&digest(readFileSync(path))!==hash)throw Error(`${path}: 로컬 파일이 백업과 다릅니다.`);
  }
  if(!Object.keys(files).length)throw Error(`${group}: 빈 사례 묶음입니다.`);
  writeFileSync(`${cache}/${sha256}.json`,JSON.stringify(files));
  return files;
}
const temp=mkdtempSync(join(tmpdir(),'gyol-cases-'));
try{
  mkdirSync(cache,{recursive:true});
  const next={} as Index;
  const local=command==='push'?await localFiles():null;
  for(const group of groups){
    if(command==='recover-images'&&group!=='images')continue;
    const archive=join(temp,group+'.jsonl.gz');
    const hash=command==='recover-images'?process.argv[3]:index[group];
    const cached=`${cache}/${hash}.json`;
    const known:Members|undefined=hashPattern.test(hash)&&existsSync(cached)?JSON.parse(readFileSync(cached,'utf8')):undefined;
    if(local){
      const files=local[group];
      if(!Object.keys(files).length)throw Error(`${group}: 백업할 파일이 없습니다.`);
      if(known&&JSON.stringify(known)===JSON.stringify(files)){
        next[group]=hash;
      }else{
        const sha256=await pack(archive,files);
        // An interrupted multi-archive push may already have verified this exact object.
        if(!existsSync(`${cache}/${sha256}.json`)){
          if(sha256!==hash)transfer('put',archive,sha256);
          await fetchArchive(group,archive+'.check',sha256);
        }
        next[group]=sha256;
      }
      console.log(command,group,Object.keys(files).length);
    }else{
      const files=command==='pull'&&known&&Object.keys(known).every(existsSync)
        ?known:await fetchArchive(group,archive,hash);
      console.log(command,group,Object.keys(files).length);
    }
  }
  if(local){
    writeFileSync(manifest+'.tmp',JSON.stringify(next,null,2)+'\n');
    renameSync(manifest+'.tmp',manifest);
  }
}finally{rmSync(temp,{recursive:true,force:true})}
