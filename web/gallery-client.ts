export {};
const cases = document.querySelector<HTMLElement>('#cases')!;
const comparison = cases.querySelector<HTMLElement>('#comparison')!;
const slider = cases.querySelector<HTMLInputElement>('#case-split')!;
const resetLabel = comparison.querySelector('[data-split="50"] span')!;
const views = cases.querySelectorAll<HTMLAnchorElement>('[data-view]');
const sheet = cases.querySelector<HTMLButtonElement>('#case-sheet')!;
const playground = cases.querySelector<HTMLElement>('#playground')!;
const zoomButton = cases.querySelector<HTMLButtonElement>('#open-zoom')!;
const detail = new Image();
sheet.appendChild(detail);

function slide() {
  const before = slider.valueAsNumber;
  comparison.style.setProperty('--split', `${before}%`);
  slider.setAttribute('aria-valuetext', `기존 화면 ${before}%, 수정 제안 ${100 - before}%`);
  const label = before === 50 ? '좌우로 끌어 비교' : '반씩 보기';
  if (resetLabel.textContent !== label) resetLabel.textContent = label;
}
slider.addEventListener('input', slide);
window.addEventListener('pageshow', slide);
for (const control of comparison.querySelectorAll<HTMLElement>('[data-split]')) {
  control.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    slider.value = control.dataset.split!;
    slide();
  });
}

for (const view of views) {
  view.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (view.hasAttribute('aria-current')) return;
    for (const other of views) other.removeAttribute('aria-current');
    view.setAttribute('aria-current', 'true');
    const compare = view.dataset.view === 'compare';
    comparison.hidden = !compare;
    const live = view.dataset.view === 'live';
    playground.hidden = !live;
    zoomButton.hidden = live;
    sheet.hidden = compare || live;
    const url = new URL(location.href);
    if (compare) url.searchParams.delete('view');
    else url.searchParams.set('view', view.dataset.view!);
    history.replaceState(history.state, '', url);
    if (!sheet.hidden) {
      detail.alt = view.textContent!;
      detail.src = view.href;
      sheet.setAttribute('aria-label', `${detail.alt} 확대 보기`);
    }
  });
}

const zoom = cases.querySelector<HTMLDialogElement>('#case-zoom')!;
const title = zoom.querySelector('#zoom-title span')!;
const versions = zoom.querySelector<HTMLElement>('#zoom-versions')!;
const pan = zoom.querySelector<HTMLElement>('#zoom-pan')!;
const minus = zoom.querySelector<HTMLButtonElement>('#zoom-out')!;
const plus = zoom.querySelector<HTMLButtonElement>('#zoom-in')!;
const percent = zoom.querySelector<HTMLOutputElement>('#zoom-percent')!;
const image = new Image();
image.draggable = false;
pan.appendChild(image);

// Keep the same point of the screenshot under the cursor or viewport center.
function resize(width: number, x = pan.clientWidth / 2, y = pan.clientHeight / 2) {
  if (!image.naturalWidth) return;
  const fit = pan.clientWidth;
  const max = Math.max(fit * 2, image.naturalWidth * 4);
  const next = Math.round(Math.max(fit, Math.min(width, max)));
  const ratio = next / image.width;
  image.width = next;
  pan.scrollTo((pan.scrollLeft + x) * ratio - x, (pan.scrollTop + y) * ratio - y);
  percent.value = `${Math.round(next / image.naturalWidth * 100)}%`;
  minus.disabled = next <= fit;
  plus.disabled = next >= max;
}
minus.onclick = () => resize(image.width / 1.4);
plus.onclick = () => resize(image.width * 1.4);
zoom.querySelector('#zoom-fit')!.addEventListener('click', () => resize(pan.clientWidth));
pan.ondblclick = event => {
  const rect = pan.getBoundingClientRect();
  resize(image.width > pan.clientWidth ? pan.clientWidth : image.width * 2,
    event.clientX - rect.left, event.clientY - rect.top);
};

