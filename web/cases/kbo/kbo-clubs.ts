import {LitElement,css,html,render} from 'lit';
import {button,card,carousel,modal,toggleSwitch} from '../../../system/index.ts';
import clubs from './kbo-clubs-data.json' with {type:'json'};
import {kboStyles} from './kbo-theme.ts';

class GyolClubs extends LitElement {
  static properties={carousel:{type:Boolean}};
  declare carousel:boolean;
  static styles=[...kboStyles,css`
    .teams{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--ds-space-3)}
    .ds-card{padding:var(--ds-space-2) var(--ds-space-3);position:relative;text-align:left}
    .ds-card:hover{border-color:var(--ds-brand)}
    .ds-card button{margin-left:auto;position:static}
    .ds-card button::after{content:'';position:absolute;inset:0}
    .ds-card:has(:focus-visible){outline:3px solid var(--ds-brand)}
    .ds-card img{width:56px;height:50px;object-fit:contain}
    strong{font-size:18px;display:block;line-height:1.3}
    .titles{display:flex;gap:8px;align-items:baseline;border-top:1px solid var(--ds-line);margin-top:6px;padding-top:6px;font:var(--ds-caption)}
    .titles b{flex:none;color:var(--ds-brand)}
    small{display:block;color:var(--ds-body)}
    .note{margin:4px 0 12px}
    dl{margin-bottom:0} dl>div{display:grid;grid-template-columns:30% 1fr;gap:10px;border-top:1px solid var(--ds-line);padding:10px 0}
    dt{font-weight:650} dd{margin:0;overflow-wrap:anywhere} a{color:var(--ds-brand)}
    .ds-carousel{margin-top:12px}.ds-carousel-controls{gap:2px}
    @container(max-width:700px){
      .teams{grid-template-columns:minmax(0,1fr);gap:10px}
      .teams .row{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:8px}
      .ds-card img{width:48px;height:44px}
      .ds-card button{min-height:38px;padding-inline:10px}
      .ds-carousel-track .row{flex-direction:column;text-align:center}
      .ds-carousel-track button{margin:auto}
      .titles{font-size:13px}.titles span{min-width:0;overflow-wrap:anywhere}
      strong{font-size:16px}.ds-card{padding:12px;box-shadow:none}
      .ds-card small{font-size:12px}
      .note{font-size:13px}
    }
    @container(max-width:400px){.ds-carousel-track .titles{display:block}.ds-carousel-track .titles b{display:block}}
  `];
  constructor(){super();this.carousel=false;}
  private details(club:typeof clubs[number]) {
    const content=document.createElement('dl');
    render(html`${club.details.map(({label,value,link})=>html`<div><dt>${label}</dt><dd>${link?html`<a href=${link} target="_blank" rel="noopener noreferrer">${value} ↗</a>`:value}</dd></div>`)}`,content);
    const dialog=modal({id:'club',title:club.name,content});
    dialog.onclose=()=>dialog.remove();
    this.renderRoot.querySelector('.ds-root')!.append(dialog);
    dialog.showModal();
  }
  private clubCards() {
    return clubs.map(club=>{
      const open=button('상세',{variant:'soft',size:'sm',onClick:()=>this.details(club)});
      open.ariaLabel=`${club.name} 상세 정보`;
      open.setAttribute('aria-haspopup','dialog');
      const body=card();
      render(html`<div class="row"><img src=${club.logo} alt=""><span><strong>${club.name}</strong><small>${club.city} · ${club.year}년 창단</small></span>${open}</div>
        <div class="titles"><b>우승 ${club.count}</b><span>${club.years}${club.note?html`<small>${club.note}</small>`:''}</span></div>`,body);
      return body;
    });
  }
  render(){
    const cards=this.clubCards();
    if (!this.carousel) return html`<section class="ds-root" lang="ko"><h2>구단정보</h2><p class="note">구단을 선택하면 사무실, 홈페이지와 구단 관계자 정보를 볼 수 있습니다.</p><div class="teams">${cards}</div></section>`;
    const area=document.createElement('div');
    const display=(pair:boolean)=>{
      for(const item of cards) item.hidden=false;
      area.replaceChildren(carousel('구단 둘러보기',cards,pair?2:1));
    };
    display(true);
    return html`<section class="ds-root">${toggleSwitch('두 장씩 보기',true,display)}${area}</section>`;
  }
}
customElements.define('gyol-clubs',GyolClubs);
