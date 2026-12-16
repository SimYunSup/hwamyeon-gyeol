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
  const values = new Map<string, string>();
  for (const scale of scales) {
    if (scale.steps.length !== 12) throw Error(`${scale.name}: 12단계가 필요합니다.`);
    for (const step of scale.steps) {
      values.set(step.name, step.value);
      target.style.setProperty(step.name, step.value);
    }
  }
  const bind = (role: string, key: string) => {
    const name = `--scale-${key}`;
    const value = values.get(name);
    if (!value) throw Error(`존재하지 않는 단계: ${name}`);
    target.style.setProperty('--ds-' + role, `var(${name})`);
    return value;
  };
  if (theme.markers) {
    target.dataset.badgeStyle = theme.markers.badge;
    target.dataset.chipStyle = theme.markers.chip;
  }
  const brand = bind('brand', theme.color);
  const ink = bind('accent-ink', theme.secondary?.ink ?? theme.ink);
  const subtle = bind('subtle', theme.secondary?.soft ?? theme.soft);
  if (theme.secondary?.indicator) bind('selection-line', theme.secondary.indicator);
  const primaryInk = bind('primary-ink', theme.ink);
  const primarySurface = bind('primary-surface', theme.soft);
  const controlLine = 'rgb(115, 123, 135)';
  target.style.setProperty('--ds-control-line', controlLine);
  target.style.setProperty('--ds-line', 'var(--ds-control-line)');
  target.style.setProperty('--ds-md', '40px');
  for (const { role, css } of reviewRadii(theme, scales))
    target.style.setProperty(`--ds-${role}-radius`, css);
  const white = 'rgb(255, 255, 255)';
  const onBrand = contrastRatio(white, brand) >= 4.5 ? white : 'rgb(0, 0, 0)';
  target.style.setProperty('--ds-on-brand', onBrand);
  const pairs: [string, string, string, number][] = [
    ['기본 버튼 글자', onBrand, brand, 4.5],
    ['보조 버튼 글자', ink, subtle, 4.5],
    ['링크 글자', ink, white, 4.5],
    ['선택 표시', primaryInk, primarySurface, 4.5],
    ['입력 테두리', controlLine, white, 3],
  ];
  // Only borrow hues available in the product. Never invent a new palette for a missing status.
  for (const [role, label, family] of [
    ['neutral', '일반 조작', 'neutral'],
    ['positive', '완료', values.has('--scale-green-10') ? 'green' : 'mint'],
    ['attention', '주의·안내', 'orange'],
    ['negative', '오류', 'red'],
  ] as const) {
    const available = values.has(`--scale-${family}-10`) && values.has(`--scale-${family}-01`);
    const text = bind(`${role}-ink`, available ? `${family}-10` : theme.ink);
    const surface = bind(`${role}-surface`, available ? `${family}-01` : theme.soft);
    pairs.push([label, text, surface, 4.5]);
  }
  target.style.setProperty('--ds-danger', 'var(--ds-negative-ink)');
  target.style.setProperty('--ds-success', 'var(--ds-positive-ink)');
  return pairs.map(([name, foreground, background, threshold]) => {
    const ratio = contrastRatio(foreground, background);
    return { name, foreground, background, ratio, threshold, pass: ratio >= threshold };
  });
}
