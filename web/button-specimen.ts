import {button,type ButtonVariant} from '../system/index.ts';
import {luminance} from '../system/theme.ts';

// Only presentation crosses the preview boundary. Never import a form, a custom
// element (which would upgrade again), a link destination or a click handler.
// An explicit role overrides the native element. A button-styled link is still a link.
const controls='[role="button"],button:not([role]),input:not([role]):is([type=submit],[type=reset],[type=button],[type=image])';
const style=(el:Element,pseudo?:string)=>el.ownerDocument.defaultView!.getComputedStyle(el,pseudo);
const transparent='rgba(0, 0, 0, 0)';
const clean=(s:string)=>s.replace(/\s+/g,' ').trim();
const glyph=/^[\s\p{S}\p{P}\uE000-\uF8FF]+$/u;
const px=(value:string)=>parseFloat(value)||0;

export interface Specimen {
  source:HTMLElement;
  layers:HTMLElement[];
  label:string;
  icon:boolean;
  variant:ButtonVariant;
  disabled:boolean;
  selected:boolean;
  surface:string;
}

// Walk the composed ancestry, including a popover outside the button's own
// shadow root. Closed native layers can be revisited without invoking actions.
function context(button:HTMLElement){
  let surface='',gradient='';
  const layers:HTMLElement[]=[];
  for(let node:Element|null=button;node;node=node.assignedSlot??node.parentElement??(node.getRootNode() as ShadowRoot).host){
    const s=style(node);
    if(node.matches('dialog,[popover],details'))layers.unshift(node as HTMLElement);
    else if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0'||node.matches('[inert]'))return;
    if(node!==button&&!surface){
      if(!gradient&&s.backgroundImage.includes('gradient('))gradient=s.backgroundImage;
      if(s.backgroundColor!==transparent)surface=s.backgroundColor;
      // Photo overlays lose their backdrop outside the carousel. Use the
      // figure's ink as a solid mat for transparent image navigation.
      else if(node.localName==='figure'&&node.querySelector(':scope>img')&&style(button).position==='absolute')surface=s.color;
    }
  }
  return {layers,surface:`${gradient} ${surface||'white'}`.trim()};
}

// Read the rendered label, not a slot's fallback. The source may belong to
// an iframe, so checking instanceof against the catalog's window is unsafe.
function childrenOf(el:Element){
  return el.localName==='slot'?(el as HTMLSlotElement).assignedNodes({flatten:true}):(el.shadowRoot??el).childNodes;
}

function textOf(root:Element):string {
  const nodes=childrenOf(root);
  let value='';
  for(const n of nodes){
    if(n.nodeType===Node.TEXT_NODE)value+=n.textContent;
    if(n.nodeType!==Node.ELEMENT_NODE)continue;
    const child=n as Element;
    if(child.matches('img,svg,style,script,[hidden]'))continue;
    const s=style(child);
    if(s.display!=='none'&&s.clipPath==='none'&&s.clip==='auto')value+=' '+textOf(child);
  }
  return clean(value);
}

// Infer emphasis once. The service theme owns the proposed colors and geometry;
// a different page font, shadow, clipped corner or hover color is not a variant.
function emphasis(el:HTMLElement,s:CSSStyleDeclaration):ButtonVariant{
  const explicit=el.dataset.variant;
  if(explicit==='primary'||explicit==='outline'||explicit==='soft'||explicit==='ghost'||explicit==='danger')return explicit;
  if(el.classList.contains('primary'))return 'primary';
  if(el.classList.contains('outline'))return 'outline';
  const fill=s.backgroundColor.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  if(fill){
    const light=luminance([+fill[1],+fill[2],+fill[3]]);
    if(light<.45)return 'primary';
    if(light<.97)return 'soft';
  }
  return px(s.borderTopWidth)>0&&s.borderTopColor!==transparent?'outline':'ghost';
}

