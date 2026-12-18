class Comparison extends HTMLElement {
  private slider!:HTMLInputElement;
  connectedCallback(){
    this.slider=this.querySelector('input')!;
    this.slider.oninput=this.slide;
    const scopes=this.querySelectorAll<HTMLButtonElement>('[data-scope]');
    for(const button of scopes)button.onclick=()=>{
      this.toggleAttribute('data-focused',button.dataset.scope==='part');
      for(const item of scopes)item.ariaPressed=String(item===button);
    };
    for(const control of this.querySelectorAll<HTMLElement>('[data-split]')){
      control.onclick=event=>{
        if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        event.preventDefault();
        this.slider.value=control.dataset.split!;
        this.slide();
      };
    }
    window.addEventListener('pageshow',this.slide);
    this.slide();
  }
  disconnectedCallback(){window.removeEventListener('pageshow',this.slide)}
  private slide=()=>{
    const before=this.slider.valueAsNumber;
    this.style.setProperty('--split',`${before}%`);
    this.slider.setAttribute('aria-valuetext',`기존 화면 ${before}%, 수정 제안 ${100-before}%`);
    const label=this.querySelector('[data-split="50"] span')!;
    const text=before===50?'좌우로 끌어 비교':'반씩 보기';
    if(label.textContent!==text)label.textContent=text;
  };
  get version(){return this.slider.valueAsNumber>50?'before':'after'}
  image(version:string){return this.querySelector<HTMLImageElement>(`#${version}`)!}
}

class Playground extends HTMLElement {
  private frames=new Map<string,HTMLElement>();
  private current!:HTMLElement;
  connectedCallback(){
    const demo=this.querySelector<HTMLElement>('#demo')!;
    this.current=demo.querySelector<HTMLElement>('gyol-screen-frame')!;
    this.frames.set(demo.dataset.initial!,this.current);
    this.querySelector('button')!.onclick=()=>this.current.querySelector('iframe')!.contentWindow?.location.reload();
  }
  // A model is a separate application, not a stylesheet. Keep its own local state on return.
  select(model:string){
    let frame=this.frames.get(model);
    if(frame===this.current)return;
    this.current.hidden=true;
    if(!frame){
      frame=document.createElement('gyol-screen-frame');
      const iframe=this.current.querySelector('iframe')!.cloneNode(false) as HTMLIFrameElement;
      const url=new URL(iframe.src);
      if(model==='astra')url.searchParams.delete('model');
      else url.searchParams.set('model',model);
      iframe.src=url.href;
      iframe.removeAttribute('style');
      frame.append(iframe);
      this.current.parentElement!.append(frame);
      this.frames.set(model,frame);
    }
    frame.hidden=false;
    this.current=frame;
  }
}

class CaseZoom extends HTMLElement {
  private dialog!:HTMLDialogElement;
  private pan!:HTMLElement;
  private percent!:HTMLOutputElement;
  private minus!:HTMLButtonElement;
  private plus!:HTMLButtonElement;
  private comparison!:Comparison;
  private image=new Image();

