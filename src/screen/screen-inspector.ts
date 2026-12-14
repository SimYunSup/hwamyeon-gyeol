import type { Box } from './observe-screen.ts';

export interface Target {
  box: Box;
  label: string;
  key?: string;
  part?: number;
}

// Embedded in the local web board and in the single-file HTML export.
export function inspectImage(
  host: Element,
  image: string,
  box: Box,
  regions: Target[],
  parts: Target[],
  title: string,
  table?: HTMLElement,
  onPick?: (part: number | undefined) => void,
) {
  const [, , width, height] = box;
  const controls = document.createElement('div');
  controls.className = 'inspect-controls';
  const caption = document.createElement('span');
  caption.textContent = title;
  controls.append(caption);
  const frame = document.createElement('div');
  frame.className = 'inspect-frame';
  frame.style.width = `${Math.min(width, ((table ? 440 : 220) * width) / height)}px`;
  const img = new Image();
  img.src = image;
  img.alt = `${title} 원본 화면`;
  img.draggable = false;
  const layer = document.createElement('div');
  layer.className = 'inspect-layer';
  const info = document.createElement('output');
  info.className = 'inspect-info';
  frame.append(img, layer);
  if (table) {
    controls.append(info);
    host.replaceChildren(controls, frame);
  } else host.replaceChildren(controls, frame, info);
  const hint = '영역에 마우스를 올리거나 눌러 고정하세요.';
  let pinned: HTMLButtonElement | undefined;
  function highlight(target?: HTMLButtonElement) {
    layer.querySelector('[data-active]')?.removeAttribute('data-active');
    if (target) target.dataset.active = '';
    info.textContent = target?.getAttribute('aria-label') ?? hint;
    info.classList.toggle('pinned', !!pinned);
    info.classList.toggle('active', !!target);
    for (const row of table?.querySelectorAll('tr') ?? []) {
      row.classList.toggle('inspected', !!target?.dataset.key && target.dataset.key === row.dataset.key);
    }
  }
  function display(targets: Target[]) {
    pinned = undefined;
    onPick?.(undefined);
    layer.replaceChildren();
    highlight();
    for (const target of targets) {
      const [x, y, w, h] = target.box;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hit-area';
      button.setAttribute('aria-label', `${target.label} · ${Math.round(w)} × ${Math.round(h)} px`);
      button.setAttribute('aria-pressed', 'false');
      if (target.key) button.dataset.key = target.key;
      if (target.part !== undefined) button.dataset.part = String(target.part);
      Object.assign(button.style, {
        left: `${(100 * x) / width}%`,
        top: `${(100 * y) / height}%`,
        width: `${(100 * w) / width}%`,
        height: `${(100 * h) / height}%`,
      });
      button.onpointerenter = button.onfocus = () => {
        if (!pinned) highlight(button);
      };
      button.onpointerleave = button.onblur = () => highlight(pinned);
      button.onclick = () => {
        pinned?.setAttribute('aria-pressed', 'false');
        pinned = pinned === button ? undefined : button;
        pinned?.setAttribute('aria-pressed', 'true');
        onPick?.(pinned ? target.part : undefined);
        highlight(pinned);
      };
      button.onkeydown = (event) => {
        if (event.key === 'Escape' && pinned) {
          event.preventDefault();
          pinned.setAttribute('aria-pressed', 'false');
          pinned = undefined;
          onPick?.(undefined);
          highlight();
        }
      };
      layer.append(button);
    }
  }
  if (parts.length && regions.length) {
    const switcher = document.createElement('div');
    switcher.className = 'inspect-switch';
    for (const [i, label] of ['영역', '요소'].entries()) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.textContent = label;
      toggle.setAttribute('aria-pressed', String(i === 0));
      toggle.onclick = () => {
        for (const other of switcher.querySelectorAll('button'))
          other.setAttribute('aria-pressed', String(other === toggle));
        display(i ? parts : regions);
      };
      switcher.append(toggle);
    }
    controls.append(switcher);
  }
  display(regions.length ? regions : parts.length ? parts : [{ box: [0, 0, width, height], label: title }]);
}
