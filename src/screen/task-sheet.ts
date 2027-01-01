import { contractHTML } from './component-contract.ts';
import { taskModule } from './task-module.ts';
import { findingHTML, taskFinding, taskReading } from './task-finding.ts';
import type { TaskDesign, TaskReading } from './task-design.ts';

const escape = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

function reading(view: TaskReading) {
  const focus = view.focus === null ? '없음' : view.focus === -1 ? '초기화 버튼' : `${view.focus+1}번`;
  return `${escape(taskReading(view))}<small>초점: ${focus}</small>`;
}

export function taskTemplate(design:TaskDesign) {
  const { id, title, screen, study, label, replay } = design;
  const passed = replay?.status === 'match';
  const sum = study.kind === 'sum';
  const source = passed ? taskModule(design) : '';
  const usage = `import { ${id} } from './${id}.js';\n\nconst demo = ${id}({\n  label: '${label}',\n});\ndocument.body.append(demo.element);`;
  const description = sum ? '숫자를 바꾸면 다른 칸의 값은 그대로 두고 합계만 다시 계산합니다.' :
    study.noticeBox ? '선택하거나 해제할 때마다 개수와 안내가 함께 바뀝니다.' : '선택하거나 해제할 때마다 개수를 다시 셉니다.';
  const compared = Math.min(study.steps.length, replay?.frames.length ?? 0);
  const reset = (replay?.frames.length ?? 0) > compared;
  const frames = replay?.frames.map(({action,expected,actual,differences}, i) =>
    `<li${i === replay.first ? ' class="task-first"' : ''}><b>${i === study.steps.length ? '별도 검사 ·' : `${i+1}.`} ${escape(action)}</b>
      ${differences.length ? `<strong>첫 차이 · ${escape(differences.join(', '))}</strong>` : ''}
      <div class="task-pair"><div><span>${i === study.steps.length ? '처음 상태 기준' : '원본'}</span>${reading(expected)}</div>
      <div><span>설계안</span>${actual ? reading(actual) : '조작하지 못함'}</div></div></li>`).join('');
  return `<template data-component="${id}" data-title="${title}" data-label="${label}" data-screen="${screen}">
    <div class="composition-source"><span>원본에서 확인한 동작 · 공용 승인 전</span>
      ${passed ? `<a download="${id}.js" href="data:text/javascript;charset=utf-8,${encodeURIComponent(source)}">컴포넌트 코드 받기</a>` : '미리보기와 코드 제공 보류'}</div>
    ${findingHTML(design.finding ?? taskFinding(design))}
    ${frames ? `<details class="task-steps"${passed ? '' : ' open'}><summary>원본 대조 ${compared}단계${reset ? ' + 설계안 초기화' : ''}</summary><ol>${frames}</ol></details>` : ''}
    ${passed ? contractHTML({
      signature:`${id}(props?) → { element, reset }`,
      props:[['label','string',sum?'숫자 합계':'항목 선택','입력 묶음의 이름'],
        ['labels','string[]',sum?'숫자 1, 숫자 2, …':'항목 1, 항목 2, …','화면 순서대로 지정할 이름']],
      code:usage,
      reason:description,
      boundary:sum ? '별도 시험값에서도 같은 합계와 표시 자릿수를 확인했습니다. 가격 할인이나 가중치 등 다른 계산에는 적용하지 마세요.' :
        '체크박스는 선택 상태만 맡습니다. 선택 개수별 안내는 이 화면의 규칙이며, 항목마다 조건이 다른 곳에 적용하지 않습니다.',
    }, `<button type="button">초기화</button>`) : ''}
    <div class="composition-evidence"><h3>검증 범위</h3>
      <p>${sum ? '원본의 초기값 대신 별도의 시험값을 사용합니다.' : '원본의 항목 이름 대신 순서대로 번호를 붙입니다.'} 초기화 버튼은 설계안에서만 검사합니다.</p>
      <a href="#input-effects-${screen}">원본과 조작 근거 보기</a></div></template>`;
}
