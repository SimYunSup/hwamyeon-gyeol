import { errors, type ElementHandle, type Page } from 'playwright';

export const action = { timeout: 900 };

// Replace one whole value. Typing a digit at a time would commit intermediate
// conversions; fill() would silently move focus back after an error.
export async function replaceFocusedNumber(page: Page, value: number, control: ElementHandle<Element>) {
  const ready = (el: Element) => el instanceof HTMLInputElement && el.type === 'number' &&
    el.matches(':focus:enabled') && !el.readOnly && el.ariaReadOnly !== 'true';
  if (!await control.evaluate(ready)) return false;
  await page.keyboard.press('ControlOrMeta+a');
  if (!await control.evaluate(ready)) return false;
  await page.keyboard.insertText(String(value));
  return true;
}

export function interactionFailure(error: unknown) {
  return error instanceof errors.TimeoutError || error instanceof Error &&
    /not attached to the DOM|not an <input>|not editable|not fillable|Execution context was destroyed|did not change its state/.test(error.message);
}

// A direct key press can focus a covered field. Trial hit testing scrolls it
// into view and checks the actual event recipient without clicking it.
export async function reachable(el: ElementHandle<Element>) {
  try {
    await el.click({ ...action, trial:true });
    return true;
  } catch (error) {
    if (!interactionFailure(error)) throw error;
    return false;
  }
}
