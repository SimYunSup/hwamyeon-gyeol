import type { Box } from './observe-screen.ts';

export type InputCheck = {
  kind: 'sliderInput' | 'dimensionInput';
  status: 'verified' | 'oneWay' | 'independent' | 'ambiguous' | 'unavailable' | 'notRestored' | 'limit';
  // Document coordinates before editing: track, field OR width, height, lock.
  boxes: Box[];
  // Only set for dimension inputs with an observed initial lock state.
  locked?: boolean;
};

export type InputProbe = {
  checks: InputCheck[];
  // Count before the behavior pass adds or rejects a structural guess.
  structural?: number;
  sample?: 'loaded' | 'unavailable';
  skipped?: 'structureOnly' | 'foreground' | 'interrupted';
};
