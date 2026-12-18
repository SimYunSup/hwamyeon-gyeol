import type { ScreenSurvey } from './observe-screen.ts';

export function surveyPanel(survey?: ScreenSurvey): string {
  if (!survey) return '';
  const { pages, scope } = survey;
  const escape = (text: string) =>
    text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const labels = { captured: '관찰', duplicate: '중복', skipped: '제외', failed: '실패', pending: '한도 초과' };
  const counts = { captured: 0, duplicate: 0, skipped: 0, failed: 0, pending: 0 };
  const screens = new Map<number, string>();
  for (const page of pages) {
    counts[page.result]++;
    if (page.result === 'captured') screens.set(page.screen!, page.name);
  }
  const rows = pages.map(({ name, result, from, screen, reason, manual }, index) => {
    const badge = result === 'captured' ? 'observed' : result === 'duplicate' ? 'alias' : '';
    const origin = manual ? '수동 상태' : from === undefined ? '지정 경로' : `${Number(from) + 1}번에서 발견`;
    const detail = screen === undefined ? escape(reason ?? '')
      : `화면 ${Number(screen) + 1}` + (result === 'duplicate' ? ` · <bdi>${escape(screens.get(screen)!)}</bdi>` : '');
    return `<li><b class="${badge}">${labels[result]}</b><div>${index + 1}. <bdi>${escape(name)}</bdi></div>
      <small>${origin}</small><span>${detail}</span></li>`;
  });
  const partial = counts.skipped + counts.failed + counts.pending > 0;
  return `<section id="survey" aria-labelledby="surveyTitle">
    <div>
      <h2 id="surveyTitle">관찰 범위 <small>${scope === 'site' ? '지정 경로와 내부 링크' : '지정 경로만'}</small>${partial ? '<em>일부 미확인</em>' : ''}</h2>
      <div class="survey-counts"><span>경로·상태 <b>${pages.length}</b></span><span>고유 화면 <b>${counts.captured}</b></span></div>
      <p>중복 ${counts.duplicate} · 제외 ${counts.skipped} · 실패 ${counts.failed} · 한도 초과 ${counts.pending}</p>
    </div>
    <ol tabindex="0" aria-label="경로별 관찰 결과">${rows.join('')}</ol>
  </section>`;
}
