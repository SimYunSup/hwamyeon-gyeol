import type {ComponentFamily,Observation} from './screen-inventory.ts';
import type {ReviewInput} from './screen-review.ts';
import type {researchFor} from './ux-research.ts';

// Serialized alongside mountBoard. Only captured images are labelled as originals.
export function mountInventory(families:ComponentFamily[],input:ReviewInput,
  candidate:(sample:Observation)=>number,review:(index:number)=>void, research:ReturnType<typeof researchFor>){
  const get=(id:string)=>document.getElementById(id)!;
  const control=(id:string)=>get(id) as HTMLButtonElement;
  const text=(tag:string,value:string)=>{const node=document.createElement(tag);node.textContent=value;return node};
  const work=document.querySelector<HTMLElement>('.work')!,rail=document.querySelector<HTMLElement>('.rail')!;
  const browser=get('inventory'),nav=get('inventoryNav'),list=get('inventoryGrid');
  const search=get('inventorySearch') as HTMLInputElement;
  const source=get('inventorySource') as HTMLSelectElement;
  const dialog=get('inventoryDetail') as HTMLDialogElement;
  const select=get('inventorySample') as HTMLSelectElement;
  const screens=input.screens??['단일 화면'];
  let category='',selected='';
  const groups=new Map<string,ComponentFamily[]>();
  for(const family of families){
    const group=groups.get(family.category);
    if(group)group.push(family);
    else groups.set(family.category,[family]);
  }
  const scope=get('researchSource') as HTMLSelectElement;
  const criteria=get('researchList');
  function drawResearch(){
    const screen=research.cases[Number(scope.value)];
    criteria.replaceChildren();
    if(!screen.questions.length){
      criteria.append(text('p','현재 관찰값으로 연결할 질문이 없습니다. 과업과 상태를 직접 확인하세요.'));
      return;
    }
    for(const {topic,kinds} of screen.questions){
      const study=research.sources[topic]!;
      const section=document.createElement('section');
      const match=document.createElement('div');
      match.append(text('h2',study.question));
      const examples=document.createElement('div');
      for(const kind of kinds){
        const family=families.find(f=>f.kind===kind)!;
        const button=document.createElement('button');
        button.textContent=`${family.name} ${screen.observations[kind]}개 보기`;
        button.onclick=()=>{
          source.value=scope.value;search.value='';
          switchView('browse');
          filter(family.category,kind);
          list.querySelector('button')?.focus();
        };
        examples.append(button);
      }
      match.append(examples);
      const evidence=document.createElement('div');
      const link=document.createElement('a');
      link.href=study.url;link.target='_blank';link.rel='noopener noreferrer';
      link.textContent=`${study.kind} · ${study.title} ↗`;
      evidence.append(link,text('p',study.finding));
      for(const [label,value] of [['확인 방법',study.check],['적용 한계',study.limit]]){
        const p=document.createElement('p');
        p.append(text('strong',label),value);
        evidence.append(p);
      }
      section.append(match,evidence);criteria.append(section);
    }
  }
  function switchView(mode:'browse'|'review'|'research'){
    browser.hidden=mode!=='browse';work.hidden=rail.hidden=mode!=='review';
    get('research').hidden=mode!=='research';
    get('tokenPanel').hidden=mode==='research';
    for(const key of ['browse','review','research'])control(key+'Mode').setAttribute('aria-pressed',String(mode===key));
    if(mode==='browse'&&!list.childElementCount)draw();
    if(mode==='research')drawResearch();
    window.scrollTo(0,0);
  }
  function captured(example:Observation){
    if(example.source==='group')return input.groups[example.id].image;
    const template=get(`${example.source}-${example.id}`) as HTMLTemplateElement;
    return template.content.querySelector('img.captured')?.getAttribute('src');
  }
  function preview(area:HTMLElement,sample:Observation,name:string){
    const url=captured(sample);
    if(url){
      const img=new Image();img.src=url;img.alt=name+' 원본';img.loading='lazy';area.replaceChildren(img);
    }else area.replaceChildren(text('span','원본 이미지 미수집'));
    return !!url;
  }
  function show(family:ComponentFamily,samples:Observation[],first:Observation){
    get('inventoryTitle').textContent=family.name;
    get('inventoryType').textContent=family.category+' / '+family.kind;
    get('inventoryBasis').textContent=family.basis?`분류 근거 · ${family.basis}`:'';
    get('inventoryBasis').hidden=!family.basis;
    select.replaceChildren();
    samples.forEach((sample,i)=>select.add(new Option(`${i+1}. ${sample.label} · ${screens[sample.screen]} · ${sample.count}회`,String(i),false,sample===first)));
    select.hidden=samples.length===1;
    const display=()=>{
      const sample=samples[select.selectedIndex];
      preview(get('inventoryFull'),sample,family.name);
      const size=sample.box?` · ${sample.box[2]} × ${sample.box[3]}px`:'';
      get('inventoryMeta').textContent=`${screens[sample.screen]} · ${sample.label} · ${sample.count}회${size}`;
      const open=control('inventoryReview');
      const index=candidate(sample);open.hidden=index<0;
      open.onclick=()=>{dialog.close();switchView('review');review(index)};
      get('inventoryBoundary').textContent=index<0?'구성 목록에서만 관찰된 항목입니다. 공용 컴포넌트로 승인된 것은 아닙니다.':'연결된 후보에서 사용 위치와 동작 근거를 검토하세요.';
    };
    select.onchange=display;display();dialog.showModal();
  }
  function card(family:ComponentFamily,samples:Observation[]){
    const tile=get('inventoryCard') as HTMLTemplateElement;
    const box=tile.content.firstElementChild!.cloneNode(true) as HTMLButtonElement;
    const first=samples.find(s=>!!captured(s))??samples[0];
    const hasImage=preview(box.querySelector('.inventory-thumb')!,first,family.name);
    box.dataset.kind=family.kind;box.classList.toggle('pictured',hasImage);
    box.querySelector('strong')!.textContent=family.name;
    box.querySelector('small')!.textContent=`${samples.length}개 표본`;
    const variants=box.querySelector('.inventory-variants')!;
    const seen=new Set<string>();
    for(const {variant:code,label:name} of samples){
      if(seen.has(code))continue;
      seen.add(code);
      const tag=text('span',name);
      if(code!==name)tag.append(text('code',code));
      variants.append(tag);
    }
    if(family.basis){
      const basis=text('span',family.basis);
      basis.className='inventory-basis';
      box.append(basis);
    }
    box.onclick=()=>show(family,samples,first);return box;
  }
  const navigation=screens.map(()=>({included:0,excluded:0}));
  for(const group of input.groups){
    const counts=navigation[group.screen??0];
    if(group.interaction==='submenu')counts.included+=group.count;
    else if(group.kind==='navigation'||group.kind==='menu'&&group.links?.length)counts.excluded+=group.count;
  }
  function draw(){
    const q=search.value.trim().toLowerCase();
    const scope=source.value;
    const note=get('inventoryNavigation');
    const reasons=[];
    let included=0,excluded=0;
    for(const [index,counts] of navigation.entries()){
      if(scope&&index!==Number(scope))continue;
      included+=counts.included;excluded+=counts.excluded;
    }
    if(included)reasons.push(`${included}곳 포함: 하위 링크 목록과 연결된 펼침 제어가 있습니다. 실제 여닫기와 초점 이동은 별도 확인이 필요합니다.`);
    if(excluded)reasons.push(`${excluded}곳 제외: 하위 목록을 여닫는 구조가 확인되지 않아 링크와 버튼을 각각 기록했습니다.`);
    note.hidden=!reasons.length;
    note.textContent=`내비게이션 · Navigation — ${reasons.join(' ')}`;
    list.replaceChildren();
    let total=0,observations=0;
    for(const [group,items] of groups){
      const section=document.createElement('section');
      const grid=document.createElement('div');grid.className='inventory-cards';
      for(const item of items){
        const match=!q||`${item.name} ${item.kind} ${group}`.toLowerCase().includes(q);
        const samples=item.examples.filter(s=>(!scope||s.screen===Number(scope))&&
          (match||`${s.label} ${s.variant} ${screens[s.screen]}`.toLowerCase().includes(q)));
        const button=nav.querySelector<HTMLButtonElement>(`[data-kind="${item.kind}"]`)!;
        button.hidden=!samples.length;button.setAttribute('aria-pressed',String(selected===item.kind));
        button.querySelector('b')!.textContent=String(samples.length);
        if(!samples.length||category&&category!==group||selected&&selected!==item.kind)continue;
        grid.append(card(item,samples));total++;observations+=samples.length;
      }
      const branch=nav.querySelector<HTMLElement>(`[data-section="${group}"]`)!;
      const visible=branch.querySelectorAll('button[data-kind]:not([hidden])').length;
      branch.hidden=!visible;branch.querySelector('strong b')!.textContent=String(visible);
      branch.querySelector('button')!.setAttribute('aria-pressed',String(!selected&&category===group));
      if(!grid.childElementCount)continue;
      const title=text('h2',group);title.append(text('small',String(grid.childElementCount)));
      section.append(title,grid);list.append(section);
    }
    get('inventoryAll').setAttribute('aria-pressed',String(!category&&!selected));
    get('inventoryCount').textContent=`${total}개 구성 · ${observations}개 표본`;
    get('inventoryEmpty').hidden=total!==0;
  }
  function filter(group='',kind=''){
    category=group;selected=kind;draw();window.scrollTo(0,0);
  }
  get('inventoryAll').onclick=()=>{source.value=search.value='';filter()};
  for(const [group,items] of groups){
    const branch=document.createElement('div');branch.dataset.section=group;
    const label=text('strong',group);label.append(text('b',String(items.length)));
    const all=text('button',group+' 전체');all.onclick=()=>filter(group);branch.append(label,all);
    for(const family of items){
      const button=document.createElement('button');button.dataset.kind=family.kind;
      button.append(text('span',family.name),text('b',String(family.examples.length)));
      button.onclick=()=>filter(group,family.kind);branch.append(button);
    }
    nav.append(branch);
  }
  screens.forEach((screen,i)=>source.add(new Option(screen,String(i))));source.hidden=screens.length<2;
  source.onchange=()=>filter();search.oninput=()=>{category=selected='';draw()};
  control('inventoryClose').onclick=()=>dialog.close();
  screens.forEach((name,i)=>scope.add(new Option(name,String(i))));
  scope.hidden=screens.length<2;
  scope.onchange=drawResearch;
  const enabled=research.cases.some(c=>c.questions.length);
  control('researchMode').hidden=!enabled;
  control('researchMode').onclick=()=>{
    if(!browser.hidden&&source.value)scope.value=source.value;
    switchView('research');
  };
  control('reviewMode').onclick=()=>switchView('review');
  control('browseMode').onclick=()=>switchView('browse');
  control('browseMode').disabled=!families.length;
  switchView(enabled&&location.hash==='#research'?'research':families.length&&location.hash!=='#review'?'browse':'review');
}
