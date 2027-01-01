import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import test, {type TestContext} from 'node:test';
import {chromium} from 'playwright';
import {unitInputs, type UnitInputDefinition} from '../system/unit-inputs.ts';

const temperature: UnitInputDefinition = {
  fields: [
    {id: 'c', label: 'Celsius', scale: 1, offset: 0, min: -273.15},
    {id: 'f', label: 'Fahrenheit', scale: 1.8, offset: 32, min: -459.66999999999996},
    {id: 'k', label: 'Kelvin', scale: 1, offset: 273.15, min: 0},
  ],
  rules: [
    {source: 'c', target: 'f', format: {digits: 2}},
    {source: 'c', target: 'k', format: {digits: 2}},
    {source: 'f', target: 'c', format: {digits: 2}},
    {source: 'f', target: 'k', format: {digits: 2}},
    {source: 'k', target: 'c', format: {digits: 2}},
    {source: 'k', target: 'f', format: {digits: 2}},
  ],
};

const lengths: UnitInputDefinition = {
  fields: [
    {id: '__proto__', label: 'Metres', scale: 1, offset: 0, min: -1000, max: 2000, step: 'any'},
    {id: 'km', label: 'Kilometres', scale: 0.001, offset: 0, min: -1, max: 2, step: 'any'},
  ],
  rules: [
    {source: '__proto__', target: 'km', format: {digits: 4, trim: true}},
    {source: 'km', target: '__proto__', format: {digits: 'raw'}},
  ],
};

async function setup(t: TestContext) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline: true});
  await page.route('http://localhost/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({contentType: 'text/html', body: '<!doctype html><html lang="en"><body class="ds-root"></body></html>'});
    if (path !== '/system/unit-inputs.ts') return route.abort();
    return route.fulfill({contentType: 'text/javascript', body: stripTypeScriptTypes(readFileSync(new URL('../system/unit-inputs.ts', import.meta.url), 'utf8'))});
  });
  await page.goto('http://localhost/');
  await page.addStyleTag({content: readFileSync(new URL('../system/styles.css', import.meta.url), 'utf8')});
  return page;
}

test('three temperature directions preserve source spelling, decimal precision, focus, and blank reset', async t => {
  const page = await setup(t);
  await page.evaluate(async definition => {
    // Browser-side import exercises the offline module boundary; Node's static import cannot cross it.
    const {unitInputs} = await import('../system/unit-inputs.ts');
    const events: unknown[] = [];
    const control = unitInputs(definition)({label: 'Temperature', onChange: (source, values) => events.push([source, {...values}])});
    (window as typeof window & {events: unknown[]; control: typeof control}).events = events;
    (window as typeof window & {control: typeof control}).control = control;
    document.body.append(control.element);
  }, temperature);
  const c = page.getByRole('spinbutton', {name: 'Celsius'});
  const f = page.getByRole('spinbutton', {name: 'Fahrenheit'});
  const k = page.getByRole('spinbutton', {name: 'Kelvin'});
  assert.equal(await page.getByRole('group', {name: 'Temperature'}).count(), 1);
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['', '', '']);
  assert.deepEqual(await Promise.all([c.getAttribute('min'), k.getAttribute('min')]), ['-273.15', '0']);
  assert.equal(await c.getAttribute('max'), null);
  assert.equal(await c.getAttribute('step'), 'any');

  await c.fill('25');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['25', '77.00', '298.15']);
  const announcement = page.locator('.ds-unit-result[aria-live="polite"]');
  assert.equal(await announcement.textContent(), 'Fahrenheit 77.00, Kelvin 298.15');
  assert.equal(await c.evaluate(el => document.activeElement === el), true);
  await f.fill('32');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['0.00', '32', '273.15']);
  await k.fill('373.15');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['100.00', '212.00', '373.15']);
  assert.equal(await k.evaluate(el => document.activeElement === el), true);
  await c.fill('-40');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['-40', '-40.00', '233.15']);
  await c.fill('0.5');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['0.5', '32.90', '273.65']);
  await c.fill('500'); // No invented maximum or default integer-step restriction.
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['500', '932.00', '773.15']);
  await k.fill('');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['', '', '']);
  assert.equal(await announcement.textContent(), '모든 입력을 비웠습니다.');
  const events = await page.evaluate(() => (window as typeof window & {events: [string, Record<string, number | null>][]}).events);
  assert.deepEqual(events.map(([source]) => source), ['c', 'f', 'k', 'c', 'c', 'c', 'k']);
  const expected = [
    [25, 77, 298.15], [0, 32, 273.15], [100, 212, 373.15],
    [-40, -40, 233.15], [0.5, 32.9, 273.65], [500, 932, 773.15],
  ];
  for (const [index, [c, f, k]] of expected.entries()) {
    for (const [unit, value] of Object.entries({c, f, k})) {
      assert.ok(Math.abs(events[index][1][unit]! - value) < 1e-9, `${unit} callback ${index}`);
    }
  }
  assert.deepEqual(events[6][1], {c: null, f: null, k: null});
  await c.fill('-273.15');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['-273.15', '-459.67', '0.00']);
  assert(await f.evaluate((el: HTMLInputElement) => el.validity.valid));
  await f.fill('-459.68');
  assert.equal(await f.getAttribute('aria-invalid'), 'true');
  assert.match(await page.getByRole('status').innerText(), /Fahrenheit.*-459\.67/);
  await f.fill('-459.67');
  assert(await f.evaluate((el: HTMLInputElement) => el.validity.valid));
  assert.equal(await f.getAttribute('aria-invalid'), null);
  const count = await page.evaluate(() => (window as typeof window & {events: unknown[]}).events.length);
  await page.evaluate(() => (window as typeof window & {control: {reset(): void}}).control.reset());
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['', '', '']);
  assert.equal(await page.evaluate(() => (window as typeof window & {events: unknown[]}).events.length), count);
});

