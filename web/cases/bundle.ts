import {execFileSync} from 'node:child_process';
import {existsSync,writeFileSync} from 'node:fs';
import {dotumPath,proseCSS} from '../prose-font.ts';
import {catalogScripts,services,scriptFor,siteNames} from '../library.ts';
import {isModelStudy,isPaired,screenModels,latestRunAt} from './models.ts';
import {studies} from './screens-registry.ts';
import {extractMedia} from '../study-media.ts';
import {revisionFor} from './revisions.ts';

writeFileSync('public/prose.css',proseCSS(existsSync(`public${dotumPath}`)));
const entries=new Set(['site.ts','catalog-client.ts','gallery-client.ts','landing-client.ts','extraction-inspector.ts','extraction-frame.ts']);
const mediaScripts=new Set<string>();
for(const service of services){
  const {slug,screens}=service;
  const site=siteNames[slug];
  const catalog=catalogScripts(service);
  for(const script of catalog)entries.add(`cases/${site}/${script}.ts`);
  for(const screen of screens)if(!isModelStudy(screen.id))entries.add(`cases/${site}/${scriptFor(screen)}.ts`);
  if(screens.some(screen=>isPaired(screen.id)))entries.add(`cases/${site}/${site}-additional-astra.ts`);
  const revision=revisionFor(screens[0].id);
  if(revision){
    const script=`${site}-additional-${revision.model}`;
    entries.add(`cases/${site}/${script}.ts`);
    mediaScripts.add(`public/${script}.js`);
    mediaScripts.add(`public/${site}-${revision.model}-parts.js`);
  }
  const comparison=screens.find(screen=>isModelStudy(screen.id));
  if(comparison){
    const scripts=['context',...screenModels(comparison.id)].map(suffix=>`${site}-${suffix}`);
    for(const script of scripts)entries.add(`cases/${site}/${script}.ts`);
    const study=studies[slug as keyof typeof studies];
    if(latestRunAt(comparison.id)||study&&'comparisons' in study){
      for(const script of catalog)mediaScripts.add(`public/${script}.js`);
      for(const script of scripts)mediaScripts.add(`public/${script}.js`);
    }
  }
}
execFileSync('bun',['build',...entries,'--target=browser','--format=iife','--loader','.css:text','--entry-naming=[name].[ext]','--outdir=public'],{stdio:'inherit'});
extractMedia(mediaScripts);
