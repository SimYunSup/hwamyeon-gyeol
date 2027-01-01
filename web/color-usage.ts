import measured from './cases/color-usage.json' with {type:'json'};
import type {ScreenModel as Model} from './cases/models.ts';

export type ColorUses=Record<string,number>;
export type PaletteUsage={counts:ColorUses;actions:string[]};
const catalogColors:Record<string,PaletteUsage>=measured;

// One vote per component, never per instance, row, border or segment. A stable
// tiebreak keeps the theme independent of the catalog's current sort order.
export function rankColors(uses:ColorUses){
  return Object.entries(uses).sort(([a,x],[b,y])=>y-x||a.localeCompare(b));
}

export function colorsFor(site:string,model?:Model){
  // Service-level cards and OG images use the first recorded catalog. A
  // request for a specific model must never borrow another model's colors.
  const palette=model?catalogColors[`${site}/${model}`]:catalogColors[`${site}/astra`]??catalogColors[`${site}/sol`];
  return palette??{counts:{},actions:[]};
}

export function frequentAccent({counts,actions}:PaletteUsage,declared:string){
  const preferred=declared.toLowerCase();
  let most=1,selected=preferred;
  for(const color of actions){
    const count=counts[color];
    if(count<2||count<most)continue;
    const rgb=parseInt(color.slice(1),16);
    const max=Math.max(rgb>>16,rgb>>8&255,rgb&255),min=Math.min(rgb>>16,rgb>>8&255,rgb&255);
    // Thin borders, tinted paper and near-black text are not action colors.
    const chroma=max-min;
    if((max<96&&chroma<64)||min>185||chroma<Math.max(32,.24*Math.min(max+min,510-max-min)))continue;
    selected=count===most?preferred:color;
    most=count;
  }
  return selected;
}
