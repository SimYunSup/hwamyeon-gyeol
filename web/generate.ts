import puppeteer, { type Browser, type HTTPRequest } from '@cloudflare/puppeteer';
import { resolve4, resolve6 } from 'node:dns/promises';
import { isSurfaceLimit, observeScreen, type Snapshot, type SurfaceLimit } from '../src/screen/observe-screen.ts';
import { buildScales, type ObservedToken } from '../src/screen/screen-scales.ts';
import { transitionTargets } from '../src/screen/transition-targets.ts';
import { pieceLabel } from '../src/screen/screen-inventory.ts';
import plugin from '../plugin.json' with {type:'json'};

export interface Study {
  pluginVersion?: string;
  measuredAt?: number;
  limit?: SurfaceLimit;
  pieces?: {kind:string;variant:string;count:number}[];
  navigation?: {included:number;excluded:number};
  roles: { role: string; count: number; styles: number }[];
  colors: { value: string; count: number }[];
  scales: { title: string; values: string[] }[];
  targets: { kind: string; count: number; minHeight: number; fontSize: number }[];
  viewport: [number, number];
}

const invalidUrl = '사용자 정보·쿼리·해시가 없는 공개 HTTPS 주소가 필요합니다.';
const reserved = /(?:^|\.)(?:localhost|localdomain|local|internal|intranet|private|home|lan|corp|arpa|onion|test|example|invalid|nip\.io|sslip\.io|localtest\.me|lvh\.me)$/;

function httpsUrl(raw: string): URL {
  if (typeof raw !== 'string' || !/^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(raw) || /[\s\\\x00-\x1f\x7f]/.test(raw))
    throw Error(invalidUrl);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw Error(invalidUrl);
  }
  // Check the canonical ASCII hostname: URL normalizes alternative IPv4 spellings and IDNs.
  const host = url.hostname;
  if (url.username || url.password || url.port || host.length > 253 || reserved.test(host) ||
      !/^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+(?:[a-z]{2,63}|xn--[a-z\d-]{1,59})$/.test(host))
    throw Error(invalidUrl);
  return url;
}

export function publicUrl(raw: string): string {
  const url = httpsUrl(raw);
  if (url.href.length > 2048 || /[?#]/.test(raw)) throw Error(invalidUrl);
  return url.href;
}

// Preflight the approved host. The browser's network must also deny private
// destinations at connection time; a DNS lookup alone cannot pin Chromium's resolution.
async function publicHost(host: string): Promise<boolean> {
  const answers = await Promise.allSettled([resolve4(host), resolve6(host)]);
  let found = false;
  for (const answer of answers) {
    if (answer.status === 'rejected') {
      if (answer.reason.code !== 'ENODATA' && answer.reason.code !== 'ENOTFOUND') return false;
      continue;
    }
    for (const address of answer.value) {
      found = true;
      if (address.includes(':')) {
        if (!/^[23][\da-f]{3}:/i.test(address) || /^200(?:2:|1:db8:)/i.test(address)) return false;
      } else {
        const [a, b, c] = address.split('.').map(Number);
        if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) ||
            (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) ||
            (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) ||
            (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
            (a === 203 && b === 0 && c === 113)) return false;
      }
    }
  }
  return found;
}

const roles = [
  'tab', 'menuitem', 'icon', 'toggle', 'select', 'button', 'link', 'heading', 'checkbox', 'radio', 'slider',
  'spinbutton', 'colorInput',
  'textarea', 'input', 'label', 'summary', 'progress', 'meter', 'statusHistoryBar', 'table', 'cell', 'navigation', 'dialog',
  'card', 'group', 'text', 'image', 'notice',
];
const kinds = ['comparison', 'terms', 'period', 'carousel', 'steps', 'image-strip'];
const dimensions = Object.entries({
  'font-size': 'size', 'line-height': 'leading', 'font-weight': 'weight',
  padding: 'inset', 'border-radius': 'radius', 'border-width': 'stroke',
});

interface Measurements {
  limit?: SurfaceLimit | null;
  viewport: Snapshot['viewport'];
  variants: Pick<Snapshot['variants'][number], 'role' | 'count' | 'style' | 'segmentColors'>[];
  targets: Study['targets'];
  pieces: Study['pieces'];
  navigation: Study['navigation'];
}

// Like the harness observers, this runs in the document. Do not transfer whole snapshots,
// font names, labels, groups, sample runs, image sources or target coordinates to the Worker.
function measure(observe: typeof observeScreen, transitions: typeof transitionTargets): Measurements {
  const { variants, viewport, pieces, groups, surfaceLimits, transitionTargets } = observe(false, false, transitions);
  const navigation={included:0,excluded:0};
  for(const group of groups){
    if(group.interaction==='submenu')navigation.included+=group.count;
    else if(group.kind==='navigation'||group.kind==='menu'&&group.links?.length)navigation.excluded+=group.count;
  }
  return {
    viewport,navigation,limit:surfaceLimits?.[0],
    pieces:pieces?.slice(0,128).map(({kind,variant,count})=>({kind,variant,count})),
    variants: variants.filter(v=>!v.contextOnly).slice(0, 4096).map(({ role, count, style, segmentColors }) => ({
      role, count, segmentColors,
      style: {
        color: style.color,
        'background-color': style['background-color'],
        'border-color': style['border-style'] === 'none' ? '' : style['border-color'],
        'font-size': style['font-size'], 'line-height': style['line-height'],
        'font-weight': style['font-weight'], padding: style.padding,
        'border-radius': style['border-radius'], 'border-width': style['border-width'],
      },
    })),
    targets: transitionTargets!.slice(0, 16).map(({ kind, count, minHeight, fontSize }) =>
      ({ kind, count, minHeight, fontSize })),
  };
}

function color(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || raw.length > 32) return;
  const match = /^(rgb|rgba)\((\d{1,3}), (\d{1,3}), (\d{1,3})(?:, (0(?:\.\d{1,4})?|1))?\)$/.exec(raw);
  if (!match || (match[1] === 'rgba') !== (match[5] !== undefined)) return;
  const rgb = match.slice(2, 5).map(Number);
  const alpha = Number(match[5] ?? 1);
  if (!alpha || rgb.some((channel) => channel > 255)) return;
  return alpha === 1 ? `rgb(${rgb.join(', ')})` : `rgba(${rgb.join(', ')}, ${alpha})`;
}

