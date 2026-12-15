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
export function transitionTargets(): TransitionTarget[] {
  const found: TransitionTarget[] = [];
  const visible = (el: Element) => {
    const rect = el.getBoundingClientRect();
    return (
      rect.width > 2 &&
      rect.height > 2 &&
      rect.bottom > 0 &&
      rect.top < innerHeight &&
      rect.right > 0 &&
      rect.left < innerWidth &&
      el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    );
  };
  function record(kind: TransitionTarget['kind'], root: Element, items: Element[]) {
    const { x, y, width, height } = root.getBoundingClientRect();
    if (width < 2 || height < 2) return;
    found.push({
      kind,
      box: [Math.max(0, x + scrollX), Math.max(0, y + scrollY), width, height],
      count: items.length,
      minHeight: Math.round(Math.min(...items.map((el) => el.getBoundingClientRect().height))),
      fontSize: parseFloat(getComputedStyle(items[0]).fontSize),
    });
  }
  const amount = /\d[\d,]*\s*(?:원|₩|%|만\s*원)|[₩$€]\s*\d/;
  for (const list of document.querySelectorAll('table,[role=table],ul,ol,[role=list]')) {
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
  for (const el of document.querySelectorAll<HTMLElement>('p,li,td,dd,div,span')) {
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
  for (const current of document.querySelectorAll('[aria-current=step]')) {
    const list = current.closest('ol,ul,[role=list]');
    if (!list || !visible(current)) continue;
    const steps = Array.from(list.children).filter(visible);
    if (steps.length >= 2) record('steps', list, steps);
  }
  // A non-linked strip with no descriptive alternative needs visual inspection.
  // Geometry cannot establish whether it is a step indicator or decoration.
  for (const img of document.images) {
    if (img.closest('a,button,[role=button]') || !/^(?:images?|이미지)?$/i.test(img.alt.trim())) continue;
    const {width,height} = img.getBoundingClientRect();
    if (width >= innerWidth * 0.5 && height >= 36 && width >= 6 * height && visible(img))
      record('image-strip', img, [img]);
  }
  const parents = new Set<Element>();
  const controls = 'button,[role=tab],[role=button],a[href]';
  for (const el of document.querySelectorAll<HTMLElement>(controls)) {
    const name = (el.getAttribute('aria-label') || el.textContent || '').trim();
    if (!/^(?:\d+\s*(?:일|주|개월|년|[DWMY])|이전|prev(?:ious)?)$/i.test(name) || !visible(el)) continue;
    const parent = el.parentElement!;
    if (!parents.has(parent)) {
      parents.add(parent);
      const options = Array.from(parent.children).filter(
        (n) =>
          n.matches(controls) &&
          /^\d+\s*(일|주|개월|년|[DWMY])$/i.test(n.textContent?.trim() ?? '') &&
          visible(n),
      );
      if (options.length >= 2) record('period', parent, options);
    }
    if (!/^(이전|prev(?:ious)?)$/i.test(name)) continue;
    const next = Array.from(parent.querySelectorAll(controls)).find(
      (n) =>
        /^(다음|next)$/i.test((n.getAttribute('aria-label') || n.textContent || '').trim()) && visible(n),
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
