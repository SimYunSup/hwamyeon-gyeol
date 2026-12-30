import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { chromium } from 'playwright';
import { prepareDimensions, probeDimensions } from '../src/screen/dimension-probe.ts';

const pageBody = (lock = '<label>Keep aspect ratio <input id="lock" type="checkbox" checked></label>', extra = '') => `
  <h1>Resize image</h1>
  <section>
    <label for="width">Width</label><input id="width" type="number" min="10" max="2000" value="1200">
    <label for="height">Height</label><input id="height" type="number" min="10" max="2000" value="800">
    ${lock}${extra}
  </section>
  <script>
    const width = document.querySelector('#width');
    const height = document.querySelector('#height');
    const toggle = document.querySelector('#lock');
    let locked = toggle.matches('input') ? toggle.checked : toggle.getAttribute('aria-pressed') === 'true';
    toggle.addEventListener('click', () => {
      locked = toggle.matches('input') ? toggle.checked : !locked;
      if (toggle.hasAttribute('aria-pressed')) toggle.setAttribute('aria-pressed', String(locked));
    });
    width.addEventListener('input', () => { if (locked) height.value = String(Math.round(Number(width.value) * 2 / 3)); });
    height.addEventListener('input', () => { if (locked) width.value = String(Math.round(Number(height.value) * 3 / 2)); });
  </script>`;

async function browserPage(t: TestContext, html: string) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 1000, height: 700 } });
  page.setDefaultTimeout(1800);
  await page.setContent(html);
  return page;
}

test('both dimensions really respond in both directions under a lock and remain independent when unlocked', async t => {
  const page = await browserPage(t, pageBody(undefined,
    '<label>DPI <input type="number" value="72"></label>'));
  const before = await page.locator('#width').boundingBox();
  const checks = await probeDimensions(page);
  assert.equal(checks.length, 1);
  assert.deepEqual({ kind: checks[0].kind, status: checks[0].status, locked: checks[0].locked },
    { kind: 'dimensionInput', status: 'verified', locked: true });
  assert.equal(checks[0].boxes.length, 3);
  assert.equal(checks[0].boxes[0][0], Math.floor(before!.x));
  assert.deepEqual(await page.locator('#width,#height').evaluateAll(elements => elements.map(e => (e as HTMLInputElement).value)), ['1200', '800']);
  assert.equal(await page.locator('#lock').isChecked(), true);
  assert.equal(await page.getByLabel('DPI').inputValue(), '72');
});

test('포커스가 빠지면 취소되는 지연 계산도 두 방향과 잠금 해제를 따로 검증한다', async t => {
  // This exercises the browser's actual focus/keyup order; a mocked clock
  // would also stop the animation frames on which the probe observes changes.
  const page=await browserPage(t,`<h1>편집</h1>
    <label>너비<input type="number" value="1200"></label>
    <label>높이<input type="number" value="800"></label>
    <label><input type="checkbox" checked>비율 고정</label>
    <script>
      const [w,h,lock]=document.querySelectorAll('input');
      for (const [a,b,scale] of [[w,h,2/3],[h,w,3/2]]) {
        let timer;
        a.onblur=()=>clearTimeout(timer);
        a.onkeyup=e=>{
          if (!/^\\d$/.test(e.key)) return;
          clearTimeout(timer);
          if (lock.checked) timer=setTimeout(()=>b.value=Math.round(a.value*scale),260);
        };
      }
    </script>`);
  const [check]=await probeDimensions(page);
  assert.equal(check.status,'verified');
  assert.equal(check.locked,true);
  assert.equal(await page.getByLabel('너비').inputValue(),'1200');
  assert.equal(await page.getByLabel('높이').inputValue(),'800');
  assert.equal(await page.getByLabel('비율 고정').isChecked(),true);
});

test('initially unlocked state and semantic custom lock button are discovered from behavior', async t => {
  const page = await browserPage(t, pageBody('<button id="lock" title="Keep aspect ratio" type="button" aria-pressed="false">Lock</button>'));
  const checks = await probeDimensions(page);
  assert.equal(checks[0]?.status, 'verified');
  assert.equal(checks[0]?.locked, false);
  assert.equal(await page.locator('#lock').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(await page.locator('#width,#height').evaluateAll(elements => elements.map(e => (e as HTMLInputElement).value)), ['1200', '800']);
});

test('custom aspect div without a static state is accepted only after observing both modes', async t => {
  const page = await browserPage(t, pageBody('<div id="lock" tabindex="0" title="Lock aspect ratio">Lock</div>'));
  const checks = await probeDimensions(page);
  assert.equal(checks[0]?.status, 'verified');
  assert.equal(checks[0]?.locked, false);
  assert.deepEqual(await page.locator('#width,#height').evaluateAll(elements => elements.map(e => (e as HTMLInputElement).value)), ['1200', '800']);
});

test('an unrelated button or non-proportional auto height never establishes a verified ratio', async t => {
  const page = await browserPage(t, `<h1>Resize image</h1><label>Width <input id="width" type="number" value="1200"></label>
    <label>Height <input id="height" type="number" value="800"></label>
    <button type="button">Download image</button>`);
  assert.deepEqual(await probeDimensions(page), []);
  assert.equal(await page.locator('#width').inputValue(), '1200');
  const page2 = await browserPage(t, `<h1>Resize image</h1><section>
    <label>Width <input id="width" type="number" value="1200"></label>
    <label>Height <input id="height" type="number" value="800"></label>
    <button id="lock" type="button" aria-pressed="true" title="Lock aspect ratio">Lock</button></section>
    <script>
      const width = document.querySelector('#width'), height = document.querySelector('#height'), lock = document.querySelector('#lock');
      lock.onclick = () => lock.setAttribute('aria-pressed', String(lock.getAttribute('aria-pressed') !== 'true'));
      width.oninput = () => { if (lock.getAttribute('aria-pressed') === 'true') height.value = String(Number(width.value) + 100); };
      height.oninput = () => { if (lock.getAttribute('aria-pressed') === 'true') width.value = String(Number(height.value) + 100); };
    </script>`);
  const result = await probeDimensions(page2);
  assert.notEqual(result[0]?.status, 'verified');
  assert.equal(await page2.locator('#width').inputValue(), '1200');
  assert.equal(await page2.locator('#height').inputValue(), '800');
  assert.equal(await page2.locator('#lock').getAttribute('aria-pressed'), 'true');
});

test('offline setup only attaches a generated image to a unique image-resizing chooser', async t => {
  const page = await browserPage(t, `<h1>Resize image</h1><label>Choose image <input id="image" type="file" accept="image/png,image/jpeg"></label>
    <label>Dimensions <input type="radio" name="mode" value="dimensions"></label>
    <label>Percent <input type="radio" name="mode" value="percent" checked></label>
    <img alt="preview"><script>document.querySelector('#image').onchange=e=>{
      document.querySelector('img').src=URL.createObjectURL(e.target.files[0]);
    }</script>`);
  assert.equal(await prepareDimensions(page), 'loaded');
  assert.deepEqual(await page.locator('img').evaluate(el=>[(el as HTMLImageElement).naturalWidth,(el as HTMLImageElement).naturalHeight]),[1200,800]);
  assert.equal(await page.getByLabel('Dimensions').isChecked(), true);
  const unrelated = await browserPage(t, '<h1>Account profile</h1><label>Picture <input type="file" accept="image/png"></label>');
  assert.equal(await prepareDimensions(unrelated), undefined);
  assert.equal(await unrelated.locator('input').evaluate(el => (el as HTMLInputElement).files?.length), 0);
});
