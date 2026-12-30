import {componentCode,components,partNames} from './component-index.ts';

export const catalogLabels:Record<string,string>={
  ...partNames,...Object.fromEntries(components.map(item=>[componentCode(item.id),item.name])),
};

// Check the authored demo, never its surrounding citation/navigation UI. Native
// controls can legitimately open a source document or copy its address.
export function previewBacklinks(nodes:Element[]){
  const unexpected:string[]=[];
  for(const node of nodes){
    const label=(node.textContent??'').replace(/\s+/g,' ').trim();
    for(const text of [label,node.ariaLabel,node.getAttribute('title')]){
      if(text&&/(?:원본|원문)(?:에서\s*(?:다시\s*)?(?:열기|이동|(?:더\s*)?보기|확인|.{1,18}계속\s*(?:보기|읽기))|으로\s*(?:이동|돌아가기)|\s+역\s*(?:이용)?안내도)|^(?:원본|원문)\s*보기\s*[↗›]?$/.test(text)){
        unexpected.push(text);break;
      }
    }
  }
  return unexpected;
}

// Runs inside the rendered catalog. Inspect the composed UI, not service-specific tag names.
export function auditCatalog(labels:Record<string,string>){
  const issues:string[]=[];
  const seen=new Set<string>();
  const demos=new Set<string>();
  const screens=new Set([...document.querySelectorAll('.spec[data-preview]')].map(el=>el.id.slice(7)));
  const model=document.querySelector<HTMLElement>('gyol-catalog')?.dataset.model??'astra';
  const parameter=model==='astra'||document.querySelector('gyol-catalog .model-credit')?null:model;
  const query=parameter?`?model=${parameter}`:'';
  for(const spec of document.querySelectorAll<HTMLElement>('.spec')){
    const view=spec.querySelector<HTMLElement>('.spec-view')!;
    const fail=(message:string)=>issues.push(`${spec.id}: ${message}`);
    if(spec.hasAttribute('data-preview')){
      const frame=view.querySelector(':scope > gyol-screen-frame:only-child > iframe.screen-frame:only-child');
      if(!spec.id.startsWith('screen-')||frame?.getAttribute('src')!==`/preview/${spec.id.slice(7)}${query}`)fail('잘못된 화면 미리보기');
      continue;
    }
    const code=spec.querySelector('h3 code')?.textContent?.trim()??'';
    const title=spec.querySelector('h3 a')?.textContent?.trim()??'';
    if(!Object.hasOwn(labels,code)||labels[code]!==title||spec.id.startsWith('gyol-'))fail(`표준 역할 이름이 아님: ${title} ${code}`);
    if(seen.has(code))fail(`중복 컴포넌트: ${code}`);
    seen.add(code);
    for(const child of view.children){
      const demo=child.localName;
      if(!demo.startsWith('gyol-')||demo==='gyol-example')continue;
      if(demos.has(demo))fail('같은 예시를 다른 부품으로 중복 등록했습니다');
      demos.add(demo);
    }
    if(spec.matches('[data-sourced],[data-model-part]')){
      const links=spec.querySelectorAll<HTMLAnchorElement>('.spec-sources a');
      if(!links.length||[...links].some(a=>{
        const params=new URL(a.href).searchParams;
        return !screens.has(params.get('case')??'')||params.get('model')!==parameter;
      }))fail('같은 모델에서 실제 사용한 화면이 필요합니다');
    }
    const elements:Element[]=[];
    let menuControl=false;
    function visit(root:Element|ShadowRoot){
      for(const el of root.children){
        // Some menus expose their trigger only at a narrow breakpoint. Others
        // reveal child links on focus. The browser check exercises that change.
        if(code==='Navigation'&&(el.matches('button,summary,[aria-expanded],[popovertarget]')||
          el.matches('a[href]')&&!el.getClientRects().length))menuControl=true;
        if(el.matches('[hidden],template,dialog:not([open]),[popover]:not(:popover-open),.original-choice'))continue;
        if(el.getClientRects().length)elements.push(el);
        if(el.shadowRoot)visit(el.shadowRoot);
        visit(el);
      }
    }
    visit(view);
    const has=(selector:string)=>elements.some(el=>el.matches(selector));
    const count=(selector:string)=>elements.filter(el=>el.matches(selector)).length;
    const nav='nav,[role="navigation"]';
    const table=has('table,[role="table"],[role="grid"]');
    // A POST-backed destination in a record can be a single link with a
    // hidden identifier. Only user-editable fields make it a query form.
    const queryForm=has('form input:not([type="hidden"],[type="submit"],[type="image"]),form select,form textarea,form [role="combobox"],[role="search"]');
    const filters=queryForm||has('select,input[type="search"],[role="radiogroup"]');
    const tabs=has('[role="tab"],[role="tablist"]');
    const headings=count('h2,h3');
    if(code==='Navigation'&&!menuControl)fail('고정된 목적지의 나열은 링크입니다. 하위 목록을 여는 조작이 필요합니다');
    if(code==='InPageNavigation'&&(tabs||count('a[href*="#"]')<2))
      fail('본문 목차는 패널 전환이 아니라 같은 문서 안의 제목으로 이동합니다');
    if(code==='Avatar'){
      const images=elements.filter(el=>el.matches('img,[role="img"]'));
      if(!images.length||images.some(el=>{
        const name=(el.ariaLabel||el.getAttribute('alt'))?.trim();
        return !name||/로고|표지|포스터|배너/.test(name);
      }))fail('아바타 표본은 누구를 나타내는지 식별할 수 있어야 합니다');
    }
    if(code==='RegionMap'){
      const regions=elements.filter(el=>el.matches('svg [role="radio"]'));
      const names=new Set(regions.map(el=>el.ariaLabel?.trim()));
      if(!has('svg[role="radiogroup"]')||regions.length<2||names.size!==regions.length||[...names].some(name=>!name)||
        regions.some(el=>!el.matches('[aria-checked="true"],[aria-checked="false"]'))||
        regions.filter(el=>el.getAttribute('tabindex')==='0').length!==1||regions.filter(el=>el.ariaChecked==='true').length>1)
        fail('정적 지도와 구분되는 이름·선택 상태·키보드 진입점이 필요합니다');
    }
    const checks='input[type="checkbox"]:is(:not([role]),[role="checkbox"]),[role="checkbox"]:not(input)';
    const radios='input[type="radio"]:is(:not([role]),[role="radio"]),[role="radio"]:not(input)';
    if(code==='CardCheckbox'||code==='CardRadio'){
      const radio=code==='CardRadio';
      const options=elements.filter(el=>el.matches(radio?radios:checks));
      const group='fieldset,[role=group],[role=radiogroup]';
      if(!options.length||has(radio?checks:radios)||table||tabs||
          options.some(option=>{
            const owner=option instanceof HTMLInputElement ? option.labels?.[0] : option;
            if(!owner || (!owner.textContent?.trim() && !option.getAttribute('aria-label')?.trim()))return true;
            if(owner.querySelector('a[href],button:not([role=radio],[role=checkbox])'))return true;
            return options.length>1 && !owner.closest(group);
          }))fail('선택 카드에는 같은 종류의 입력과 연결된 본문이 필요합니다. 여러 카드는 선택 묶음 안에 두세요');
    }
    if(code==='Card'&&view.querySelector(':scope > gyol-example'))
      fail('공통 카드가 아니라 실제 화면에서 쓰는 정보와 동작을 보여 주세요');
    if(code==='Card'&&has('label:has(input[type=checkbox],input[type=radio]):has(strong,b,h2,h3),:is([role=checkbox],[role=radio]):has(strong,b,h2,h3)'))
      fail('카드 전체를 눌러 고르면 카드형 체크박스나 카드형 라디오로 구분하세요');
    if(code==='Badge'&&has('a[href],button,input,select,textarea,[role="button"],[role="link"],[role="checkbox"],[role="switch"],[aria-pressed]'))
      fail('읽기 전용 배지와 선택·해제·이동 동작을 구분하세요');
    if(code==='Switch'){
      const switches=elements.filter(el=>el.matches('[role="switch"]'));
      if(!switches.length||switches.some(el=>el.matches('input[type="checkbox"]')
          ? (el as HTMLInputElement).indeterminate
          : !el.matches('[aria-checked="true"],[aria-checked="false"]')))
        fail('스위치는 켜짐과 꺼짐 중 한 상태를 제공해야 합니다');
    }
    // Each example can contain more than one independent tablist. Resolve IDs
    // in the component's own root, not in another example or the catalog shell.
    if(code==='Tabs'){
      const lists=elements.filter(el=>el.matches('[role="tablist"]'));
      if(!lists.length)fail('탭은 단순 필터나 링크 목록이 아니라 연결된 패널을 전환합니다');
      for(const list of lists){
        const items=[...list.querySelectorAll<HTMLElement>('[role="tab"]')].filter(tab=>tab.closest('[role="tablist"]')===list);
        const active=items.filter(tab=>tab.ariaSelected==='true');
        const panel=(list.getRootNode() as Document|ShadowRoot).getElementById(active[0]?.getAttribute('aria-controls')??'');
        if(active.length!==1||!active[0].id||!panel?.matches('[role="tabpanel"]')||!elements.includes(panel)||
            !panel.getAttribute('aria-labelledby')?.split(/\s+/).includes(active[0].id))
          fail('선택된 탭 하나와 현재 표시된 패널을 서로 연결하세요');
      }
    }
    if(code==='Tooltip'&&(has('meter,progress,[role="meter"],[role="progressbar"]')||elements.some(el=>
      el.childElementCount>=5&&[...el.children].every(child=>child.matches('i:empty,span:empty')&&
        getComputedStyle(child).backgroundColor!=='rgba(0, 0, 0, 0)'))))
      fail('상태 막대나 측정값을 툴팁 하나로 분류하지 마세요');
    if(/(?:Chart|Graph|Gauge|HistoryBar|Meter)$/.test(code)&&has('img')&&!has('svg,canvas,table,[role="meter"],[role="progressbar"],meter,progress')&&
      !elements.some(el=>el.childElementCount>=3&&[...el.children].every(child=>child.matches('i,span,rect,button'))))
      fail('정적 이미지를 데이터 시각화로 등록하지 마세요');
    if(has('main,[role="main"],iframe'))fail('화면은 미리보기에만 등록하세요');
    if(has(nav)&&(has('h1,form,[role="search"]')||has('header,[role="banner"]')&&has('img,svg,button')))
      fail('메뉴와 로고·검색·제목을 분리하세요');
    if(tabs&&(table||filters||has('[aria-current="page"]')||count('article,[role="listitem"]')>1||headings>1||count('a:not([role="tab"])')>3))
      fail('탭 예시에 결과 목록이나 필터가 포함되어 있습니다');
    if(code==='Carousel'&&(table||filters||tabs))fail('캐러셀과 별도 조회·목록을 분리하세요');
    if(code==='RouteMap'&&(table||filters||tabs||count('[data-station],[data-stop]')<3||!has('svg path,svg line,svg polyline,[data-track]')))
      fail('노선도에는 연결된 지점만 표시하고 검색 양식과 시간표를 분리하세요');
    if(table){
      // The two in-context examples of a shared table are independent consumers.
      // A specimen itself may not contain multiple tables or a separate query form.
      const owners=new Set<Element>();
      for(const el of elements.filter(el=>el.matches('table'))){
        let root=el;
        while(!root.hasAttribute('sample')&&root.getRootNode() instanceof ShadowRoot)
          root=(root.getRootNode() as ShadowRoot).host;
        const owner=root.closest('.sample-slot')??view;
        if(owners.has(owner))fail('한 표본에 독립적인 표가 여러 개 있습니다');
        owners.add(owner);
      }
      if(queryForm||has('[role="group"] [aria-pressed], [aria-roledescription="carousel"]'))fail('표와 독립적인 선택기를 분리하세요');
    }
    if(has('h1')&&filters&&has('a,article'))fail('검색 조건과 결과를 한 예시에 넣지 마세요');
    if(headings>1&&count('a')>6)fail('여러 콘텐츠 묶음 대신 한 항목을 보여 주세요');
  }
  return issues;
}
