import type { Scale } from '../screen/screen-scales.ts';
import type { RadiusReport } from '../screen/screen-radii.ts';
import { contrastRatio } from '../../system/theme.ts';

export interface ReviewTheme {
  color: string;
  ink: string;
  soft: string;
  secondary?: { ink: string; soft: string; indicator?: string };
  markers?: { badge: 'outline' | 'status' | 'index' | 'plain'; chip: 'underline' | 'check' | 'solid' | 'box' };
  accents?: { token: string; source: string }[];
  radii?: Partial<Record<'button' | 'field' | 'badge' | 'group', string>>;
  radiusEvidence?: RadiusReport[];
}

const shapeTokens = { pill: 'var(--ds-pill)', circle: '50%', square: '0px' } as const;

// A supported modern value may replace a draft. Undated patterns can inform
// the proposal, but never become an approved rule or override a known generation.
export function reviewRadii(theme: ReviewTheme, scales: Scale[]) {
  return (['button', 'field', 'badge', 'group'] as const).flatMap((role) => {
    const reports = theme.radiusEvidence?.filter((r) => r.component === role) ?? [];
    const report =
      reports.find((r) => r.generation === 'modern') ?? reports.find((r) => r.generation === 'unknown');
    const winner = report?.choices.find((c) => c.token === report.recommended);
    const available = scales.find((scale) => scale.name === 'radius')?.steps;
    const supported =
      winner &&
      winner.independent >= 2 &&
      report?.recommended &&
      (Object.hasOwn(shapeTokens, report.recommended) ||
        available?.some(
          (step) => step.name === `--scale-${report.recommended}` && winner.values.includes(step.value),
        ));
    const inferred = supported ? winner : undefined;
    const key = inferred?.token ?? theme.radii?.[role];
    if (!key) return [];
    const step = available?.find((s) => s.name === `--scale-${key}`);
    const semantic = Object.hasOwn(shapeTokens, key);
    if (!step && !semantic) throw Error(`모서리 단계가 아닙니다: ${key}`);
    const css = step ? `var(${step.name})` : shapeTokens[key as keyof typeof shapeTokens];
    const display = step?.value ?? (key === 'pill' ? '캡슐' : key === 'circle' ? '원형' : '직각');
    const reason = report?.reason ?? '해당 역할의 근거 부족';
    return [
      {
        role,
        key,
        css,
        display,
        reason,
        source: inferred ? report?.generation : 'draft',
        screens: inferred?.independent ?? 0,
        status: inferred && report?.status === 'supported' ? '근거 충족' : '제안',
        ratio: inferred?.ratio,
      },
    ];
  });
}

