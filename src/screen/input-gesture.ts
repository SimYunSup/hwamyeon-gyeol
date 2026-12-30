import { errors, type ElementHandle } from 'playwright';

export const action = { timeout: 900 };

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
