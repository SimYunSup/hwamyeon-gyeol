import './examples.ts';
import './frames.ts';
import './requests-client.ts';
import styles from '../system/styles.css';

const css = new CSSStyleSheet();
css.replaceSync(styles);
document.adoptedStyleSheets = [...document.adoptedStyleSheets,css];
const manual = document.querySelector<HTMLElement>('.manual')!;
const search = manual.querySelector<HTMLInputElement>('#find-spec')!;
function filter() {
  const q=search.value.trim().toLowerCase();
  let found=false;
  for(const section of manual.querySelectorAll<HTMLElement>('.doc-body>section')) {
    const group=section.querySelector('h2')!.textContent!.toLowerCase();
    let visible=false;
    for(const spec of section.querySelectorAll<HTMLElement>('[data-search]')) {
      spec.hidden=!(group.includes(q)||spec.dataset.search!.toLowerCase().includes(q));
      visible ||= !spec.hidden;
    }
    section.hidden=!visible;
    found ||= visible;
  }
  manual.querySelector<HTMLElement>('#no-spec')!.hidden=found;
}
search.oninput=filter;
for (const control of document.querySelectorAll<HTMLInputElement>('.original-choice input')) {
  control.onchange=()=>control.closest('.spec-view')!.lastElementChild!.toggleAttribute('original',control.checked);
}
manual.querySelector('aside nav')!.addEventListener('click',()=>{search.value='';filter();});
function markSection() {
  for (const link of manual.querySelectorAll<HTMLAnchorElement>('aside a')) {
    if(link.hash===(location.hash||'#overview')) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange',markSection);
markSection();

const picker = document.querySelector<HTMLDialogElement>('#service-picker')!;
const query = picker.querySelector<HTMLInputElement>('#find-service')!;
const results = [...picker.querySelectorAll<HTMLAnchorElement>('nav a')];
const empty = picker.querySelector<HTMLElement>('#no-service')!;
function filterServices() {
  const term = query.value.toLowerCase().replace(/\s/g,'');
  for (const link of results) {
    link.hidden = !`${link.textContent} ${link.pathname}`.toLowerCase().replace(/\s/g,'').includes(term);
  }
  empty.hidden = results.some(link=>!link.hidden);
}
manual.querySelector('#choose-service')!.addEventListener('click',()=>{
  query.value='';
  filterServices();
  picker.showModal();
});
picker.querySelector('.close')!.addEventListener('click',()=>picker.close());
query.oninput=filterServices;
picker.addEventListener('keydown',event=>{
  if (event.isComposing) return;
  if (event.target===query && event.key==='Enter') {
    event.preventDefault();
    results.find(link=>!link.hidden)?.click();
    return;
  }
  if (event.key!=='ArrowDown' && event.key!=='ArrowUp') return;
  event.preventDefault();
  const visible = results.filter(link=>!link.hidden);
  const index = visible.indexOf(document.activeElement as HTMLAnchorElement);
  const next = event.key==='ArrowDown' ? index+1 : index<0 ? visible.length-1 : index-1;
  (visible[next] ?? query).focus();
});
