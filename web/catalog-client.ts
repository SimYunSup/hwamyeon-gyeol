import './examples.ts';
import './catalog-tokens.ts';
import './button-gallery.ts';
import {tabTarget} from '../system/tab-target.ts';
import './desktop-catalog.ts';
import './frames.ts';
import './requests-client.ts';
import styles from '../system/styles.css';
import sheetStyles from '../src/screen/component-sheet.css';

const css = new CSSStyleSheet();
css.replaceSync(styles+'\n'+sheetStyles);
document.adoptedStyleSheets = [...document.adoptedStyleSheets,css];

const searchTerm=(value:string)=>value.toLowerCase().replace(/\s/g,'');
class ServicePicker extends HTMLElement {
  private dialog!:HTMLDialogElement;
  private query!:HTMLInputElement;
  private results!:HTMLAnchorElement[];
  private terms!:string[];
  connectedCallback(){
    this.dialog=this.querySelector('dialog')!;
    this.query=this.querySelector('input')!;
    this.results=[...this.querySelectorAll<HTMLAnchorElement>('nav a')];
    this.terms=this.results.map(link=>searchTerm(`${link.textContent} ${link.pathname} ${link.title}`));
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
    const term=searchTerm(this.query.value);
    this.results.forEach((link,i)=>link.hidden=!this.terms[i].includes(term));
    this.querySelector<HTMLElement>('#no-service')!.hidden=this.results.some(link=>!link.hidden);
  }
}
class ComponentCatalog extends HTMLElement {
  private pending?:AbortController;
  connectedCallback(){
    if(window.self!==window.top){
      for(const a of this.querySelectorAll<HTMLAnchorElement>('a[href^="/"]:not([role="tab"])'))a.target='_top';
    }
    if(this.querySelector('.catalog-tabs'))this.bindModels();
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
  disconnectedCallback(){
    this.pending?.abort();
    window.removeEventListener('hashchange',this.markSection);
    window.removeEventListener('popstate',this.restoreModel);
  }
  private bindModels(){
    const tabs=[...this.querySelectorAll<HTMLAnchorElement>('.catalog-tabs [role=tab]')];
    for(const [index,tab] of tabs.entries()){
      tab.onclick=event=>{
        if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        event.preventDefault();
        this.switchModel(new URL(tab.href),true);
      };
      tab.onkeydown=event=>{
        const target=tabTarget(event.key,index,tabs.length);
        if(target===undefined&&event.key!==' ')return;
        event.preventDefault();
        const next=tabs[target??index];
        next.focus();
        next.click();
      };
    }
    window.addEventListener('popstate',this.restoreModel);
  }
  private restoreModel=()=>this.switchModel(new URL(location.href),false);
  private async switchModel(url:URL,push:boolean){
    this.pending?.abort();
    this.removeAttribute('aria-busy');
    if((url.searchParams.get('model')??'astra')===this.dataset.model)return;
    const {signal}=this.pending=new AbortController();
    this.setAttribute('aria-busy','true');
    // Keep only the active panel mounted: each preview owns a live document.
    try{
      const response=await fetch(url,{signal});
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const template=document.createElement('template');
      template.innerHTML=await response.text();
      const catalog=template.content.querySelector<HTMLElement>('gyol-catalog')!;
      // Modules are evaluated once, including when returning via Back/Forward.
      // Wait for the selected model's custom elements before mounting its panel.
      for(const script of template.content.querySelectorAll('script[data-catalog-script]')){
        const source=script.getAttribute('src')!;
        if(!/^\/[a-z0-9-]+\.js$/.test(source))throw new Error('알 수 없는 컴포넌트 경로');
        await import(source);
      }
      if(signal.aborted)return;
      if(push)history.pushState(null,'',url);
      const link=document.querySelector<HTMLAnchorElement>('[data-catalog-link]')!;
      link.href=catalog.querySelector<HTMLAnchorElement>('[aria-selected=true]')!.href;
      this.replaceWith(catalog);
      if(push)catalog.querySelector<HTMLElement>('.catalog-tabs [aria-selected=true]')!.focus({preventScroll:true});
      else if(url.hash)document.getElementById(url.hash.slice(1))?.scrollIntoView();
    }catch(error){
      if(signal.aborted)return;
      // A normal document navigation still works if the in-place request failed.
      location.assign(url);
    }
  }
  private markSection=()=>{
    for(const link of this.querySelectorAll<HTMLAnchorElement>('aside a')){
      if(link.hash===(location.hash||'#overview'))link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  };
  private filter(value:string){
    const q=searchTerm(value).replaceAll('네비게이션','내비게이션');
    let found=false;
    for(const section of this.querySelectorAll<HTMLElement>('.doc-body>section')){
      const heading=section.querySelector('h2')!;
      const group=searchTerm(heading.firstChild!.textContent!).includes(q);
      const note=section.querySelector<HTMLElement>('[data-navigation]');
      if(note)note.hidden=!group&&!searchTerm(`내비게이션 navigation ${note.textContent}`).includes(q);
      let count=0;
      for(const spec of section.querySelectorAll<HTMLElement>('[data-search]')){
        spec.hidden=!group&&!searchTerm(spec.dataset.search!).includes(q);
        if(!spec.hidden)count++;
      }
      const total=heading.querySelector('small')!;
      total.hidden=count===0;
      total.textContent=String(count);
      section.hidden=count===0&&(!note||note.hidden);
      found ||= !section.hidden;
    }
    this.querySelector<HTMLElement>('#no-spec')!.hidden=found;
  }
}
customElements.define('gyol-service-picker',ServicePicker);
customElements.define('gyol-catalog',ComponentCatalog);
