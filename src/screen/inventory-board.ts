import type {ComponentFamily,Observation} from './screen-inventory.ts';
import type {createReview,ReviewInput} from './screen-review.ts';
import type {mountTransitionProof} from './transition-proof.ts';
import type {researchFor} from './ux-research.ts';

// Serialized alongside mountBoard. Only captured images are labelled as originals.
export function mountInventory(families:ComponentFamily[],input:ReviewInput,
  model:ReturnType<typeof createReview>,review:(id:number,part:number)=>void,research:ReturnType<typeof researchFor>,
  mountExample:((root:HTMLElement,kind:string)=>void)|null,proof:ReturnType<typeof mountTransitionProof>){
  const get=(id:string)=>document.getElementById(id)!;
  const control=(id:string)=>get(id) as HTMLButtonElement;
  const text=(tag:string,value:string)=>{const node=document.createElement(tag);node.textContent=value;return node};
  const work=document.querySelector<HTMLElement>('.work')!,rail=document.querySelector<HTMLElement>('.rail')!;
  const browser=get('inventory'),nav=get('inventoryNav'),list=get('inventoryGrid');
  const search=get('inventorySearch') as HTMLInputElement;
  const source=get('inventorySource') as HTMLSelectElement;
  const dialog=get('inventoryDetail') as HTMLDialogElement;
  const select=get('inventorySample') as HTMLSelectElement;
  const picker=get('samplePicker');
  const examples=get('inventoryScreens');
  const displayKind=(kind:string)=>kind==='cardCheckbox' || kind==='cardRadio'
    ? kind[0].toUpperCase()+kind.slice(1) : kind;
  const previous=control('previousSample'),next=control('nextSample');
  const kinds=get('inventoryKinds'),note=get('inventoryNavigation');
  const categoryButtons=new Map<string,HTMLButtonElement>();
  const kindButtons=new Map<string,HTMLButtonElement>();
  const screens=input.screens??['단일 화면'];
  const inputChecks=document.getElementById('inputChecks') as HTMLDetailsElement | null;
  if(inputChecks){
    const link=document.createElement('a');
    link.href='#inputChecks';
    link.textContent='자동 입력 검증 ↓';
    get('seeOriginals').before(link);
    link.onclick=()=>{inputChecks.open=true};
  }
  for(const placeholder of inputChecks?.querySelectorAll<HTMLElement>('[data-capture]')??[]){
    const template=document.getElementById(placeholder.dataset.capture!) as HTMLTemplateElement | null;
    const src=template?.content.querySelector('img.captured')?.getAttribute('src');
    if(!src){placeholder.textContent='원본 이미지 미수집';continue}
    const image=new Image();
    image.loading='lazy';image.alt='';image.src=src;
    placeholder.replaceChildren(image);
  }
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
    for(const {topic,kinds,regions} of screen.questions){
      const study=research.sources[topic]!;
      const section=document.createElement('section');
      const match=document.createElement('div');
      match.append(text('h2',study.question));
      const examples=document.createElement('div');
      for(const id of regions??[]){
        const item=regionOption(id)!.closest('li')!;
        const link=document.createElement('a');
        link.href=`#region-${id}`;
        link.className='research-region';
        const name=item.querySelector('b')!.textContent!;
        link.textContent=name.endsWith('곳') ? `${name} 보기` : `${name} 위치 보기`;
        link.onclick=()=>{if (link.hash===location.hash)openRegion()};
        examples.append(link);
      }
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
    if(survey){
      if(mode==='browse')get('inventoryContext').prepend(survey);
      else get('research').before(survey);
    }
    for(const key of ['browse','review','research'])control(key+'Mode').setAttribute('aria-pressed',String(mode===key));
    if(mode==='browse'&&!list.childElementCount)draw();
    else if(mode==='browse')drawEvidence();
    if(mode==='research')drawResearch();
    window.scrollTo(0,0);
  }
  function captured(example:Pick<Observation,'source'|'id'> | {source:'domain';id:number}){
    if(example.source==='group')return input.groups[example.id].image;
    const template=get(`${example.source}-${example.id}`) as HTMLTemplateElement;
    return template.content.querySelector('img.captured')?.getAttribute('src');
  }
  const discovery = document.getElementById('discovery') as HTMLDetailsElement | null;
  function regionOption(id:number){
    return discovery?.querySelector<HTMLOptionElement>(`option[value="${id}"]`);
  }
  function openRegion(){
    const match=/^#region-([1-9]\d*)$/.exec(location.hash);
    if(!match||!discovery)return false;
    const option=regionOption(Number(match[1]));
    if(!option)return false;
    const item=option.closest('li')!;
    source.value=item.dataset.screen!;
    search.value=item.querySelector('b')!.textContent!;
    discovery.open=true;
    switchView('browse');
    filter();
    const field=item.querySelector('select')!;
    if(!option.selected){
      option.selected=true;
      field.dispatchEvent(new Event('change'));
    }
    (field.hidden?item.querySelector('a')!:field).focus({preventScroll:true});
    item.scrollIntoView({block:'start'});
    return true;
  }
  function bindLocations(item:HTMLElement,options:HTMLSelectElement){
    const area=item.querySelector('.relation-images')!;
    const pin=item.querySelector<HTMLButtonElement>('.pin-location');
    const link=item.querySelector('a')!;
    link.onclick=()=>{if (link.hash===location.hash)openRegion()};
    const screen=Number(item.dataset.screen);
    let fixed:HTMLOptionElement|undefined;
    function sample(option:HTMLOptionElement){
      const name=input.screens?.[screen];
      return {option,position:`${name ? name+' · ' : ''}화면 ${screen+1} · 영역 ${option.value}`,
        refs:option.dataset.images!.split(','),labels:option.dataset.labels!.split(',')};
    }
    function put({option,position,refs,labels}:ReturnType<typeof sample>,i:number){
      const label=i<0?'같은 날짜 칸':labels[i];
      const ref=i<0?option.dataset.day:refs[i];
      if(!ref){
        area.append(text('small',i<0?'날짜 칸 미표시':!label?'연결 없음':`${label} · 원본 이미지 미수집`));
        return;
      }
      const [source,id]=ref.split('-');
      const url=captured({source:source as Observation['source']|'domain',id:Number(id)})!;
      const photo=new Image();
      const zoom=document.createElement('button');
      zoom.type='button';zoom.setAttribute('aria-haspopup','dialog');
      photo.loading='lazy';photo.alt=`${position} ${label} 원본`;photo.src=url;
      zoom.append(photo,text('span',`${label} 확대`));
      zoom.onclick=()=>{
        get('inventoryTitle').textContent=item.querySelector('b')!.textContent!;
        get('inventoryType').textContent=`${screens[screen]} / ${position} · ${label}`;
        get('inventoryMeta').textContent=i<0?'맥락을 확인하는 원본입니다. 관찰 위치에는 포함하지 않습니다.':option.dataset.meta!;
        get('inventoryBasis').hidden=true;
        get('inventoryBoundary').textContent=Array.from(item.querySelectorAll('p'),p=>p.textContent).join(' ');
        examples.hidden=picker.hidden=control('inventoryReview').hidden=true;
        const full=get('inventoryFull');
        const original=new Image();
        original.alt=photo.alt;
        original.className=i<0?'relation-detail day-cell':'relation-detail';
        const size=(width:number)=>{ original.style.width=`${Math.max(width,Math.min(480,width*3))}px`; };
        // Keyboard activation may precede loading the lazy thumbnail.
        if(photo.naturalWidth)size(photo.naturalWidth);
        else original.onload=()=>size(original.naturalWidth);
        original.src=url;
        full.replaceChildren(original);
        dialog.showModal();
        full.scrollTo(0,0);
      };
      area.append(zoom);
    }
    function show(){
      const active=options.selectedOptions[0];
      const current=sample(active);
      const other=fixed&&fixed!==active?sample(fixed):undefined;
      const day=active.dataset.day||other?.option.dataset.day;
      link.textContent=current.position;
      link.href=`#region-${active.value}`;
      item.querySelector('small')!.textContent=fixed===active
        ? `${active.index+1}번째 위치 고정 · 비교할 다른 위치를 선택하세요.` : active.dataset.meta!;
      if(pin){
        pin.hidden=!fixed&&!day&&!current.refs.some(Boolean);
        pin.textContent=fixed?'고정 해제':'위치 고정';
      }
      area.replaceChildren();
      area.classList.toggle('with-day',!!day&&!other);
      area.classList.toggle('comparing',!!other);
      area.classList.toggle('wide',active.hasAttribute('data-wide') || !!other?.option.hasAttribute('data-wide'));
      if(!other && !day && !current.refs.some(Boolean)){
        const note=text('small',item.hasAttribute('data-structure-only')
          ? '개인정보 보호를 위해 구조만 기록했습니다. 원본에서 표시한 위치를 확인하세요.'
          : '원본 이미지 미수집 · 원본에서 표시한 위치를 확인하세요.');
        note.className='missing-crops';
        area.append(note);
        return;
      }
      if(other){
        area.append(text('span',`고정 ${other.option.index+1} · 영역 ${other.option.value}`),
          text('span',`선택 ${active.index+1} · 영역 ${active.value}`));
      }
      // Keep corresponding crops on the same row, even if only one has context.
      const length=Math.max(other?.refs.length??0,current.refs.length);
      for(let i=day?-1:0;i<length;i++){
        if(other)put(other,i);
        put(current,i);
      }
    }
    if(pin)pin.onclick=()=>{
      fixed=fixed?undefined:options.selectedOptions[0];
      show();
      if(fixed||pin.hidden)options.focus();
    };
    options.onchange=show;
    show();
  }
  function drawDiscovery(q:string,scope:string){
    if(!discovery)return 0;
    let groups=0,locations=0,available=0;
    for(const item of discovery.querySelectorAll<HTMLElement>('li[data-screen]')){
      const field=item.querySelector('select')!;
      const screen=screens[Number(item.dataset.screen)];
      const inScope=!scope||item.dataset.screen===scope;
      if(inScope)available+=field.options.length;
      item.hidden=!!category||!inScope||
        !!q&&!`${screen} ${item.querySelector('.relation-question')!.textContent}`.toLowerCase().includes(q);
      if(item.hidden)continue;
      groups++;locations+=field.options.length;
      if(discovery.open&&!field.onchange)bindLocations(item,field);
    }
    discovery.hidden=!groups;
    const limited=locations<available;
    discovery.querySelector('summary span')!.textContent=limited
      ? `검색 결과 · 질문 묶음 ${groups}개 · ${available}곳 중 ${locations}곳`
      : `질문 묶음 ${groups}개 · 위치 ${locations}곳`;
    control('resetDiscovery').hidden=!limited;
    return locations;
  }
  if(discovery){
    discovery.ontoggle=()=>drawDiscovery(search.value.trim().toLowerCase(),source.value);
    control('resetDiscovery').onclick=()=>{
      search.value='';
      draw();
      discovery.querySelector('summary')!.focus();
    };
  }
  function preview(area:HTMLElement,sample:Observation,name:string){
    const url=captured(sample);
    if(url){
      const img=new Image();
      img.src=url;
      img.alt=name+' 원본';
      if(area.id!=='inventoryFull')img.loading='lazy';
      area.replaceChildren(img);
    }else{
      const box=sample.box;
      area.replaceChildren(text('span','원본 이미지 미수집'));
      if(box)area.append(text('span',`x ${box[0]}, y ${box[1]}`));
    }
  }
  function candidate(sample:Observation){
    if(sample.source==='piece')return -1;
    for(const row of model.rows)for(const id of row.sources){
      const item=model.candidates[id];
      if(sample.source==='group'?item.groups.includes(sample.id):!item.groups.length&&item.variants.includes(sample.id))return id;
    }
    return -1;
  }
  function show(family:ComponentFamily,samples:Observation[],first:Observation){
    get('inventoryTitle').textContent=family.name;
    get('inventoryType').textContent=family.category+' / '+displayKind(family.kind);
    get('inventoryBasis').textContent=family.basis?`분류 근거 · ${family.basis}`:'';
    get('inventoryBasis').hidden=!family.basis;
    select.replaceChildren();
    samples.forEach((sample,i)=>select.add(new Option(`${i+1}. ${sample.label} · ${screens[sample.screen]} · ${sample.count}회`,String(i),false,sample===first)));
    picker.hidden=samples.length===1;
    examples.replaceChildren();
    const byScreen=new Map<number,number>();
    if (input.screens) for (const [i,sample] of samples.entries()) {
      const prior=byScreen.get(sample.screen);
      if (prior===undefined || (!captured(samples[prior]) && captured(sample))) byScreen.set(sample.screen,i);
    }
    examples.hidden=byScreen.size<2;
    if (!examples.hidden) get('inventoryType').append(` · 사용 화면 ${byScreen.size}곳`);
    if (!examples.hidden) for (const [screen,i] of byScreen) {
      const pick=document.createElement('button');
      pick.dataset.screen=String(screen);
      const thumb=document.createElement('span');
      preview(thumb,samples[i],family.name);
      pick.append(thumb,text('b',screens[screen]));
      pick.onclick=()=>{select.selectedIndex=i;display()};
      examples.append(pick);
    }
    const display=()=>{
      previous.disabled=select.selectedIndex===0;
      next.disabled=select.selectedIndex===samples.length-1;
      const sample=samples[select.selectedIndex];
      for (const pick of examples.querySelectorAll('button'))
        pick.setAttribute('aria-pressed',String(pick.dataset.screen===String(sample.screen)));
      const full=get('inventoryFull');
      preview(full,sample,family.name);
      full.scrollTo(0,0);
      const size=sample.box?` · ${sample.box[2]} × ${sample.box[3]}px`:'';
      get('inventoryMeta').textContent=`${screens[sample.screen]} · ${sample.label} · ${sample.count}회${size}`;
      const open=control('inventoryReview');
      const id=candidate(sample);
      open.hidden=id<0;
      open.onclick=()=>{dialog.close();switchView('review');review(id,sample.id)};
      get('inventoryBoundary').textContent=id<0?'화면에서 관찰한 모습입니다. 사진만으로 원본의 동작이나 공용 구현 여부를 판단하지 않습니다.':'이 표본을 사용한 위치와 동작 기록을 확인할 수 있습니다.';
    };
    previous.onclick=()=>{select.selectedIndex--;display();if(previous.disabled)select.focus()};
    next.onclick=()=>{select.selectedIndex++;display();if(next.disabled)select.focus()};
    select.onchange=display;
    display();
    dialog.showModal();
  }
  function card(family:ComponentFamily,samples:Observation[]){
    const tile=get('inventoryCard') as HTMLTemplateElement;
    const box=tile.content.firstElementChild!.cloneNode(true) as HTMLButtonElement;
    const first=samples.find(s=>!!captured(s))??samples[0];
    preview(box.querySelector('.inventory-thumb')!,first,family.name);
    box.dataset.kind=family.kind;
    box.querySelector('strong')!.textContent=family.name;
    const variants=new Set<string>();
    let count=0;
    for(const sample of samples){
      variants.add(sample.label);
      count+=sample.count;
    }
    const code=displayKind(family.kind);
    box.querySelector('.inventory-variants')!.textContent=[code!==family.kind ? code : '',...variants].filter(Boolean).join(' · ');
    const uses=input.screens ? new Set(samples.map(s=>s.screen)).size : 1;
    const origin=uses>1 ? `사용 화면 ${uses}곳` : input.screens ? screens[first.screen] : '화면 1';
    const size=first.box && uses===1 ? ` · ${first.box[2]} × ${first.box[3]}px` : '';
    box.querySelector('.inventory-basis')!.textContent=family.basis ?? '';
    const summary=samples.length>1 ? `전체 표본 ${samples.length}개 · ${count}회 관찰` : `${count}회 관찰`;
    box.querySelector('small')!.textContent=`${origin}${size} · ${summary}`;
    box.title=`${family.name} 원본과 출처 보기`;
    box.onclick=()=>show(family,samples,first);return box;
  }
  const panel=get('componentPanel'),menu=get('componentList'),sheet=get('componentSheet');
  const choices=get('componentSelect') as HTMLSelectElement;
  const templates=Array.from(document.querySelectorAll<HTMLTemplateElement>('template[data-component]'));
  let active='',drawEvidence=()=>{};
  function present(visible:Map<string,Observation[]>, q:string, scope:string){
    // A proposed composition is not another captured piece or an approval vote.
    let proposals=0;
    const items=templates.filter(t=>{
      const {screen,title,label}=t.dataset;
      if(screen===undefined)return visible.has(t.dataset.component!);
      if(selected || category && category!=='데이터 입력' || scope && scope!==screen)return false;
      if(q && !`${title} ${label} ${screens[Number(screen)]} 데이터 입력 자동 설계안`.toLowerCase().includes(q))return false;
      proposals++;
      return true;
    });
    panel.hidden=get('seeOriginals').hidden=get('observations').hidden=!items.length;
    get('inventoryTitleMain').textContent=items.length?'컴포넌트':'원본 표본';
    menu.replaceChildren();choices.replaceChildren();
    if(!items.length){sheet.replaceChildren();drawEvidence=()=>{};return 0}
    function select(template:HTMLTemplateElement){
      const kind=template.dataset.component!;
      const screen=template.dataset.screen;
      choices.value=active=kind;
      for(const item of menu.querySelectorAll('button'))item.setAttribute('aria-pressed',String(item.value===kind));
      get('componentTitle').textContent=template.dataset.title!;
      const open=control('componentSamples');
      if(sheet.dataset.kind!==kind||!sheet.childElementCount){
        sheet.dataset.kind=kind;
        sheet.replaceChildren(template.content.cloneNode(true));
        mountExample!(sheet,kind);
      }
      if(screen!==undefined){
        get('componentCaption').textContent=`${template.dataset.label} · ${screens[Number(screen)]}`;
        open.removeAttribute('aria-haspopup');
        open.textContent='검증 원본 보기';
        open.onclick=()=>{
          const hash=`#input-effects-${screen}`;
          if(location.hash===hash)openInventoryLink();
          else location.hash=hash;
        };
        const evidence=sheet.querySelector('.composition-evidence');
        if(evidence)get('componentEvidence').replaceChildren(evidence);
        drawEvidence=()=>{};
      }else{
        const family=families.find(f=>f.kind===kind)!;
        const samples=visible.get(kind)!;
        const shot=samples.find(s=>captured(s))??samples[0];
        get('componentCaption').textContent=`${family.name} · 구현 예시`;
        open.setAttribute('aria-haspopup','dialog');
        open.textContent=`원본 보기 · ${new Set(samples.map(s=>s.screen)).size}곳`;
        open.onclick=()=>show(family,samples,shot);
        drawEvidence=()=>evidenceFor(family,samples);
        drawEvidence();
      }
    }
    const skip=document.createElement('a');
    skip.href='#componentSheet';
    skip.textContent='선택한 컴포넌트로 건너뛰기';
    menu.append(skip);
    items.forEach(t=>{
      const id=t.dataset.component!, label=t.dataset.title!;
      const b=document.createElement('button');
      b.setAttribute('aria-controls',sheet.id);
      b.value=id;b.textContent=label;
      if(t.dataset.screen!==undefined)b.append(text('small','자동 설계'));
      b.onclick=event=>{
        select(t);
        if(event.detail===0)sheet.focus({preventScroll:true});
        panel.scrollIntoView({block:'start'});
      };
      menu.append(b);choices.add(new Option(t.dataset.screen!==undefined?`${label} · 자동 설계`:label,id));
    });
    choices.onchange=()=>select(items[choices.selectedIndex]);
    select(items.find(t=>t.dataset.component===active)??items[0]);
    return proposals;
  }
  function evidenceFor(family:ComponentFamily,samples:Observation[]){
    const area=get('componentEvidence');
    const uses=new Map<number,Observation>();
    for(const sample of samples){
      const old=uses.get(sample.screen);
      if(!old||(!captured(old)&&captured(sample)))uses.set(sample.screen,sample);
    }
    const captures=document.createElement('div');
    captures.className='component-captures';
    for(const sample of uses.values()){
      const view=document.createElement('button');
      const picture=document.createElement('span');
      preview(picture,sample,family.name);
      view.append(picture,text('b',screens[sample.screen]));
      view.onclick=()=>show(family,samples,sample);
      captures.append(view);
    }
    const total=samples.reduce((n,s)=>n+s.count,0);
    area.replaceChildren(text('h3',`사용 근거 · ${uses.size}곳에서 ${total}회 관찰`));
    if(inputChecks && samples.some(sample=>sample.variant==='linked')){
      const related=Array.from(inputChecks.querySelectorAll<HTMLElement>(`[data-input-kind="${family.kind}"]`))
        .filter(item=>item.dataset.inputStatus!=='limit' &&
          samples.some(sample=>sample.screen===Number(item.closest<HTMLElement>('[data-input-screen]')?.dataset.inputScreen)));
      const checked=related.filter(item=>item.dataset.inputStatus==='verified');
      const selected=checked[0]??related[0];
      if(selected){
        const link=document.createElement('a');
        link.href=`#${selected.id}`;
        link.textContent=`자동 입력 검증 · 조작 검증 ${checked.length}건 / 미확인 ${related.length-checked.length}건 보기`;
        link.onclick=()=>{
          inputChecks.open=true;
          selected.closest<HTMLDetailsElement>('.input-check-screen')!.open=true;
        };
        area.append(link);
      }
    }
    const variants=new Set(samples.filter(s=>s.source==='variant').map(s=>s.id));
    const groups=new Set(samples.filter(s=>s.source==='group').map(s=>s.id));
    // A card is a captured piece. Link a parent task only when this exact input
    // occupies the observed card box on the same screen, not merely the same role.
    const positions=new Set(samples.filter(s=>s.source==='piece'&&s.box).map(s=>`${s.screen}:${s.box}`));
    if(positions.size&&['cardCheckbox','cardRadio'].includes(family.kind)){
      input.groups.forEach((group,index)=>{
        if(!group.behavior||!group.box||!group.partBoxes)return;
        const [x,y]=group.box;
        if(group.parts.some((part,i)=>{
          const box=group.partBoxes![i];
          if(!box||get(`variant-${part}`).dataset.choice!==displayKind(family.kind))return false;
          return positions.has(`${group.screen??0}:${[x+box[0],y+box[1],box[2],box[3]]}`);
        })) groups.add(index);
      });
    }
    for(const row of model.rows){
      if(!row.story&&!row.sources.some(id=>model.candidates[id].guardrail?.evidence.length))continue;
      let noted=false;
      for(const id of row.sources){
        const c=model.candidates[id];
        const matched=c.groups.length?c.groups.some(g=>groups.has(g)):c.variants.some(v=>variants.has(v));
        if(!matched)continue;
        if(row.story&&!noted){
          area.append(text('p',`${row.title} · ${row.story.rule} — ${row.story.reason}`));
          noted=true;
        }
        const records=c.guardrail?.evidence??[];
        const linked=new Set(c.groups.length?c.groups.filter(g=>groups.has(g)).map(g=>input.groups[g].screen??0)
          : c.variants.filter(id=>variants.has(id)).map(id=>input.variantScreens?.[id]??0));
        for(const screen of linked){
          const record=records.find(r=>r.source===input.captureSources?.[screen]);
          if(!record)continue;
          const action=document.createElement('button');
          proof.bind(action,records,c.title,record.source);
          const line=text('div',`${c.groups.length?'관련 과업':'입력 동작'} · ${record.flow}`);
          line.className='component-record';
          line.append(action);area.append(line);
          if(record.existing)area.append(text('p',record.existing.reference));
        }
      }
    }
    area.append(captures);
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
    const locations=drawDiscovery(q,scope);
    const reasons=[];
    let included=0,excluded=0;
    for(const [index,counts] of navigation.entries()){
      if(scope&&index!==Number(scope))continue;
      included+=counts.included;excluded+=counts.excluded;
    }
    if(included)reasons.push(`${included}곳 포함: 하위 링크 목록과 연결된 펼침 제어가 있습니다. 실제 여닫기와 초점 이동은 별도 확인이 필요합니다.`);
    if(excluded)reasons.push(`${excluded}곳 제외: 하위 목록을 여닫는 구조가 확인되지 않아 링크와 버튼을 각각 기록했습니다.`);
    note.hidden=!reasons.length||!!q&&!`내비게이션 navigation ${reasons.join(' ')}`.includes(q);
    note.textContent=`내비게이션 · Navigation — ${reasons.join(' ')}`;
    list.replaceChildren();
    let total=0,observations=0,available=0;
    const displayed=new Map<string,Observation[]>();
    kinds.hidden=true;
    for(const [group,items] of groups){
      const grid=document.createElement('div');
      grid.className='inventory-cards';
      let visible=0;
      for(const item of items){
        const code=templates.find(t=>t.dataset.component===item.kind)?.dataset.title??'';
        const match=!q||`${item.name} ${item.kind} ${code} ${group}`.toLowerCase().includes(q);
        const samples=!scope&&match ? item.examples : item.examples.filter(s=>(!scope||s.screen===Number(scope))&&
          (match||`${s.label} ${s.variant} ${screens[s.screen]}`.toLowerCase().includes(q)));
        const button=kindButtons.get(item.kind)!;
        button.hidden=category!==group || !samples.length;
        button.setAttribute('aria-pressed',String(selected===item.kind));
        if(!samples.length)continue;
        visible++;
        if(category&&category!==group||selected&&selected!==item.kind)continue;
        grid.append(card(item,samples));
        displayed.set(item.kind,samples);
        total++;
        observations+=samples.length;
      }
      available+=visible;
      const tab=categoryButtons.get(group)!;
      tab.hidden=!visible;
      tab.querySelector('b')!.textContent=String(visible);
      tab.setAttribute('aria-pressed',String(category===group));
      if(category===group && visible>1)kinds.hidden=false;
      if(!grid.childElementCount)continue;
      const section=document.createElement('section');
      const head=document.createElement('div');
      head.className='inventory-columns';
      const title=text('h2',group);
      title.append(text('small',String(grid.childElementCount)));
      head.append(title,text('span','원본 표본'),text('span','분류 근거와 출처'));
      section.append(head);
      if(group==='내비게이션')section.append(note);
      section.append(grid);
      list.append(section);
    }
    if(!list.contains(note)){
      note.hidden ||= !!category && category!=='내비게이션';
      list.after(note);
    }
    const proposals=present(displayed,q,scope);
    get('inventoryAll').setAttribute('aria-pressed',String(!category));
    get('inventoryAll').querySelector('b')!.textContent=String(available);
    get('inventoryCount').textContent=total||!locations
      ? `구성 ${total}종 · 표본 ${observations}개`
      : `원본에서 확인할 관계 ${locations}곳`;
    if(proposals)get('inventoryCount').append(` · 자동 설계안 ${proposals}개`);
    get('inventoryEmpty').hidden=!!(total||locations||proposals);
    if(discovery&&q&&locations&&!total)discovery.open=true;
  }
  function filter(group='',kind=''){
    category=group;selected=kind;draw();window.scrollTo(0,0);
  }
  get('inventoryAll').onclick=()=>{source.value=search.value='';filter()};
  for(const [group,items] of groups){
    const tab=document.createElement('button');
    tab.append(group,' ',text('b',String(items.length)));
    tab.onclick=()=>filter(category===group&&!selected ? '' : group);
    categoryButtons.set(group,tab);
    nav.append(tab);
    for(const family of items){
      const button=document.createElement('button');
      button.textContent=family.name;
      button.onclick=()=>filter(group,selected===family.kind ? '' : family.kind);
      kindButtons.set(family.kind,button);
      kinds.append(button);
    }
  }
  nav.hidden=!families.length;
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
  const canBrowse = !!families.length || !!get('discovery') || !!inputChecks;
  const survey = document.getElementById('survey');
  if(survey){
    const incomplete=survey.querySelector<HTMLInputElement>('#onlyIncomplete');
    if(incomplete)incomplete.onchange=()=>{
      const attr=incomplete.dataset.limited ? 'data-limited' : 'data-incomplete';
      for(const row of survey.querySelectorAll('li'))row.hidden=incomplete.checked && !row.hasAttribute(attr);
      survey.querySelector('ol')!.scrollTop=0;
    };
    for(const link of survey.querySelectorAll<HTMLButtonElement>('button[data-screen]')){
      link.disabled=!canBrowse;
      link.onclick=()=>{
        source.value=link.dataset.screen!;
        search.value='';
        switchView('browse');
        filter();
        const active=source.hidden?search:source;
        active.focus({preventScroll:true});
        active.scrollIntoView({block:'nearest'});
      };
    }
  }
  control('browseMode').disabled=!canBrowse;
  function openInventoryLink(){
    if (openRegion()) return true;
    if(inputChecks && (location.hash==='#inputChecks'||/^#input-(?:check-screen-\d+-result-\d+|effects-\d+(?:-\d+)?)$/.test(location.hash))){
      switchView('browse');
      inputChecks.open=true;
      const entry=get(location.hash.slice(1))??inputChecks;
      const group=entry.closest<HTMLDetailsElement>('.input-check-screen');
      if(group)group.open=true;
      entry.scrollIntoView({block:'center'});
      return true;
    }
    const role=location.hash.match(/^#component-([a-zA-Z][a-zA-Z0-9]*)$/)?.[1];
    if(role&&templates.some(t=>t.dataset.component===role)){
      source.value=search.value='';active=role;
      switchView('browse');filter();
      panel.scrollIntoView({block:'start'});
      return true;
    }
    if(location.hash==='#observations'){
      switchView('browse');
      (panel.hidden?get('inventoryTitleMain'):get('observations')).scrollIntoView();
      return true;
    }
    const kind=location.hash.match(/^#kind-([a-zA-Z][a-zA-Z0-9]*)$/)?.[1];
    const family=kind && families.find(f=>f.kind===kind);
    if (!family && location.hash!=='#choices') return false;
    source.value='';
    search.value=family ? '' : '카드형';
    switchView('browse');
    filter(family ? family.category : '',family ? family.kind : '');
    if (family) list.querySelector<HTMLButtonElement>('.inventory-card')?.click();
    return true;
  }
  if(!openInventoryLink())
    switchView(enabled&&location.hash==='#research'?'research':canBrowse&&location.hash!=='#review'?'browse':'review');
  window.addEventListener('hashchange',()=>{
    if(dialog.open)dialog.close();
    if(location.hash==='#research'&&enabled)switchView('research');
    else if(location.hash==='#review')switchView('review');
    else openInventoryLink();
  });
}
