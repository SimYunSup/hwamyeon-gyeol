import { errors, type Browser, type Response } from 'playwright';
import { capturePage, captureSettings } from './capture-screen.ts';
import { adSlots, withAdsHidden } from './capture-ads.ts';
import type { Snapshot } from './observe-screen.ts';

// Runs in the measured document, including its currently open shadow trees.
function inspect({ discover, slots }: { discover: boolean; slots?: string }) {
  const links = new Set<string>();
  const query = new URL(location.href).searchParams;
  const hashQuery = new URLSearchParams(location.hash.split('?')[1]);
  const terms = [...query.values(), ...hashQuery.values()].filter(Boolean);
  const sensitive = (text: string) => /[\w.+-]+@[\w.-]+\.[a-z]{2,}|01[016789][- ]?\d{3,4}[- ]?\d{4}/i.test(text) ||
    terms.some(value => text.includes(value) && (value.length >= 4 || text.split(/\s+/).includes(value)));
  const roots: (Document | ShadowRoot)[] = [document];
  const nofollow = [...document.querySelectorAll('meta[name="robots" i]')].some(meta =>
    /\b(nofollow|none)\b/i.test(meta.getAttribute('content') ?? ''));
  for (const root of roots) {
    const container = root instanceof Document ? root.body : root.host;
    if (container instanceof HTMLElement && sensitive(container.innerText)) return { private: true, links: [] };
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot && !(slots && el.closest(slots))) roots.push(el.shadowRoot);
      if (el instanceof HTMLInputElement && el.type === 'password' && el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) {
        return { gated: true, links: [] };
      }
      if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
          el.type !== 'hidden' && el.value && sensitive(el.value)) return { private: true, links: [] };
      if (el instanceof HTMLElement && (el.ariaLabel && sensitive(el.ariaLabel) ||
          el instanceof HTMLImageElement && sensitive(el.alt) ||
          el instanceof HTMLInputElement && sensitive(el.placeholder))) return { private: true, links: [] };
      if (!discover || nofollow || !(el instanceof HTMLAnchorElement || el instanceof HTMLAreaElement)) continue;
      if (!el.hasAttribute('href') || el.hasAttribute('download') || /(?:^|\s)nofollow(?:\s|$)/i.test(el.rel)) continue;
      const type = el.getAttribute('type');
      if (type && !/^(text\/html|application\/xhtml\+xml)(?:;|$)/i.test(type)) continue;
      // Keep links inside collapsed menus, without opening them.
      if (slots && el.closest(slots)) continue;
      // The DOM resolves <base>, relative paths and hash routes. Never forward embedded credentials.
      const url = URL.parse(el.href);
      if (url && url.origin === location.origin && /^https?:$/.test(url.protocol)) links.add(url.href);
    }
  }
  return { links: [...links] };
}

type Reading = { links: string[]; finalURL: string } & (
  | { snapshot: Snapshot }
  | { issue: 'skipped' | 'failed'; reason: string }
);

export async function readLinkedScreen(
  browser: Browser,
  url: string,
  options: { labels: boolean; hideAds: boolean; discover: boolean },
  allow: (url: string) => boolean,
): Promise<Reading> {
  const denied = '허용하지 않은 주소로 이동';
  if (!allow(url)) return { issue: 'skipped', reason: denied, links: [], finalURL: '' };
  const context = await browser.newContext({ ...captureSettings, acceptDownloads: false, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', route => {
      const request = route.request();
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.abort();
      if (request.isNavigationRequest()) {
        // A popup's first request can precede creation of its frame.
        try {
          if (request.frame() !== page.mainFrame()) return route.abort();
        } catch {
          return route.abort();
        }
      }
      if (['ping', 'eventsource'].includes(request.resourceType())) return route.abort();
      return route.continue();
    });
    // Playwright routes only see the first hop. Chromium pauses each redirected
    // document before it reaches the network, including script navigations.
    const session = await context.newCDPSession(page);
    const { frameTree } = await session.send('Page.getFrameTree');
    let blocked = false;
    let interceptionError: unknown;
    session.on('Fetch.requestPaused', ({ requestId, request, frameId }) => {
      const reject = frameId === frameTree.frame.id && !allow(request.url + (request.urlFragment ?? ''));
      if (reject) blocked = true;
      const action = reject
        ? session.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' })
        : session.send('Fetch.continueRequest', { requestId });
      action.catch(error => { interceptionError = error; });
    });
    await session.send('Fetch.enable', { patterns: [{ resourceType: 'Document' }] });
    let response: Response | undefined;
    page.on('response', value => {
      if (value.request().isNavigationRequest() && value.frame() === page.mainFrame()) response = value;
    });
    let finalURL = url;
    let links: string[] = [];
    const failed = (reason: string) => ({ issue: 'failed' as const, reason, links, finalURL });
    const skipped = (reason: string) => ({ issue: 'skipped' as const, reason, links, finalURL });
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 45000 });
      // Allow client-rendered navigation to settle, without waiting indefinitely for polling apps.
      try {
        await page.waitForLoadState('networkidle', { timeout: 3000 });
      } catch (error) {
        if (!(error instanceof errors.TimeoutError)) throw error;
      }
      if (blocked || !allow(page.url())) return skipped(denied);
      finalURL = page.url();
      if (!response || !response.ok()) return failed(response ? `HTTP ${response.status()}` : '응답 없음');
      const headers = response.headers();
      if (!/^(text\/html|application\/xhtml\+xml)(?:;|$)/i.test(headers['content-type'] ?? '')) {
        return skipped('HTML 화면이 아님');
      }
      const discover = options.discover && !/\b(nofollow|none)\b/i.test(headers['x-robots-tag'] ?? '');
      const measure = async (excluded?: number) => {
        const result = await page.evaluate(inspect, { discover, slots: options.hideAds ? adSlots : undefined });
        if ('gated' in result) return skipped('로그인이 필요한 화면');
        if ('private' in result) return skipped('개인정보 또는 검색 조건이 노출된 화면');
        links = result.links;
        const snapshot = await capturePage(page, options.labels);
        if (excluded !== undefined) snapshot.adExclusions = [excluded];
        return { snapshot, links, finalURL };
      };
      const result = options.hideAds ? await withAdsHidden(page, measure) : await measure();
      if (blocked) return { issue: 'skipped', reason: denied, links: [], finalURL };
      if (page.url() !== finalURL) return failed('촬영 중 화면이 바뀜');
      return result;
    } catch (error) {
      if (!browser.isConnected()) throw error;
      if (blocked) return skipped(denied);
      if (page.isClosed()) return failed('화면이 닫힘');
      if (error instanceof errors.TimeoutError) return failed('화면 응답 시간 초과');
      if (error instanceof Error) {
        if (/Download is starting/.test(error.message)) return skipped('다운로드 응답');
        if (/net::ERR_|Execution context was destroyed|Page crashed/.test(error.message)) return failed('화면 로드 실패');
        if (/^화면에서 캡처할 영역|^촬영 중 문서 크기/.test(error.message)) return failed(error.message);
      }
      throw error;
    } finally {
      if (interceptionError && !page.isClosed()) throw interceptionError;
    }
  } finally {
    await context.close();
  }
}
