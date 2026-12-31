import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { chromium, type Browser, type Page } from 'playwright';
import { exampleResult } from '../screen/composition-example.ts';

// No web server and no filesystem paths from the page. Serve only our own kit
// and the module produced by the exporter, never scripts from an observed site.
const origin = 'http://localhost';
const files = ['index.ts', 'card-choice.ts', 'hex-color-input.ts', 'input-composition.ts', 'number-inputs.ts', 'tab-target.ts', 'unit-inputs.ts'];
const modules = new Map<string, string>();
const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><title>동작 대조</title>
<script type="importmap">{"imports":{"hwamyeon-gyeol":"/system/index.ts","hwamyeon-gyeol/styles.css":"/style.js"}}</script>
<style>body{font:16px/1.6 system-ui,sans-serif;padding:18px;color:#162b42}button,input{font:inherit}button{margin:6px}label{margin:4px}td,th{padding:8px}#notice,#previous,#missing{margin-inline-start:14px}#reset{display:block;margin:16px 0 0}</style><body></body></html>`;

function asset(path: string) {
  const cached = modules.get(path);
  if (cached) return cached;
  let body: string;
  if (path === '/projection.js') {
    body = `export const render = ${exampleResult};`;
  } else if (path === '/style.js') {
    const css = readFileSync(new URL('../../system/styles.css', import.meta.url), 'utf8');
    body = `const style=document.createElement('style'); style.textContent=${JSON.stringify(css)}; document.head.append(style);`;
  } else {
    const name = path.slice('/system/'.length);
    if (!path.startsWith('/system/') || !files.includes(name)) return;
    body = stripTypeScriptTypes(readFileSync(new URL('../../system/' + name, import.meta.url), 'utf8'));
  }
  modules.set(path, body);
  return body;
}

export async function launchReplay() {
  try {
    return await chromium.launch();
  } catch (error) {
    if (!(error instanceof Error) || !error.message.startsWith('browserType.launch:')) throw error;
    return undefined;
  }
}

export const launchIssue = 'Chromium을 시작하지 못했습니다. 브라우저 설치와 실행 환경을 확인하세요.';

export async function replayPage(browser: Browser, source: string, clipboard?: 'allow' | 'deny'): Promise<Page> {
  const page = await browser.newPage({
    offline: true, serviceWorkers: 'block', locale: 'ko-KR', viewport: { width: 640, height: 380 },
  });
  try {
    page.setDefaultTimeout(1800);
    await page.route('**/*', route => {
      const { origin: host, pathname } = new URL(route.request().url());
      if (host !== origin) return route.abort();
      if (pathname === '/') return route.fulfill({
        contentType: 'text/html; charset=utf-8', body: html,
        headers: clipboard === 'deny' ? { 'Permissions-Policy': 'clipboard-write=(), clipboard-read=()' } : {},
      });
      const body = pathname === '/component.js' ? source : asset(pathname);
      return body ? route.fulfill({ contentType: 'text/javascript; charset=utf-8', body }) : route.abort();
    });
    if (clipboard === 'allow') await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    await page.goto(origin);
    return page;
  } catch (error) {
    await page.close();
    throw error;
  }
}
