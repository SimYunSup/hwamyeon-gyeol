import type {Locator,Page} from 'playwright';
import {componentTokens} from './component-tokens.ts';

export type Observation={id:string;screen:string;kind:string;value:string};
export type Extraction={
  components:{name:string;selector:string;implementation:string;source:string;reason:string;boundary?:string}[];
  tokens:{name:string;value:string;source:string[];reason:string}[];
};
type Use=NonNullable<ReturnType<typeof componentTokens>['usage']>[number];
export type Reading={screen:string;matches:(number|null)[];usage:Use[]};

/** Inspect one rendered state. A selector hit alone does not prove a shared implementation. */
export async function readExtraction(page:Page,screen:string,inventory:Extraction):Promise<Reading>{
  const selectors=inventory.components.map(c=>c.selector);
  const matches=await page.evaluate(({screen,selectors})=>{
    const root=document.getElementById(screen)!;
    return selectors.map(selector=>{
      let nodes:NodeListOf<Element>;
      try{nodes=document.querySelectorAll(selector)}catch(error){
        if(error instanceof DOMException&&error.name==='SyntaxError')return null;
        throw error;
      }
      let count=0;
      for(const node of nodes){
        if(!root.contains(node)&&!node.closest('dialog[open],[role=dialog]'))continue;
        if(node.closest('[hidden]')||!node.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue;
        const box=node.getBoundingClientRect();
        if(box.width&&box.height)count++;
      }
      return count;
    });
  },{screen,selectors});
  const usage:Use[]=[];
  for(const root of await page.locator('main:visible,dialog[open]:visible,[role=dialog]:visible').all()){
    const sample=await root.evaluate(componentTokens,true);
    usage.push(...sample.usage!);
  }
  return {screen,matches,usage};
}

/** Trace the property at the actual label or control, not at an unrelated sibling of the same size. */
export async function readTokenTarget(target:Locator,property:string){
  if(!await target.count()||!await target.isVisible())return null;
  const actual=await target.evaluate((element,key)=>getComputedStyle(element).getPropertyValue(key).trim(),property);
  const trace=await target.evaluate(componentTokens,'self' as const);
  const variables=trace.usage!.filter(use=>use.property===property);
  return {property,actual:normalize(actual),variables:variables.map(use=>({name:use.name,value:use.value}))};
}
function normalize(value:string){
  const css=value.trim().toLowerCase();
  const rgb=css.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if(rgb)return '#'+rgb.slice(1).map(n=>Number(n).toString(16).padStart(2,'0')).join('');
  return /^#[0-9a-f]{3}$/.test(css)?'#'+css.slice(1).replace(/./g,'$&$&'):css;
}

function matchesProperty(kind:string,property:string){
  switch(kind){
    case 'border-color':return /^border-(top|right|bottom|left)-color$/.test(property);
    case 'border-radius':return /^border-(top|bottom)-(right|left)-radius$/.test(property);
    case 'gap':return property==='column-gap'||property==='row-gap';
    case 'height':return /^(min-|max-)?(height|block-size)$/.test(property);
    default:return property===kind;
  }
}

/** Cited readings only: a coincidentally identical value elsewhere is not supporting evidence. */
export function compareExtraction(inventory:Extraction,observations:Observation[],readings:Reading[]){
  const sources=new Map(observations.map(source=>[source.id,source]));
  const screens=[...new Set(readings.map(r=>r.screen))];
  const components=inventory.components.map((part,i)=>({
    ...part,
    screens:screens.filter(screen=>readings.some(r=>r.screen===screen&&Number(r.matches[i])>0)),
    invalidSelector:readings.some(r=>r.matches[i]===null),
  }));
  const used=new Map<string,Map<string,Use&{screen:string}>>();
  for(const {screen,usage} of readings)for(const entry of usage){
    let byProperty=used.get(entry.name);
    if(!byProperty)used.set(entry.name,byProperty=new Map());
    byProperty.set([screen,entry.property,entry.rendered,entry.value].join('\0'),{screen,...entry});
  }
  const tokens=inventory.tokens.map(token=>{
    const uses=[...used.get(token.name)?.values()??[]];
    const sourceIds=[...new Set(token.source)];
    const matched=sourceIds.filter(id=>{
      const source=sources.get(id);
      if(!source)return false;
      const value=normalize(source.value);
      return uses.some(use=>use.screen===source.screen&&matchesProperty(source.kind,use.property)&&
        normalize(use.rendered)===value&&normalize(use.value)===value);
    });
    return {...token,screens:[...new Set(uses.map(u=>u.screen))],matched,
      unknown:sourceIds.filter(id=>!sources.has(id)),uses:uses.map(({screen,value,property,rendered})=>({screen,value,property,rendered}))};
  });
  const declared=new Set(tokens.map(t=>t.name));
  return {components,tokens,unlisted:[...used.keys()].filter(name=>!declared.has(name))};
}
