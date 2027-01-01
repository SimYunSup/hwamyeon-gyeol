import type { Box } from './observe-screen.ts';
import type { UnitStudy } from './unit-rules.ts';
import type { SumStudy } from './sum-study.ts';
import type { SelectionStudy } from './selection-study.ts';

export const inputControls = {
  sliderInput: ['슬라이더', '숫자 칸'],
  dimensionInput: ['너비', '높이', '비율 잠금'],
  hexColorInput: ['색상 선택', 'HEX 입력'],
} as const;

export type InputCheck = {
  kind: keyof typeof inputControls;
  status: 'verified' | 'oneWay' | 'independent' | 'ambiguous' | 'unavailable' | 'notRestored' | 'limit';
  // Document coordinates before editing, in inputControls order.
  boxes: Box[];
  // Only set for dimension inputs with an observed initial lock state.
  locked?: boolean;
};

export function verifiedInputs(checks: InputCheck[]) {
  const counts = { sliderInput: 0, dimensionInput: 0, hexColorInput: 0 };
  for (const {kind, status} of checks) if (status === 'verified') counts[kind]++;
  return [
    counts.dimensionInput && `비율 잠금 ${counts.dimensionInput}곳`,
    counts.sliderInput && `슬라이더와 숫자 ${counts.sliderInput}쌍`,
    counts.hexColorInput && `색상 선택과 HEX ${counts.hexColorInput}쌍`,
  ].filter(Boolean).join(' · ');
}

export const maxEffectSources = 8;
export const maxEffectNodes = 32;

export const previewProperties = {
  background:'배경', shadow:'그림자', radius:'모서리', border:'테두리',
  filter:'필터', size:'크기', geometry:'SVG 경로', pixels:'캔버스 그림',
} as const;
export type PreviewProperty = keyof typeof previewProperties;

export const restoreIssues = {
  source:'조작한 입력', linked:'다른 입력', output:'결과 표시', code:'CSS 코드',
  preview:'미리보기', missing:'원본이 사라지거나 가려진 위치', unstable:'안정되지 않은 화면',
} as const;
export type RestoreIssue = keyof typeof restoreIssues;

// Indices refer only to the nodes on this screen. Bidirectionality requires
// two independently observed edges, never an inferred inverse.
export type InputEffects = {
  attempted: number;
  unreachable?: number;
  units?: UnitStudy[];
  sums?: SumStudy[];
  nodes: {
    box: Box;
    kind: 'number' | 'slider' | 'output' | 'code' | 'preview';
    affects: number[];
    changes?: {source:number; properties:PreviewProperty[]}[];
  }[];
  limited?: true;
  notRestored?: Box;
  unresolved?: RestoreIssue[];
};

export function effectCount(probe?: InputProbe | null) {
  return probe?.effects?.nodes.reduce((sum,node)=>sum+node.affects.length,0) ?? 0;
}

export function restoreSummary(effects:InputEffects) {
  return effects.unresolved?.length
    ? `복원 미확인: ${effects.unresolved.map(key=>restoreIssues[key]).join(' · ')}`
    : '원상복구 실패';
}

/** Both outputs must respond to the same input, not just appear on the same page. */
export function generatedTogether(probe?: InputProbe | null) {
  const nodes=probe?.effects?.nodes;
  return nodes?.reduce((total,node)=>total+Number(node.affects.some(i=>nodes[i].kind==='code') &&
    node.affects.some(i=>nodes[i].kind==='preview')),0) ?? 0;
}

export function generatedFact(effects:InputEffects, source:number) {
  const {nodes}=effects;
  const properties=new Set<string>();
  let code=false;
  for (const target of nodes[source].affects) {
    const node=nodes[target];
    if (node.kind==='code') code=true;
    for (const change of node.changes??[]) {
      if (change.source===source) for (const key of change.properties) properties.add(previewProperties[key]);
    }
  }
  if (properties.size) return `${code?'CSS 코드와 ':''}미리보기의 ${[...properties].join('·')}${code?' 함께':''} 변경`;
  return code?'CSS 코드 변경':'';
}

export type ProbeTask = 'sum' | 'selection';

export function probeTasks(args: string[] | undefined): ProbeTask[] | undefined {
  if (!args) return;
  const tasks = new Set<ProbeTask>();
  for (const task of args) {
    if (task !== 'sum' && task !== 'selection') throw Error('--task에는 sum 또는 selection을 지정하세요.');
    if (tasks.has(task)) throw Error(`중복된 동작 검사: ${task}`);
    tasks.add(task);
  }
  return [...tasks];
}

export type InputProbe = {
  checks: InputCheck[];
  tasks?: ProbeTask[];
  selections?: SelectionStudy[];
  effects?: InputEffects;
  // Count before the behavior pass adds or rejects a structural guess.
  structural?: number;
  sample?: 'loaded' | 'unavailable';
  skipped?: 'structureOnly' | 'foreground' | 'interrupted';
};