test('native min/max errors leave committed peers intact, and invalid derived targets never partially update', async t => {
  const page = await setup(t);
  await page.evaluate(async definition => {
    // Load the source in the offline browser, not Node's module realm.
    const {unitInputs} = await import('../system/unit-inputs.ts');
    const events: unknown[] = [];
    const control = unitInputs(definition)({onChange: (source, values) => events.push([source, {...values}])});
    (window as typeof window & {events: unknown[]; control: typeof control}).events = events;
    (window as typeof window & {control: typeof control}).control = control;
    document.body.append(control.element);
  }, temperature);
  const c = page.getByRole('spinbutton', {name: 'Celsius'});
  const f = page.getByRole('spinbutton', {name: 'Fahrenheit'});
  const k = page.getByRole('spinbutton', {name: 'Kelvin'});
  await c.fill('25');
  await k.fill('-1');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['25', '77.00', '-1']);
  assert.equal(await k.getAttribute('aria-invalid'), 'true');
  assert.match((await page.getByRole('status').textContent())!, /허용 범위에 맞는 숫자/);
  assert.equal(await k.getAttribute('aria-describedby'), await page.locator('.ds-composition-error').first().getAttribute('id'));
  assert.equal(await page.evaluate(() => (window as typeof window & {events: unknown[]}).events.length), 1);
  await k.fill('0');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['-273.15', '-459.67', '0']);
  assert.equal(await k.getAttribute('aria-invalid'), null);
  await k.fill('');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['', '', '']);

  await page.evaluate(async definition => {
    // Load the source in the offline browser, not Node's module realm.
    const {unitInputs} = await import('../system/unit-inputs.ts');
    const narrower = {...definition, fields: definition.fields.map(field =>
      field.id === 'km' ? {...field, max: 1.5} : field)};
    const events: unknown[] = [];
    const control = unitInputs(narrower)({label: 'Distance', onChange: (source, values) => events.push([source, Object.entries(values)])});
    (window as typeof window & {narrowEvents: unknown[]}).narrowEvents = events;
    document.body.append(control.element);
  }, lengths);
  const group = page.getByRole('group', {name: 'Distance'});
  const m = group.getByRole('spinbutton', {name: 'Metres', exact: true});
  const km = group.getByRole('spinbutton', {name: 'Kilometres'});
  await m.fill('1000');
  await m.fill('1600');
  assert.equal(await m.inputValue(), '1600');
  assert.equal(await km.inputValue(), '1');
  assert.equal(await m.getAttribute('aria-invalid'), 'true');
  assert.match((await group.locator('.ds-composition-error').textContent())!, /Kilometres.*이전 결과/);
  assert.deepEqual(await page.evaluate(() => (window as typeof window & {narrowEvents: unknown[]}).narrowEvents),
    [['__proto__', [['__proto__', 1000], ['km', 1]]]]);
  await km.fill('1.5');
  assert.equal(await m.inputValue(), '1500');
  assert.equal(await km.inputValue(), '1.5');
  await km.fill('2');
  assert.equal(await km.inputValue(), '2');
  assert.equal(await m.inputValue(), '1500');
  assert.equal(await km.getAttribute('aria-invalid'), 'true');
});

