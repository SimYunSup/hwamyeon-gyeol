import evidence from './public/plugin-comparison/aladin/observations.json' with {type:'json'};

// CSS samples, not JPEG pixels or cover art. Small labels use the same hue
// darkened against white because the original cart fill is below 4.5:1.
function observed(id:string){
  return evidence.observations.find(entry=>entry.id===id)!.value;
}
function shade(hex:string,weight:number){
  return '#'+hex.slice(1).match(/../g)!.map(pair=>Math.round(parseInt(pair,16)*weight).toString(16).padStart(2,'0')).join('').toUpperCase();
}
export const aladinSource={
  listCart:observed('C1'),cart:observed('C2'),listPrice:observed('C3'),price:observed('C4'),direct:observed('C5'),nav:observed('C6'),
};
export const aladinPalette={
  cart:shade(aladinSource.cart,.9),direct:shade(aladinSource.direct,.9),
  price:shade(aladinSource.price,.85),hover:shade(aladinSource.cart,.7),
};
