import type { ExtractionEvidence } from './screen-evidence.ts';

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
export interface Snapshot {
  schema: 'screen-styles/1';
  viewport: [number, number];
  screens?: string[];
  // One identity per screen; null is a static or legacy capture.
  captures?: ({ run: string; source: string } | null)[];
  project?: string;
  variants: {
    role: string;
    screen?: number;
    style: Record<string, string>;
    count: number;
    sample?: ControlSample;
    behavior?: ExtractionEvidence;
    box?: Box;
    image?: string;
  }[];
  groups: {
    parts: number[];
    links?: LinkEvidence[];
    behavior?: ExtractionEvidence;
    partBehavior?: (ExtractionEvidence | null)[];
    screen?: number;
    count: number;
    align: string;
    family?: number;
    kind?: string;
    regions?: Region[];
    box?: Box;
    image?: string;
    partBoxes?: Box[];
    regionBoxes?: Box[];
  }[];
}

// This function is serialized for DevTools. Keep it self-contained and read-only.
export function observeScreen(includeLabels = false, includeGeometry = false): Snapshot {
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
      let bounds = clip(parent.parentElement);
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
      const bounds = clip(element.parentElement);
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
  const geometry = includeGeometry ? geometryReader() : undefined;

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
        const node = document.getElementById(id);
        return node && canReadLabel(node) && node.checkVisibility() ? node.innerText : '';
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
  const roles = {
    tab: '[role=tab]',
    menuitem: '[role=menuitem]',
    icon: '[role=img], svg[aria-label]',
    toggle: '[role=switch]',
    select: 'select,[role=combobox]',
    button: 'button, [role="button"], input[type=submit], input[type=button]',
    link: linkSelector,
    heading: 'h1,h2,h3,h4,h5,h6,[role=heading]',
    checkbox: 'input[type=checkbox],[role=checkbox]',
    radio: 'input[type=radio],[role=radio]',
    textarea: 'textarea',
    input: 'input:not([type=hidden]),[role=searchbox]',
    label: 'label,legend',
    summary: 'summary',
    progress: 'progress,[role=progressbar]',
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
  const seen = new Map<Element, number>();
  const pictures = new Set<Element>();
  const variants: Snapshot['variants'] = [];
  const signatures = new Map<string, number>();
  for (const [role, selector] of Object.entries(roles)) {
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      if (seen.has(element)) continue;
      if (element.closest('[hidden],[aria-hidden="true" i]')) continue;
      if (
        ['text', 'notice', 'heading'].includes(role) &&
        !Array.from(element.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())
      )
        continue;
      if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      const visibleBox = geometry?.measure(element, rect);
      if (geometry && !visibleBox) continue;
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
      const key = role + JSON.stringify(style);
      let id = signatures.get(key);
      if (id === undefined) {
        id = variants.length;
        signatures.set(key, id);
        variants.push({
          role,
          style,
          count: 0,
          ...(control ? { sample: controlSample(element, rect) } : {}),
        });
      }
      const variant = variants[id];
      variant.count++;
      if (visibleBox && !variant.box) variant.box = visibleBox;
      seen.set(element, id);
      if (role === 'image' && Math.min(rect.width, rect.height) >= 48) pictures.add(element);
    }
  }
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
  const searchSelector = 'input[type=search],input[enterkeyhint=search],[role=searchbox]';
  const subtrees = new Map<
    Element,
    { size: number; links: number; pictures: number; content: boolean; search: boolean }
  >();
  for (const [el, id] of seen) {
    const role = variants[id].role;
    const picture = pictures.has(el);
    const control = ['text', 'label', 'icon', 'notice', 'image'].includes(role)
      ? el.parentElement?.closest(controlSelector)
      : null;
    // Keep full-size content images (such as linked card covers) as media.
    // Icons and navigation graphics belong to the action, not a second part.
    if (
      containerRoles.includes(role) ||
      (control &&
        (!picture ||
          control.matches('button,[role=button]') ||
          control.closest('nav,[role=navigation],[role=menu],[role=toolbar]')))
    ) {
      seen.delete(el);
      continue;
    }
    const content = ['heading', 'text', 'link', 'button'].includes(role);
    const search = role === 'input' && el.matches(searchSelector);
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
  const firstList = new Map<Element, Element>();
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
      const parent = node.parentElement!;
      const first = firstList.get(parent);
      if (!first) firstList.set(parent, node);
      else {
        independentLists.add(first);
        independentLists.add(node);
        for (let p: Element | null = parent; p && !collections.has(p); p = p.parentElement)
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
    const url = href === undefined ? null : URL.parse(href, document.baseURI);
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
      disabled: element.hasAttribute('disabled') || !!element.closest('[inert],[aria-disabled="true" i]'),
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

  // Walk outer boundaries first. A selected container owns its descendants exactly once.
  const groups = new Map<string, Snapshot['groups'][number]>();
  const families = new Map<Element, Map<string, number>>();
  let serial = 0;
  const claimed = new Set<Element>();
  const groupedParts = new Set<Element>();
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
    radiogroup: 'form',
    listbox: 'menu',
  };
  const siblings = new Map<Element, Map<string, number>>();
  for (const node of document.querySelectorAll(boundaries)) {
    const tree = subtrees.get(node);
    if (!tree || tree.size < 2 || tree.size > 80 || claimed.has(node) || collections.has(node)) continue;
    if (node.closest(controlSelector)) continue;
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
    if (!parent || grids.has(parent)) continue;
    const grid = root.localName === 'td' && grids.has(parent.parentElement!) ? parent.parentElement : null;
    if (node.localName === 'td' && (!grid || !tree.pictures || !tree.content)) continue;
    const boundary = root.getAttribute('role') || root.localName;
    let counts = siblings.get(parent);
    if (!counts) {
      counts = new Map();
      for (const child of parent.children) {
        if ((subtrees.get(child)?.size ?? 0) < 2) continue;
        const role = child.getAttribute('role') || child.localName;
        counts.set(role, (counts.get(role) ?? 0) + 1);
      }
      siblings.set(parent, counts);
    }
    const repeated = !!grid || (!independentLists.has(node) && (counts.get(boundary) ?? 0) > 1);
    if (!kind && !tree.search && !repeated && !['ul', 'ol', 'section'].includes(tag)) continue;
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
    if (parts.length < 2) continue;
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
    const owner = grid ?? (repeated ? parent : node);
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
    for (const part of partNodes) groupedParts.add(part);
  }
  // Some pages put each action in a separate wrapper next to unrelated information.
  // Recover only unclaimed neighbors of equal height on the same visual line.
  const rows = new Map<Element, Element[]>();
  for (const [el, id] of seen) {
    if (groupedParts.has(el) || !['button', 'link'].includes(variants[id].role)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.height < 32 || rect.width < 32) continue;
    let wrapper = el;
    while (
      wrapper.parentElement &&
      subtrees.get(wrapper.parentElement)?.size === 1 &&
      wrapper.parentElement !== document.body
    )
      wrapper = wrapper.parentElement;
    const parent = wrapper.parentElement;
    if (!parent || parent === document.body) continue;
    const list = rows.get(parent) ?? [];
    list.push(el);
    rows.set(parent, list);
  }
  for (const [parent, elements] of rows) {
    if (elements.length < 2) continue;
    elements.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    let run: Element[] = [];
    let previous: DOMRect | undefined;
    function finish() {
      if (run.length < 2 || run.length > 12) return;
      const parts = run.map((e) => seen.get(e)!);
      const group: Snapshot['groups'][number] = {
        family: ++serial,
        kind: 'toolbar',
        align: getComputedStyle(parent).textAlign,
        parts,
        count: 1,
      };
      const links = linksFor(run, parts);
      if (links) group.links = links;
      // Start with the first action rather than its page-sized common parent.
      geometry?.captureGroup(group, run[0], run);
      groups.set(`actions:${serial}`, group);
    }
    for (const el of elements) {
      const box = el.getBoundingClientRect();
      if (
        previous &&
        (Math.abs(box.top - previous.top) > 4 ||
          Math.abs(box.height - previous.height) > 6 ||
          box.left < previous.right - 1 ||
          box.left - previous.right > 24)
      ) {
        finish();
        run = [];
      }
      run.push(el);
      previous = box;
    }
    finish();
  }
  return {
    schema: 'screen-styles/1',
    viewport: [innerWidth, innerHeight],
    variants,
    groups: [...groups.values()],
  };
}
