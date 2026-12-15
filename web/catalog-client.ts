import './examples.ts';
import './desktop-catalog.ts';
import './frames.ts';
import './requests-client.ts';
import styles from '../system/styles.css';

const css = new CSSStyleSheet();
css.replaceSync(styles);
document.adoptedStyleSheets = [...document.adoptedStyleSheets,css];

class ServicePicker extends HTMLElement {
  private dialog!:HTMLDialogElement;
  private query!:HTMLInputElement;
  private results!:HTMLAnchorElement[];
  connectedCallback(){
    this.dialog=this.querySelector('dialog')!;
    this.query=this.querySelector('input')!;
    this.results=[...this.querySelectorAll<HTMLAnchorElement>('nav a')];
    this.querySelector<HTMLButtonElement>('.close')!.onclick=()=>this.dialog.close();
    this.query.oninput=()=>this.filter();
    this.dialog.onkeydown=event=>{
      if(event.isComposing)return;
      if(event.target===this.query&&event.key==='Enter'){
        event.preventDefault();
        this.results.find(link=>!link.hidden)?.click();
        return;
      }
      if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
      event.preventDefault();
      const visible=this.results.filter(link=>!link.hidden);
      const index=visible.indexOf(document.activeElement as HTMLAnchorElement);
      const next=event.key==='ArrowDown'?index+1:index<0?visible.length-1:index-1;
      (visible[next]??this.query).focus();
    };
  }
  open(){
    this.query.value='';
    this.filter();
    this.dialog.showModal();
  }
  private filter(){
    const term=this.query.value.toLowerCase().replace(/\s/g,'');
    for(const link of this.results)link.hidden=!`${link.textContent} ${link.pathname}`.toLowerCase().replace(/\s/g,'').includes(term);
    this.querySelector<HTMLElement>('#no-service')!.hidden=this.results.some(link=>!link.hidden);
  }
}
class ComponentCatalog extends HTMLElement {
  connectedCallback(){
    if(window.self!==window.top){
      for(const a of this.querySelectorAll<HTMLAnchorElement>('a[href^="/"]'))a.target='_top';
    }
    const search=this.querySelector<HTMLInputElement>('#find-spec')!;
    search.oninput=()=>this.filter(search.value);
    this.querySelector<HTMLElement>('aside nav')!.onclick=()=>{search.value='';this.filter('')};
    this.querySelector<HTMLButtonElement>('#choose-service')!.onclick=()=>this.querySelector<ServicePicker>('gyol-service-picker')!.open();
    for(const control of this.querySelectorAll<HTMLInputElement>('.original-choice input')){
      control.onchange=()=>control.closest('.spec-view')!.lastElementChild!.toggleAttribute('original',control.checked);
    }
    window.addEventListener('hashchange',this.markSection);
    this.markSection();
  }
  disconnectedCallback(){window.removeEventListener('hashchange',this.markSection)}
  private markSection=()=>{
    for(const link of this.querySelectorAll<HTMLAnchorElement>('aside a')){
      if(link.hash===(location.hash||'#overview'))link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  };
  private filter(value:string){
    const q=value.trim().toLowerCase();
    let found=false;
    for(const section of this.querySelectorAll<HTMLElement>('.doc-body>section')){
      const group=section.querySelector('h2')!.textContent!.toLowerCase();
      let visible=false;
      for(const spec of section.querySelectorAll<HTMLElement>('[data-search]')){
        spec.hidden=!(group.includes(q)||spec.dataset.search!.toLowerCase().includes(q));
        visible ||= !spec.hidden;
      }
      section.hidden=!visible;
      found ||= visible;
    }
    this.querySelector<HTMLElement>('#no-spec')!.hidden=found;
  }
}
customElements.define('gyol-service-picker',ServicePicker);
customElements.define('gyol-catalog',ComponentCatalog);
