// A snapshot of one mounted example. Keep the caches local: both the cascade and
// the composed tree can change between interactions, even in the same example.
export function componentTokens(view:Element,includeUsage:boolean|'self'=false):{
  variables:{name:string;value:string}[];
  usage?:{name:string;value:string;property:string;rendered:string}[];
  measurements:{name:string;values:string[]}[];
  actionColors:string[];
}{
  type Scope=Document|ShadowRoot;
  type Rule={selector:string;weight:number;style:CSSStyleDeclaration;container?:CSSContainerRule};
  type Winner={rank:number;value:string};
  type Cascade=Map<string,Winner>;
  const sheets=new Map<CSSStyleSheet,Rule[]>();
  const scopes=new Map<Scope,{local:Rule[];host:Rule[];slot:Rule[]}>();
  const declarations=new Map<CSSStyleDeclaration,{name:string;value:string;important:boolean}[]>();
  const cascades=new Map<Element,Map<string,Cascade>>();
  const styles=new Map<Element,CSSStyleDeclaration>();
  const traced=new Map<CSSStyleDeclaration,Set<string>>();
  const tokens=new Map<string,Set<string>>();
  const usage=includeUsage?new Map<string,{name:string;value:string;property:string;rendered:string}>():undefined;
  const groups=new Map<string,Set<string>>();
  const actionColors=new Set<string>();
  const scratch=document.createElement('div').style;
  function computed(el:Element){
    let style=styles.get(el);
    if(!style)styles.set(el,style=getComputedStyle(el));
    return style;
  }
  function parent(el:Element):Element|null{
    return el.assignedSlot??el.parentElement??(el.getRootNode() as ShadowRoot).host??null;
  }

  // CSSOM serializes selector lists, not individual selectors. Ignore commas in
  // functional selectors, strings and attribute values when splitting a list.
  function end(text:string,start:number){
    let depth=1,quote='';
    for(let i=start+1;i<text.length;i++){
      const c=text[i];
      if(c==='\\'){i++;continue;}
      if(quote){if(c===quote)quote='';continue;}
      if(c==='"'||c==="'")quote=c;
      else if(c==='('||c==='[')depth++;
      else if((c===')'||c===']')&&!--depth)return i;
    }
    return text.length;
  }
  function selectors(text:string){
    const list:string[]=[];
    let start=0;
    for(let i=0;i<text.length;i++){
      if(text[i]==='('||text[i]==='[')i=end(text,i);
      else if(text[i]===','){list.push(text.slice(start,i).trim());start=i+1;}
    }
    list.push(text.slice(start).trim());
    return list;
  }
  function specificity(selector:string):number{
    let result=0;
    const parts=/\[|(::?|[.#])?[\w-]+/g;
    for(let m;m=parts.exec(selector);){
      if(m[0]==='['){parts.lastIndex=end(selector,m.index)+1;result+=100;continue;}
      if(selector[parts.lastIndex]==='('){
        const close=end(selector,parts.lastIndex);
        if(m[0]!==':where')result+=Math.max(...selectors(selector.slice(parts.lastIndex+1,close)).map(specificity));
        parts.lastIndex=close+1;
        if(/^:(is|where|not|has)$/.test(m[0]))continue;
      }
      result+=m[1]==='#'?10000:m[1]==='.'||m[1]===':'?100:1;
    }
    return result;
  }
  function rules(sheet:CSSStyleSheet){
    const cached=sheets.get(sheet);
    if(cached)return cached;
    const found:Rule[]=[];
    sheets.set(sheet,found);
    function collect(list:CSSRuleList,container?:CSSContainerRule){
      for(const rule of list){
        if(rule instanceof CSSStyleRule){
          for(const selector of selectors(rule.selectorText))found.push({selector,weight:specificity(selector),style:rule.style,container});
        }else if(rule instanceof CSSImportRule&&rule.styleSheet)found.push(...rules(rule.styleSheet));
        else if(rule instanceof CSSGroupingRule){
          if(rule instanceof CSSMediaRule&&!matchMedia(rule.conditionText).matches)continue;
          if(rule instanceof CSSSupportsRule&&!CSS.supports(rule.conditionText))continue;
          collect(rule.cssRules,rule instanceof CSSContainerRule?rule:container);
        }
      }
    }
    if(!sheet.disabled&&(!sheet.media.mediaText||matchMedia(sheet.media.mediaText).matches)){
      let list:CSSRuleList;
      try{list=sheet.cssRules;}catch(error){
        if(error instanceof DOMException&&error.name==='SecurityError')return found;
        throw error;
      }
      collect(list);
    }
    return found;
  }
  function scope(root:Scope){
    const cached=scopes.get(root);
    if(cached)return cached;
    const local:Rule[]=[],host:Rule[]=[],slot:Rule[]=[];
    for(const sheet of [...root.styleSheets,...root.adoptedStyleSheets]){
      for(const rule of rules(sheet)){
        let selector=rule.selector;
        if(selector.startsWith(':host')){
          if(!(root instanceof ShadowRoot))continue;
          selector=selector.slice(5);
          if(selector.startsWith('(')){
            const close=end(selector,0);
            if(!root.host.matches(selector.slice(1,close)))continue;
            selector=selector.slice(close+1);
          }
          if(!selector||selector.startsWith('::')){host.push({...rule,selector:'*'+selector});continue;}
          selector=selector.trimStart().replace(/^>\s*([^\s>~+]+)/,':is($1):not(* *)');
        }
        const slotted=selector.match(/^::slotted\((.+)\)$/);
        if(slotted)slot.push({...rule,selector:slotted[1]});
        else local.push(selector===rule.selector?rule:{...rule,selector});
      }
    }
    const value={local,host,slot};
    scopes.set(root,value);
    return value;
  }
  // The catalog's responsive styles use inline-size containers, not viewport widths.
  function inContainer(el:Element,rule:CSSContainerRule){
    const query=(rule.containerQuery??rule.conditionText).match(/^\((min|max)-width:\s*([\d.]+)px\)$/);
    if(!query)return false;
    for(let p=parent(el);p;p=parent(p)){
      const s=computed(p);
      if(!/\bsize\b/.test(s.containerType)||rule.containerName&&!s.containerName.split(' ').includes(rule.containerName))continue;
      let width=parseFloat(s.width);
      if(s.boxSizing==='border-box')width-=parseFloat(s.paddingLeft)+parseFloat(s.paddingRight)+parseFloat(s.borderLeftWidth)+parseFloat(s.borderRightWidth);
      return query[1]==='max'?width<=+query[2]:width>=+query[2];
    }
    return false;
  }

  function entries(style:CSSStyleDeclaration){
    let result=declarations.get(style);
    if(result)return result;
    // A pending var() shorthand has empty longhand values in CSSOM. Ask the
    // browser which longhands it sets, so a later literal can win over it.
    const shorthand=new Map<string,string>();
    result=[];
    for(const name of style){
      let value=style.getPropertyValue(name);
      if(!value&&!name.startsWith('--')){
        if(!shorthand.size)for(const m of style.cssText.matchAll(/(?:^|;)\s*([\w-]+):/g)){
          const raw=style.getPropertyValue(m[1]);
          if(!/var\(/i.test(raw))continue;
          scratch.setProperty(m[1],raw);
          for(const longhand of scratch)shorthand.set(longhand,raw);
          scratch.removeProperty(m[1]);
        }
        value=shorthand.get(name)??'';
      }
      result.push({name,value,important:!!style.getPropertyPriority(name)});
    }
    declarations.set(style,result);
    return result;
  }
  function cascade(el:Element){
    const cached=cascades.get(el);
    if(cached)return cached;
    const result=new Map<string,Cascade>();
    function apply(style:CSSStyleDeclaration,weight:number,inner:boolean,pseudo=''){
      let winners=result.get(pseudo);
      if(!winners)result.set(pseudo,winners=new Map());
      for(const {name,value,important} of entries(style)){
        // Normal outer styles override :host; !important reverses encapsulation order.
        const rank=weight+(important?(inner?3:2):(inner?0:1))*1e8;
        if((winners.get(name)?.rank??-1)<=rank)winners.set(name,{rank,value});
      }
    }
    function match(list:Rule[],inner:boolean){
      for(const {selector,weight,style,container} of list){
        const pseudo=selector.match(/::(?:before|after|placeholder|marker|backdrop)$/)?.[0]??'';
        if(!el.matches(pseudo?selector.slice(0,-pseudo.length)||'*':selector))continue;
        if(container&&!inContainer(el,container))continue;
        apply(style,weight,inner,pseudo);
      }
    }
    match(scope(el.getRootNode() as Scope).local,false);
    if(el.shadowRoot)match(scope(el.shadowRoot).host,true);
    if(el.assignedSlot)match(scope(el.assignedSlot.getRootNode() as ShadowRoot).slot,true);
    if(el instanceof HTMLElement||el instanceof SVGElement)apply(el.style,1e7,false);
    cascades.set(el,result);
    return result;
  }

  function add(map:Map<string,Set<string>>,name:string,value:string){
    if(!value||/(?:url|image-set)\s*\(|(?:data|blob):|https?:\/\//i.test(value))return;
    let values=map.get(name);
    if(!values)map.set(name,values=new Set());
    values.add(value);
  }
  function trace(value:string,el:Element,style:CSSStyleDeclaration,pseudo:string,property:string,nonColor=false,
    rendered=usage?style.getPropertyValue(property).trim():''){
    const refs=/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|var\(\s*(--[\w\u0080-\uFFFF-]+)\s*(,?)/gi;
    for(let m;m=refs.exec(value);){
      const name=m[1];
      if(!name)continue;
      const close=end(value,m.index+3);
      const start=refs.lastIndex;
      refs.lastIndex=close+1;
      const key=usage?`${name}\0${property}\0${rendered}`:name;
      if(traced.get(style)?.has(key))continue;
      const resolved=style.getPropertyValue(name).trim();
      if(!resolved){
        if(m[2]&&!el.computedStyleMap?.().has(name))trace(value.slice(start,close),el,style,pseudo,property,nonColor,rendered);
        continue;
      }
      // A border/background shorthand also resets unrelated longhands. If
      // its color lost the cascade those resets don't consume the color token.
      if(nonColor&&CSS.supports('color',resolved))continue;
      add(tokens,name,resolved);
      if(usage&&tokens.get(name)?.has(resolved)){
        usage.set(`${key}\0${resolved}`,{name,value:resolved,property,rendered});
      }
      let used=traced.get(style);
      if(!used)traced.set(style,used=new Set());
      used.add(key);
      // Aliases are computed at the defining element, before inheritance. A
      // descendant can override the dependency without changing the alias.
      let part=pseudo;
      for(let owner:Element|null=el;owner;){
        const source=cascade(owner).get(part)?.get(name)?.value;
        if(source&&source!=='inherit'&&source!=='unset'){
          if(/var\(/i.test(source))trace(source,owner,part?style:computed(owner),part,property,false,rendered);
          break;
        }
        if(part)part='';
        else owner=parent(owner);
      }
    }
  }
  function measure(name:string,value:string){
    if(value&&!/^(?:none|normal|auto|0(?:px|%)?|transparent|rgba\([^)]*, 0\))$/.test(value))add(groups,name,value);
  }
  const typography=['color','font-family','font-size','font-style','font-weight','line-height','letter-spacing','font-variation-settings'];
  // Only painted text should pull in the inherited type and ink declarations.
  // An image-only example need not show the page or wrapper's text defaults.
  function inherited(el:Element,s:CSSStyleDeclaration,pseudo:string,name:string){
    // A full screen can inherit its typography from body or :root. Catalog
    // specimens, in contrast, must not borrow the surrounding site's tokens.
    while(includeUsage||el!==view){
      const value=cascade(el).get(pseudo)?.get(name)?.value;
      if(value&&!/^(inherit|unset|currentcolor)$/i.test(value)){
        if(/var\(/i.test(value))trace(value,el,s,pseudo,name);
        return;
      }
      const owner=pseudo?el:parent(el);
      if(!owner)return;
      const outer=computed(owner);
      if(s.getPropertyValue(name)!==outer.getPropertyValue(name))return;
      el=owner;
      s=outer;
      pseudo='';
    }
  }
  // A stack containing one button and a closed dialog paints no gutter.
  function hasGap(el:Element,s:CSSStyleDeclaration){
    if(!/grid|flex/.test(s.display)||!parseFloat(s.columnGap)&&!parseFloat(s.rowGap))return false;
    let items=0;
    for(const node of (el.shadowRoot??el).childNodes){
      if(node instanceof Element){
        if(node instanceof HTMLSlotElement)items+=node.assignedElements().filter(child=>child.getClientRects().length).length;
        else if(node.getClientRects().length&&!/absolute|fixed/.test(computed(node).position))items++;
      }else if(node.nodeType===Node.TEXT_NODE&&node.textContent?.trim())items++;
      if(items>1)return true;
    }
    return false;
  }
  function inspect(el:Element,s:CSSStyleDeclaration,pseudo:string,rect:DOMRect){
    if(s.display==='none'||s.visibility!=='visible'||s.opacity==='0')return;
    if(pseudo==='::marker'&&(!computed(el).display.includes('list-item')||computed(el).listStyleType==='none'))return;
    if(pseudo==='::backdrop'&&!el.matches(':modal'))return;
    if(pseudo==='::placeholder'&&!el.matches(':placeholder-shown'))return;
    if((pseudo==='::before'||pseudo==='::after')&&/^(none|normal)$/.test(s.content))return;
    const gap=hasGap(el,s);
    for(const [name,{value}] of cascade(el).get(pseudo)??[]){
      if(name.startsWith('--')||!/var\(/i.test(value)||typography.includes(name)||name.startsWith('font-'))continue;
      if(name.endsWith('-gap')&&!gap)continue;
      const nonColor=/^(?:background|border|outline)-/.test(name)&&!name.endsWith('-color')&&!/gradient\(/i.test(value);
      trace(value,el,s,pseudo,name,nonColor);
    }
    const color=(value:string)=>measure('색상',value);
    color(s.backgroundColor);
    if(!pseudo&&el.matches('a[href],button,input,select,summary,[role=button],[role=tab],[role=switch]')&&
      !el.matches(':disabled,[aria-disabled=true]')){
      actionColors.add(s.backgroundColor);
      actionColors.add(s.color);
      if(el.matches('input:checked'))actionColors.add(s.accentColor);
    }
    const text=pseudo?pseudo==='::placeholder'||pseudo==='::marker'||/^['"].+['"]$/.test(s.content):
      !el.shadowRoot&&([...el.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent?.trim())||
        el.matches('select,input:not([type=radio],[type=checkbox],[type=range],[type=color],[type=image]),textarea')&&!el.matches(':placeholder-shown'));
    if(text){
      for(const name of typography)inherited(el,s,pseudo,name);
      color(s.color);
      measure('글꼴',s.fontFamily);
      measure('글자 크기',s.fontSize);
      measure('글꼴 굵기',s.fontWeight);
      measure('줄 높이',s.lineHeight);
      measure('자간',s.letterSpacing);
    }
    if(!pseudo&&el.matches('input:checked'))color(s.accentColor);
    if(!pseudo&&el.matches('path,rect,circle,ellipse,polygon,polyline,line,text,use')){
      if(el.localName!=='line'&&s.fillOpacity!=='0')color(s.fill);
      if(s.strokeOpacity!=='0'&&s.strokeWidth!=='0px')color(s.stroke);
      if(s.fill===s.color||s.stroke===s.color)inherited(el,s,pseudo,'color');
    }
    for(const side of ['top','right','bottom','left']){
      const prop=`border-${side}-`;
      const width=s.getPropertyValue(prop+'width'),ink=s.getPropertyValue(prop+'color');
      if(width!=='0px'&&!/^rgba\([^)]*, 0\)$/.test(ink)){
        color(ink);
        measure('테두리',`${width} ${s.getPropertyValue(prop+'style')} ${ink}`);
      }
      measure('안쪽 여백',s.getPropertyValue('padding-'+side));
      measure('바깥 여백',s.getPropertyValue('margin-'+side));
    }
    for(const radius of [s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomRightRadius,s.borderBottomLeftRadius])measure('모서리 반경',radius);
    if(gap){
      measure('간격',s.rowGap);
      measure('간격',s.columnGap);
    }
    if(!pseudo&&(el.matches('img,svg,canvas,video,button,input,select,textarea')||!text&&!el.shadowRoot&&!el.childElementCount&&!(el instanceof SVGElement))){
      measure('크기',`${+rect.width.toFixed(2)}px × ${+rect.height.toFixed(2)}px`);
    }
  }
  function visit(el:Element){
    if(el.matches('.original-choice,.bg-inventory,[hidden],dialog:not([open]),style,script,template,iframe'))return;
    // Gallery chrome includes the backdrop applied to each demo host when its
    // preview iframe loads. Measure the actual buttons, not that async backdrop.
    if(el.localName==='gyol-button-gallery'){
      for(const demo of el.children){
        if(demo.hasAttribute('slot'))continue;
        if(demo.shadowRoot){
          for(const child of demo.shadowRoot.children)visit(child);
        }else visit(demo);
      }
      return;
    }
    const s=computed(el);
    if(s.display==='none'||s.opacity==='0'||s.contentVisibility==='hidden'||s.clipPath==='inset(50%)'||s.clipPath==='inset(0px 100% 0px 0px)')return;
    const rect=el.getBoundingClientRect();
    if((rect.width&&rect.height||el instanceof SVGGraphicsElement&&(rect.width||rect.height))&&s.visibility==='visible'){
      inspect(el,s,'',rect);
      const parts=cascade(el);
      for(const [pseudo,winners] of parts){
        if(!pseudo||((pseudo==='::before'||pseudo==='::after')&&!winners.has('content')))continue;
        inspect(el,getComputedStyle(el,pseudo),pseudo,rect);
      }
      if(!parts.has('::placeholder')&&el.matches(':placeholder-shown'))inspect(el,getComputedStyle(el,'::placeholder'),'::placeholder',rect);
    }
    if(el instanceof HTMLSlotElement&&el.assignedNodes().length){
      for(const child of el.assignedElements())visit(child);
    }else for(const child of (el.shadowRoot??el).children)visit(child);
  }
  // A comparison may surround multiple real samples with captions and navigation.
  if(includeUsage==='self'){
    inspect(view,computed(view),'',view.getBoundingClientRect());
  }else{
    const subjects=view.querySelectorAll('[data-token-subject]');
    for(const child of subjects.length?subjects:view.children)visit(child);
  }
  return {
    variables:Array.from(tokens,([name,values])=>Array.from(values,value=>({name,value}))).flat(),
    ...(usage&&{usage:Array.from(usage.values())}),
    measurements:Array.from(groups,([name,values])=>({name,values:[...values]})),
    actionColors:[...actionColors],
  };
}
