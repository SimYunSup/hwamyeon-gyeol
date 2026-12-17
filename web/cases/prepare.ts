import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {siteNames} from '../library.ts';
import {modelExamples} from './model-studies.ts';

const requested=process.argv.slice(2);
const slugs=Object.values(siteNames);
for(const name of requested)if(!slugs.some(slug=>slug===name))throw Error(`등록되지 않은 서비스: ${name}`);
const capture=(entry:string,...args:string[])=>execFileSync(process.execPath,[entry,...args],{stdio:'inherit'});
const archived=requested.filter(slug=>slug==='boardlife'||slug==='secret-garden');
if(!requested.length||archived.length)capture('cases/capture-archive.ts',...archived);
for(const slug of slugs){
  if(requested.length&&!requested.includes(slug))continue;
  if(modelExamples.some(example=>example.site===slug))continue;
  const dir=`cases/${slug}`;
  for(const file of readdirSync(dir).sort()){
    if(file.startsWith('capture-')&&file.endsWith('.ts'))capture(`${dir}/${file}`);
  }
}
const compared=requested.filter(site=>modelExamples.some(example=>example.site===site));
if(!requested.length||compared.length)capture('cases/capture-models.ts',...compared);
