import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import type { Page } from 'playwright';
import type axe from 'axe-core';
import { koreanCriteria } from './kwcag.ts';

let axeSource: string | undefined;

interface RenderFinding {
  rule: string;
  criterion: string[];
  help: string;
  nodes: {target: axe.NodeResult['target']; reason?: string}[];
}

export interface RenderReport {
  scope: string;
  engine: axe.TestEngine;
  standard: string;
  passes: string[];
  violations: RenderFinding[];
  incomplete: RenderFinding[];
  manual: string[];
}

// Inspect the actual local render. Never count unresolved results as passes.
export async function auditRender(page: Page, selector: string): Promise<RenderReport> {
  const scope = page.locator(selector);
  if (!(await scope.count()) || !(await scope.first().isVisible()))
    throw Error(`검사 영역이 없습니다: ${selector}`);
  if (!page.url().startsWith('file:')) throw Error('로컬 렌더 파일만 검사합니다.');
  // Run the bundled checker from the local test driver. The report itself
  // stays script-free and doesn't need permission to load inline scripts.
  axeSource ??= readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  await page.evaluate(axeSource);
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

export function renderAssessment(report: RenderReport, standard: 'both' | 'kwcag' | 'wcag') {
  if (standard === 'wcag') return report;
  const findings = new Map<string, RenderFinding & {source: 'violation' | 'incomplete'}>([
    ...report.violations.map(issue => [issue.rule, {...issue, source: 'violation'}] as const),
    ...report.incomplete.map(issue => [issue.rule, {...issue, source: 'incomplete'}] as const),
  ]);
  const criteria = koreanCriteria.map(([id, title, rules]) => {
    const evidence = rules?.flatMap(rule => findings.get(rule) ?? []) ?? [];
    return {id, title, status: evidence.length ? 'review-evidence' : 'manual', evidence};
  });
  const kwcag = {
    standard: 'KWCAG 2.2',
    reference: 'https://www.rra.go.kr/ko/reference/kcsList_view.do?nb_seq=5247&nb_type=6',
    note: 'KS X OT0003:2022 · WCAG 자동 검사에서 관련 단서만 연결했습니다. 적용 여부와 예외를 포함해 사람이 판단해야 하며, 단서가 없어도 통과가 아닙니다.',
    criteria,
  };
  return standard === 'kwcag' ? {scope: report.scope, engine: report.engine, ...kwcag} : {...report, kwcag};
}

export async function checkRender(page: Page, selector: string, output: string) {
  const report = await auditRender(page, selector);
  writeFileSync(output, JSON.stringify(renderAssessment(report, 'both'), null, 2));
  if (report.violations.length) throw Error(`WCAG 자동 검사 실패: ${JSON.stringify(report.violations)}`);
  return report;
}
