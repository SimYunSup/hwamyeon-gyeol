import {LitElement,css,html,nothing} from 'lit';
import data from './kongjak-data.json' with {type:'json'};

const common=css`
  :host{display:block;container-type:inline-size;min-width:0;color-scheme:light;
    font:15px/1.65 'Pretendard Variable',Pretendard,'Apple SD Gothic Neo','Malgun Gothic',Arial,sans-serif;
    letter-spacing:-.025em;text-align:left;word-break:keep-all;overflow-wrap:anywhere;color:var(--kj-ink,#202124)}
  :host([dark]){color-scheme:dark;--kj-ink:#f1f2f3;--kj-soft:#a9adb1;--kj-copy:#d0d4d9;--kj-brand:#8aadd4;
    --kj-bg:#17191b;--kj-card:#1c1e20;--kj-pale:#24272a;--kj-line:#34383c;--kj-tint:#212d3b;--kj-gallery:#252834}
  *,*::before,*::after{box-sizing:border-box}
  :focus-visible{outline:3px solid var(--kj-brand,#315d91);outline-offset:3px}
  a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}
  button{font:inherit;cursor:pointer;color:inherit;padding:0;border:0;background:none}
  button:hover{background:var(--kj-tint,#e2ebf9)}
  img{display:block;max-width:100%}
  h1,h2,h3,p,ul,ol,figure{margin:0;padding:0}ul,ol{list-style:none}
  h1,h2,h3{font-family:Paperlogy,'Pretendard Variable',Arial,'Malgun Gothic',sans-serif;line-height:1.35;letter-spacing:-.045em}
  .accent{color:var(--kj-brand,#315d91)}
  .meta{font:13px/1.5 'JetBrains Mono',Consolas,monospace;letter-spacing:0;color:var(--kj-brand,#315d91)}
`;
class ThemeButton extends LitElement{
  static properties={dark:{type:Boolean,reflect:true}};
  declare dark:boolean;
  static styles=[common,css`
    :host{width:40px}button{display:grid;place-items:center;width:40px;height:40px;border-radius:4px;background:var(--kj-bg,white)}
    button:hover{box-shadow:inset 0 0 0 1px var(--kj-brand,#315d91);background:var(--kj-bg,white)}img{height:16px}
  `];
  private toggle(){
    this.dark=!this.dark;
    this.dispatchEvent(new CustomEvent('kongjak-theme',{detail:this.dark,bubbles:true,composed:true}));
  }
  render(){return html`<button aria-label=${this.dark?'밝은 테마로 전환':'어두운 테마로 전환'} @click=${this.toggle}>
    <img src=${(this.dark?data.dark:data.light).icon} alt=""></button>`}
}
class PortfolioHeader extends LitElement{
  static properties={dark:{type:Boolean,reflect:true},current:{type:String}};
  declare dark:boolean;declare current:string;
  static styles=[common,css`
    header,nav{display:flex;align-items:center}header{justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--kj-line,#dce1e6);background:var(--kj-bg,white)}
    nav{gap:clamp(12px,3cqw,38px);font-size:14px;color:var(--kj-copy,#41464b);margin-left:auto}
    a{display:flex;align-items:center;min-height:40px}a[aria-current]{color:var(--kj-brand,#315d91);font-weight:700;text-decoration:underline;text-underline-offset:9px;text-decoration-thickness:2px}
    @container(max-width:470px){header{flex-wrap:wrap;gap:0}nav{order:1;width:100%;justify-content:space-between}}
  `];
  render(){return html`<header>
    <a href=${data.home.url} target="_blank" rel="noopener noreferrer" aria-label="공우진 포트폴리오 처음으로"><img width="92" src=${(this.dark?data.dark:data.light).brand} alt=${data.home.text}></a>
    <nav aria-label="섹션 이동">${data.nav.map(item=>html`<a href=${item.url} target="_blank" rel="noopener noreferrer"
      aria-current=${item.url.endsWith('#'+this.current)?'location':nothing}>${item.text}</a>`)}</nav>
    <gyol-kongjak-theme .dark=${this.dark} @kongjak-theme=${(event:CustomEvent<boolean>)=>this.dark=event.detail}></gyol-kongjak-theme>
  </header>`}
}
class Technology extends LitElement{
  static styles=[common,css`
    :host{display:inline-block;container-type:normal;border-radius:999px;border:1px solid var(--kj-line,#e6e9ed);background:var(--kj-pale,#f6f7f8);color:var(--kj-copy,#41464b);font-size:12px;line-height:1.5;padding:4px 10px;letter-spacing:0}
  `];
  render(){return html`<slot>Kotlin</slot>`}
}
const captions=[['홈','전체 서비스','학교 게시판'],['홈','공지 목록','공지 상세']];
class AppGallery extends LitElement{
  static properties={project:{type:Number},index:{state:true}};
  declare project:number;declare index:number;
  constructor(){super();this.project=0;this.index=0}
  static styles=[common,css`
    figure{background:var(--kj-gallery,linear-gradient(145deg,#f7f4fe,#e8e1f8));padding:clamp(18px,5cqw,28px) 0 0}
    .board{background:var(--kj-gallery,linear-gradient(145deg,#f1f5ff,#dce6fb))}
    .shots{display:flex;align-items:center;justify-content:center;gap:4cqw;height:min(63cqw,334px)}
    img{height:76%;width:auto;max-width:26%;object-fit:contain;filter:drop-shadow(0 6px 7px #20204221)}
    .board img{border-radius:6px}
    [data-current]{height:100%;max-width:31%;filter:drop-shadow(0 9px 12px #20204233)}
    figcaption{margin:16px auto 0;display:flex;align-items:center;justify-content:center;gap:12px;padding-bottom:14px}
    button{display:grid;place-items:center;min-width:44px;min-height:44px;border-radius:5px;font:19px/1 Arial,sans-serif;background:var(--kj-card,#fff);border:1px solid var(--kj-line,#d5daea)}
    button:hover{border-color:var(--kj-brand,#315d91)}
    span{min-width:110px;font-size:13px;text-align:center}b{font-variant-numeric:tabular-nums;margin-left:8px}
    @container(max-width:300px){figcaption{gap:4px}span{min-width:100px}}
  `];
  render(){
    const shots=data.galleries[this.project];
    const name=data.projects[this.project].text;
    const offset=(n:number)=>(this.index+n+shots.length)%shots.length;
    return html`<figure class=${this.project?'board':''} aria-label="${name} 앱 화면" aria-roledescription="캐러셀">
      <div class="shots">${[-1,0,1].map(n=>{
        const i=offset(n),shot=shots[i];
        return html`<img src=${shot.src} alt="${shot.alt} · ${captions[this.project][i]}" ?data-current=${n===0}>`;
      })}</div>
      <figcaption><button aria-label="${name} 이전 이미지" @click=${()=>this.index=offset(-1)}>←</button>
        <span aria-live="polite" aria-atomic="true">${captions[this.project][this.index]}<b>${this.index+1} / ${shots.length}</b></span>
        <button aria-label="${name} 다음 이미지" @click=${()=>this.index=offset(1)}>→</button></figcaption>
    </figure>`;
  }
}
class ProjectCard extends LitElement{
  static properties={project:{type:Number}};
  declare project:number;
  constructor(){super();this.project=2}
  static styles=[common,css`
    article{overflow:hidden;display:flex;flex-direction:column;background:var(--kj-card,white);border:1px solid var(--kj-line,#dce1e6);border-radius:10px;height:100%}
    section{display:flex;flex:auto;flex-direction:column;align-items:start;padding:clamp(16px,5cqw,26px);gap:12px}
    h3{width:100%;font-size:clamp(20px,5.2cqw,28px)}
    a{display:flex;align-items:center;justify-content:space-between;gap:12px}
    a span{font:600 13px/1.4 Arial,sans-serif;white-space:nowrap;letter-spacing:0}
    .role{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;font-size:13px;color:var(--kj-soft,#606773)}
    p{color:var(--kj-copy,#41464b);font-size:15px;line-height:1.75}
    ul{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto;padding-top:4px}
    @container(max-width:360px){p{font-size:14px}a{flex-wrap:wrap;gap:4px 10px}}
  `];
  render(){
    const item=data.projects[this.project];
    return html`<article><slot></slot><section>
      <h3><a href=${item.url} target="_blank" rel="noopener noreferrer">${item.text}<span class="accent">GitHub ↗</span></a></h3>
      <div class="role"><strong class="accent">${item.category}</strong>${item.role}</div>
      <p>${item.description}</p><ul>${item.tech.map(t=>html`<li><gyol-kongjak-tech>${t}</gyol-kongjak-tech></li>`)}</ul>
    </section></article>`;
  }
}
const screen=css`
  :host{background:var(--kj-bg,white)}
  .page{max-width:1120px;margin:auto;padding:0 12px 28px}
  h1{font-size:clamp(28px,3.6cqw,38px)}
  h2{font-size:23px}
  @container(max-width:600px){.page{padding-inline:4px}}
`;
class Projects extends LitElement{
  static styles=[common,screen,css`
    .heading{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 20px;margin:28px 0 22px}
    .heading p{font-size:15px;color:var(--kj-soft,#606773)}
    .apps,.more{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
    .more{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
    .other{display:flex;gap:12px;align-items:baseline;justify-content:space-between;margin:36px 0 16px;flex-wrap:wrap}
    .other a{font-weight:600;font-size:14px}
    @container(max-width:940px){.more{grid-template-columns:1fr}.apps{gap:12px}}
    @container(max-width:700px){.apps{grid-template-columns:1fr}.heading{margin:20px 0 16px}}
  `];
  render(){return html`<main class="page" @kongjak-theme=${(e:CustomEvent<boolean>)=>this.toggleAttribute('dark',e.detail)}>
    <gyol-kongjak-header current="projects"></gyol-kongjak-header>
    <div class="heading"><h1>프로젝트</h1><p>${data.subtitle}</p></div>
    <div class="apps">${data.galleries.map((_,index)=>html`<gyol-kongjak-card .project=${index}><gyol-kongjak-gallery .project=${index}></gyol-kongjak-gallery></gyol-kongjak-card>`)}</div>
    <div class="other"><h2>다른 프로젝트</h2><a class="accent" href=${data.more.url} target="_blank" rel="noopener noreferrer">${data.more.text}</a></div>
    <div class="more">${data.projects.slice(data.galleries.length).map((_,index)=>html`<gyol-kongjak-card .project=${index+data.galleries.length}></gyol-kongjak-card>`)}</div>
  </main>`}
}
const roles=data.roles.toSorted((a,b)=>parseInt(b.period)-parseInt(a.period));
class Timeline extends LitElement{
  static styles=[common,css`
    li{display:grid;position:relative;grid-template-columns:122px minmax(0,1fr);gap:20px;padding:15px 0 15px 22px}
    li::before{content:'';position:absolute;left:4px;top:0;bottom:0;width:1px;background:var(--kj-line,#ced9e7)}
    li:first-child::before{top:24px}li:last-child::before{bottom:auto;height:24px}
    li::after{content:'';position:absolute;top:21px;left:0;width:9px;height:9px;border-radius:50%;border:2px solid var(--kj-brand,#315d91);background:var(--kj-bg,white)}
    li.current::after{background:var(--kj-brand,#315d91)}
    .meta{padding-top:1px}h3{font-size:17px;letter-spacing:-.02em}p{font-size:14px;color:var(--kj-soft,#606773);margin-top:4px}
    @container(max-width:432px){li{grid-template-columns:1fr;gap:4px}}
  `];
  render(){return html`<ol>${roles.map(r=>html`<li class=${r.period.includes('현재')?'current':''}>
    <span class="meta">${r.period}</span><div><h3>${r.role}</h3><p>${r.url?html`<a href=${r.url} target="_blank" rel="noopener noreferrer">${r.team} ↗</a>`:r.team}</p></div>
  </li>`)}</ol>`}
}
const contributions=Map.groupBy(data.contributions,c=>c.repo);
class Contributions extends LitElement{
  static styles=[common,css`
    section{padding:15px 0 10px}section+section{border-top:1px solid var(--kj-line,#dce1e6)}
    h3{font-size:18px;letter-spacing:-.02em;margin-bottom:6px}
    a{display:grid;align-items:center;grid-template-columns:auto 1fr auto;gap:12px;min-height:52px;padding:8px 0;color:var(--kj-copy,#41464b)}
    .meta{min-width:38px}a span:last-child{font-size:17px}
  `];
  render(){return html`${Array.from(contributions,([repo,changes])=>html`<section><h3>${repo}</h3>
    ${changes.map(change=>html`<a href=${change.url} target="_blank" rel="noopener noreferrer">
      <span class="meta">#${change.url.split('/').at(-1)}</span>${change.description}<span class="accent" aria-hidden="true">↗</span>
    </a>`)}</section>`)}`}
}
class Portfolio extends LitElement{
  static styles=[common,screen,css`
    .intro,.columns{display:grid;grid-template-columns:1.1fr 1fr;gap:clamp(28px,5cqw,68px)}
    .intro{margin:30px 0 36px;padding:clamp(22px,3.3cqw,38px);background:var(--kj-tint,#eef4fb);border-radius:10px;align-items:center;grid-template-columns:.8fr 1.2fr}
    h1{font-size:16px;margin-bottom:12px}
    .intro h2{white-space:pre-line;font-size:clamp(26px,3.5cqw,38px);letter-spacing:-.055em}
    .intro p{font-size:16px;line-height:1.8;color:var(--kj-copy,#41464b)}.intro p+p{margin-top:10px}
    .intro a{text-decoration:underline;text-underline-offset:4px}
    .columns h2{font-size:22px;border-bottom:2px solid var(--kj-ink,#202124);padding-bottom:14px;margin-bottom:8px}
    .columns span{font-size:14px;letter-spacing:0;margin-left:10px}
    @container(max-width:880px){.columns{grid-template-columns:1fr 1fr;gap:24px}.intro{grid-template-columns:.85fr 1.15fr}.intro p{font-size:14px}}
    @container(max-width:680px){.columns,.intro{grid-template-columns:1fr}.intro{gap:16px;margin:20px 0 24px}}
  `];
  render(){
    const [first,last]=data.bio[0].split(data.lab.text);
    return html`<main class="page" @kongjak-theme=${(e:CustomEvent<boolean>)=>this.toggleAttribute('dark',e.detail)}>
      <gyol-kongjak-header current="about"></gyol-kongjak-header>
      <section class="intro"><div><h1 class="accent">공우진 · Android 개발자</h1><h2>${data.headline}</h2></div>
        <div><p>${first}<a class="accent" href=${data.lab.url} target="_blank" rel="noopener noreferrer">${data.lab.text}</a>${last}</p><p>${data.bio[1]}</p></div>
      </section>
      <div class="columns"><section><h2>활동 이력<span class="accent">${roles.length}개 역할</span></h2><gyol-kongjak-timeline></gyol-kongjak-timeline></section>
        <section><h2>오픈소스 기여<span class="accent">${data.contributions.length}건</span></h2><gyol-kongjak-contributions></gyol-kongjak-contributions></section>
      </div>
    </main>`;
  }
}
customElements.define('gyol-kongjak-theme',ThemeButton);
customElements.define('gyol-kongjak-header',PortfolioHeader);
customElements.define('gyol-kongjak-tech',Technology);
customElements.define('gyol-kongjak-gallery',AppGallery);
customElements.define('gyol-kongjak-card',ProjectCard);
customElements.define('gyol-kongjak-timeline',Timeline);
customElements.define('gyol-kongjak-contributions',Contributions);
customElements.define('gyol-projects',Projects);
customElements.define('gyol-portfolio',Portfolio);
