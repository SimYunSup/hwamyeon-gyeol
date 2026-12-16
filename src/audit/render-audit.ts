import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from 'playwright';
import type axe from 'axe-core';

const script = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

// Inspect the actual local render. Never count unresolved results as passes.
export async function auditRender(page: Page, selector: string) {
  const scope = page.locator(selector);
  if (!(await scope.count()) || !(await scope.first().isVisible()))
    throw Error(`검사 영역이 없습니다: ${selector}`);
  if (!page.url().startsWith('file:')) throw Error('로컬 렌더 파일만 검사합니다.');
  await page.addScriptTag({ path: script });
  return page.evaluate(async (selector) => {
    await document.fonts.ready;
    const engine = (window as Window & typeof globalThis & { axe: typeof axe }).axe;
    const result = await engine.run(selector, {
      // Chromium cannot fetch file: stylesheets a second time via XHR. Computed
      // styles remain available; stylesheet-level orientation checks stay manual.
      preload: { assets: ['media'] },
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations', 'incomplete'],
    });
    const summarize = (rule: axe.Result) => ({
      rule: rule.id,
      criterion: rule.tags.filter((tag) => /^wcag\d{3,4}$/.test(tag)),
      help: rule.helpUrl,
      nodes: rule.nodes.map((node) => ({ target: node.target, reason: node.failureSummary })),
    });
    return {
      scope: selector,
      engine: result.testEngine,
      standard: 'WCAG 2.2 A/AA',
      passes: result.passes.map((rule) => rule.id),
      violations: result.violations.map(summarize),
      incomplete: result.incomplete.map(summarize),
      manual: [
        '키보드 순서와 초점 가림',
        '비텍스트 상태와 경계의 명도 대비',
        '화면 낭독기와 오류 안내',
        '화면 방향 제한, 확대·리플로 및 콘텐츠 의미',
      ],
    };
  }, selector);
}

export async function checkRender(page: Page, selector: string, output: string) {
  const report = await auditRender(page, selector);
  writeFileSync(output, JSON.stringify(report, null, 2));
  if (report.violations.length) throw Error(`WCAG 자동 검사 실패: ${JSON.stringify(report.violations)}`);
  return report;
}

if (import.meta.main) {
  const [path, selector = 'body'] = process.argv.slice(2);
  if (!path) throw Error('usage: node src/audit/render-audit.ts LOCAL.html [SELECTOR]');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ locale: 'ko-KR' });
    await page.goto(pathToFileURL(resolve(path)).href);
    const report = await auditRender(page, selector);
    console.log(JSON.stringify(report, null, 2));
    if (report.violations.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
