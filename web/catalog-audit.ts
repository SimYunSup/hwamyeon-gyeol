import {componentCode,components,partNames} from './component-index.ts';

export const catalogLabels:Record<string,string>={
  ...partNames,...Object.fromEntries(components.map(item=>[componentCode(item.id),item.name])),
};

// Runs inside the rendered catalog. Inspect the composed UI, not service-specific tag names.
export function auditCatalog(labels:Record<string,string>){
  const issues:string[]=[];
  const seen=new Set<string>();
  const demos=new Set<string>();
  const screens=new Set([...document.querySelectorAll('.spec[data-preview]')].map(el=>el.id.slice(7)));
  const model=document.querySelector<HTMLElement>('gyol-catalog')?.dataset.model??'astra';
  const query=model==='astra'?'':`?model=${model}`;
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
        return !screens.has(params.get('case')??'')||(params.get('model')??'astra')!==model;
      }))fail('같은 모델에서 실제 사용한 화면이 필요합니다');
    }
    const elements:Element[]=[];
    function visit(root:Element|ShadowRoot){
      for(const el of root.children){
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
    const filters=has('form,select,input[type="search"],[role="search"],[role="radiogroup"]');
    const tabs=has('[role="tab"],[role="tablist"]');
    const headings=count('h2,h3');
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
    if(table&&(has('[role="group"] [aria-pressed], [aria-roledescription="carousel"], form')||count('table')>1))
      fail('표와 독립적인 선택기 또는 다른 표를 분리하세요');
    if(has('h1')&&filters&&has('a,article'))fail('검색 조건과 결과를 한 예시에 넣지 마세요');
    if(headings>1&&count('a')>6)fail('여러 콘텐츠 묶음 대신 한 항목을 보여 주세요');
  }
  return issues;
}
