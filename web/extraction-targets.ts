export const previewTotal='.preview-total strong,.sum strong,#cart-total,#preview-total,.dialog-summary-total,.dialog-total-amount,.dialog-summary-price,.cart-sum strong';
export const separateBook={rank:3,title:'싯다르타',sale:7200};

// Only rank, checkbox and sale IDs are part of the study contract. Locate the
// same evidence inside that book, regardless of the submission's CSS names.
export function bookPart(books:Element,{role,rank}:{role:'rating'|'dispatch'|'row-cart';rank:number}){
  const pick=books.querySelector(`#pick-${rank}`);
  let row=books.querySelector<HTMLElement>(`#sale-${rank}`);
  while(row&&row!==books&&!row.contains(pick))row=row.parentElement;
  if(!row||row===books||row.querySelectorAll('[id^=pick-]').length!==1)return null;
  if(role==='row-cart'){
    return Array.from(row.querySelectorAll('button')).find(button=>
      /장바구니/.test(button.ariaLabel??'')||/장바구니/.test(button.textContent??''))??null;
  }
  const matches=(node:Element)=>{
    const text=node.textContent?.replace(/[\s,]/g,'')??'';
    return role==='rating'?text.includes('7.9')&&text.includes('319565'):text.includes('4주차');
  };
  if(!matches(row))return null;
  let target=row;
  for(;;){
    const child=Array.from(target.children).find(matches);
    if(!(child instanceof HTMLElement))return target===row?null:target;
    target=child;
  }
}

type AppliedColor={actual:string;variables:{name:string;value:string}[]};

// A matching hex value alone doesn't establish token reuse.
export function totalBinding({saleInk,booksTotal}:{saleInk:AppliedColor;booksTotal:AppliedColor}){
  const sale=saleInk.variables[0].name;
  const applied=booksTotal.variables[0].name;
  const sameColor=saleInk.actual===booksTotal.actual;
  return {sale,applied,color:booksTotal.actual.toUpperCase(),sameColor,reused:sameColor&&sale===applied};
}

// A component attached to the enclosing book is not evidence for every line.
// This runs in the submitted document, both in the sandbox and during replay.
export function lineParts(line:Element,selectors:string[]){
  const hits:number[]=[];
  selectors.forEach((selector,index)=>{
    if(CSS.supports(`selector(:is(${selector}))`)&&(line.matches(selector)||line.querySelector(selector)))hits.push(index);
  });
  return hits;
}
