import type { Page } from 'playwright';

// Selectors identify regions of a completed task, not their visual styling.
// The caller chooses the relationship to test, not a universal column count.
export async function taskLayout(page: Page, selectors: {input: string; action: string; result: string}) {
  const area = (selector: string) => page.locator(selector).evaluate(node => {
    const {x, y, width, height} = node.getBoundingClientRect();
    if (!width || !height || !node.checkVisibility({opacityProperty:true, visibilityProperty:true}))
      throw Error('확인할 작업 영역이 보이지 않습니다.');
    return {x:x + scrollX, y:y + scrollY, width, height};
  });
  const [input, action, result, pageSize] = await Promise.all([
    area(selectors.input), area(selectors.action), area(selectors.result),
    page.evaluate(() => ({width:innerWidth, height:innerHeight, contentWidth:document.documentElement.scrollWidth})),
  ]);
  const beside = input.x + input.width <= result.x || result.x + result.width <= input.x;
  const below = result.y >= input.y + input.height;
  const aligned = result.y < input.y + input.height && input.y < result.y + result.height;
  const regions = [input, action, result];
  return {
    ...pageSize,
    input, action, result,
    parallel: beside && aligned,
    sequential: below,
    overflow: pageSize.contentWidth > pageSize.width || regions.some(r => r.x < -1 || r.x + r.width > pageSize.width + 1),
    visibleHeight: Math.ceil(Math.max(...regions.map(r => r.y + r.height))),
  };
}

export function checkTaskLayout(layout: Awaited<ReturnType<typeof taskLayout>>, goal: {
  arrangement: 'parallel' | 'sequential';
  visibleHeight?: number;
  resultBy?: number;
}) {
  const issues: string[] = [];
  if (layout.overflow) issues.push('작업 영역 가로 넘침');
  if (!layout[goal.arrangement]) issues.push(goal.arrangement === 'parallel' ? '입력·결과 병치 실패' : '입력 다음에 결과가 이어지지 않음');
  if (goal.visibleHeight !== undefined && layout.visibleHeight > goal.visibleHeight)
    issues.push(`입력·명령·결과에 ${layout.visibleHeight}px 필요 (목표 ${goal.visibleHeight}px)`);
  if (goal.resultBy !== undefined && Math.round(layout.result.y) > goal.resultBy)
    issues.push(`결과가 기준 위치 ${goal.resultBy}px보다 아래에 있음`);
  return issues;
}
