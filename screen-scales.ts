export interface ObservedToken {
  name: string;
  value: string;
  count: number;
  alias?: string;
}
export interface Scale {
  name: string;
  title: string;
  sources: string[];
  steps: { name: string; value: string; observed: boolean }[];
}

const numbers: Record<string, [string, string, number[]]> = {
  size: ['글자 크기', 'px', [10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 40]],
  leading: ['줄 높이', 'px', [12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48]],
  weight: ['글자 굵기', '', [100, 200, 300, 350, 400, 450, 500, 550, 600, 700, 800, 900]],
  inset: ['안쪽 간격', 'px', [0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40]],
  radius: ['모서리', 'px', [0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 48]],
  'radius-percent': ['비율 모서리', '%', [0, 2, 4, 6, 8, 10, 12, 16, 20, 25, 40, 50]],
  stroke: ['테두리 두께', 'px', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12]],
};
const hues = [
  'red',
  'orange',
  'yellow',
  'lime',
  'green',
  'mint',
  'cyan',
  'sky',
  'blue',
  'violet',
  'purple',
  'pink',
];
const hueLabels = [
  '빨강',
  '주황',
  '노랑',
  '연두',
  '초록',
  '민트',
  '청록',
  '하늘',
  '파랑',
  '보라',
  '자주',
  '분홍',
];
function colorFamily(rgb: number[]) {
  const [r, g, b] = rgb;
  const high = Math.max(...rgb),
    low = Math.min(...rgb),
    range = high - low;
  if (range <= 10) return { key: 'neutral', title: '무채색' };
  const hue = high === r ? (g - b) / range : high === g ? (b - r) / range + 2 : (r - g) / range + 4;
  const i = Math.round((hue + 6) * 2) % 12;
  return { key: hues[i], title: hueLabels[i] };
}
interface Point {
  value: string;
  weight: number;
  rgb?: number[];
}
interface Band {
  name: string;
  title: string;
  alpha?: string;
  points: Map<number, Point>;
  sources: Set<string>;
}

// Keep original variables lossless. Only an exact stop can replace an observed value.
export function buildScales(tokens: ObservedToken[]): Scale[] {
  const bands = new Map<string, Band>();
  const refs = new Map<string, Map<string, string>>();
  function anchor(
    name: string,
    title: string,
    token: ObservedToken,
    slot: number,
    value: string,
    rgb?: number[],
    alpha?: string,
  ) {
    let band = bands.get(name);
    if (!band) {
      band = { name, title, alpha, points: new Map(), sources: new Set() };
      bands.set(name, band);
    }
    band.sources.add(token.name);
    const current = band.points.get(slot);
    if (!current || current.weight < token.count) band.points.set(slot, { value, weight: token.count, rgb });
  }
  for (const token of tokens) {
    const kind = token.name.split('-')[3];
    if (kind === 'color') {
      for (const match of token.value.matchAll(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/g)) {
        const rgb = match.slice(1, 4).map(Number);
        const { key, title } = colorFamily(rgb);
        const slot = Math.round((1 - (Math.max(...rgb) + Math.min(...rgb)) / 510) * 11);
        const alpha = match[4];
        anchor(
          alpha ? `${key}-a${alpha.replace('.', '_')}` : key,
          alpha ? `${title} · ${alpha}` : title,
          token,
          slot,
          match[0],
          rgb,
          alpha,
        );
      }
      continue;
    }
    for (const part of token.value.split(' ')) {
      const key = kind === 'radius' && part.endsWith('%') ? 'radius-percent' : kind;
      if (!Object.hasOwn(numbers, key)) continue;
      const [title, unit, base] = numbers[key];
      const match = /^(\d+(?:\.\d+)?)(px|%)?$/.exec(part);
      if (!match || (match[2] ?? '') !== unit) continue;
      const n = Number(match[1]);
      const slot = base.reduce((best, v, i) => (Math.abs(v - n) < Math.abs(base[best] - n) ? i : best), 0);
      anchor(key, title, token, slot, part);
    }
  }
  const scales: Scale[] = [];
  for (const { name, title, sources, points, alpha } of bands.values()) {
    const numeric = numbers[name];
    const lookup = new Map<string, string>();
    const steps = Array.from({ length: 12 }, (_, i) => {
      const variable = `--scale-${name}-${String(i + 1).padStart(2, '0')}`;
      const point = points.get(i);
      let value: string;
      if (point) {
        value = point.value;
        lookup.set(value, variable);
      } else if (numeric) value = numeric[2][i] + numeric[1];
      else {
        let left = i - 1,
          right = i + 1;
        while (left >= 0 && !points.has(left)) left--;
        while (right < 12 && !points.has(right)) right++;
        const a = points.get(left)?.rgb ?? [255, 255, 255];
        const b = points.get(right)?.rgb ?? [0, 0, 0];
        const rgb = a.map((v, j) => Math.round(v + ((b[j] - v) * (i - left)) / (right - left))).join(', ');
        value = alpha ? `rgba(${rgb}, ${alpha})` : `rgb(${rgb})`;
      }
      return { name: variable, value, observed: !!point };
    });
    for (const source of sources) {
      const mapping = refs.get(source) ?? new Map<string, string>();
      for (const [value, key] of lookup) mapping.set(value, key);
      refs.set(source, mapping);
    }
    scales.push({ name, title, sources: [...sources], steps });
  }
  for (const token of tokens) {
    const mapping = refs.get(token.name);
    if (!mapping) continue;
    const alias = token.value.replace(/rgba?\([^)]+\)|\d+(?:\.\d+)?(?:px|%)?/g, (part) =>
      mapping.has(part) ? `var(${mapping.get(part)})` : part,
    );
    if (alias !== token.value) token.alias = alias;
  }
  return scales.sort(
    (a, b) => Number(Object.hasOwn(numbers, a.name)) - Number(Object.hasOwn(numbers, b.name)),
  );
}
