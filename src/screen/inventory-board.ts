import type {ComponentFamily,Observation} from './screen-inventory.ts';
import type {ReviewInput} from './screen-review.ts';

// Serialized alongside mountBoard. Only captured images are labelled as originals.
export function mountInventory(families:ComponentFamily[],input:ReviewInput,
  candidate:(sample:Observation)=>number,review:(index:number)=>void){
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
  function switchView(browse:boolean){
    browser.hidden=!browse;work.hidden=rail.hidden=browse;
    control('browseMode').setAttribute('aria-pressed',String(browse));
    control('reviewMode').setAttribute('aria-pressed',String(!browse));
    if(browse&&!list.childElementCount)draw();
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
      open.onclick=()=>{dialog.close();switchView(false);review(index)};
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
    box.onclick=()=>show(family,samples,first);return box;
  }
  function draw(){
    const q=search.value.trim().toLowerCase();
    const scope=source.value;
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
  control('reviewMode').onclick=()=>switchView(false);control('browseMode').onclick=()=>switchView(true);
  control('browseMode').disabled=!families.length;
  switchView(!!families.length&&location.hash!=='#review');
}