test('invalid edit identifies previous peer results, then correction and another source remove stale guidance', async t => {
  const page = await setup(t);
  await page.evaluate(async definition => {
    // Import in the offline browser realm; Node's static import cannot exercise this boundary.
    const {unitInputs} = await import('../system/unit-inputs.ts');
    const events: unknown[] = [];
    const control = unitInputs(definition)({onChange: (source, values) => events.push([source, {...values}])});
    (window as typeof window & {events: unknown[]; control: typeof control}).events = events;
    (window as typeof window & {control: typeof control}).control = control;
    document.body.append(control.element);
  }, temperature);
  const c = page.getByRole('spinbutton', {name: 'Celsius'});
  const f = page.getByRole('spinbutton', {name: 'Fahrenheit'});
  const k = page.getByRole('spinbutton', {name: 'Kelvin'});
  const error = page.locator('.ds-composition-error');
  const events = () => page.evaluate(() => (window as typeof window & {events: unknown[]}).events.length);

  await k.fill('-1');
  assert.doesNotMatch((await error.textContent())!, /이전 결과/);
  await c.fill('25');
  assert.equal(await k.inputValue(), '298.15');
  await k.fill('-1');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['25', '77.00', '-1']);
  assert.match((await error.textContent())!, /Kelvin.*이전 결과/);
  assert.equal(await error.isVisible(), true);
  assert.equal(await k.getAttribute('aria-describedby'), await error.getAttribute('id'));
  assert.equal(await k.getAttribute('aria-invalid'), 'true');
  assert.equal(await k.evaluate(el => el === document.activeElement), true);
  assert.equal(await page.locator('.ds-unit-result').textContent(), '');
  assert.equal(await events(), 1);

  await k.fill('100');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['-173.15', '-279.67', '100']);
  assert.equal(await error.textContent(), '');
  assert.equal(await k.getAttribute('aria-describedby'), null);
  assert.equal(await k.getAttribute('aria-invalid'), null);
  assert.equal(await k.evaluate(el => el === document.activeElement), true);
  assert.equal(await page.locator('.ds-unit-result').textContent(), 'Celsius -173.15, Fahrenheit -279.67');
  assert.equal(await events(), 2);

  await c.fill('-274');
  assert.match((await error.textContent())!, /이전 결과/);
  assert.equal(await f.inputValue(), '-279.67');
  await f.fill('32');
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['0.00', '32', '273.15']);
  assert.equal(await error.textContent(), '');
  assert.equal(await c.getAttribute('aria-describedby'), null);
  assert.equal(await c.getAttribute('aria-invalid'), null);
  assert.equal(await f.evaluate(el => el === document.activeElement), true);
  assert.equal(await events(), 3);

  await c.fill('-274');
  await page.evaluate(() => (window as typeof window & {control: {reset(): void}}).control.reset());
  assert.deepEqual(await Promise.all([c.inputValue(), f.inputValue(), k.inputValue()]), ['', '', '']);
  assert.equal(await error.textContent(), '');
  assert.equal(await c.getAttribute('aria-describedby'), null);
  assert.equal(await events(), 3);
});

test('bidirectional metre/kilometre conversion accepts zero, negatives, fractions, both ends, and separate instances', async t => {
  const page = await setup(t);
  await page.evaluate(async definition => {
    // Load the source in the offline browser, not Node's module realm.
    const {unitInputs} = await import('../system/unit-inputs.ts');
    const create = unitInputs(definition);
    for (let i = 0; i < 2; i++) {
      const control = create({label: `Distance ${i + 1}`});
      document.body.append(control.element);
    }
  }, lengths);
  const first = page.getByRole('group', {name: 'Distance 1'});
  const m = first.getByRole('spinbutton', {name: 'Metres', exact: true});
  const km = first.getByRole('spinbutton', {name: 'Kilometres'});
  assert.equal(await first.locator('[data-field="__proto__"]').count(), 1);
  assert.equal(await km.getAttribute('step'), 'any');
  assert.equal(await m.getAttribute('max'), '2000');
  await m.fill('0');
  assert.equal(await km.inputValue(), '0');
  await m.fill('250.5');
  assert.equal(await km.inputValue(), '0.2505');
  await m.fill('2000');
  assert.equal(await km.inputValue(), '2');
  await km.fill('-1');
  assert.equal(await m.inputValue(), '-1000');
  await km.fill('0.125');
  assert.equal(await m.inputValue(), '125');
  await page.getByRole('group', {name: 'Distance 2'}).getByRole('spinbutton', {name: 'Metres', exact: true}).fill('500');
  assert.deepEqual(await Promise.all([m.inputValue(), km.inputValue()]), ['125', '0.125']);
  await km.fill('');
  assert.deepEqual(await Promise.all([m.inputValue(), km.inputValue()]), ['', '']);
  assert.equal(await page.getByRole('group', {name: 'Distance 2'}).getByRole('spinbutton', {name: 'Kilometres'}).inputValue(), '0.5');
});

