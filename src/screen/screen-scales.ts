import { luminance, type RGB } from '../../system/theme.ts';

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
// Saved public reports contain only measured values. Reconstruct proposals at display
// time so generated stops never get recorded as observations on the next pass.
export function reportScales(colors: {value:string;count:number}[], measurements: {title:string;values:string[]}[]) {
  const tokens:ObservedToken[]=colors.map(({value,count},index)=>({name:`--ui-color-${index}`,value,count}));
  for (const {title,values} of measurements) {
    const key=Object.keys(numbers).find(kind=>numbers[kind][0]===title);
    if (!key) continue;
    const family=key==='radius-percent'?'radius':key;
    for (const value of values)tokens.push({name:`--ui-${family}-${tokens.length}`,value,count:1});
  }
  return buildScales(tokens);
}

// Upper bounds in HSL degrees. The low end of blue is azure, not purple.
const hues = [
  [15, 'red', '빨강'], [45, 'orange', '주황'], [75, 'yellow', '노랑'],
  [105, 'lime', '연두'], [135, 'green', '초록'], [165, 'mint', '민트'],
  [195, 'cyan', '청록'], [210, 'sky', '하늘'], [250, 'blue', '파랑'],
  [285, 'violet', '보라'], [315, 'purple', '자주'], [345, 'pink', '분홍'],
] as const;
function colorFamily(rgb: RGB) {
  const [r, g, b] = rgb;
  const high = Math.max(...rgb), low = Math.min(...rgb), range = high - low;
  // Hue alone is unreliable for tinted ink and borders. Check both absolute
  // chroma and saturation relative to the available range at this lightness.
  if (range <= 10) return { key: 'neutral', title: '중립색' };
  const hue = high === r ? (g - b) / range : high === g ? (b - r) / range + 2 : (r - g) / range + 4;
  const degrees = ((hue + 6) * 60) % 360;
  if (range < 0.24 * Math.min(high + low, 510 - high - low))
    return degrees >= 75 && degrees < 285
      ? { key: 'neutral-cool', title: '차가운 회색' }
      : { key: 'neutral-warm', title: '따뜻한 회색' };
  const [, key, title] = hues.find(([end]) => degrees < end) ?? hues[0];
  return { key, title };
}
interface Point {
  value: string;
  weight: number;
  rgb?: RGB;
}
interface Band {
  name: string;
  title: string;
  alpha?: string;
  points: Map<number, Point>;
  sources: Set<string>;
}

// Sort the measured anchors by visible brightness, not HSL lightness. Divide
// the largest remaining channel change first, including the white/black ends.
function distributeColors(points: Map<number, Point>) {
  // Keep distinct measurements even when two inks round to the same lightness.
  // For a crowded ramp, retain the most frequent sample per lightness interval.
  if (points.size === 1 || points.size > 12) {
    const samples = [...points.values()];
    points.clear();
    for (const sample of samples) {
      const rgb = sample.rgb!;
      const slot = Math.round((1 - (Math.max(...rgb) + Math.min(...rgb)) / 510) * 11);
      if ((points.get(slot)?.weight ?? -1) < sample.weight) points.set(slot, sample);
    }
    if (points.size === 1) return;
  }
  const ordered = [...points.values()].sort((a, b) => luminance(b.rgb!) - luminance(a.rgb!));
  const gaps: { delta: number; span: number }[] = [];
  let previous: RGB = [255, 255, 255];
  for (let i = 0; i <= ordered.length; i++) {
    const next: RGB = ordered[i]?.rgb ?? [0, 0, 0];
    const delta = Math.max(...previous.map((channel, j) => Math.abs(channel - next[j])));
    gaps.push({ delta, span: 1 });
    previous = next;
  }
  for (let free = 12 - ordered.length; free > 0; free--) {
    const largest = gaps.reduce((a, b) => a.delta / a.span >= b.delta / b.span ? a : b);
    largest.span++;
  }
  points.clear();
  let slot = -1;
  ordered.forEach((point, i) => {
    slot += gaps[i].span;
    points.set(slot, point);
  });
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
    rgb?: RGB,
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
        const rgb: RGB = [+match[1], +match[2], +match[3]];
        const { key, title } = colorFamily(rgb);
        const slot = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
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
    if (!numeric) distributeColors(points);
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
