import type { Page } from 'playwright';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkRender } from '../audit/render-audit.ts';
import { buttonSizes } from '../../system/index.ts';

async function captureInventory(page: Page, dir: string) {
  const clips = await page.locator('.current-system').evaluate(async (root) => {
    await Promise.all([...root.querySelectorAll('img')].map((image) => image.decode()));
    const bounds = root.getBoundingClientRect();
    const x = Math.floor(bounds.left + scrollX);
    const width = Math.ceil(bounds.right + scrollX) - x;
    let y = Math.floor(bounds.top + scrollY);
    const clips = [];
    // Full inventories can exceed Chromium's image limits. Break between grid
    // rows rather than dropping samples or cutting through a source image.
    for (const card of root.querySelectorAll('.measure-row')) {
      const rect = card.getBoundingClientRect();
      if (rect.bottom + scrollY - y <= 12_000) continue;
      const next = Math.floor(rect.top + scrollY);
      clips.push({ x, y, width, height: next - y });
      y = next;
    }
    clips.push({ x, y, width, height: Math.ceil(bounds.bottom + scrollY) - y });
    return clips;
  });
  for (const [i, clip] of clips.entries()) {
    const suffix = i ? `-${String(i + 1).padStart(2, '0')}` : '';
    await page.screenshot({
      path: join(dir, `01-현행${suffix}.png`), fullPage: true, clip, animations: 'disabled',
    });
  }
}

