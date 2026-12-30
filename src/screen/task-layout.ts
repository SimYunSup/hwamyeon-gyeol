import type { Page } from 'playwright';
import { measureAction } from './action-scope.ts';
import { structures } from './domain-discovery.ts';

// Selectors identify regions of a completed task, not their visual styling.
// The caller chooses the relationship to test, not a universal column count.
export async function taskLayout(page: Page, selectors: {input: string; action: string; result: string}) {
  const area = (selector: string) => page.locator(selector).evaluate(node => {
    const {x, y, width, height} = node.getBoundingClientRect();
    if (!width || !height || !node.checkVisibility({opacityProperty:true, visibilityProperty:true}))
      throw Error('확인할 작업 영역이 보이지 않습니다.');
    return {x:x + scrollX, y:y + scrollY, width, height};
  });
  const [input, probe, result, pageSize] = await Promise.all([
    area(selectors.input), page.locator(selectors.action).evaluateAll(measureAction), area(selectors.result),
    page.evaluate(() => ({width:innerWidth, height:innerHeight, contentWidth:document.documentElement.scrollWidth})),
  ]);
  if (!probe.box) {
    if (probe.state==='missing') throw Error('지정한 조작 대상이 없습니다.');
    if (probe.state==='ambiguous') throw Error('조작 대상이 여러 개입니다. 하나의 위치를 지정하세요.');
    if (probe.state==='hidden') throw Error('지정한 조작 대상이 보이지 않습니다.');
    throw Error('어느 버튼이나 입력을 눌러야 하는지 확인할 수 없습니다.');
  }
  const [x,y,width,height] = probe.box;
  const action = {x,y,width,height, state:probe.state, cue:probe.cue};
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
  const state=layout.action.state;
  if (state==='offscreen') issues.push('조작 대상이 현재 화면 밖에 있어 포인터 도달 여부를 확인하지 못했습니다.');
  else if (state==='disabled' || state==='aria-disabled' || state==='inert' ||
           state==='pointer-none' || state==='partial' || state==='blocked') issues.push(structures[state].fact);
  else if (state!=='hit') issues.push('누를 수 있는 곳을 확인할 수 없습니다.');
  if (layout.overflow) issues.push('작업 영역 가로 넘침');
  if (!layout[goal.arrangement]) issues.push(goal.arrangement === 'parallel' ? '입력·결과 병치 실패' : '입력 다음에 결과가 이어지지 않음');
  if (goal.visibleHeight !== undefined && layout.visibleHeight > goal.visibleHeight)
    issues.push(`입력·명령·결과에 ${layout.visibleHeight}px 필요 (목표 ${goal.visibleHeight}px)`);
  if (goal.resultBy !== undefined && Math.round(layout.result.y) > goal.resultBy)
    issues.push(`결과가 기준 위치 ${goal.resultBy}px보다 아래에 있음`);
  return issues;
}
