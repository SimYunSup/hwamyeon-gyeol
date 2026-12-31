import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { chromium } from 'playwright';

// Exercise the actual browser module rather than a catalog rendering or a copied implementation.
test('reusable controls preserve focus, announce changes, and recover from invalid input', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.route('http://localhost/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({
      contentType: 'text/html', body: '<!doctype html><html lang="ko"><body></body></html>',
    });
    if (!path.endsWith('.ts')) return route.abort();
    const source = readFileSync(new URL('..' + path, import.meta.url), 'utf8');
    return route.fulfill({ contentType: 'text/javascript', body: stripTypeScriptTypes(source) });
  });
  await page.goto('http://localhost/');
  page.setDefaultTimeout(3000);
  await page.addStyleTag({ content: readFileSync(new URL('../system/styles.css', import.meta.url), 'utf8') });

  // Browser module imports must execute in Chromium, not the Node test runner.
  await t.test('hover-only disclosures dismiss from outside focus and release Escape on unmount', async () => {
    await page.evaluate(async () => {
      const { tooltip, linkDropdown } = await import('../system/index.ts');
      const outside = document.createElement('button');
      outside.textContent = 'Outside';
      outside.id = 'outside';
      const info = document.createElement('button');
      info.textContent = 'Info';
      info.onfocus = () => { outside.textContent = 'Info focused'; };
      document.body.append(outside, tooltip(info, 'Help'), linkDropdown('Other pages', '/one', [
        { name: 'One', href: '/one' }, { name: 'Two', href: '/two' },
      ]));
    });
    const outside = page.locator('#outside');
    const tipRoot = page.locator('.ds-tooltip');
    const tip = tipRoot.getByRole('tooltip', { includeHidden: true });
    const dropdown = page.locator('.ds-link-dropdown');
    await outside.focus();
    await tipRoot.getByRole('button', { name: 'Info' }).hover();
    assert.equal(await tip.isVisible(), true);
    await outside.press('Escape');
    assert.equal(await tip.isVisible(), false);
    assert.equal(await outside.evaluate((el) => document.activeElement === el), true);
    await tipRoot.getByRole('button').focus();
    assert.equal(await outside.innerText(), 'Info focused');
    assert.equal(await tip.isVisible(), true);
    await tipRoot.getByRole('button').press('Escape');
    assert.equal(await tip.isVisible(), false);
    assert.equal(await tipRoot.getByRole('button').evaluate((el) => document.activeElement === el), true);
    await outside.hover();
    await dropdown.getByRole('link', { name: 'One' }).first().hover();
    assert.equal(await dropdown.getByRole('button').getAttribute('aria-expanded'), 'true');
    await outside.focus();
    await outside.press('Escape');
    assert.equal(await dropdown.getByRole('button').getAttribute('aria-expanded'), 'false');
    assert.equal(await outside.evaluate((el) => document.activeElement === el), true);
    await dropdown.getByRole('button').click();
    await dropdown.getByRole('button').press('ArrowDown');
    assert.equal(await dropdown.getByRole('link', { name: 'One' }).last().evaluate((el) => document.activeElement === el), true);
    await dropdown.getByRole('link', { name: 'One' }).last().press('Escape');
    assert.equal(await dropdown.getByRole('button').getAttribute('aria-expanded'), 'false');
    assert.equal(await dropdown.getByRole('button').evaluate((el) => document.activeElement === el), true);
    await dropdown.getByRole('button').click();
    await dropdown.evaluate((el) => el.remove());
    await tipRoot.getByRole('button').focus();
    await tipRoot.evaluate((el) => el.remove());
    // Removed overlays must not consume Escape from the next dialog.
    await page.evaluate(() => {
      const dialog = document.createElement('dialog');
      dialog.append(document.createElement('button'));
      document.body.append(dialog);
      dialog.showModal();
    });
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({ state: 'hidden' });
  });

  await t.test('stepper retains boundary focus and keeps invalid text with recoverable feedback', async () => {
    await page.evaluate(async () => {
      const { stepper } = await import('../system/index.ts');
      const root = stepper({ label: 'Quantity', min: 1, max: 2, value: 1,
        onChange: (value) => { document.body.dataset.quantity = String(value); } });
      document.body.replaceChildren(root);
    });
    const input = page.getByRole('spinbutton', { name: 'Quantity' });
    const minus = page.getByRole('button', { name: 'Quantity 줄이기' });
    const plus = page.getByRole('button', { name: 'Quantity 늘리기' });
    await minus.focus();
    await minus.press('Enter');
    assert.equal(await minus.evaluate((el) => document.activeElement === el), true);
    assert.equal(await minus.getAttribute('aria-disabled'), 'true');
    assert.equal(await input.inputValue(), '1');
    await input.fill('99');
    await input.press('Enter');
    assert.equal(await input.inputValue(), '99');
    assert.equal(await input.getAttribute('aria-invalid'), 'true');
    assert.match(await page.locator('.ds-stepper-feedback').textContent() ?? '', /1부터 2까지/);
    await plus.click();
    assert.equal(await input.evaluate((el) => document.activeElement === el), true);
    assert.equal(await page.locator('body').getAttribute('data-quantity'), null);
    await input.press('Escape');
    assert.equal(await input.inputValue(), '1');
    assert.equal(await input.getAttribute('aria-invalid'), null);
    await plus.focus();
    await plus.press('Space');
    assert.equal(await plus.evaluate((el) => document.activeElement === el), true);
    assert.equal(await plus.getAttribute('aria-disabled'), 'true');
    assert.equal(await input.inputValue(), '2');
    assert.equal(await page.locator('body').getAttribute('data-quantity'), '2');
    await plus.press('Enter');
    assert.equal(await input.inputValue(), '2');
  });

  await t.test('carousel names every control and announces navigation without moving boundary focus', async () => {
    await page.evaluate(async () => {
      const { carousel } = await import('../system/index.ts');
      const items = ['First', 'Second', 'Third'].map((name) => {
        const item = document.createElement('div'); item.textContent = name; return item;
      });
      document.body.replaceChildren(carousel('Documents', items));
    });
    const next = page.getByRole('button', { name: '다음 묶음' });
    const prev = page.getByRole('button', { name: '이전 묶음' });
    await page.getByRole('button', { name: '총 3개 중 2번째 묶음' }).press('Enter');
    assert.equal(await page.locator('.ds-carousel-track > :not([hidden])').textContent(), 'Second');
    await prev.press('Enter');
    assert.equal(await prev.getAttribute('aria-disabled'), 'true');
    await next.focus();
    await next.press('Enter');
    await next.press('Enter');
    assert.equal(await page.locator('.ds-carousel-status').textContent(), '3개 중 3번째 묶음');
    assert.equal(await page.locator('.ds-carousel-track > :not([hidden])').textContent(), 'Third');
    assert.equal(await next.getAttribute('aria-disabled'), 'true');
    assert.equal(await next.evaluate((el) => document.activeElement === el), true);
    await next.press('Space');
    assert.equal(await page.locator('.ds-carousel-status').textContent(), '3개 중 3번째 묶음');
    assert.equal(await next.evaluate((el) => document.activeElement === el), true);
  });

  await t.test('required instructions, rating shape, tabs, and native modal focus return', async () => {
    await page.evaluate(async () => {
      const { field, ratingInput, tabs, modal, button, notification } = await import('../system/index.ts');
      const name = field({ id: 'name', label: 'Name', required: true });
      const panels = ['One', 'Two'].map((text) => {
        const panel = document.createElement('p'); panel.textContent = text; return panel;
      });
      const dialog = modal({ id: 'example', title: 'Details', content: document.createTextNode('Text') });
      const opener = button('Open', { onClick: () => dialog.showModal() });
      const notice = notification();
      notice.show('Saved', { label: 'Undo', run: () => { document.body.dataset.undone = 'true'; } });
      document.body.replaceChildren(name.root, ratingInput('Rating', 0, undefined, { count: 3, max: 3 }),
        tabs('Sections', panels.map((panel, i) => ({ label: `Tab ${i + 1}`, panel }))), opener, dialog, notice.root);
    });
    assert.equal(await page.getByRole('textbox', { name: 'Name (필수)' }).getAttribute('required'), '');
    const stars = page.locator('.ds-rating-input label');
    assert.deepEqual(await stars.allTextContents(), ['☆', '☆', '☆']);
    await page.getByRole('radio', { name: '2점' }).check();
    assert.deepEqual(await stars.allTextContents(), ['★', '★', '☆']);
    assert.equal(await page.getByRole('radio', { name: '2점' }).isChecked(), true);
    const first = page.getByRole('tab', { name: 'Tab 1' });
    await first.focus();
    await first.press('ArrowRight');
    assert.equal(await page.getByRole('tab', { name: 'Tab 2' }).getAttribute('aria-selected'), 'true');
    assert.equal(await page.getByRole('tabpanel').textContent(), 'Two');
    const opener = page.getByRole('button', { name: 'Open' });
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Details' });
    assert.equal(await dialog.isVisible(), true);
    await dialog.getByRole('button', { name: '닫기' }).press('Escape');
    assert.equal(await dialog.isVisible(), false);
    assert.equal(await opener.evaluate((el) => document.activeElement === el), true);
    await page.getByRole('button', { name: 'Undo' }).press('Enter');
    assert.equal(await page.locator('.ds-message').evaluate((el) => document.activeElement === el), true);
    assert.equal(await page.locator('.ds-message [role=status]').textContent(), '알림이 닫혔습니다.');
    assert.equal(await page.locator('body').getAttribute('data-undone'), 'true');
    assert.equal(await page.getByRole('button', { name: 'Undo' }).count(), 0);
  });

  await t.test('selection and switch states remain distinguishable without color', async () => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.evaluate(async () => {
      const { chips, selection, toggleSwitch } = await import('../system/index.ts');
      const result = document.createElement('output');
      document.body.replaceChildren(
        chips('group', '종류', [{ label: '도서', value: 'book' }], true),
        selection('정렬', ['제목', '날짜'], index => { result.value = String(index); }),
        toggleSwitch('알림', false, enabled => { result.value = enabled ? '켜짐' : '꺼짐'; }),
        result,
      );
    });
    const checkbox = page.getByRole('checkbox', { name: '도서' });
    await checkbox.press('Space');
    assert(await checkbox.evaluate(el => {
      const label = el.parentElement!;
      return getComputedStyle(label).outlineStyle !== 'none' &&
        getComputedStyle(label, '::before').borderRightStyle === 'solid';
    }));
    await page.getByRole('button', { name: '날짜' }).press('Enter');
    assert.equal(await page.getByRole('button', { pressed: true }).evaluate(el =>
      getComputedStyle(el).textDecorationLine), 'underline');
    const toggle = page.getByRole('switch', { name: '알림' });
    const off = await toggle.evaluate(el => getComputedStyle(el, '::before').borderInlineStartWidth);
    await toggle.press('Space');
    const on = await toggle.evaluate(el => getComputedStyle(el, '::before').borderInlineStartWidth);
    assert.notEqual(off, on);
    assert.equal(await page.getByRole('status').innerText(), '켜짐');
    await page.emulateMedia({ forcedColors: 'none' });
  });

  await t.test('notification restores its opener across shadow boundaries but respects callback focus', async () => {
    await page.evaluate(async () => {
      const { notification } = await import('../system/index.ts');
      document.body.replaceChildren();
      const host = document.createElement('div');
      const shadow = host.attachShadow({ mode: 'open' });
      const trigger = document.createElement('button');
      trigger.textContent = 'Save';
      const other = document.createElement('button');
      other.textContent = 'Next';
      const notice = notification();
      other.onclick = () => notice.clear();
      let opens = 0;
      trigger.onclick = () => {
        opens++;
        notice.show('Saved', {
          label: 'Undo',
          run: () => {
            if (opens === 1) document.body.dataset.undone = 'yes';
            else other.focus();
          },
        });
      };
      shadow.append(trigger, other, notice.root);
      document.body.append(host);
    });
    const host = page.locator('body > div');
    await host.getByRole('button', { name: 'Save' }).click();
    await host.getByRole('button', { name: 'Undo' }).press('Enter');
    assert.equal(await host.evaluate((el) =>
      el.shadowRoot!.activeElement?.textContent === 'Save'), true);
    assert.equal(await page.locator('body').getAttribute('data-undone'), 'yes');
    await host.getByRole('button', { name: 'Save' }).click();
    await host.getByRole('button', { name: 'Undo' }).press('Enter');
    assert.equal(await host.evaluate((el) =>
      el.shadowRoot!.activeElement?.textContent === 'Next'), true);
    await host.getByRole('button', { name: 'Save' }).click();
    await host.getByRole('button', { name: 'Next' }).click();
    assert.equal(await host.evaluate((el) =>
      el.shadowRoot!.activeElement?.textContent === 'Next'), true);
    assert.equal(await host.getByRole('button', { name: 'Undo' }).count(), 0);
  });
});
