import type { PreviewProperty } from './input-checks.ts';

export type ExampleView = {
  kind: 'output' | 'code' | 'preview';
  sources: { id: string; properties: PreviewProperty[] }[];
};

/** A synthetic projection of observed relationships, never a reconstruction of site code. */
export function exampleResult(view: ExampleView, values: Readonly<Record<string, number>>): string | Node {
  const sources = view.sources;
  if (view.kind === 'output') {
    const sum = sources.reduce((total, source) => total + values[source.id], 0);
    return `예시 결과 · 합계 ${sum}`;
  }

  const grouped = new Map<PreviewProperty, number[]>();
  const unmatched: number[] = [];
  for (const source of sources) {
    const value = values[source.id];
    if (!source.properties.length) unmatched.push(value);
    for (const property of source.properties) {
      const group = grouped.get(property);
      if (group) group.push(value);
      else grouped.set(property, [value]);
    }
  }
  // Each measured source contributes to its property's illustrative value.
  const level = (property: PreviewProperty) => {
    const group = grouped.get(property)!;
    return Number((group.reduce((sum, value) => sum + value, 0) / group.length).toFixed(3));
  };
  const bothDrawings = grouped.has('geometry') && grouped.has('pixels');
  const declarations: string[] = [];
  const scale = (property: PreviewProperty, base: number, factor: number) =>
    Number((base + level(property) * factor).toFixed(3));
  if (grouped.has('background'))
    declarations.push(`background: hsl(210 55% ${scale('background', 90, -0.4)}%)`);
  if (grouped.has('shadow'))
    declarations.push(
      `box-shadow: 0 8px ${scale('shadow', 4, 0.3)}px rgb(20 35 65 / ${scale('shadow', 12, 0.35)}%)`,
    );
  if (grouped.has('radius')) declarations.push(`border-radius: ${scale('radius', 4, 0.3)}px`);
  if (grouped.has('size')) declarations.push(`width: min(100%, ${scale('size', 100, 1.8)}px)`);
  if (grouped.has('border')) declarations.push(`border: ${scale('border', 1, 0.03)}px solid #385a82`);
  if (grouped.has('filter')) declarations.push(`filter: brightness(${scale('filter', 0.8, 0.004)})`);
  if (grouped.has('geometry')) declarations.push(`--example-geometry: ${level('geometry')}`);
  if (grouped.has('pixels')) declarations.push(`--example-pixels: ${level('pixels')}`);
  unmatched.forEach((value, index) => declarations.push(`--example-value-${index + 1}: ${value}`));

  if (view.kind === 'code') {
    return `.demo-surface {\n  ${declarations.join(';\n  ')};\n}`;
  }

  const container = document.createElement('div');
  container.className = 'composition-example';
  const surface = document.createElement('div');
  surface.className = 'demo-surface';
  surface.style.cssText = `box-sizing:border-box;display:${bothDrawings ? 'flex' : 'grid'};place-items:center;width:min(100%,220px);height:120px;color:#172b44;background:#e8f0f8;${declarations.join('; ')}`;
  if (grouped.has('geometry')) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 300 120');
    svg.setAttribute('width', bothDrawings ? '50%' : '100%');
    svg.setAttribute('height', '100%');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M 12 102 Q 85 ${90 - level('geometry') * 0.7} 150 60 T 288 18`);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#224f83');
    path.setAttribute('stroke-width', '5');
    svg.append(path);
    surface.append(svg);
  }
  if (grouped.has('pixels')) {
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 120;
    canvas.style.cssText = `display: block; width: ${bothDrawings ? '50%' : '100%'}; height: 100%`;
    canvas.setAttribute('aria-hidden', 'true');
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#e8f0f8';
      context.fillRect(0, 0, 300, 120);
      const lightness = 35 + level('pixels') * 0.45;
      for (let x = 0; x < 300; x += 30) {
        context.fillStyle = `hsl(${195 + x / 10} 65% ${lightness}%)`;
        context.fillRect(x, 20 + ((x / 30) % 3) * 12, 26, 80 - ((x / 30) % 3) * 12);
      }
    }
    surface.append(canvas);
  }
  if (!grouped.has('geometry') && !grouped.has('pixels')) surface.textContent = '예시';
  container.append(surface);
  const caption = document.createElement('div');
  caption.className = 'composition-example__caption';
  caption.textContent = `예시 미리보기 · 입력값 ${sources.map((source) => values[source.id]).join(', ')}`;
  container.append(caption);
  return container;
}
