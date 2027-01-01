import type { InputProbe, ProbeTask } from './input-checks.ts';
import type { Snapshot } from './observe-screen.ts';
import type { SumStudy } from './sum-study.ts';
import type { SelectionStudy } from './selection-study.ts';
import type { Finding } from './task-finding.ts';

export type TaskStudy = SumStudy | SelectionStudy;
export type ConfirmedTask = Extract<TaskStudy, {status:'confirmed'}>;
export type TaskReading = { inputs: (string | boolean)[]; result: string; notice: string | null; focus: number | null };
export type TaskFrame = {
  action: string;
  expected: TaskReading;
  actual?: TaskReading;
  differences: string[];
};
export interface TaskReplay {
  status: 'match' | 'mismatch' | 'invalid';
  frames: TaskFrame[];
  issue?: string;
  first?: number;
}
export interface TaskDesign {
  id: string;
  title: string;
  label: string;
  screen: number;
  index: number;
  study: ConfirmedTask;
  replay?: TaskReplay;
  finding?: Finding;
}

const taskLabels = {sum:'숫자 합계', selection:'선택 개수와 안내'};
const taskIssues = {
  mismatch: '입력 순서나 값에 따라 예상과 다른 결과가 나와 규칙을 적용하지 않았습니다.',
  insufficient: '규칙을 확인할 수 있는 관찰이 부족합니다.',
  unreachable: '입력란이 가려졌거나 조작할 수 없었습니다.',
  notRestored: '원본이 처음 상태로 돌아오지 않아 추가 검사를 중단했습니다.',
};

function taskStudies(probe: InputProbe, kind: ProbeTask): TaskStudy[] {
  return (kind === 'sum' ? probe.effects?.sums : probe.selections) ?? [];
}

export function taskDesigns(snapshot: Snapshot) {
  const designs: TaskDesign[] = [];
  const counts = {sum:0, selection:0};
  snapshot.inputProbes?.forEach((probe, screen) => {
    if (!probe?.tasks || probe.skipped) return;
    for (const kind of probe.tasks) {
      for (const [index, study] of taskStudies(probe, kind).entries()) {
        if (study.status !== 'confirmed') continue;
        const n = ++counts[kind];
        const id = (kind === 'sum' ? 'sumInputs' : 'countedSelection') + (n === 1 ? '' : n);
        const label = study.kind === 'selection' && !study.noticeBox ? '선택 개수' : taskLabels[kind];
        designs.push({id, title:id[0].toUpperCase() + id.slice(1), label, screen, index, study});
      }
    }
  });
  return designs;
}

export function taskSummary(probe: InputProbe, designs: TaskDesign[]) {
  if (!probe.tasks || probe.skipped) return '';
  return probe.tasks.flatMap(kind => {
    const studies = taskStudies(probe, kind);
    if (!studies.length) {
      if (kind==='selection' && (probe.effects?.notRestored || probe.effects?.sums?.some(s=>s.status==='notRestored')))
        return ['선택 검사 미실행 · 앞선 숫자 입력 복원 실패'];
      return [`${taskLabels[kind]} 미확인 · ${kind==='sum' ? '독립된 숫자 입력과 합계를 찾지 못했습니다.' :
        '안전하게 조작할 수 있는 선택 묶음과 개수 표시를 찾지 못했습니다.'}`];
    }
    return studies.map((study, index) => {
      if (study.status !== 'confirmed') return `${taskLabels[kind]} 미확인 · ${taskIssues[study.status]}`;
      const result = designs.find(d => d.study === study);
      const replay = result?.replay;
      const label = result?.label ?? `${taskLabels[kind]} ${index + 1}`;
      if (!replay || replay.status === 'invalid') return `${label} 검사 불가`;
      if (replay.status === 'mismatch') return `${label} 불일치 · ${replay.frames[replay.first!].action}`;
      return `${label} ${study.steps.length}단계 일치 · 초기화 확인`;
    });
  }).join(' · ');
}
