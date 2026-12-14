import type { ExtractionEvidence } from '../../src/screen/screen-evidence.ts';

export function observed(role = 'button', source = 'synthetic', flow = source): ExtractionEvidence {
  return {
    run: 'synthetic-run', source, flow,
    contract: { role, action: 'activate', result: 'update local selection' },
    required: ['activate', 'restore'],
    transitions: [
      { state: 'activate', verification: 'confirmed', trigger: 'click', before: 'before.png', after: 'active.png' },
      { state: 'restore', verification: 'confirmed', trigger: 'click', before: 'active.png', after: 'restored.png' },
    ],
  };
}
