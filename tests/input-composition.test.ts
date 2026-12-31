import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test, { type TestContext } from 'node:test';
import { chromium } from 'playwright';

async function setup(t: TestContext) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.route('http://localhost/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/')
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' });
    if (!path.startsWith('/system/') || !path.endsWith('.ts')) return route.abort();
    return route.fulfill({
      contentType: 'text/javascript',
      body: stripTypeScriptTypes(readFileSync(new URL('..' + path, import.meta.url), 'utf8')),
    });
  });
  await page.goto('http://localhost/');
  return page;
}

// Imports below execute in the offline browser realm; a Node-side static import cannot provide that module instance.

test('directed edits update immediate targets atomically, without cascading or rendering unrelated results', async (t) => {
  const page = await setup(t);
  await page.evaluate(async () => {
    const { inputComposition } = await import('../system/input-composition.ts');
    const events: unknown[] = [];
    const renders: string[] = [];
    const control = inputComposition({
      fields: [
        { id: 'input1', label: 'First', kind: 'number', targets: ['input2', 'code4'] },
        { id: 'input2', label: 'Second', kind: 'slider', targets: ['input1', 'preview5'] },
        { id: 'input3', label: 'Projection', kind: 'sliderInput', targets: [] },
      ],
      outputs: [
        { id: 'code4', label: 'Example code', kind: 'code' },
        { id: 'preview5', label: 'Example preview', kind: 'preview' },
      ],
    })({
      label: 'Illustrative relationship',
      values: { input1: 10, input2: 20, input3: 30 },
      derive: (target, source, values) => {
        events.push(['derive', target, source, { ...values }]);
        return values[source] + 1;
      },
      render: (target, values) => {
        renders.push(target);
        return target === 'code4'
          ? `<b>${values.input1}/${values.input2}</b>`
          : document.createTextNode(`preview ${values.input2}`);
      },
      onChange: (source, values) => events.push(['change', source, { ...values }]),
    });
    const form = document.createElement('form');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      events.push(['submit']);
    });
    form.append(control.element);
    document.body.append(form);
    Object.assign(window, { control, events, renders });
  });
  const first = page.getByRole('spinbutton', { name: 'First' });
  const second = page.getByRole('slider', { name: 'Second' });
  assert.equal(await page.getByRole('group', { name: 'Illustrative relationship' }).count(), 1);
  assert.equal(await page.locator('[data-field]').count(), 3);
  assert.equal(await page.locator('[data-result]').count(), 2);
  assert.equal(await page.locator('[data-field="input3"] input').count(), 2);
  assert.equal(await page.locator('[data-field="input3"] input:disabled').count(), 2);
  assert.equal(await page.locator('[data-result="code4"] pre').textContent(), '<b>10/20</b>');
  assert.equal(await page.locator('[data-result="code4"] b').count(), 0);
  await first.fill('11');
  assert.equal(await second.inputValue(), '12');
  assert.equal(await page.locator('[data-result="code4"] pre').textContent(), '<b>11/12</b>');
  assert.equal(await page.locator('[data-result="preview5"]').textContent(), 'Example previewpreview 20');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { renders: string[] }).renders), [
    'code4',
    'preview5',
    'code4',
  ]);
  await second.focus();
  await second.press('ArrowRight');
  assert.equal(await first.inputValue(), '14');
  assert.equal(await page.locator('[data-result="code4"] pre').textContent(), '<b>11/12</b>');
  assert.equal(await page.locator('[data-result="preview5"]').textContent(), 'Example previewpreview 13');
  await first.press('Enter');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { events: unknown[] }).events), [
    ['derive', 'input2', 'input1', { input1: 11, input2: 20, input3: 30 }],
    ['change', 'input1', { input1: 11, input2: 12, input3: 30 }],
    ['derive', 'input1', 'input2', { input1: 11, input2: 13, input3: 30 }],
    ['change', 'input2', { input1: 14, input2: 13, input3: 30 }],
  ]);
});

