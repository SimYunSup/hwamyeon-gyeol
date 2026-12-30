import { surfaceLabel, type ScreenSurvey, type Snapshot } from './observe-screen.ts';

export function surveyPanel(survey?: ScreenSurvey, limits?: Snapshot['surfaceLimits']): string {
  if (!survey) {
    const restricted = limits?.flatMap((limit,i) => limit ? [`화면 ${i+1} · ${surfaceLabel(limit)}`] : []);
    return restricted?.length ? `<section id="survey" aria-label="관찰 범위"><h2>관찰 범위 <em>일부 미확인</em></h2><p>${restricted.join(' / ')}</p></section>` : '';
  }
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
  const limited = pages.filter(page => page.structureOnly).length;
  let incomplete = 0, blocked = 0;
  const rows = pages.map(({ name, result, from, screen, reason, manual, structureOnly }, index) => {
    const surface = screen === undefined ? null : limits?.[screen];
    const limitedView = screen === undefined || surface;
    const partial = limitedView || structureOnly;
    if (limitedView) blocked++;
    if (partial) incomplete++;
    const badge = partial ? '' : result === 'captured' ? 'observed' : 'alias';
    const origin = manual ? '수동 상태' : from === undefined ? '지정 경로' : `${Number(from) + 1}번에서 발견`;
    const detail = screen === undefined ? escape(reason ?? '')
      : `<button type="button" data-screen="${screen}" aria-label="${index+1}번 경로 · 화면 ${screen+1} 구성 보기">화면 ${screen+1}</button>` +
        (result === 'duplicate' ? ` · <bdi>${escape(screens.get(screen)!)}</bdi>` : '');
    const state = result === 'duplicate' && partial ? '구성 중복' : labels[result];
    return `<li${partial ? ' data-incomplete' : ''}${limitedView ? ' data-limited' : ''}><b class="${badge}">${state}</b><div>${index + 1}. <bdi>${escape(name)}</bdi></div>
      <small>${origin}</small><span>${detail}${surface ? ` · ${surfaceLabel(surface)}` : ''}${structureOnly ? ' · 구조만' : ''}</span></li>`;
  });
  return `<details id="survey"${incomplete ? ' open' : ''}>
    <summary>관찰 범위 <span>경로·상태 ${pages.length}개 · 고유 화면 ${counts.captured}개</span>${incomplete ? '<em>일부 미확인</em>' : ''}</summary>
    <div class="survey-summary">
      <p>${scope === 'site' ? '지정 경로와 내부 링크' : '지정 경로만'} · 중복 ${counts.duplicate} · 제외 ${counts.skipped} · 실패 ${counts.failed} · 한도 초과 ${counts.pending}</p>
      <p>경로 방문만으로 조작 결과나 다음 단계의 상태 유지를 확인할 수 없습니다.</p>
      ${limited ? `<p>구조만 ${limited}개 · 연락처나 쿼리값 보호를 위해 문구와 이미지를 제외했습니다.</p>` : ''}
      ${incomplete && incomplete < pages.length ? `<label><input type="checkbox" id="onlyIncomplete"> 미확인·제한 ${incomplete}개만 보기</label>`
        : blocked && blocked < pages.length ? `<label><input type="checkbox" id="onlyIncomplete" data-limited="true"> 미수집·일부 화면 ${blocked}개만 보기</label>` : ''}
    </div>
    <ol tabindex="0" aria-label="경로별 관찰 결과">${rows.join('')}</ol>
  </details>`;
}
