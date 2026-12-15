import {LitElement, css, html, unsafeCSS} from 'lit';
import * as ds from '../system/index.ts';
import styles from '../system/styles.css';

const books = ['계절의 기록', '작은 정원', '바다의 문장', '달빛 산책', '숲의 시간', '도시의 밤'];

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
  const el = node('div', title);
  el.className = 'cover';
  el.style.setProperty('--angle', `${index * 45}deg`);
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

function readingList() {
  const list = node('ol');
  const sort = (index:number) => {
    const titles = books.slice(0,3);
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
      total.value = `장바구니 ${count}권`;
      remove.disabled = clear.disabled = count === 0;
    }
    const remove = ds.button('한 권 빼기',{variant:'ghost', onClick:() => update(count - 1)});
    const clear = ds.button('비우기',{variant:'danger',type:'reset'});
    update(1);
    return html`<form @submit=${(e:SubmitEvent) => {e.preventDefault(); update(count + 1);}}
      @reset=${() => update(0)}>
      ${row(ds.button('담기',{type:'submit',icon:node('span','＋')}),
        ds.button('두 권 담기',{variant:'outline',onClick:() => update(count + 2)}),
        ds.button('세 권 담기',{variant:'soft',onClick:() => update(count + 3)}),remove,clear)}
      ${row(...(['sm','md','lg','xl'] as const).map(size => ds.button('한 권 담기',{
        size, icon:node('span','＋'), iconOnly:true, type:'submit',
      })),ds.button('품절',{disabled:true}))}
      ${total}
    </form>`;
  },
  toggleSwitch() {
    const preview = node('div');
    const set = (enabled:boolean) => {preview.textContent = enabled ? `${books[0]} · 12,000원` : books[0];};
    set(true);
    return html`${row(ds.toggleSwitch('가격 표시',true,set))}${preview}`;
  },
  selection() {
    const {list,sort} = readingList();
    return html`${ds.selection('출간 순서',['오래된 순','최신순'],sort)}${list}`;
  },
  field() {
    const name = ds.field({id:'name',label:'이름',placeholder:'이름을 입력하세요'});
    const date = ds.field({id:'date',type:'date',label:'방문일'});
    const email = ds.field({id:'email',type:'email',label:'이메일',required:true,hint:'예: reader@example.org'});
    const branch = ds.field({id:'branch',label:'수령처',disabled:true});
    branch.input.value = '본관';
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
    const search = ds.field({id:'query',type:'search',label:'책 제목 검색',placeholder:'예: 바다',borderless:true});
    const result = node('output',books.join(' · '));
    function filter(e:SubmitEvent) {
      e.preventDefault();
      result.value = books.filter(title => title.includes(search.input.value.trim())).join(' · ') || '일치하는 책이 없습니다.';
    }
    return html`<form @submit=${filter}>${search.root.querySelector('label')}
      <div class="ds-input-group">${search.root}${ds.button('검색',{type:'submit',variant:'ghost'})}</div>
      ${result}</form>`;
  },
  textarea() {
    const memo = ds.field({id:'memo',type:'textarea',label:'독서 메모',maxLength:80,placeholder:'기억하고 싶은 문장을 적어 보세요.'});
    const count = node('output','0 / 80자');
    memo.input.oninput = () => {count.value = `${memo.input.value.length} / 80자`;};
    return html`${memo.root}${count}`;
  },
  checkbox() { return choices('checkbox','관심 분야',['소설','시','에세이','과학']); },
  radio() { return choices('radio','수령 방법',['택배','방문','퀵 배송']); },
  select() {
    const {list,sort} = readingList();
    return html`<label class="ds-field">책 정렬<select class="ds-input"
      @change=${(e:Event) => sort((e.target as HTMLSelectElement).selectedIndex)}>
      <option>오래된 순</option><option>최신순</option><option>가나다순</option>
    </select></label>${list}`;
  },
  chips() {
    const group = node('div',ds.chips('format','판형 한 가지',[
      {label:'종이책',value:'paper',checked:true},{label:'전자책',value:'digital'},{label:'양장본',value:'hard',disabled:true},
    ]),ds.chips('topics','주제 여러 가지',[
      {label:'여행',value:'travel',checked:true},{label:'자연',value:'nature'},{label:'예술',value:'art'},
    ],true));
    group.className = 'stack';
    return stylePicker(group,'chipStyle',{'':'기본',underline:'밑줄',check:'체크',solid:'채움',box:'상자'});
  },
  removableChip() {
    const group = row();
    const reset = ds.button('모두 복원',{variant:'soft',size:'sm',onClick:restore});
    function restore() {
      group.replaceChildren(...['소설','종이책','국내 도서'].map(label => {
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
    const total = node('output','12,000원');
    return row(ds.stepper({label:'도서 수량',max:10,onChange:n => {total.value = `${(12000*n).toLocaleString('ko-KR')}원`;}}),total);
  },
  stepSlider() {
    const preview = node('div','바람이 책장을 넘겼다.');
    const resize = (index:number) => {preview.style.fontSize = `${12 + index * 2}px`;};
    resize(2);
    const slider = ds.stepSlider({label:'글자 크기',options:['12','14','16','18','20'],index:2,onChange:resize});
    return html`${preview}${slider.root}`;
  },
  ratingInput() { return ds.ratingInput('이 책에 별점 주기'); },
  link() {
    return html`<nav class="row" aria-label="입력 예시"><a href="/components#field">입력 필드</a>
      <a href="/components#checkbox">체크박스</a><a href="/components#select">선택 목록</a></nav>`;
  },
  cardLink() {
    return row(ds.cardLink('/components#cardLink',['카드 링크',ds.badge('현재')],true),
      ds.cardLink('/components#card',['카드 보기',node('span','→')]));
  },
  linkDropdown() {
    return row(ds.linkDropdown('다른 탐색 예시','/components#linkDropdown',[
      {name:'펼침 링크',href:'/components#linkDropdown'},{name:'카드 링크',href:'/components#cardLink'},
      {name:'탭',href:'/components#tabs'},
    ]));
  },
  tabs() {
    return ds.tabs('도서 정보',[
      {label:'책 소개',panel:node('div','작은 정원에서 보낸 사계절을 담은 그림 에세이입니다.')},
      {label:'목차',panel:node('div','봄의 씨앗 · 한낮의 그늘 · 가을걷이 · 겨울잠')},
      {label:'서지 정보',panel:node('div','양장본 · 184쪽 · 128 × 188 mm')},
    ]);
  },
  pagination() {
    const result = node('output');
    function show(page:number) {result.value = `${page} / 3쪽 · ${books.slice((page-1)*2,page*2).join(', ')}`;}
    show(1);
    return html`${result}${ds.pagination('도서 목록',3,1,show)}`;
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
    const display = (size:number) => ds.carousel('추천 도서',books.slice(0,4).map(cover),size);
    const area = node('div',display(2));
    return html`${row(ds.toggleSwitch('두 권씩 보기',true,on => area.replaceChildren(display(on ? 2 : 1))))}${area}`;
  },
  badge() {
    const badges = row(ds.badge('신간'),ds.badge('판매 중','success'),ds.badge('마감 임박','attention'),
      ds.badge('품절','danger'),ds.badge('절판','neutral'));
    return stylePicker(badges,'badgeStyle',{'':'기본',outline:'외곽선',status:'상태 점',index:'색인',plain:'글자'});
  },
  card() {
    const save = ds.button('책장에 담기',{variant:'outline',size:'sm',onClick() {
      const saved = save.getAttribute('aria-pressed') !== 'true';
      save.setAttribute('aria-pressed',String(saved));
      save.dataset.variant = saved ? 'primary' : 'outline';
      save.textContent = saved ? '책장에서 빼기' : '책장에 담기';
    }});
    save.setAttribute('aria-pressed','false');
    return ds.card(row(node('strong',books[0]),ds.badge('신간')),node('p','계절마다 달라지는 숲의 표정을 기록한 산문집.'),save);
  },
  disclosure() {
    return html`<details><summary>대출 기간을 연장하려면?</summary>
      <p>반납일 전에 내 서재에서 ‘기간 연장’을 선택하세요. 예약자가 없는 책은 한 번에 7일씩 연장할 수 있습니다.</p>
    </details>`;
  },
  rating() { return html`${row('독자 평점',ds.rating('독자 평점',7.5))}${row('내 평점',ds.rating('내 평점',10))}`; },
  tooltip() {
    const text = node('div','햇살이 창가에 오래 머물렀다.');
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
    const trigger = ds.button('배송비 안내',{variant:'outline'});
    return row(trigger,ds.popover(trigger,'기본 배송비는 3,000원입니다. 3만 원 이상 구매하면 무료로 배송합니다.'));
  },
  modal() {
    const info = ds.modal({id:'info',title:books[0],content:node('p','겨울에서 봄으로, 한 해 동안 숲을 거닐며 쓴 열두 편의 산문을 소개합니다.')});
    const media = ds.modal({id:'media',title:'표지 크게 보기',presentation:'media',content:cover(books[0],0)});
    return row(ds.button('책 소개',{onClick:() => info.showModal()}),
      ds.button('표지 보기',{variant:'outline',onClick:() => media.showModal()}),info,media);
  },
  confirmDialog() {
    const result = node('output','읽는 중 · 계절의 기록');
    const finish = ds.confirmDialog({id:'finish',title:'다 읽은 책으로 옮길까요?',description:'읽는 중 목록에서 빠지고 완독으로 표시됩니다.',
      confirm:'옮기기',onConfirm:() => {result.value = '완독 · 계절의 기록'; move.disabled = true; restart.focus();}});
    const discard = ds.confirmDialog({id:'discard',title:'독서 기록을 지울까요?',description:'이 책의 읽기 상태가 사라집니다. 다시 시작하면 기록을 복원할 수 있습니다.',
      confirm:'지우기',danger:true,onConfirm:() => {
        result.value = '독서 기록이 없습니다.';
        move.disabled = erase.disabled = true;
        restart.focus();
      }});
    const move = ds.button('완독 처리',{onClick:() => finish.showModal()});
    const erase = ds.button('지우기',{variant:'danger',onClick:() => discard.showModal()});
    const restart = ds.button('다시 시작',{variant:'ghost',onClick() {
      result.value = '읽는 중 · 계절의 기록';
      move.disabled = erase.disabled = false;
    }});
    return html`${result}${row(move,erase,restart)}${finish}${discard}`;
  },
  notification() {
    const message = ds.notification();
    const bookmark = ds.button('책갈피 추가',{onClick() {
      const add = bookmark.textContent === '책갈피 추가';
      bookmark.textContent = add ? '책갈피 제거' : '책갈피 추가';
      message.show(add ? '32쪽에 책갈피를 추가했습니다.' : '32쪽의 책갈피를 제거했습니다.');
    }});
    return html`${row('계절의 기록 · 32쪽',bookmark)}${message.root}`;
  },
  snackbar() {
    const message = ds.notification();
    const note = node('span','메모 · 32쪽 다시 읽기');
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
    .cover { display:grid; place-items:center; min-height:148px; padding:16px; text-align:center;
      font:var(--ds-title); color:var(--ds-on-brand); border-radius:var(--ds-radius-sm);
      background:linear-gradient(var(--angle),transparent 35%,color-mix(in srgb,var(--ds-on-brand) 12%,transparent) 35% 65%,transparent 65%),var(--ds-brand); }
    .ds-dialog .cover { width:min(70vw,400px); min-height:min(60dvh,540px); font:var(--ds-display); border-radius:0; }
  `];

  render() {
    if (!Object.hasOwn(examples,this.component)) return html`등록되지 않은 예시입니다.`;
    return html`<div class="stack">${examples[this.component]()}</div>`;
  }
}
customElements.define('gyol-example',GyolExample);
