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
  if (!parts.length && !regions.length) {
    info.textContent = `${Math.round(width)} × ${Math.round(height)} px`;
    return;
  }
  // A scaled image can have hit regions narrower than a finger. The position
  // picker provides the same targets without expanding into neighboring boxes.
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', `${title} 원본 위치 고정`);
  controls.append(picker);
  function display(targets: Target[]) {
    layer.replaceChildren();
    picker.replaceChildren(new Option('위치 고정 안 함', ''));
    function highlight(index: number) {
      const target = targets[index];
      layer.querySelector('[data-active]')?.removeAttribute('data-active');
      layer.children[index]?.setAttribute('data-active', '');
      info.textContent = target ? picker.options[index+1].text : '사진을 누르거나 목록에서 위치를 고정하세요.';
      info.classList.toggle('pinned', picker.selectedIndex>0);
      info.classList.toggle('active', !!target);
      for (const row of table?.querySelectorAll('tr') ?? [])
        row.classList.toggle('inspected', !!target?.key && target.key===row.dataset.key);
    }
    function pin(index: number) {
      layer.querySelector('[data-pinned]')?.removeAttribute('data-pinned');
      layer.children[index]?.setAttribute('data-pinned', '');
      picker.selectedIndex = index+1;
      onPick?.(targets[index]?.part);
      highlight(index);
    }
    for (const [i,target] of targets.entries()) {
      const [x,y,w,h]=target.box;
      picker.add(new Option(`${i+1}. ${target.label} · ${Math.round(w)} × ${Math.round(h)} px`, String(i)));
      const mark=document.createElement('span');
      mark.className='hit-area';
      if (target.part!==undefined) mark.dataset.part=String(target.part);
      Object.assign(mark.style, {
        left: `${(100 * x) / width}%`,
        top: `${(100 * y) / height}%`,
        width: `${(100 * w) / width}%`,
        height: `${(100 * h) / height}%`,
      });
      mark.onpointerenter=()=>{if (!picker.selectedIndex) highlight(i)};
      mark.onpointerleave=()=>highlight(picker.selectedIndex-1);
      mark.onclick=()=>{
        pin(picker.selectedIndex===i+1 ? -1 : i);
        picker.focus({preventScroll:true});
      };
      layer.append(mark);
    }
    picker.onchange=()=>pin(picker.selectedIndex-1);
    picker.onkeydown=event=>{
      if (event.key==='Escape' && picker.selectedIndex>0) {
        event.preventDefault();
        pin(-1);
      }
    };
    pin(-1);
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
  display(regions.length ? regions : parts);
}