export function collectButtons(roots:(Document|Element)[],observe:(root:Node)=>void,owners:ReadonlyMap<string,string>){
  const items=new Map<string,Specimen>();
  // The same SVG or raster action can carry a different accessible name on
  // every record. Compare artwork rather than book, font or product names.
  const artwork=new Map<string,string>();
  function scan(tree:Document|ShadowRoot|Element){
    observe(tree);
    // Use the declared role even when the source implements a link via
    // form submission or a map label as an invisible hit area.
    const role='host' in tree?owners.get(tree.host.localName):undefined;
    for(const el of tree.querySelectorAll<HTMLElement>('*')){
      if(el.shadowRoot)scan(el.shadowRoot);
      if(role==='link'||role==='mapMarker'||!el.matches(controls)||el.matches('.ds-tab,.ds-carousel-dot,[aria-current=page]'))continue;
      // The row's own selection/expansion belongs in its specimen. Keep
      // independent commands, such as a copy button inside a record.
      if(role&&el.matches('[aria-pressed],[aria-expanded],[aria-selected]'))continue;
      // A row of coordinated options belongs to the selection control. A single
      // pressed command (e.g. saving an item) is still a toggle button.
      if(el.hasAttribute('aria-pressed')&&el.closest('[data-selection-group]'))continue;
      const s=style(el);
      const ctx=context(el);
      if(!ctx)continue;
      const text=el.localName==='input'?(el as HTMLInputElement).value:textOf(el);
      const img=el.querySelector('img');
      // A cover, photo tile or image of a word is content, not a tiny glyph.
      const imageLabel=!text&&img&&(img.offsetWidth>50||img.offsetHeight>50||
        (img.naturalHeight&&img.naturalWidth>img.naturalHeight*2));
      const icon=!imageLabel&&(!text||glyph.test(text));
      const label=el.ariaLabel||text||el.title||img?.alt||el.getAttribute('alt')||el.querySelector('svg title')?.textContent;
      if(!label)continue;
      const disabled=el.matches(':disabled,[aria-disabled=true]');
      const selected=el.matches('[aria-pressed=true],[aria-selected=true],[aria-checked=true],[aria-current]:not([aria-current=false])');
      // Keep one real row/date/page per visual state, not the entire dataset.
      const first=el.firstElementChild;
      const row=first?.localName.includes('-')||el.offsetHeight>120||(first?.localName==='b'&&/^\d+$/.test(first.textContent!));
      let identity=imageLabel?label:row?first?.localName??el.className:text||label;
      if(icon&&first&&!row){
        const shape=img?.src||el.querySelector('svg')?.outerHTML;
        if(shape){
          if(!artwork.has(shape))artwork.set(shape,identity);
          identity=artwork.get(shape)!;
        }
      }
      const normalized=identity.replace(/[0-9][\d.,:]*k?/gi,'#').replace(/^[월화수목금토일] #/,'#').replace(/^[a-zA-Zㄱ-ㅎㅏ-ㅣ]$/,'a');
      const variant=emphasis(el,s);
      // A repeated text or symbol is the command's payload, not a new shape.
      const key=[el.dataset.buttonFamily??normalized,icon,variant,disabled,selected,first?.localName??'',ctx.layers.length>0].join('|');
      if(!items.has(key))items.set(key,{source:el,label,icon,variant,disabled,selected,...ctx});
    }
  }
  for(const root of roots)scan(root instanceof Element&&root.shadowRoot?root.shadowRoot:root);
  return items;
}

function artwork(source:Element,css:CSSStyleDeclaration){
  const node=source.localName==='svg'?document.importNode(source as SVGSVGElement,true):document.createElement('span');
  if(node instanceof SVGSVGElement){
    if(!node.hasAttribute('viewBox')&&px(css.width)&&px(css.height))node.setAttribute('viewBox',`0 0 ${px(css.width)} ${px(css.height)}`);
    node.style.fill=css.fill===css.color?'currentColor':css.fill;
    node.style.stroke=css.stroke===css.color?'currentColor':css.stroke;
  }else{
    // Keep the glyph (masks, sprites and CSS-drawn icons), never the surrounding button.
    const bg=css.backgroundColor===css.color?'currentColor':css.backgroundColor;
    // Computed `border` is empty when only two sides draw a chevron.
    const chevron=css.borderWidth.includes(' ');
    Object.assign(node.style,{background:css.background,backgroundColor:bg,mask:css.mask,
      borderWidth:css.borderWidth,borderStyle:css.borderStyle,
      borderColor:chevron||css.borderColor===css.color?'currentColor':css.borderColor,borderRadius:css.borderRadius});
    if(chevron)node.classList.add('bg-chevron');
    if(css.backgroundImage!=='none'&&/^-?\d+px -?\d+px$/.test(css.backgroundSize)){
      // A sprite's crop and the sheet must scale together.
      const size=Math.max(px(css.width),px(css.height));
      if(size){
        const scaled=(value:string)=>value.replace(/(-?[\d.]+)px/g,(_,n)=>`${Number(n)/size}em`);
        Object.assign(node.style,{width:scaled(css.width),height:scaled(css.height),
          backgroundSize:scaled(css.backgroundSize),backgroundPosition:scaled(css.backgroundPosition)});
      }
    }
  }
  node.style.transform=css.transform;
  node.classList.add('bg-art');
  return node;
}

// Recolor transparent monochrome glyphs with the button ink. A white close
// icon on a dark header would otherwise disappear on the catalog's light surface.
// Use only the local, frozen assets, and leave photos and multicolor artwork intact.
let glyphContext:CanvasRenderingContext2D|undefined;
function adaptIcon(img:HTMLImageElement){
  if(!img.isConnected||!img.src.startsWith('data:image/'))return;
  if(!glyphContext){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=16;
    glyphContext=canvas.getContext('2d',{willReadFrequently:true})!;
  }
  glyphContext.clearRect(0,0,16,16);
  glyphContext.drawImage(img,0,0,16,16);
  const pixels=glyphContext.getImageData(0,0,16,16).data;
  let transparent=false;
  for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+3]<24){transparent=true;continue}
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
    if(Math.max(r,g,b)-Math.min(r,g,b)>32)return;
  }
  if(!transparent)return;
  const mask=document.createElement('span');
  mask.className='bg-art';
  mask.style.mask=`url(${JSON.stringify(img.src)}) center / contain no-repeat`;
  mask.style.backgroundColor='currentColor';
  mask.style.transform=img.style.transform;
  img.replaceWith(mask);
}

