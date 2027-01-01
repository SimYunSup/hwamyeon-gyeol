import { errors, type Browser, type Response } from 'playwright';
import { capturePage, captureProbedPage, captureSettings, observePage } from './capture-screen.ts';
import { prepareDimensions } from './dimension-probe.ts';
import { adSlots, withAdsHidden } from './capture-ads.ts';
import type { Snapshot } from './observe-screen.ts';
import type { ProbeTask } from './input-checks.ts';

// Runs in the measured document, including its currently open shadow trees.
function inspect({ discover, slots }: { discover: boolean; slots?: string }):
  { skip:string } | { links:string[]; structureOnly:boolean } {
  const sensitive = '개인정보 또는 검색 조건이 노출된 화면';
  const links = new Set<string>();
  const query = new URL(location.href).searchParams;
  const hashQuery = new URLSearchParams(location.hash.split('?')[1]);
  const terms = [...query.values(), ...hashQuery.values()].filter(Boolean);
  const contact = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|01[016789][- ]?\d{3,4}[- ]?\d{4}/i;
  let structureOnly = false;
  const reflected = (text: string) =>
    terms.some(value => text.includes(value) && (value.length >= 4 || text.split(/\s+/).includes(value)));
  // Static contacts (including help text) suppress pixels and labels, not the
  // link graph. Entered data, reflected queries and gated pages still stop traversal.
  function inspectText(text: string) {
    structureOnly ||= contact.test(text);
    return reflected(text);
  }
  const roots: (Document | ShadowRoot)[] = [document];
  const nofollow = [...document.querySelectorAll('meta[name="robots" i]')].some(meta =>
    /\b(nofollow|none)\b/i.test(meta.getAttribute('content') ?? ''));
  for (const root of roots) {
    const container = root instanceof Document ? root.body : root.host;
    if (container instanceof HTMLElement && inspectText(container.innerText)) return { skip:sensitive };
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot && !(slots && el.closest(slots))) roots.push(el.shadowRoot);
      if (el instanceof HTMLInputElement && el.type === 'password' && el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) {
        return { skip:'로그인이 필요한 화면' };
      }
      // Some services return their regular navigation with HTTP 200 and a
      // human check instead of the requested content. Do not follow that shell.
      if (el instanceof HTMLElement && (el.localName === 'h1' || el.role === 'heading' && el.ariaLevel === '1') &&
          el.checkVisibility({ visibilityProperty:true, opacityProperty:true }) &&
          /^(?:사람 확인|인간 확인|보안 확인|human verification|verify (?:that )?you(?: are|['’]re) (?:a )?human)[.?!]?$/i.test(el.innerText.trim())) {
        const task = el.closest<HTMLElement>('main,[role=main]') ?? container;
        if (task instanceof HTMLElement &&
            /(?:인간|사람)(?:임을|인지)\s*확인(?:해\s*주세요|하세요)|(?:verify|confirm) (?:that )?you(?: are|['’]re) (?:a )?human|i(?: am|['’]m) not a robot/i.test(task.innerText))
          return { skip:'사람 확인이 필요한 화면' };
      }
      if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.type !== 'hidden' && el.value) {
        if (contact.test(el.value)) return { skip:sensitive };
        if (reflected(el.value)) {
          // An unchecked option's value is a possible choice, not an entered answer.
          if (!(el instanceof HTMLInputElement && !el.checked && !el.indeterminate &&
                (el.type === 'checkbox' || el.type === 'radio'))) return { skip:sensitive };
          structureOnly = true;
        }
      }
      if (el instanceof HTMLElement && (el.ariaLabel && inspectText(el.ariaLabel) ||
          el instanceof HTMLImageElement && inspectText(el.alt) ||
          (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && inspectText(el.placeholder)))
        return { skip:sensitive };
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
  return { links: [...links], structureOnly };
}

type Reading = { links: string[]; finalURL: string } & (
  | { snapshot: Snapshot; structureOnly: boolean }
  | { issue: 'skipped' | 'failed'; reason: string }
);

export async function readLinkedScreen(
  browser: Browser,
  url: string,
  options: { labels: boolean; hideAds: boolean; discover: boolean; probeInputs?: boolean; tasks?: ProbeTask[]; viewport: {width:number; height:number} },
  allow: (url: string) => boolean,
): Promise<Reading> {
  const denied = '허용하지 않은 주소로 이동';
  if (!allow(url)) return { issue: 'skipped', reason: denied, links: [], finalURL: '' };
  const context = await browser.newContext({ ...captureSettings, viewport:options.viewport, acceptDownloads: false, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    let isolated=false;
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', route => {
      if (isolated) return route.abort();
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
    // A script can replace an iframe before Chromium delivers its pause.
    // Only a cancellation of that exact child request retires the pause; the
    // replacement may use the same frame and must still be intercepted.
    const canceled = new Set<string>();
    session.on('Network.loadingFailed', event => {
      if (event.type === 'Document' && event.canceled) canceled.add(event.requestId);
    });
    await session.send('Network.enable', { maxTotalBufferSize:0, maxResourceBufferSize:0, maxPostDataSize:0 });
    let blocked = false;
    let interceptionError: unknown;
    session.on('Fetch.requestPaused', ({ requestId, request, frameId, networkId }) => {
      const main = frameId === frameTree.frame.id;
      const retired = () => !main && networkId !== undefined && canceled.has(networkId);
      if (retired()) return;
      const reject = main && !allow(request.url + (request.urlFragment ?? ''));
      if (reject) blocked = true;
      const action = isolated || reject
        ? session.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' })
        : session.send('Fetch.continueRequest', { requestId });
      action.catch(error => {
        // Cancellation may also arrive between sending and acknowledging.
        if (retired() && error instanceof Error && error.message.endsWith('Invalid InterceptionId.')) return;
        interceptionError = error;
      });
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
      let capturedURL=finalURL;
      const measure = async (excluded?: number) => {
        const result = await page.evaluate(inspect, { discover, slots: options.hideAds ? adSlots : undefined });
        if ('skip' in result) return skipped(result.skip);
        links = result.links;
        let { structureOnly } = result;
        let snapshot:Snapshot;
        if (options.probeInputs && !structureOnly) {
          // Keep the pre-action link graph. From here onward not even a GET,
          // redirect or autosave may leave this context. Never reconnect it.
          isolated=true;
          await context.setOffline(true);
          let sample;
          if (!options.tasks && await page.locator('input[type=file]').count() && !(await observePage(page)).surfaceLimits?.[0]) {
            sample=await prepareDimensions(page);
            if (sample) {
              // An offline SPA can enter an editor via pushState after decoding
              // the sample. Leave the survey URL and the original links intact.
              if (!allow(page.url())) return skipped(denied);
              if (sample==='loaded') capturedURL=page.url();
              const prepared=await page.evaluate(inspect,{discover:false,slots:options.hideAds?adSlots:undefined});
              if ('skip' in prepared) return skipped(prepared.skip);
              structureOnly=prepared.structureOnly;
            }
          }
          snapshot=structureOnly?await observePage(page):await captureProbedPage(page,options.labels,sample,options.tasks);
        } else snapshot=structureOnly?await observePage(page):await capturePage(page,options.labels);
        if (options.probeInputs && structureOnly) snapshot.inputProbes=[{checks:[],skipped:'structureOnly',...(options.tasks?{tasks:options.tasks}:{})}];
        if (excluded !== undefined) snapshot.adExclusions = [excluded];
        return { snapshot, links, finalURL, structureOnly };
      };
      const result = options.hideAds ? await withAdsHidden(page, measure) : await measure();
      if (blocked) return { issue: 'skipped', reason: denied, links: [], finalURL };
      if (page.url() !== capturedURL) {
        // Local editors often mirror their current color/zoom in a fragment.
        // A fragment is not a new capture unless it is a hash-router address.
        const start=new URL(capturedURL),end=new URL(page.url());
        if (!isolated || /^#!?\//.test(start.hash) || /^#!?\//.test(end.hash)) return failed('촬영 중 화면이 바뀜');
        start.hash=end.hash='';
        if (start.href!==end.href) return failed('촬영 중 화면이 바뀜');
      }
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
