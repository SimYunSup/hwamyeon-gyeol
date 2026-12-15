import {LitElement, css, html, unsafeCSS} from 'lit';
import * as ds from '../system/index.ts';
import styles from '../system/styles.css';

import {profiles,type ProfileId} from './profile.ts';

const service=document.body.dataset.service as ProfileId;
const screens=Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-screen-link]'),link=>({name:link.textContent!.replace(' 보기 ↗',''),href:link.href}));
const {items,details,noun,subject,info,choices:options,filters}=profiles[service];

function node<K extends keyof HTMLElementTagNameMap>(tag:K, ...children:(Node|string)[]) {
  const el = document.createElement(tag);
  el.append(...children);
  return el;
}

function row(...children:(Node|string)[]) {
  const el = node('div', ...children);
  el.className = 'row';
  return el;
}

function cover(title:string, index:number) {
  if(customElements.get(`gyol-${service}-slide`)) {
    const slide=document.createElement(`gyol-${service}-slide`);
    slide.setAttribute('index',String(index));
    return slide;
  }
  if(service!=='boardlife') return ds.card(node('strong',title),node('p',details[index]));
  const el = node('div',node('small',`보드게임 · ${details[index]}`),node('strong',title));
  el.className = 'cover';
  return el;
}

function stylePicker(target:HTMLElement, key:'chipStyle'|'badgeStyle', options:Record<string,string>) {
  const select = node('select');
  select.className = 'ds-input';
  for (const [value,label] of Object.entries(options)) select.add(new Option(label, value));
  select.onchange = () => {
    if (select.value) target.dataset[key] = select.value;
    else delete target.dataset[key];
  };
  return html`<label class="row">모양 ${select}</label>${target}`;
}

function choices(type:'radio'|'checkbox', label:string, items:string[]) {
  return html`<fieldset class="ds-choices"><legend>${label}</legend>
    ${items.map((item,i) => html`<label class="choice"><input type=${type} name="choice" value=${item}
      ?checked=${i === 0} ?disabled=${i === items.length - 1}>${item}</label>`)}
  </fieldset>`;
}

function sortedList() {
  const list = node('ol');
  const sort = (index:number) => {
    const titles = items.slice(0,3);
    if (index === 1) titles.reverse();
    if (index === 2) titles.sort((a,b) => a.localeCompare(b,'ko'));
    list.replaceChildren(...titles.map(title => node('li',title)));
  };
  sort(0);
  return {list,sort};
}

