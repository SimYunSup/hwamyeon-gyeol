import {LitElement,css,html} from 'lit';
import clubs from './clubs-data.json' with {type:'json'};

class GyolClubs extends LitElement {
  static properties={selected:{state:true}};
  declare selected:number;
  static styles=css`
    :host {display:block;container-type:inline-size;font:15px/1.5 Pretendard,'Malgun Gothic',sans-serif;letter-spacing:-.035em;color:#13203a;text-align:left;word-break:keep-all}
    * {box-sizing:border-box}
    h2,h3,p,dl,dd {margin:0}
    h2 {font-size:21px;line-height:1.4}
    p {color:#52617b;margin:4px 0 16px;font-size:14px}
    button {font:inherit;color:inherit;letter-spacing:inherit;cursor:pointer}
    .teams {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .team {display:grid;align-items:center;text-align:left;grid-template-columns:64px 1fr auto;gap:5px 12px;padding:9px 16px;background:white;border:1px solid #dbe1eb;border-radius:10px}
    .team:is(:hover,:focus-visible) {background:#f3f7ff;border-color:#17438e}
    :focus-visible {outline:3px solid #2259bf;outline-offset:2px}
    img {object-fit:contain;width:64px;height:54px}
    strong {font-size:18px;font-weight:750;display:block;letter-spacing:-.045em}
    .meta {font-size:13px;color:#57647c}
    .more {color:#17438e;font-weight:650;font-size:13px}
    .titles {grid-column:1/-1;font-size:13px;border-top:1px solid #e5e8ef;padding-top:8px;display:flex;gap:10px;align-items:baseline;line-height:1.45}
    .titles b {flex:none;color:#002063;font-size:14px}
    .titles small {display:block;font-size:12px;color:#58657b}
    dialog {zoom:calc(1 / var(--zoom,1));border:none;border-radius:16px;width:min(470px,94vw);max-height:90dvh;color:inherit;padding:22px;box-shadow:0 12px 72px #0a163b33}
    dialog::backdrop {background:#09142c88}
    header {display:flex;align-items:center;gap:12px;padding-bottom:16px;border-bottom:2px solid #002063}
    header button {margin-left:auto;background:#eef2f8;border:none;border-radius:9px;padding:9px 14px}
    h3 {font-size:21px}
    dl>div {display:grid;grid-template-columns:30% 1fr;gap:10px;border-bottom:1px solid #e8ebf0;padding:10px 0}
    dt {font-weight:650;color:#53617a} dd {overflow-wrap:anywhere}
    a {color:#003c96;text-underline-offset:3px}
    @container(max-width:700px){.teams{grid-template-columns:1fr}.team{padding:12px;grid-template-columns:52px 1fr auto;gap:6px 8px}img{width:52px;height:46px}.titles{flex-wrap:wrap;gap:4px 10px}}
  `;
  constructor(){super();this.selected=0;}
  private async openClub(index:number){
    this.selected=index;
    await this.updateComplete;
    this.renderRoot.querySelector('dialog')!.showModal();
  }
  render(){
    const current=clubs[this.selected];
    return html`<section lang="ko"><h2>구단정보</h2><p>구단을 선택하면 사무실, 홈페이지와 구단 관계자 정보를 볼 수 있습니다.</p>
      <div class="teams">${clubs.map((club,index)=>html`<button class="team" aria-haspopup="dialog" @click=${()=>this.openClub(index)}>
        <img src=${club.logo} alt=""><span><strong>${club.name}</strong><span class="meta">${club.city} · ${club.year}년 창단</span></span><span class="more">상세 ›</span>
        <span class="titles"><b>우승 ${club.count}</b><span>${club.years}${club.note?html`<small>${club.note}</small>`:''}</span></span>
      </button>`)}</div>
      <dialog aria-labelledby="club-title"><header><img src=${current.logo} alt=""><h3 id="club-title">${current.name}</h3><button autofocus @click=${(e:Event)=>(e.target as HTMLButtonElement).closest('dialog')!.close()}>닫기</button></header>
        <dl>${current.details.map(({label,value,link})=>html`<div><dt>${label}</dt><dd>${link?html`<a href=${link} target="_blank" rel="noopener noreferrer">${value} ↗</a>`:value}</dd></div>`)}</dl>
      </dialog></section>`;
  }
}
customElements.define('gyol-clubs',GyolClubs);
