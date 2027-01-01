
import {tabTarget} from '../system/tab-target.ts';

// Without JavaScript the links and :target still switch the figures.
class Workflow extends HTMLElement {
  private tabs!:HTMLAnchorElement[];
  private panels!:HTMLElement[];
  connectedCallback(){
    const nav=this.querySelector('nav')!;
    nav.setAttribute('role','tablist');
    this.tabs=[...nav.querySelectorAll('a')];
    this.panels=this.tabs.map((tab,index)=>{
      const panel=this.querySelector<HTMLElement>(tab.hash)!;
      tab.setAttribute('role','tab');
      tab.setAttribute('aria-controls',panel.id);
      panel.setAttribute('role','tabpanel');
      panel.setAttribute('aria-labelledby',tab.id);
      panel.tabIndex=0;
      tab.onclick=event=>{
        if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        event.preventDefault();
        if(location.hash!==tab.hash)history.pushState(null,'',tab.hash);
        this.select(index);
      };
      tab.onkeydown=event=>{
        const next=tabTarget(event.key,index,this.tabs.length);
        if(next===undefined&&event.key!==' ')return;
        event.preventDefault();
        const target=this.tabs[next??index];
        target.focus();
        target.click();
      };
      return panel;
    });
    this.restore();
    window.addEventListener('hashchange',this.restore);
  }
  disconnectedCallback(){window.removeEventListener('hashchange',this.restore)}
  private restore=()=>{
    const index=this.tabs.findIndex(tab=>tab.hash===location.hash);
    if(index>=0 || !location.hash || !this.tabs.some(tab=>tab.ariaSelected==='true'))this.select(Math.max(0,index));
  };
  private select(selected:number){
    this.tabs.forEach((tab,index)=>{
      tab.ariaSelected=String(selected===index);
      tab.tabIndex=selected===index?0:-1;
      this.panels[index].hidden=selected!==index;
    });
  }
}
customElements.define('gyol-workflow',Workflow);

const clamp=(value:number,max=1)=>Math.max(0,Math.min(value,max));

class StudyScroll extends HTMLElement {
  private stage!:HTMLElement;
  private link!:HTMLAnchorElement;
  private slides!:HTMLElement[];
  private chapters!:HTMLElement[];
  private reduced=matchMedia('(prefers-reduced-motion: reduce)');
  private resize=new ResizeObserver(()=>this.measure());
  private frame=0;
  private active=-1;
  private stops:number[]=[];
  private offset:number|null=null;
  private readingLine=0;
  private limit=0;

  connectedCallback(){
    this.stage=this.querySelector('.study-stage')!;
    this.link=this.stage.querySelector('a')!;
    this.slides=[...this.stage.querySelectorAll<HTMLElement>('[data-slide]')];
    this.chapters=[...this.querySelectorAll<HTMLElement>('.chapter')];
    for(const [index,chapter] of this.chapters.entries()){
      const frame=this.slides[index].querySelector('iframe');
      if(!frame)continue;
      const specimen=chapter.querySelector<HTMLElement>('.live-part > *')!;
      // The user changes one offer. Let the untouched, same-origin page handle
      // its own radio change so its order amount and action stay in sync.
      const sync=()=>{
        const target=frame.contentDocument?.querySelector('gyol-aladin')?.shadowRoot;
        const offers=target?.querySelector(`gyol-aladin-${chapter.id}-offers`)?.shadowRoot??target;
        const choices=offers?.querySelectorAll<HTMLInputElement>('[data-measure=choice] input[type=radio]');
        const control=choices?.[specimen.hasAttribute('renting')?0:1];
        if(control&&!control.checked)control.click();
      };
      frame.onload=sync;
      // Lit reflects the selected option at the end of the current update.
      specimen.addEventListener('offer-change',()=>queueMicrotask(sync));
    }
    for(const element of [this,this.stage,...this.chapters])this.resize.observe(element);
    window.addEventListener('scroll',this.schedule,{passive:true});
    window.addEventListener('resize',this.measure);
    window.addEventListener('pageshow',this.measure);
    this.reduced.addEventListener('change',this.schedule);
    this.measure();
  }
  disconnectedCallback(){
    this.resize.disconnect();
    window.removeEventListener('scroll',this.schedule);
    window.removeEventListener('resize',this.measure);
    window.removeEventListener('pageshow',this.measure);
    this.reduced.removeEventListener('change',this.schedule);
    cancelAnimationFrame(this.frame);
    this.frame=0;
  }
  private measure=()=>{
    const mobile=getComputedStyle(this).getPropertyValue('--stacked').trim()==='1';
    const height=this.stage.offsetHeight;
    const frame=this.stage.querySelector('iframe')!;
    const bounds=this.slides[0].getBoundingClientRect();
    const scale=Math.min(bounds.width/Number(frame.width),bounds.height/Number(frame.height));
    this.stage.style.setProperty('--preview-scale',String(scale));
    // Let the mobile compositor pin the frame during touch scrolling. The same
    // chapter boundaries still drive the fade, including after a rotation.
    this.offset=mobile?null:Math.max(16,(innerHeight-height)/2);
    if(mobile)this.stage.style.removeProperty('transform');
    this.readingLine=mobile?height+(innerHeight-height)*.42:innerHeight/2;
    this.limit=this.clientHeight-height;
    const top=this.getBoundingClientRect().top;
    this.stops=this.chapters.slice(1).map(item=>item.getBoundingClientRect().top-top);
    this.schedule();
  };
  private schedule=()=>{
    if(!this.frame)this.frame=requestAnimationFrame(this.paint);
  };
  private paint=()=>{
    this.frame=0;
    const top=this.getBoundingClientRect().top;
    if(this.offset!==null){
      const y=clamp(this.offset-top,this.limit);
      this.stage.style.transform=`translate3d(0,${y}px,0)`;
    }
    // The incoming image fades over the opaque previous image. No white flash,
    // timers or direction state, even when scrolling backwards or jumping by hash.
    const position=this.readingLine-top;
    const range=this.reduced.matches?0:Math.min(140,innerHeight*.16);
    let current=0;
    while(current<this.stops.length&&position>=this.stops[current])current++;
    for(const [index,slide] of this.slides.entries()){
      const opacity=index===0?1:range?clamp(.5+(position-this.stops[index-1])/(2*range)):Number(index<=current);
      if(slide.style.opacity!==String(opacity))slide.style.opacity=String(opacity);
    }
    if(current===this.active)return;
    this.active=current;
    const slide=this.slides[current];
    for(const item of this.slides)item.setAttribute('aria-hidden',String(item!==slide));
    this.link.href=slide.dataset.link!;
    this.link.setAttribute('aria-label',`${this.chapters[current].querySelector('h3')!.textContent} 전후 비교`);
    this.stage.dataset.current=slide.dataset.slide;
  };
}
customElements.define('gyol-study-scroll',StudyScroll);