const examples = {
  button() {
    const total = node('output');
    let count = 0;
    function update(n:number) {
      count = Math.max(0, n);
      total.value = `선택한 ${noun} ${count}개`;
      remove.disabled = clear.disabled = count === 0;
    }
    const remove = ds.button('하나 빼기',{variant:'ghost', onClick:() => update(count - 1)});
    const clear = ds.button('비우기',{variant:'danger',type:'reset'});
    update(1);
    return html`<form @submit=${(e:SubmitEvent) => {e.preventDefault(); update(count + 1);}}
      @reset=${() => update(0)}>
      ${row(ds.button(`${noun} 추가`,{type:'submit',icon:node('span','＋')}),
        ds.button('2개 추가',{variant:'outline',onClick:() => update(count + 2)}),
        ds.button('3개 추가',{variant:'soft',onClick:() => update(count + 3)}),remove,clear)}
      ${row(...(['sm','md','lg','xl'] as const).map(size => ds.button(`${noun} 추가`,{
        size, icon:node('span','＋'), iconOnly:true, type:'submit',
      })),ds.button('선택 불가',{disabled:true}))}
      ${total}
    </form>`;
  },
  toggleSwitch() {
    const preview = node('div');
    const set = (enabled:boolean) => {preview.textContent = enabled ? `${items[0]} · ${details[0]}` : items[0];};
    set(true);
    return html`${row(ds.toggleSwitch('상세 정보 표시',true,set))}${preview}`;
  },
  selection() {
    const {list,sort} = sortedList();
    return html`${ds.selection(`${noun} 순서`,['기본 순','역순'],sort)}${list}`;
  },
  field() {
    const name = ds.field({id:'name',label:'이름',placeholder:'이름을 입력하세요'});
    const date = ds.field({id:'date',type:'date',label:'방문일'});
    const email = ds.field({id:'email',type:'email',label:'이메일',required:true,hint:'예: reader@example.org'});
    const branch = ds.field({id:'branch',label:subject,disabled:true});
    branch.input.value = items[0];
    const result = node('output');
    function check(e:SubmitEvent) {
      e.preventDefault();
      const error = !email.input.value ? '이메일을 입력하세요.' : email.input.validity.typeMismatch ? '이메일 형식을 확인하세요.' : '';
      email.setError(error);
      if (error) email.input.focus();
      result.value = error ? '' : '올바른 이메일 형식입니다.';
    }
    return html`<form novalidate @submit=${check} @input=${() => {result.value = '';}}>
      <div class="fields">${name.root}${branch.root}</div>${date.root}${email.root}
      ${row(ds.button('형식 확인',{type:'submit',variant:'outline'}),result)}
    </form>`;
  },
  inputGroup() {
    const search = ds.field({id:'query',type:'search',label:`${subject} 검색`,placeholder:`예: ${items[0]}`,borderless:true});
    const result = node('output',items.join(' · '));
    function filter(e:SubmitEvent) {
      e.preventDefault();
      result.value = items.filter(title => title.toLowerCase().includes(search.input.value.trim().toLowerCase())).join(' · ') || '일치하는 항목이 없습니다.';
    }
    return html`<form @submit=${filter}>${search.root.querySelector('label')}
      <div class="ds-input-group">${search.root}${ds.button('검색',{type:'submit',variant:'ghost'})}</div>
      ${result}</form>`;
  },
  textarea() {
    const memo = ds.field({id:'memo',type:'textarea',label:`${noun} 메모`,maxLength:80,placeholder:`${items[0]}에 대한 메모`});
    const count = node('output','0 / 80자');
    memo.input.oninput = () => {count.value = `${memo.input.value.length} / 80자`;};
    return html`${memo.root}${count}`;
  },
  checkbox() { return choices('checkbox','표시할 항목',filters); },
  radio() { return choices('radio','한 가지 선택',options); },
  select() {
    const {list,sort} = sortedList();
    return html`<label class="ds-field">${noun} 정렬<select class="ds-input"
      @change=${(e:Event) => sort((e.target as HTMLSelectElement).selectedIndex)}>
      <option>기본 순</option><option>역순</option><option>가나다순</option>
    </select></label>${list}`;
  },
  chips() {
    const group = node('div',
      ds.chips('format','한 가지 선택',options.map((label,i)=>({label,value:label,checked:i===0}))),
      ds.chips('topics','여러 가지 선택',filters.map((label,i)=>({label,value:label,checked:i===0})),true));
    group.className = 'stack';
    return stylePicker(group,'chipStyle',{'':'기본',underline:'밑줄',check:'체크',solid:'채움',box:'상자'});
  },
  removableChip() {
    const group = row();
    const reset = ds.button('모두 복원',{variant:'soft',size:'sm',onClick:restore});
    function restore() {
      group.replaceChildren(...filters.slice(0,3).map(label => {
        const chip = ds.removableChip(label,() => {
          const next = chip.nextElementSibling || chip.previousElementSibling;
          chip.remove();
          reset.disabled = false;
          if (!next) group.textContent = '적용한 조건이 없습니다.';
          (next instanceof HTMLElement ? next : reset).focus();
        });
        return chip;
      }));
      reset.disabled = true;
      group.querySelector('button')?.focus();
    }
    restore();
    return html`${group}${row(reset)}`;
  },
  stepper() {
    const total = node('output',items[0]);
    return row(ds.stepper({label:`${noun} 순번`,max:items.length,onChange:n => {total.value = items[n-1];}}),total);
  },
  stepSlider() {
    const preview = node('div',items[0]);
    const resize = (index:number) => {preview.style.fontSize = `${12 + index * 2}px`;};
    resize(2);
    const slider = ds.stepSlider({label:'글자 크기',options:['12','14','16','18','20'],index:2,onChange:resize});
    return html`${preview}${slider.root}`;
  },
  ratingInput() { return ds.ratingInput(`${noun}에 별점 주기`,0,undefined,service==='boardlife'?{count:10,max:10}:{}); },
  link() {
    return html`<nav class="row" aria-label="화면 예시">${screens.map(s=>html`<a href=${s.href}>${s.name}</a>`)}</nav>`;
  },
  cardLink() {
    return row(...screens.map(s=>ds.cardLink(s.href,[s.name,node('span','→')])));
  },
  linkDropdown() {
    return row(ds.linkDropdown('다른 화면 보기',screens[0].href,screens));
  },
  tabs() {
    return ds.tabs(`${noun} 정보`,items.slice(0,3).map((label,i)=>({label,panel:node('div',details[i])})));
  },
  pagination() {
    const result = node('output');
    const size=items.length>2?2:1;
    const pages=Math.ceil(items.length/size);
    function show(page:number) {result.value = `${page} / ${pages}쪽 · ${items.slice((page-1)*size,page*size).join(', ')}`;}
    show(1);
    return html`${result}${ds.pagination(`${noun} 목록`,pages,1,show)}`;
  },
  stepIndicator() {
    const labels = ['선택','확인','완료'];
    let current = 1;
    const steps = node('div',ds.stepIndicator(labels,current));
    const prev = ds.button('이전 단계',{variant:'outline',onClick:() => move(-1)});
    const next = ds.button('다음 단계',{onClick:() => move(1)});
    function move(delta:number) {
      current += delta;
      steps.replaceChildren(ds.stepIndicator(labels,current));
      prev.disabled = current === 0;
      next.disabled = current === labels.length - 1;
      if (prev.disabled) next.focus();
      if (next.disabled) prev.focus();
    }
    return html`${steps}${row(prev,next)}`;
  },
  carousel() {
    if(service==='kbo') return html`<gyol-clubs carousel></gyol-clubs>`;
    const display = (size:number) => ds.carousel(`${noun} 둘러보기`,items.map(cover),size);
    if(items.length===2) return display(1);
    const area = node('div',display(2));
    return html`${row(ds.toggleSwitch('두 장씩 보기',true,on => area.replaceChildren(display(on ? 2 : 1))))}${area}`;
  },
  badge() {
    const badges = row(ds.badge(noun),ds.badge('완료','success'),ds.badge('확인 필요','attention'),
      ds.badge('중단','danger'),ds.badge('종료','neutral'));
    return stylePicker(badges,'badgeStyle',{'':'기본',outline:'외곽선',status:'상태 점',index:'색인',plain:'글자'});
  },
  dataTable() {
    return ds.dataTable(`${noun} 정보`,[subject,'상세 정보'],items.slice(0,4).map((title,i)=>[title,details[i]]),{emphasis:1});
  },
  card() {
    const save = ds.button('관심 등록',{variant:'outline',size:'sm',onClick() {
      const saved = save.getAttribute('aria-pressed') !== 'true';
      save.setAttribute('aria-pressed',String(saved));
      save.dataset.variant = saved ? 'primary' : 'outline';
      save.textContent = saved ? '관심 해제' : '관심 등록';
    }});
    save.setAttribute('aria-pressed','false');
    return ds.card(row(node('strong',items[0]),ds.badge(noun)),node('p',details[0]),save);
  },
  disclosure() {
    return html`<details><summary>${noun} 안내</summary><p>${info}</p></details>`;
  },
  rating() {
    if (service==='garden') return html`${[2,3,5].map(value=>html`<gyol-garden-rating value=${value}></gyol-garden-rating>`)}`;
    if (service==='danawa') return html`<gyol-danawa-rating></gyol-danawa-rating>`;
    if (service==='boardlife') return html`<gyol-game-rating></gyol-game-rating>`;
    return row('평균 평점',ds.rating('평균 평점',9.3));
  },
  tooltip() {
    const text = node('div',items[0]);
    let large = false;
    const trigger = ds.button('큰 글씨',{variant:'outline',onClick() {
      large = !large;
      trigger.setAttribute('aria-pressed',String(large));
      text.style.fontSize = large ? '22px' : '';
    }});
    trigger.setAttribute('aria-pressed','false');
    return html`${text}${row(ds.tooltip(trigger,'본문 글자 크기를 바꿉니다.'))}`;
  },
  popover() {
    const trigger = ds.button(`${noun} 안내`,{variant:'outline'});
    return row(trigger,ds.popover(trigger,info));
  },
  modal() {
    const detail = ds.modal({id:'info',title:items[0],content:node('p',info)});
    const media = ds.modal({id:'media',title:`${noun} 크게 보기`,presentation:'media',content:cover(items[0],0)});
    return row(ds.button(`${noun} 소개`,{onClick:() => detail.showModal()}),
      ds.button('크게 보기',{variant:'outline',onClick:() => media.showModal()}),detail,media);
  },
  confirmDialog() {
    const result = node('output',items[0]);
    const discard = ds.confirmDialog({id:'discard',title:'관심 목록에서 지울까요?',description:items[0],
      confirm:'지우기',danger:true,onConfirm:() => {
        result.value = '목록이 비어 있습니다.';
        erase.disabled = true;
        restart.focus();
      }});
    const erase = ds.button('지우기',{variant:'danger',onClick:() => discard.showModal()});
    const restart = ds.button('다시 시작',{variant:'ghost',onClick() {
      result.value = items[0];
      erase.disabled = false;
    }});
    return html`${result}${row(erase,restart)}${discard}`;
  },
  notification() {
    const message = ds.notification();
    const bookmark = ds.button('관심 등록',{onClick() {
      const add = bookmark.textContent === '관심 등록';
      bookmark.textContent = add ? '관심 해제' : '관심 등록';
      message.show(add ? '관심 목록에 추가했습니다.' : '관심 목록에서 제거했습니다.');
    }});
    return html`${row(items[0],bookmark)}${message.root}`;
  },
  snackbar() {
    const message = ds.notification();
    const note = node('span',`메모 · ${items[0]}`);
    const remove = ds.button('메모 지우기',{variant:'outline',onClick() {
      note.hidden = remove.hidden = true;
      message.show('메모를 지웠습니다.',{label:'실행 취소',run() {
        note.hidden = remove.hidden = false;
        remove.focus();
      }});
      message.root.querySelector('button')?.focus();
    }});
    return html`${row(note,remove)}${message.root}`;
  },
  spinner() {
    const loading = ds.spinner('목록을 불러오는 중');
    return html`${row(ds.toggleSwitch('로딩 표시',true,on => {loading.hidden = !on;}))}${loading}`;
  },
} satisfies Record<keyof typeof ds | 'link' | 'checkbox' | 'radio' | 'select' | 'textarea' | 'inputGroup' | 'disclosure' | 'snackbar', () => unknown>;

