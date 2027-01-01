import type { InputComposition } from '../../system/input-composition.ts';
import type { UnitInputDefinition } from '../../system/unit-inputs.ts';
import { unitDefinition } from './unit-rules.ts';
import { blocksRecovery, type RecoveryResult } from './unit-recovery.ts';
import type { Finding } from './task-finding.ts';
import type { ComponentContract } from './component-contract.ts';
import { previewProperties, type InputEffects, type PreviewProperty } from './input-checks.ts';
import type { Snapshot } from './observe-screen.ts';

export interface ReplayStep {
  source: number;
  control: 'number' | 'slider';
  phase: 'edit' | 'again' | 'return' | 'beforeReset' | 'reset';
  expected: number[];
  changed: number[];
  previews?: {target: number; expected: PreviewProperty[]; changed: PreviewProperty[]}[];
  remaining?: number[];
  issue?: string;
}

export interface FunctionalReplay {
  status: 'match' | 'mismatch' | 'unverified' | 'invalid';
  passed: number;
  total: number;
  issue?: string;
  first?: {source: number; target: number; input: string; expected: string; actual: string};
}

export interface DesignReplay {
  status: 'match' | 'partial' | 'mismatch' | 'invalid';
  issue?: string;
  steps: ReplayStep[];
  functional: FunctionalReplay;
  recovery?: RecoveryResult;
  finding?: Finding;
}

export function replaySummary(designs: InputDesign[]) {
  if (!designs.length) return '';
  const counts = {match:0, partial:0, mismatch:0, invalid:0};
  const functions = {match:0, mismatch:0, unverified:0, invalid:0};
  const recovery = {match:0, intentional:0, mismatch:0, unverified:0, invalid:0};
  for (const {replay} of designs) {
    counts[replay?.status ?? 'invalid']++;
    functions[replay?.functional.status ?? 'unverified']++;
    if (replay?.recovery) recovery[replay.recovery.status]++;
  }
  return [`입력 관계 ${counts.match}/${designs.length} 일치`, counts.partial && `부분 일치 ${counts.partial}건`,
    counts.mismatch && `불일치 ${counts.mismatch}건`, counts.invalid && `실행 무효 ${counts.invalid}건`,
    `계산 기능 ${functions.match}/${designs.length} 일치`, functions.unverified && `미검증 ${functions.unverified}건`,
    functions.mismatch && `계산 불일치 ${functions.mismatch}건`, functions.invalid && `기능 검사 무효 ${functions.invalid}건`,
    recovery.match && `오류·복구 일치 ${recovery.match}건`, recovery.intentional && `오류·복구 의도한 차이 ${recovery.intentional}건`,
    recovery.mismatch && `오류·복구 불일치 ${recovery.mismatch}건`, recovery.invalid && `오류·복구 실행 불가 ${recovery.invalid}건`,
    recovery.unverified && `오류·복구 미검증 ${recovery.unverified}건`].filter(Boolean).join(' · ');
}

export interface InputDesign extends Omit<ComponentContract, 'code'> {
  id: string;
  title: string;
  label: string;
  screen: number;
  definition: InputComposition;
  conversion?: UnitInputDefinition;
  // Screen-local indexes into inputProbes[screen].effects.nodes and .checks.
  evidence: { id: string; node: number; check?: number }[];
  changes: { source: string; target: string; properties: PreviewProperty[] }[];
  state: { editable: string[]; readOnly: string[] };
  // Isolated replay of the exported module. Not part of the original observations.
  replay?: DesignReplay;
}

/** The board, module download and JSON exports must all honor the same checks. */
export function conversionBlocked({ conversion, replay }: InputDesign) {
  return !!conversion && (replay?.status !== 'match' || replay.functional.status !== 'match' ||
    blocksRecovery(replay.recovery));
}