test('invalid edits and invalid derivations never publish partial values; recovery and reset restore inputs and results', async (t) => {
  const page = await setup(t);
  await page.evaluate(async () => {
    const { inputComposition } = await import('../system/input-composition.ts');
    const events: unknown[] = [];
    const control = inputComposition({
      fields: [
        { id: 'input1', label: 'Source', kind: 'sliderInput', targets: ['input2', 'output3'] },
        { id: 'input2', label: 'Derived', kind: 'number', targets: [] },
      ],
      outputs: [{ id: 'output3', label: 'Example output', kind: 'output' }],
    })({
      label: 'Illustration',
      values: { input1: 40, input2: 50 },
      derive: (_target, _source, values) => values.input1 + 10,
      render: (_target, values) => String(values.input1 + values.input2),
      onChange: (source, values) => events.push([source, { ...values }]),
    });
    document.body.append(control.element);
    Object.assign(window, { control, events });
  });
  const source = page.getByRole('spinbutton', { name: 'Source 수치' });
  const range = page.getByRole('slider', { name: 'Source 슬라이더' });
  const derived = page.getByRole('spinbutton', { name: 'Derived' });
  const result = page.locator('[data-result="output3"] output');
  await source.fill('95');
  assert.equal(await source.getAttribute('aria-invalid'), 'true');
  assert.equal(
    await source.getAttribute('aria-describedby'),
    await page.locator('.ds-composition-error').getAttribute('id'),
  );
  assert.match((await page.locator('.ds-composition-error').textContent())!, /연결된 값/);
  assert.equal(await page.locator('.ds-number-error').textContent(), '');
  assert.equal(await range.inputValue(), '40');
  assert.equal(await derived.inputValue(), '50');
  assert.equal(await result.textContent(), '90');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { events: unknown[] }).events), []);
  await source.fill('');
  assert.equal(await source.getAttribute('aria-invalid'), 'true');
  assert.equal(await source.getAttribute('aria-describedby'), await page.locator('.ds-number-error').getAttribute('id'));
  assert.equal(await page.locator('.ds-composition-error').textContent(), '');
  assert.equal(await result.textContent(), '90');
  await source.fill('41');
  assert.equal(await source.getAttribute('aria-invalid'), null);
  assert.equal(await derived.inputValue(), '51');
  assert.equal(await result.textContent(), '92');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { events: unknown[] }).events), [
    ['input1', { input1: 41, input2: 51 }],
  ]);
  await source.fill('99');
  assert.equal(await source.getAttribute('aria-invalid'), 'true');
  await source.fill('41');
  assert.equal(await source.getAttribute('aria-invalid'), null);
  assert.equal(await page.locator('.ds-composition-error').textContent(), '');
  await source.fill('99');
  await page.evaluate(() => (window as typeof window & { control: { reset(): void } }).control.reset());
  assert.equal(await source.getAttribute('aria-invalid'), null);
  assert.equal(await source.inputValue(), '40');
  assert.equal(await derived.inputValue(), '50');
  assert.equal(await result.textContent(), '90');
  assert.equal(await page.locator('.ds-composition-error').textContent(), '');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { events: unknown[] }).events), [
    ['input1', { input1: 41, input2: 51 }],
  ]);
});

test('multiple immediate derivations see one frozen source draft and reject a later invalid target atomically', async (t) => {
  const page = await setup(t);
  await page.evaluate(async () => {
    const { inputComposition } = await import('../system/input-composition.ts');
    const events: unknown[] = [];
    const control = inputComposition({
      fields: [
        { id: 'a', label: 'Source', kind: 'number', targets: ['b', 'c', 'o'] },
        { id: 'b', label: 'First target', kind: 'number', targets: [] },
        { id: 'c', label: 'Second target', kind: 'number', targets: [] },
      ],
      outputs: [{ id: 'o', label: 'Illustrative result', kind: 'output' }],
    })({
      label: 'Related fields',
      values: { a: 10, b: 11, c: 12 },
      derive: (target, _source, values) =>
        target === 'b' ? values.a + 1 : values.a === 50 ? 101 : values.b + 1,
      render: (_target, values) => `${values.a}:${values.b}:${values.c}`,
      onChange: (source, values) => events.push([source, { ...values }]),
    });
    document.body.append(control.element);
    Object.assign(window, { events, control });
  });
  const source = page.getByRole('spinbutton', { name: 'Source' });
  await source.fill('12');
  assert.equal(await page.getByRole('spinbutton', { name: 'First target' }).inputValue(), '13');
  assert.equal(await page.getByRole('spinbutton', { name: 'Second target' }).inputValue(), '12');
  assert.equal(await page.locator('[data-result="o"] output').textContent(), '12:13:12');
  await source.fill('50');
  assert.equal(await source.getAttribute('aria-invalid'), 'true');
  assert.equal(await source.inputValue(), '12');
  assert.equal(await page.getByRole('spinbutton', { name: 'First target' }).inputValue(), '13');
  assert.equal(await page.getByRole('spinbutton', { name: 'Second target' }).inputValue(), '12');
  assert.equal(await page.locator('[data-result="o"] output').textContent(), '12:13:12');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { events: unknown[] }).events), [
    ['a', { a: 12, b: 13, c: 12 }],
  ]);
});