test('conversion respects rendered target bounds and steps, restores prior invalid editors, and isolates errors', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // Import in the offline browser realm, not the Node test runner.
    const {unitInputs} = await import('../system/unit-inputs.ts');
    const create = unitInputs({
      fields: [
        {id: 'm', label: 'Metres', scale: 1, offset: 0, min: 0, max: 10, step: 'any'},
        {id: 'cm', label: 'Centimetres', scale: 100, offset: 0, min: 0, max: 1000, step: 0.5},
      ],
      rules: [
        {source: 'm', target: 'cm', format: {digits: 1}},
        {source: 'cm', target: 'm', format: {digits: 3, trim: true}},
      ],
    });
    document.body.append(create({label: 'Lengths'}).element, create({label: 'Lengths'}).element);
  });
  const groups = page.getByRole('group', {name: 'Lengths'});
  const first = groups.nth(0);
  const m = first.getByRole('spinbutton', {name: 'Metres', exact: true});
  const cm = first.getByRole('spinbutton', {name: 'Centimetres'});
  await m.fill('0.001');
  assert.equal(await m.getAttribute('aria-invalid'), 'true');
  assert.equal(await m.getAttribute('aria-describedby'), await first.locator('.ds-composition-error').getAttribute('id'));
  assert.match((await first.locator('.ds-composition-error').textContent())!, /Centimetres/);
  assert.equal(await m.evaluate((el: HTMLInputElement) => el.validity.valid), false);
  assert.equal(await cm.inputValue(), '');
  await m.fill('0.005');
  assert.equal(await m.evaluate((el: HTMLInputElement) => el.validity.valid), true);
  assert.equal(await cm.inputValue(), '0.5');
  assert.equal(await m.getAttribute('aria-describedby'), null);
  await cm.fill('0.3');
  assert.equal(await cm.getAttribute('aria-invalid'), 'true');
  await m.fill('0.01');
  assert.equal(await cm.inputValue(), '1.0');
  assert.equal(await cm.getAttribute('aria-invalid'), null);
  await m.fill('10.001');
  assert.equal(await m.getAttribute('aria-invalid'), 'true');
  assert.equal(await groups.nth(1).locator('.ds-composition-error').textContent(), '');
  const ids = await page.locator('[id]').evaluateAll(elements => elements.map(element => element.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('configuration is complete and safe, and the same function can be serialized into an offline board', async t => {
  assert.throws(() => unitInputs({...lengths, rules: lengths.rules.slice(0, 1)}), TypeError);
  assert.throws(() => unitInputs({...lengths, rules: [...lengths.rules, lengths.rules[0]]}), TypeError);
  assert.throws(() => unitInputs({...lengths, rules: [{...lengths.rules[0], target: '__proto__'}, lengths.rules[1]]}), TypeError);
  assert.throws(() => unitInputs({...lengths, rules: [{...lengths.rules[0], target: 'missing'}, lengths.rules[1]]}), TypeError);
  assert.throws(() => unitInputs({...lengths, fields: [...lengths.fields, lengths.fields[0]]}), TypeError);
  assert.throws(() => unitInputs({...lengths, fields: [{...lengths.fields[0], scale: 0}, lengths.fields[1]]}), TypeError);
  assert.throws(() => unitInputs({...lengths, fields: [{...lengths.fields[0], max: Infinity}, lengths.fields[1]]}), TypeError);
  assert.throws(() => unitInputs({...lengths, fields: [{...lengths.fields[0], step: -0.5}, lengths.fields[1]]}), TypeError);
  assert.throws(() => unitInputs({...lengths, rules: [{...lengths.rules[0], format: {digits: 9}}, lengths.rules[1]]}), TypeError);
  assert.throws(() => unitInputs({...lengths, rules: [{...lengths.rules[0], format: {digits: 'raw', trim: true}}, lengths.rules[1]]}), TypeError);
  const page = await setup(t);
  await page.evaluate(async (definition) => {
    // Exercise the browser's offline module boundary before serializing its exported function.
    const {unitInputs} = await import('../system/unit-inputs.ts');
    const fromSource = Function(`return (${unitInputs.toString()})`)() as typeof unitInputs;
    const safe = {...definition, fields: definition.fields.map(field =>
      field.id === '__proto__' ? {...field, label: '<img src=x onerror=alert(1)> Metres'} : field)};
    document.body.append(fromSource(safe)({label: '<script>Distance</script>'}).element);
  }, lengths);
  const group = page.getByRole('group', {name: '<script>Distance</script>'});
  const m = group.getByRole('spinbutton', {name: '<img src=x onerror=alert(1)> Metres'});
  await m.fill('250');
  assert.equal(await group.getByRole('spinbutton', {name: 'Kilometres'}).inputValue(), '0.25');
  assert.equal(await group.locator('img, script').count(), 0);
});
