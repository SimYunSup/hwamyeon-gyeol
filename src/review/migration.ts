import { applyReviewTheme, type ReviewTheme } from './review-theme.ts';
import type { Scale } from '../screen/screen-scales.ts';

interface Scene {
  title: string;
  detail: string;
  src: string;
  width: number;
  height: number;
  after: HTMLElement;
}

function node(tag: string, css: string, text = '') {
  const el = document.createElement(tag);
  el.className = css;
  el.textContent = text;
  return el;
}

export function migration(service: string, scenes: Scene[], scales: Scale[], theme: ReviewTheme) {
  const board = node('div', 'migration');
  applyReviewTheme(board, scales, theme);
  const style = node(
    'style',
    '',
    `
    body main:has(.migration){width:100%;max-width:none;margin:0;padding:0}
    .migration{--ds-md:40px;--ds-sm:32px;--ds-lg:48px;--ds-xl:56px;--ds-shadow-1:none;background:#fff;color:#1c2634;font:16px/1.55 var(--ds-font);padding:32px 40px 38px;border-top:5px solid var(--ds-brand)}
    .migration .m-head,.migration .m-caption{display:flex;align-items:baseline;gap:18px;flex-wrap:wrap}
    .migration .m-head{margin-bottom:20px}.migration .m-head h1{font-size:31px;letter-spacing:-1.3px}
    .migration .m-head b,.migration .m-caption b{color:var(--ds-neutral-ink)}
    .migration .m-target{color:var(--ds-accent-ink)}
    .migration .m-head small{margin-left:auto}.migration .m-head small,.migration .m-caption span{font-size:15px;color:#526274}
    .migration .m-caption{padding:18px 0 12px;border-top:1px solid #cfd7df}.m-caption b{font-size:20px}
    .migration .m-pair{display:grid;grid-template-columns:1fr 1fr;column-gap:32px;margin-bottom:26px}
    .migration .m-pair>div{min-width:0}.migration .m-name{padding:0 0 9px;font-weight:700;font-size:16px}
    .migration .m-view{display:flex;align-items:center;justify-content:center;min-width:0;box-shadow:0 0 0 1px #dee3e8;background:white;position:relative}
    .migration .m-view>div{flex:none;max-width:none;box-sizing:border-box}.migration .m-view>div>img.m-original{display:block;max-width:none;width:100%}
    .migration .m-after .ds-button{border-radius:var(--ds-button-radius,var(--ds-radius-sm));border:1px solid transparent;min-height:var(--ds-md);font:600 14px/1.3 var(--ds-font);padding:6px 16px}
    .migration .m-after .ds-badge{border-radius:var(--ds-badge-radius,var(--ds-pill))}
    .migration .m-after .ds-button[data-size=xs]{min-height:var(--ds-xs);padding:2px var(--ds-space-2);font-size:12px}
    .migration .m-after .ds-button[data-size=sm]{min-height:var(--ds-sm);padding:4px 10px}
    .migration .m-after .ds-button[data-size=lg]{min-height:var(--ds-lg);font-size:16px}
    .migration .m-after .ds-button[data-size=xl]{min-height:var(--ds-xl);font-size:17px}
    .migration .m-after .ds-button[data-icon-only]{padding:0}
    .migration .m-after .ds-button[data-variant=primary]{background:var(--ds-brand);color:var(--ds-on-brand)}
    .migration .m-after .ds-button[data-variant=outline]{color:var(--ds-neutral-ink);background:var(--ds-neutral-surface);border-color:var(--ds-line)}
    .migration .m-after .ds-button[data-variant=soft]{background:var(--ds-subtle);color:var(--ds-accent-ink)}
    .migration .m-after .ds-button:enabled:hover{filter:brightness(.94)}
    .migration .m-after .ds-button:disabled{background:#edeff3;color:#7d8590;opacity:1}
    .migration .m-after .ds-button[data-icon-only],.migration .m-after .ds-stepper .ds-button{padding:0}
    @media(max-width:800px){.migration{padding:20px 12px}.migration .m-pair{grid-template-columns:1fr}.migration .m-pair .m-target{grid-row:3;margin-top:20px}.migration .m-head small{margin-left:0}}
  `,
  );
  document.head.append(style);
  const header = node('div', 'm-head');
  header.append(
    node('b', '', service + '　/　02'),
    node('h1', '', '기존 화면과 수정안'),
    node('small', '', '같은 내용과 상태 · 왼쪽은 원본 캡처, 오른쪽은 디자인 시스템 적용 시안'),
  );
  board.append(header);
  const resize = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const frame = entry.target.firstElementChild as HTMLElement;
      const zoom = Math.min(1, entry.contentRect.width / parseInt(frame.style.width));
      frame.style.zoom = String(zoom);
    }
  });
  for (const scene of scenes) {
    const title = node('div', 'm-caption');
    title.append(node('b', '', scene.title), node('span', '', scene.detail));
    const pair = node('div', 'm-pair');
    for (const label of ['기존 화면', '수정안'])
      pair.append(node('div', label === '수정안' ? 'm-name m-target' : 'm-name', label));
    const original = new Image();
    original.src = scene.src;
    original.width = scene.width;
    original.height = scene.height;
    original.alt = scene.title + ' 원본';
    original.className = 'm-original';
    for (const content of [original, scene.after]) {
      const view = node('div', 'm-view');
      const frame = node('div', content === original ? 'm-before' : 'm-after');
      frame.style.width = scene.width + 'px';
      frame.append(content);
      view.append(frame);
      pair.append(view);
      resize.observe(view);
    }
    board.append(title, pair);
  }
  return board;
}
