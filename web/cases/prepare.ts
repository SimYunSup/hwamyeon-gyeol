import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {siteNames} from '../library.ts';
import {modelExamples} from './model-studies.ts';
import {uxBriefs} from './ux-briefs.ts';
import {revisions} from './revision-index.ts';

const requested=process.argv.slice(2);
const slugs=Object.values(siteNames);
for(const name of requested)if(!slugs.some(slug=>slug===name))throw Error(`등록되지 않은 서비스: ${name}`);
const capture=(entry:string,...args:string[])=>execFileSync(process.execPath,[entry,...args],{stdio:'inherit'});
const redesignSites=new Set<string>(Object.values(uxBriefs).map(brief=>brief.site));
const archived=requested.filter(slug=>slug==='boardlife'||slug==='secret-garden');
if(!requested.length||archived.length)capture('cases/capture-archive.ts',...archived);
for(const slug of slugs){
  if(requested.length&&!requested.includes(slug))continue;
  if(modelExamples.some(example=>example.site===slug))continue;
  if(redesignSites.has(slug)){
    capture('cases/capture-redesign.ts',slug);
    continue;
  }
  const dir=`cases/${slug}`;
  const scripts=readdirSync(dir).filter(file=>file.startsWith('capture-')&&file.endsWith('.ts')&&!file.endsWith('-checks.ts')).sort();
  for(const file of scripts.filter(file=>!file.endsWith('-qa.ts')))capture(`${dir}/${file}`);
  for(const file of scripts.filter(file=>file.endsWith('-qa.ts')))capture(`${dir}/${file}`);
}
const compared=requested.filter(site=>modelExamples.some(example=>example.site===site));
if(!requested.length||compared.length)capture('cases/capture-models.ts',...compared);
const revised=Object.entries(siteNames).filter(([slug])=>Object.hasOwn(revisions,slug)).map(([,name])=>name);
const chosen=requested.filter(name=>revised.includes(name));
if(!requested.length||chosen.length)capture('cases/capture-revisions.ts',...chosen);
