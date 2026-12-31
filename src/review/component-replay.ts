import { createHash } from 'node:crypto';
import { type Browser, type Locator, type Page } from 'playwright';
import { launchIssue, launchReplay } from './behavior-browser.ts';
import { checkOutcome, type CheckAction, type CheckAssertion, type CheckFrame, type CheckTarget, type ComponentCheck, type ComponentRun } from './component-check.ts';

const actionIssue = '시연 영역의 대상을 안전하게 조작할 수 없습니다.';
const targetIssue = '시연 영역에서 이름과 역할이 일치하는 대상을 하나만 찾을 수 없습니다.';
const observationIssue = '요청한 상태를 이 대상에서 확인할 수 없습니다.';
const environmentIssue = '독립된 시연 화면을 준비하거나 기록할 수 없습니다.';
const allowedKeys: Record<string, true> = {
  Tab: true, 'Shift+Tab': true, Space: true, Enter: true, Escape: true,
  ArrowLeft: true, ArrowRight: true, ArrowUp: true, ArrowDown: true,
  Home: true, End: true, PageUp: true, PageDown: true,
};
const actionable: Record<string, true> = {
  button: true, checkbox: true, radio: true, switch: true, tab: true,
  slider: true, spinbutton: true, textbox: true, combobox: true,
};

function target(stage: Locator, address: CheckTarget) {
  return address.role === 'text'
    ? stage.getByText(address.name, { exact: true })
    : stage.getByRole(address.role, { name: address.name, exact: true, includeHidden: true });
}

async function unique(stage: Locator, address: CheckTarget): Promise<Locator | undefined> {
  const found = target(stage, address);
  return await found.count() === 1 ? found : undefined;
}

async function safeAction(page: Page, stage: Locator, action: CheckAction) {
  if (action.kind !== 'click' && action.kind !== 'fill' && action.kind !== 'press') return false;
  if (action.kind === 'press' && !allowedKeys[action.key]) return false;
  if (action.target && !actionable[action.target.role]) return false;
  if (action.kind !== 'press' && !action.target) return false;
  if (action.kind === 'press' && !action.target) {
    const safe = await stage.evaluate((element, key) => {
      const focused = document.activeElement;
      if (focused === document.body && (key === 'Tab' || key === 'Shift+Tab')) return true;
      return !!focused && element.contains(focused) && !focused.closest('a[href]');
    }, action.key);
    if (!safe) return false;
    await page.keyboard.press(action.key);
    return true;
  }
  const found = await unique(stage, action.target!);
  if (!found || !await found.isVisible() || !await found.isEnabled()) return false;
  if (!await found.evaluate(element => !element.closest('a[href]'))) return false;
  if (action.kind === 'fill') {
    if (action.target.role !== 'textbox' && action.target.role !== 'spinbutton') return false;
    await found.fill(action.value);
  } else if (action.kind === 'click') {
    await found.click();
  } else {
    await found.focus();
    await page.keyboard.press(action.key);
  }
  return true;
}

// A missing semantic state is not a false state. In particular, a custom
// control without aria-pressed cannot satisfy an expectation of false.
async function observe(stage: Locator, assertion: CheckAssertion): Promise<CheckFrame['readings'][number]> {
  const found = await unique(stage, assertion.target);
  if (!found) return { issue: targetIssue };
  if (assertion.property === 'visible') return { actual: await found.isVisible() };
  const actual = await found.evaluate((element, property) => {
  const stage = document.querySelector('main .api-stage')!;
  const attrBoolean = (name: string) => {
    const value = element.getAttribute(name);
    return value === 'true' ? true : value === 'false' ? false : undefined;
  };
  switch (property) {
    case 'focused':
      return document.activeElement === element;
    case 'text':
      return (element as HTMLElement).innerText?.trim();
    case 'description': {
      const ids = element.getAttribute('aria-describedby')?.trim().split(/\s+/).filter(Boolean) ?? [];
      if (ids.length) {
        const descriptions = ids.map(id => document.getElementById(id));
        if (descriptions.some(node => !node || !stage.contains(node))) return undefined;
        return descriptions.map(node => node!.textContent?.trim() ?? '').join(' ');
      }
      return element.getAttribute('aria-description') ?? '';
    }
    case 'value':
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)
        return element.value;
      return element.getAttribute('aria-valuetext') ?? element.getAttribute('aria-valuenow') ?? undefined;
    case 'checked':
      if (element instanceof HTMLInputElement && (element.type === 'checkbox' || element.type === 'radio')) return element.checked;
      return attrBoolean('aria-checked');
    case 'selected':
      if (element instanceof HTMLOptionElement) return element.selected;
      return attrBoolean('aria-selected');
    case 'pressed':
      return attrBoolean('aria-pressed');
    case 'expanded':
      return attrBoolean('aria-expanded');
    case 'disabled':
      if (element.matches('button, input, select, textarea, option, optgroup, fieldset'))
        return element.matches(':disabled') || attrBoolean('aria-disabled') === true;
      return attrBoolean('aria-disabled');
    case 'invalid':
      return element.getAttribute('aria-invalid') === 'true';
    case 'valid':
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)
        return element.validity.valid;
      return undefined;
  }
  }, assertion.property);
  return actual === undefined ? { issue: observationIssue } : { actual };
}

