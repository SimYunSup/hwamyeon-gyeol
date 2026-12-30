import type { Box } from './observe-screen.ts';

export type InputCheck = {
  kind: 'sliderInput' | 'dimensionInput';
  status: 'verified' | 'oneWay' | 'independent' | 'ambiguous' | 'unavailable' | 'notRestored' | 'limit';
  // Document coordinates before editing: track, field OR width, height, lock.
  boxes: Box[];
  // Only set for dimension inputs with an observed initial lock state.
  locked?: boolean;
};

export const maxEffectSources = 8;
export const maxEffectNodes = 32;

// Indices refer only to the nodes on this screen. Bidirectionality requires
// two independently observed edges, never an inferred inverse.
export type InputEffects = {
  attempted: number;
  nodes: { box: Box; kind: 'number' | 'slider' | 'output'; affects: number[] }[];
  limited?: true;
  notRestored?: Box;
};

export function effectCount(probe?: InputProbe | null) {
  return probe?.effects?.nodes.reduce((sum,node)=>sum+node.affects.length,0) ?? 0;
}

export type InputProbe = {
  checks: InputCheck[];
  effects?: InputEffects;
  // Count before the behavior pass adds or rejects a structural guess.
  structural?: number;
  sample?: 'loaded' | 'unavailable';
  skipped?: 'structureOnly' | 'foreground' | 'interrupted';
};