test('finite decimal bounds and special field IDs preserve isolated values across reset', async (t) => {
  const page = await setup(t);
  await page.evaluate(async () => {
    const { inputComposition } = await import('../system/input-composition.ts');
    const events: unknown[] = [];
    const control = inputComposition({
      fields: [
        {
          id: '__proto__',
          label: 'Scale',
          kind: 'sliderInput',
          targets: ['result'],
          min: -2.5,
          max: 2.5,
          step: 0.25,
        },
      ],
      outputs: [{ id: 'result', label: 'Illustrative result', kind: 'output' }],
    })({
      label: 'Decimals',
      values: Object.fromEntries([['__proto__', -1.25]]),
      render: (_target, values) => String(values['__proto__']),
      onChange: (_source, values) => events.push(Object.entries(values)),
    });
    document.body.append(control.element);
    Object.assign(window, { control, events });
  });
  const number = page.getByRole('spinbutton', { name: 'Scale 수치' });
  const range = page.getByRole('slider', { name: 'Scale 슬라이더' });
  assert.equal(await number.inputValue(), '-1.25');
  await number.fill('-1.5');
  assert.equal(await range.inputValue(), '-1.5');
  assert.equal(await page.locator('[data-result="result"] output').textContent(), '-1.5');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { events: unknown[] }).events), [
    [['__proto__', -1.5]],
  ]);
  await page.evaluate(() => (window as typeof window & { control: { reset(): void } }).control.reset());
  assert.equal(await number.inputValue(), '-1.25');
  assert.equal(await page.locator('[data-result="result"] output').textContent(), '-1.25');
});