// Run only on a local prototype, not the observed service.
export async function captureBasics(page: Page, dir: string) {
  const board = page.locator('.baseboard'),
    sheet = page.locator('.ramps');
  const { expected, pieces } = await board.evaluate((root) => ({
    expected: JSON.parse(root.getAttribute('data-components') ?? 'null') as unknown,
    pieces: [...root.querySelectorAll<HTMLElement>('.piece')].map(({ dataset }) => ({
      code: dataset.component, source: dataset.source,
    })),
  }));
  assert.ok(Array.isArray(expected) && expected.every((code) => typeof code === 'string' && code.trim()));
  const components = new Set<string>(expected);
  assert.equal(components.size, expected.length);
  assert.deepEqual(pieces.map(({ code }) => code).sort(), expected.sort());
  for (const { code, source } of pieces) assert.ok(source?.trim(), `${code}: 참고 화면이 없습니다.`);
  const piece = (code: string) => board.locator(`.piece[data-component="${code}"]`);
  if (components.has('Text input'))
    assert.notEqual(
      await board.locator('#base-input').evaluate((el) => getComputedStyle(el).borderWidth),
      '0px',
    );
  if (components.has('Input group')) {
    const inline = board.locator('#base-inline');
    await inline.focus();
    assert.equal(await inline.evaluate((el) => getComputedStyle(el).borderWidth), '0px');
    assert.notEqual(
      await board.locator('.ds-input-group').evaluate((el) => getComputedStyle(el).outlineStyle),
      'none',
    );
    await inline.fill('example.org');
    assert.equal(await inline.inputValue(), 'example.org');
    await inline.fill('');
  }
  if (components.has('Button')) {
    const rows = await piece('Button').getByRole('group').evaluateAll((groups) =>
      groups.map((group) => [...group.querySelectorAll('button')].map((button) => ({
        size: button.dataset.size,
        label: button.ariaLabel || button.lastChild?.textContent,
        variant: button.dataset.variant,
        disabled: button.disabled,
        iconOnly: button.hasAttribute('data-icon-only'),
      }))));
    assert.equal(rows.length, buttonSizes.length);
    assert.ok(rows[0].length && rows[0].every(({ label }) => label?.trim()));
    for (const [i, size] of buttonSizes.entries())
      assert.deepEqual(rows[i], rows[0].map((form) => ({ ...form, size })));
  }
  if (components.has('Badge'))
    assert.equal(await board.locator('.ds-badge:is(button,a,[tabindex])').count(), 0);
  const scales = await sheet
    .locator('.scale-line')
    .evaluateAll((rows) => rows.map((r) =>
      [...r.querySelectorAll('.sample-stop')].filter((step) => step.checkVisibility()).length));
  assert.ok(scales.length && scales.every((length) => length === 12), '모든 계열에 12단계가 필요합니다.');
  assert.equal(await sheet.locator('[data-pass=false]').count(), 0, '대비 미달 토큰 조합이 있습니다.');
  const memo = board.locator('#sample-note');
  const note = '내용을 확인하고 싶습니다.';
  if (components.has('Textarea')) await memo.fill(note);
  if (components.has('Toast')) {
    const toast = piece('Toast');
    if (components.has('Textarea')) await toast.getByRole('button', { name: '메모 임시 보관' }).click();
    else {
      await toast.getByRole('button', { name: '알림 표시' }).click();
      assert.ok(await toast.getByRole('status').isVisible());
    }
  }
  if (components.has('Snackbar')) {
    await piece('Snackbar').getByRole('button', { name: '메모 지우기' }).click();
    if (components.has('Textarea')) assert.equal(await memo.inputValue(), '');
    else assert.equal(await piece('Snackbar').locator('output').textContent(), '');
  }
  const tip = piece('Tooltip').getByRole('button');
  if (components.has('Dialog'))
    await board.locator('.ds-dialog').evaluate((dialog: HTMLDialogElement) => dialog.show());
  if (components.has('Tooltip')) {
    await tip.focus();
    assert.ok(await board.getByRole('tooltip').isVisible());
  }
  await page.mouse.move(1, 1);
  await board.screenshot({
    path: join(dir, '01-제안.png'),
    animations: 'disabled',
  });
  await captureInventory(page, dir);
  await sheet.screenshot({ path: join(dir, '04-토큰.png') });
  const report = await checkRender(page, '.baseboard, .ramps', join(dir, 'wcag-components.json'));
  if (components.has('Tooltip')) {
    await tip.press('Escape');
    assert.ok(!(await board.getByRole('tooltip').isVisible()));
  }
  if (components.has('Snackbar')) {
    await piece('Snackbar').getByRole('button', { name: '실행 취소' }).press('Enter');
    if (components.has('Textarea')) assert.equal(await memo.inputValue(), note);
    else assert.equal(await piece('Snackbar').locator('output').textContent(), '메모 예시');
  }
  if (components.has('Switch')) {
    const toggle = board.getByRole('switch', { name: '입력 글자 수 표시' });
    await toggle.press('Space');
    assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  }
  if (components.has('Chip')) {
    const chips = board.locator('.chip-example');
    const choices = chips.getByRole('checkbox');
    const applied = chips.getByRole('button');
    await choices.last().press('Space');
    assert.equal(await applied.count(), 3);
    await applied.nth(1).press('Enter');
    assert.ok(!(await choices.nth(1).isChecked()));
    assert.ok((await choices.first().isChecked()) && (await choices.last().isChecked()));
    assert.ok(await applied.last().evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Enter');
    assert.ok(await applied.first().evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Space');
    assert.equal(await applied.count(), 0);
    assert.ok(await choices.first().evaluate((el) => el === document.activeElement));
    await choices.first().press('Space');
    assert.equal(await applied.count(), 1);
  }
  if (components.has('Quantity toggle')) {
    await piece('Quantity toggle').getByRole('button', { name: '수량 늘리기' }).click();
    assert.equal(await board.getByRole('spinbutton').inputValue(), '3');
  }
  if (components.has('Slider')) {
    const slider = piece('Slider').getByRole('slider');
    await slider.press('End');
    assert.equal(await slider.inputValue(), '4');
  }
  if (components.has('Pagination')) {
    await board.locator('.ds-pagination').getByText('다음').click();
    assert.match(await piece('Pagination').locator('output').innerText(), components.has('Slider') ? /6~10/ : /7~9/);
  }
  if (components.has('Step indicator')) {
    const steps = board.locator('.ds-steps li');
    const nextStep = piece('Step indicator').getByRole('button', { name: '다음 단계' });
    const prevStep = piece('Step indicator').getByRole('button', { name: '이전 단계' });
    await nextStep.press('Enter');
    assert.equal(await steps.nth(2).getAttribute('aria-current'), 'step');
    assert.equal(await board.locator('.ds-steps [data-completed]').count(), 2);
    await prevStep.press('Enter');
    await prevStep.press('Enter');
    assert.equal(await steps.first().getAttribute('aria-current'), 'step');
    assert.ok(await prevStep.isDisabled());
    assert.equal(await board.locator('.ds-steps [aria-current]').count(), 1);
  }
  if (components.has('Spinner')) {
    await board.getByRole('switch', { name: '진행 표시' }).click();
    assert.ok(await board.locator('.ds-spinner').isHidden());
  }
  if (components.has('Button')) {
    const enabled = piece('Button').getByRole('button', { disabled: false });
    if (await enabled.count()) {
      const target = enabled.last();
      const label = await target.evaluate((el) => el.ariaLabel || el.lastChild!.textContent!);
      await target.press('Enter');
      assert.ok((await piece('Button').locator('output').textContent())?.includes(label));
    }
  }
  if (components.has('Checkbox')) {
    const checkboxes = piece('Checkbox');
    await checkboxes.getByRole('checkbox').nth(1).press('Space');
    assert.equal(await checkboxes.getByRole('checkbox', { checked: true }).count(), 2);
  }
  if (components.has('Radio button')) {
    const radios = piece('Radio button').getByRole('radio');
    await radios.first().press('ArrowRight');
    assert.ok(await radios.nth(1).isChecked());
  }
  if (components.has('Select')) {
    const sort = board.getByRole('combobox', { name: '정렬' });
    const lastOrder = await sort.getByRole('option').last().innerText();
    await sort.selectOption({ label: lastOrder });
    assert.equal(await sort.inputValue(), lastOrder);
  }
  if (components.has('Text input')) {
    await board.locator('#base-error').fill('검색');
    assert.equal(await board.locator('#base-error').getAttribute('aria-invalid'), 'false');
  }
  if (components.has('Tabs')) {
    const tabs = board.getByRole('tablist').getByRole('tab');
    await tabs.first().press('ArrowLeft');
    const panel = board.getByRole('tabpanel');
    assert.equal(await panel.getAttribute('aria-labelledby'), await tabs.last().getAttribute('id'));
    assert.ok(await tabs.last().evaluate((el) => el === document.activeElement));
    await tabs.last().press('Home');
    assert.equal(await panel.getAttribute('id'), await tabs.first().getAttribute('aria-controls'));
  }
  if (components.has('Segmented control')) {
    const group = piece('Segmented control');
    const choice = group.getByRole('button').last();
    await choice.press('Enter');
    assert.equal(await choice.getAttribute('aria-pressed'), 'true');
    assert.equal(await group.getByRole('button', { pressed: true }).count(), 1);
    assert.equal(await group.locator('output').innerText(), await choice.innerText());
  }
  if (components.has('Disclosure')) {
    const details = board.locator('details');
    await details.locator('summary').press('Enter');
    assert.equal(await details.getAttribute('open'), null);
    assert.ok(await details.getByRole('link').first().isHidden());
  }
  if (components.has('Carousel')) {
    const slides = board.locator('.ds-carousel');
    const items = slides.locator('.ds-carousel-track > *');
    const count = await items.count();
    assert.ok(await items.first().isVisible());
    if (count > 1) {
      const next = items.nth(count === 2 ? 1 : 2);
      const href = await next.getAttribute('href');
      await slides.getByRole('button', { name: '다음 묶음' }).press('Enter');
      assert.ok(await next.isVisible());
      assert.ok(await items.first().isHidden());
      if (href !== null) assert.equal(await slides.getByRole('link').first().getAttribute('href'), href);
    }
  }
  if (components.has('LinkDropdown')) {
    const dropdown = board.locator('.ds-link-dropdown');
    const trigger = dropdown.getByRole('button');
    await trigger.press('ArrowDown');
    assert.equal(
      await dropdown.locator('nav a:focus').getAttribute('href'),
      await dropdown.locator(':scope > a').getAttribute('href'),
    );
    await page.keyboard.press('Escape');
    assert.ok(await dropdown.locator('nav').isHidden());
    assert.ok(await trigger.evaluate((el) => el === document.activeElement));
  }
  if (components.has('Popover')) {
    const shortcuts = piece('Popover').getByRole('button', { name: '바로가기 목록' });
    await shortcuts.press('Enter');
    assert.ok(await board.locator('.ds-popover').isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await board.locator('.ds-popover').isHidden());
  }
  if (components.has('Dialog')) {
    const launch = piece('Dialog').getByRole('button', { name: '대화상자 열기' });
    await launch.press('Enter');
    assert.ok(await board.locator('dialog:modal').isVisible());
    await page.keyboard.press('Escape');
    await board.locator('dialog').waitFor({ state: 'hidden' });
    assert.ok(await launch.evaluate((el) => el === document.activeElement));
  }
  if (components.has('Rating')) {
    const rating = piece('Rating').locator('[data-example=Rating]');
    assert.ok(await rating.locator(':scope > *').first().isVisible());
    const options = rating.getByRole('radio', { disabled: false });
    if ((await options.count()) > 1) {
      await options.first().press('ArrowRight');
      assert.ok(await options.nth(1).isChecked());
    }
  }
  console.log(
    `기본 부품 ${pieces.length}종 · 토큰`,
    scales.length,
    '계열 × 12단계 · 미판정 규칙',
    report.incomplete.length,
  );
}

export async function captureMigration(page: Page, dir: string) {
  const board = page.locator('.migration');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode()));
    await new Promise(requestAnimationFrame);
  });
  const scenes = await board.locator('.m-pair').evaluateAll((rows) =>
    rows.map((row) => {
      const original = row.querySelector<HTMLImageElement>('.m-original')!;
      const after = row.querySelector<HTMLElement>('.m-after')!;
      const expected = original.getBoundingClientRect().width;
      return {
        source: original.getAttribute('src'),
        width: original.naturalWidth,
        height: original.naturalHeight,
        exact: original.naturalWidth === original.width && original.naturalHeight === original.height,
        aligned: Math.abs(after.getBoundingClientRect().width - expected) < 1,
        live: !!after.querySelector('button,a[href],input,select,textarea,table,[role]'),
        contained: after.scrollWidth <= after.clientWidth + 1,
      };
    }),
  );
  assert.ok(scenes.length > 0);
  for (const scene of scenes)
    assert.ok(scene.exact && scene.aligned && scene.live && scene.contained, JSON.stringify(scene));
  const report = await checkRender(page, '.m-after', join(dir, 'wcag-modern.json'));
  console.log('기존 화면과 모던 적용', scenes.length, '쌍 · 미판정 규칙', report.incomplete.length);
  return scenes;
}
