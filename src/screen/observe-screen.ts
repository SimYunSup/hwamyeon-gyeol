import type { ExtractionEvidence } from './screen-evidence.ts';
import type { InputProbe } from './input-checks.ts';
import type { GenerationEvidence } from './screen-generations.ts';
import type { TransitionTarget } from './transition-targets.ts';
import type { measureAction } from './action-scope.ts';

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
export interface DomainRegion {
  box: Box;
  screen?: number;
  signals: ('paired' | 'scale' | 'sequence' | 'matrix' | 'linked' | 'inputResponse' | 'unclassified' |
    'fields' | 'radio' | 'checkbox' | 'controls' | 'description' | 'audio' | 'choiceResult' | 'countedList' |
    'actionLimit' | 'actionScope' | 'cardCheckbox' | 'cardRadio' |
    'statusBanner' | 'imageComparison' | 'dimensionInput' | 'sliderInput' | 'hexColorInput' | 'exportResult' |
    'sortOrder' | 'listMove' | 'listOrder' | 'stopSequence' | 'colorKey' | 'colorDifference' | 'symbolSeries' |
    'playback' | 'copy' | 'quantities' | 'liveResult' | 'calculate' | 'direction' |
    'dateRange' | 'dateParts' | 'clockTimes' | 'graphicValue' | 'bounds' | 'history' | 'mapPoints')[];
  targets?: Box[];
  /** Local preview only; never a wider observation or a second source of evidence. */
  dayCell?: Box;
  /** Local computed style, not text read from the reference. */
  swatchRGB?: number;
  /** A structural or hit-test observation, never an executed action. */
  basis?: 'clickRows' | 'checkboxCount' | 'comparisonRows' | 'graphicControl' | 'labelControl' |
    'partial' | 'blocked' | 'disabled' | 'aria-disabled' | 'inert' | 'pointer-none';
  count: number;
}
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
    structureOnly?: true;
    result: 'captured' | 'duplicate' | 'skipped' | 'failed' | 'pending';
    screen?: number;
    reason?: string;
  }[];
}
const surfaceLabels = {
  dialog: '열린 대화상자만 확인',
  overlay: '본문을 가리는 안내창만 확인',
  loading: '로딩 표시만 확인',
  error: '오류 안내만 확인',
} as const;
export type SurfaceLimit = keyof typeof surfaceLabels | { step: number; total: number };
export function isSurfaceLimit(value: unknown): value is SurfaceLimit {
  if (typeof value==='string') return Object.hasOwn(surfaceLabels,value);
  if (!value || typeof value!=='object' || !('step' in value) || !('total' in value) ||
      Object.keys(value).length!==2) return false;
  const {step,total}=value;
  return typeof step==='number' && Number.isSafeInteger(step) && typeof total==='number' &&
    Number.isSafeInteger(total) && total>=2 && total<=100_000 && step>=1 && step<=total;
}
export function surfaceLabel(limit: SurfaceLimit) {
  return typeof limit === 'string' ? surfaceLabels[limit] : `양식 ${limit.total}단계 중 ${limit.step}단계만 확인`;
}