function showImage(source: HTMLImageElement) {
  for (const button of versions.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.version === source.id));
  }
  image.alt = source.alt;
  image.src = source.src;
}
for (const button of versions.querySelectorAll('button')) {
  button.onclick = () => showImage(comparison.querySelector<HTMLImageElement>(`#${button.dataset.version}`)!);
}

function openZoom() {
  versions.hidden = comparison.hidden;
  title.textContent = comparison.hidden ? detail.alt : '전후 비교';
  zoom.showModal();
  const source = comparison.hidden ? detail : comparison.querySelector<HTMLImageElement>(
    slider.valueAsNumber > 50 ? '#before' : '#after')!;
  image.onload = () => {
    image.onload = null;
    resize(Math.min(image.naturalWidth, pan.clientWidth * 1.5));
    pan.scrollTo(0, 0);
  };
  showImage(source);
}
sheet.onclick = openZoom;
zoomButton.addEventListener('click', openZoom);
zoom.querySelector('.close')!.addEventListener('click', () => zoom.close());
zoom.onclose = () => {
  image.onload = null;
  image.removeAttribute('src');
  image.removeAttribute('width');
  percent.value = '';
};
zoom.onkeydown = event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  switch (event.key) {
    case '+': case '=': plus.click(); break;
    case '-': minus.click(); break;
    case '0': resize(pan.clientWidth); break;
    case 'ArrowLeft': pan.scrollBy(-60, 0); break;
    case 'ArrowRight': pan.scrollBy(60, 0); break;
    case 'ArrowUp': pan.scrollBy(0, -60); break;
    case 'ArrowDown': pan.scrollBy(0, 60); break;
    default: return;
  }
  event.preventDefault();
};

// Leave touch scrolling to the browser.
pan.onpointerdown = event => {
  if (event.pointerType === 'touch' || event.button !== 0) return;
  pan.setPointerCapture(event.pointerId);
  const left = pan.scrollLeft + event.clientX;
  const top = pan.scrollTop + event.clientY;
  pan.onpointermove = move => pan.scrollTo(left - move.clientX, top - move.clientY);
};
pan.onlostpointercapture = () => { pan.onpointermove = null; };

const initialView = new URL(location.href).searchParams.get('view');
for (const view of views) if (view.dataset.view === initialView) view.click();

const demo = playground.querySelector<HTMLElement>('#demo')!;
const tag = demo.firstElementChild!.localName;
const status = playground.querySelector<HTMLElement>('#demo-status')!;
playground.querySelector('#reset-demo')!.addEventListener('click', () => {
  demo.replaceChildren(document.createElement(tag));
  status.textContent = '';
});
playground.querySelector('#copy-demo')!.addEventListener('click', async () => {
  const code = playground.querySelector('code')!;
  try {
    await navigator.clipboard.writeText(code.textContent!);
    status.textContent = '코드를 복사했습니다.';
  } catch {
    window.getSelection()?.selectAllChildren(code);
    status.textContent = '선택된 코드를 복사하세요.';
  }
});
playground.querySelector('#save-demo')!.addEventListener('click', async () => {
  try {
    const bundle = await fetch('/elements.js');
    if (!bundle.ok) throw Error();
    const script = (await bundle.text()).replace(/<\/script/gi, '<\\/script');
    const file = new Blob([
      '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
      `<title>${tag}</title><body><${tag}></${tag}><script>`, script, '</script></body></html>',
    ], { type:'text/html;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${tag}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    status.textContent = '저장한 HTML 파일을 브라우저에서 열어 보세요.';
  } catch {
    status.textContent = '실행 파일을 만들지 못했습니다. 연결을 확인하세요.';
  }
});

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target !== document.body && !(event.target instanceof Element &&
      cases.contains(event.target) && !event.target.closest('input,dialog,#playground'))) return;
  const direction = event.key === 'ArrowLeft' ? 'prev' : event.key === 'ArrowRight' ? 'next' : null;
  if (direction) {
    event.preventDefault();
    cases.querySelector<HTMLAnchorElement>(`[rel="${direction}"]`)!.click();
  }
});
