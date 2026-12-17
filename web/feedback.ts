import {LitElement,html,css} from 'lit';

import {feedbackViews,feedbackKinds} from './feedback-model.ts';

class CaseFeedback extends LitElement {
  static properties={busy:{state:true},sent:{state:true},error:{state:true},view:{state:true}};
  declare busy:boolean;
  declare sent:boolean;
  declare error:string;
  declare view:keyof typeof feedbackViews;
  static styles=css`
    :host{display:block}button,textarea,select{color:inherit;font:inherit;letter-spacing:inherit;cursor:pointer}
    button{background:none;border:0;padding:8px 0;font-weight:650}
    button:hover{text-decoration:underline;text-underline-offset:4px}
    button:focus-visible{outline:2px solid var(--gyol-page-accent);outline-offset:3px}
    dialog{border:0;width:min(500px,92vw);box-sizing:border-box;padding:24px;color:var(--gyol-ink);border-radius:6px;max-height:92dvh}
    dialog::backdrop{background:#1119}header{display:flex;justify-content:space-between;align-items:center;gap:16px}h2{font:700 22px/1.4 var(--font-heading);margin:0}header button{font-size:26px;line-height:1}
    p{margin:8px 0;color:var(--gyol-muted)}label{display:block;margin-top:18px;font-weight:650}
    select,textarea{display:block;width:100%;border:1px solid #999;border-radius:4px;box-sizing:border-box;padding:10px;background:white;margin:6px 0;font-weight:400}
    textarea{resize:vertical;cursor:text}small{color:var(--gyol-muted)}[role=alert]{color:var(--gyol-page-accent)}
    .submit{background:var(--gyol-ink);color:white;width:100%;padding:12px;margin-top:12px;border-radius:4px}
    .trigger{color:var(--gyol-page-accent);font-size:14px}button:disabled{opacity:.6}
  `;
  private async open(){
    this.sent=false;
    this.error='';
    const mode=new URL(location.href).searchParams.get('view');
    this.view=this.hasAttribute('catalog')?'catalog':mode==='live'||mode==='proof'?mode:'compare';
    await this.updateComplete;
    this.renderRoot.querySelector('dialog')!.showModal();
  }
  private async submit(event:SubmitEvent){
    event.preventDefault();
    if(this.busy)return;
    const form=event.currentTarget as HTMLFormElement;
    const fields=new FormData(form);
    const note=String(fields.get('note')).trim();
    if(!note){this.error='의견을 입력해 주세요.';return}
    this.busy=true;this.error='';
    try{
      const response=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({screen:this.dataset.screen,view:this.view,kind:fields.get('kind'),note})});
      const data=await response.json() as {error?:string};
      if(!response.ok){this.error=data.error||'의견을 저장하지 못했습니다.';return}
      this.sent=true;
    }catch{this.error='연결을 확인하고 다시 보내 주세요.'}finally{this.busy=false}
  }
  render(){return html`<button class="trigger" aria-haspopup="dialog" @click=${this.open}>피드백 남기기</button>
    <dialog aria-labelledby="feedback-title" @cancel=${(e:Event)=>{if(this.busy)e.preventDefault()}}>
      <header><h2 id="feedback-title">사례 피드백</h2><button aria-label="닫기" ?disabled=${this.busy} @click=${()=>this.renderRoot.querySelector('dialog')!.close()}>×</button></header>
      <p>${this.dataset.label} · ${feedbackViews[this.view]}</p>
      ${this.sent?html`<p role="status">의견을 보냈습니다. 검토해 주셔서 감사합니다.</p>`:html`
      <form @submit=${this.submit}>
        <label>어떤 의견인가요?<select name="kind">${feedbackKinds.map(kind=>html`<option>${kind}</option>`)}</select></label>
        <label>의견<textarea name="note" rows="5" maxlength="1000" required placeholder="어떤 부분이 좋았거나 불편했는지 알려 주세요."></textarea></label>
        <small>운영자만 확인하며 30일 후 삭제됩니다. 개인정보는 적지 마세요.</small>
        <p role="alert">${this.error}</p>
        <button class="submit" ?disabled=${this.busy}>${this.busy?'보내는 중…':'의견 보내기'}</button>
      </form>`}
    </dialog>`}
}
customElements.define('gyol-feedback',CaseFeedback);
