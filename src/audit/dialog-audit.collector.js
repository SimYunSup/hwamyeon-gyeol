// 로컬 브라우저의 DevTools Snippet 또는 제품 테스트 페이지에서 실행한다.
// 이벤트를 전송하거나 DOM, 초점, 키의 기본 동작을 변경하지 않는다.
globalThis.startDialogAudit = function startDialogAudit({ scenario, opener, dialog, first, last, closeButton, returnTo }) {
  const select = (root, selector) => selector ? root.querySelectorAll(selector) : [];
  if (![scenario, opener, dialog].every(value => typeof value === 'string' && value.trim())) {
    throw new Error('scenario, opener, dialog 문자열이 필요합니다.');
  }
  for (const selector of [opener, dialog, first, last, closeButton, returnTo]) {
    if (selector !== undefined && (typeof selector !== 'string' || !selector.trim())) throw new Error('잘못된 선택자');
    select(document, selector); // 문법 오류는 수집 시작 전에 알린다.
  }
  const unique = (root, selector) => {
    const matches = select(root, selector);
    return matches.length === 1 ? matches[0] : null;
  };
  const trigger = unique(document, opener);
  if (!trigger) throw new Error('현재 화면에서 opener는 정확히 한 요소를 가리켜야 합니다.');
  const trace = {
    schema: 'dialog-keys/1', scenario, browser: navigator.userAgent,
    viewport: [innerWidth, innerHeight], selectors: { opener, dialog, first, last, closeButton, returnTo }, steps: [],
  };
  function snapshot() {
    const matches = select(document, dialog);
    const root = matches.length === 1 ? matches[0] : null;
    const rendered = root && root.getClientRects().length && getComputedStyle(root).visibility === 'visible';
    const state = matches.length > 1 ? 'unknown' : rendered ? 'open' : 'closed';
    const focus = document.activeElement;
    const known = document.hasFocus() && focus && !focus.shadowRoot && !focus.matches('iframe,frame');
    const at = target => known && target?.isConnected ? target === focus : null;
    const within = selector => root ? at(unique(root, selector)) : null;
    return {
      state, inside: known && state === 'open' ? root.contains(focus) : null,
      opener: at(trigger), first: within(first), last: within(last), closeButton: within(closeButton),
      returnTarget: at(returnTo ? unique(document, returnTo) : trigger),
    };
  }
  let pending = null;
  let phase = 'ready';
  const listeners = new AbortController();
  function stop() {
    listeners.abort();
    pending = null;
    phase = 'done';
  }
  function checkpoint() {
    if (!pending) return;
    if (pending.released && document.hasFocus()) pending.step.after = snapshot();
    if (pending.step.action === 'dismiss') stop();
    pending = null;
  }
  function interrupt() {
    if (phase !== 'ready') stop(); // 포인터 입력·문서 이탈 전후의 초점을 같은 키의 결과로 묶지 않는다.
  }
  function keydown(event) {
    if (!event.isTrusted) return;
    if (event.repeat || event.isComposing) { interrupt(); return; }
    checkpoint(); // 다음 키의 기본 동작 전에 이전 키의 결과를 관찰한다.
    if (phase === 'done' || event.key === 'Shift') return;
    if (event.altKey || event.ctrlKey || event.metaKey) { interrupt(); return; }
    const activate = !event.shiftKey && (event.key === 'Enter' || event.key === ' ');
    if (!activate && event.key !== 'Tab' && event.key !== 'Escape') { interrupt(); return; }
    const before = snapshot();
    let action;
    if (phase === 'ready') {
      if (!activate || before.opener !== true || before.state !== 'closed') return;
      action = 'open';
      phase = 'recording';
    } else {
      if (before.state !== 'open') { stop(); return; }
      if (event.key === 'Tab') action = event.shiftKey ? 'backward' : 'forward';
      else if (before.inside === true && (closeButton ? activate && before.closeButton === true : !event.shiftKey && event.key === 'Escape')) action = 'dismiss';
      else { stop(); return; } // 의도하지 않은 컨트롤을 실행했다면 별도 세션으로 재측정한다.
    }
    const step = { action, key: action === 'backward' ? 'Shift+Tab' : event.key, before, after: null };
    trace.steps.push(step);
    pending = { step, key: event.key, released: false };
  }
  const capture = { capture: true, signal: listeners.signal };
  window.addEventListener('keydown', keydown, capture);
  window.addEventListener('keyup', event => {
    if (event.isTrusted && pending?.key === event.key) pending.released = true;
  }, capture);
  window.addEventListener('pointerdown', event => { if (event.isTrusted) interrupt(); }, capture);
  window.addEventListener('blur', interrupt, { signal: listeners.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); }, { signal: listeners.signal });
  return { checkpoint, stop, trace: () => structuredClone(trace) };
};