// A shared result can bring independent controls into one screen composition.
// Ignore direction ONLY to find boundaries, never to generate updates.
function boundaries(nodes: InputEffects['nodes']) {
  const adjacent = nodes.map((node) => [...node.affects]);
  nodes.forEach(({ affects }, source) => {
    for (const target of affects) adjacent[target].push(source);
  });
  const seen = new Set<number>();
  const groups: number[][] = [];
  for (let start = 0; start < nodes.length; start++) {
    if (seen.has(start) || !adjacent[start].length) continue;
    const group = [start];
    seen.add(start);
    for (const id of group) {
      for (const next of adjacent[id]) {
        if (seen.has(next)) continue;
        seen.add(next);
        group.push(next);
      }
    }
    groups.push(group.sort((a, b) => a - b));
  }
  return groups;
}

const names = {
  number: '숫자 입력',
  slider: '슬라이더',
  sliderInput: '슬라이더와 숫자 입력',
  output: '결과',
  code: 'CSS 코드',
  preview: '미리보기',
};

/** Only compile validated, restored edges. Neither layout guesses nor shared styles establish behavior. */
export function inputDesigns(snapshot: Snapshot): InputDesign[] {
  const designs: InputDesign[] = [];
  const occurrences = new Map<string, number>();
  snapshot.inputProbes?.forEach((probe, screen) => {
    // A focused task must not be substituted with an illustrative calculation.
    if (!probe?.effects?.nodes.length || probe.tasks) return;
    const { nodes, limited, notRestored } = probe.effects;
    const paired = new Map<string, number>();
    probe.checks.forEach((check, i) => {
      if (check.kind === 'sliderInput' && check.status === 'verified') paired.set(String(check.boxes[0]), i);
    });
    const ids = nodes.map(
      ({ kind }, i) => `${kind === 'number' || kind === 'slider' ? 'input' : kind}${i + 1}`,
    );
    for (const group of boundaries(nodes)) {
      const fields: InputComposition['fields'][number][] = [];
      const outputs: InputComposition['outputs'][number][] = [];
      const changes: InputDesign['changes'] = [];
      const evidence: InputDesign['evidence'] = [];
      const state: InputDesign['state'] = { editable: [], readOnly: [] };
      let mutual = 0,
        forward = 0,
        together = 0;
      for (const node of group) {
        const { kind, box, affects } = nodes[node];
        const id = ids[node];
        const check = kind === 'slider' ? paired.get(String(box)) : undefined;
        evidence.push({ id, node, check });
        if (kind === 'number' || kind === 'slider') {
          const control = check === undefined ? kind : 'sliderInput';
          (affects.length ? state.editable : state.readOnly).push(id);
          fields.push({
            id,
            kind: control,
            label: `${node + 1}번 · ${names[control]}`,
            targets: affects.map((i) => ids[i]),
          });
          let code = false,
            preview = false;
          for (const target of affects) {
            const other = nodes[target];
            if (other.kind === 'code') code = true;
            else if (other.kind === 'preview') preview = true;
            else if (other.kind !== 'output') {
              if (!other.affects.includes(node)) forward++;
              else if (node < target) mutual++;
            }
          }
          if (code && preview) together++;
        } else {
          outputs.push({ id, kind, label: `${node + 1}번 · ${names[kind]}` });
          for (const change of nodes[node].changes ?? []) {
            changes.push({ source: ids[change.source], target: id, properties: change.properties });
          }
        }
      }
      const linked = !!(mutual || forward);
      const base = together ? 'previewEditor' : linked ? 'linkedInputs' : 'liveResult';
      const ordinal = (occurrences.get(base) ?? 0) + 1;
      occurrences.set(base, ordinal);
      const id = ordinal === 1 ? base : base + ordinal;
      const title = id[0].toUpperCase() + id.slice(1);
      const study = probe.effects.units?.find(s => s.fields[0].node === group[0]);
      if (study?.status === 'confirmed') {
        const conversion = unitDefinition(study);
        const inputs = fields.map((field, i) => {
          const {label, min, max, step} = conversion.fields[i];
          return {...field, label, min, max, step: typeof step === 'number' ? step : undefined};
        });
        const label = `${study.fields.map(f => f.unit).join(' · ')} 단위 변환`;
        designs.push({
          id, title, label, screen, definition: {fields: inputs, outputs}, conversion, evidence, changes, state,
          signature: `${id}(props?) → { element, reset }`,
          props: [
            ['label', 'string', '단위 변환', '단위 변환 그룹의 접근 가능한 이름'],
            ['onChange', '(source, values) => void', '없음', '편집한 입력 ID와 단위별 숫자입니다. 모두 지우면 각 값은 null입니다.'],
          ],
          reason: '각 칸에서 다른 단위로 직접 환산합니다. 반올림된 중간값으로 다음 칸을 계산하지 않습니다.',
          boundary: '표준 환산식과 표시 자릿수를 원본의 별도 시험값으로 확인했습니다. 입력을 비우거나 초기화하면 모든 칸이 비워집니다.',
        });
        continue;
      }
      const properties = [...new Set(changes.flatMap((c) => c.properties.map((p) => previewProperties[p])))];
      const label = together
        ? `${properties.join('·')} 편집과 코드`
        : linked
          ? '연동 입력'
          : properties.length
            ? `${properties.join('·')} 미리보기`
            : outputs.some((o) => o.kind === 'code')
              ? '입력과 코드'
              : '입력과 결과';
      const reason = [
        mutual && `서로 바꿔 본 입력 ${mutual}쌍은 양쪽에서 편집합니다.`,
        forward && `한 방향만 확인한 연결 ${forward}개는 반대로 계산하지 않습니다.`,
        together && `입력 ${together}곳에서 코드와 미리보기가 함께 바뀌어 같은 상태에서 갱신합니다.`,
        !linked && fields.length > 1 && '입력값은 각각 유지하고 함께 바뀐 결과만 공유합니다.',
        !linked &&
          !together &&
          fields.length === 1 &&
          '입력과 그 값에 따라 바뀐 결과를 한 묶음으로 표시합니다.',
        fields.some((f) => f.kind === 'sliderInput') &&
          '양방향이 검증된 슬라이더와 숫자 칸은 SliderInput 하나를 씁니다.',
        state.readOnly.length && '반응만 확인한 입력은 예시에서 읽기 전용으로 둡니다.',
      ]
        .filter(Boolean)
        .join(' ');
      const boundary = [
        '이 화면에서 확인한 방향만 연결한 설계안입니다. 실제 범위와 계산식은 사용하는 화면이 정합니다.',
        outputs.length && '결과의 내용과 표현도 화면에서 제공합니다.',
        (limited || notRestored) && '검사하지 못했거나 복원에 실패한 조작은 제외했습니다.',
      ]
        .filter(Boolean)
        .join(' ');
      const props: ComponentContract['props'][number][] = [
        ['label', 'string', null, '입력 묶음의 이름'],
        [
          'values',
          'Readonly<Record<string, number>>',
          null,
          `처음 값과 초기화 기준: ${fields.map((f) => f.id).join(', ')}`,
        ],
      ];
      if (linked)
        props.push([
          'derive',
          '(target, source, values) => number',
          null,
          '바꾼 입력에서 직접 연결된 각 입력의 새 값을 계산합니다. 계산된 값으로 다시 연쇄 호출하지 않습니다.',
        ]);
      if (outputs.length)
        props.push([
          'render',
          '(target, values) => string | Node',
          null,
          `처음과 초기화 때는 모두, 편집할 때는 연결된 결과만 그립니다: ${outputs.map((o) => o.id).join(', ')}`,
        ]);
      props.push([
        'onChange',
        '(source, values) => void',
        '없음',
        '유효한 편집 한 번에 변경한 입력 ID와 갱신된 전체 값을 한 번 전달합니다.',
      ]);
      designs.push({
        id,
        title,
        label,
        screen,
        definition: { fields, outputs },
        evidence,
        changes,
        state,
        signature: `${id}(props) → { element, reset }`,
        props,
        reason,
        boundary,
      });
    }
  });
  return designs;
}