test('separate compositions associate only the active error and clear it on correction or reset', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // Import in the offline browser realm to exercise the generated module boundary.
    const {inputComposition} = await import('../system/input-composition.ts');
    const create = inputComposition({
      fields: [
        {id: 'source', label: 'Source', kind: 'number', targets: ['linked'], min: 0, max: 10, step: 0.5},
        {id: 'linked', label: 'Linked', kind: 'number', targets: []},
      ],
      outputs: [],
    });
    for (let index = 0; index < 2; index++) {
      const control = create({
        label: 'Related values',
        values: {source: 2, linked: 2},
        derive: (_target, _source, values) => values.source * 20,
      });
      document.body.append(control.element);
      if (index === 0) Object.assign(window, {control});
    }
  });
  const groups = page.getByRole('group', {name: 'Related values'});
  const first = groups.nth(0);
  const source = first.getByRole('spinbutton', {name: 'Source'});
  const linked = first.getByRole('spinbutton', {name: 'Linked'});
  await source.fill('4');
  assert.equal(await linked.inputValue(), '80');
  await source.fill('6');
  assert.equal(await source.inputValue(), '4');
  assert.equal(await source.getAttribute('aria-describedby'), await first.locator('.ds-composition-error').getAttribute('id'));
  assert.equal(await linked.getAttribute('aria-invalid'), null);
  assert.match((await first.locator('.ds-composition-error').textContent())!, /연결된 값/);
  assert.equal(await groups.nth(1).locator('.ds-composition-error').textContent(), '');
  await source.fill('2');
  assert.equal(await source.getAttribute('aria-describedby'), null);
  assert.equal(await first.locator('.ds-composition-error').textContent(), '');
  await source.fill('1.3');
  assert.match((await first.locator('.ds-composition-error').textContent())!, /간격 0.5/);
  await page.evaluate(() => (window as typeof window & {control: {reset(): void}}).control.reset());
  assert.equal(await source.getAttribute('aria-invalid'), null);
  assert.equal(await source.getAttribute('aria-describedby'), null);
  assert.equal(await first.locator('.ds-composition-error').textContent(), '');
  assert.equal(await source.inputValue(), '2');
  const ids = await page.locator('[id]').evaluateAll(elements => elements.map(element => element.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('paired numeric editors do not retain stale local errors when another source takes over', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // Import in the offline browser realm to exercise generated paired controls.
    const {inputComposition} = await import('../system/input-composition.ts');
    const control = inputComposition({
      fields: [
        {id: 'a', label: 'First', kind: 'sliderInput', targets: ['result']},
        {id: 'b', label: 'Second', kind: 'sliderInput', targets: ['result']},
      ],
      outputs: [{id: 'result', label: 'Result', kind: 'output'}],
    })({label: 'Pair', values: {a: 10, b: 20}, render: (_target, values) => String(values.a + values.b)});
    Object.assign(window, {control});
    document.body.append(control.element);
  });
  const group = page.getByRole('group', {name: 'Pair'});
  const first = group.getByRole('spinbutton', {name: 'First 수치'});
  const second = group.getByRole('spinbutton', {name: 'Second 수치'});
  await first.fill('');
  assert.equal(await first.getAttribute('aria-invalid'), 'true');
  await second.fill('');
  assert.equal(await first.inputValue(), '10');
  assert.equal(await first.getAttribute('aria-invalid'), null);
  assert.equal(await first.getAttribute('aria-describedby'), null);
  assert.equal(await second.getAttribute('aria-invalid'), 'true');
  await page.evaluate(() => (window as typeof window & {control: {reset(): void}}).control.reset());
  assert.equal(await second.inputValue(), '20');
  assert.equal(await second.getAttribute('aria-invalid'), null);
  assert.equal(await second.getAttribute('aria-describedby'), null);
  assert.equal(await group.locator('.ds-number-error').filter({hasText: /./}).count(), 0);
});

test('construction rejects invalid graphs, missing callbacks and invalid initial field values', async (t) => {
  const page = await setup(t);
  const messages = await page.evaluate(async () => {
    const { inputComposition } = await import('../system/input-composition.ts');
    const errors: string[] = [];
    const rejects = (run: () => unknown) => {
      try {
        run();
        errors.push('accepted');
      } catch (error) {
        errors.push((error as Error).name);
      }
    };
    rejects(() =>
      inputComposition({
        fields: [{ id: 'a', label: 'A', kind: 'number', targets: ['missing'] }],
        outputs: [],
      }),
    );
    rejects(() =>
      inputComposition({ fields: [{ id: 'a', label: 'A', kind: 'number', targets: [] }], outputs: [] }),
    );
    const compose = inputComposition({
      fields: [
        { id: 'a', label: 'A', kind: 'number', targets: ['b', 'o'] },
        { id: 'b', label: 'B', kind: 'number', targets: [] },
      ],
      outputs: [{ id: 'o', label: 'O', kind: 'output' }],
    });
    rejects(() => compose({ label: 'Example', values: { a: 1, b: 2 }, render: () => 'ok' }));
    rejects(() => compose({ label: 'Example', values: { a: 1, b: 2 }, derive: () => 2 }));
    rejects(() =>
      compose({ label: 'Example', values: { a: 101, b: 2 }, derive: () => 2, render: () => 'ok' }),
    );
    rejects(() => compose({ label: 'Example', values: { a: 1 }, derive: () => 2, render: () => 'ok' }));
    return errors;
  });
  assert.deepEqual(messages, [
    'TypeError',
    'TypeError',
    'TypeError',
    'TypeError',
    'RangeError',
    'RangeError',
  ]);
});