function validCount(value: number) {
  return Number.isInteger(value) && value > 0 && value <= 100_000;
}

// This boundary is shared by Puppeteer and local Playwright. Treat every page result as
// untrusted, rebuilding the public object using only enumerated labels and bounded numbers.
export async function studyPage(page: { evaluate(expression: string): Promise<unknown> }): Promise<Study> {
  const result = await page.evaluate(`(${measure})(${observeScreen}, ${transitionTargets})`) as Measurements;
  const { variants, viewport, targets, limit } = result;
  if (!Array.isArray(viewport) || viewport.length !== 2 || !viewport.every((n) => validCount(n) && n <= 8192) ||
      !Array.isArray(variants) || variants.length > 4096 || !Array.isArray(targets) || targets.length > 16)
    throw Error('화면 관찰 결과가 올바르지 않습니다.');
  const counts = new Map<string, Study['roles'][number]>();
  const colors = new Map<string, Study['colors'][number]>();
  const tokens = new Map<string, ObservedToken>();
  for (const { role, count, style, segmentColors } of variants) {
    if (!roles.includes(role) || !validCount(count) || !style || typeof style !== 'object') continue;
    const entry = counts.get(role) ?? { role, count: 0, styles: 0 };
    entry.count += count;
    entry.styles++;
    counts.set(role, entry);
    const palette=[style.color, style['background-color'], style['border-color']];
    if(role==='statusHistoryBar'&&Array.isArray(segmentColors)&&segmentColors.length<=366)palette.push(...segmentColors);
    for (const raw of palette) {
      const value = color(raw);
      if (!value) continue;
      const existing = colors.get(value);
      if (existing) existing.count += count;
      else colors.set(value, { value, count });
    }
    for (const [property, kind] of dimensions) {
      const raw = style[property];
      if (typeof raw !== 'string' || raw.length > 64 || raw === '0px') continue;
      for (const part of raw.split(' ')) {
        const match = /^(\d{1,4}(?:\.\d{1,3})?)(px|%)?$/.exec(part);
        if (!match) continue;
        const n = Number(match[1]);
        const unit = match[2] ?? '';
        if (kind === 'weight' ? unit || n < 1 || n > 1000 : unit !== 'px' && !(kind === 'radius' && unit === '%')) continue;
        const value = `${n}${unit}`;
        const id = `${kind}:${value}`;
        const token = tokens.get(id);
        if (token) token.count += count;
        else tokens.set(id, { name: `--ui-${kind}-${tokens.size + 1}`, count, value });
      }
    }
  }
  const pieces:NonNullable<Study['pieces']>=[];
  if(Array.isArray(result.pieces)&&result.pieces.length<=128){
    for(const row of result.pieces){
      if(!row||typeof row.kind!=='string'||typeof row.variant!=='string'||!validCount(row.count)||!pieceLabel(row.kind,row.variant))continue;
      if(row.kind==='itemList'&&row.variant==='menu')continue;
      pieces.push({kind:row.kind,variant:row.variant,count:row.count});
    }
  }
  const {included,excluded}=result.navigation??{};
  const navigation=(included===0||typeof included==='number'&&validCount(included))&&
    (excluded===0||typeof excluded==='number'&&validCount(excluded))&&(included||excluded)
    ?{included,excluded}:undefined;
  if (!counts.size&&!pieces.length) throw Error('관찰할 수 있는 화면 요소가 없습니다.');
  const measured: Study['targets'] = [];
  for (const { kind, count, minHeight, fontSize } of targets) {
    if (kinds.includes(kind) && validCount(count) && validCount(minHeight) &&
        Number.isFinite(fontSize) && fontSize >= 0 && fontSize <= 1024)
      measured.push({ kind, count, minHeight, fontSize: Math.round(fontSize * 100) / 100 });
  }
  return {
    // Provenance belongs to the observer, never to the submitted page.
    pluginVersion: plugin.version,
    measuredAt: Math.floor(Date.now()/1000),
    // The role allowlist bounds this list. Rare indicators are still evidence.
    roles: [...counts.values()].sort((a, b) => b.count - a.count),
    colors: [...colors.values()].sort((a, b) => b.count - a.count).slice(0, 16),
    scales: buildScales([...tokens.values()]).map(({ title, steps }) => ({
      title, values: steps.filter((step) => step.observed).map((step) => step.value),
    })),
    ...(pieces.length?{pieces}:{}),
    ...(navigation?{navigation}:{}),
    targets: measured,
    ...(isSurfaceLimit(limit) ? {limit:typeof limit==='string' ? limit : {step:limit.step,total:limit.total}} : {}),
    viewport: [viewport[0], viewport[1]],
  };
}

