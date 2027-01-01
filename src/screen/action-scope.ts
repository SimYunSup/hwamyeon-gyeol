import type { Box } from './observe-screen.ts';

export type ActionState = 'hit' | 'partial' | 'blocked' | 'disabled' | 'aria-disabled' | 'inert' |
  'pointer-none' | 'offscreen' | 'missing' | 'hidden' | 'ambiguous' | 'unresolved';
export interface ActionProbe {
  state: ActionState;
  box?: Box;
  cue?: Box;
  kind?: 'graphic' | 'label' | 'content';
}

// Serialized into page.evaluate/evaluateAll. All helpers and DOM state stay inside this function.
// A box is the visible receiver (not the union of a control and a distant label);
// a cue is separate, optional visual evidence, never an additional click target.
export function measureAction(target: Element | Element[], bounds?: Box): ActionProbe {
  if (Array.isArray(target)) {
    if (!target.length) return { state: 'missing' };
    if (target.length !== 1) return { state: 'ambiguous' };
    target = target[0];
  }
  if (!target || !target.isConnected) return { state: 'missing' };
  const parent = (el: Element): Element | null => el.assignedSlot ?? el.parentElement ??
    (el.parentNode instanceof ShadowRoot ? el.parentNode.host : null);
  const interactive = 'a[href],a[onclick],a[aria-disabled=true i],button,input:not([type=hidden]),select,textarea,summary,' +
    '[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=menuitem],' +
    '[role=menuitemcheckbox],[role=menuitemradio],[role=option],[role=slider],[role=spinbutton],[role=combobox],[role=searchbox]';
  function resolve(el: Element | null): { control: Element; label?: HTMLLabelElement } | undefined {
    for (let node = el; node; node = parent(node)) {
      // An independently actionable descendant takes precedence over a wrapping label/card.
      if (node.matches(interactive)) return { control: node };
      if (node instanceof HTMLLabelElement && node.control) return { control: node.control, label: node };
    }
  }
  const resolved = resolve(target);
  if (!resolved) return { state: 'unresolved' };
  const { control } = resolved;
  let receiver: Element = resolved.label ?? control;
  // A transparent checkbox/radio commonly delegates its visible hit area to a
  // nearby label. Never enlarge the rectangle to include both disconnected areas.
  function visible(el: Element) {
    return el.checkVisibility({ checkOpacity:true, checkVisibilityCSS:true });
  }
  const choice = control instanceof HTMLInputElement && (control.type==='checkbox' || control.type==='radio');
  let label = resolved.label;
  if (choice && !label) {
    const scope = control.closest('dialog:modal,[aria-modal=true i]');
    for (const candidate of control.labels ?? []) {
      if (scope && !scope.contains(candidate) || !visible(candidate) ||
          candidate.closest('[hidden],[inert],[aria-hidden=true i]')) continue;
      label = candidate;
      break;
    }
    if (label) {
      const rect = control.getBoundingClientRect();
      const proxy = !visible(control) || rect.width<2 || rect.height<2;
      // A wrapping label can be the whole selectable row. A separate link
      // inside that row is not part of the checkbox, even if it is tiny.
      if (!proxy && label.querySelectorAll(interactive).length>Number(label.contains(control))) {
        label=undefined;
      } else if (proxy || label.contains(control)) {
        const r=label.getBoundingClientRect();
        if (r.width && r.height && (proxy || (r.left<=rect.left && r.right>=rect.right &&
            r.top<=rect.top && r.bottom>=rect.bottom))) receiver=label;
      }
    }
  }
  // A label inside a small child control can cover the outer card with a
  // pseudo-element. Verify actual hits outside the label, across shadow roots.
  const panel=choice && label?.offsetParent;
  if (panel && label && panel.matches('article,[role=article],li,[role=listitem],.card') &&
      getComputedStyle(label).position==='static' && ['::before','::after'].some(pseudo=>{
        const style=getComputedStyle(label!,pseudo);
        return style.content!=='none' && style.position==='absolute' && style.inset==='0px' &&
          style.pointerEvents!=='none' && Math.abs(parseFloat(style.width)-panel.clientWidth)<1 &&
          Math.abs(parseFloat(style.height)-panel.clientHeight)<1;
      })) {
    const r=panel.getBoundingClientRect(), local=label.getBoundingClientRect();
    const y=r.top+r.height/4;
    if ([r.left+r.width/4,r.right-r.width/4].every(x=>
      (x<local.left||x>=local.right||y<local.top||y>=local.bottom) &&
      resolve(topElement(x,y))?.control===control)) receiver=panel;
  }
  if (!visible(receiver) || (target!==control && !visible(target))) return { state:'hidden' };
  const disabled = control.matches(':disabled');
  let ariaDisabled=false, inert=false;
  function restrictions(el:Element) {
    let declared=false;
    for (let node:Element|null=el; node; node=parent(node)) {
      if (node.hasAttribute('inert')) inert=true;
      if (!declared && node.hasAttribute('aria-disabled')) {
        ariaDisabled ||= node.matches('[aria-disabled=true i]');
        declared=true;
      }
    }
  }
  restrictions(control);
  if (receiver!==control) restrictions(receiver);
  // pointer-events is inherited but may be explicitly restored on a descendant.
  const pointerNone = getComputedStyle(receiver).pointerEvents === 'none';
  // A supplied box has already been measured and clipped by the screen observer.
  // For standalone calls, clip only the receiver's ancestor chain, not the page.
  let left: number, top: number, right: number, bottom: number;
  if (bounds && receiver === target) {
    [left, top] = bounds;
    right = left + bounds[2]; bottom = top + bounds[3];
    left -= scrollX; right -= scrollX; top -= scrollY; bottom -= scrollY;
  } else {
    const rect = receiver.getBoundingClientRect();
    ({ left, top, right, bottom } = rect);
    for (let node = parent(receiver); node; node = parent(node)) {
      const style = getComputedStyle(node);
      if (style.display === 'contents') continue;
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
        const frame = node.getBoundingClientRect();
        if (style.overflowX !== 'visible') {
          left = Math.max(left, frame.left + node.clientLeft);
          right = Math.min(right, frame.left + node.clientLeft + node.clientWidth);
        }
        if (style.overflowY !== 'visible') {
          top = Math.max(top, frame.top + node.clientTop);
          bottom = Math.min(bottom, frame.top + node.clientTop + node.clientHeight);
        }
      }
    }
  }
  if (right<=left || bottom<=top) return { state:'hidden' };
  const box: Box = bounds && receiver===target ? bounds : [
    Math.floor(left+scrollX), Math.floor(top+scrollY),
    Math.ceil(right+scrollX)-Math.floor(left+scrollX), Math.ceil(bottom+scrollY)-Math.floor(top+scrollY),
  ];
  const result: ActionProbe = { state: 'blocked', box };
  if (disabled) result.state = 'disabled';
  else if (ariaDisabled) result.state = 'aria-disabled';
  else if (inert) result.state = 'inert';
  else if (pointerNone) result.state = 'pointer-none';
  else if (right <= 0 || bottom <= 0 || left >= innerWidth || top >= innerHeight)
    result.state = 'offscreen';
  if (result.state !== 'blocked') return result;
  // Traverse the receiver's rendered descendants locally: open shadow and slots
  // are visual children, even where DOM containment differs.
  function children(el: Element): Element[] {
    if (el instanceof HTMLSlotElement) {
      const assigned = el.assignedElements();
      if (assigned.length) return assigned;
    }
    return Array.from(el.shadowRoot?.children ?? el.children);
  }
  function smallGraphic(root: Element): Element | undefined {
    const pending = children(root);
    for (let i=0; i<pending.length; i++) {
      const node=pending[i];
      if (node.matches(interactive) || (node instanceof HTMLLabelElement && node.control!==control)) continue;
      if (node.matches('svg,img,canvas,[role=img],i:empty,.icon')) {
        const rect = node.getBoundingClientRect();
        if (rect.width >= 4 && rect.height >= 4 && rect.width <= 72 && rect.height <= 72 &&
            rect.width < box[2] * .8 && rect.height < box[3] * .8 && visible(node)) return node;
        if (node.matches('svg,img,canvas')) continue;
      }
      if (node.childElementCount || node.shadowRoot || node instanceof HTMLSlotElement)
        for (const child of children(node)) pending.push(child);
    }
  }
  const pair = choice && label ? (receiver===control ? label : control) : undefined;
  const inner = target!==receiver && target!==control ? target : undefined;
  const graphic = inner ? inner.closest('svg,img,canvas,[role=img],.icon') : !pair && smallGraphic(receiver);
  const cueNode = pair || graphic || inner;
  if (cueNode && (cueNode===control || visible(cueNode))) {
    const cueRect = cueNode.getBoundingClientRect();
    const paired = !!pair;
    const x = paired ? cueRect.left : Math.max(left, cueRect.left);
    const y = paired ? cueRect.top : Math.max(top, cueRect.top);
    const x2 = paired ? cueRect.right : Math.min(right, cueRect.right);
    const y2 = paired ? cueRect.bottom : Math.min(bottom, cueRect.bottom);
    if (x+scrollX>=0 && y+scrollY>=0 && x2-x>=3 && y2-y>=3) {
      const cue: Box = [Math.floor(x + scrollX), Math.floor(y + scrollY),
        Math.ceil(x2 + scrollX) - Math.floor(x + scrollX),
        Math.ceil(y2 + scrollY) - Math.floor(y + scrollY)];
      if (cue[0] !== box[0] || cue[1] !== box[1] || cue[2] !== box[2] || cue[3] !== box[3]) {
        result.cue = cue;
        result.kind = paired ? 'label' : graphic ? 'graphic' : 'content';
      }
    }
  }
  const x0 = Math.max(0, left), y0 = Math.max(0, top);
  const x1 = Math.min(innerWidth, right), y1 = Math.min(innerHeight, bottom);
  if (x1 <= x0 || y1 <= y0) { result.state = 'offscreen'; return result; }
  function topElement(x: number, y: number): Element | null {
    let hit = document.elementFromPoint(x, y);
    while (hit?.shadowRoot) {
      const next = hit.shadowRoot.elementFromPoint(x, y);
      if (!next) break;
      if (next === hit) {
        // A bare text node in a slot can retarget to the host, even when
        // its padding hits the inner button. Never look through an overlay.
        const surface = hit.shadowRoot.elementsFromPoint(x, y)[0];
        if (surface && surface.getRootNode() === hit.shadowRoot) {
          for (const child of hit.childNodes) {
            if (child instanceof Text && child.assignedSlot && surface.contains(child.assignedSlot)) return surface;
          }
        }
        break;
      }
      hit = next;
    }
    return hit;
  }
  function reachable(hit: Element | null): boolean {
    if (!hit) return false;
    // An ordinary descendant is part of the receiver. But an independent
    // nested button/link is not, even inside the receiver or its label.
    return hit===receiver || hit===control || resolve(hit)?.control===control;
  }
  let hits=0, misses=0;
  for (let row=1; row<=5; row+=2) for (let col=1; col<=5; col+=2) {
    const x=x0+(x1-x0)*col/6, y=y0+(y1-y0)*row/6;
    if (reachable(topElement(x,y))) hits++;
    else misses++;
    if (hits && misses) return {...result,state:'partial'};
  }
  result.state = hits ? 'hit' : 'blocked';
  return result;
}
