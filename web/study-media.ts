import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import type {Page} from 'playwright';
import {previewDocument} from './preview-document.ts';

// Keep small control glyphs inline. Photos and diagrams are shared between
// models, the catalog, and multiple iframes; never re-encode the captured bytes.
const inlineLimit=32*1024;
const imagePattern=/data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*/g;
export const mediaPath=/^\/study-media\/[a-f0-9]{64}\.(?:png|jpeg|webp)$/;

function assetPath(src:string){
  const ext=src.slice('data:image/'.length,src.indexOf(';'));
  return `/study-media/${createHash('sha256').update(src).digest('hex')}.${ext}`;
}

export function extractMedia(scripts:Iterable<string>){
  const written=new Set<string>();
  mkdirSync('public/study-media',{recursive:true});
  for(const file of scripts){
    const script=readFileSync(file,'utf8');
    const external=script.replace(imagePattern,src=>{
      if(src.length<inlineLimit)return src;
      const path=assetPath(src);
      if(!written.has(path)){
        writeFileSync('public'+path,src.slice(src.indexOf(',')+1),'base64');
        written.add(path);
      }
      return path;
    });
    if(external!==script)writeFileSync(file,external);
  }
}

// The independent reviewer runs the unbundled input on about:blank. The
// integration suite checks the same picture through the real delivery path.
export function expectedImage(page:Page,src:string){
  if(src.length<inlineLimit||!/^data:image\/(?:png|jpeg|webp);base64,/.test(src)||page.url()==='about:blank')return src;
  return new URL(assetPath(src),page.url()).href;
}

export async function renderOffline(page:Page,{markup,scripts}:{markup:string;scripts:string[]}){
  await page.route('https://gyol.test/study-media/**',route=>{
    const {pathname}=new URL(route.request().url());
    return mediaPath.test(pathname)?route.fulfill({path:'public'+pathname}):route.abort();
  });
  await page.setContent(previewDocument(markup,'<base href="https://gyol.test/">'));
  for(const script of scripts)await page.addScriptTag({path:`public/${script}.js`});
}