async function visit(browser: Browser, url: string): Promise<Study> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1365, height: 900, deviceScaleFactor: 1 });
  // The approved page is read-only: no script-initiated traffic, popups or workers.
  await page.setJavaScriptEnabled(false);
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  const origin = new URL(url).origin;
  function allowed(request: HTTPRequest) {
    const redirects = request.redirectChain();
    if (request.method() !== 'GET' || redirects.length > 5) return false;
    try {
      if (!request.isNavigationRequest()) {
        return ['stylesheet', 'font', 'image'].includes(request.resourceType()) &&
          httpsUrl(request.url()).origin === origin;
      }
      return request.frame() === page.mainFrame() && (redirects[0] ?? request).url() === url &&
        new URL(publicUrl(request.url())).origin === origin;
    } catch {
      return false;
    }
  }
  page.on('request', async (request) => {
    if (allowed(request)) await request.continue();
    else await request.abort('blockedbyclient');
  });
  const response = await page.goto(url, { waitUntil: 'load', timeout: 15_000 });
  if (!response?.ok() || new URL(publicUrl(page.url())).origin !== origin)
    throw Error('승인한 공개 화면을 열 수 없습니다.');
  return studyPage(page);
}

async function bounded<T>(operation: Promise<T>, ms: number): Promise<T> {
  const { promise, reject } = Promise.withResolvers<never>();
  const timer = setTimeout(() => reject(Error('화면 관찰 제한 시간을 초과했습니다.')), ms);
  try {
    return await Promise.race([operation, promise]);
  } finally {
    clearTimeout(timer);
  }
}

export async function generate(browser: Parameters<typeof puppeteer.launch>[0], url: string): Promise<Study> {
  const address = publicUrl(url);
  const { hostname } = new URL(address);
  if (!await bounded(publicHost(hostname), 3000)) throw Error(invalidUrl);
  const launching = puppeteer.launch(browser, { recording: false, guardrails: { allowedDomains: [hostname] } });
  let active = true;
  try {
    return await bounded(launching.then((session) => {
      if (!active) throw Error('화면 관찰이 종료되었습니다.');
      return visit(session, address);
    }), 22_000);
  } catch {
    // DevTools errors can include navigation addresses and arbitrary document content.
    throw Error('승인한 공개 화면을 관찰할 수 없습니다.');
  } finally {
    active = false;
    // A late launch is still closed even when the caller has already timed out.
    await bounded(launching.then((session) => session.close(), () => undefined), 3000);
  }
}
