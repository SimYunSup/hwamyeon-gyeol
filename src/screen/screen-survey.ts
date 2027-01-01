import { chromium } from 'playwright';
import type { ScreenSurvey, Snapshot, SurfaceLimit } from './observe-screen.ts';
import type { ProbeTask } from './input-checks.ts';
import { captureViewport } from './capture-screen.ts';
import { readLinkedScreen } from './read-linked-screen.ts';
import { screenCollection } from './screen-system.ts';

type Visit = ScreenSurvey['pages'][number];
type Options = {
  scope?: ScreenSurvey['scope'];
  routes?: string[];
  states?: { name: string; snapshot: Snapshot }[];
  maxScreens?: number;
  channel?: string;
  labels?: boolean;
  hideAds?: boolean;
  probeInputs?: boolean;
  tasks?: ProbeTask[];
  viewport?: string;
  report?: (visit: Visit, limit?: SurfaceLimit | null) => void;
};

// Keep product views (?tab=..., #/...) distinct, but not scroll targets or attribution tags.
function normalize(url: URL) {
  if (!/^#!?\//.test(url.hash)) url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.*|fbclid|gclid|_gl)$/i.test(key)) url.searchParams.delete(key);
  }
  return url;
}

function routePath(url: URL) {
  const path = url.pathname + url.hash.replace(/^#!?/, '').split('?', 1)[0];
  try {
    return decodeURIComponent(path);
  } catch {
    return '';
  }
}

const privatePath = /@|(?:^|\/)(?:tokens?|sessions?|magic[-_]?link|reset[-_]?password|verify|invite|callback)(?:[\/;=]|$)|(?:^|\/)[\w-]{32,}(?:\/|$)|01[016789][- ]?\d{3,4}[- ]?\d{4}|[?&;=]/i;
function label(url: URL) {
  const path = routePath(url);
  if (!path || privatePath.test(path)) return '비공개 경로';
  const [hash, query] = url.hash.split('?', 2);
  return url.pathname + (url.search ? '?…' : '') + hash + (query ? '?…' : '');
}

// Only navigate to documents. Never expand route placeholders, replay actions
// or carry one-time auth links from the product into an automated visit.
function exclusion(url: URL) {
  const hashQuery = url.hash.split('?').slice(1).join('?');
  const path = routePath(url);
  if (!path || privatePath.test(path) || url.username || url.password) return '개인정보 또는 인증 정보가 의심되는 주소';
  if (/(?:^|\/)[:*{\[]/i.test(path)) return '실제 예시 주소가 필요한 경로';
  if (/\.(?:pdf|zip|gz|xlsx?|docx?|pptx?|hwpx?|csv|json|xml|png|webp|jpe?g|gif|svg|mp[34]|webm|exe|dmg)$/i.test(path))
    return '화면이 아닌 파일';
  const command = /(?:^|[\/._-])(?:log[-_]?out|sign[-_]?out|delete|remove|unsubscribe|revoke|destroy|reset[-_]?password|activate|confirm|submit|checkout|pay|purchase|subscribe|add[-_]?to[-_]?cart)(?:$|[\/._-])/i;
  if (command.test(path)) return '상태를 바꿀 수 있는 링크';
  for (const params of hashQuery ? [url.searchParams, new URLSearchParams(hashQuery)] : [url.searchParams]) {
    for (const [key, value] of params) {
      if (/(?:token|password|session|signature|nonce|secret|api[-_]?key|email|phone|^code$|^auth$|^otp$|^sid$)/i.test(key) ||
          /@|01[016789][- ]?\d{3,4}[- ]?\d{4}/.test(value))
        return '인증 정보가 있는 주소';
      if (command.test(key) || (/^(action|cmd|do|op|mode)$/i.test(key) && command.test(value)))
        return '상태를 바꿀 수 있는 링크';
    }
  }
}

export async function surveyScreens(seeds: string[], options: Options = {}): Promise<Snapshot> {
  if (options.tasks && (options.scope === 'site' || options.routes?.length || options.states?.length))
    throw Error('동작 검사는 지정한 주소에서만 실행할 수 있습니다.');
  const scope = options.scope ?? (options.tasks ? 'listed' : 'site');
  const viewport = captureViewport(options.viewport);
  const root = URL.parse(seeds[0]);
  if (!root || !['http:', 'https:'].includes(root.protocol)) throw Error('HTTP 또는 HTTPS 시작 주소가 필요합니다.');
  const { origin, href: base } = root;
  for (const {name,snapshot} of options.states ?? []) {
    if (!name.trim() || /[?@\x00-\x1f\x7f]|01[016789][- ]?\d{3,4}[- ]?\d{4}/.test(name))
      throw Error('수동 상태에는 URL이나 개인정보 대신 상태 이름을 지정하세요.');
    if (snapshot.viewport?.[0] !== viewport.width || snapshot.viewport[1] !== viewport.height)
      throw Error('수동 상태와 같은 뷰포트로 수집하세요. --viewport로 크기를 지정할 수 있습니다.');
  }
  const queue = new Map<string, number | undefined>();
  function enqueue(raw: string, from?: number, route = false) {
    const url = URL.parse(raw, route ? base : undefined);
    if (!url || url.origin !== origin || !['http:', 'https:'].includes(url.protocol)) {
      if (from === undefined) throw Error('사이트별로 검토를 따로 실행하세요. 같은 출처의 주소만 지정할 수 있습니다.');
      return;
    }
    const key = normalize(url).href;
    if (!queue.has(key)) queue.set(key, from);
    else if (from === undefined && !route) throw Error('같은 URL을 중복 지정할 수 없습니다.');
  }
  for (const seed of seeds) enqueue(seed);
  for (const path of options.routes ?? []) enqueue(path, undefined, true);
  // Bound infinite calendars and generated query spaces; report the entire
  // discovered frontier instead of calling a limited run a complete survey.
  const limit = options.maxScreens ?? Math.max(100, queue.size);
  if (!Number.isSafeInteger(limit) || limit < 1) throw Error('--max-screens에는 양의 정수가 필요합니다.');
  const allow = (raw: string) => {
    const url = URL.parse(raw);
    return !!url && url.origin === root.origin && ['http:', 'https:'].includes(url.protocol) && !exclusion(url);
  };
  const collection = screenCollection();
  const project = options.states?.find(state => state.snapshot.project)?.snapshot.project;
  const pages: Visit[] = [];
  const surfaces: (SurfaceLimit | null)[] = [];
  function record(visit: Visit, snapshot?: Snapshot) {
    pages.push(visit);
    if (visit.result === 'captured') surfaces.push(snapshot?.surfaceLimits?.[0] ?? null);
    options.report?.(visit, visit.screen === undefined ? undefined : surfaces[visit.screen]);
  }
  const resolved = new Map<string, Pick<Visit, 'screen' | 'structureOnly'>>();
  const labels = new Map<string, number>();
  const capture = { labels: !!options.labels, hideAds: !!options.hideAds, probeInputs: !!options.tasks || options.probeInputs,
    tasks: options.tasks, discover: scope === 'site', viewport };
  const browser = await chromium.launch({channel: options.channel});
  let attempted = 0;
  try {
    // A Map iterator visits newly appended entries after all earlier ones.
    // Read every explicit route before following links found on the first page.
    for (const [href, from] of queue) {
      const url = new URL(href);
      const index = pages.length;
      const path = label(url);
      const occurrence = (labels.get(path) ?? 0) + 1;
      labels.set(path, occurrence);
      const name = occurrence === 1 ? path : `${path} (${occurrence})`;
      const reason = exclusion(url);
      const prior = resolved.get(href);
      if (reason) record({name, from, result: 'skipped', reason});
      else if (prior) record({name, from, result: 'duplicate', ...prior});
      else if (attempted >= limit) record({name, from, result: 'pending', reason: `방문 한도 ${limit}개`});
      else {
        attempted++;
        const page = await readLinkedScreen(browser, href, capture, allow);
        if ('snapshot' in page) {
          const target = normalize(new URL(page.finalURL));
          const display = target.href === href ? name : `${name} → ${label(target)}`;
          if (project) page.snapshot.project = project;
          const {screen, duplicate} = collection.add({name: display, snapshot: page.snapshot});
          const observation = page.structureOnly ? {screen, structureOnly: true as const} : {screen};
          resolved.set(target.href, observation);
          record({name: display, from, ...observation, result: duplicate ? 'duplicate' : 'captured'}, page.snapshot);
        } else {
          record({name, from, result: page.issue, reason: page.reason});
        }
        // Identical renderings may lead to different destinations.
        if (capture.discover) for (const link of page.links) enqueue(link, index);
      }
    }
  } finally {
    await browser.close();
  }
  for (const state of options.states ?? []) {
    const {screen, duplicate} = collection.add(state);
    record({name: state.name.trim(), screen, result: duplicate ? 'duplicate' : 'captured', manual: true}, state.snapshot);
  }
  if (!surfaces.length) {
    const causes = new Map<string, number>();
    for (const {reason} of pages) causes.set(reason!, (causes.get(reason!) ?? 0) + 1);
    const summary = Array.from(causes, ([reason, count]) => `${reason} ${count}건`).join(' · ');
    throw Error(`수집된 화면이 없습니다. 경로 ${pages.length}개 · ${summary}`);
  }
  return {...collection.finish(), survey: {scope, pages}};
}