  connectedCallback(){
    this.dialog=this.querySelector('dialog')!;
    this.pan=this.querySelector('#zoom-pan')!;
    this.percent=this.querySelector('output')!;
    this.minus=this.querySelector('#zoom-out')!;
    this.plus=this.querySelector('#zoom-in')!;
    this.image.draggable=false;
    this.pan.appendChild(this.image);
    this.minus.onclick=()=>this.resize(this.image.width/1.4);
    this.plus.onclick=()=>this.resize(this.image.width*1.4);
    this.querySelector<HTMLButtonElement>('#zoom-fit')!.onclick=()=>this.resize(this.pan.clientWidth);
    this.querySelector<HTMLButtonElement>('.close')!.onclick=()=>this.dialog.close();
    for(const button of this.querySelectorAll<HTMLButtonElement>('[data-version]')){
      button.onclick=()=>this.showVersion(button.dataset.version!);
    }
    this.dialog.onclose=()=>{
      this.image.onload=null;
      this.image.removeAttribute('src');
      this.image.removeAttribute('width');
      this.percent.value='';
    };
    this.dialog.onkeydown=event=>{
      if(event.ctrlKey||event.metaKey||event.altKey||event.target instanceof HTMLSelectElement)return;
      switch(event.key){
        case '+':case '=':this.plus.click();break;
        case '-':this.minus.click();break;
        case '0':this.resize(this.pan.clientWidth);break;
        case 'ArrowLeft':this.pan.scrollBy(-60,0);break;
        case 'ArrowRight':this.pan.scrollBy(60,0);break;
        case 'ArrowUp':this.pan.scrollBy(0,-60);break;
        case 'ArrowDown':this.pan.scrollBy(0,60);break;
        default:return;
      }
      event.preventDefault();
    };
    const pan=this.pan;
    pan.ondblclick=event=>{
      const rect=pan.getBoundingClientRect();
      this.resize(this.image.width>pan.clientWidth?pan.clientWidth:this.image.width*2,event.clientX-rect.left,event.clientY-rect.top);
    };
    pan.onpointerdown=event=>{
      if(event.pointerType==='touch'||event.button!==0)return;
      pan.setPointerCapture(event.pointerId);
      const left=pan.scrollLeft+event.clientX;
      const top=pan.scrollTop+event.clientY;
      pan.onpointermove=move=>pan.scrollTo(left-move.clientX,top-move.clientY);
    };
    pan.onlostpointercapture=()=>{pan.onpointermove=null};
  }
  open(comparison:Comparison){
    this.comparison=comparison;
    this.dialog.showModal();
    this.showVersion(comparison.version,true);
  }
  showVersion(version:string,initial=false){
    for(const button of this.querySelectorAll<HTMLButtonElement>('[data-version]')){
      button.setAttribute('aria-pressed',String(button.dataset.version===version));
    }
    const source=this.comparison.image(version);
    this.image.onload=()=>{
      if(initial)this.resize(Math.min(this.image.naturalWidth,this.pan.clientWidth*1.5));
      if(this.comparison.hasAttribute('data-focused')){
        const scale=this.image.width/this.image.naturalWidth;
        this.pan.scrollTo(Number(this.comparison.dataset.x)*scale,Number(this.comparison.dataset[version])*scale);
      }else if(initial)this.pan.scrollTo(0,0);
    };
    this.image.alt=source.alt;
    this.image.src=source.src;
  }
  private resize(width:number,x=this.pan.clientWidth/2,y=this.pan.clientHeight/2){
    const {image,pan}=this;
    if(!image.naturalWidth)return;
    const fit=pan.clientWidth;
    const max=Math.max(fit*2,image.naturalWidth*4);
    const next=Math.round(Math.max(fit,Math.min(width,max)));
    const ratio=next/image.width;
    image.width=next;
    pan.scrollTo((pan.scrollLeft+x)*ratio-x,(pan.scrollTop+y)*ratio-y);
    this.percent.value=`${Math.round(next/image.naturalWidth*100)}%`;
    this.minus.disabled=next<=fit;
    this.plus.disabled=next>=max;
  }
}

class CasePicker extends HTMLElement {
  connectedCallback(){
    const list=this.querySelector<HTMLElement>('.case-thumbs')!;
    const pages=this.querySelectorAll('template');
    const buttons=[...this.querySelectorAll<HTMLButtonElement>('.picker-pages button')];
    let current=buttons.findIndex(button=>button.hasAttribute('aria-current'));
    buttons.forEach((button,index)=>{
      button.onclick=()=>{
        if(index===current)return;
        // Keep off-page iframes inert in templates, not running behind display:none.
        pages[current].content.replaceChildren(...list.children);
        list.replaceChildren(pages[index].content);
        buttons[current].removeAttribute('aria-current');
        button.setAttribute('aria-current','page');
        current=index;
      };
    });
  }
}

