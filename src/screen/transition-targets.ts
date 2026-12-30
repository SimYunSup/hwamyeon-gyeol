import type { Box } from './observe-screen.ts';

export interface TransitionTarget {
  kind: 'comparison' | 'terms' | 'period' | 'carousel' | 'steps' | 'image-strip';
  box: Box;
  count: number;
  minHeight: number;
  fontSize: number;
}

// Serialized into the browser. Report structure and dimensions, never copy page text.
// These are places to inspect in the full viewport, not reusable component nominations.
export function transitionTargets(scope?: Element): TransitionTarget[] {
  const found: TransitionTarget[] = [];
  // Search each physical DOM tree separately. A slot's assigned elements are
  // already in the tree that declares them, not children of the slot.
  const roots: (Document | ShadowRoot)[] = [document];
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const shadow = (node as Element).shadowRoot;
      if (shadow) roots.push(shadow);
    }
  }
  function* query<T extends Element = Element>(selector: string) {
    for (const root of roots) yield* root.querySelectorAll<T>(selector);
  }
  function renderedParent(el: Element): Element | null {
    return el.assignedSlot ?? el.parentElement ??
      (el.parentNode instanceof ShadowRoot ? el.parentNode.host : null);
  }
  const page = document.scrollingElement ?? document.documentElement;
  const bounds = { left: -scrollX, top: -scrollY, right: page.scrollWidth - scrollX, bottom: page.scrollHeight - scrollY };
  const clips = new WeakMap<Element, typeof bounds | null>();
  function inheritedBounds(el:Element) {
    const frame = clip(renderedParent(el));
    if (frame && frame !== bounds && el instanceof HTMLElement && el.offsetParent === null &&
        (getComputedStyle(el).position === 'fixed' || el.matches(':modal,:popover-open'))) return bounds;
    return frame;
  }
  function clip(el: Element | null): typeof bounds | null {
    if (!el || el === page || el === document.documentElement) return bounds;
    const cached = clips.get(el);
    if (cached !== undefined) return cached;
    let frame = el.matches('[hidden],[aria-hidden="true" i]') ? null : inheritedBounds(el);
    if (frame) {
      const { display, overflowX, overflowY } = getComputedStyle(el);
      const horizontal = overflowX !== 'visible', vertical = overflowY !== 'visible';
      if (display !== 'contents' && display !== 'inline' && (horizontal || vertical)) {
        const rect = el.getBoundingClientRect();
        const left = rect.left + el.clientLeft, top = rect.top + el.clientTop;
        frame = {
          left: horizontal ? Math.max(frame.left, left) : frame.left,
          right: horizontal ? Math.min(frame.right, left + el.clientWidth) : frame.right,
          top: vertical ? Math.max(frame.top, top) : frame.top,
          bottom: vertical ? Math.min(frame.bottom, top + el.clientHeight) : frame.bottom,
        };
      }
    }
    clips.set(el, frame);
    return frame;
  }
  function frameFor(el: Element) {
    if (scope && !scope.contains(el)) {
      let parent = renderedParent(el);
      while (parent && parent !== scope) parent = renderedParent(parent);
      if (!parent) return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 2 || rect.height <= 2 || rect.bottom <= 0 || rect.top >= innerHeight ||
        rect.right <= 0 || rect.left >= innerWidth || el.matches('[hidden],[aria-hidden="true" i]') ||
        !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return;
    const frame = inheritedBounds(el);
    if (!frame) return;
    const left = Math.max(frame.left, rect.left), top = Math.max(frame.top, rect.top);
    const right = Math.min(frame.right, rect.right), bottom = Math.min(frame.bottom, rect.bottom);
    if (Math.min(right, innerWidth) <= Math.max(left, 0) || Math.min(bottom, innerHeight) <= Math.max(top, 0)) return;
    return { left, top, right, bottom };
  }
  const visible = (el: Element) => !!frameFor(el);
  function record(kind: TransitionTarget['kind'], root: Element | null, items: Element[]) {
    const frame = frameFor(root ?? items[0]);
    if (!frame) return;
    // Direct shadow children have no parent rectangle. Use only the evidence
    // itself, not the host's other controls or the surrounding page.
    if (!root) {
      for (let i = 1; i < items.length; i++) {
        const item = frameFor(items[i])!;
        frame.left = Math.min(frame.left, item.left);
        frame.top = Math.min(frame.top, item.top);
        frame.right = Math.max(frame.right, item.right);
        frame.bottom = Math.max(frame.bottom, item.bottom);
      }
    }
    const { left, top, right, bottom } = frame;
    if (right - left < 2 || bottom - top < 2) return;
    found.push({
      kind,
      box: [left + scrollX, top + scrollY, right - left, bottom - top],
      count: items.length,
      minHeight: Math.round(Math.min(...items.map((el) => el.getBoundingClientRect().height))),
      fontSize: parseFloat(getComputedStyle(items[0]).fontSize),
    });
  }
  const amount = /\d[\d,]*\s*(?:원|₩|%|만\s*원)|[₩$€]\s*\d/;
  for (const list of query('table,[role=table],ul,ol,[role=list]')) {
    if (!visible(list)) continue;
    const table = list.matches('table,[role=table]');
    const rows = Array.from(
      list.querySelectorAll<HTMLElement>(
        table ? ':scope>tr,:scope>tbody>tr,:scope>[role=row]' : ':scope>li,:scope>[role=listitem]',
      ),
    ).filter((row) => row.children.length >= 2 && visible(row) && amount.test(row.innerText));
    if (rows.length < (table ? 2 : 3)) continue;
    // A grid of products is not a price column. Require repeated vertically aligned rows.
    const first = rows[0].getBoundingClientRect();
    if (rows.every((r) => Math.abs(r.getBoundingClientRect().left - first.left) <= 3))
      record('comparison', list, rows);
  }
  for (const el of query<HTMLElement>('p,li,td,dd,div,span')) {
    if (
      !Array.prototype.some.call(
        el.childNodes,
        (n: Node) => n.nodeType === 3 && (n.nodeValue?.trim().length ?? 0) >= 18,
      ) ||
      !visible(el)
    )
      continue;
    const text = el.innerText;
    if (text.length < 35 || !amount.test(text)) continue;
    const style = getComputedStyle(el);
    if (
      el.getBoundingClientRect().height >=
      1.65 * (parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2)
    )
      record('terms', el, [el]);
  }
  for (const current of query('[aria-current=step]')) {
    const list = current.closest('ol,ul,[role=list]');
    if (!list || !visible(current)) continue;
    const steps = Array.from(list.children).filter(visible);
    if (steps.length >= 2) record('steps', list, steps);
  }
  // A non-linked strip with no descriptive alternative needs visual inspection.
  // Geometry cannot establish whether it is a step indicator or decoration.
  images: for (const img of query<HTMLImageElement>('img')) {
    if (!/^(?:images?|이미지)?$/i.test(img.alt.trim())) continue;
    for (let node = renderedParent(img); node; node = renderedParent(node)) {
      if (node.matches('a,button,[role=button]')) continue images;
    }
    const {width,height} = img.getBoundingClientRect();
    if (width >= innerWidth * 0.5 && height >= 36 && width >= 6 * height && visible(img))
      record('image-strip', img, [img]);
  }
  const parents = new Set<Node>();
  const controls = 'button,[role=tab],[role=button],a[href]';
  function controlName(el: Element) {
    const ids = el.getAttribute('aria-labelledby');
    const reference = ids?.trim().split(/\s+/).map(id =>
      (el.getRootNode() as Document | ShadowRoot).getElementById(id)?.textContent).join(' ').trim();
    return (reference || el.getAttribute('aria-label') || (el instanceof HTMLElement ? el.innerText : el.textContent) || '').trim();
  }
  for (const el of query(controls)) {
    const name = controlName(el);
    if (!/^(?:\d+\s*(?:일|주|개월|년|[DWMY])|이전|prev(?:ious)?)$/i.test(name) || !visible(el)) continue;
    // Separate named slots can be unrelated controls on opposite sides of a
    // component. Do not use the light-DOM host as their shared frame.
    const slot = el.assignedSlot;
    const scope = slot ?? el.parentNode!;
    const parent = scope instanceof Element && !(scope instanceof HTMLSlotElement) ? scope : null;
    if (!parents.has(scope)) {
      parents.add(scope);
      const options = (slot ? slot.assignedElements() : Array.from(scope.children)).filter(
        (n) =>
          n.matches(controls) &&
          /^\d+\s*(일|주|개월|년|[DWMY])$/i.test(controlName(n)) &&
          visible(n),
      );
      if (options.length >= 2) record('period', parent, options);
    }
    if (!parent || !/^(이전|prev(?:ious)?)$/i.test(name)) continue;
    const next = Array.from(parent.querySelectorAll(controls)).find(
      (n) =>
        /^(다음|next)$/i.test(controlName(n)) && visible(n),
    );
    if (!next) continue;
    let container: Element | null = parent;
    for (let depth = 0; container && depth < 4; depth++, container = container.parentElement) {
      const pictures = Array.from(container.querySelectorAll('a[href] img')).filter(visible);
      if (pictures.length >= 2 && container.getBoundingClientRect().height < innerHeight * 0.7) {
        record('carousel', container, [el, next]);
        break;
      }
    }
  }
  return found;
}
