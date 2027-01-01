import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { auditRender } from '../src/audit/render-audit.ts';
import type { InputDesign } from '../src/screen/input-design.ts';
import type { Snapshot } from '../src/screen/observe-screen.ts';
import { identifyUnit } from '../src/screen/unit-rules.ts';

const run = promisify(execFile);
const cli = fileURLToPath(new URL('../src/cli/hwamyeon-gyeol.ts', import.meta.url));

// Unlike the temperature example, this converter rejects invalid edits itself.
// It has a numeric grid, bilingual names, and a separate button inside a label.
const mass = `<!doctype html><html lang="ko"><meta charset="utf-8"><title>질량</title>
  <style>label,input{display:block;margin:8px}</style><h1>질량 변환</h1>
  <label for="gram">그램 g (Grams) <button type="button">복사</button></label>
  <input id="gram" type="number" min="0" max="10000" step="1">
  <label>킬로그램 [kg]<input id="kilogram" type="number" min="0" max="10" step="0.001"></label>
  <span id="guide" role="status"></span>
  <script>
    const [g,kg]=document.querySelectorAll('input');
    const guide=document.querySelector('#guide');
    for(const field of [g,kg]) field.oninput=()=>{
      if(!field.validity.valid) {
        field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby','guide');
        guide.textContent='입력 범위를 확인하세요. 다른 칸은 이전 결과입니다.';return;
      }
      field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby');guide.textContent='';
      if(field===g) kg.value=g.value===''?'':(+g.value/1000).toFixed(3);
      else g.value=kg.value===''?'':(+kg.value*1000).toFixed(2);
    };
  </script></html>`;

test('다른 언어로 쓴 단위라도 모두 일치해야 하며 서로 다른 척도를 섞지 않는다', () => {
  assert.equal(identifyUnit('화씨 ℉ (Fahrenheit)'), '°F');
  assert.equal(identifyUnit('섭씨 [℃]'), '°C');
  assert.equal(identifyUnit('Celsius / ºC:'), '°C');
  assert.equal(identifyUnit('랭킨 °R (Rankine)'), '°R');
  assert.equal(identifyUnit('섭씨 ℉ (Celsius)'), undefined);
  assert.equal(identifyUnit('원래 금액 kg'), undefined);
});

test('빈 프로젝트에서 양방향 범위와 간격을 검사하고, 원본 없이 재실행해도 같은 판단을 내린다', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'gyol-new-project-'));
  t.after(() => rm(cwd, {recursive:true, force:true}));
  const requests: string[] = [];
  const server = createServer((req, res) => {
    requests.push(req.url!);
    res.writeHead(200, {'Content-Type':'text/html;charset=utf-8'}).end(mass);
  }).listen(0, '127.0.0.1');
  t.after(() => { server.close(); server.closeAllConnections(); });
  await once(server, 'listening');
  const addr = server.address();
  assert(addr && typeof addr !== 'string');
  await run(process.execPath, [cli,'probe',`http://127.0.0.1:${addr.port}/mass`,'--out','probe'], {cwd});
  assert.deepEqual(requests, ['/mass']);
  server.close();
  const snapshot: Snapshot = JSON.parse(await readFile(join(cwd,'probe/1/screens.json'),'utf8'));
  const evidence = snapshot.inputProbes![0]!.effects!.units![0];
  assert(evidence.status === 'confirmed' && evidence.recovery);
  assert.deepEqual(evidence.fields.map(f=>f.unit), ['g','kg']);
  const readDesign = async (dir: string, file = 'inventory.json'): Promise<InputDesign> =>
    JSON.parse(await readFile(join(cwd,dir,file),'utf8')).inputDesigns[0];
  const design = await readDesign('probe/1');
  const result = design.replay!.recovery!;
  assert.equal(result.status, 'match', JSON.stringify(result));
  for (const [i, field] of evidence.fields.entries()) {
    const cases = result.cases.filter(item=>item.plan.source===field.node);
    assert.deepEqual(cases.map(item=>item.plan.boundary).sort(), ['max','min','step']);
    for (const {steps} of cases) {
      assert.deepEqual(steps[2].original?.described,[field.node]);
      assert.deepEqual(steps[2].actual?.described,[field.node]);
      assert.notEqual(steps[3].actual?.values[1-i], steps[1].actual?.values[1-i]);
      assert.equal(steps[3].actual?.focus,field.node);
      assert.deepEqual(steps[3].actual?.invalid,[]);
    }
  }
  await run(process.execPath,[cli,'review','probe/1/screens.json','--static','--out','offline'],{cwd});
  assert.deepEqual((await readDesign('offline')).replay,design.replay);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:320,height:750}});
  page.setDefaultTimeout(3000);
  await page.goto(pathToFileURL(join(cwd,'offline/index.html')).href);
  const sheet=page.locator('#componentSheet');
  await sheet.locator('.composition-recovery > summary').click();
  await sheet.locator('.composition-recovery-case > summary').first().click();
  const g=sheet.getByRole('spinbutton',{name:'그램 (g)',exact:true});
  const kg=sheet.getByRole('spinbutton',{name:'킬로그램 (kg)'});
  await g.fill('250');
  assert.equal(await kg.inputValue(),'0.250');
  await g.press('ControlOrMeta+a');
  await page.keyboard.insertText('250.5');
  assert.equal(await g.getAttribute('aria-invalid'),'true');
  assert.equal(await kg.inputValue(),'0.250');
  assert.match(await sheet.locator('.ds-composition-error').innerText(),/이전 결과/);
  assert.deepEqual((await auditRender(page,'#componentPanel')).violations,[]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('350');
  assert.equal(await kg.inputValue(),'0.350');
  assert.equal(await g.getAttribute('aria-describedby'),null);
  assert(await g.evaluate(el=>document.activeElement===el));

  const interrupted=evidence.recovery[0];
  interrupted.frames.splice(2);
  interrupted.issue='interrupted';
  await writeFile(join(cwd,'partial.json'),JSON.stringify(snapshot));
  await run(process.execPath,[cli,'review','partial.json','--static','--out','partial'],{cwd});
  for (const file of ['system.json','inventory.json']) {
    const incomplete=await readDesign('partial',file);
    assert.equal(incomplete.replay?.functional.status,'match');
    assert.equal(incomplete.replay?.recovery?.status,'invalid');
    assert.equal(incomplete.conversion,undefined);
  }
  await page.goto(pathToFileURL(join(cwd,'partial/index.html')).href);
  assert.match(await sheet.innerText(),/입력 오류와 복구 · 검사 무효/);
  assert.equal(await sheet.locator('[download]').count(),0);
  delete evidence.recovery;
  await writeFile(join(cwd,'legacy.json'),JSON.stringify(snapshot));
  await run(process.execPath,[cli,'review','legacy.json','--static','--out','legacy'],{cwd});
  const legacy=await readDesign('legacy');
  assert.equal(legacy.replay?.recovery?.status,'unverified');
  assert.equal(legacy.conversion,undefined);
});
