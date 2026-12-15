import './examples.ts';
import styles from '../system/styles.css';

const css = new CSSStyleSheet();
css.replaceSync(styles);
document.adoptedStyleSheets = [...document.adoptedStyleSheets,css];
const manual = document.querySelector<HTMLElement>('.manual')!;
const search = manual.querySelector<HTMLInputElement>('#find-spec')!;
const preset = manual.querySelector<HTMLSelectElement>('#preset')!;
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
manual.querySelector('aside')!.addEventListener('click',()=>{search.value='';filter();});
preset.onchange=()=>{location.href=location.pathname+(preset.value?`?case=${preset.value}`:'')+location.hash;};