async function screenshot(page: Page, stage: Locator) {
  // A modal may be portalled outside the stage. In that case photograph the
  // visible dialog itself instead of capturing the unrelated surrounding page.
  const dialogs = page.getByRole('dialog');
  for (let i = 0, count = await dialogs.count(); i < count; i++) {
    const dialog = dialogs.nth(i);
    if (await dialog.isVisible() && !await dialog.evaluate(element => !!element.closest('main .api-stage')))
      return `data:image/png;base64,${(await dialog.screenshot()).toString('base64')}`;
  }
  return `data:image/png;base64,${(await stage.screenshot()).toString('base64')}`;
}

function invalidFrames(count: number, issue: string): CheckFrame[] {
  return Array.from({ length: count }, () => ({ status: 'invalid', readings: [], issue }));
}

async function caseFrames(browser: Browser, check: ComponentCheck, steps: ComponentCheck['cases'][number]['steps'], preview: string) {
  let page: Page | undefined;
  const frames: CheckFrame[] = [];
  let interrupted = '';
  let transition = false;
  try {
    page = await browser.newPage({
      offline: true, serviceWorkers: 'block', locale: 'ko-KR',
      viewport: { width: check.width, height: 760 },
    });
    page.setDefaultTimeout(1500);
    await page.route('**/*', route => route.abort());
    page.on('request', request => { if (request.isNavigationRequest()) transition = true; });
    page.on('popup', popup => { transition = true; void popup.close(); });
    page.on('framenavigated', frame => {
      if (frame === page?.mainFrame() && frame.url() !== 'about:blank') transition = true;
    });
    await page.setContent(preview, { waitUntil: 'load', timeout: 3000 });
    const stage = page.locator('main .api-stage');
    if (await stage.count() !== 1 || !await stage.isVisible() || transition) throw Error('stage');
    // Native form submissions and link activation are never part of a demo.
    // Prevent their default navigation while preserving component event handlers.
    await page.evaluate(() => {
      document.addEventListener('submit', event => event.preventDefault(), true);
      document.addEventListener('click', event => {
        if (event.target instanceof Element && event.target.closest('a[href]')) event.preventDefault();
      }, true);
    });
    for (const step of steps) {
      if (interrupted) { frames.push({ status: 'invalid', readings: [], issue: interrupted }); continue; }
      try {
        if (step.action && !await safeAction(page, stage, step.action)) {
          frames.push({ status: 'invalid', readings: [], issue: actionIssue, image: await screenshot(page, stage) });
          continue;
        }
        if (transition || page.url() !== 'about:blank') {
          interrupted = '시연 화면을 벗어나려고 하여 검토를 중단했습니다.';
          frames.push({ status: 'invalid', readings: [], issue: interrupted });
          continue;
        }
        const readings: CheckFrame['readings'] = [];
        for (const assertion of step.expect) {
          try { readings.push(await observe(stage, assertion)); }
          catch { readings.push({ issue: observationIssue }); }
        }
        const status = readings.some(reading => reading.issue) ? 'invalid' :
          readings.some((reading, index) => reading.actual !== step.expect[index].expected) ? 'mismatch' : 'match';
        frames.push({ status, readings, image: await screenshot(page, stage) });
      } catch {
        interrupted = environmentIssue;
        frames.push({ status: 'invalid', readings: [], issue: interrupted });
      }
    }
  } catch {
    interrupted = environmentIssue;
  } finally {
    await page?.close().catch(() => {});
  }
  return frames.concat(invalidFrames(steps.length - frames.length, interrupted || environmentIssue));
}

export async function replayComponent(check: ComponentCheck, checkId: string, preview: string): Promise<ComponentRun> {
  const revision = createHash('sha256').update(preview).digest('hex');
  let browser: Browser | undefined;
  try { browser = await launchReplay(); } catch { /* unavailable browser is an invalid run */ }
  const cases: ComponentRun['cases'] = [];
  try {
    for (const item of check.cases) {
      const frames = browser ? await caseFrames(browser, check, item.steps, preview) : invalidFrames(item.steps.length, launchIssue);
      cases.push({ id: item.id, status: checkOutcome(frames), frames });
    }
  } finally {
    await browser?.close().catch(() => {});
  }
  return { schema: 'component-run/1', check, checkId, revision, status: checkOutcome(cases), cases };
}
