class Comparison extends HTMLElement {
  private slider!:HTMLInputElement;
  connectedCallback(){
    this.slider=this.querySelector('input')!;
    this.slider.oninput=this.slide;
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
  connectedCallback(){
    this.querySelector('button')!.onclick=()=>this.querySelector('iframe')!.contentWindow?.location.reload();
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
      if(event.ctrlKey||event.metaKey||event.altKey)return;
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
    this.image.onload=()=>{
      this.image.onload=null;
      this.resize(Math.min(this.image.naturalWidth,this.pan.clientWidth*1.5));
      this.pan.scrollTo(0,0);
    };
    this.showVersion(comparison.version);
  }
  private showVersion(version:string){
    for(const button of this.querySelectorAll<HTMLButtonElement>('[data-version]')){
      button.setAttribute('aria-pressed',String(button.dataset.version===version));
    }
    const source=this.comparison.image(version);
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

class CaseGallery extends HTMLElement {
  connectedCallback(){
    const comparison=this.querySelector<Comparison>('gyol-comparison')!;
    const zoom=this.querySelector<CaseZoom>('gyol-case-zoom')!;
    const zoomButton=this.querySelector<HTMLButtonElement>('#open-zoom')!;
    zoomButton.onclick=()=>zoom.open(comparison);
    const views=this.querySelectorAll<HTMLAnchorElement>('[data-view]');
    for(const view of views)view.onclick=event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      if(view.hasAttribute('aria-current'))return;
      for(const other of views)other.removeAttribute('aria-current');
      view.setAttribute('aria-current','true');
      const mode=view.dataset.view!;
      comparison.hidden=zoomButton.hidden=mode!=='compare';
      this.querySelector<HTMLElement>('gyol-playground')!.hidden=mode!=='live';
      this.querySelector<HTMLElement>('#case-proof')!.hidden=mode!=='proof';
      history.replaceState(history.state,'',view.href);
      for(const link of this.querySelectorAll<HTMLAnchorElement>('.screen-switch a')){
        const url=new URL(link.href);
        url.searchParams.set('view',mode);
        link.href=url.href;
      }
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
customElements.define('gyol-case-gallery',CaseGallery);