export function applyReviewTheme(target: HTMLElement, scales: Scale[], theme: ReviewTheme) {
  const ramps = new Map<string, Scale['steps']>();
  for (const scale of scales) {
    if (scale.steps.length !== 12) throw Error(`${scale.name}: 12단계가 필요합니다.`);
    ramps.set(scale.name, scale.steps);
    for (const step of scale.steps) target.style.setProperty(step.name, step.value);
  }
  const white = 'rgb(255, 255, 255)';
  const black = 'rgb(0, 0, 0)';
  const muted = 'rgb(85, 94, 107)';
  const controlLine = 'rgb(100, 107, 118)';
  const set = (role: string, value: string) => target.style.setProperty(`--ds-${role}`, value);

  // Preserve observations. Move only the role, to the nearest usable stop
  // in its own family. An alpha stop alone does not establish contrast.
  function bind(role: string, key: string, usable: (color: string) => boolean, fallback = black) {
    const steps = ramps.get(key.slice(0, -3));
    const index = Number(key.slice(-2)) - 1;
    if (steps?.[index]?.name !== `--scale-${key}`) throw Error(`존재하지 않는 단계: --scale-${key}`);
    let nearest: Scale['steps'][number] | undefined;
    let distance = Infinity;
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const delta = Math.abs(index - i);
      if (delta > distance || !step.value.startsWith('rgb(') || !usable(step.value)) continue;
      nearest = step;
      distance = delta;
      if (delta === 0) break;
    }
    set(role, nearest ? `var(${nearest.name})` : fallback);
    return nearest?.value ?? fallback;
  }
  function textOnPale(role: string, ink: string, surfaceRole: string, background: string) {
    const surface = bind(surfaceRole, background, color =>
      contrastRatio(muted, color) >= 4.5 && contrastRatio(controlLine, color) >= 3, white);
    const text = bind(role, ink, color =>
      contrastRatio(color, white) >= 4.5 && contrastRatio(color, surface) >= 4.5);
    return { text, surface };
  }
  if (theme.markers) {
    target.dataset.badgeStyle = theme.markers.badge;
    target.dataset.chipStyle = theme.markers.chip;
  }
  const brand = bind('brand', theme.color, color => contrastRatio(color, white) >= 3);
  function darker(role: string, previous: string) {
    const ratio = contrastRatio(previous, white);
    return bind(role, theme.color, color => contrastRatio(color, white) > ratio, previous);
  }
  const hover = darker('hover', brand);
  const pressed = darker('pressed', hover);
  const onColor = (background: string) => contrastRatio(white, background) >= 4.5 ? white : black;
  set('on-brand', onColor(brand));
  set('on-hover', onColor(hover));
  set('on-pressed', onColor(pressed));
  const { text: ink, surface: subtle } = textOnPale(
    'accent-ink', theme.secondary?.ink ?? theme.ink, 'subtle', theme.secondary?.soft ?? theme.soft,
  );
  const { text: primaryInk, surface: primarySurface } =
    textOnPale('primary-ink', theme.ink, 'primary-surface', theme.soft);
  const accentLine = bind('accent-line', theme.color, color => contrastRatio(color, subtle) >= 3);
  const selectionLine = bind('selection-line', theme.secondary?.indicator ?? theme.ink,
    color => contrastRatio(color, primarySurface) >= 3);
  set('muted', muted);
  set('control-line', controlLine);
  target.style.setProperty('--ds-line', 'var(--ds-control-line)');
  target.style.setProperty('--ds-md', '40px');
  for (const { role, css } of reviewRadii(theme, scales))
    target.style.setProperty(`--ds-${role}-radius`, css);
  const pairs: [string, string, string, number][] = [
    ['기본 버튼 글자', onColor(brand), brand, 4.5],
    ['기본 버튼 경계', accentLine, white, 3],
    ['호버 버튼 글자', onColor(hover), hover, 4.5],
    ['눌린 버튼 글자', onColor(pressed), pressed, 4.5],
    ['보조 버튼 글자', ink, subtle, 4.5],
    ['링크 글자', ink, white, 4.5],
    ['선택 표시', primaryInk, primarySurface, 4.5],
    ['선택 경계', selectionLine, primarySurface, 3],
    ['선택 경계 · 흰 면', selectionLine, white, 3],
    ['구분선', accentLine, subtle, 3],
    ['보조 설명', muted, subtle, 4.5],
    ['입력 테두리', controlLine, white, 3],
  ];
  let danger = black;
  for (const [role, label, family] of [
    ['neutral', '일반 조작', 'neutral'],
    ['positive', '완료', ramps.has('green') ? 'green' : 'mint'],
    ['attention', '주의·안내', 'orange'],
    ['negative', '오류', 'red'],
  ] as const) {
    const available = ramps.has(family);
    const preferred = available ? `${family}-10` : theme.ink;
    const { text, surface } = textOnPale(
      `${role}-ink`, preferred, `${role}-surface`, available ? `${family}-01` : theme.soft,
    );
    pairs.push([label, text, surface, 4.5]);
    if (role === 'negative') danger = text;
  }
  target.style.setProperty('--ds-danger', 'var(--ds-negative-ink)');
  target.style.setProperty('--ds-success', 'var(--ds-positive-ink)');
  pairs.push(['위험 버튼 글자', white, danger, 4.5]);
  const dangerHover = `rgb(${danger.match(/\d+/g)!.map((channel) => Math.round(Number(channel) * 0.86)).join(', ')})`;
  pairs.push(['위험 버튼 호버 글자', white, dangerHover, 4.5]);
  return pairs.map(([name, foreground, background, threshold]) => {
    const ratio = contrastRatio(foreground, background);
    return { name, foreground, background, ratio, threshold, pass: ratio >= threshold };
  });
}