function content(el:Element,to:HTMLElement){
  function pseudo(name:string){
    const s=style(el,name);
    if(!s.content.startsWith('"'))return;
    if(s.content==='""'&&s.backgroundImage==='none'&&s.maskImage==='none'){
      // Transparent hit targets and connecting lines aren't part of the glyph.
      if(s.borderWidth==='0px'&&(s.backgroundColor===transparent||px(s.width)>2*px(s.height)||
          (s.transform==='none'&&px(s.height)>2*px(s.width)&&el.textContent?.trim())))return;
      if(s.width==='0px'&&s.height==='0px'){
        // A solid caret uses three transparent borders, unlike a two-stroke chevron.
        // A zero-width side still reports currentColor in computed style.
        const sides=['Top','Right','Bottom','Left'] as const;
        const painted=sides.filter(side=>px(s[`border${side}Width`])>0&&s[`border${side}Color`]!==transparent);
        if(painted.length===1){
          const caret=document.createElement('span');
          caret.className='bg-caret';
          caret.style.rotate=`${90*sides.indexOf(painted[0])}deg`;
          to.append(caret);
          return;
        }
      }
    }
    const shape=artwork(el,s);
    shape.textContent=s.content.slice(1,-1);
    to.append(shape);
  }
  pseudo('::before');
  for(const child of childrenOf(el)){
    if(child.nodeType===Node.TEXT_NODE){
      const text=clean(child.textContent!);
      if(!text)continue;
      if(/[\uE000-\uF8FF]/.test(text)){
        const symbol=document.createElement('span');
        symbol.style.fontFamily=style(el).fontFamily;
        symbol.textContent=text;
        to.append(symbol);
      }else to.append(text);
      continue;
    }
    if(child.nodeType!==Node.ELEMENT_NODE)continue;
    const part=child as HTMLElement;
    const s=style(part);
    if(s.display==='none'||s.clip!=='auto'||s.clipPath!=='none'||part.matches('script,style'))continue;
    if(part.localName==='img'){
      const img=document.createElement('img');
      const picture=part as HTMLImageElement;
      img.alt='';
      img.style.transform=s.transform;
      img.onload=()=>adaptIcon(img);
      img.src=picture.currentSrc||picture.src;
      to.append(img);
    }else if(part.localName==='svg'){
      to.append(artwork(part,s));
    }else if(part.localName!=='slot'&&!part.shadowRoot&&!part.hasChildNodes()){
      // A transparent wrapper is not artwork. Keep its generated glyphs
      // instead of creating a blank square that masks the accessible name.
      if(s.backgroundImage!=='none'||s.maskImage!=='none'||s.backgroundColor!==transparent||s.borderWidth!=='0px')
        to.append(artwork(part,s));
      else content(part,to);
    }else content(part,to);
  }
  pseudo('::after');
}

export function sampleButton({source,icon,variant,disabled,selected,label}:Specimen){
  const body=document.createElement('span');
  body.className='bg-content';
  if(source.matches('input[type=image]')){
    const img=document.createElement('img');
    img.src=(source as HTMLInputElement).src;
    img.alt='';
    body.append(img);
  }else if(source.localName==='input')body.textContent=(source as HTMLInputElement).value;
  else if(!icon&&source.querySelector('img')&&!textOf(source))body.textContent=label;
  else content(source,body);
  if(!body.hasChildNodes()&&style(source).backgroundImage!=='none')body.append(artwork(source,style(source)));
  const iconOnly=icon&&body.hasChildNodes();
  if(!body.hasChildNodes())body.textContent=label;
  const sample=button(label,{variant,disabled,iconOnly,icon:iconOnly?body:undefined});
  if(!iconOnly)sample.replaceChildren(body);
  sample.classList.add('bg-sample');
  sample.toggleAttribute('data-selected',selected);
  return sample;
}
