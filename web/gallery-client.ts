export {};
const cases = document.querySelector<HTMLElement>('#cases')!;
const comparison = cases.querySelector<HTMLElement>('#comparison')!;
const slider = cases.querySelector<HTMLInputElement>('#case-split')!;
const resetLabel = comparison.querySelector('[data-split="50"] span')!;
const views = cases.querySelectorAll<HTMLAnchorElement>('[data-view]');
const proof = cases.querySelector<HTMLElement>('#case-proof')!;
const playground = cases.querySelector<HTMLElement>('#playground')!;
const zoomButton = cases.querySelector<HTMLButtonElement>('#open-zoom')!;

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
    zoomButton.hidden = !compare;
    proof.hidden = view.dataset.view !== 'proof';
    history.replaceState(history.state, '', view.href);
    for (const link of cases.querySelectorAll<HTMLAnchorElement>('.screen-switch a')) {
      const url = new URL(link.href);
      url.searchParams.set('view',view.dataset.view!);
      link.href = url.href;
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
  title.textContent = '전후 비교';
  zoom.showModal();
  const source = comparison.querySelector<HTMLImageElement>(
    slider.valueAsNumber > 50 ? '#before' : '#after')!;
  image.onload = () => {
    image.onload = null;
    resize(Math.min(image.naturalWidth, pan.clientWidth * 1.5));
    pan.scrollTo(0, 0);
  };
  showImage(source);
}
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

const demo = playground.querySelector<HTMLElement>('#demo')!;
const tag = demo.firstElementChild!.localName;
playground.querySelector('#reset-demo')!.addEventListener('click', () => {
  demo.replaceChildren(document.createElement(tag));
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
