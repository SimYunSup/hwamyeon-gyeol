import {collectButtons,sampleButton,type Specimen} from './button-specimen.ts';
import {buttonSizes,type Size} from '../system/index.ts';

const sizes:Record<Size,number>={xs:24,sm:32,md:40,lg:48,xl:56};

class ButtonGallery extends HTMLElement {
  private inventory=document.createElement('div');
  private groups=document.createElement('div');
  private size:Size='md';
  private frames:HTMLIFrameElement[]=[];
  private watch=new MutationObserver(()=>this.schedule());
  private resize=new ResizeObserver(()=>this.schedule());
  private pending=0;
  private slotElement:HTMLSlotElement;
  private sources=new Map<string,Specimen>();
  private owners=new Map<string,string>();

  constructor(){
    super();
    const root=this.attachShadow({mode:'open'});
    root.innerHTML='<slot name="inventory"></slot><div part="live"><strong>직접 조작</strong><slot></slot></div>';
    this.slotElement=root.querySelector('slot:not([name])')!;
    this.slotElement.onslotchange=this.schedule;
    this.inventory.slot='inventory';
    this.inventory.className='bg-inventory';
    const info=document.createElement('p');
    info.textContent='같은 역할의 버튼을 한 규격으로 맞췄습니다. 예시를 누르면 해당 화면의 버튼으로 이동합니다.';
    const picker=document.createElement('div');
    picker.className='bg-picker';
    picker.setAttribute('role','group');
    picker.setAttribute('aria-label','버튼 높이');
    for(const size of buttonSizes){
      const option=document.createElement('button');
      option.type='button';
      option.dataset.size=size;
      option.ariaPressed=String(size===this.size);
      const height=document.createElement('span');
      height.textContent=`${sizes[size]}px`;
      option.append(size,height);
      option.onclick=()=>{
        this.size=size;
        for(const el of picker.children)el.ariaPressed=String(el===option);
        this.applySize();
      };
      picker.append(option);
    }
    this.groups.setAttribute('aria-live','polite');
    this.groups.textContent='미리보기에서 버튼을 찾고 있습니다.';
    this.inventory.append(picker,info,this.groups);
  }

  connectedCallback(){
    this.prepend(this.inventory);
    this.owners.clear();
    for(const spec of document.querySelectorAll<HTMLElement>('.spec:is(#link,#mapMarker,#disclosure,#listItem,#scheduleItem,#calendarDay)')){
      for(const tag of spec.querySelectorAll('.spec-view > :not(gyol-example)')){
        if(tag.localName.includes('-'))this.owners.set(tag.localName,spec.id);
      }
    }
    this.frames=[...document.querySelectorAll<HTMLIFrameElement>('.spec[data-preview] iframe.screen-frame')];
    for(const frame of this.frames){
      frame.addEventListener('load',this.schedule);
      this.resize.observe(frame);
    }
    this.schedule();
  }
  disconnectedCallback(){
    for(const frame of this.frames)frame.removeEventListener('load',this.schedule);
    this.resize.disconnect();
    this.watch.disconnect();
    this.removeAttribute('data-ready');
    cancelAnimationFrame(this.pending);
    this.pending=0;
  }
  private schedule=()=>{
    if(this.pending||!this.isConnected)return;
    this.pending=requestAnimationFrame(()=>{
      this.pending=0;
      this.refresh();
    });
  };
  private observe=(root:Node)=>{
    this.watch.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['role','type','hidden','disabled','open','aria-pressed','aria-selected','aria-checked','aria-current','aria-disabled','aria-label','class']});
  };
  private refresh(){
    this.watch.disconnect();
    const live=this.slotElement.assignedElements();
    this.slotElement.parentElement!.hidden=!live.length;
    const documents=this.frames.map(frame=>frame.contentDocument).filter((doc):doc is Document=>!!doc?.body);
    const items=collectButtons([...documents,...live],this.observe,this.owners);
    // Transparent demo icons need the same backdrop as their preview host.
    for(const demo of live){
      const match=[...items.values()].find(item=>item.source.ownerDocument!==document&&(item.source.getRootNode() as ShadowRoot).host?.localName===demo.localName);
      if(match)(demo as HTMLElement).style.setProperty('--bg-surface',match.surface);
    }
    const ready=this.frames.every(frame=>{
      const doc=frame.contentDocument;
      return doc?.readyState==='complete'&&doc.body?.firstElementChild?.matches(':defined');
    });
    this.toggleAttribute('data-ready',ready);
    const previous=this.sources;
    this.sources=items;
    if(items.size&&previous.size===items.size&&[...items].every(([key,item])=>{
      const old=previous.get(key);
      return old?.label===item.label&&old.surface===item.surface&&old.source.ownerDocument===item.source.ownerDocument;
    }))return;
    const focused=document.activeElement;
    const focus=this.groups.contains(focused)?focused?.getAttribute('aria-label'):null;
    const groups=[['글자 버튼','text'],['아이콘 버튼','icon'],['메뉴와 대화상자 안의 버튼','layer']];
    this.groups.replaceChildren();
    const order={primary:0,outline:1,soft:2,ghost:3,danger:4};
    for(const [title,kind] of groups){
      const examples=[...items].filter(([,item])=>(item.layers.length?'layer':item.icon?'icon':'text')===kind)
        .sort(([,a],[,b])=>order[a.variant]-order[b.variant]);
      if(!examples.length)continue;
      const heading=document.createElement('strong');
      heading.textContent=title;
      const row=document.createElement('div');
      row.className='bg-row';
      this.groups.append(heading,row);
      for(const [key,item] of examples){
        const button=sampleButton(item);
        const state=item.disabled?' · 사용 불가':item.selected?' · 선택됨':'';
        const target=item.source.ownerDocument===document?'직접 조작 예시':(item.source.ownerDocument.defaultView!.frameElement as HTMLIFrameElement).title;
        button.title=`${item.label}${state}${item.disabled?'':` · ${target}로 이동`}`;
        button.setAttribute('aria-label',button.title);
        button.onclick=()=>this.reveal(this.sources.get(key)!);
        row.append(button);
        if(focus===button.title)button.focus({preventScroll:true});
      }
    }
    if(!items.size)this.groups.textContent=ready?'현재 미리보기에 표시된 버튼이 없습니다.':'미리보기에서 버튼을 찾고 있습니다.';
    this.applySize();
  }
  private applySize(){
    this.groups.style.setProperty('--bg-height',`${sizes[this.size]}px`);
    for(const sample of this.groups.querySelectorAll<HTMLElement>('.bg-sample'))sample.dataset.size=this.size;
  }
  private reveal({source,layers}:Specimen){
    const frame=source.ownerDocument.defaultView?.frameElement;
    if(frame?.closest('[hidden]')){
      const search=document.querySelector<HTMLInputElement>('#find-spec')!;
      search.value='';
      search.dispatchEvent(new Event('input',{bubbles:true}));
    }
    for(const layer of layers){
      if(layer.matches('dialog:not([open])'))(layer as HTMLDialogElement).showModal();
      else if(layer.matches('[popover]:not(:popover-open)'))layer.showPopover();
      else if(layer.matches('details'))(layer as HTMLDetailsElement).open=true;
    }
    source.focus({preventScroll:true});
    source.scrollIntoView({block:'center',inline:'nearest'});
  }
}
customElements.define('gyol-button-gallery',ButtonGallery);
