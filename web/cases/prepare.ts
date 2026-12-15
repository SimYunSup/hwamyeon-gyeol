import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {siteNames} from '../library.ts';

const requested=process.argv.slice(2);
const slugs=Object.values(siteNames);
for(const name of requested)if(!slugs.some(slug=>slug===name))throw Error(`등록되지 않은 서비스: ${name}`);
const capture=(entry:string)=>execFileSync(process.execPath,[entry],{stdio:'inherit'});
if(!requested.length)capture('cases/capture-archive.ts');
for(const slug of slugs){
  if(requested.length&&!requested.includes(slug))continue;
  const dir=`cases/${slug}`;
  for(const file of readdirSync(dir).sort()){
    if(file.startsWith('capture-')&&file.endsWith('.ts'))capture(`${dir}/${file}`);
  }
}