class CaseGallery extends HTMLElement {
  connectedCallback(){
    const comparison=this.querySelector<Comparison>('gyol-comparison')!;
    const zoom=this.querySelector<CaseZoom>('gyol-case-zoom')!;
    const zoomButton=this.querySelector<HTMLButtonElement>('#open-zoom')!;
    zoomButton.onclick=()=>zoom.open(comparison);
    const views=this.querySelectorAll<HTMLAnchorElement>('[data-view]');
    const choices=this.querySelectorAll<HTMLAnchorElement>('a[data-model]');
    const zoomModel=this.querySelector<HTMLSelectElement>('#zoom-model');
    const playground=this.querySelector<Playground>('gyol-playground')!;
    const updateLinks=(selector:string,param:string,value:string)=>{
      for(const link of document.querySelectorAll<HTMLAnchorElement>(selector)){
        const url=new URL(link.href);
        const allowed=link.dataset.models?.split(' ');
        if(param==='model'&&(value==='astra'||allowed&&!allowed.includes(value)))url.searchParams.delete(param);
        else url.searchParams.set(param,value);
        link.href=url.href;
      }
    };
    const select=(link:HTMLAnchorElement)=>{
      const key=link.dataset.model!;
      for(const other of choices)other.removeAttribute('aria-current');
      link.setAttribute('aria-current','true');
      const name=link.textContent!;
      const credit=this.querySelector<HTMLElement>('.case-credit b')!;
      credit.textContent=name;
      credit.dataset.modelVersion=link.dataset.modelVersion!;
      const date=this.querySelector<HTMLTimeElement>('.case-credit time')!;
      date.dateTime=link.dataset.day!;
      date.textContent=`분석일 ${date.dateTime.replaceAll('-','.')}`;
      if(link.dataset.top!==undefined){
        comparison.dataset.after=link.dataset.top;
        comparison.style.setProperty('--crop-after',`${-100*Number(link.dataset.top)/Number(comparison.dataset.height)}%`);
      }
      const story=this.querySelector<HTMLAnchorElement>('.read-story');
      if(story)story.hash=key;
      this.querySelector('#case-title')!.textContent=link.dataset.title!;
      document.title=`${this.dataset.serviceName} · ${link.dataset.title} · 화면결`;
      for(const content of this.querySelectorAll<HTMLElement>('[data-review]'))content.hidden=content.dataset.review!==key;
      const after=comparison.image('after');
      const side=comparison.querySelector<HTMLAnchorElement>('[data-split="0"]')!;
      side.textContent=name;
      after.alt=`${this.dataset.serviceName} ${name} 수정 제안`;
      after.src=side.href=link.dataset.after!;
      zoomModel!.value=key;
      playground.select(key);
      updateLinks('[data-view],.screen-switch a,[data-catalog-link]','model',key);
      history.replaceState(history.state,'',link.href);
    };
    for(const link of choices)link.onclick=event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      if(!link.hasAttribute('aria-current'))select(link);
    };
    if(zoomModel)zoomModel.onchange=()=>{
      select(this.querySelector<HTMLAnchorElement>(`a[data-model="${zoomModel.value}"]`)!);
      zoom.showVersion('after');
    };
    for(const view of views)view.onclick=event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      if(view.hasAttribute('aria-current'))return;
      for(const other of views)other.removeAttribute('aria-current');
      view.setAttribute('aria-current','true');
      const mode=view.dataset.view!;
      comparison.hidden=zoomButton.hidden=mode!=='compare';
      playground.hidden=mode!=='live';
      this.querySelector<HTMLElement>('#case-proof')!.hidden=mode!=='proof';
      history.replaceState(history.state,'',view.href);
      updateLinks('.screen-switch a,a[data-model]','view',mode);
    };
    document.addEventListener('keydown',this.navigate);
  }
  disconnectedCallback(){document.removeEventListener('keydown',this.navigate)}
  private navigate=(event:KeyboardEvent)=>{
    if(event.defaultPrevented||event.repeat||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(event.target!==document.body&&!(event.target instanceof Element&&this.contains(event.target)&&!event.target.closest('input,dialog,gyol-playground')))return;
    const direction=event.key==='ArrowLeft'?'prev':event.key==='ArrowRight'?'next':null;
    if(direction){event.preventDefault();this.querySelector<HTMLAnchorElement>(`[rel="${direction}"]`)!.click()}
  };
}
customElements.define('gyol-comparison',Comparison);
customElements.define('gyol-playground',Playground);
customElements.define('gyol-case-zoom',CaseZoom);
customElements.define('gyol-case-picker',CasePicker);
customElements.define('gyol-case-gallery',CaseGallery);
