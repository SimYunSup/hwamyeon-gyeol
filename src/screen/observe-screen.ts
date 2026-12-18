import type { ExtractionEvidence } from './screen-evidence.ts';
import type { GenerationEvidence } from './screen-generations.ts';
import type { TransitionTarget } from './transition-targets.ts';

export interface ControlSample {
  width: number;
  height: number;
  runs: {
    text: string;
    x: number;
    y: number;
    height: number;
    weight: number;
    size: number;
    spacing: number;
  }[];
}
export interface LinkEvidence {
  part: number;
  action: 'internal' | 'external' | 'anchor' | 'command' | 'download' | 'other';
  newWindow: boolean;
  current: boolean;
  selected: boolean;
  expanded?: boolean;
  disabled: boolean;
  marker: boolean;
  icon: boolean;
  label?: string;
  samePath: boolean;
}
interface Region {
  start: number;
  end: number;
  direction: 'row' | 'column';
  below?: boolean;
}
// CSS pixels. Capture boxes use document coordinates; overlays use the capture's origin.
export type Box = [x: number, y: number, width: number, height: number];
export interface ObservedPiece {
  kind: string;
  variant: string;
  count: number;
  box?: Box;
  image?: string;
  screen?: number;
}
// A path is not necessarily a new screen. Keep discovery order and gaps
// separate from the dense screen indexes used by component observations.
export interface ScreenSurvey {
  scope: 'site' | 'listed';
  pages: {
    name: string;
    from?: number;
    manual?: true;
    result: 'captured' | 'duplicate' | 'skipped' | 'failed' | 'pending';
    screen?: number;
    reason?: string;
  }[];
}
export interface Snapshot {
  pieces?: ObservedPiece[];
  adExclusions?: (number | null)[];
  schema: 'screen-styles/1';
  viewport: [number, number];
  screens?: string[];
  survey?: ScreenSurvey;
  transitionTargets?: (TransitionTarget & { screen?: number })[];
  // One identity per screen; null is a static or legacy capture.
  captures?: ({ run: string; source: string } | null)[];
  project?: string;
  variants: {
    role: string;
    screen?: number;
    style: Record<string, string>;
    count: number;
    sample?: ControlSample;
    segmentColors?: string[];
    pattern?: 'LinkDropdown' | 'CardLink';
    contextOnly?: true;
    radiusRole?: 'button' | 'field' | 'badge' | 'group';
    radiusSizes?: [width: number, height: number, count: number][];
    behavior?: ExtractionEvidence;
    generation?: GenerationEvidence;
    box?: Box;
    image?: string;
  }[];
  groups: {
    parts: number[];
    links?: LinkEvidence[];
    behavior?: ExtractionEvidence;
    generation?: GenerationEvidence;
    partBehavior?: (ExtractionEvidence | null)[];
    screen?: number;
    count: number;
    align: string;
    family?: number;
    kind?: string;
    interaction?: 'selection' | 'sharedTarget' | 'submenu';
    regions?: Region[];
    box?: Box;
    image?: string;
    partBoxes?: Box[];
    regionBoxes?: Box[];
  }[];
}

