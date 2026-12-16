import {execFileSync} from 'node:child_process';
import {services,scriptFor,siteNames} from '../library.ts';
import {modelKeys,hasAlternatives} from './models.ts';

const entries=new Set(['site.ts','catalog-client.ts','gallery-client.ts','landing-client.ts']);
for(const {slug,screens} of services){
  const site=siteNames[slug];
  for(const screen of screens)entries.add(`cases/${site}/${scriptFor(screen)}.ts`);
  if(screens.some(screen=>hasAlternatives(screen.id))){
    for(const suffix of ['context','specimens',...modelKeys])entries.add(`cases/${site}/${site}-${suffix}.ts`);
  }else entries.add(`cases/${site}/${site}-astra-parts.ts`);
}
execFileSync('bun',['build',...entries,'--target=browser','--format=iife','--loader','.css:text','--entry-naming=[name].[ext]','--outdir=public'],{stdio:'inherit'});
