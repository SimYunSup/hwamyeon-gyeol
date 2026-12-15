import {execFileSync} from 'node:child_process';
import {services,scriptFor,siteNames} from '../library.ts';

const entries=new Set(['site.ts','catalog-client.ts','gallery-client.ts']);
for(const {slug,screens} of services){
  for(const screen of screens)entries.add(`cases/${siteNames[slug]}/${scriptFor(screen)}.ts`);
}
execFileSync('bun',['build',...entries,'--target=browser','--format=iife','--loader','.css:text','--entry-naming=[name].[ext]','--outdir=public'],{stdio:'inherit'});