// This function is serialized for DevTools. Keep it self-contained and read-only.
export function observeScreen(includeLabels = false, includeGeometry = false): Snapshot {
  // Each DOM tree owns its own groups and ID references. Query it once per
  // selector, never replay assigned nodes through slots or pierce closed roots.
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
  function referenceFor(element: Element, id: string) {
    return (element.getRootNode() as Document | ShadowRoot).getElementById(id);
  }
  // Layout and inherited exclusions, unlike structural evidence, follow the
  // rendered tree, including slots and every enclosing host.
  function renderedParent(el: Element): Element | null {
    return el.assignedSlot ?? el.parentElement ??
      (el.parentNode instanceof ShadowRoot ? el.parentNode.host : null);
  }
  function renderedClosest(el: Element | null, selector: string) {
    if (roots.length === 1) return el?.closest(selector);
    for (let node = el; node; node = renderedParent(node)) {
      if (node.matches(selector)) return node;
    }
  }

  function geometryReader() {
    const root = document.scrollingElement ?? document.documentElement;
    const x = window.scrollX;
    const y = window.scrollY;
    const page = { left: -x, top: -y, right: root.scrollWidth - x, bottom: root.scrollHeight - y };
    const clips = new WeakMap<Element, typeof page>();
    // A full-page capture includes content outside the viewport, but not the
    // scrolled-away contents of nested scrollports.
    function clip(parent: Element | null): typeof page {
      if (!parent || parent === root || parent === document.documentElement) return page;
      const cached = clips.get(parent);
      if (cached) return cached;
      let bounds = clip(renderedParent(parent));
      const { display, overflowX, overflowY } = getComputedStyle(parent);
      const horizontal = overflowX !== 'visible';
      const vertical = overflowY !== 'visible';
      if (display !== 'contents' && display !== 'inline' && (horizontal || vertical)) {
        const rect = parent.getBoundingClientRect();
        const left = rect.left + parent.clientLeft;
        const top = rect.top + parent.clientTop;
        bounds = {
          left: horizontal ? Math.max(bounds.left, left) : bounds.left,
          right: horizontal ? Math.min(bounds.right, left + parent.clientWidth) : bounds.right,
          top: vertical ? Math.max(bounds.top, top) : bounds.top,
          bottom: vertical ? Math.min(bounds.bottom, top + parent.clientHeight) : bounds.bottom,
        };
      }
      clips.set(parent, bounds);
      return bounds;
    }
    function measure(element: Element, rect = element.getBoundingClientRect()): Box | undefined {
      const bounds = clip(renderedParent(element));
      const left = Math.max(rect.left, bounds.left);
      const top = Math.max(rect.top, bounds.top);
      const right = Math.min(rect.right, bounds.right);
      const bottom = Math.min(rect.bottom, bounds.bottom);
      if (!(right > left && bottom > top)) return;
      const startX = Math.floor(left + x);
      const startY = Math.floor(top + y);
      return [startX, startY, Math.ceil(right + x) - startX, Math.ceil(bottom + y) - startY];
    }

    // Keep the branch associated with each split out of the serialized region
    // and its signature. A later occurrence may be the first measurable one.
    const branches = new WeakMap<Region, Element>();
    function captureGroup(
      group: Snapshot['groups'][number],
      node: Element,
      parts: Element[],
      regions?: Region[],
    ) {
      let frame = measure(node);
      const partBoxes: Box[] = [];
      const regionBoxes: Box[] = [];
      function add(element: Element, boxes: Box[]) {
        const box = measure(element);
        if (!box) return false;
        boxes.push(box);
        // Include visible overflow and form a frame for display:contents.
        if (!frame) frame = [...box];
        else {
          const left = Math.min(frame[0], box[0]);
          const top = Math.min(frame[1], box[1]);
          frame[2] = Math.max(frame[0] + frame[2], box[0] + box[2]) - left;
          frame[3] = Math.max(frame[1] + frame[3], box[1] + box[3]) - top;
          frame[0] = left;
          frame[1] = top;
        }
        return true;
      }
      // Never mix occurrences or shift indices by dropping an invisible part.
      for (const part of parts) if (!add(part, partBoxes)) return;
      if (regions) {
        for (const region of regions) if (!add(branches.get(region)!, regionBoxes)) return;
      }
      if (!frame) return;
      for (const boxes of [partBoxes, regionBoxes]) {
        for (const box of boxes) {
          box[0] -= frame[0];
          box[1] -= frame[1];
        }
      }
      group.box = frame;
      group.partBoxes = partBoxes;
      if (regions) group.regionBoxes = regionBoxes;
    }
    return { measure, branches, captureGroup };
  }
  const reader = geometryReader();
  const geometry = includeGeometry ? reader : undefined;

  const linkSelector = 'a[href],a[onclick],a[aria-disabled=true],a[disabled],[role=link]';
  const controlSelector = `${linkSelector},button,[role=button],[role=tab],[role=menuitem]`;
  const graphics = new Map<Element, Element>();
  function graphicIn(element: Element, computed: CSSStyleDeclaration) {
    for (const graphic of element.querySelectorAll('img,svg,[role=img],i:empty,[class~="icon"]')) {
      if (!graphic.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const rect = graphic.getBoundingClientRect();
      if (rect.width && rect.height) return graphic;
    }
    if (computed.backgroundImage.includes('url(')) return element;
  }

  function canReadLabel(element: Element): element is HTMLElement {
    return (
      includeLabels &&
      element instanceof HTMLElement &&
      !element.isContentEditable &&
      !element.querySelector('input,textarea,select,[contenteditable]')
    );
  }
  function shortLabel(element: Element, text: string) {
    return (
      text.length <= 24 &&
      text.trim() !== element.getAttribute('href')?.trim() &&
      !/(?:\b(?:https?|mailto|tel|javascript|data):|(?:^|\s)\/\S)/i.test(text)
    );
  }
  function linkLabel(element: HTMLElement, graphic?: Element) {
    const labelledBy = element.getAttribute('aria-labelledby');
    const reference = labelledBy
      ?.trim()
      .split(/\s+/)
      .map((id) => {
        const node = referenceFor(element, id);
        return node && canReadLabel(node) && !renderedClosest(node, '[hidden],[aria-hidden="true" i]') &&
          node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ? node.innerText : '';
      })
      .join(' ')
      .trim();
    const name =
      reference ||
      element.getAttribute('aria-label') ||
      element.innerText.trim() ||
      graphic?.getAttribute('alt') ||
      graphic?.getAttribute('aria-label') ||
      graphic?.querySelector('title')?.textContent ||
      element.title;
    const label = name.trim().replace(/\s+/g, ' ');
    if (label && shortLabel(element, label)) return label;
  }

  // Keep the original line breaks, including those created by wrapping inside inline spans.
  function controlSample(element: HTMLElement, rect: DOMRect): ControlSample {
    const sample: ControlSample = { width: rect.width, height: rect.height, runs: [] };
    if (!canReadLabel(element) || !shortLabel(element, element.innerText)) return sample;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!;
      if (!parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const style = getComputedStyle(parent);
      let offset = 0;
      let run: ControlSample['runs'][number] | undefined;
      for (const char of node.textContent ?? '') {
        range.setStart(node, offset);
        offset += char.length;
        range.setEnd(node, offset);
        const box = range.getBoundingClientRect();
        if (
          !box.width ||
          !box.height ||
          box.bottom <= rect.top ||
          box.top >= rect.bottom ||
          box.right <= rect.left ||
          box.left >= rect.right
        )
          continue;
        const y = box.y - rect.y;
        if (!run || Math.abs(run.y - y) > 1) {
          run = {
            text: '',
            x: box.x - rect.x,
            y,
            height: box.height,
            weight: Number(style.fontWeight),
            size: parseFloat(style.fontSize),
            spacing: parseFloat(style.letterSpacing) || 0,
          };
          sample.runs.push(run);
        }
        run.text += char;
      }
    }
    return sample;
  }
  // An accessible time range plus a regular strip of painted, inert cells is
  // evidence of one history bar. Neither the name nor cell contents leave the page.
  const historyContext = `${controlSelector},nav,[role=navigation],[role=menu],[role=tablist],[role=radiogroup],[role=slider],[role=tooltip]`;
  function historyName(element: Element) {
    if (element.childElementCount < 3 || element.childElementCount > 366 ||
        element.matches('[role]:not([role=group],[role=img],[role=list],[role=status])') ||
        renderedClosest(element, historyContext)) return false;
    const reference = element.getAttribute('aria-labelledby');
    const name = reference
      ? reference.trim().split(/\s+/).map(id => referenceFor(element, id)?.textContent).join(' ')
      : element.getAttribute('aria-label') || element.getAttribute('title') || '';
    if (name.length > 512 ||
        /별점|평점|만족도|페이지|메뉴|탐색|날짜 선택|\b(?:ratings?|stars?|pagination|menu|navigation|calendar)\b/i.test(name)) return false;
    return /(?:최근|지난|직전)\s*\d+\s*(?:시간|일|주|개월|년)|\b(?:past|last|previous)\s+\d+[- ](?:hours?|days?|weeks?|months?|years?)\b/i.test(name) ||
      /(?:상태|가동|장애|운영|서비스)\s*(?:이력|기록|추이)|\b(?:status|uptime|availability|incident)\s+(?:history|timeline)\b/i.test(name) ||
      /(?:\d+\s*(?:시간|일|주|개월|년)|\b\d+[- ](?:hours?|days?|weeks?|months?|years?)\b)/i.test(name) &&
      /상태|가동|장애|이력|\b(?:status|uptime|availability|history)\b/i.test(name);
  }
  function historyStrip(element: Element, frame: DOMRect) {
    if (element.textContent?.trim()) return;
    let first: DOMRect | undefined, previous: DOMRect | undefined;
    let step: number | undefined;
    let paint = '';
    const fills = new Set<string>();
    for (const cell of element.children) {
      if (cell.childElementCount || !cell.matches('i,span,b,div,li') ||
          cell.matches('[hidden],[tabindex],[onclick],[contenteditable],[role]:not([role=none],[role=presentation],[role=listitem])') ||
          !cell.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return;
      const box = cell.getBoundingClientRect();
      if (box.width < 1 || box.height < 2 || box.left < frame.left - 1 || box.right > frame.right + 1 ||
          box.top < frame.top - 1 || box.bottom > frame.bottom + 1 || !reader.measure(cell, box)) return;
      first ??= box;
      if (Math.abs(box.top - first.top) > 1 || Math.abs(box.height - first.height) > 1 ||
          Math.abs(box.width - first.width) > 1) return;
      if (previous) {
        const delta = box.left - previous.left;
        step ??= delta;
        if (Math.abs(delta - step) > 1 || Math.abs(delta) < Math.min(previous.width, box.width) ||
            Math.abs(delta) > box.width + Math.max(4, box.width)) return;
      }
      const style = getComputedStyle(cell);
      if (/^rgba\([^)]*, 0\)$|\/ 0\)$/.test(style.backgroundColor)) return;
      // The wrapper's CSS alone cannot distinguish two different captured histories.
      if (geometry) paint += `;${style.backgroundColor}:${style.borderRadius}`;
      fills.add(style.backgroundColor);
      previous = box;
    }
    // Only the distinct paint values leave the page, not a dated history.
    return { paint, colors: [...fills].sort() };
  }
  const indicators = {
    meter: 'meter,[role=meter]',
    progress: 'progress,[role=progressbar]',
    statusHistoryBar: '[aria-label],[aria-labelledby],[title]',
  };
  const roles = {
    tab: '[role=tab]',
    menuitem: '[role=menuitem]',
    icon: geometry ? '[role=img]:not(img),svg,i:empty,[class~="icon"]:empty:not(img)' : '[role=img]:not(img),svg[aria-label]',
    toggle: '[role=switch]',
    select: 'select,[role=combobox]',
    button: '[role="button"],button:not([role]),input:not([role]):is([type=submit],[type=reset],[type=button],[type=image])',
    link: linkSelector,
    heading: 'h1,h2,h3,h4,h5,h6,[role=heading]',
    checkbox: 'input[type=checkbox],[role=checkbox]',
    radio: 'input[type=radio],[role=radio]',
    textarea: 'textarea',
    input: 'input:not([type=hidden]),[role=searchbox]',
    label: 'label,legend',
    summary: 'summary',
    table: 'table',
    cell: 'th,td',
    navigation: 'nav,[role=navigation]',
    dialog: 'dialog,[role=dialog],[role=alertdialog]',
    card: 'article,[role=article]',
    group: 'fieldset,[role=group],[role=toolbar]',
    text: 'p,small,span,dt,dd,strong,em,del,s,time,mark',
    image: 'img',
    notice: '[role=alert],[role=status],aside,div',
  };
  const properties = [
    'color',
    'background-color',
    'font-family',
    'font-size',
    'font-weight',
    'line-height',
    'text-align',
    'padding',
    'border-radius',
    'border-width',
    'border-style',
    'border-color',
  ];
  // An identity mark stays in context even if its link or typography matches
  // another example. Only this distinction, never the matched text, is retained.
  const identity = /(?:^|[^a-z])(?:logo(?:type)?|word[ _-]?mark|brand[ _-]?mark)(?![a-z])|로고|워드마크/i;
  function identityMark(el: Element) {
    for (const attr of ['class', 'id', 'aria-label', 'alt', 'title', 'itemprop']) {
      const value = el.getAttribute(attr);
      if (value && identity.test(value.replace(/([a-z])([A-Z])/g, '$1 $2'))) return true;
    }
    return el instanceof SVGSVGElement && identity.test(el.querySelector(':scope>title')?.textContent ?? '');
  }
  function identityPart(el: Element, role: string) {
    if (!['image','icon','link','text','heading'].includes(role)) return false;
    if (identityMark(el)) return true;
    const parent = renderedParent(el);
    if (parent && (parent.childElementCount === 1 || parent.matches(linkSelector)) && identityMark(parent)) return true;
    if (role === 'link' || role === 'heading') {
      const graphic = graphics.get(el) ?? el.querySelector('img,svg,[role=img]');
      if (graphic && graphic !== el && identityMark(graphic)) return true;
      if (el.childElementCount === 1 && identityMark(el.firstElementChild!)) return true;
    }
    return false;
  }
  // Do not persist destinations or labels. A stretched link may have no DOM children:
  // its surrounding card owns the visible content, but the link owns the hit area.
  function linkPattern(element: HTMLElement, computed: CSSStyleDeclaration, rect: DOMRect) {
    if (!(element instanceof HTMLAnchorElement) || !/^https?:$/.test(element.protocol) ||
        !element.getAttribute('href')?.trim() || element.getAttribute('href')?.startsWith('#') ||
        element.hasAttribute('download')) return;
    if (element.matches('[aria-haspopup]:not([aria-haspopup=false]),[aria-expanded][aria-controls]'))
      return 'LinkDropdown';
    const stretched = computed.position === 'absolute';
    const owner = stretched ? element.parentElement : element;
    if (!owner || (!stretched && !['block','grid','flex','inline-flex','inline-grid'].includes(computed.display))) return;
    if (stretched) {
      const box = owner.getBoundingClientRect();
      if (Math.abs(rect.width - box.width) > 4 || Math.abs(rect.height - box.height) > 4) return;
    }
    if (owner.querySelector('button,input,select,textarea,[role=button],[role=switch]') ||
        owner.querySelectorAll(linkSelector).length !== Number(stretched)) return;
    let parts = 0;
    for (const part of owner.children) {
      if (part === element || part.matches('svg,[hidden],[aria-hidden=true]')) continue;
      if (part.matches('img,picture,[role=img],i,.icon')) {
        const rect = (part.querySelector('img') ?? part).getBoundingClientRect();
        if (Math.min(rect.width, rect.height) < 48) continue;
      }
      if ((part.textContent?.trim() || part.matches('img,picture')) && part.getClientRects().length &&
          ++parts === 2) return 'CardLink';
    }
  }
  const seen = new Map<Element, number>();
  const indicatorParts = new WeakSet<Element>();
  function excludeIndicatorParts(container: Element | ShadowRoot) {
    if (container instanceof Element && container.shadowRoot) excludeIndicatorParts(container.shadowRoot);
    for (const part of container.querySelectorAll('*')) {
      indicatorParts.add(part);
      if (part.shadowRoot) excludeIndicatorParts(part.shadowRoot);
    }
  }
  const pictures = new Set<Element>();
  const variants: Snapshot['variants'] = [];
  const signatures = new Map<string, number>();
  const dimensions = new Map<number, Map<string, [number, number, number]>>();
  const owned = new WeakSet<Element>();
  function observeVariants(role: string, selector: string) {
    for (const element of query<HTMLElement>(selector)) {
      if (seen.has(element) || indicatorParts.has(element)) continue;
      if (role === 'statusHistoryBar' && !historyName(element)) continue;
      const artwork = geometry && (role === 'image' || role === 'icon');
      if (renderedClosest(element, artwork ? '[hidden]' : '[hidden],[aria-hidden="true" i]')) continue;
      if (
        ['text', 'notice', 'heading'].includes(role) &&
        !Array.from(element.childNodes).some((n) => n instanceof Text && n.data.trim() &&
          (!element.shadowRoot || n.assignedSlot))
      )
        continue;
      if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      const visibleBox = reader.measure(element, rect);
      if (!visibleBox) continue;
      const history = role === 'statusHistoryBar' ? historyStrip(element, rect) : undefined;
      if (role === 'statusHistoryBar' && !history) continue;
      const indicator = role === 'statusHistoryBar' || role === 'meter' || role === 'progress';
      if (indicator) excludeIndicatorParts(element);
      const computed = getComputedStyle(element);
      if (role === 'notice' && computed.backgroundColor === 'rgba(0, 0, 0, 0)') continue;
      if (role === 'link') {
        const graphic = graphicIn(element, computed);
        if (graphic) graphics.set(element, graphic);
        else if (!element.textContent?.trim() && !element.matches('[aria-label],[aria-labelledby],[title]'))
          continue;
      }
      const style = Object.fromEntries(properties.map((key) => [key, computed.getPropertyValue(key)]));
      const control = role === 'link' || role === 'button' || role === 'tab' || role === 'menuitem';
      if (control && computed.borderRadius === '50%') {
        style.width = `${rect.width}px`;
        style.height = `${rect.height}px`;
        style.display = 'inline-block';
      }
      const pattern = role === 'link' ? linkPattern(element, computed, rect) : undefined;
      // CSS alone merges different logos and filled/empty marks. The asset key is
      // local to this capture: never return image URLs or SVG markup in the snapshot.
      let key = (pattern ?? role) + JSON.stringify(style);
      const contextOnly = identityPart(element, role) ||
        (owned.has(element) && ['checkbox','radio','button','icon'].includes(role));
      if (contextOnly) key += ':context';
      if (history && !geometry) key += JSON.stringify(history.colors);
      if (geometry && indicator) {
        // These values only distinguish crops locally, never populate the snapshot.
        key += JSON.stringify([rect.width, rect.height, history?.paint,
          element.getAttribute('aria-valuenow') ?? element.getAttribute('value'),
          element.getAttribute('aria-valuemin') ?? element.getAttribute('min'),
          element.getAttribute('aria-valuemax') ?? element.getAttribute('max')]);
      }
      if (artwork) {
        const source = element instanceof HTMLImageElement ? element.currentSrc :
          element.matches('svg') ? `svg:${seen.size}` : computed.backgroundImage;
        key += JSON.stringify([source,computed.backgroundPosition,rect.width,rect.height]);
      }
      let id = signatures.get(key);
      if (id === undefined) {
        id = variants.length;
        signatures.set(key, id);
        variants.push({
          role,
          style,
          count: 0,
          ...(pattern ? { pattern } : {}),
          ...(contextOnly ? { contextOnly: true } : {}),
          ...(history ? { segmentColors: history.colors } : {}),
          ...(control ? { sample: controlSample(element, rect) } : {}),
        });
      }
      const variant = variants[id];
      variant.count++;
      if (control || ['input','select','textarea','checkbox','radio','toggle','summary','notice','group'].includes(role)) {
        let sizes = dimensions.get(id);
        if (!sizes) dimensions.set(id, sizes = new Map());
        const sizeKey = `${rect.width}:${rect.height}`;
        const size = sizes.get(sizeKey);
        if (size) size[2]++;
        else sizes.set(sizeKey, [rect.width, rect.height, 1]);
      }
      if (geometry && !variant.box) variant.box = visibleBox;
      seen.set(element, id);
      if (role === 'image' && Math.min(rect.width, rect.height) >= 48) pictures.add(element);
    }
  }
  // Determine ownership before deduplicating styles. A checkbox in a card
  // can look identical to an independent checkbox elsewhere on the page.
  for (const [role, selector] of Object.entries(indicators)) observeVariants(role, selector);
  const pieces = observePieces();
  for (const [role, selector] of Object.entries(roles)) observeVariants(role, selector);
  for (const [id,sizes] of dimensions) variants[id].radiusSizes = [...sizes.values()];
  // A region is a subtree, not a run of similar styles. DOM order makes every
  // subtree contiguous, so the first and last parts identify the shared wrapper.
  const maxRegions = 6;
  function split(nodes: Element[], start: number, end: number): Region[] | undefined {
    if (end - start < 3) return;
    let wrapper = nodes[start];
    while (!wrapper.contains(nodes[end - 1])) wrapper = wrapper.parentElement!;
    if (wrapper === nodes[start]) return; // A part cannot be split from its own content.

    const branches: { node: Element; start: number; end: number }[] = [];
    for (let i = start; i < end;) {
      if (branches.length === maxRegions) return;
      let node = nodes[i];
      while (node.parentElement !== wrapper) node = node.parentElement!;
      const first = i++;
      while (i < end && node.contains(nodes[i])) i++;
      branches.push({ node, start: first, end: i });
    }
    if (branches.length === end - start) return; // Just a sequence of atoms.

    // Require a single layout axis, including reversed flows. Wrapped grids
    // and overlapping layers don't supply evidence for a row or column.
    const boxes = branches.map(({ node }) => node.getBoundingClientRect());
    if (boxes.some((box) => !box.width || !box.height)) return;
    function separated(from: 'left' | 'top', to: 'right' | 'bottom') {
      const forward = boxes[0][from] < boxes[1][from];
      return boxes.every(
        (box, i) => i === 0 || (forward ? boxes[i - 1][to] <= box[from] : box[to] <= boxes[i - 1][from]),
      );
    }
    const row = separated('left', 'right');
    if (row === separated('top', 'bottom')) return;
    return branches.map(({ node, start, end }) => {
      const region: Region = { start, end, direction: row ? 'row' : 'column' };
      geometry?.branches.set(region, node);
      return region;
    });
  }

  function regionsFor(nodes: Element[]): Region[] | undefined {
    const outer = split(nodes, 0, nodes.length);
    if (!outer) return;
    // Expose one more level of parallel siblings, but keep each region's
    // internal stack and any longer collections intact.
    const regions: Region[] = [];
    for (const region of outer) {
      const inner = split(nodes, region.start, region.end);
      if (inner && inner[0].direction === region.direction) regions.push(...inner);
      else if (
        region.direction === 'row' &&
        inner?.length === 2 &&
        inner[0].end - inner[0].start > inner[1].end - inner[1].start
      ) {
        // A spanning note under two columns should not hide the columns above it.
        const main = split(nodes, inner[0].start, inner[0].end);
        if (main?.[0].direction === 'row') {
          const note = inner[1];
          note.direction = 'row';
          note.below = true;
          regions.push(...main, note);
        } else regions.push(region);
      } else regions.push(region);
      if (regions.length > maxRegions) return outer;
    }
    return regions;
  }
  // Count only actual parts. Layout tables and nested control labels must not
  // turn a wrapper into an item or obscure a single meaningful child.
  const containerRoles = ['navigation', 'group', 'table', 'cell', 'card', 'dialog'];
  const searchSelector = 'input[type=search],input[enterkeyhint=search],[role=searchbox],input[name=search i],input[aria-label*=\"검색\"],input[placeholder*=\"검색\"]';
  const subtrees = new Map<
    Element,
    { size: number; links: number; pictures: number; content: boolean; search: boolean }
  >();
  for (const [el, id] of seen) {
    const role = variants[id].role;
    const picture = pictures.has(el);
    const control = ['text', 'label', 'icon', 'notice', 'image'].includes(role)
      ? renderedClosest(renderedParent(el), controlSelector)
      : null;
    // Keep full-size content images (such as linked card covers) as media.
    // Icons and navigation graphics belong to the action, not a second part.
    if (
      owned.has(el) || containerRoles.includes(role) ||
      (control &&
        (!picture ||
          control.matches('button,[role=button]') ||
          renderedClosest(control, 'nav,[role=navigation],[role=menu],[role=toolbar]')))
    ) {
      seen.delete(el);
      continue;
    }
    const content = ['heading', 'text', 'link', 'button'].includes(role);
    const search = el.matches(searchSelector);
    for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
      let tree = subtrees.get(node);
      if (!tree) {
        tree = { size: 0, links: 0, pictures: 0, content: false, search: false };
        subtrees.set(node, tree);
      }
      tree.size++;
      if (role === 'link') tree.links++;
      if (picture) tree.pictures++;
      tree.content ||= content;
      tree.search ||= search;
    }
  }

  // A collection is not itself a card. Look through wrapping layers, but
  // never split a row whose cells supply complementary parts of one item.
  const boundaries =
    'header,footer,nav,search,form,fieldset,dialog,article,section,ul,ol,tr,td,li,div,[role]';
  const firstList = new Map<ParentNode, Element>();
  const independentLists = new Set<Element>();
  const collections = new Set<Element>();
  const grids = new Set<Element>();
  for (const [node, tree] of subtrees) {
    // Independent link lists sharing a bar are separate frames even when the
    // links use identical styles. Leave lists inside a card or list item alone.
    if (
      tree.links >= 2 &&
      !tree.pictures &&
      tree.links * 2 >= tree.size &&
      node.matches('ul,ol,[role=list],[role=menu]') &&
      !node.parentElement?.closest('article,li,[role=article],[role=listitem]')
    ) {
      const parent = node.parentNode!;
      const first = firstList.get(parent);
      if (!first) firstList.set(parent, node);
      else {
        independentLists.add(first);
        independentLists.add(node);
        for (let p = node.parentElement; p && !collections.has(p); p = p.parentElement)
          collections.add(p);
      }
    }
    if (tree.pictures < 2 || !tree.content) continue;
    const row = node.localName === 'tr';
    let items = 0;
    for (const child of node.children) {
      const branch = subtrees.get(child);
      if (!branch) continue;
      if (branch.pictures && branch.content && child.matches(boundaries)) items++;
      else if (row) {
        items = 0;
        break;
      }
    }
    if (items < 2) continue;
    if (row) grids.add(node.parentElement!);
    for (let p: Element | null = node; p && !collections.has(p); p = p.parentElement) collections.add(p);
  }

  const baseTarget = document.querySelector('base[target]')?.getAttribute('target');
  const activeClass = /(?:^|[\s_-])(?:on|active|current|selected)(?:$|[\s_-])/i;
  function linkEvidence(element: Element, part: number): LinkEvidence {
    // Resolve targets locally. Neither the address nor handler code leaves the page.
    const href = element.getAttribute('href')?.trim();
    let url: HTMLAnchorElement | null = null;
    if (href !== undefined) {
      if (element instanceof HTMLAnchorElement) url = element;
      else {
        url = document.createElement('a');
        url.href = href;
      }
    }
    const samePath = !!url && url.origin === location.origin && url.pathname === location.pathname;
    let action: LinkEvidence['action'] = 'other';
    if (url?.protocol === 'javascript:' || ((!href || href === '#') && element.hasAttribute('onclick')))
      action = 'command';
    else if (url && element.hasAttribute('download')) action = 'download';
    else if (url && samePath && url.search === location.search && url.href.includes('#')) action = 'anchor';
    else if (url?.protocol === 'http:' || url?.protocol === 'https:')
      action = url.origin === location.origin ? 'internal' : 'external';

    const graphic = graphics.get(element);
    const expanded = element.getAttribute('aria-expanded')?.toLowerCase();
    const link: LinkEvidence = {
      part,
      action,
      samePath,
      newWindow: (element.getAttribute('target') ?? baseTarget)?.toLowerCase() === '_blank',
      current: element.matches('[aria-current]:not([aria-current=""],[aria-current="false" i])'),
      selected: element.matches('[aria-selected="true" i]'),
      disabled: element.hasAttribute('disabled') || !!renderedClosest(element, '[inert],[aria-disabled="true" i]'),
      marker:
        activeClass.test(element.getAttribute('class') ?? '') ||
        activeClass.test(element.parentElement?.getAttribute('class') ?? ''),
      icon: !!graphic,
    };
    if (expanded === 'true' || expanded === 'false') link.expanded = expanded === 'true';
    if (canReadLabel(element)) {
      const label = linkLabel(element, graphic);
      if (label) link.label = label;
    }
    return link;
  }
  function linksFor(nodes: Element[], parts: number[]) {
    let links: LinkEvidence[] | undefined;
    for (let part = 0; part < parts.length; part++) {
      if (variants[parts[part]].role !== 'link') continue;
      (links ??= []).push(linkEvidence(nodes[part], part));
    }
    return links;
  }

  function coordinatedButtons(node: Element, parts: Element[]) {
    if (!parts.every(part => part.matches(roles.button))) return;
    const target = parts[0].getAttribute('aria-controls')?.trim();
    if (target && parts.every(part => part.getAttribute('aria-controls')?.trim() === target)) {
      const panel = referenceFor(node, target);
      if (panel && !panel.contains(node) && !parts.includes(panel)) return 'sharedTarget';
    }
    if (!node.matches('[role=group],[role=toolbar]')) return;
    let selected = 0;
    for (const part of parts) {
      if (part.hasAttribute('aria-controls')) return;
      const pressed = part.getAttribute('aria-pressed');
      if (pressed === 'true') selected++;
      else if (pressed !== 'false') return;
    }
    if (selected === 1) return 'selection';
  }
  function opensSubmenu(part: Element) {
    function hasMenu(panel: Element) {
      for (const link of panel.querySelectorAll('a[href],[role=link],[role=menuitem]')) {
        if (part.contains(link) || link.closest('dialog,[role=dialog],[role=alertdialog]')) continue;
        // A disclosure containing prose with a link is not a submenu.
        if (link.parentElement === panel || link.matches('[role=menuitem]') ||
            panel.contains(link.closest('ul,ol,menu,nav,[role=menu],[role=list],[role=navigation]'))) return true;
      }
      return false;
    }
    if (part.matches('details > summary:first-of-type')) return hasMenu(part.parentElement!);
    if (!part.matches(controlSelector) || !part.matches('[aria-expanded=true],[aria-expanded=false]') ||
        part.matches('[aria-haspopup]:not([aria-haspopup=menu],[aria-haspopup=true],[aria-haspopup=false])')) return false;
    const id = (part.getAttribute('aria-controls') || part.getAttribute('aria-owns'))?.trim();
    const panel = id ? referenceFor(part, id) : part.nextElementSibling;
    if (!panel || panel.contains(part) || panel.matches('dialog,[role=dialog],[role=alertdialog]')) return false;
    // An unreferenced, adjacent block is not enough to establish ownership.
    if (!id && !(part.parentElement?.matches('li,[role=menuitem]') &&
        panel.matches('ul,ol,menu,[role=menu]'))) return false;
    return hasMenu(panel);
  }

  // Walk outer boundaries first. A selected container owns its descendants exactly once.
  const groups = new Map<string, Snapshot['groups'][number]>();
  const families = new Map<Node, Map<string, number>>();
  let serial = 0;
  const claimed = new Set<Element>();
  const semantic: Record<string, string> = {
    header: 'navigation',
    footer: 'navigation',
    nav: 'navigation',
    navigation: 'navigation',
    search: 'search',
    form: 'form',
    fieldset: 'form',
    dialog: 'dialog',
    alertdialog: 'dialog',
    article: 'card',
    toolbar: 'toolbar',
    tablist: 'tabs',
    menu: 'menu',
    menubar: 'menu',
    radiogroup: 'form',
    listbox: 'menu',
  };
  const siblings = new Map<ParentNode, Map<string, number>>();
  for (const node of query(boundaries)) {
    const tree = subtrees.get(node);
    if (!tree || tree.size > 80 || claimed.has(node) || collections.has(node)) continue;
    if (tree.size < 2 && !node.matches('nav,header,footer,[role=navigation],[role=menubar],[role=menu]')) continue;
    if (renderedClosest(node, controlSelector)) continue;
    const tag = node.getAttribute('role') || node.localName;
    let kind = Object.hasOwn(semantic, tag) ? semantic[tag] : undefined;
    if (independentLists.has(node))
      kind = node.closest('nav,header,footer,[role=navigation]') ? 'navigation' : 'menu';
    if (
      (!kind || tag === 'header' || tag === 'footer') &&
      node.querySelector('form,search,article,nav,[role=search],[role=dialog]')
    )
      continue;
    if (kind === 'navigation' && tree.search) kind = undefined;
    const bounds = node.getBoundingClientRect();
    if ((!kind || kind === 'form') && bounds.height > 2 * innerHeight) continue;
    // A viewport-sized mixed panel is not a single item just because it contains a cover.
    if (
      !kind &&
      tree.pictures &&
      tree.size > 12 &&
      bounds.height > innerHeight * 0.8 &&
      bounds.width > innerWidth * 0.6
    )
      continue;

    // Inherit repetition through inert wrappers without replacing the measured
    // frame. A grid's rows (including a partially filled last row) share one owner.
    let root = node;
    let parent = root.parentElement;
    while (
      parent &&
      parent.matches('div:not([role]),li,td,table,tbody,tr') &&
      subtrees.get(parent)?.size === tree.size &&
      !grids.has(parent) &&
      !grids.has(parent.parentElement!)
    ) {
      root = parent;
      parent = root.parentElement;
    }
    if (parent && grids.has(parent)) continue;
    // Top-level shadow siblings share the fragment, never the host's siblings.
    const scope = root.parentNode!;
    const grid = root.localName === 'td' && parent && grids.has(parent.parentElement!) ? parent.parentElement : null;
    if (node.localName === 'td' && (!grid || !tree.pictures || !tree.content)) continue;
    const boundary = root.getAttribute('role') || root.localName;
    let counts = siblings.get(scope);
    if (!counts) {
      counts = new Map();
      for (const child of scope.children) {
        if ((subtrees.get(child)?.size ?? 0) < 2) continue;
        const role = child.getAttribute('role') || child.localName;
        counts.set(role, (counts.get(role) ?? 0) + 1);
      }
      siblings.set(scope, counts);
    }
    const repeated = !!grid || (!independentLists.has(node) && (counts.get(boundary) ?? 0) > 1);
    if (!kind && !tree.search && !repeated && !['ul', 'ol', 'section'].includes(tag) &&
        !node.matches(':has(> :is(button,[role=button])[aria-controls]),[role=group]:has([aria-pressed])')) continue;
    if (
      !kind &&
      ['ul', 'ol', 'section'].includes(tag) &&
      Array.from(node.children).some(
        (child) => (subtrees.get(child)?.size ?? 0) >= 3 && child.querySelector('article,button,input,img'),
      )
    )
      continue;
    const parts: number[] = [];
    const partNodes: Element[] = [];
    const rolesHere = new Set<string>();
    let fields = 0,
      links = 0,
      icons = 0;
    for (const child of node.querySelectorAll('*')) {
      const id = seen.get(child);
      if (id === undefined) continue;
      const role = variants[id].role;
      rolesHere.add(role);
      if (role === 'input' || role === 'select' || role === 'textarea') fields++;
      else if (role === 'link') links++;
      else if (role === 'image' && !pictures.has(child)) icons++;
      parts.push(id);
      partNodes.push(child);
    }
    let interaction: Snapshot['groups'][number]['interaction'];
    if ((kind === 'navigation' || kind === 'menu') && partNodes.some(opensSubmenu)) interaction = 'submenu';
    // A collapsed submenu may expose only its trigger.
    if (parts.length < 2 && !interaction) continue;
    // Repeating a row of unrelated commands does not give it a shared state.
    // Keep individual button/link variants; retain coordinated controls and actual content cards.
    if ((!kind || kind === 'toolbar' || kind === 'card') && rolesHere.has('button') &&
        partNodes.every(part => part.closest(controlSelector))) {
      interaction = coordinatedButtons(node, partNodes);
      if (!interaction) continue;
      kind = 'toolbar';
    }
    if (kind === 'form' && !fields && !rolesHere.has('checkbox') && !rolesHere.has('radio')) kind = undefined;
    if (!kind && fields && !tree.pictures) {
      // One incidental field is not evidence that a whole content area is a form.
      if (links > fields || parts.length > fields * 6) continue;
      kind = 'form';
    }
    if (kind === 'form' && tree.search) kind = 'search';
    if (!kind) {
      const actions = rolesHere.has('button') || rolesHere.has('checkbox');
      const iconMenu = links >= 3 && icons >= links && tree.pictures < icons && !actions;
      if (iconMenu) kind = 'menu';
      else if (tree.pictures && rolesHere.size > 1)
        kind = rolesHere.has('heading') || rolesHere.has('text') || actions ? 'card' : 'media';
      else if (actions) kind = 'toolbar';
      else if (links) kind = 'menu';
      else if (rolesHere.has('heading')) kind = 'section';
      else continue;
    }
    const owner = grid ?? (repeated ? scope : node);
    let familiesHere = families.get(owner);
    if (!familiesHere) {
      familiesHere = new Map();
      families.set(owner, familiesHere);
    }
    // Adjacent menus can serve different purposes. Use their prevailing link
    // style rather than the first (often selected) item or the item count.
    let linkStyle: number | undefined;
    if (repeated && links && (kind === 'menu' || kind === 'navigation')) {
      const frequency = new Map<number, number>();
      let max = 0;
      for (const id of parts) {
        if (variants[id].role !== 'link') continue;
        const count = (frequency.get(id) ?? 0) + 1;
        frequency.set(id, count);
        if (count > max) {
          linkStyle = id;
          max = count;
        }
      }
    }
    const signature = [
      boundary,
      kind,
      interaction,
      linkStyle,
      ...['checkbox', 'radio', 'textarea', 'input', 'button', 'heading'].filter((role) =>
        rolesHere.has(role),
      ),
    ].join(':');
    if (!familiesHere.has(signature)) familiesHere.set(signature, ++serial);
    const family = familiesHere.get(signature)!;
    const align = getComputedStyle(node).textAlign;
    const regions =
      kind === 'menu' || kind === 'tabs' || rolesHere.size === 1 ? undefined : regionsFor(partNodes);
    const evidence = linksFor(partNodes, parts);
    const behavior =
      evidence &&
      JSON.stringify(
        evidence,
        includeLabels ? (field, value) => (field === 'label' ? undefined : value) : undefined,
      );
    const key = `${family}:${align}:${parts.join(',')}:${JSON.stringify(regions)}:${behavior}`;
    const group: Snapshot['groups'][number] = groups.get(key) ?? {
      family,
      kind,
      ...(interaction ? { interaction } : {}),
      parts,
      count: 0,
      align,
      ...(regions ? { regions } : {}),
      ...(evidence ? { links: evidence } : {}),
    };
    group.count++;
    if (geometry && !group.box) geometry.captureGroup(group, node, partNodes, regions);
    groups.set(key, group);
    for (const child of node.querySelectorAll(boundaries)) claimed.add(child);
  }
  // A parallel inventory, not a new grouping/approval pass. Inspect local hints
  // and rendered structure; only fixed identifiers and occurrence counts escape.
  function observePieces() {
    const pieces = new Map<string, ObservedPiece>();
    const owners = new WeakMap<Element, string>();
    const boxes = new WeakMap<Element, Box | null>();
    const { measure } = reader;
    const excluded = '[hidden],[inert],[aria-hidden="true" i],[contenteditable]:not([contenteditable=false]),template';
    function visible(el: Element) {
      if (boxes.has(el)) return !!boxes.get(el);
      boxes.set(el, null);
      if (indicatorParts.has(el) || renderedClosest(el, excluded) ||
          !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
      const box = measure(el);
      if (!box || box[2] < 2 || box[3] < 2) return false;
      // Off-viewport content is part of a full-page capture. Never scroll to
      // probe it. Inside the viewport reject samples covered by another layer.
      const x = box[0] - scrollX + box[2] / 2, y = box[1] - scrollY + box[3] / 2;
      if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight) {
        // Document hit testing retargets to the outermost host. Descend to
        // distinguish the actual surface from a covering layer in its root.
        let hit = document.elementFromPoint(x, y);
        while (hit?.shadowRoot) {
          const inner: Element | null = hit.shadowRoot.elementFromPoint(x, y);
          if (!inner || inner === hit) break;
          hit = inner;
        }
        const surface = el instanceof SVGElement ? el.ownerSVGElement ?? el : el;
        // Native image-map hits are retargeted to an <area> outside the image.
        if (hit instanceof HTMLAreaElement && surface instanceof HTMLImageElement &&
            surface.useMap === `#${hit.closest('map')?.name}`) hit = surface;
        if (hit && !containsRendered(surface, hit) && !containsRendered(hit, surface) &&
            !(surface instanceof SVGSVGElement && hit instanceof HTMLImageElement &&
              surface.parentElement === hit.parentElement && getComputedStyle(surface).pointerEvents === 'none')) return false;
      }
      boxes.set(el, box);
      return true;
    }
    function containsRendered(parent: Element, child: Element) {
      if (parent.contains(child)) return true;
      for (let node = renderedParent(child); node; node = renderedParent(node)) {
        if (node === parent) return true;
      }
      return false;
    }
    function samples(nodes: Iterable<Element>, limit: number) {
      const result: Element[] = [];
      for (const el of nodes) {
        if (!visible(el)) continue;
        result.push(el);
        if (result.length === limit) break;
      }
      return result;
    }
    function select(el: Element, query: string, limit = 24) {
      return samples(el.querySelectorAll(query), limit);
    }
    const attributes = ['class', 'id', 'aria-label', 'title', 'alt', 'data-chart-type'];
    function hint(el: Element) {
      // Normalize camelCase and separator-delimited tokens locally. Never use
      // href, src, input values, handler code or page text as an identifier.
      let name = '';
      for (const attr of attributes) {
        const value = el.getAttribute(attr);
        if (value) name += ` ${value}`;
      }
      const reference = el.getAttribute('aria-labelledby');
      if (reference) {
        for (const id of reference.trim().split(/\s+/)) {
          const label = referenceFor(el, id);
          if (label && !label.childElementCount && visible(label)) name += ` ${text(label)}`;
        }
      }
      return name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();
    }
    function text(el: Element) {
      if (el.matches('input,textarea,select')) return '';
      if (!el.childElementCount && !el.shadowRoot) return el.textContent?.trim() ?? '';
      return renderedText(el);
    }
    function renderedText(el: Element, annotate?: (parent: Element, value: string) => string) {
      // innerText includes aria-hidden and transparent descendants. Probe only
      // short rendered text runs, not field values or hidden fallback content.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let label = '';
      for (let node = walker.nextNode(); node && label.length <= 128; node = walker.nextNode()) {
        const parent = node.parentElement!;
        if (!node.textContent?.trim() || parent.closest('textarea,select') ||
            (parent.shadowRoot && !(node as Text).assignedSlot)) continue;
        if (parent === el || visible(parent)) label += ` ${annotate ? annotate(parent, node.textContent) : node.textContent}`;
      }
      return label.trim().replace(/\s+/g, ' ');
    }
    const clear = 'rgba(0, 0, 0, 0)';
    function surface(el: Element) {
      const style = getComputedStyle(el);
      return style.backgroundColor !== clear || style.boxShadow !== 'none' || parseFloat(style.borderTopWidth) > 0;
    }

    const grid = 'table,[role=table],[role=grid],[role=treegrid]';
    const calendar = /\b(?:calendar|datepicker|date picker|month view|week view|day grid)\b|달력|캘린더|날짜 선택/;
    const weekday = /^(?:[월화수목금토일](?:요일)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)$/i;
    const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
    function dates(cells: Element[], named: boolean, sevenColumns: boolean) {
      if (cells.length < 7) return;
      const labels = cells.map(text);
      const week = new Set(labels.slice(0, 7).filter(label => weekday.test(label)));
      if (!named && week.size !== 7) return;
      if (named && labels.length === 12 && labels.every((label, i) =>
        label === `${i + 1}월` || label === `${i + 1}` ||
        label.slice(0, 3).toLowerCase() === months[i]))
        return 'calendar:year';
      if (!sevenColumns && week.size !== 7) return;
      // A date column (or a timetable with weekday headings) is not a month.
      // Require an actual sequence of day numbers, allowing a month boundary.
      let previous = 0, run = 0, longest = 0;
      for (const label of labels) {
        const day = Number(/^(\d{1,2})(?:일)?(?:\s|$)/.exec(label)?.[1]);
        if (!(day >= 1 && day <= 31)) continue;
        run = day === previous + 1 || (previous >= 28 && day === 1) ? run + 1 : 1;
        longest = Math.max(longest, run);
        previous = day;
      }
      if (longest >= 21) return 'calendar:month';
      if (longest === 7 && labels.length <= 14) return 'calendar:week';
    }
    function matrix(el: Element, name: string) {
      if (el.matches('[role=none],[role=presentation]')) return;
      const rows = select(el, ':scope>tr,:scope>:is(thead,tbody,tfoot,[role=rowgroup])>:is(tr,[role=row]),:scope>[role=row]', 9);
      const cells = rows.map(row => select(row, ':scope>:is(td,th,[role=gridcell],[role=cell],[role=rowheader],[role=columnheader])', 8));
      const named = calendar.test(name) || (!!el.parentElement && calendar.test(hint(el.parentElement))) ||
        select(el, ':scope>caption', 1).some(caption => calendar.test(text(caption).toLowerCase()));
      const seven = cells.filter(row => row.length === 7);
      if (seven.length || (named && cells.length && cells.length * cells[0].length === 12)) {
        const kind = dates(seven.length ? seven.flat() : cells.flat(), named, !!seven.length);
        if (kind) return kind;
      }
      if (rows.length < 2 || cells.some(row => row.length < 2)) return;
      const headers = cells[0].some(cell => cell.matches('th,[role=columnheader]'));
      const data = cells.slice(Number(headers));
      if (!data.length || !data.some(row => row.some(cell => text(cell)))) return;
      if (!headers && !el.matches('[role=table],[role=treegrid]') &&
          (el.querySelector('table,article,form,nav,img,button,input') ||
           !data.every(row => row.length === data[0].length && row.every(cell => text(cell))))) return;
      const [first, second] = data[0];
      if (second.getBoundingClientRect().top >= first.getBoundingClientRect().bottom) return 'table:stacked';
      const colors = data.map(row => {
        const color = getComputedStyle(row[0]).backgroundColor;
        return color === clear ? getComputedStyle(row[0].parentElement!).backgroundColor : color;
      });
      if (colors.length >= 3 && colors[0] !== colors[1] && colors.every((color, i) => color === colors[i % 2]))
        return 'table:striped';
      if (data.every(row => row[0].getBoundingClientRect().height <= 26) &&
          (parseFloat(getComputedStyle(first).fontSize) <= 14 || /\b(?:compact|dense)\b/.test(name) || data.length >= 4))
        return 'table:compact';
      return 'table:plain';
    }
    function description(el: Element) {
      const terms = select(el, ':scope>dt,:scope>div>dt', 6);
      const values = select(el, ':scope>dd,:scope>div>dd', 6);
      if (!terms.length || !values.length || !text(terms[0]) || !text(values[0])) return;
      const term = terms[0].getBoundingClientRect();
      if (getComputedStyle(el).display.includes('grid') ||
          (terms.length > 1 && terms[1].getBoundingClientRect().left >= term.right)) return 'descriptionList:grid';
      return values[0].getBoundingClientRect().left >= term.right ? 'descriptionList:inline' : 'descriptionList:rows';
    }

    const cloud = /\b(?:word|tag) ?cloud\b|워드\s*클라우드|단어\s*구름/;
    const seat = /\b(?:seat(?:ing)?s?|seatmap|seatingchart)\b|좌석|자리 배치/;
    const chart = /\b(?:charts?|graphs?|plot|sparkline|treemap|recharts|highcharts|apexcharts|echarts)\b|차트|그래프/;
    function bars(rects: Element[], name: string) {
      if (rects.length < 3) return;
      const marks = rects.map(rect => rect.getBoundingClientRect());
      const first = marks[0];
      if (/\btree ?map\b|트리맵/.test(name)) return 'chart:treemap';
      if (/\bstacked\b|누적/.test(name)) return 'chart:stackedBar';
      const vertical = marks.every(bar => Math.abs(bar.bottom - first.bottom) < 2) &&
        marks.some(bar => Math.abs(bar.height - first.height) > 2 && bar.left !== first.left);
      const horizontal = marks.every(bar => Math.abs(bar.left - first.left) < 2) &&
        marks.some(bar => Math.abs(bar.width - first.width) > 2 && bar.top !== first.top);
      if (vertical || horizontal || /\bbars?\b|막대/.test(name)) return 'chart:bar';
    }
    function graphic(el: Element, name: string, box: Box) {
      const parent = el.parentElement;
      if (parent) name += ` ${hint(parent)}`;
      if (el instanceof SVGSVGElement) name += ` ${el.querySelector(':scope>title')?.textContent?.toLowerCase() ?? ''}`;
      if (/\bqr(?: ?code)?\b|큐알(?:코드)?/.test(name) && box[2] >= 40 &&
          Math.abs(box[2] - box[3]) <= box[2] * .1 &&
          (el instanceof HTMLImageElement ? el.naturalWidth > 0 :
            el instanceof HTMLCanvasElement || select(el, 'path,rect', 1).length)) return 'qrCode:plain';
      if (el instanceof HTMLImageElement || box[2] < 64 || box[3] < 36 ||
          /\b(?:icon|logo|decorative|thumbnail|screenshot)\b|아이콘|스크린샷/.test(name)) return;
      if (cloud.test(name) || seat.test(name)) return;
      const named = chart.test(name) || el.matches('[role=graphics-document],[data-chart-type]');
      if (el instanceof HTMLCanvasElement) {
        // An anonymous canvas in a chart wrapper could be an overlay. Require
        // the canvas itself to describe the data display or declare its type.
        if (!named || box[2] < 100 || box[3] < 60 ||
            !el.matches('[aria-label],[aria-labelledby],[data-chart-type],[role=graphics-document]')) return;
      } else {
        // Require live data marks, not a background, an SVG <image>, axes
        // alone, a legend, or a small chart icon. No canvas pixel readback.
        const marks = select(el, 'rect,path,polyline,polygon,circle', 80).filter(mark => {
          if (mark.closest('defs,clipPath,mask,pattern,symbol')) return false;
          const style = getComputedStyle(mark);
          return (style.fill !== 'none' && style.fill !== clear && Number(style.fillOpacity) > 0) ||
            (style.stroke !== 'none' && style.stroke !== clear && Number(style.strokeOpacity) > 0 && parseFloat(style.strokeWidth) > 0);
        });
        if (!marks.length) return;
        const numeric = select(el, 'text', 16).filter(label => /\d/.test(text(label))).length;
        if (!named && numeric < 2) return;
        const rects = marks.filter(mark => mark.matches('rect'));
        const dots = marks.filter(mark => mark.matches('circle'));
        const paths = marks.filter(mark => mark.matches('path,polyline,polygon'));
        const arcs = paths.filter(mark => /[aA]/.test(mark.getAttribute('d') ?? ''));
        const series = paths.find(mark => {
          const points = mark.getAttribute('d') ?? mark.getAttribute('points') ?? '';
          return !/[aA]/.test(points) && (points.match(/-?\d*\.?\d+/g)?.length ?? 0) >= 6 &&
            mark.getBoundingClientRect().width >= box[2] * .4;
        });
        if (dots.some(dot => getComputedStyle(dot).strokeDasharray !== 'none' &&
            dot.getBoundingClientRect().width > 30) && named) return 'chart:donut';
        if (arcs.length >= 2 && named)
          return /\b(?:donut|doughnut)\b|도넛/.test(name) ||
            arcs.every(arc => (arc.getAttribute('d')!.match(/[aA]/g)?.length ?? 0) >= 2) ? 'chart:donut' : 'chart:pie';
        const kind = bars(rects, name);
        if (kind) return kind;
        if (series) return /\barea\b|영역/.test(name) ||
          (getComputedStyle(series).fill !== 'none' && /z\s*$/i.test(series.getAttribute('d') ?? ''))
          ? 'chart:area' : 'chart:line';
        if (dots.length >= 4 && (numeric >= 2 || /\bscatter\b|산점/.test(name))) return 'chart:scatter';
        if (!named || marks.length < 3 || numeric < 2) return;
        return 'chart:other';
      }
      if (/\bstacked\b|누적/.test(name)) return 'chart:stackedBar';
      if (/\bbars?\b|막대/.test(name)) return 'chart:bar';
      if (/\bline\b|꺾은선/.test(name)) return 'chart:line';
      if (/\barea\b|영역/.test(name)) return 'chart:area';
      if (/\bpie\b|원형/.test(name)) return 'chart:pie';
      if (/\b(?:donut|doughnut)\b|도넛/.test(name)) return 'chart:donut';
      if (/\btree ?map\b|트리맵/.test(name)) return 'chart:treemap';
      if (/\bscatter\b|산점/.test(name)) return 'chart:scatter';
      return 'chart:other';
    }
    function wordCloud(el: Element) {
      const words = select(el, 'a,span,text,b,em,strong,li', 48)
        .filter(word => !word.childElementCount && text(word) && text(word).length < 32);
      if (words.length >= 5 && new Set(words.map(word => getComputedStyle(word).fontSize)).size >= 3)
        return 'wordCloud:plain';
    }
    // A person's identity is supplied by the page, not by a circular crop,
    // aspect ratio, filename or an attempt to infer a face from pixels.
    function avatar(el: Element, name: string) {
      if (identityPart(el, 'image') || /\b(?:banner|cover|logo|icon|poster)\b|배너|표지|로고|아이콘/.test(name)) return false;
      if (el.matches('[itemprop~=image]') && el.closest('[itemtype$="/Person"]')) return true;
      const parent = renderedParent(el);
      const context = parent ? `${hint(parent)} ${parent.localName.replaceAll('-', ' ')}` : '';
      const person = /\b(?:avatar|headshot|profile (?:image|pic|picture|photo)|(?:user|player|person|author|member) (?:portrait|image|photo))\b|아바타|(?:프로필|기사|선수|저자|사용자|인물)\s*(?:사진|이미지)/;
      if (person.test(name) || (el.parentNode instanceof ShadowRoot || parent?.childElementCount === 1) && person.test(context)) return true;
      const label = (el.getAttribute('alt') || el.getAttribute('aria-label'))?.trim();
      if (!label || !parent) return false;
      return /\bportrait\b|초상화/.test(context) ||
        /\b(?:profile|user|member|author|player|person)\b|프로필|선수|사용자|저자/.test(context) &&
          select(parent, '[itemprop~=name],.name,strong,b,a,[role=heading]', 4).some(item => text(item) === label);
    }

    function cardChoice(el: Element) {
      const input = el instanceof HTMLLabelElement ? el.control : el;
      if (!input?.matches('input[type=checkbox]:is(:not([role]),[role=checkbox]),[role=checkbox][aria-checked]:not(input)') ||
          el.matches('input')) return;
      // A separate preview, purchase action, second option, etc. is not owned
      // by the checkbox. A compact label or decorated checkmark is not a card.
      const boundary = el.closest(card) ?? el;
      for (const other of boundary.querySelectorAll(`${controlSelector},input:not([type=hidden]),select,textarea,summary,[role=checkbox],[role=radio],[role=switch],[contenteditable]`))
        if (other !== input) return;
      const label = text(el);
      if (!label) return;
      const title = select(el, 'strong,b,h1,h2,h3,h4,h5,h6,[role=heading]', 1)[0];
      const cardSurface = boundary.matches(card) || surface(el) || /\bcard\b|카드/.test(hint(el));
      const heading = title && text(title);
      const rich = heading && heading !== label && (cardSurface || select(el, 'small,p,span,dd', 1).length > 0) ||
        select(el, 'img,[role=img]', 1).some(image => {
          const box = boxes.get(image)!;
          return Math.min(box[2], box[3]) >= 32;
        }) ||
        cardSurface && samples(el.children, 8).some(child => {
          const detail = text(child);
          return detail && detail !== label;
        });
      if (!rich) return;
      if (input instanceof HTMLInputElement) return input.indeterminate ? 'mixed' : input.checked ? 'checked' : 'unchecked';
      const checked = input.getAttribute('aria-checked');
      if (checked === 'true' || checked === 'false' || checked === 'mixed')
        return checked === 'mixed' ? 'mixed' : checked === 'true' ? 'checked' : 'unchecked';
    }

    const routeMap = /\b(?:route|transit|subway|metro|railway) (?:map|diagram|line)\b|노선도/;
    function hasRouteStops(el: Element) {
      // A raster map or a list of nearby links does not describe a path.
      if (el.matches('img,canvas')) return false;
      const track = el.querySelector('svg path,svg polyline,svg line,[data-track],.track');
      // Some maps draw the track on a direct child, with controls on top.
      if (!track && ![el,...el.children].some(layer => getComputedStyle(layer).backgroundImage.includes('url('))) return false;
      if (select(el, '[data-station],[data-stop]', 3).length === 3 ||
          select(el, 'button,[role=button],[role=radio]', 3).length === 3) return true;
      return select(el, 'circle', 3).length === 3 && select(el, 'text', 3).length === 3;
    }
    const geography = /\b(?:regions?|provinces?|districts?|counties|state map|geo(?:graphic)?)\b|지역|권역|시[·ㆍ ]?도|시[·ㆍ ]?군[·ㆍ ]?구|행정구역|전국\s*지도/;
    function regionMap(el: Element, name: string) {
      if (routeMap.test(name) || seat.test(name) || el.querySelector('[data-station],[data-stop],[data-track]')) return false;
      const names = new Set<string>(), locations = new Set<string>();
      if (el instanceof HTMLImageElement) {
        // Native image maps have no CSS rectangles for their <area>s.
        const id = el.useMap.slice(1);
        if (!id || !el.naturalWidth) return false;
        const map = (el.getRootNode() as Document | ShadowRoot).querySelector(`map[name="${CSS.escape(id)}"]`);
        if (!map) return false;
        for (const area of map.querySelectorAll<HTMLAreaElement>('area[coords]:is([href],[onclick])')) {
          const label = (area.getAttribute('aria-label') || area.alt).trim();
          const coords = area.coords.trim().split(/[\s,]+/).map(Number);
          if (!label || area.matches('[hidden],[aria-disabled=true]') || !coords.every(Number.isFinite) ||
              !(area.shape === 'poly' ? coords.length >= 6 && coords.length % 2 === 0 :
                area.shape === 'circle' ? coords.length === 3 && coords[2] > 0 : coords.length === 4)) continue;
          names.add(label);
          locations.add(coords.join(','));
        }
        const context = `${name} ${hint(map)} ${el.parentElement ? hint(el.parentElement) : ''}`;
        if (routeMap.test(context) || seat.test(context)) return false;
        return names.size >= 2 && locations.size >= 2 && (geography.test(context) || names.has(el.alt.trim()));
      } else {
        const geographic = geography.test(name);
        const layer = el.matches('svg') ? el : el.querySelector('svg,img,canvas');
        if (!layer && !getComputedStyle(el).backgroundImage.includes('url(')) return false;
        const surface = (layer ?? el).getBoundingClientRect();
        const controls = select(el, 'button,[role=button],[role=radio],[role=option],input[type=radio]', 80).filter(node => {
          if ((!geographic && !node.hasAttribute('data-region')) || node.matches('[disabled],[aria-disabled=true]') ||
              !node.matches('input[type=radio],[aria-checked=true],[aria-checked=false],[aria-pressed=true],[aria-pressed=false],[aria-selected=true],[aria-selected=false]')) return false;
          if (!node.matches('svg :is(path,polygon,rect,circle,g)')) {
            if (getComputedStyle(node).position !== 'absolute') return false;
            const rect = node.getBoundingClientRect();
            if (rect.right <= surface.left || rect.left >= surface.right || rect.bottom <= surface.top || rect.top >= surface.bottom) return false;
          }
          const ref = node.getAttribute('aria-labelledby');
          const label = (node.getAttribute('aria-label') || (ref && referenceFor(node, ref)?.textContent) ||
            (node instanceof HTMLInputElement && node.labels?.[0] && text(node.labels[0])) ||
            text(node) || node.getAttribute('title') || node.querySelector(':scope > title')?.textContent || '').trim();
          if (!label) return false;
          names.add(label);
          locations.add(boxes.get(node)!.join(','));
          return true;
        });
        if (names.size < 2 || locations.size < 2) return false;
        // Adjacent zoom, reset or detail commands retain their own evidence.
        for (const control of controls) {
          owned.add(control);
          if (control instanceof SVGElement && control.ownerSVGElement) owned.add(control.ownerSVGElement);
        }
        if (layer) owned.add(layer);
        return true;
      }
    }
    function seats(el: Element) {
      const places = select(el, 'button,[role=button],[role=gridcell],[data-seat],[data-block],.seat,.block,svg rect,svg circle,svg path', 48);
      if (places.length < 3) return;
      const rects = places.map(place => place.getBoundingClientRect());
      if (places.every(place => /\b(?:block|section|zone)\b|구역/.test(hint(place) + ' ' + text(place)) ||
          place.matches('path,[data-block]'))) return 'seatMap:blocks';
      if (places.length >= 6 && rects.every(r => r.width <= 64 && r.height <= 64) &&
          rects.some(r => r.top >= rects[0].bottom - 1) && rects.some(r => r.left >= rects[0].right - 1))
        return 'seatMap:seats';
    }

    const countdown = /\b(?:count ?down|d ?day|remaining)\b|남은\s*시간|카운트다운|디데이/;
    const timer = /\b(?:timer|stopwatch)\b|타이머|스톱워치/;
    const rating = /\b(?:rating|stars?|review score)\b|평점|별점/;
    const badge = /\b(?:badge|tag|pill|status dot)\b|배지|뱃지/;
    function display(el: Element, name: string, box: Box) {
      if (renderedClosest(el, `${controlSelector},[role=radio],[role=checkbox],[role=switch],label`) ||
          el.querySelector('input,textarea,select,[contenteditable]')) return;
      const label = text(el);
      if (label.length > 100) return;
      const days = /(?:D\s*[-−]\s*\d+|\d+\s*(?:일|days?\b))/i.test(label);
      const time = /(?:^|\D)\d{1,3}\s*:\s*[0-5]\d(?:\s*:\s*[0-5]\d)?(?!\d)/.exec(label)?.[0];
      const seconds = /\d+\s*(?:초|sec(?:onds?)?\b)/i.test(label);
      const minutes = /\d+\s*(?:분|min(?:utes?)?\b)/i.test(label);
      const hours = /\d+\s*(?:시간|시|hours?\b)/i.test(label);
      // A list of clocks is not one large clock. Preserve independent counts,
      // but still treat a segmented display as a single occurrence.
      if (time && (label.match(/\d+\s*:\s*\d{2}/g)?.length ?? 0) > 1 && /\d{2}\s+\d+\s*:/.test(label)) return;
      if (countdown.test(name) || /^D\s*[-−]\s*\d+$/i.test(label) || /남은 시간/.test(label)) {
        if (/^\d+\s*:\s*\d{2}\s*:\s*[0-5]\d\s*:\s*[0-5]\d$/.test(label)) return 'countdown:dhms';
        const hms = time?.split(':').length === 3 || (seconds && minutes && hours);
        if (hms) return days ? 'countdown:dhms' : 'countdown:hms';
        if (time || (minutes && hours)) return 'countdown:hm';
        if (days) return 'countdown:days';
      }
      if ((timer.test(name) || el.matches('[role=timer]')) && (time || seconds || minutes))
        return select(el, 'svg circle', 1).length || getComputedStyle(el).backgroundImage.includes('conic-gradient')
          ? 'timer:ring' : 'timer:plain';
      if (/[★☆⭐]{3,}/u.test(label.replace(/\s/g, ''))) return 'rating:stars';
      if (rating.test(name)) {
        if (select(el, 'svg,img,.star', 6).length >= 3) return 'rating:stars';
        if (/^\D{0,8}\d{1,2}(?:[.,]\d+)?(?:\s*(?:점|\/\s*(?:5|10|100)))?$/.test(label)) return 'rating:score';
      }
      if (label.length > 24 || box[2] > 240 || box[3] > 48) return;
      if (!badge.test(name)) {
        const style = getComputedStyle(el);
        if (!el.matches('span,small') || !label || box[3] > 32 || parseFloat(style.fontSize) > 14 ||
            parseFloat(style.borderTopLeftRadius) < 3 || parseFloat(style.paddingLeft) < 3) return;
      }
      const dot = (node: Element) => {
        const rect = node.getBoundingClientRect();
        return rect.width <= 16 && Math.abs(rect.width - rect.height) < 2 &&
          parseFloat(getComputedStyle(node).borderRadius) > 0 && getComputedStyle(node).backgroundColor !== clear;
      };
      if ((!label && dot(el)) || samples(el.children, 3).some(dot)) return 'badge:dot';
      if (label && surface(el)) return 'badge:plain';
    }

    const priceName = /\bprices?\b|판매가|구매가|할인가|정가|정상가|소비자가|가격/;
    const priceMarkup = '[itemprop~="price" i],:is(p,div,span,li,dd,td):has(> :is(del,s,strike,[style*="line-through"],[class*="price" i]))';
    const conditional = /카드|혜택|대여|렌탈|회원|멤버십|적립|마일리지|포인트|쿠폰|할부|캐시백|배송|최대|최저|부터|이상|이하|[~～∼]|\b(?:card (?:price|discount)|benefit|rent(?:al)?|member(?:ship)?|mileage|points?|credits?|coupon|installment|cashback|shipping|range)\b/i;
    const listPrice = /정가|소비자가|정상가|\b(?:list|original|origin|regular|old|was|retail)\b/;
    const savings = /할인액|할인\s*금액|절약|\b(?:savings?|discount amount)\b/;
    function priceRow(el: Element, name: string) {
      if (priceName.test(name) || el.matches(priceMarkup)) return true;
      if (!el.childElementCount) return priceName.test(el.textContent ?? '');
      if (el.childElementCount > 10 || !el.matches('p,div,span,dd,td,li')) return false;
      // Plain Korean labels can supply both roles without a class or a strike.
      for (const part of el.childNodes) {
        if (part instanceof Text || (part instanceof HTMLElement && !part.childElementCount && el.childElementCount > 1)) {
          if (priceName.test(part.textContent ?? '')) return true;
        }
      }
      return false;
    }
    function price(el: Element, name: string, box: Box) {
      if (box[3] > 160 || el.childElementCount > 10 || conditional.test(name) ||
          el.matches(`${controlSelector},s,del,strike,article,section,nav,form,input,textarea,select,option`) ||
          renderedClosest(el, 'button,[role=button],label,[role=radio],[role=option]') ||
          el.querySelector(`${controlSelector},input,textarea,select,img,svg,canvas,[contenteditable]`)) return;
      // Don't let an anonymous outer wrapper take the crop of its only row.
      if (el.childElementCount === 1 && !priceName.test(name) && !el.matches('[itemprop~="price" i]')) {
        let direct = false;
        for (const child of el.childNodes) if (child instanceof Text && child.data.trim()) direct = true;
        if (!direct) return;
      }
      // A conditional offer often puts its label outside the amount span.
      const row = el.parentElement;
      if (row && row.childElementCount <= 2 && row.matches('li,dd,p,span,div')) {
        if (conditional.test(hint(row))) return;
        for (const sibling of row.childNodes) {
          if (sibling === el) break;
          if (sibling instanceof Text && conditional.test(sibling.data)) return;
          if (sibling instanceof HTMLElement && !sibling.childElementCount && visible(sibling) &&
              conditional.test(text(sibling))) return;
        }
      }
      // Associate each visible number with its own markup, including a strike
      // on a wrapper and a currency unit rendered by a separate child.
      let conditionalPart = false, paper = false, ebook = false;
      const label = renderedText(el, (parent, value) => {
        if (!/\d/.test(value)) return value;
        let role = '';
        for (let part: Element | null = parent; part; part = part.parentElement) {
          const local = part === el ? name : hint(part);
          if (conditional.test(local) || (part !== el && /\bcard\b/.test(local))) conditionalPart = true;
          paper ||= /종이책|\b(?:paperback|hardcover|paper book|print edition)\b/.test(local);
          ebook ||= /전자책|\be ?book\b/.test(local);
          if (listPrice.test(local) || part.matches('s,del,strike') ||
              getComputedStyle(part).textDecorationLine.includes('line-through')) role = '정가';
          else if (savings.test(local)) role = '할인액';
          if (part === el) break;
        }
        return `${role} ${value}`;
      });
      if (conditionalPart || conditional.test(label) || label.length > 100 || !/[원₩￦]/.test(label) ||
          (paper || /종이책/.test(label)) && (ebook || /전자책/.test(label))) return;
      // Require a focused price row. Product titles, additional editions,
      // conditions and unrelated amounts must not become a comparison.
      const unit = /(?:[₩￦]\s*(\d[\d,]*)|(\d[\d,]*)\s*원|[-−]?(\d+(?:\.\d+)?)\s*%)/g;
      const rest = label.replace(unit, '').replace(/(?:종이책|전자책|정가|소비자가|정상가|판매가|구매가|할인가|가격|즉시|할인\s*금액|할인[율액]?|절약|[\s:：,·()→])/g, '');
      if (rest) return;
      let regular: number | undefined, sale: number | undefined;
      let amount: number | undefined, percent: number | undefined;
      for (const match of label.matchAll(unit)) {
        if (match[3]) {
          if (percent !== undefined) return;
          percent = Number(match[3]);
          continue;
        }
        const raw = match[1] ?? match[2];
        if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)) return;
        const value = Number(raw.replaceAll(',', ''));
        if (!Number.isSafeInteger(value)) return;
        const before = label.slice(0, match.index).trimEnd();
        const after = label.slice(match.index + match[0].length);
        if (/(?:정가|소비자가|정상가)[:：]?$/.test(before)) {
          if (regular !== undefined) return;
          regular = value;
        } else if (/(?:할인액|할인\s*금액|절약)[:：]?$/.test(before) ||
            /^\s*(?:할인(?![가율액]|\s*금액)|절약)/.test(after)) {
          if (amount !== undefined) return;
          amount = value;
        } else {
          if (sale !== undefined) return;
          sale = value;
        }
      }
      if (sale === undefined && regular === undefined) return;
      if (regular === undefined || sale === undefined) {
        if (percent !== undefined || amount !== undefined ||
            !priceName.test(name + ' ' + label) && !el.matches('[itemprop~="price" i]')) return;
        return 'price:plain';
      }
      if (regular === sale) return 'price:plain';
      if (regular < sale) return;
      const saved = regular - sale;
      // Only report savings actually printed and consistent with the same
      // offer. Neither the raw prices nor calculated values leave this page.
      if (amount !== undefined && amount !== saved) return;
      if (percent !== undefined) {
        const ratio = saved * 100 / regular;
        if (percent <= 0 || (percent !== Math.round(ratio) && percent !== ratio)) return;
        return amount !== undefined ? 'price:percentAmount' : 'price:percent';
      }
      return amount !== undefined ? 'price:amount' : 'price:discounted';
    }

    const metric = /\b(?:metrics?|kpis?|stats?|statistics|statistic)\b|지표|통계/;
    function metrics(el: Element) {
      const items = samples(el.children, 12);
      const amount = /^[^\d]{0,3}\d[\d,.]*[^\d]{0,8}$/;
      const labeled = (item: Element) => {
        const label = text(item);
        return label.length <= 64 && /\d/.test(label) && /[a-z가-힣]/i.test(label);
      };
      if (items.length >= 2 && items.every(item => item.childElementCount >= 2 && labeled(item)))
        return 'metric:cards';
      if (!labeled(el)) return;
      const value = items.find(item => amount.test(text(item)));
      if (!value || !items.some(item => !/\d/.test(text(item)) && text(item))) return;
      const style = getComputedStyle(value), parent = getComputedStyle(el);
      return style.color !== parent.color || parseFloat(style.fontSize) > parseFloat(parent.fontSize) ||
        Number(style.fontWeight) > Number(parent.fontWeight) ? 'metric:accent' : 'metric:plain';
    }
    const pagination = /\b(?:pagination|paging|pager|page numbers?)\b|페이지(?:네이션| 이동| 목록)/;
    const filters = /\b(?:filters?|facets?)\b|필터|검색 조건/;
    const calculator = /\bcalculator\b|계산기/;
    function utilities(el: Element, name: string) {
      if (calculator.test(name)) {
        const keys = select(el, 'button,[role=button]', 32).map(text);
        if ((keys.includes('=') && keys.some(k => /^[+×÷*/−-]$/.test(k)) && keys.filter(k => /^\d$/.test(k)).length >= 6) ||
            (select(el, 'input[type=number],input[inputmode=numeric],input[type=range]', 2).length >= 2 &&
             select(el, 'output,[role=status],.result', 1).length)) return 'calculator:plain';
      }
      if (filters.test(name) || (el.matches('fieldset') && select(el, ':scope>legend', 1).some(legend => filters.test(text(legend).toLowerCase())))) {
        if (select(el, roles.checkbox, 2).length >= 2 || select(el, 'select[multiple],[role=listbox][aria-multiselectable=true]', 1).length)
          return 'filterGroup:multiple';
        const radios = select(el, roles.radio, 12);
        if (radios.length >= 2 && (el.matches('[role=radiogroup]') ||
            radios.every(r => r.hasAttribute('name') && r.getAttribute('name') === radios[0].getAttribute('name'))))
          return 'filterGroup:single';
      }
      if (pagination.test(name) || el.querySelector('[aria-current=page]')) {
        const pages = select(el, 'a[href],button,[role=link],[role=button],[aria-current=page]', 24)
          .filter(node => /^\d+$/.test(text(node)));
        if (pages.length < 2 || !pages.some((p, i) => i && Number(text(p)) === Number(text(pages[i - 1])) + 1)) return;
        const controls = pages.filter(p => p.matches(controlSelector));
        if (controls.length && controls.every(p => p.matches(linkSelector))) return 'pagination:links';
        if (controls.length && controls.every(p => p.matches(roles.button))) return 'pagination:buttons';
      }
    }
    const list = 'ul,ol,menu,[role=list],[role=menu]';
    const card = 'article,[role=article],.card';
    function collection(el: Element) {
      const items = samples(el.children, 16);
      if (items.length < 2) return;
      for (const item of items) {
        if (owned.has(item)) return;
        for (const choice of item.querySelectorAll('label,[role=checkbox]')) if (owned.has(choice)) return;
      }
      if (items.every(item => (item.matches(card) || item.querySelector(card)) &&
          item.querySelector('h1,h2,h3,h4,h5,h6,strong,img,[role=heading]') && text(item))) {
        const first = items[0].getBoundingClientRect(), second = items[1].getBoundingClientRect();
        if (second.left >= first.right && second.top < first.bottom) return 'cardGroup:horizontal';
        return items.every(surface) ? 'cardGroup:surface' : 'cardGroup:bare';
      }
      if (!el.matches(list) || !items.every(item => item.matches('li,[role=listitem],[role=menuitem]'))) return;
      if (el.matches('[role=tablist]') || el.querySelector('[role=tab]')) return;
      if (items.every(item => select(item, roles.checkbox, 1).length)) return 'itemList:check';
      // A list of destinations is still Link usage, with or without icons or nav.
      if (items.every(item => item.matches('[role=menuitem]') || select(item, linkSelector, 1).length)) return;
      if (items.some(item => item.querySelector('button,input,select,[role=button],ul,ol') || !text(item))) return;
      if (items.every(item => select(item, '.tag,.badge,mark', 1).length)) return 'itemList:tagged';
      if (el.matches('ol') && getComputedStyle(items[0]).listStyleType !== 'none') return 'itemList:numbered';
      return 'itemList:plain';
    }

    const repeatedCards = ':is(div,section,aside):has(> :is(article,[role=article],.card))';
    const structural = `${grid},dl,${list},${repeatedCards},svg,canvas,img,[role=img],[role=timer],nav,[role=navigation],fieldset`;
    const named = [calendar, cloud, seat, routeMap, geography, countdown, timer, rating, badge, metric, pagination, filters, calculator, chart];
    function classify(el: Element, name: string, box: Box, priceCandidate: boolean) {
      if (el.matches('img,svg,[role=img]') && avatar(el, name)) return 'avatar:portrait';
      if (priceCandidate) {
        const kind = price(el, name, box);
        if (kind) return kind;
      }
      if (el.matches(grid)) {
        const kind = matrix(el, name);
        if (kind) return kind;
      }
      if (calendar.test(name) && !el.querySelector(grid)) {
        let cells = select(el, '[role=gridcell],.day,.month,li', 52);
        if (cells.length < 7) cells = select(el, 'button,time', 52);
        if (cells.length < 7) cells = samples(el.children, 52);
        const first = cells[0]?.getBoundingClientRect();
        const seven = cells.length >= 7 && cells.slice(1, 7).every(cell => {
          const rect = cell.getBoundingClientRect();
          return rect.top < first.bottom && rect.bottom > first.top;
        }) && (!cells[7] || cells[7].getBoundingClientRect().top >= first.bottom);
        const kind = dates(cells, true, seven);
        if (kind) return kind;
      }
      if (cloud.test(name)) {
        const kind = wordCloud(el);
        if (kind) return kind;
      }
      if (routeMap.test(name) && hasRouteStops(el)) return 'routeMap:stops';
      if (geography.test(name) || el.matches('img[usemap],svg:has([data-region])')) {
        for (let parent = el.parentElement; parent; parent = parent.parentElement) {
          const owner = owners.get(parent);
          if (owner === 'routeMap' || owner === 'regionMap' || owner === 'seatMap') return;
        }
        if (regionMap(el, name)) return 'regionMap:regions';
      }
      if (seat.test(name)) {
        const kind = seats(el);
        if (kind) return kind;
      }
      if (el.matches('svg,img,canvas')) return graphic(el, name, box);
      if (chart.test(name) && box[2] >= 64 && box[3] >= 36 && !el.querySelector('svg,canvas,img')) {
        const marks = select(el, '.bar,[data-bar],.column,[class~=\"chart-bar\"]', 48)
          .filter(mark => getComputedStyle(mark).backgroundColor !== clear);
        const kind = bars(marks, name);
        if (kind) return kind;
      }
      if (el.matches('dl')) return description(el);
      if (metric.test(name)) {
        const kind = metrics(el);
        if (kind) return kind;
      }
      if (pagination.test(name) || filters.test(name) || calculator.test(name) || el.matches('nav,[role=navigation],fieldset')) {
        const kind = utilities(el, name);
        if (kind) return kind;
      }
      if (el.matches(`${list},${repeatedCards}`)) return collection(el);
      if (box[3] <= 240 && (el.matches('span,small,time,strong,[role=timer]') ||
          countdown.test(name) || timer.test(name) || rating.test(name) || badge.test(name))) return display(el, name, box);
    }
    function record(el: Element, key: string, box: Box) {
      const [kind, variant] = key.split(':');
      let parent = el.parentElement;
      while (parent) {
        const owner = owners.get(parent);
        if (owner === kind || (kind === 'itemList' && owner && owner !== 'cardGroup')) return;
        parent = parent.parentElement;
      }
      owners.set(el, kind);
      if (kind === 'cardCheckbox') {
        owned.add(el);
        for (const child of el.querySelectorAll('*')) owned.add(child);
        if (el instanceof HTMLLabelElement && el.control) owned.add(el.control);
      }
      const piece = pieces.get(key);
      if (piece) piece.count++;
      else pieces.set(key, { kind, variant, count: 1, ...(geometry ? { box } : {}) });
    }
    // Resolve label ownership before considering surrounding card collections.
    for (const el of query('label,[role=checkbox]')) {
      if (!visible(el)) continue;
      const state = cardChoice(el);
      if (state) record(el, `cardCheckbox:${state}`, boxes.get(el)!);
    }
    for (const el of query(`${structural},${priceMarkup},[class],[id],[aria-label],[aria-labelledby],[title],time,span,strong,small,p,dd,em,b,div`)) {
      if (el.matches('body,html,main,header,footer,script,style') || (el instanceof SVGElement && !el.matches('svg'))) continue;
      const name = hint(el);
      const priceCandidate = priceRow(el, name);
      if (!priceCandidate && !el.matches(structural) && !named.some(pattern => pattern.test(name)) &&
          !(el.childElementCount === 0 && el.matches('span,time,strong,small') &&
            (/[★☆⭐]|^D\s*[-−]|남은 시간/iu.test(el.textContent ?? '') ||
             (el.matches('span,small') && getComputedStyle(el).backgroundColor !== clear)))) continue;
      if (!visible(el)) continue;
      const box = boxes.get(el)!;
      if (box[3] > innerHeight * 1.5 || box[2] > innerWidth * 1.5 ||
          (box[2] > innerWidth * .85 && box[3] > innerHeight * .9)) continue;
      const key = classify(el, name, box, priceCandidate);
      if (key) record(el, key, box);
    }
    return [...pieces.values()];
  }
  return {
    schema: 'screen-styles/1',
    viewport: [innerWidth, innerHeight],
    variants,
    groups: [...groups.values()],
    ...(pieces.length ? { pieces } : {}),
  };
}
