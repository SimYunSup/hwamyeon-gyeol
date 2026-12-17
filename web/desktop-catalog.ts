import {LitElement,css,html,nothing} from 'lit';

// A real desktop viewport also handles component media queries and nested previews.
class DesktopCatalog extends LitElement {
  static properties={source:{state:true},actual:{state:true}};
  declare source:string;
  declare actual:boolean;
  private readonly observer=new ResizeObserver(()=>this.fit());
  static styles=css`
    :host{display:none}@media(max-width:960px){:host{display:block}}
    dialog{box-sizing:border-box;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;color:var(--gyol-ink);background:var(--gyol-wash)}
    dialog[open]{display:flex;flex-direction:column}header{background:white;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px 12px;border-bottom:1px solid var(--gyol-line)}
    button{font:inherit;letter-spacing:inherit;cursor:pointer;border:0;padding:10px 6px;background:none;color:inherit;font-weight:600;font-size:14px}
    .launch{padding:10px 0;color:var(--gyol-page-accent);display:flex;align-items:center;gap:7px}svg{width:18px;height:18px}
    strong{font-size:14px}button[aria-pressed=true]{background:var(--gyol-ink);color:white;border-radius:4px}
    .viewport{flex:1;overflow:auto;overscroll-behavior:contain;min-height:0}
    .sheet{position:relative;overflow:hidden}iframe{border:0;display:block;transform-origin:top left;background:white;position:absolute;inset:0}
  `;
  protected firstUpdated(){this.observer.observe(this.renderRoot.querySelector('.viewport')!)}
  connectedCallback(){super.connectedCallback();if(this.hasUpdated)this.observer.observe(this.renderRoot.querySelector('.viewport')!)}
  disconnectedCallback(){this.observer.disconnect();super.disconnectedCallback()}
  private async open(){
    const url=new URL(location.href);
    url.searchParams.set('desktop','1');
    this.source=url.href;this.actual=false;
    await this.updateComplete;
    this.setAttribute('active','');
    this.renderRoot.querySelector('dialog')!.showModal();
    this.fit();
  }
  private fit(){
    const frame=this.renderRoot.querySelector('iframe');
    if(!frame)return;
    const area=this.renderRoot.querySelector<HTMLElement>('.viewport')!;
    if(!area.clientWidth||!area.clientHeight)return;
    const scale=this.actual?1:Math.min(1,area.clientWidth/1280);
    frame.width='1280';
    frame.height=String(Math.ceil(area.clientHeight/scale));
    frame.style.transform=`scale(${scale})`;
    frame.parentElement!.style.width=`${1280*scale}px`;
    frame.parentElement!.style.height=`${area.clientHeight}px`;
  }
  private zoom(actual:boolean){
    const frame=this.renderRoot.querySelector('iframe')!;
    const doc=frame.contentDocument;
    const section=doc?.elementFromPoint(640,100)?.closest('.spec');
    this.actual=actual;
    this.fit();
    if(section&&doc?.scrollingElement)doc.scrollingElement.scrollTop+=section.getBoundingClientRect().top-60;
  }
  render(){return html`
    <button class="launch" aria-haspopup="dialog" @click=${this.open}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="1"/><path d="M12 17v4m-5 0h10"/></svg>데스크톱으로 보기</button>
    <dialog aria-label="데스크톱 컴포넌트 카탈로그" @close=${()=>{this.removeAttribute('active');this.source=''}}>
      <header><strong>데스크톱</strong><div><button aria-pressed=${String(!this.actual)} @click=${()=>this.zoom(false)}>폭 맞춤</button>
      <button aria-pressed=${String(!!this.actual)} @click=${()=>this.zoom(true)}>원본 크기</button></div>
      <button @click=${()=>this.renderRoot.querySelector('dialog')!.close()}>닫기</button></header>
      <div class="viewport"><div class="sheet">${this.source?html`<iframe title="데스크톱 카탈로그" width="1280" src=${this.source}></iframe>`:nothing}</div></div>
    </dialog>`}
}
customElements.define('gyol-desktop-catalog',DesktopCatalog);
