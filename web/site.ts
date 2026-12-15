import {LitElement,html} from 'lit';
import './requests-client.ts';
import './frames.ts';

class LayoutSwitch extends LitElement {
  static properties = {list:{type:Boolean,reflect:true}};
  declare list:boolean;
  constructor(){super();this.list=new URLSearchParams(location.search).get('layout')==='list'}
  protected createRenderRoot(){return this}
  private select(list:boolean){
    this.list=list;
    this.dispatchEvent(new CustomEvent('layout-change',{bubbles:true,detail:list}));
  }
  render(){return html`<div role="group" aria-label="사례 보기 방식">
    <button type="button" data-layout="grid" aria-pressed=${!this.list} @click=${()=>this.select(false)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M0 0h7v7H0zM9 0h7v7H9zM0 9h7v7H0zM9 9h7v7H9z"/></svg>화면</button>
    <button type="button" data-layout="list" aria-pressed=${this.list} @click=${()=>this.select(true)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M0 1h16v2H0zM0 7h16v2H0zM0 13h16v2H0z"/></svg>목록</button>
  </div>`}
}

function withLayout(href:string,list:boolean){
  const url=new URL(href);
  if(list)url.searchParams.set('layout','list');
  else url.searchParams.delete('layout');
  return url.href;
}
class CasePages extends HTMLElement {
  set list(value:boolean){
    for(const link of this.querySelectorAll<HTMLAnchorElement>('a'))link.href=withLayout(link.href,value);
  }
}
class CaseLibrary extends HTMLElement {
  connectedCallback(){
    this.layout(new URLSearchParams(location.search).get('layout')==='list');
    this.addEventListener('layout-change',this.select);
  }
  disconnectedCallback(){this.removeEventListener('layout-change',this.select)}
  private select=(event:Event)=>{
    const list=(event as CustomEvent<boolean>).detail;
    this.layout(list);
    history.replaceState(history.state,'',withLayout(location.href,list));
  };
  private layout(list:boolean){
    this.classList.toggle('list',list);
    const pages=this.querySelector<CasePages>('gyol-case-pages');
    if(pages)pages.list=list;
  }
}
customElements.define('gyol-layout-switch',LayoutSwitch);
customElements.define('gyol-case-pages',CasePages);
customElements.define('gyol-case-library',CaseLibrary);