export interface Snapshot {
  pieces?: ObservedPiece[];
  domainRegions?: DomainRegion[];
  // Only crops not already present on a group, variant or piece. Never part of a discovery packet.
  domainCrops?: { screen?: number; box: Box; image: string }[];
  adExclusions?: (number | null)[];
  surfaceLimits?: (SurfaceLimit | null)[];
  inputProbes?: (InputProbe | null)[];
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
    pattern?: 'LinkDropdown' | 'CardLink' | 'CardCheckbox' | 'CardRadio';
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
export function observeScreen(includeLabels = false, includeGeometry = false,
  transitions?: (scope?: Element) => TransitionTarget[], probe?: typeof measureAction): Snapshot {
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
    for (const root of roots) {
      const matches = root.querySelectorAll<T>(selector);
      if (!surface) yield* matches;
      else for (const match of matches) if (containsRendered(surface.node, match)) yield match;
    }
  }
  function referenceFor(element: Element, id: string) {
    const match = (element.getRootNode() as Document | ShadowRoot).getElementById(id);
    return surface && match && !containsRendered(surface.node,match) ? null : match;
  }
  function extendFrame(frame: Box | undefined, box: Box): Box {
    // Individual boxes may also be cited as independent controls.
    if (!frame) return [...box];
    const left = Math.min(frame[0], box[0]);
    const top = Math.min(frame[1], box[1]);
    frame[2] = Math.max(frame[0] + frame[2], box[0] + box[2]) - left;
    frame[3] = Math.max(frame[1] + frame[3], box[1] + box[3]) - top;
    frame[0] = left;
    frame[1] = top;
    return frame;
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

  function containsRendered(parent: Element, child: Element) {
    if (parent.contains(child)) return true;
    for (let node = renderedParent(child); node; node = renderedParent(node))
      if (node === parent) return true;
    return false;
  }
  function topElement(x:number, y:number) {
    let hit = document.elementFromPoint(x,y);
    while (hit?.shadowRoot) {
      const inner: Element | null = hit.shadowRoot.elementFromPoint(x,y);
      if (!inner || inner === hit) break;
      hit = inner;
    }
    return hit;
  }
  // A loaded document is not necessarily the requested task. Inspect the
  // foreground without dismissing consent, retrying requests or exposing the
  // offscreen controls behind a modal.
  function foreground(): { node:Element; limit:SurfaceLimit } | undefined {
    const modal = 'dialog:modal,:is(dialog,[role=dialog],[role=alertdialog])[aria-modal=true i]';
    for (const root of roots) {
      for (const node of root.querySelectorAll(modal)) {
        if (renderedClosest(node,'[hidden],[inert],[aria-hidden=true i]') ||
            !node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
        const r = node.getBoundingClientRect();
        const left = Math.max(r.left,0), top = Math.max(r.top,0);
        const right = Math.min(r.right,innerWidth), bottom = Math.min(r.bottom,innerHeight);
        if (right-left < 2 || bottom-top < 2) continue;
        const hit = topElement((left+right)/2,(top+bottom)/2);
        if (hit && renderedClosest(hit,modal) === node) return { node, limit:'dialog' };
      }
    }
    const center = topElement(innerWidth/2,innerHeight/2);
    for (let node = center; node && node !== document.body; node = renderedParent(node)) {
      if (!(node instanceof HTMLElement) || node.clientWidth < innerWidth*.5 || node.clientHeight < innerHeight*.45) continue;
      const style = getComputedStyle(node);
      const fixed = style.position === 'fixed';
      const busy = node.matches('[aria-busy=true i]') || fixed;
      const failure = node.matches('main,[role=main],[role=alert],.error,.error-page,#error');
      if (!(busy || failure) || renderedClosest(node,'[hidden],[inert],[aria-hidden=true i]') ||
          !node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
      if (busy && /^(?:loading|please wait|로딩\s*중(?:입니다)?|불러오는 중(?:입니다)?)[\s.…!]*$/i.test(node.innerText.trim()))
        return { node, limit:'loading' };
      // Some blocking notices provide no dialog role. Require a screen-sized
      // backdrop and a locked document, not a sticky banner or a cookie link.
      if (fixed && node.clientWidth >= innerWidth*.9 && node.clientHeight >= innerHeight*.9 &&
          /^rgba\(.+, 0\.\d+\)$/.test(style.backgroundColor) &&
          [document.body,document.documentElement].some(n=>getComputedStyle(n).overflowY === 'hidden') &&
          node.querySelector('h1,h2,h3,[role=heading]') &&
          Array.from(node.querySelectorAll('button,[role=button]')).filter(el=>
            el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})).length >= 2 &&
          /\bcookies?\b|쿠키|개인정보\s*동의/i.test(node.innerText))
        return { node, limit:'overlay' };
      if (failure) {
        const title = node.querySelector<HTMLElement>('h1,h2,[role=heading],.heading');
        if (!title || !title.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
        const message = title.innerText.trim().replace(/^[“"'‘]+|[”"'’!.]+$/g,'');
        if (/^(?:(?:404\s*[-:·]?\s*)?(?:page )?not found|service (?:temporarily )?unavailable|internal server error|(?:요청하신 )?페이지를 찾을 수 없습니다|서비스 이용에 불편을 드려 죄송합니다)$/i.test(message))
          return { node, limit:'error' };
      }
    }
  }
  const surface = foreground();
  let limit = surface?.limit;

  function geometryReader() {
    const root = document.scrollingElement ?? document.documentElement;
    const x = window.scrollX;
    const y = window.scrollY;
    const page = { left: -x, top: -y, right: root.scrollWidth - x, bottom: root.scrollHeight - y };
    const clips = new WeakMap<Element, typeof page>();
    const viewport = { left:0, top:0, right:innerWidth, bottom:innerHeight };
    function inheritedBounds(el: Element): typeof page {
      const bounds = clip(renderedParent(el));
      // A viewport-fixed overlay escapes a zero-height or scrolling wrapper.
      // A transform can instead make that wrapper the fixed containing block.
      if (el instanceof HTMLElement && el.offsetParent === null &&
          (getComputedStyle(el).position === 'fixed' || el.matches(':modal,:popover-open'))) return viewport;
      return bounds;
    }
    // A full-page capture includes content outside the viewport, but not the
    // scrolled-away contents of nested scrollports.
    function clip(parent: Element | null): typeof page {
      if (!parent || parent === root || parent === document.documentElement) return page;
      const cached = clips.get(parent);
      if (cached) return cached;
      let bounds = inheritedBounds(parent);
      const { display, overflowX, overflowY } = getComputedStyle(parent);
      const horizontal = overflowX !== 'visible';
      const vertical = overflowY !== 'visible';
      if (display !== 'contents' && (display !== 'inline' || parent instanceof SVGSVGElement) && (horizontal || vertical)) {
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
      if (surface && !containsRendered(surface.node,element)) return;
      const bounds = inheritedBounds(element);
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
    const proxies = new WeakMap<Element, Box>();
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
        const proxy = proxies.get(element);
        const box: Box | undefined = proxy ? [...proxy] : measure(element);
        if (!box) return false;
        boxes.push(box);
        // Include visible overflow and form a frame for display:contents.
        frame = extendFrame(frame, box);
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
    return { measure, branches, proxies, captureGroup };
  }
  const reader = geometryReader();
  const geometry = includeGeometry ? reader : undefined;

  const linkSelector = 'a[href],a[onclick],a[aria-disabled=true],a[disabled],[role=link]';
  const controlSelector = `${linkSelector},button,[role=button],[role=tab],[role=menuitem]`;
  const actionSelector = `${controlSelector},input:not([type=hidden]),select,textarea,summary,[role=checkbox],[role=radio],[role=switch],[role=combobox],[role=slider],[role=spinbutton],[role=searchbox]`;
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
  const relations: DomainRegion[] = [];
  // A time range plus a regular strip of painted cells is evidence of one history.
  // Never export labels, dates, tooltip identifiers or a sequence of daily readings.
  const historyContext = `${controlSelector},nav,[role=navigation],[role=menu],[role=tablist],[role=radiogroup],[role=slider],[role=tooltip]`;
  const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  function historyDate(date: string) {
    const parts = /^([a-z]{3,9})\.? (\d{1,2}), (\d{4})$/i.exec(date);
    if (!parts) return;
    const month = months.indexOf(parts[1].slice(0,3).toLowerCase());
    const ms = Date.UTC(Number(parts[3]), month, Number(parts[2]));
    if (month >= 0 && new Date(ms).getUTCMonth() === month) return ms;
  }
  function historyName(element: Element) {
    if (element.childElementCount < 3 || element.childElementCount > 366 ||
        element.matches('[role]:not([role=group],[role=img],[role=list],[role=status])') ||
        renderedClosest(element, historyContext)) return false;
    if (element instanceof SVGSVGElement) {
      if (element.matches('[role=img]')) {
        const name = element.getAttribute('aria-label')?.replace(/\s+/g,' ');
        const interval = name && /\b(?:uptime|availability|status history) from ([a-z.]+ \d{1,2}, \d{4}) to ([a-z.]+ \d{1,2}, \d{4})\b/i.exec(name);
        if (!interval) return false;
        const start = historyDate(interval[1]), end = historyDate(interval[2]);
        if (start === undefined || end === undefined) return false;
        return 1 + (end-start)/86400000;
      }
      const legend = element.nextElementSibling;
      if (!(legend instanceof HTMLElement) || renderedClosest(legend, '[hidden],[inert],[aria-hidden=true]') ||
          !legend.checkVisibility({checkOpacity:true, checkVisibilityCSS:true}) || !reader.measure(legend)) return false;
      const text = legend.innerText;
      const days = /(?:^|\D)(\d{1,3})\s*(?:days? ago|일 전)/i.exec(text);
      return days && /uptime|availability|가동률|가용성/i.test(text) && /today|오늘/i.test(text)
        ? Number(days[1]) : false;
    }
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
  function historyStrip(element: Element, frame: DOMRect, period: number | true) {
    if (element.textContent?.trim()) return;
    let first: DOMRect | undefined, previous: DOMRect | undefined;
    let step: number | undefined;
    let paint = '';
    const fills = new Set<string>();
    const svg = element instanceof SVGSVGElement;
    let hint: string | undefined;
    let focusable = 0, count = 0;
    const passive = svg && element.matches('[role=img]');
    const clipped = svg && element.hasAttribute('viewBox') && getComputedStyle(element).overflowX === 'hidden';
    for (const cell of element.children) {
      if (cell.childElementCount || cell.matches('[hidden],[inert],[onclick],[contenteditable]') ||
          !cell.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return;
      if (passive) {
        if (!cell.matches('rect') || cell.matches('[role],[tabindex],[aria-controls],[aria-selected],[aria-expanded]')) return;
      } else if (svg) {
        // Some accessible timelines use a roving tab stop to inspect individual days.
        // A real tab selection or panel relationship must remain a tab, never a strip.
        if (!cell.matches('rect[role=tab]:is([tabindex="0"],[tabindex="-1"])') ||
            cell.matches('[aria-controls],[aria-selected],[aria-expanded],[aria-hidden=true]')) return;
        const id = cell.getAttribute('aria-describedby')?.trim();
        if (!id || /\s/.test(id)) return;
        if (!hint) {
          const description = referenceFor(cell, id);
          if (!description || element.contains(description) || description.matches('[role=tabpanel]')) return;
          hint = id;
        }
        if (id !== hint) return;
        if (cell.getAttribute('tabindex') === '0') focusable++;
      } else if (!cell.matches('i,span,b,div,li') ||
          cell.matches('[tabindex],[role]:not([role=none],[role=presentation],[role=listitem])')) return;
      const box = cell.getBoundingClientRect();
      // A mobile SVG can pan its viewBox to just the last part of a longer
      // history. Do not count or sample the paint of cells outside that window.
      if (clipped && (box.right <= frame.left || box.left >= frame.right)) continue;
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
      const color = svg ? style.fill : style.backgroundColor;
      if (/^rgba\([^)]*, 0\)$|\/ 0\)$/.test(color) ||
          (svg && (style.fillOpacity === '0' || !/^(?:rgba?|oklch|oklab|lab|lch|color)\(/.test(color)))) return;
      // The wrapper's CSS alone cannot distinguish two different captured histories.
      if (geometry) paint += `;${color}:${style.borderRadius}`;
      fills.add(color);
      previous = box;
      count++;
    }
    if (count < 3 || (svg && (count !== period || (!passive && focusable !== 1)))) return;
    // Only the distinct paint values leave the page, not a dated history.
    return { count, paint, colors: [...fills].sort() };
  }
  function historySummary(svg: SVGSVGElement, rect: DOMRect) {
    if (!svg.matches('[role=img]')) return reader.measure(svg.nextElementSibling!);
    // Follow only compact wrappers above this series. The heading for another
    // product or a differently rounded percentage is not this chart's summary.
    const amount = /\d+(?:\.\d+)?%/.exec(svg.getAttribute('aria-label') ?? '')?.[0];
    if (!amount) return;
    for (let owner = svg.parentElement; owner; owner = owner.parentElement) {
      const bounds = owner.getBoundingClientRect();
      if (bounds.height > rect.height + 100 || bounds.width > rect.width + 100) break;
      const row = owner.firstElementChild;
      if (!row || row.contains(svg) || !(row instanceof HTMLElement) ||
          !row.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
      const text = row.innerText;
      if (text.length <= 180 && /\buptime\b|\bavailability\b/i.test(text) &&
          /\d+(?:\.\d+)?%/.exec(text)?.[0] === amount && row.getBoundingClientRect().bottom <= rect.top+1)
        return reader.measure(row);
    }
  }
  const indicators = {
    meter: 'meter,[role=meter]',
    progress: 'progress,[role=progressbar]',
    statusHistoryBar: '[aria-label],[aria-labelledby],[title],svg:has(>rect[role=tab])',
  };
  const roles = {
    tab: '[role=tab]',
    menuitem: '[role=menuitem]',
    slider: 'input[type=range]:not([role]),[role=slider]',
    spinbutton: 'input[type=number]:not([role]),[role=spinbutton]',
    colorInput: 'input[type=color]:not([role])',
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
  const choiceCards = new WeakMap<Element, Element>();
  const messageRows = new WeakSet<Element>();
  const attachedActions = new WeakSet<Element>();
  const listBoxes = new Map<Element,Box>();
  // Keep the native input as owner. Its label can paint the control while the
  // transparent input remains the keyboard and pointer target.
  function choiceLabel(input: Element) {
    if (!(input instanceof HTMLInputElement) || !input.matches('input[type=checkbox],input[type=radio]') ||
        !input.checkVisibility({ checkVisibilityCSS: true }) || renderedClosest(input, '[inert],[hidden],[aria-hidden=true i]')) return;
    for (let parent = renderedParent(input); parent; parent = renderedParent(parent))
      if (getComputedStyle(parent).opacity === '0') return;
    for (const label of input.labels ?? []) {
      if (label.control !== input || renderedClosest(label, '[inert],[hidden],[aria-hidden=true i]') ||
          !label.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      if (!label.innerText.trim() && !label.querySelector('img,svg,span,[role=img]') &&
          ['::before','::after'].every(pseudo => getComputedStyle(label, pseudo).content === 'none')) continue;
      const box = reader.measure(label);
      if (box && box[2] >= 2 && box[3] >= 2) return label;
    }
  }
  // Treat the two non-tabbing step buttons as part of the value control only
  // when the row contains no other action or editable value.
  function stepperSurface(value: Element) {
    const parent = value.parentElement;
    if (!parent || !value.matches('[role=spinbutton]') || parent.childElementCount < 3) return;
    const [down,up] = [parent.firstElementChild!,parent.lastElementChild!];
    if (!down.matches('button[tabindex="-1"]') || !up.matches('button[tabindex="-1"]')) return;
    for (const part of parent.children) {
      if (part !== down && part !== up && part !== value && !part.matches('[aria-hidden=true]')) return;
    }
    if (!down.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) ||
        !up.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) return;
    const before = down.getAttribute('aria-label') ?? '', after = up.getAttribute('aria-label') ?? '';
    if (!(/previous|decrease|minus|이전|감소/i.test(before) && /next|increase|plus|다음|증가/i.test(after)) &&
        !(value.id && down.getAttribute('aria-controls') === value.id && up.getAttribute('aria-controls') === value.id)) return;
    const box = reader.measure(parent);
    if (!box) return;
    for (const button of [down,up]) {
      owned.add(button);
      excludeIndicatorParts(button);
    }
    return box;
  }
  // Measure each occurrence before styles collapse; keep supplemental pointer
  // checks after the service relationships so they don't displace those cues.
  const actionRegions: DomainRegion[] = [];
  function inspectAction(element: Element, box: Box) {
    if (!probe || box[1]>=scrollY+innerHeight || box[1]+box[3]<=scrollY ||
        box[0]>=scrollX+innerWidth || box[0]+box[2]<=scrollX) return;
    const { state, box: receiver, cue, kind } = probe(element, box);
    if (!receiver) return;
    switch (state) {
      case 'disabled': case 'aria-disabled': case 'inert': case 'pointer-none': case 'blocked': case 'partial':
        actionRegions.push({ box:receiver, signals:['actionLimit'], basis:state, count:1 });
        break;
      case 'hit':
        // The card's own question already covers its text and padding.
        if (choiceCards.has(element) || attachedActions.has(element) || !cue || (kind!=='graphic' && kind!=='label')) return;
        actionRegions.push({ box:receiver, signals:['actionScope'], targets:[cue], count:1,
          basis:kind==='graphic' ? 'graphicControl' : 'labelControl' });
    }
  }
  function observeVariants(role: string, selector: string) {
    for (const element of query<HTMLElement>(selector)) {
      if (seen.has(element) || indicatorParts.has(element)) continue;
      if (role === 'select' && listBoxes.has(element)) continue;
      const period = role === 'statusHistoryBar' && historyName(element);
      if (role === 'statusHistoryBar' && !period) continue;
      if (role === 'icon' && (element.matches(actionSelector) ||
          (element instanceof SVGSVGElement && element.querySelector('[role=slider]')))) continue;
      const artwork = geometry && (role === 'image' || role === 'icon');
      if (renderedClosest(element, artwork ? '[hidden]' : '[hidden],[aria-hidden="true" i]')) continue;
      if (
        ['text', 'notice', 'heading'].includes(role) &&
        !Array.from(element.childNodes).some((n) => n instanceof Text && n.data.trim() &&
          (!element.shadowRoot || n.assignedSlot))
      )
        continue;
      const native = element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
        ? element.getBoundingClientRect() : undefined;
      const proxy = (!native || native.width < 2 || native.height < 2) &&
        (role === 'checkbox' || role === 'radio' || role === 'toggle') ? choiceLabel(element) : undefined;
      const rect = proxy ? proxy.getBoundingClientRect() : native;
      if (!rect || rect.width < 2 || rect.height < 2) continue;
      const visibleBox = reader.measure(proxy ?? element, rect);
      if (!visibleBox) continue;
      if (role === 'spinbutton') {
        const stepper = stepperSurface(element);
        if (stepper) {
          extendFrame(visibleBox,stepper);
          reader.proxies.set(element,visibleBox);
        }
      }
      if (proxy) {
        const hit = reader.measure(element);
        if (hit && hit[1] < visibleBox[1]+visibleBox[3] && hit[1]+hit[3] > visibleBox[1] &&
            hit[0] <= visibleBox[0]+visibleBox[2]+8 && hit[0]+hit[2]+8 >= visibleBox[0])
          extendFrame(visibleBox, hit);
        geometry?.proxies.set(element, visibleBox);
      }
      const history = period ? historyStrip(element, rect, period) : undefined;
      if (role === 'statusHistoryBar' && !history) continue;
      const indicator = role === 'statusHistoryBar' || role === 'meter' || role === 'progress';
      if (indicator || role === 'slider') excludeIndicatorParts(element);
      if (history) {
        const target = element instanceof SVGSVGElement ? historySummary(element, rect) : undefined;
        relations.push({ box: visibleBox, signals: ['history'], count: history.count,
          ...(target ? { targets: [target] } : {}) });
      }
      const computed = getComputedStyle(proxy ?? element);
      if (role === 'notice' && surface?.limit !== 'loading' && computed.backgroundColor === 'rgba(0, 0, 0, 0)') continue;
      if (role === 'link') {
        const graphic = graphicIn(element, computed);
        if (graphic) graphics.set(element, graphic);
        else if (!element.textContent?.trim() && !element.matches('[aria-label],[aria-labelledby],[title]'))
          continue;
      }
      const style = Object.fromEntries(properties.map((key) => [key, computed.getPropertyValue(key)]));
      // Chromium serializes very large pill radii (including infinity) in
      // exponent notation. Keep ordinary pixel tokens without admitting '+' in CSS.
      const radius=style['border-radius'];
      if (radius.includes('e+')) style['border-radius']=radius.replace(/\b\d+(?:\.\d+)?e\+\d+(?=px\b)/g,
        token=>Number.isFinite(Number(token))?String(Number(token)):token);
      const control = role === 'link' || role === 'button' || role === 'tab' || role === 'menuitem';
      if (control && computed.borderRadius === '50%') {
        style.width = `${rect.width}px`;
        style.height = `${rect.height}px`;
        style.display = 'inline-block';
      }
      const card = choiceCards.get(element);
      const pattern = card ? (role==='radio' ? 'CardRadio' : 'CardCheckbox') :
        role === 'link' ? linkPattern(element, computed, rect) : undefined;
      if (geometry && card && containsRendered(card,element)) {
        const frame=reader.measure(card);
        if (frame) geometry.proxies.set(element,frame);
      }
      // CSS alone merges different logos and filled/empty marks. The asset key is
      // local to this capture: never return image URLs or SVG markup in the snapshot.
      let key = (pattern ?? role) + JSON.stringify(style);
      const contextOnly = !!card || identityPart(element, role) ||
        (role === 'icon' && !!renderedClosest(renderedParent(element), actionSelector)) ||
        (owned.has(element) && ['checkbox','radio','button','icon','link'].includes(role));
      if (contextOnly) key += ':context';
      if (probe && (card || (!contextOnly && (control || element.matches(actionSelector))))) inspectAction(element, visibleBox);
      if (geometry && proxy && element instanceof HTMLInputElement) {
        key += element.indeterminate ? ':mixed' : element.checked ? ':selected' : ':clear';
      }
      // Custom thumbs can share all wrapper styles and still paint different ticks or values.
      if (geometry && (role === 'slider' || role === 'spinbutton' || role === 'colorInput')) key += `:${seen.size}`;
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
      if (control || ['input','slider','spinbutton','colorInput','select','textarea','checkbox','radio','toggle','summary','notice','group'].includes(role)) {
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
  const grid = 'table,[role=table],[role=grid],[role=treegrid]';
  const gridRows = ':scope>:is(tr,[role=row]),:scope>:is(thead,tbody,[role=rowgroup]):not(tfoot)>:is(tr,[role=row])';
  const gridCells = ':scope>:is(td,th,[role=gridcell],[role=cell],[role=rowheader],[role=columnheader])';
  const calendars = new WeakSet<Element>();
  function mergedHeading(row: Element[]) {
    if (row.length !== 1) return false;
    const cell = row[0];
    return Number(cell.getAttribute('colspan') ?? cell.getAttribute('aria-colspan')) > 1 &&
      (cell.matches('th,[role=columnheader]') || !!cell.querySelector(':scope > :is(h1,h2,h3,h4,h5,h6,[role=heading])'));
  }
  // Column labels may recur between row groups or start with a blank corner.
  // A heading in the first cell of a data row does not make it a header row.
  function columnHeaderRow(row: Element[]) {
    const first = row[0];
    if (!first) return false;
    if (first.parentElement?.parentElement?.localName==='thead') return true;
    const corner = row.length>1 && first.matches('td,[role=cell],[role=gridcell]') &&
      !first.childElementCount && !first.textContent?.trim() && !first.matches('[aria-label],[aria-labelledby]');
    for (let i=corner ? 1 : 0;i<row.length;i++)
      if (!row[i].matches('[role=columnheader],th:not([scope=row i],[scope=rowgroup i],[role=rowheader])')) return false;
    return true;
  }
  const pieces = observePieces(surface?.node);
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
      (owned.has(el) && !choiceCards.has(el)) || containerRoles.includes(role) ||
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
  };
  const siblings = new Map<ParentNode, Map<string, number>>();
  for (const node of query(boundaries)) {
    const tree = subtrees.get(node);
    if (!tree || tree.size > 80 || claimed.has(node) || collections.has(node) || messageRows.has(node)) continue;
    if (tree.size < 2 && !node.matches('nav,header,footer,[role=navigation],[role=menubar],[role=menu]')) continue;
    if (renderedClosest(node, controlSelector) || node.matches('[role=listbox]')) continue;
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
      if (['input','slider','spinbutton','colorInput','select','textarea'].includes(role)) fields++;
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
      ...['checkbox', 'radio', 'textarea', 'input', 'slider', 'spinbutton', 'colorInput', 'button', 'heading'].filter((role) =>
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
  function observePieces(surfaceScope?: Element) {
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
        let hit = topElement(x,y);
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

    const calendar = /\b(?:calendar|datepicker|date picker|month view|week view|day grid)\b|달력|캘린더|날짜 선택/;
    const weekday = /^(?:[월화수목금토일](?:요일)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)$/i;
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
    // Monthly history grids often use a focusable SVG for each day. Padding
    // outside the month can have a focus target but no painted rectangle.
    function calendarHistory(days: Element) {
      const header = days.previousElementSibling;
      if (!header || days.childElementCount < 28 || days.childElementCount > 42 ||
          renderedClosest(days, historyContext) || !visible(header) || !visible(days)) return;
      const name = select(header, 'h1,h2,h3,h4,h5,h6,[role=heading]', 1)[0];
      if (!name || !/\b\d{1,3}(?:[.,]\d+)?\s*%/.test(text(header))) return;
      const month = /^(?:([a-z]+)\.?\s+(\d{4})|(\d{4})년\s*(\d{1,2})월)$/i.exec(text(name));
      if (!month) return;
      const index = month[1] ? months.indexOf(month[1].slice(0,3).toLowerCase()) + 1 : Number(month[4]);
      if (index < 1 || index > 12) return;
      const length = new Date(Date.UTC(Number(month[2] ?? month[3]), index, 0)).getUTCDate();
      let reference: string | undefined, painted = 0, ended = false;
      let first: DOMRect | undefined, stepX = 0, stepY = 0, i = 0;
      for (const cell of days.children) {
        if (!cell.matches('svg[tabindex]') || cell.childElementCount !== 1 ||
            cell.matches('[role=button],[role=tab],[aria-controls],[aria-selected],[onclick]') || !visible(cell)) return;
        const label = (cell.getAttribute('aria-labelledby') ?? cell.getAttribute('aria-describedby'))?.trim();
        if (!label || (reference && label !== reference)) return;
        reference = label;
        const tile = cell.firstElementChild!;
        if (!tile.matches('rect') || tile.matches('[role],[onclick],[tabindex]')) return;
        const rect = cell.getBoundingClientRect();
        first ??= rect;
        if (i === 1) stepX = rect.left - first.left;
        if (i === 7) stepY = rect.top - first.top;
        if ((i && Math.abs(stepX) + 1 < first.width) || (i >= 7 && stepY + 1 < first.height) ||
            Math.abs(rect.width-first.width) > 1 || Math.abs(rect.height-first.height) > 1 ||
            Math.abs(rect.left-first.left-stepX*(i%7)) > 1 ||
            Math.abs(rect.top-first.top-stepY*Math.floor(i/7)) > 1) return;
        i++;
        if (!tile.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) {
          ended ||= painted > 0;
          continue;
        }
        const css = getComputedStyle(tile);
        if (ended || css.fill === 'none' || css.fillOpacity === '0' || !reader.measure(tile)) return;
        painted++;
      }
      if (painted !== length) return;
      const box = boxes.get(days)!, summary = boxes.get(header)!;
      excludeIndicatorParts(days);
      relations.push({ box, signals:['history'], count:painted, targets:[summary] });
      record(days, 'calendar:history', extendFrame([...box], summary));
    }
    function matrix(el: Element, name: string) {
      if (el.matches('[role=none],[role=presentation]')) return;
      const rows = select(el, gridRows, 9);
      // A title spanning every column isn't a one-column data row.
      const cells = rows.map(row => select(row, gridCells, 8)).filter(row => !mergedHeading(row));
      const named = calendar.test(name) || (!!el.parentElement && calendar.test(hint(el.parentElement))) ||
        select(el, ':scope>caption', 1).some(caption => calendar.test(text(caption).toLowerCase()));
      const seven = cells.filter(row => row.length === 7);
      if (seven.length || (named && cells.length && cells.length * cells[0].length === 12)) {
        const series = seven.length ? seven.flat() : cells.flat();
        const kind = dates(series, named, !!seven.length);
        if (kind) return kind;
        // A responsive calendar can stack a week's cells and hide the weekday row.
        // Require actual consecutive date labels, not a ranked table of 21 numbers.
        if (!named && seven.length >= 3 &&
            seven.every(([a,b]) => b.getBoundingClientRect().top >= a.getBoundingClientRect().bottom) &&
            series.every(cell => /^(?:0?[1-9]|[12]\d|3[01])(?:\s*일(?:\s|$)|\s+\d{1,2}월\s*\d{1,2}일)/.test(text(cell)) ||
              select(cell, 'time[datetime]', 1).length) &&
            dates(series, true, true) === 'calendar:month') return 'calendar:month';
      }
      if (cells.length<2) return;
      const data = cells.filter(row=>!columnHeaderRow(row));
      if (!data.length || data.some(row=>row.length<2) || !data.some(row => row.some(cell => text(cell)))) return;
      const headers = data.length!==cells.length || data[0].some(cell=>cell.matches('th,[role=rowheader]'));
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

    // A padded label containing a painted track and moving thumb is not a choice
    // card. Preserve its native checkbox semantics unless it declares a switch.
    function switchTrack(input:Element) {
      if (!(input instanceof HTMLInputElement) || getComputedStyle(input).opacity!=='0') return false;
      // The transparent input can intentionally cover the painted thumb.
      // Its hit target is the evidence, not a reason to drop the track.
      function painted(el:Element){
        if(renderedClosest(el,'[hidden]')||!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return;
        const box=reader.measure(el);
        if(!box)return;
        const x=box[0]+box[2]/2-scrollX,y=box[1]+box[3]/2-scrollY;
        if(x>=0&&x<innerWidth&&y>=0&&y<innerHeight){
          const hit=topElement(x,y);
          if(hit&&hit!==input&&!containsRendered(el,hit)&&!containsRendered(hit,el))return;
        }
        return box;
      }
      for(const track of input.parentElement?.children??[]){
        if(track===input)continue;
        const box=painted(track);
        if(!box)continue;
        const [, ,w,h]=box;
        if(h<8||w<1.5*h||w>3.5*h||parseFloat(getComputedStyle(track).borderRadius)<h/3)continue;
        for(const knob of track.querySelectorAll('div,span,i')){
          const shape=painted(knob);
          if(!shape)continue;
          const [, ,kw,kh]=shape;
          if(Math.abs(kw-kh)<2 && kh>h*.45 && kh<=h && parseFloat(getComputedStyle(knob).borderRadius)>=kh/3)
            return true;
        }
      }
      return false;
    }

    function cardChoice(el: Element) {
      const input = el instanceof HTMLLabelElement ? el.control : el;
      if (!(input instanceof HTMLElement) || el.matches('input') || choiceCards.has(input) ||
          (surfaceScope && !containsRendered(surfaceScope,input))) return;
      const radio = input.matches('input[type=radio]:is(:not([role]),[role=radio]),[role=radio][aria-checked]:not(input)');
      if (!radio && !input.matches('input[type=checkbox]:is(:not([role]),[role=checkbox]),[role=checkbox][aria-checked]:not(input)')) return;
      if (input instanceof HTMLInputElement && !visible(input) && !choiceLabel(input)) return;
      if (!radio && switchTrack(input)) return;
      const label = text(el);
      // A custom element may leave the label visually empty and extend it over
      // a positioned article. Never include a nearby independent preview button
      // in the input's ownership or infer this merely from the article's border.
      const panel=el instanceof HTMLLabelElement ? el.offsetParent : null;
      let stretched:Element|undefined;
      if (probe && panel?.matches(card) && surface(panel) && visible(panel) &&
          input.getAttribute('aria-label')?.trim() && !label) {
        const point=probe(input);
        if (point.kind==='label' && (point.state==='hit' || point.state==='partial') &&
            point.box?.every((n,i)=>n===boxes.get(panel)![i])) stretched=panel;
      }
      if (!label && !stretched) return;

      // A single line is enough when the label itself paints a padded tile.
      // A fieldset border, adjacent card, or decorated input alone is not.
      const style=getComputedStyle(el);
      const frame=boxes.get(el)!;
      const padded = style.display!=='inline' && frame[3]>=2*parseFloat(style.fontSize) &&
        parseFloat(style.paddingInlineStart)>0 && parseFloat(style.paddingInlineEnd)>0 &&
        (parseFloat(style.paddingBlockStart)>0 || parseFloat(style.minHeight)>0);
      const tile = padded && (style.boxShadow!=='none' ||
        (parseFloat(style.borderTopWidth)>0 && parseFloat(style.borderBottomWidth)>0 &&
         parseFloat(style.borderLeftWidth)>0 && parseFloat(style.borderRightWidth)>0 && style.borderTopColor!==clear) ||
        (style.backgroundColor!==clear && !!el.parentElement &&
          style.backgroundColor!==getComputedStyle(el.parentElement).backgroundColor));
      const boundary = tile || stretched ? el : el.closest(card) ?? el;
      for (const other of boundary.querySelectorAll(`${actionSelector},[contenteditable]`))
        if (other !== input) return;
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
      if (!tile && !rich && !stretched) return;
      const checked = input instanceof HTMLInputElement
        ? (!radio && input.indeterminate ? 'mixed' : String(input.checked))
        : input.getAttribute('aria-checked');
      if (checked!=='true' && checked!=='false' && (radio || checked!=='mixed')) return;
      const owner=stretched ?? el;
      choiceCards.set(input,owner);
      const state = checked==='mixed' ? 'mixed' : checked==='true' ? 'checked' : 'unchecked';
      return {key:`${radio?'cardRadio':'cardCheckbox'}:${state}`,box:boxes.get(owner)!};
    }

    const routeMap = /\b(?:route|transit|subway|metro|railway) (?:map|diagram|line)\b|노선도/;
    function hasRouteStops(el: Element) {
      // A raster map or a list of nearby links does not describe a path.
      if (el.matches('img,canvas')) return false;
      const track = Array.from(el.querySelectorAll('svg path,svg polyline,svg line,[data-track],.track'))
        .some(part=>!part.closest(controlSelector) && part.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
      // Some maps draw the track on a direct child, with controls on top.
      if (!track && ![el,...el.children].some(layer => getComputedStyle(layer).backgroundImage.includes('url('))) return false;
      if (select(el, '[data-station],[data-stop]', 3).length === 3 ||
          select(el, 'button,[role=button],[role=radio]', 3).length === 3) return true;
      return select(el, 'circle', 3).length === 3 && select(el, 'text', 3).length === 3;
    }
    // A route can be one long ordered list with a separate SVG rail.
    // Match painted stops to visible rows by position, not SVG document order
    // or the number of links (which can include transfers and departures).
    function routeList(list:Element) {
      const frame=list.parentElement;
      if (!frame || frame.matches('body,main,nav,[role=navigation]')) return;
      const rail=frame.querySelector(':scope > svg');
      if (!rail || !rail.querySelector('circle') || renderedClosest(rail,excluded) ||
          !rail.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) return;
      const name=`${hint(frame)} ${hint(rail)} ${rail.querySelector(':scope>title')?.textContent?.toLowerCase()??''}`;
      if (!routeMap.test(name) && !/\bline diagram\b/.test(name)) return;
      const line=measure(rail),whole=measure(frame);
      if (!line || !whole || line[2]>whole[2]/3 || !visible(list)) return;
      const dots:Box[]=[];
      for (const mark of rail.querySelectorAll('circle')) {
        if (!mark.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
        const style=getComputedStyle(mark);
        if ((style.fill==='none'||style.fillOpacity==='0') && (style.stroke==='none'||style.strokeOpacity==='0')) continue;
        const point=measure(mark);
        if (point) dots.push(point);
      }
      if (dots.length<3) return;
      dots.sort((a,b)=>a[1]+a[3]/2-b[1]-b[3]/2);
      let top=Infinity,bottom=-Infinity;
      for (const track of rail.querySelectorAll('line,polyline,path')) {
        if (!track.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
        const style=getComputedStyle(track);
        if (style.stroke==='none' || style.strokeOpacity==='0' || parseFloat(style.strokeWidth)===0) continue;
        const rect=track.getBoundingClientRect();
        top=Math.min(top,rect.top+scrollY);
        bottom=Math.max(bottom,rect.bottom+scrollY);
      }
      if (top>dots[0][1]+dots[0][3] || bottom<dots.at(-1)![1]) return;
      const names=new Set<string>();
      let index=0,first:Box|undefined,last:Box|undefined;
      for (const row of list.querySelectorAll('li,[role=listitem]')) {
        if (row.closest('ol,ul,[role=list]')!==list || !visible(row)) continue;
        const title=row.querySelector('h1,h2,h3,h4,h5,h6,[role=heading],[data-station],[data-stop]');
        const dot=dots[index++];
        if (!dot || !title || !visible(title)) return;
        const label=text(title);
        const box=boxes.get(title)!;
        const y=dot[1]+dot[3]/2;
        if (!label || y<box[1] || y>box[1]+box[3]) return;
        names.add(label);
        last=extendFrame([...box],dot);
        first??=last;
      }
      if (!first || !last || names.size<3 || index!==dots.length) return;
      const targets=[last];
      for (const toggle of list.querySelectorAll('[aria-expanded]')) {
        if (toggle.closest('li,[role=listitem]') || !visible(toggle)) continue;
        targets.push(boxes.get(toggle)!);
        break;
      }
      owned.add(rail);
      record(frame,'routeMap:stops',whole);
      relations.push({box:first,signals:['stopSequence'],targets,count:index});
    }
    const geography = /\b(?:regions?|provinces?|districts?|counties|state map|geo(?:graphic)?)\b|지역|권역|시[·ㆍ ]?도|시[·ㆍ ]?군[·ㆍ ]?구|행정구역|전국\s*지도/;
    // A second map idiom uses a background drawing with named links positioned
    // at points. Require spatial spread; a nearby list or zoom bar is not a map.
    const pointMap = /\bmap\b|지도/;
    function mapPoints(el: Element, box: Box) {
      if (!(el instanceof HTMLElement) || el.childElementCount < 3 || el.childElementCount > 200 ||
          renderedClosest(el, 'nav,[role=navigation],[role=toolbar],[role=menu]') ||
          !getComputedStyle(el).backgroundImage.includes('url(')) return;
      const points = new Map<string, Element>();
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const item of el.children) {
        if (!(item instanceof HTMLElement) || item.offsetParent !== el || getComputedStyle(item).position !== 'absolute') continue;
        const control = item.matches('a[href],button,[role=button]') ? item
          : item.childElementCount === 1 ? item.firstElementChild : null;
        if (!control?.matches('a[href],button,[role=button]') ||
            control.matches('[disabled],[aria-disabled=true],[aria-expanded],[aria-controls]') || !visible(control)) continue;
        const label = (control.getAttribute('aria-label') || text(control)).trim();
        if (!label || label.length > 42) continue;
        const [x,y,w,h] = boxes.get(control)!;
        const cx = x+w/2, cy = y+h/2;
        if (cx < box[0] || cy < box[1] || cx > box[0]+box[2] || cy > box[1]+box[3]) continue;
        minX = Math.min(minX,cx); maxX = Math.max(maxX,cx);
        minY = Math.min(minY,cy); maxY = Math.max(maxY,cy);
        points.set(label,control);
      }
      if (points.size < 3 || maxX-minX < box[2]/4 || maxY-minY < box[3]/4) return;
      for (const control of points.values()) {
        // A real destination remains independently navigable.
        if (!control.matches('a[href]') || /^(?:javascript:|#$)/i.test(control.getAttribute('href')!.trim())) owned.add(control);
      }
      relations.push({ box, signals:['mapPoints'], count:points.size });
      return 'regionMap:points';
    }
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
    const mediaClocks = new WeakSet<Element>();
    for (const media of query('audio,video')) {
      const panel = media.parentElement;
      if (!panel || panel.matches('body,main,article') || panel.querySelectorAll('video,audio').length !== 1 ||
          !visible(panel) || boxes.get(panel)![3] > innerHeight*.7) continue;
      const buttons = select(panel,'button,[role=button]',10);
      if (buttons.length < 2 || !buttons.some(button =>
          /play|pause|재생|일시\s*정지/i.test(button.getAttribute('aria-label') ?? text(button)))) continue;
      const clocks = select(panel,'span,time,output,small',32).filter(clock =>
        !clock.childElementCount && /^[-−]?\d{1,3}:[0-5]\d(?::[0-5]\d)?$/.test(text(clock)));
      if (!clocks.length) continue;
      for (const clock of clocks) mediaClocks.add(clock);
      relations.push({box:boxes.get(panel)!,signals:['playback'],count:clocks.length});
    }
    const timer = /\b(?:timer|stopwatch)\b|타이머|스톱워치/;
    const rating = /\b(?:rating|stars?|review score)\b|평점|별점/;
    const badge = /\b(?:badge|tag|pill|status dot)\b|배지|뱃지/;
    function display(el: Element, name: string, box: Box) {
      if (mediaClocks.has(el) || renderedClosest(el, `${controlSelector},[role=radio],[role=checkbox],[role=switch],[role=slider],label`) ||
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
      const marks = label.replace(/\s/g, '');
      const namedRating = rating.test(name);
      if ((namedRating || /[★☆⭐]{3,}/u.test(marks)) && !el.querySelector(controlSelector)) {
        if (/[★☆⭐]{3,}/u.test(marks) || /^[★☆⭐]{1,2}$/u.test(marks)) return 'rating:stars';
        // Some scales render only their filled marks, including a single icon.
        if (!label) {
          for (const icon of el.children) {
            if (/\bstars?\b/.test(hint(icon)) && visible(icon)) return 'rating:stars';
          }
        }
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
      if (el.closest('[role=listbox]')) return;
      const items = samples(el.children, 16);
      if (items.length < 2) return;
      for (const item of items) {
        if (owned.has(item)) return;
        for (const choice of item.querySelectorAll('label,[role=checkbox],[role=radio]')) if (owned.has(choice)) return;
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
    const named = [calendar, cloud, seat, routeMap, geography, pointMap, countdown, timer, rating, badge, metric, pagination, filters, calculator, chart];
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
      if (geography.test(name) || pointMap.test(name) || el.matches('img[usemap],svg:has([data-region])')) {
        for (let parent = el.parentElement; parent; parent = parent.parentElement) {
          const owner = owners.get(parent);
          if (owner === 'routeMap' || owner === 'regionMap' || owner === 'seatMap') return;
        }
        if (regionMap(el, name)) return 'regionMap:regions';
        if (pointMap.test(name) && !routeMap.test(name) && !seat.test(name)) {
          const points = mapPoints(el, box);
          if (points) return points;
        }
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
      if (key === 'rating:stars') relations.push({ box, signals: ['scale'], count: 1 });
      if (kind === 'calendar') calendars.add(el);
      if (kind === 'cardCheckbox' || kind === 'cardRadio') {
        owned.add(el);
        for (const child of el.querySelectorAll('*')) owned.add(child);
        if (el instanceof HTMLLabelElement && el.control) owned.add(el.control);
      }
      const piece = pieces.get(key);
      if (piece) piece.count++;
      else pieces.set(key, { kind, variant, count: 1, ...(geometry ? { box } : {}) });
    }
    // Inspect compact relationships independently of style deduplication. In
    // particular a single continuation link doesn't make a notice a menu.
    const statusWords=/마감|중단|만료|중지|점검|종료|오프라인|일시\s*제한|이용\s*불가|읽기\s*전용|지연|매진|\b(?:offline|closed|expired|unavailable|maintenance|outage|deprecated|suspended|interrupted|read.only|sold out|delayed|disabled)\b/i;
    const titleQuery='strong,b,h2,h3,h4,h5,h6,[role=heading],em,[data-status]';
    const collectionBoundary='body,main,nav,footer,article,li,table,tr,[role=navigation],[role=menu],[role=listitem],[role=article]';
    const exportControl='a[download][href],[data-action="download" i],button,[role=button]';
    function attachedAction(action:Element,download:boolean) {
      if (!visible(action)||action.matches(':disabled,[aria-disabled=true]')) return;
      const target=boxes.get(action)!;
      if(!download && /^(?:닫기|무시|취소|close|dismiss|cancel|[×x✕])$/i.test(
        (action.getAttribute('aria-label')||text(action)||action.getAttribute('title')||'').trim()))return;
      let area=action.parentElement;
      for(let depth=0;area&&depth<4;depth++,area=area.parentElement) {
        if((area.matches(collectionBoundary)&&!(download && area.matches('li,[role=listitem]')))||area.childElementCount>10)break;
        if(!visible(area))continue;
        const frame=boxes.get(area)!;
        if(frame[3]>Math.max(240,innerHeight*.35)||frame[2]<120||frame[3]<24)continue;
        if(!download && !area.matches('[role=status],[role=alert],[role=note]') && !surface(area))continue;
        if(area.querySelector('nav,form,h1,[role=navigation]'))break;
        if(download ? select(area,exportControl,2).length!==1 : select(area,actionSelector,2).length!==1)break;
        const copy=renderedText(area,(parent,value)=>action.contains(parent)?'':value);
        if(download){
          // A download by itself is a link. Require a size *and* the basis of
          // comparison, such as a change percentage or output dimensions.
          if(!/\d[\d,.]*\s*(?:[KMGT]i?B\b|bytes?\b|바이트)/i.test(copy) ||
              !/\d\s*%|\d[\d,]*\s*[×x]\s*\d+/i.test(copy))continue;
          const box=extendFrame([...frame],target);
          record(area,'exportResult:download',box);
          relations.push({box,signals:['exportResult'],count:1,targets:[target]});
        }else{
          const headings=select(area,titleQuery,3).filter(n=>!action.contains(n));
          const title=headings[0];
          if(!title||headings.length!==1||area.matches('[role=banner]')||
            select(area,'img,video,canvas',1).length)continue;
          const heading=text(title);
          if(!heading||heading.length>90||copy.replace(heading,'').replace(/[\s·:—-]/g,'').length<4)continue;
          if(!area.matches('[role=status],[role=alert]')&&!statusWords.test(heading)&&
            !/\b(?:status|warning|alert|availability|maintenance)\b|상태|경고/.test(hint(area)))continue;
          if(/\b(?:promo|advertisement|advertising|sale|coupon)\b|할인|타임딜|특가|쿠폰/i.test(`${hint(area)} ${heading}`))continue;
          if(!text(action)&&!action.getAttribute('aria-label'))continue;
          record(area,action.matches('a[href],[role=link]')?'statusBanner:link':'statusBanner:command',frame);
          relations.push({box:frame,signals:['statusBanner'],count:1,targets:[boxes.get(title)!,target]});
        }
        attachedActions.add(action);
        for(let el=action.parentElement;el;el=el.parentElement){
          messageRows.add(el);
          if(el===area)break;
        }
        break;
      }
    }

    // A version notice may be just an inline sentence and a link. The
    // bounded, painted strip must own the message, not the whole site header.
    function inlineNotice(link:Element){
      if(attachedActions.has(link)||renderedClosest(link,'nav,[role=navigation],footer,[role=menu]'))return;
      const parent=link.parentElement;
      if(!parent||!visible(link))return;
      const message=renderedText(parent,(el,v)=>link.contains(el)?'':v);
      if(!/(?:\bno longer (?:actively )?(?:updated|maintained|supported|available)|\bend of life\b|\bhas reached EOL\b|지원이? 종료|더 이상 (?:업데이트|지원)|서비스가? 중단)/i.test(message))return;
      for(let panel:Element|null=parent;panel&&!panel.matches(collectionBoundary+',header');panel=panel.parentElement){
        const frame=reader.measure(panel);
        if(!frame||frame[3]>140)break;
        if(frame[2]<innerWidth*.6||!surface(panel)||!visible(panel))continue;
        if(select(panel,actionSelector,2).length!==1||panel.querySelector('form,nav,h1'))break;
        record(panel,'statusBanner:compact',frame);
        relations.push({box:frame,signals:['statusBanner'],count:1,targets:[boxes.get(link)!]});
        attachedActions.add(link);
        for(let row:Element|null=parent;row;row=row.parentElement){
          messageRows.add(row);
          if(row===panel)break;
        }
        break;
      }
    }
    function noteComparison(panel:Element,box:Box,grip:Box,vertical:boolean){
      record(panel,vertical?'imageComparison:vertical':'imageComparison:horizontal',box);
      relations.push({box,signals:['imageComparison'],count:2,targets:[grip]});
    }
    // Canvas pixels are opaque to the collector. Require a control drawn
    // across the image AND an aligned full-height marker, not a zoom slider.
    function canvasComparison(canvas:Element,box:Box){
      for(let parent=canvas.parentElement,depth=0;parent&&depth<4;depth++,parent=parent.parentElement){
        if(parent.matches('body,main')||parent.querySelectorAll('canvas').length!==1)break;
        const sliders=parent.querySelectorAll<HTMLInputElement>('input[type=range]');
        for(const slider of sliders){
          if(!visible(slider)||!slider.parentElement)continue;
          const [x,y,w,h]=boxes.get(slider)!;
          if(w<box[2]*.8 || w>box[2]*1.2 || y+h<box[1]||y>box[1]+box[3])continue;
          const value=(slider.valueAsNumber-Number(slider.min||0))/(Number(slider.max||100)-Number(slider.min||0));
          if(!Number.isFinite(value))continue;
          for(const marker of slider.parentElement.children){
            if(marker===slider||!marker.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
            const line=reader.measure(marker);
            if(line&&line[2]<=5&&line[3]>=box[3]*.85&&Math.abs(line[0]-(x+w*value))<=5){
              noteComparison(parent,box,line,false);return true;
            }
          }
        }
        if(sliders.length)break;
      }
      return false;
    }
    function isClipped(layer:Element,panel:Element){
      const style=getComputedStyle(layer);
      if(style.clipPath!=='none'||style.clip!=='auto')return true;
      if(style.overflow!=='hidden'||!layer.firstElementChild||layer.clientWidth>=panel.clientWidth*.99)return false;
      if(layer.firstElementChild.clientWidth>layer.clientWidth)return true;
      // With object-fit:cover, the element itself narrows while the
      // photograph stays at its original scale. Relate its edge to the rail.
      const range=panel.querySelector<HTMLInputElement>(':scope>input[type=range]');
      if(!range||getComputedStyle(layer.firstElementChild).objectFit!=='cover')return false;
      const low=Number(range.min||0),high=Number(range.max||100);
      return Math.abs((range.valueAsNumber-low)/(high-low)*panel.clientWidth-layer.clientWidth)<=3;
    }
    // A divider may cover the middle pixel of both media layers. Measure the
    // images themselves, and hit-test the containing surface and the handle.
    const checkedLayers=new WeakSet<Element>();
    function comparison(media:Element){
      if(renderedClosest(media,excluded)||!media.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||
         (media instanceof HTMLImageElement&&!media.naturalWidth))return;
      const first=reader.measure(media);
      if(!first||first[2]<96||first[3]<56)return;
      if(media instanceof HTMLCanvasElement && canvasComparison(media,first))return;
      let layer=media;
      for(let depth=0;layer.parentElement&&depth<4;depth++,layer=layer.parentElement){
        const panel=layer.parentElement;
        if(panel.matches('body,html')||panel.childElementCount>12)break;
        const shadow=panel.shadowRoot;
        if((panel.childElementCount<3&&!shadow)||checkedLayers.has(panel))continue;
        checkedLayers.add(panel);
        const layers=Array.from(panel.children).filter(el=>el.matches('img,canvas')||el.querySelector('img,canvas'));
        if(layers.length!==2||!layers.includes(layer))continue;
        const other=layers[0]===layer?layers[1]:layers[0];
        const image=other.matches('img,canvas')?other:other.querySelector('img,canvas')!;
        if(renderedClosest(image,excluded)||!image.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||
           (image instanceof HTMLImageElement&&!image.naturalWidth))continue;
        const second=reader.measure(image);
        if(!second||!visible(panel))continue;
        const overlap=(axis:0|1)=>Math.min(first[axis]+first[axis+2],second[axis]+second[axis+2])-Math.max(first[axis],second[axis]);
        if(overlap(0)<.8*Math.min(first[2],second[2])||overlap(1)<.8*Math.min(first[3],second[3]))continue;
        const box=boxes.get(panel)!;
        if(shadow&&layers.every(el=>el.assignedSlot)){
          const handle=shadow.querySelector('slot[name=handle],[part~=handle],[role=slider]');
          const control=handle instanceof HTMLSlotElement?handle.parentElement:handle;
          if(!control || !(panel instanceof HTMLElement && panel.tabIndex>=0 || control instanceof HTMLElement && control.tabIndex>=0))continue;
          const grip=reader.measure(control);
          if(grip&&control.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&layers.some(el=>{
            for(let n=el.assignedSlot?.parentElement;n;n=n.parentElement)if(isClipped(n,panel))return true;
            return false;
          })){
            noteComparison(panel,box,grip,panel.getAttribute('direction')==='vertical');return;
          }
        }
        if(!layers.some(el=>isClipped(el,panel)))continue;
        for(const control of panel.children){
          if(layers.includes(control)||!visible(control))continue;
          const cursor=getComputedStyle(control).cursor;
          const explicit=control.matches('[role=slider],[role=separator][tabindex],input[type=range]');
          if(!explicit&&!/^(?:ew|ns|row|col)-resize$/.test(cursor))continue;
          const grip=boxes.get(control)!;
          const vertical=/^(?:ns|row)-resize$/.test(cursor)||control.getAttribute('aria-orientation')==='vertical';
          const axis=vertical?1:0;
          const middle=grip[axis]+grip[axis+2]/2;
          if(middle<box[axis]-2||middle>box[axis]+box[axis+2]+2)continue;
          noteComparison(panel,box,grip,vertical);
          return;
        }
      }
    }

    function fieldName(el:Element){
      const label=el instanceof HTMLInputElement ? el.labels?.[0] : undefined;
      const adjacent=!label&&el.parentElement?.childElementCount===2?el.previousElementSibling:null;
      const caption=adjacent&&!adjacent.matches('input,button,select')&&visible(adjacent)?text(adjacent):'';
      return `${hint(el)} ${el.getAttribute('name')??''} ${label&&visible(label)?text(label):''} ${caption}`
        .replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ').toLowerCase();
    }
    function fieldFrame(el:Element){
      const label=choiceLabel(el);
      const input=visible(el)?boxes.get(el):undefined;
      const caption=label&&label!==el&&visible(label)?boxes.get(label):undefined;
      return caption&&input?extendFrame([...input],caption):input??caption;
    }
    function pairDimensions(width:HTMLInputElement){
      if(width.readOnly||!/\bwidth\b|가로|너비|폭\s*\(?px/.test(fieldName(width))||!visible(width))return;
      let area=width.parentElement;
      for(let depth=0;area&&depth<7;depth++,area=area.parentElement){
        // A small layout table can contain just the two values, with their
        // lock outside. Never cross a data grid to look for another field.
        if(area.matches('tr,table')){
          if(area.querySelectorAll('input').length>2||area.matches('table')&&area.querySelector('th'))break;
          continue;
        }
        if(area.matches(collectionBoundary)||area.childElementCount>16)break;
        const numbers=select(area,'input[type=number],input[inputmode=numeric]',3);
        if(numbers.length<2)continue;
        if(numbers.length>2)break;
        const height=numbers.find(el=>el!==width&&/\bheight\b|세로|높이/.test(fieldName(el)));
        if(!(height instanceof HTMLInputElement)||height.readOnly||height.disabled!==width.disabled)break;
        const locks=area.querySelectorAll('input[type=checkbox],[role=switch],[role=checkbox],button[aria-pressed]');
        if(!locks.length)continue;
        let match:Element|undefined;
        for(const lock of locks){
          if(!/\baspect\b|\b(?:lock|keep|maintain|constrain)\s*(?:ratio|proportions?)\b|비율\s*(?:잠금|고정|유지|연결)|종횡비/.test(fieldName(lock)))continue;
          if(match)return;
          match=lock;
        }
        if(!match)continue;
        const w=fieldFrame(width),h=fieldFrame(height),ratio=fieldFrame(match);
        if(!w||!h||!ratio)break;
        const box=extendFrame(extendFrame([...w],h),ratio);
        if(box[3]>Math.max(280,4*Math.max(w[3],h[3],ratio[3])))break;
        const locked=match instanceof HTMLInputElement?match.checked:match.matches('[aria-checked=true],[aria-pressed=true]');
        record(area,locked?'dimensionInput:locked':'dimensionInput:free',box);
        relations.push({box:w,signals:['dimensionInput'],count:2,targets:[h,ratio]});
        return;
      }
    }

    function controlName(el:Element){
      const label=el instanceof HTMLInputElement?el.labels?.[0]:undefined;
      const value=el.getAttribute('aria-label')||el.getAttribute('name')||(label&&visible(label)?text(label):'')||el.id;
      return value.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ').toLowerCase()
        .replace(/\b(?:range|slider|input|num|number|value|numeric|control|field|in|degrees|percent|px|deg|id)\b|슬라이더|수치|숫자|입력|값/g,' ')
        .trim().replace(/\s+/g,' ');
    }
    function pairedRange(range:Element){
      const track=reader.measure(range);
      if(!track||track[2]<16||!range.checkVisibility({checkVisibilityCSS:true})||renderedClosest(range,excluded))return;
      if(!visible(range)){
        // Skinned sliders often paint the track separately. Only accept a
        // transparent input when it actually receives hits on the visible rail.
        const x=track[0]+track[2]/2-scrollX,y=track[1]+track[3]/2-scrollY;
        if(topElement(x,y)!==range||!range.parentElement||!visible(range.parentElement))return;
      }
      const native=range instanceof HTMLInputElement;
      if(!native&&(!range.hasAttribute('aria-valuenow')||range.getAttribute('aria-readonly')==='true'))return;
      const min=native?range.min:range.getAttribute('aria-valuemin');
      const max=native?range.max:range.getAttribute('aria-valuemax');
      const current=native?range.valueAsNumber:Number(range.getAttribute('aria-valuenow'));
      const disabled=native?range.disabled:range.getAttribute('aria-disabled')==='true';
      const name=controlName(range);
      let area=range.parentElement;
      for(let depth=0;area&&depth<4;depth++,area=area.parentElement){
        if(area.matches('body,main')||area.childElementCount>10)break;
        const values=area.querySelectorAll<HTMLInputElement>('input[type=number]');
        if(!values.length)continue;
        if(values.length>8)break;
        // Only a unique named counterpart may cross a multi-field area.
        // Current values by themselves (often all zero) never identify a pair.
        const scales=area.querySelectorAll('input[type=range],[role=slider]');
        const single=values.length===1&&scales.length===1;
        if(!single&&(!name||Array.from(scales).filter(s=>controlName(s)===name).length!==1))break;
        let match:HTMLInputElement|undefined;
        for(const number of values){
          if(number.readOnly||!number.min||!number.max||number.disabled!==disabled||
            +number.min!==+(min||0)||+number.max!==+(max||100)||
            (native&&number.step!=='any'&&range.step!=='any'&&+(number.step||1)!==+(range.step||1))||
            number.valueAsNumber!==current)continue;
          const direct=range.getAttribute('aria-controls')===number.id&&!!number.id;
          if(!direct&&!(single&&area instanceof HTMLLabelElement)){
            const field=controlName(number);
            if(!field||!name)continue;
            if(field!==name){
              if(!single)continue;
              const axis=/\b(?:x|y|horizontal|vertical|width|height)\b|가로|세로|너비|높이/;
              const a=field.match(axis)?.[0],b=name.match(axis)?.[0];
              if(a&&b&&a!==b)continue;
              if(!name.split(' ').some(token=>token.length>=2&&field.split(' ').includes(token)))continue;
            }
          }
          if(!visible(number))continue;
          if(match)return;
          match=number;
        }
        if(!match)break;
        const value=boxes.get(match)!;
        const box=extendFrame([...track],value);
        if(!single&&(box[2]>800||box[3]>560))break;
        record(single?area:range,'sliderInput:paired',box);
        relations.push({box:track,signals:['sliderInput'],count:1,targets:[value]});
        return;
      }
    }
    const checkedMessages=new WeakSet<Element>();
    for(const title of query(titleQuery)){
      if(renderedClosest(title,`${actionSelector},${excluded}`))continue;
      let area=title.parentElement;
      for(let depth=0;area&&depth<4;depth++,area=area.parentElement){
        if(area.matches(collectionBoundary)||area.childElementCount>10)break;
        if(checkedMessages.has(area))continue;
        checkedMessages.add(area);
        if(!area.matches('[role=status],[role=alert],[role=note]')&&!surface(area))continue;
        const rect=area.getBoundingClientRect();
        if(rect.height>Math.max(240,innerHeight*.35)||rect.width<120)continue;
        const action=select(area,'a[href]:not([download]),button,[role=link],[role=button]',1)[0];
        if(action&&!attachedActions.has(action))attachedAction(action,false);
      }
    }
    for(const action of query(exportControl)){
      if(action.matches('a[download][href],[data-action="download" i]')||
        /^(?:download|내려받기|다운로드)(?:\s|$)/i.test((action.getAttribute('aria-label')||action.textContent||'').trim()))
        attachedAction(action,true);
    }
    for(const link of query('a[href]')){
      const row=link.parentElement;
      if(row && row.childElementCount<=5 && !attachedActions.has(link) &&
        /no longer|end of life|EOL|지원이? 종료|더 이상|서비스가? 중단/i.test(row.textContent?.slice(0,180)??''))
        inlineNotice(link);
    }
    // Avoid measuring each photo on a gallery just to find a split pane.
    for(const media of query('canvas,img')){
      if(media instanceof HTMLImageElement && (media.width<96||media.height<56))continue;
      comparison(media);
    }
    for(const width of query<HTMLInputElement>('input[type=number],input[inputmode=numeric]'))pairDimensions(width);
    for(const range of query('input[type=range],[role=slider]'))pairedRange(range);

    // A combobox popup belongs to the trigger. A persistent list can be
    // empty (the destination before a transfer) and is not a navigation menu.
    const popups = new Set<Element>();
    for (const trigger of query('[role=combobox],[aria-haspopup=listbox]')) {
      for (const id of (trigger.getAttribute('aria-controls') || trigger.getAttribute('aria-owns') || '').split(/\s+/)) {
        const panel = id && referenceFor(trigger,id);
        if (panel && panel.matches('[role=listbox]') && visible(trigger)) popups.add(panel);
      }
    }
    for (const el of query('[role=listbox],select[multiple],select[size]')) {
      const native = el instanceof HTMLSelectElement ? el : null;
      if (native ? !native.multiple && native.size<2 : popups.has(el) || renderedClosest(el,'[role=combobox]')) continue;
      if (!visible(el)) continue;
      if (!native && !select(el,'[role=option]',1).length &&
          (!el.matches('[tabindex]:is([aria-label],[aria-labelledby])') || el.querySelector('[role=option]'))) continue;
      const multiple = native ? native.multiple : el.matches('[aria-multiselectable=true i]');
      const box = boxes.get(el)!;
      listBoxes.set(el,box);
      record(el,multiple?'listBox:multiple':'listBox:single',box);
      if (!native) for (const part of el.querySelectorAll('[role=option],[role=option] *')) owned.add(part);
    }
    for (const list of query('ol,[role=list]')) routeList(list);
    for (const days of query(':is(div,ul,section):has(>svg[tabindex]:is([aria-labelledby],[aria-describedby]))'))
      calendarHistory(days);
    // Resolve label ownership before considering surrounding card collections.
    for (const el of query('label,[role=checkbox],[role=radio]')) {
      if (!visible(el)) continue;
      const choice = cardChoice(el);
      if (choice) record(el,choice.key,choice.box);
    }
    for (const el of query(`${structural},${priceMarkup},[class],[id],[aria-label],[aria-labelledby],[title],time,span,strong,small,p,dd,em,b,div`)) {
      if (owners.has(el) || el.matches('body,html,main,header,footer,script,style') || (el instanceof SVGElement && !el.matches('svg'))) continue;
      const name = hint(el);
      const priceCandidate = priceRow(el, name);
      if (!priceCandidate && !el.matches(structural) && !named.some(pattern => pattern.test(name)) &&
          !(el.childElementCount === 0 && el.matches('span,time,strong,small') &&
            (/[★☆⭐]|^D\s*[-−]|남은 시간/iu.test(el.textContent ?? '') ||
             (el.matches('span,small') && getComputedStyle(el).backgroundColor !== clear)))) continue;
      if (!visible(el)) continue;
      const box = boxes.get(el)!;
      if (box[2] > innerWidth * 1.5) continue;
      const oversized = box[3] > innerHeight * 1.5 || (box[2] > innerWidth * .85 && box[3] > innerHeight * .9);
      // A real table or calendar may legitimately span several viewports. Keep
      // the size guard for inferred cards, collections and page-sized wrappers.
      if (oversized && !el.matches(grid)) continue;
      const key = oversized ? matrix(el, name) : classify(el, name, box, priceCandidate);
      if (key) record(el, key, box);
    }
    return [...pieces.values()];
  }

  // Structural leads for service-specific relationships, independent of the
  // style/group inventories. Text is inspected only for shape, never returned.
  function observeDomainRegions(): DomainRegion[] {
    type Signal = DomainRegion['signals'][number];
    type Lead = { node: Element; box: Box; signals: Signal[]; count: number; basis?: DomainRegion['basis'] };
    const leads: Lead[] = [];
    const excluded = '[hidden],[inert],[aria-hidden="true" i],[contenteditable]:not([contenteditable=false]),template';
    const boxes = new WeakMap<Element, Box | null>();
    function boxOf(el: Element): Box | undefined {
      if (boxes.has(el)) return boxes.get(el) ?? undefined;
      boxes.set(el, null);
      if (renderedClosest(el, excluded) ||
          !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return;
      const box = reader.measure(el);
      if (!box || box[2] < 2 || box[3] < 2) return;
      const x = box[0] - scrollX + box[2] / 2;
      const y = box[1] - scrollY + box[3] / 2;
      if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight) {
        const hit = topElement(x,y);
        if (hit) {
          const related = containsRendered(el,hit) || containsRendered(hit,el);
          // A stretched link's pseudo-element can receive hits over its own visible
          // status text. A different layer or the link's actual box still occludes it.
          if (!related) {
            if (!el.id || !hit.getAttribute('aria-describedby')?.split(/\s+/).includes(el.id) ||
                referenceFor(hit, el.id) !== el) return;
            const rect = hit.getBoundingClientRect();
            if (x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom) return;
          }
        }
      }
      boxes.set(el, box);
      return box;
    }
    function children(el: Element) {
      return Array.from(el.children).filter(child => boxOf(child));
    }
    // A progress bar alone can describe an upload or a completion percentage.
    // Only report a form step when two visible, independent cues agree.
    function formStep() {
      let current: Element | undefined;
      for (const marker of query('[aria-current="step" i]')) {
        if (!boxOf(marker)) continue;
        if (current) return;
        current = marker;
      }
      const item = current?.closest('li,[role=listitem]');
      const list = item?.parentElement;
      if (!item || !list?.matches('ol,ul,[role=list]')) return;
      const steps = children(list).filter(el => el.matches('li,[role=listitem]'));
      const step = steps.indexOf(item)+1, total = steps.length;
      if (!step || total < 2 || total>100_000) return;
      const scope = list.closest('form,main,[role=main]') ?? list.closest('section') ?? list.parentElement;
      if (!scope) return;
      let matched = false;
      for (const bar of scope.querySelectorAll('progress[value],[role=progressbar][aria-valuenow]')) {
        const form = bar.closest('form');
        if (!form || !scope.contains(form) || !boxOf(bar)) continue;
        const native = bar instanceof HTMLProgressElement;
        if (Number(bar.getAttribute(native ? 'value' : 'aria-valuenow')) !== step ||
            Number(bar.getAttribute(native ? 'max' : 'aria-valuemax')) !== total) return;
        if (matched) return;
        matched = true;
      }
      if (matched) return {step,total};
      // Some wizards put a fraction above the active panel instead of using a
      // progress element. The heading must also match the marked list item.
      if (!(current instanceof HTMLElement)) return;
      const title=current.innerText.trim().replace(/^\d+\s*[.)·:-]?\s*/,'');
      if (!title) return;
      for (const heading of scope.querySelectorAll<HTMLElement>('h1,h2,h3,[role=heading]')) {
        if (list.contains(heading) || !boxOf(heading) || heading.innerText.trim()!==title) continue;
        let above=heading.previousElementSibling;
        while (above?.matches('hr,[role=separator],[aria-hidden=true i]') && !above.textContent?.trim())
          above=above.previousElementSibling;
        const counter=above?.lastElementChild ?? above;
        if (!(counter instanceof HTMLElement) || !boxOf(counter)) continue;
        const pair=/^(\d{1,5})\s*\/\s*(\d{1,5})$/.exec(counter.innerText.trim());
        if (!pair || Number(pair[1])!==step || Number(pair[2])!==total) continue;
        for (const field of heading.parentElement!.querySelectorAll('input:not([type=hidden]),select,textarea'))
          if (boxOf(field)) return {step,total};
      }
    }
    limit ??= formStep();
    function content(el: Element) {
      if (!boxOf(el)) return false;
      if (el.matches('p,a,button,[role=button],[role=link],input,select,textarea')) return false;
      return !!el.textContent?.trim() || el.matches('img,svg,canvas,meter,progress,[role=img]');
    }
    function quantitative(el: Element) {
      return !!el.textContent && /\p{N}/u.test(el.textContent);
    }
    function dataRow(el: Element) {
      if (!boxOf(el) || el.matches('nav,header,footer,[role=navigation]') ||
          el.querySelector('a[href],button,[role=button],[role=link],input,select,textarea')) return false;
      const cells = children(el).filter(content);
      return cells.length >= 2 && cells.length <= 5 &&
        (cells.some(quantitative) || cells.some(cell => cell.matches('data,time,output,meter,progress,dd')));
    }
    // A comparison can be written as label, left value, separator and right value,
    // without numeric data or table semantics. Keep the axis when it stacks on mobile.
    function comparisonRow(row: Element) {
      if (row.childElementCount !== 4 || row.querySelector('a,button,input,select,textarea,[role=button]')) return false;
      const [axis, left, separator, right] = row.children;
      return left.tagName === right.tagName && !!axis.textContent?.trim() &&
        !!left.textContent?.trim() && !!right.textContent?.trim() &&
        (/^[→↔⇄]$/.test(separator.textContent?.trim() ?? '') ||
         (!separator.textContent?.trim() && !!separator.querySelector('svg'))) &&
        !!boxOf(axis) && !!boxOf(left) && !!boxOf(separator) && !!boxOf(right);
    }
    // Look inside a card without treating the card's link or independent actions as a measurement.
    const duration = /^(?:\d+(?:[.,]\d+)?\s*(?:시간|분|초|hours?|hrs?|h|minutes?|mins?|min|seconds?|secs?)\s*)+$/i;
    function compactFacts(items: Element[]) {
      if (items.length < 2 || items.length > 6) return false;
      let measured = false;
      for (const item of items) {
        if (item.childElementCount !== 2 || item.matches('a,button,[role=button],[onclick]')) return false;
        const [icon, value] = item.children;
        if (!icon.matches('svg,img,[role=img]') || !value.matches('span,small,strong,time,data') ||
            value.childElementCount || !boxOf(value)) return false;
        const size = boxOf(icon);
        const text = value.textContent?.trim() ?? '';
        if (!size || size[2] > 40 || size[3] > 40 || !text || text.length > 36) return false;
        measured ||= duration.test(text);
      }
      return measured;
    }
    function clockTimes(items: Element[]) {
      if (items.length < 2 || items.length > 12) return false;
      let timed = false;
      for (const item of items) {
        if (!item.matches('span,li,div') || item.childElementCount !== 1) return false;
        const label = item.firstElementChild!;
        if (!label.matches('strong,b,em,span') || !label.textContent?.trim() || !boxOf(label)) return false;
        const value = label.nextSibling;
        if (!(value instanceof Text) || value.nextSibling ||
            (item.firstChild !== label && item.firstChild?.textContent?.trim())) return false;
        const time = value.data.trim();
        if (time === '--:--') continue;
        if (!/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(time)) return false;
        timed = true;
      }
      return timed;
    }
    function markedAction(item: Element) {
      if (!item.matches('div[onclick],li[onclick]') || item.childElementCount !== 2 ||
          item.querySelector('a,button,input,select,textarea')) return false;
      const [mark, caption] = item.children;
      const box = boxOf(mark);
      return !!box && box[2] <= 40 && box[3] <= 40 && !mark.textContent?.trim() &&
        !!boxOf(caption) && !!caption.textContent?.trim();
    }
    // A fieldset can contain several questions, date parts, hints and a submit
    // button. Keep each choice type and radio name separate, with its own labels.
    const choices = new Map<Element, Map<string, DomainRegion>>();
    const formIds = new Map<HTMLFormElement, number>();
    function addChoice(control: Element, kind: 'radio' | 'checkbox', box: Box, group?: Element | null) {
      const input = control instanceof HTMLInputElement ? control : undefined;
      const name = input?.name;
      const card = choiceCards.get(control);
      const label = card ?? input?.labels?.[0];
      if (!group) {
        if (!name || !label || !control.parentElement) return;
        const wrapper = control.parentElement;
        const single = wrapper === label ||
          (label.parentElement === wrapper && wrapper.querySelectorAll('input').length === 1);
        group = single ? wrapper.parentElement : wrapper;
        if (!group || group.matches('body,html,main,nav')) return;
      }
      const labelBox = label && boxOf(label);
      const frame = labelBox && labelBox !== box ? extendFrame([...box], labelBox) : box;
      let questions = choices.get(group);
      if (!questions) choices.set(group, questions = new Map());
      const form = input?.form;
      if (form && !formIds.has(form)) formIds.set(form, formIds.size + 1);
      const key = `${kind}:${form ? formIds.get(form) : 0}:${name ?? ''}`;
      const prior = questions.get(key);
      if (!prior) questions.set(key, { box: [...frame], signals: [card ? kind==='checkbox' ? 'cardCheckbox' : 'cardRadio' : kind], count: 1 });
      else {
        // One decorated option does not make a mixed set a group of cards.
        if (!card) prior.signals[0]=kind;
        extendFrame(prior.box, frame);
        prior.count++;
      }
    }
    function datePart(control: Element) {
      const native = control instanceof HTMLInputElement || control instanceof HTMLSelectElement;
      if (!native && !control.matches('[role=spinbutton]')) return;
      const token = native && control.autocomplete.match(/(?:^|\s)bday-(day|month|year)$/)?.[1];
      if (token) return token;
      const reference = control.getAttribute('aria-labelledby');
      for (const value of [control.getAttribute('aria-label'), reference ? referenceFor(control,reference)?.textContent : null,
          native ? control.labels?.[0]?.innerText : null, control.getAttribute('placeholder')]) {
        const label = value?.trim();
        if (!label) continue;
        if (/^(?:연도|년도|년|year|yyyy)$/i.test(label)) return 'year';
        if (/^(?:월|month|mm)$/i.test(label)) return 'month';
        if (/^(?:일|day|dd)$/i.test(label)) return 'day';
      }
    }
    // A small-screen alternative to a map may be an ordinary list with an
    // explicit total. Don't infer a map, or make every result its own question.
    function countedList(node: Element) {
      let title = node.previousElementSibling;
      if (title?.matches('p:not(:has(a,button,input))')) title = title.previousElementSibling;
      if (!(title instanceof HTMLElement) || !title.matches('h1,h2,h3,h4,h5,h6,[role=heading]')) return;
      if (!boxOf(title)) return;
      const match = /(?:\(\s*([\d,]+)\s*\)|(?:총\s*)?([\d,]+)\s*(?:개|건|곳|명|results?|items?))\s*$/i.exec(title.innerText);
      if (!match) return;
      const total = Number((match[1] ?? match[2]).replaceAll(',',''));
      if (total < 3 || total > node.childElementCount) return;
      let first: Box | undefined, last: Box | undefined, count = 0;
      for (const item of node.children) {
        if (!item.matches('li,[role=listitem]') || !boxOf(item)) continue;
        const control = item.childElementCount === 1 && item.firstElementChild;
        if (!control || !control.matches('a[href],button,[role=button],[role=link]')) return;
        const link = boxOf(control);
        if (!link || !control.textContent?.trim()) return;
        first ??= link;
        last = link;
        count++;
      }
      if (count !== total || !first || !last) return;
      const range = document.createRange();
      range.selectNodeContents(title);
      const box = reader.measure(title,range.getBoundingClientRect());
      if (box) relations.push({box,signals:['countedList'],count,targets:[first,last]});
    }
    // Keep the measured list intact, including optional or unmeasured rows.
    // Bare ordinal numbers on a ranked list are not evidence of units.
    const amountToken = /^(?:\p{N}+(?:[.,/]\d+)?|\d+\s+\d+\/\d+)\s*(kg|mg|g|ml|l|cm|mm|km|m|ft|oz|lbs?|cups?|tbsp|tsp|grams?|litres?|개|명|장|병|줄|스푼|큰술|작은술|컵)?$/iu;
    function quantities(node:Element, items:Element[], box:Box) {
      if (!node.matches('ul,ol,[role=list]') || items.length < 2 || items.length > 80) return false;
      let measured = 0, withUnit = 0;
      for (const item of items) {
        if (!item.matches('li,[role=listitem]') || item.childElementCount < 2) continue;
        const [amount, name] = item.children;
        if (!amount.matches('span,data,b,strong,small') || !name.matches('span,a[href],strong,b') ||
            amount.childElementCount || !name.textContent?.trim() || !boxOf(amount) || !boxOf(name)) continue;
        const match = amountToken.exec(amount.textContent?.trim() ?? '');
        if (!match) continue;
        measured++;
        if (match[1]) withUnit++;
      }
      if (withUnit < 2) return false;
      let target: Box | undefined;
      for (let group: Element | null = node; group; group = group.parentElement) {
        const previous = group.previousElementSibling;
        if (!previous) {
          if (group.parentElement?.firstElementChild !== group || group.parentElement.matches('main,body,article')) break;
          continue;
        }
        const choices = previous.matches('[role=radiogroup]') ? previous : previous.querySelector('[role=radiogroup]');
        if (!choices) break;
        const ref = choices.getAttribute('aria-labelledby');
        const title = choices.getAttribute('aria-label') || (ref && referenceFor(choices,ref)?.textContent);
        if (title && /^(?:units?|단위)\s*[:：]?$/i.test(title.trim())) target = boxOf(choices);
        break;
      }
      relations.push({box,signals:['quantities'],count:measured,...(target ? {targets:[target]} : {})});
      return true;
    }
    // A copy action commonly points at a selector or has a separate source
    // inside a small control group. Do not read the clipboard or export code.
    for (const action of query('button[data-clipboard-target],[role=button][data-clipboard-target],code + button,pre + button')) {
      const destination = action.getAttribute('data-clipboard-target');
      const source = destination?.startsWith('#') ? referenceFor(action, destination.slice(1)) : action.previousElementSibling;
      if (!source || source === action || source.contains(action) || !source.textContent?.trim() ||
          source.matches('input,textarea,select') || source.querySelector('input,textarea,select,[contenteditable]')) continue;
      if (!destination?.startsWith('#') && !source.matches('code,pre,[data-clipboard-target=source]')) continue;
      const name = action.getAttribute('aria-label') || action.getAttribute('title') || action.textContent;
      if (!name || !/복사|\bcopy\b/i.test(name)) continue;
      const box = boxOf(source), target = boxOf(action);
      if (box && target) relations.push({box,signals:['copy'],count:1,targets:[target]});
    }
    function moveDirection(button: Element) {
      const shortcut = button.getAttribute('aria-keyshortcuts');
      const key = shortcut?.match(/(?:^|\+|\s)Arrow(Left|Right|Up|Down)(?:\s|$)/i)?.[1];
      if (key) return key.toLowerCase();
      const label = (button.getAttribute('aria-label') || button.textContent || '').trim();
      switch (label) {
        case '위로 이동': return 'up';
        case '아래로 이동': return 'down';
        case '오른쪽으로 이동': return 'right';
        case '왼쪽으로 이동': return 'left';
        default: return /^move (up|down|left|right)$/i.exec(label)?.[1].toLowerCase();
      }
    }
    // Distinguish focus, reordering one list, and moving selected items
    // between lists. Adjacent fields or Add/Delete buttons alone prove none of these.
    for (const [list,box] of listBoxes) {
      let ordered=false;
      let panel=list.parentElement;
      for (let depth=0; panel && depth<2; depth++,panel=panel.parentElement) {
        if (panel.matches('body,main,nav,[role=navigation]')) break;
        const local=Array.from(panel.querySelectorAll('select,[role=listbox]')).filter(el=>listBoxes.has(el));
        if (local[0]!==list || local.length>2) break;
        const other=local[1];
        if (other && list.closest('form,fieldset')!==other.closest('form,fieldset')) break;
        const actions=new Map<string,Box>();
        for (const button of panel.querySelectorAll(roles.button)) {
          if (button.closest('[role=listbox]')) continue;
          const ids=button.getAttribute('aria-controls')?.trim().split(/\s+/);
          if (ids && !ids.some(id=>local.some(item=>referenceFor(button,id)===item))) continue;
          const direction=moveDirection(button);
          if (!direction) continue;
          const target=boxOf(button);
          if (target) actions.set(direction,target);
        }
        const up=actions.get('up'),down=actions.get('down');
        if (!other && !ordered && up && down) {
          relations.push({box,signals:['listOrder'],count:1,targets:[up,down]});
          ordered=true;
        }
        const left=actions.get('left'),right=actions.get('right');
        if (other && left && right) {
          relations.push({box:right,signals:['listMove'],count:2,targets:[left,box,listBoxes.get(other)!]});
          break;
        }
        if (panel.matches('form,fieldset,section,[role=dialog]')) break;
      }
    }
    // A search field somewhere on a page with a table isn't a calculator.
    // Require an explicit calculation action and fields in the same form.
    for (const form of query('form:not([role=search]),[role=form]')) {
      if (renderedClosest(form,'nav,[role=navigation],[role=search]')) continue;
      for (const button of form.querySelectorAll(roles.button)) {
        if (button.closest('form,[role=form]') !== form) continue;
        const label = button.ariaLabel || (button instanceof HTMLInputElement
          ? button.alt || (button.type==='submit' || button.type==='button' ? button.value : '')
          : button instanceof HTMLElement ? button.innerText : button.textContent);
        if (!label || !/^(?:다시\s*)?계산(?:하기)?$|^(?:re)?calculate\b/i.test(label.trim())) continue;
        const box = boxOf(button);
        if (!box) continue;
        let first:Box|undefined, last:Box|undefined, count=0;
        for (const input of form.querySelectorAll('select,textarea,input:not([type=hidden],[type=submit],[type=reset],[type=button],[type=image])')) {
          if (input.matches('[readonly],:disabled') || input.closest('form,[role=form]') !== form) continue;
          const rect = boxOf(input);
          if (!rect) continue;
          first ??= rect;
          last = rect;
          count++;
        }
        if (first && last) relations.push({ box, signals:['calculate'], count, targets:count>1?[first,last]:[first] });
        break;
      }
    }
    // Numeric live results can sit just outside their form. Proximity warrants
    // checking the relationship, not asserting that any control caused a change.
    for (const output of query('[aria-live=polite],[aria-live=assertive],output:not([for]),[role=status]')) {
      if (output.closest('form,nav,[role=navigation]') || output.querySelector('input,button,a,textarea,select')) continue;
      const value = output.textContent?.trim();
      if (!value || value.length>48 || !/\d/.test(value)) continue;
      const target = boxOf(output);
      if (!target) continue;
      let form: Element | null = null;
      for (let block: Element | null=output; block && !block.matches('body,main'); block=block.parentElement) {
        if (block.previousElementSibling) {
          if (block.previousElementSibling.matches('form')) form=block.previousElementSibling;
          break;
        }
      }
      if (!form) continue;
      const box = boxOf(form);
      if (!box || box[2]*box[3] > innerWidth*innerHeight) continue;
      let count = 0;
      for (const control of form.querySelectorAll('select,input:not([readonly],[type=hidden],[type=button],[type=submit],[type=reset]),[role=slider]'))
        if (boxOf(control)) count++;
      if (count>=2) relations.push({box,signals:['liveResult'],targets:[target],count});
    }
    // Inline audio and its text may share a wrapper with unrelated badges or scores.
    // Measure the text run itself; never export the label, media URL or handler.
    for (const action of query('span > :is(a[href],button,[role=button],[role=link])')) {
      const label = action.previousSibling;
      if (!(label instanceof Text) || !/[\p{L}\p{N}]/u.test(label.data) || label.data.trim().length > 50) continue;
      const name = action.getAttribute('aria-label') || action.getAttribute('title') || action.textContent;
      if (!name || !/듣기|발음 재생|\b(?:listen|play audio|play sound|hear pronunciation)\b/i.test(name)) continue;
      const target = boxOf(action);
      if (!target || renderedClosest(action, 'nav,[role=navigation]')) continue;
      const range = document.createRange();
      range.selectNodeContents(label);
      const box = reader.measure(action.parentElement!, range.getBoundingClientRect());
      if (!box) continue;
      extendFrame(box, target);
      const suffix = action.nextSibling;
      if (suffix instanceof Text && /^[)\]】）]+$/.test(suffix.data.trim())) {
        range.selectNodeContents(suffix);
        const end = reader.measure(action.parentElement!, range.getBoundingClientRect());
        if (end) extendFrame(box, end);
      }
      relations.push({ box, targets: [target], signals: ['audio'], count: 1 });
    }
    // Use explicit relationships, not the nearest arbitrary container. Never serialize
    // field values, text, DOM IDs or the contents of collapsed panels.
    const outputs = new Map<Element, Set<Element>>();
    for (const output of query<HTMLOutputElement>('output[for]')) {
      for (const id of output.htmlFor) {
        const input = referenceFor(output, id);
        if (!input || !boxOf(output)) continue;
        let set = outputs.get(input);
        if (!set) outputs.set(input, set = new Set());
        set.add(output);
      }
    }
    function sliderBounds(control: Element) {
      const native = control instanceof HTMLInputElement && control.type === 'range';
      const min = native ? control.min || '0' : control.getAttribute('aria-valuemin');
      const max = native ? control.max || '100' : control.getAttribute('aria-valuemax');
      const value = native ? control.value : control.getAttribute('aria-valuenow');
      if (!min?.trim() || !max?.trim() || !value?.trim()) return;
      const low = Number(min), high = Number(max), now = Number(value);
      if (Number.isFinite(low) && Number.isFinite(high) && low <= now && now <= high) return { low, high, now };
    }
    const tracks = new Map<Element, { control: Element; box: Box }[]>();
    const fields = new Map<Element, { box: Box; count: number; parts: Set<string>; explicit: boolean }>();
    function sliderScale(control: Element, box: Box) {
      if (!control.hasAttribute('aria-valuetext')) return;
      const bounds = sliderBounds(control);
      if (!bounds || bounds.high-bounds.low > 100) return;
      const ticks = control.querySelectorAll('text,span,li');
      let first = 0, last = 0, count = 0;
      for (const tick of ticks) {
        const label = tick.textContent?.trim();
        if (tick.childElementCount || !label || !/^\d{1,3}$/.test(label) ||
            !tick.checkVisibility({ checkOpacity:true, checkVisibilityCSS:true }) || !reader.measure(tick)) continue;
        const value = Number(label);
        if (count && value !== last+1) return;
        if (!count) first = value;
        last = value;
        count++;
      }
      // Some scales reserve the lowest machine value for an unanswered question.
      if (count >= 3 && last === bounds.high && (first === bounds.low || first === bounds.low+1))
        relations.push({ box, signals:['scale'], count });
    }
    for (const control of query('input:not([type=hidden]),textarea,select,[role=slider],[role=spinbutton],[role=radio],[role=checkbox],[aria-controls],:is(a[href],button,[role=button],[role=link])[aria-describedby]')) {
      if (renderedClosest(control, excluded + ',nav,[role=navigation]')) continue;
      const kind = control.matches(roles.radio) ? 'radio' : control.matches(roles.checkbox) ? 'checkbox' : 'fields';
      let box = boxOf(control);
      // Styled choices can hide the native glyph while keeping a visible clickable label.
      if (!box && kind !== 'fields') {
        const label = choiceLabel(control);
        if (label) box = geometry?.proxies.get(control) ?? boxOf(label);
      }
      if (!box) continue;
      if (control.matches(roles.slider) && control.parentElement) {
        sliderScale(control, box);
        const track = control.parentElement;
        const handles = tracks.get(track);
        if (handles) handles.push({ control, box });
        else tracks.set(track, [{ control, box }]);
      } else if (kind !== 'fields') {
        if (!control.matches('[role=switch]'))
          addChoice(control, kind, box, renderedClosest(control, 'fieldset,[role=group],[role=radiogroup]'));
      } else if (control.matches('textarea:not([readonly]),select,[role=spinbutton]:not([aria-readonly=true]),input:not([readonly],[type=submit],[type=reset],[type=button],[type=image])')) {
        box = reader.proxies.get(control) ?? box;
        const group = renderedClosest(control, 'fieldset,[role=group]');
        const part = datePart(control);
        const owner = group ?? (part && control.parentElement);
        if (owner) {
          let row = fields.get(owner);
          if (!row) fields.set(owner, row = { box:[...box], count:0, parts:new Set(), explicit:!!group });
          else extendFrame(row.box, box);
          row.count++;
          if (part) row.parts.add(part);
        }
      }
      const signals: Signal[] = [];
      let targets = outputs.get(control);
      if ((control instanceof HTMLTextAreaElement || control instanceof HTMLInputElement) && control.maxLength > 0) {
        for (const label of control.labels ?? []) {
          for (const part of label.querySelectorAll('span,small,output')) {
            if (part.childElementCount) continue;
            const count = /^\s*\d+\s*\/\s*(\d+)\s*$/.exec(part.textContent ?? '');
            if (count && Number(count[1]) === control.maxLength && boxOf(part)) (targets ??= new Set()).add(part);
          }
        }
      }
      if (targets) signals.push('linked');
      for (const attr of ['aria-controls', 'aria-describedby']) {
        const ids = control.getAttribute(attr);
        if (!ids) continue;
        for (const id of ids.split(/\s+/)) {
          const target = id && referenceFor(control, id);
          if (!target || target === control) continue;
          const visible = boxOf(target);
          if (!visible && attr === 'aria-describedby') continue;
          const signal = attr === 'aria-describedby' ? 'description'
            : visible && target.matches('output,[role=status],meter,progress') ? 'linked' : 'controls';
          if (!signals.includes(signal)) signals.push(signal);
          if (visible) (targets ??= new Set()).add(target);
        }
      }
      if (signals.length) {
        const relation: DomainRegion = { box, signals, count: 1 };
        if (targets) relation.targets = Array.from(targets, target => boxOf(target)!);
        relations.push(relation);
      }
    }
    for (const [track, handles] of tracks) {
      // A visible read-only tuple that repeats every sibling value is a lead,
      // not proof that an edit will update it. Keep the actual values local.
      if (handles.length >= 2 && handles.length <= 6 && track.matches('[role=group],fieldset')) {
        const readings = handles.map(h => sliderBounds(h.control)?.now);
        for (const output of track.querySelectorAll('input[readonly],output')) {
          if (output.hasAttribute('for') || output.closest('[role=group],fieldset') !== track) continue;
          const tuple = output instanceof HTMLInputElement ? output.value : output.textContent;
          if (!tuple || tuple.length > 120 || !/^-?\d+(\.\d+)?(?:\s*,\s*-?\d+(\.\d+)?)+$/.test(tuple.trim())) continue;
          const values = tuple.trim().split(',');
          if (values.length !== readings.length || !values.every((value,i) => Number(value) === readings[i])) continue;
          const target = boxOf(output);
          if (!target) continue;
          let frame: Box | undefined;
          for (const handle of handles) frame = extendFrame(frame, handle.box);
          relations.push({ box:frame!, signals:['linked'], count:handles.length, targets:[target] });
        }
      }
      if (handles.length !== 2) continue;
      const [first, second] = handles;
      const a = sliderBounds(first.control), b = sliderBounds(second.control);
      if (!a || !b) continue;
      if (!(a.now === b.low && b.now === a.high || b.now === a.low && a.now === b.high)) continue;
      // At both extremes the bounds coincide with two independent sliders.
      // Only a shared rail provides additional evidence in that case.
      const svg = track instanceof SVGSVGElement;
      if (a.low === b.low && a.high === b.high &&
          !(svg && track.querySelector(':scope > :is(line,rect,path):not([role=slider])'))) continue;
      // A static match is only a hint. Verify both ends after an actual key press.
      const box = svg ? boxOf(track) : extendFrame([...first.box], second.box);
      if (box) relations.push({ box, signals: ['bounds'], count: 2 });
    }
    for (const { box, count, parts, explicit } of fields.values()) {
      if (count < 2) continue;
      const date = parts.size === count && parts.has('month');
      if (explicit || date) relations.push({ box, signals: [date ? 'dateParts' : 'fields'], count });
    }
    // Independently named checkboxes can share a selection count. Require
    // both displayed numbers to match the live controls, not just a nearby
    // paragraph or a common parent. The threshold policy stays on the page.
    function choiceCount(group:Element,bucket:Map<string,DomainRegion>):DomainRegion|undefined {
      const result=group.nextElementSibling;
      if (!(result instanceof HTMLElement) ||
          !result.matches('output:not([for]),[role=status],[aria-live=polite],[aria-live=assertive]') ||
          !group.matches('fieldset:has(>legend),[role=group]:is([aria-label],[aria-labelledby])') ||
          result.querySelector('button,input,textarea,select,a[href]')) return;
      const target=boxOf(result);
      if (!target) return;
      const text=result.innerText.trim();
      const fraction=/^(\d+)\s*(?:\/|of)\s*(\d+)(?=\s|개|건|명|$)/i.exec(text);
      const numbers=fraction ?? /^(\d+)\s*개\s*중\s*(\d+)\s*개/.exec(text);
      if (!numbers) return;
      const total=Number(numbers[fraction?2:1]);
      const selected=Number(numbers[fraction?1:2]);
      if (total<2) return;
      let frame:Box|undefined, count=0;
      for (const relation of bucket.values()) {
        if (relation.signals[0]!=='checkbox' && relation.signals[0]!=='cardCheckbox') return;
        frame=extendFrame(frame,relation.box);
        count+=relation.count;
      }
      if (!frame || count!==total) return;
      const controls=group.querySelectorAll(roles.checkbox);
      if (controls.length!==count) return;
      let checked=0;
      let owner:HTMLFormElement|null|undefined;
      for (const control of controls) {
        if (control instanceof HTMLInputElement) {
          if (control.indeterminate || owner!==undefined && control.form!==owner) return;
          owner=control.form;
          if (control.checked) checked++;
        } else {
          if (!control.matches('[aria-checked=true],[aria-checked=false]')) return;
          if (control.matches('[aria-checked=true]')) checked++;
        }
      }
      if (checked===selected) return {box:frame,signals:['choiceResult'],count,targets:[target],basis:'checkboxCount'};
    }
    for (const [group,bucket] of choices) {
      const counted=choiceCount(group,bucket);
      if (counted) relations.push(counted);
      else for (const relation of bucket.values()) if (relation.count>=2) relations.push(relation);
    }
    // Include a day as context only when the cell itself is the smallest
    // read-only container and encloses the entire observed relationship.
    function dateContext(element: Element, box: Box, target?: Box) {
      if (!geometry) return;
      const cell = element.closest('td,[role=gridcell]');
      const table = cell?.closest(grid);
      if (!cell || !table || !calendars.has(table) ||
          cell.matches('[onclick],[tabindex]') ||
          cell.querySelector(`${controlSelector},input,select,textarea,[contenteditable],iframe,form,dialog,${grid}`)) return;
      const frame = boxOf(cell);
      if (!frame || frame[2] > innerWidth || frame[3] > innerHeight) return;
      const [x, y, w, h] = frame;
      const contains = ([left,top,width,height]: Box) => x <= left && y <= top && x+w >= left+width && y+h >= top+height;
      if (contains(box) && (!target || contains(target))) return frame;
    }
    // A graphic may represent a bucket, not the exact reading. Require a
    // visible value repeated in its accessible text, not just a suggestive filename.
    const measurement = /\p{L}\D{0,28}(?:\d+[.,]\d+|\d+(?:[.,]\d+)?\s*(?:%|°[CF]?|℃|㎜|mm|kg|km|cm|m\/s))$/iu;
    const direction = /\b(?:up|down|rising|falling|increase|decrease|upward|downward)\b|상승|하락|증가|감소/i;
    const reading = /^[+−-]?\d+(?:[.,]\d+)?\s*(%|°[CF]?|℃|mm|cm|m|km|ft|kg|m\/s|원|점)$/i;
    function directionalValue(graphic: Element, parent: Element) {
      if (parent.childElementCount !== 2) return;
      const value = graphic.nextElementSibling ?? graphic.previousElementSibling!;
      const match = reading.exec(value.textContent?.trim() ?? '');
      if (!match || value.childElementCount || !boxOf(value)) return;
      const box = boxOf(parent);
      if (!box || box[2] > 250 || box[3] > 160) return;
      // Where the current value is overlaid between two labelled readings,
      // capture the endpoints separately rather than the entire background.
      const targets: Box[] = [];
      for (let pin: Element | null = parent; pin?.parentElement; pin = pin.parentElement) {
        if (getComputedStyle(pin).position !== 'absolute') continue;
        if (pin.parentElement.childElementCount > 8) break;
        for (const peer of pin.parentElement.children) {
          if (peer === pin || getComputedStyle(peer).position !== 'absolute') continue;
          const point = boxOf(peer);
          if (!point || point[2] > 250 || point[3] > 160) continue;
          if (Array.from(peer.children).some(el => !el.childElementCount &&
              reading.exec(el.textContent?.trim() ?? '')?.[1] === match[1] && boxOf(el))) targets.push(point);
        }
        break;
      }
      targets.sort((a,b)=>a[1]-b[1]);
      const bracketed = targets.length===2 && targets[0][1]+targets[0][3] <= box[1] && targets[1][1] >= box[1]+box[3];
      relations.push({box,signals:['direction'],count:1,...(bracketed ? {targets} : {})});
    }
    for (const graphic of query('img[alt],svg[aria-label],[role=img][aria-label]')) {
      const parent = graphic.parentElement;
      if (!parent || parent.childElementCount > 6 ||
          renderedClosest(graphic, 'nav,header,footer,a,button,[role=navigation],[role=button],[role=link]')) continue;
      const label = (graphic.getAttribute('aria-label') || graphic.getAttribute('alt'))?.replace(/\s+/g, ' ');
      if (!label) continue;
      const directional = direction.test(label);
      if (!directional && !/\d/.test(label)) continue;
      const box = boxOf(graphic);
      if (!box || box[2] > 128 || box[3] > 128) continue;
      if (directional) directionalValue(graphic,parent);
      if (!/\d/.test(label)) continue;
      for (const value of parent.children) {
        if (value === graphic || value.childElementCount || !value.matches('span,small,strong,b,em,data,output,dd')) continue;
        const text = value.textContent?.trim().replace(/\s+/g, ' ');
        if (!text || text.length > 48 || !measurement.test(text)) continue;
        const start = label.indexOf(text);
        if (start < 0 || /[\d.,]/.test(label.charAt(start + text.length))) continue;
        const target = boxOf(value);
        if (target) {
          const dayCell = dateContext(graphic, box, target);
          relations.push({ box, signals: ['graphicValue'], targets: [target], count: 1, ...(dayCell ? { dayCell } : {}) });
        }
      }
    }
    // Dates in prose, publication timestamps and a pair of unrelated dates are not an interval.
    const dateRange = /^\d{4}[./-](?:0?[1-9]|1[0-2])[./-](?:0?[1-9]|[12]\d|3[01])\.?\s*(?:[~～–—]|to)\s*(?:\d{4}[./-])?(?:0?[1-9]|1[0-2])[./-](?:0?[1-9]|[12]\d|3[01])\.?$/i;
    const dayMonth = /^(?:0?[1-9]|[12]\d|3[01])\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{4}$/i;
    for (const el of query<HTMLElement>('span,time,small,dd,p')) {
      if (el.childElementCount && el.localName !== 'time') continue;
      const text = el.textContent?.trim();
      if (!text || text.length > 180 || !/[~～–—]|\bto\b/i.test(text) ||
          renderedClosest(el, 'nav,header,footer,[role=navigation],button,[role=button]')) continue;
      // datetime commonly describes the start only. Inspect visible year spans on both ends.
      const visible = el.childElementCount ? el.innerText.trim().replace(/\s+/g, ' ') : text;
      if (!dateRange.test(visible)) {
        if (el.localName !== 'time') continue;
        const ends = visible.split(/\s*(?:[~～–—]|\bto\b)\s*/i);
        if (ends.length !== 2 || !ends.every(value => dayMonth.test(value))) continue;
      }
      const box = boxOf(el);
      if (box) relations.push({ box, signals: ['dateRange'], count: 1 });
    }
    // A colored table cell can also be row striping. Require repeated,
    // independently matching printed codes before flagging any discrepancy.
    function paintedChip(cell:Element) {
      if (cell.childElementCount || cell.textContent?.trim() || !boxOf(cell) ||
          !cell.matches('td,th,[role=cell],[role=rowheader],span,i,b,div')) return;
      const css=getComputedStyle(cell);
      if (css.backgroundImage!=='none' || css.opacity!=='1' || css.filter!=='none') return;
      const rgb=/^rgb\((\d+), (\d+), (\d+)\)$/.exec(css.backgroundColor);
      if (rgb) return Number(rgb[1])*65536+Number(rgb[2])*256+Number(rgb[3]);
    }
    function colorRows(rows:Element[][]) {
      if (rows.length<3 || matchMedia('(forced-colors: active)').matches) return false;
      const samples=new Map<number,{name:string;box:Box}>();
      let pair:Box[]|undefined, first:Box|undefined, last:Box|undefined;
      let chipColumn=-1, codeColumn=-1, count=0;
      const differences:DomainRegion[]=[];
      for (const row of rows) {
        const cell=row.find(c=>c.textContent?.trimStart().startsWith('#'));
        if (!(cell instanceof HTMLElement)) continue;
        const code=/^#([a-f\d]{6}|[a-f\d]{3})(?:\s*\([^#()]*\))?$/i.exec(cell.innerText.trim());
        if (!code) continue;
        const value=parseInt(code[1].length===3 ? code[1].replace(/./g,'$&$&') : code[1],16);
        let color:number|undefined, column=-1, name='';
        for (const [i,part] of row.entries()) {
          if (part===cell) continue;
          if (!name && part instanceof HTMLElement) name=part.innerText.trim();
          let paint=paintedChip(part);
          for (const child of part.children) {
            if (paint!==undefined) break;
            paint=paintedChip(child);
          }
          if (paint===undefined) continue;
          // Multiple competing samples make the mapping ambiguous.
          if (color!==undefined && color!==paint) { color=undefined; break; }
          color=paint;
          column=i;
        }
        if (color===undefined || !name) continue;
        if (chipColumn<0) {
          chipColumn=column;
          codeColumn=row.indexOf(cell);
        } else if (column!==chipColumn || row[codeColumn]!==cell) continue;
        const box=boxOf(cell.parentElement!)!;
        if (color!==value) {
          differences.push({box,count:1,signals:['colorDifference'],...(geometry?{swatchRGB:color}:{})});
          continue;
        }
        const prior=samples.get(color);
        if (!prior) samples.set(color,{name,box});
        else if (!pair && name!==prior.name) pair=[prior.box,box];
        first??=box;
        last=box;
        count++;
      }
      if (!first || !last || samples.size<2) return false;
      for (const difference of differences) relations.push(difference);
      // Prefer a pair with the same color under two names: equal paint
      // doesn't imply equal purpose, even within one palette.
      relations.push({box:pair?.[0]??first,signals:['colorKey'],count,targets:[pair?.[1]??last]});
      return true;
    }
    function symbolRows(rows:Element[][]) {
      let count=0, most=0, first:Box|undefined, example:Box|undefined;
      for (const row of rows) {
        if (row.length!==2 || !row[0].textContent?.trim()) continue;
        const series=row[1];
        if (series.childElementCount<2) continue;
        let previous=-1, size=0;
        for (const mark of series.children) {
          if (!mark.matches('img,svg,[role=img]') ||
              !(mark.getAttribute('title') || mark.getAttribute('alt') || mark.getAttribute('aria-label'))?.trim() ||
              (mark instanceof HTMLImageElement && !mark.naturalWidth) || !boxOf(mark)) break;
          const prefix=mark.previousSibling;
          if (!(prefix instanceof Text)) break;
          const ordinal=/^\s*[,;]?\s*(\d{1,4})\s*[:：]\s*$/.exec(prefix.data);
          if (!ordinal || Number(ordinal[1])<=previous) break;
          previous=Number(ordinal[1]);
          size++;
        }
        if (size!==series.childElementCount) continue;
        const box=boxOf(series.parentElement!)!;
        if (!first) first=box;
        else if (size>most) { most=size; example=box; }
        count+=size;
      }
      if (!first || !example) return false;
      relations.push({box:first,signals:['symbolSeries'],count,targets:[example]});
      return true;
    }
    function sortHeader(headers:Element[][],table:Element) {
      // Prefer an active sort at any header level to an unsorted column.
      let fallback:Box|undefined;
      for (const row of headers) for (const cell of row) {
        if (!cell.matches('th:not([scope=row i],[scope=rowgroup i],[role=rowheader]),[role=columnheader]')) continue;
        const active=cell.matches('[aria-sort=ascending i],[aria-sort=descending i],[aria-sort=other i]');
        if (!active && (fallback || !cell.matches('[aria-sort=none i],[data-sortable]:not([data-sortable=false i])'))) continue;
        for (const action of cell.querySelectorAll('button,[role=button]')) {
          if (action.closest(grid)!==table || action.matches(':disabled,[aria-disabled=true i]') || !boxOf(action)) continue;
          if (active) return boxOf(cell);
          fallback=boxOf(cell);
          break;
        }
      }
      return fallback;
    }
    for (const node of query(`dl,${grid},ol,ul,[role=list],section,article,fieldset,figure,[role=group],div`)) {
      if (node.matches('nav,header,footer,[role=navigation],body,html,main') ||
          renderedClosest(node, 'nav,header,footer,[role=navigation]')) continue;
      const box = boxOf(node);
      if (!box || box[2] > innerWidth * 1.5) continue;
      if (node.matches('ul,ol,[role=list]') && node.childElementCount >= 3) countedList(node);
      if (node.matches(grid)) {
        if (calendars.has(node) || node.matches('[role=none],[role=presentation]')) continue;
        // Own rows only: nested tables and hidden row groups must not make a layout table a matrix.
        const cells = Array.from(node.querySelectorAll(gridRows)).filter(boxOf)
          .map(row => Array.from(row.querySelectorAll(gridCells)).filter(boxOf))
          .filter(row => !mergedHeading(row));
        if (node.textContent?.includes('#') && colorRows(cells) ||
            node.querySelector('img[title],img[alt],svg[aria-label],[role=img]') && symbolRows(cells)) continue;
        if (cells.length<2) continue;
        const headers:Element[][]=[];
        // Compact the local rows in place so sorting always samples data, not
        // a repeated group heading between the first two visible records.
        let count=0;
        for (const row of cells) {
          if (columnHeaderRow(row)) headers.push(row);
          else cells[count++]=row;
        }
        cells.length=count;
        if (count && cells.every(row=>row.length>=2) &&
            (headers.length || cells.some(row => row.some(cell => cell.matches('th,[role=rowheader]'))) ||
              cells.every(row => row.length === cells[0].length) && cells.some(row => row.some(quantitative)))) {
          const sort = count>=2 && headers.length && sortHeader(headers,node);
          if (sort) {
            const first=boxOf(cells[0][0].parentElement!),second=boxOf(cells[1][0].parentElement!);
            if (first && second) {
              relations.push({box:sort,signals:['sortOrder'],count,targets:[first,second]});
              continue;
            }
          }
          leads.push({ node, box, signals: ['matrix'], count });
        }
        continue;
      }
      const direct = children(node);
      if (quantities(node,direct,box)) continue;
      if (direct.length >= 2 && direct.every(comparisonRow)) {
        const basis = !node.closest(grid) && !node.querySelector(grid) ? 'comparisonRows' : undefined;
        leads.push({ node, box, signals: ['matrix'], count: direct.length, basis });
        continue;
      }
      if (box[3] > innerHeight * 1.5 || (box[2] > innerWidth * .85 && box[3] > innerHeight * .9)) continue;
      if (direct.length >= 2 && direct.every(markedAction)) {
        const next = node.nextElementSibling;
        const target = next?.matches('p,output,[role=status]') && boxOf(next);
        if (target) {
          // A click handler with a square beside its text is not a checkbox.
          // Don't infer keyboard behavior from the handler name or its code.
          const plain = !node.closest('[aria-activedescendant],[tabindex],[role=listbox]') &&
            !node.querySelector('[role],[tabindex],[contenteditable],summary,iframe,audio[controls],video[controls]') &&
            direct.every(row => row instanceof HTMLElement && row.tabIndex < 0 && !row.shadowRoot);
          relations.push({ box, signals: ['choiceResult'], targets: [target], count: direct.length,
            ...(plain ? {basis:'clickRows'} : {}) });
          continue;
        }
      }
      const signals: Signal[] = [];
      let count = 0;
      if (clockTimes(direct)) {
        signals.push('clockTimes');
        count = direct.length;
      } else if (compactFacts(direct)) {
        signals.push('paired');
        count = direct.length;
      } else if (node.matches('dl')) {
        const terms = direct.filter(el => el.matches('dt'));
        const values = direct.filter(el => el.matches('dd'));
        const wrapped = direct.filter(el => el.querySelector(':scope > dt') && el.querySelector(':scope > dd'));
        if ((terms.length && terms.length === values.length && terms.every(content) && values.every(content)) ||
            wrapped.length >= 2) {
          signals.push('paired');
          count = Math.max(terms.length, wrapped.length);
        }
      } else {
        const pairs = direct.filter(dataRow);
        if (pairs.length >= 2) {
          signals.push('paired');
          count = pairs.length;
        }
        if (pairs.length >= 3) signals.push('sequence');
        // A legend has repeated visible swatches and labels; a bare list of
        // links, colored buttons, or prose does not constitute a scale.
        const legend = direct.filter(item => {
          if (item.matches('a,button,[role=button],[onclick]') ||
              item.querySelector('a,button,input,select,h1,h2,h3,h4,h5,h6,[role=heading]')) return false;
          const parts = children(item);
          return parts.some(part => {
            if (part.textContent?.trim()) return false;
            return part.matches('svg,canvas,[role=img]') ||
              (!part.childElementCount && !part.matches('img,picture,video') &&
               getComputedStyle(part).backgroundColor !== 'rgba(0, 0, 0, 0)');
          }) && parts.some(part => !!part.textContent?.trim());
        });
        if (legend.length >= 3) {
          signals.push('scale');
          count = Math.max(count, legend.length);
        }
      }
      // Preserve otherwise unnamed nested data structures without pretending
      // to know their business meaning. Require data-bearing markup.
      if (!signals.length && direct.length >= 2 &&
          direct.some(child => child.querySelector('data,time,output,meter,progress')) &&
          direct.filter(content).length >= 2 &&
          !node.querySelector('nav,[role=navigation]')) {
        signals.push('unclassified');
        count = direct.length;
      }
      if (signals.length) leads.push({ node, box, signals, count });
    }
    // Keep nested responsibilities. Only suppress a wrapper repeating its child's signals.
    const descendants = new WeakMap<Element, Set<Signal>>();
    const selected: DomainRegion[] = [];
    for (let i = leads.length - 1; i >= 0; i--) {
      const { node, box, signals, count, basis } = leads[i];
      const nested = descendants.get(node);
      if (nested && signals.every(signal => nested.has(signal) || signal === 'unclassified')) continue;
      const dayCell = signals.includes('clockTimes') || signals.includes('paired') ? dateContext(node, box) : undefined;
      selected.push({ box, signals, count, ...(basis ? {basis} : {}), ...(dayCell ? { dayCell } : {}) });
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        let seen = descendants.get(parent);
        if (!seen) descendants.set(parent, seen = new Set());
        for (const signal of signals) seen.add(signal);
      }
    }
    selected.reverse();
    for (const relation of relations) selected.push(relation);
    return selected;
  }
  const domainRegions = observeDomainRegions();
  for (const action of actionRegions) domainRegions.push(action);
  return {
    schema: 'screen-styles/1',
    viewport: [innerWidth, innerHeight],
    variants,
    groups: [...groups.values()],
    ...(pieces.length ? { pieces } : {}),
    ...(domainRegions.length ? { domainRegions } : {}),
    ...(limit ? { surfaceLimits:[limit] } : {}),
    ...(transitions ? { transitionTargets:transitions(surface?.node) } : {}),
  };
}
