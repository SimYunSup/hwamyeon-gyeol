import type { Page } from 'playwright';

export type StateCheck = {
  from: string;
  property: 'checked' | 'pressed' | 'selected' | 'expanded' | 'open' | 'value';
  result: 'kept' | 'changed' | 'unknown';
};

type Reading = { identity: string[]; value: string | string[] };

// This function is serialized into the page. Readings are held only by the
// returned callback, never written to the page, storage, or a report.
function readState(matches: Element[], property: StateCheck['property']): Reading | null {
  if (matches.length !== 1) return null;
  const el = matches[0];
  const input = el instanceof HTMLInputElement ? el : null;
  const select = el instanceof HTMLSelectElement ? el : null;
  const option = el instanceof HTMLOptionElement ? el : null;
  const role = el.getAttribute('role')?.toLowerCase() ?? '';
  const type = input?.type ?? '';
  const subject = option ? option.closest<Element>('select') : el;
  if (!subject || el.closest('[hidden],[inert],[aria-hidden="true"]')) return null;
  const rendered = (node: Element) => {
    if (!node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) return false;
    const box=node.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    for (let current:Element|null=node; current; current=current.assignedSlot ?? current.parentElement ??
        (current.parentNode instanceof ShadowRoot ? current.parentNode.host : null)) {
      if (current.matches('[hidden],[inert],[aria-hidden=true i]')) return false;
      const style=getComputedStyle(current);
      if (style.clip!=='auto' || style.clipPath!=='none') return false;
    }
    return true;
  };
  // Opacity/clip-hidden native choices can still be presented by a visible label.
  const choice = input && (type === 'checkbox' || type === 'radio');
  const labelVisible = choice && [...(input.labels ?? [])].some(label =>
    !label.closest('[hidden],[inert],[aria-hidden="true"]') && rendered(label));
  if (choice && !labelVisible) {
    const box = subject.getBoundingClientRect(), style = getComputedStyle(subject);
    if (box.width < 4 || box.height < 4 || style.clip !== 'auto' || style.clipPath !== 'none') return null;
  }
  if (!rendered(subject)) {
    if (!choice || !labelVisible || !subject.getClientRects().length) return null;
    for (let parent = subject.parentElement; parent; parent = parent.parentElement) {
      if (Number(getComputedStyle(parent).opacity) === 0) return null;
    }
    const style = getComputedStyle(subject);
    if (style.display === 'none' || style.visibility !== 'visible') return null;
  }
  if (input && ['password', 'hidden', 'file'].includes(type)) return null;
  const identity = [el.tagName, type, role, el.id, el.getAttribute('name') ?? ''];
  if (choice || option) identity.push(el.getAttribute('value') ?? '');
  const credential = /password|passwd|secret|token|api[-_]?key|access[-_]?key|credential|auth(?:entication|orization)?[-_]?code|one[-_]?time|otp|(?:^|[-_ ])cc[-_]|credit[-_]?card/i;
  if (input || select || el instanceof HTMLTextAreaElement) {
    if ([...identity, el.getAttribute('autocomplete') ?? ''].some(part => credential.test(part))) return null;
  }
  const aria = (name: string, allowed: string[]) => {
    const value = el.getAttribute(name);
    return value !== null && allowed.includes(value) ? value : null;
  };
  let value: string | string[] | null = null;
  switch (property) {
    case 'checked':
      if (choice) value = input.indeterminate ? 'mixed' : String(input.checked);
      else if (['checkbox', 'radio', 'switch', 'menuitemcheckbox', 'menuitemradio'].includes(role))
        value = aria('aria-checked', role === 'checkbox' || role === 'menuitemcheckbox' ? ['true', 'false', 'mixed'] : ['true', 'false']);
      break;
    case 'pressed':
      if (el instanceof HTMLButtonElement || role === 'button') value = aria('aria-pressed', ['true', 'false']);
      break;
    case 'selected':
      if (option) value = String(option.selected);
      else if (['option', 'tab', 'row', 'gridcell', 'treeitem'].includes(role)) value = aria('aria-selected', ['true', 'false']);
      break;
    case 'expanded':
      if (['button', 'combobox', 'row', 'treeitem', 'menuitem', 'listbox'].includes(role) ||
          el instanceof HTMLButtonElement || input?.type === 'button')
        value = aria('aria-expanded', ['true', 'false']);
      break;
    case 'open':
      if (el instanceof HTMLDetailsElement || el instanceof HTMLDialogElement) value = String(el.open);
      else if (el instanceof HTMLElement && el.tagName === 'SUMMARY' && el.parentElement instanceof HTMLDetailsElement)
        value = String(el.parentElement.open);
      break;
    case 'value':
      if (input && !['checkbox', 'radio', 'button', 'submit', 'reset', 'image'].includes(type)) value = input.value;
      else if (el instanceof HTMLTextAreaElement) value = el.value;
      else if (select) value = select.multiple
        ? [...select.selectedOptions].map(item => item.value).sort()
        : select.value;
      else if (['slider', 'spinbutton', 'progressbar', 'meter'].includes(role)) value = el.getAttribute('aria-valuenow');
      break;
  }
  return value === null ? null : { identity, value };
}

export async function rememberState(page: Page, from: string, selector: string, property: StateCheck['property']): Promise<(current?: Page) => Promise<StateCheck>> {
  const observe = (target: Page) => target.isClosed() ? null : target.locator(selector).evaluateAll(readState,property);
  const baseline = await observe(page);
  return async (current = page) => {
    const later = baseline && await observe(current);
    let result: StateCheck['result'] = 'unknown';
    if (baseline && later && baseline.identity.every((part, i) => part === later.identity[i])) {
      const before = baseline.value, after = later.value;
      const equal = Array.isArray(before) && Array.isArray(after)
        ? before.length === after.length && before.every((part, i) => part === after[i])
        : typeof before === 'string' && typeof after === 'string' && before === after;
      result = !equal ? 'changed' : before.length ? 'kept' : 'unknown';
    }
    return { from, property, result };
  };
}

export function isStateCheck(value: unknown): value is StateCheck {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entry = value as Record<string, unknown>;
  return Reflect.ownKeys(entry).length === 3 && ['from', 'property', 'result'].every(key => Object.hasOwn(entry, key)) &&
    typeof entry.from === 'string' && entry.from.trim() === entry.from && entry.from.length > 0 &&
    ['checked', 'pressed', 'selected', 'expanded', 'open', 'value'].includes(entry.property as string) &&
    ['kept', 'changed', 'unknown'].includes(entry.result as string);
}