class GyolExample extends LitElement {
  static properties = {component:{type:String}};
  declare component:keyof typeof examples;

  // The page supplies the token defaults. A nested .ds-root would reset host overrides.
  static styles = [unsafeCSS(styles), css`
    :host { display:block; min-width:0; font:var(--ds-text); color:var(--ds-ink); letter-spacing:-.025em; word-break:keep-all; overflow-wrap:anywhere; }
    *, *::before, *::after { box-sizing:border-box; }
    [hidden] { display:none !important; }
    :focus-visible { outline:3px solid var(--ds-accent-ink); outline-offset:3px; }
    .stack, form, .fields { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--ds-space-3); }
    .fields { grid-template-columns:repeat(auto-fit,minmax(min(125px,100%),1fr)); }
    .row, .choice { display:flex; flex-wrap:wrap; align-items:center; gap:var(--ds-space-2); }
    .row select { width:auto; }
    .choice, summary { cursor:pointer; min-height:var(--ds-md); font:var(--ds-label); }
    .choice:has(:disabled) { color:var(--ds-muted); cursor:not-allowed; }
    .choice input { width:18px; height:18px; margin:0; accent-color:var(--ds-brand); }
    .ds-input-group { padding-inline-end:4px; border-radius:var(--ds-field-radius,var(--ds-radius-sm)); }
    .ds-card { padding:var(--ds-space-4); }
    .ds-badge { cursor:default; }
    .ds-tooltip, .ds-link-dropdown { max-width:100%; }
    .ds-pagination { gap:4px; }
    .ds-steps li + li::before { width:12px; }
    .ds-tabs [role=tab], .ds-tab { padding-inline:12px; }
    ol:not(.ds-steps) { margin:0; padding-inline-start:24px; }
    p, output, ol:not(.ds-steps) { font:var(--ds-caption); color:var(--ds-body); }
    nav.row a { color:var(--ds-accent-ink); text-underline-offset:4px; padding-block:8px; }
    .cover { display:grid; place-items:center; align-content:center; gap:10px; min-height:156px; padding:14px; text-align:center;
      font:var(--ds-title); color:var(--ds-on-brand); border-radius:var(--ds-radius-sm); background:var(--ds-brand); }
    .cover small {font:var(--ds-caption)}
    .ds-carousel-track {gap:10px}
    .ds-carousel-controls {gap:2px}
    .ds-tabs [role=tablist] {overflow-x:auto}
    .ds-dialog .cover { width:min(70vw,400px); min-height:min(60dvh,540px); font:var(--ds-display); border-radius:0; }
  `];

  render() {
    if (!Object.hasOwn(examples,this.component)) return html`등록되지 않은 예시입니다.`;
    return html`<div class="stack">${examples[this.component]()}</div>`;
  }
}
customElements.define('gyol-example',GyolExample);
