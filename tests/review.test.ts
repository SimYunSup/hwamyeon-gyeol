import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { combineScreens, compileScreen, renderBoard } from '../src/screen/screen-system.ts';
import type { Snapshot } from '../src/screen/observe-screen.ts';
import { serveReview } from '../src/review/review-server.ts';
import { observed } from './fixtures/screen-evidence.ts';
import { rememberState } from '../src/screen/state-check.ts';
import { createReview } from '../src/screen/screen-review.ts';

const cli = [fileURLToPath(new URL('../src/cli/hwamyeon-gyeol.ts', import.meta.url)), 'review'];
test('결정 재개 시 병합으로 사라진 번호를 다른 후보에 적용하지 않고 이전 CSS도 제거한다', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'review-cards-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const source = join(dir, 'screen.json');
  const behavior = observed('toolbar');
  const snapshot = {
    schema: 'screen-styles/1',
    viewport: [800, 600],
    captures: [{ run: behavior.run, source: behavior.source }],
    groups: [[0, 1], [1, 2]].map((parts, i) => ({
      kind: 'toolbar', align: 'left', count: 1, family: i + 1, parts, behavior,
    })),
    variants: ['button', 'text', 'button', 'input'].map((role, i) => ({
      role, count: 1, style: { 'font-size': `${12 + i}px` },
    })),
  };
  writeFileSync(source, JSON.stringify(snapshot));
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [...cli, source, ...args], { cwd: dir, encoding: 'utf8' });
  const approve = run('approve', '1', '2');
  assert.equal(approve.status, 0, approve.stderr);
  const css = join(dir, 'out', 'screen', 'approved.css');
  assert.match(readFileSync(css, 'utf8'), /ui-button-2/);
  assert.equal(run('merge', '통합 액션', '1', '2').status, 0);
  assert.equal(readFileSync(css, 'utf8'), '');
  const discussion = run('discuss', '1');
  assert.equal(discussion.status, 0, discussion.stderr);
  assert.doesNotMatch(discussion.stdout, /통합 액션|font-size|fingerprint/);
  const { members } = JSON.parse(discussion.stdout);
  assert.deepEqual(members.map((m: {regions:{roles:string[]}[]})=>m.regions.flatMap(r=>r.roles)),
    [['button','text'],['text','button']]);
  assert.equal(run('discuss', '2').status, 2);
  assert.equal(readFileSync(css, 'utf8'), '');
  assert.equal(run('approve', '3', '2').status, 2);
  assert.match(run('list').stdout, /#3\s+입력\s+·\s+대기/);
  assert.equal(run('approve', '1').status, 0);
  const exported = run('export');
  assert.equal(exported.stdout, readFileSync(css, 'utf8'));
  assert.match(exported.stdout, /ui-button-1/);
  assert.match(exported.stdout, /ui-button-2/);
  assert.doesNotMatch(exported.stdout, /ui-input-1/);
  writeFileSync(source, JSON.stringify({ ...snapshot, viewport: [375, 600] }));
  assert.equal(run('approve', '3').status, 2);
  assert.equal(readFileSync(css, 'utf8'), exported.stdout);
});

test('단계 복귀 후에는 직전 화면과 유지 기준을 바꿔 보고, 값 유실·미확인·경로 단절은 승인하지 않는다',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'review-retention-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:360,height:640}});
  page.setDefaultTimeout(3500);
  await page.setContent(`<div id="options"><label><input type="checkbox" id="delivery">배송 선택</label>
    <button onclick="options.hidden=true;confirmStep.hidden=false">다음</button></div>
    <button id="confirmStep" hidden onclick="options.hidden=false;confirmStep.hidden=true">이전</button>`);
  const shot=async(name:string)=>page.screenshot({path:join(dir,`${name}.png`)});
  await shot('start');
  await page.check('#delivery');
  const compare=await rememberState(page,'선택','#delivery','checked');
  await shot('chosen');
  await page.getByText('다음').click();
  const hidden=await compare();
  await shot('next');
  await page.getByText('이전').click();
  const kept=await compare();
  await shot('return');
  await page.uncheck('#delivery');
  const lost=await compare();
  const record=observed('checkbox','배송','배송 방법');
  record.required=['선택','다음','복귀'];
  record.transitions=record.required.map((state,i)=>({
    state,verification:'confirmed',trigger:'click',before:['start.png','chosen.png','next.png'][i],
    after:['chosen.png','next.png','return.png'][i],
  }));
  const last=record.transitions[2];
  last.retention=kept;
  const snapshot:Snapshot={schema:'screen-styles/1',viewport:[360,640],groups:[],
    captures:[{run:record.run,source:record.source}],
    variants:[{role:'checkbox',style:{color:'navy'},count:1,behavior:record}]};
  const input=compileScreen(snapshot);
  const review=createReview(input);
  review.decide(0,'approved');
  assert.match(review.approvedCSS(),/navy|var\(/);
  const file=join(dir,'screen.json');
  const show=()=>{
    writeFileSync(file,JSON.stringify(snapshot));
    return spawnSync(process.execPath,[...cli,file,'show','1'],{cwd:dir,encoding:'utf8'}).stdout;
  };
  assert.match(show(),/선택 → 다음 → 복귀.*유지 확인/);
  await page.setContent(renderBoard(snapshot,input,false,dir).html);
  await page.locator('#reviewMode').click();
  await page.locator('.open-proof').click();
  assert.match(await page.locator('#proofRetention').innerText(),/선택 → 다음 → 복귀.*유지 확인/);
  const left=page.locator('#proofFrames figcaption').first();
  assert.match(await left.innerText(),/next\.png/);
  await page.locator('#proofCompare').press('Enter');
  assert.match(await left.innerText(),/chosen\.png/);
  await page.locator('#proofCompare').press('Enter');
  assert.match(await left.innerText(),/next\.png/);
  for (const [check,problem] of [[lost,/유지 실패/],[hidden,/유지 미확인/],[kept,/단계 연결 미확인/]] as const) {
    last.retention=check;
    if(check===kept) last.before='unrelated.png';
    const blocked=createReview(compileScreen(snapshot));
    assert.throws(()=>blocked.decide(0,'approved'),problem);
    assert.equal(blocked.approvedCSS(),'');
  }
  assert.match(show(),/단계 연결 미확인/);
  await page.setContent(renderBoard(snapshot,compileScreen(snapshot)).html);
  await page.locator('#reviewMode').click();
  await page.locator('.open-proof').click();
  assert.match(await page.locator('#proofRetention').innerText(),/단계 연결 미확인/);
  assert(await page.locator('#proofCompare').isHidden());
});

test('여러 선택지는 원본에만 남고, 연속된 한 과업의 각 확인 결과와 근거를 차례로 읽는다',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'review-flow-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:375,height:800}});
  page.setDefaultTimeout(3500);
  const record=observed('양식','입력','신청 초안 만들기');
  record.journey=true;
  record.existing={kind:'compose',reference:'기본 입력을 조합하고 진행 단계는 화면에서 관리합니다.'};
  record.required=['열기','선택','복귀'];
  record.transitions=[
    {state:'열기',verification:'confirmed',trigger:'시작',before:'start.png',after:'form.png',outcome:'입력창이 열렸습니다.',
      probe:{state:'hit',after:'blocked'}},
    {state:'선택',verification:'confirmed',trigger:'레이블 클릭',before:'form.png',after:'checked.png',outcome:'선택 표시가 바뀌었습니다.',
      probe:{state:'hit',box:[20,100,240,44],cue:[30,112,20,20],kind:'label'}},
    {state:'복귀',verification:'confirmed',trigger:'이전',before:'checked.png',after:'back.png',outcome:'선택이 남아 있습니다.',
      retention:{from:'선택',property:'checked',result:'kept'}},
  ];
  const parts=[0,0,0,1,1,2];
  const sample:Snapshot={schema:'screen-styles/1',viewport:[375,800],captures:[{run:record.run,source:record.source}],
    variants:['checkbox','radio','button'].map(role=>({role,style:{color:'black'},count:3})),
    groups:[{family:1,kind:'dialog',count:1,parts,align:'left',behavior:record}]};
  const compiled=compileScreen(sample);
  assert.deepEqual(compiled.branches.candidates,[]);
  assert.equal(compiled.plans[0].recommended,undefined);
  assert.deepEqual(compiled.plans[0].options,{});
  const file=join(dir,'task.json');
  writeFileSync(file,JSON.stringify(sample));
  const discussed=spawnSync(process.execPath,[...cli,file,'discuss','1'],{cwd:dir,encoding:'utf8'});
  assert.equal(discussed.status,0,discussed.stderr);
  assert.doesNotMatch(discussed.stdout,/recommended|composite|신청 초안|checked\.png/);
  const html=join(dir,'board.html');
  writeFileSync(html,renderBoard(sample,compiled).html);
  await page.goto(pathToFileURL(html).href+'#flow-1');
  const modal=page.locator('#proofDialog[open]');
  assert.match(await modal.locator('#proofTitle').innerText(),/신청 초안/);
  assert.match(await modal.locator('#proofMethod').innerText(),/ClickWise.*가림/);
  await modal.locator('#proofNext').press('Enter');
  assert.match(await modal.locator('#proofMethod').innerText(),/GUI-TELL.*240 × 44/);
  await modal.locator('#proofNext').press('Enter');
  assert.match(await modal.locator('#proofMethod').innerText(),/WebsiteBench/);
  assert.match(await modal.locator('#proofRetention').innerText(),/유지 확인/);
  assert(await modal.locator('#proofNext').isDisabled());
  await modal.locator('#proofPrev').click();
  assert.match(await modal.locator('#proofOutcome').innerText(),/선택 표시/);
  await modal.locator('#proofClose').click();
  await page.locator('#inventorySearch').fill('대화상자');
  await page.locator('#componentEvidence .component-record button').click();
  assert.match(await modal.locator('#proofTitle').innerText(),/신청 초안/);
  await modal.locator('#proofClose').click();
  await page.locator('#reviewMode').click();
  const card=page.locator('#candidates article');
  assert.equal(await card.locator('.derive').count(),0);
  assert.doesNotMatch(await card.innerText(),/Composite|추천 제안/);
  const summary=card.locator('.part-evidence summary');
  assert.match(await summary.innerText(),/체크박스 3개.*라디오 버튼 2개/);
  await summary.click();
  await card.locator('.evidence .sample').first().waitFor();
  await card.locator('.openDesign').click();
  assert(await page.locator('#designOptions').isHidden());
  assert(await page.locator('#apiSection').isHidden());
  assert(await page.locator('#recommendation').isHidden());
  for (const breakPath of ['gap','order','missing','no-outcome'] as const) {
    const copy=structuredClone(sample);
    const events=copy.groups[0].behavior!.transitions;
    if (breakPath==='gap') events[0].after='different.png';
    if (breakPath==='order') events.reverse();
    if (breakPath==='missing') events.splice(1,1);
    if (breakPath==='no-outcome') delete events[1].outcome;
    const review=createReview(compileScreen(copy));
    assert.throws(()=>review.decide(0,'approved'),/원본 기록|결과를 확인/);
    assert.equal(review.approvedCSS(),'');
  }
});

test('선택한 화면과 대조 사례의 전후 PNG·빠진 상태를 열어도 판정은 바뀌지 않고 폴더 밖의 파일은 읽지 않는다',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'review-proof-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const folder=join(dir,'captures');
  mkdirSync(folder);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  page.setDefaultTimeout(3500);
  const entries=[observed('button','목록'),observed('button','상세'),observed('button','대조')];
  for(const [i,entry] of entries.entries()){
    const paths=['시작','선택','복귀'].map(s=>`${entry.source}-${s}.png`);
    for(const [j,file] of paths.entries()){
      await page.setViewportSize({width:520+i*100+j,height:120});
      await page.setContent(`<button aria-pressed="${j===1}">${entry.source} ${j}</button>`);
      await page.screenshot({path:join(folder,file)});
    }
    for(const [j,event] of entry.transitions.entries()){
      event.before=paths[j];event.after=paths[j+1];
    }
  }
  const [first,second,third]=entries;
  for (const [i,e] of [first,second].entries())
    e.implementation={id:'actions.ts#toggle',revision:'a2',consumer:{file:'screens.ts',owner:e.source,lines:[i+1]}};
  third.contract.result='다른 동작';
  first.extraction={tried:'기존 조합',gap:'상태 중복',improvement:'값 하나',counterexample:{
    source:third.source,flow:third.flow,expected:'exclude',observation:third,
  }};
  function source(e:typeof first){
    const snapshot:Snapshot={schema:'screen-styles/1',viewport:[720,400],groups:[],
      captures:[{source:e.source,run:e.run}],variants:[{role:'button',style:{color:'blue'},count:e===second?3:1,behavior:e}]};
    return {name:e.source,snapshot};
  }
  const shot=combineScreens([source(first),source(second)]);
  const input=compileScreen(shot);
  await page.setViewportSize({width:320,height:600});
  await page.setContent(renderBoard(shot,input).html);
  await page.locator('#reviewMode').click();
  await page.locator('.open-proof').first().click();
  assert.match(await page.locator('#proofNote').innerText(),/파일 이름만/);
  assert.equal(await page.locator('#proofFrames img').count(),0);

  await page.setContent(renderBoard(shot,input,false,folder).html);
  const sourcePicker=page.locator('.pane .screen').first();
  // Sample order and the candidate's frequency order differ.
  for (const index of [1,0]) {
    await page.locator('#browseMode').click();
    await page.locator('.inventory-card[data-kind=button]').click();
    await page.locator('#inventorySample').selectOption({index});
    await page.locator('#inventoryReview').click();
    assert.equal(await sourcePicker.inputValue(),String(index));
  }
  assert.match(await page.locator('.observation-count').first().innerText(),/이 화면 1회.*전체 4회/);
  assert.doesNotMatch(await page.locator('.guardrail').first().innerText(),/screens\.ts:2/);
  await sourcePicker.selectOption('1');
  assert.match(await page.locator('.observation-count').first().innerText(),/이 화면 3회.*전체 4회/);
  assert.match(await page.locator('.guardrail').first().innerText(),/screens\.ts:2/);
  const show=page.locator('.open-proof').first();
  await show.press('Enter');
  const widths=()=>page.locator('#proofFrames img').evaluateAll(imgs=>Promise.all(imgs.map(async image=>{
    const img=image as HTMLImageElement;
    await img.decode();
    return img.naturalWidth;
  })));
  assert.deepEqual(await widths(),[620,621]);
  await page.locator('#proofStates button').last().press('Enter');
  assert.deepEqual(await widths(),[621,622]);
  await page.locator('#proofSize').press('Enter');
  assert(await page.locator('#proofFrames figure').first().evaluate(f=>f.scrollWidth>f.clientWidth));
  assert(await page.locator('#proofDialog').evaluate(d=>d.scrollWidth===d.clientWidth));
  await page.locator('#proofSource').selectOption({index:1});
  assert.match(await page.locator('#proofBasis').innerText(),/구별해야 할 동작/);
  assert.deepEqual(await widths(),[720,721]);
  // Reopen before the old native close event has been delivered.
  await show.evaluate(button=>{
    document.getElementById('proofClose')!.click();
    (button as HTMLElement).click();
  });
  await page.locator('#proofClose').click({trial:true});
  assert.deepEqual(await widths(),[620,621]);
  await page.keyboard.press('Escape');
  assert(await show.evaluate(el=>el===document.activeElement));
  assert(await page.locator('#export').isDisabled());

  const copied=structuredClone(shot);
  const changes=copied.variants[1].behavior!.transitions;
  for (const [file,original] of [['복제전','목록-선택'],['복제후','목록-시작']])
    writeFileSync(join(folder,`${file}.png`),readFileSync(join(folder,`${original}.png`)));
  changes[0].before='복제전.png';
  changes[0].after='복제후.png';
  changes[1].after='빠진사진.png';
  await page.setContent(renderBoard(copied,compileScreen(copied),false,folder).html);
  await page.locator('#reviewMode').click();
  await sourcePicker.selectOption('1');
  assert.match(await show.innerText(),/사진 확인 필요/);
  await show.press('Enter');
  assert.match(await page.locator('#proofNote').innerText(),/다른 출처.*독립/);
  assert.deepEqual(await widths(),[521,520]);
  await page.locator('#proofStates button').last().click();
  assert.match(await page.locator('#proofNote').innerText(),/대조할 수 없습니다/);
  assert.match(await page.locator('#proofFrames').innerText(),/빠진사진.png/);
  assert.deepEqual(await widths(),[621]);
  await page.locator('#proofSource').selectOption({index:1});
  assert.equal(await page.locator('#proofNote').innerText(),'');
  assert.deepEqual(await widths(),[720,721]);
  await page.keyboard.press('Escape');
  assert(await page.locator('#export').isDisabled());

  const protectedShot=source(first).snapshot;
  protectedShot.survey={scope:'site',pages:[{name:'/contact',screen:0,result:'captured',structureOnly:true}]};
  assert.throws(()=>compileScreen(protectedShot),/구조만.*동작 원본/);
  const restrictedCounter=structuredClone(shot);
  restrictedCounter.survey={scope:'site',pages:restrictedCounter.screens!.map((name,screen)=>({
    name,screen,result:'captured',...(screen===1?{structureOnly:true}:{})
  }))};
  restrictedCounter.captures![1]!.source=third.source;
  delete restrictedCounter.variants[1].behavior;
  assert.throws(()=>compileScreen(restrictedCounter),/구조만.*동작 원본/);

  const incomplete=structuredClone(first);
  delete incomplete.extraction;
  incomplete.transitions.pop();
  incomplete.transitions[0].verification='failed';
  const partial=source(incomplete).snapshot;
  await page.setContent(renderBoard(partial,compileScreen(partial),false,folder).html);
  await page.locator('#reviewMode').click();
  await show.press('Enter');
  assert.match(await page.locator('#proofAction').innerText(),/실패/);
  assert.deepEqual(await widths(),[520,521]);
  await page.locator('#proofStates button').last().press('Enter');
  assert.match(await page.locator('#proofAction').innerText(),/미확인/);
  assert.equal(await page.locator('#proofFrames img').count(),0);
  await page.keyboard.press('Escape');
  assert(await page.locator('article [data-action=approved]').first().isDisabled());
  writeFileSync(join(folder,'invalid.png'),'not a picture');
  incomplete.transitions[0].before='invalid.png';
  assert.throws(()=>renderBoard(partial,compileScreen(partial),false,folder),/PNG가 아닙니다/);
  writeFileSync(join(dir,'outside.png'),readFileSync(join(folder,'목록-시작.png')));
  symlinkSync(join(dir,'outside.png'),join(folder,'link.png'));
  incomplete.transitions[0].before='link.png';
  assert.throws(()=>renderBoard(partial,compileScreen(partial),false,folder),/폴더 안/);
  incomplete.transitions[0].before='../outside.png';
  assert.throws(()=>compileScreen(partial),/동작 근거/);
  const invalid=spawnSync(process.execPath,[...cli,'--evidence-dir',folder,'--no-open'],{cwd:dir,encoding:'utf8',timeout:3000});
  assert.equal(invalid.status,2,invalid.stderr);
  assert.match(invalid.stderr,/저장한 화면/);
});

test('웹 검토는 서버에서 승인 CSS를 다시 만들고 오래된 탭의 덮어쓰기를 거부한다', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'review-web-'));
  const server = serveReview(undefined, dir, 0, false);
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const origin = `http://127.0.0.1:${address.port}`;
  const headers = { 'Content-Type': 'application/json', Origin: origin };
  const path = join(dir, 'input.json');
  const behavior = observed('input');
  const body = JSON.stringify({
    schema: 'screen-styles/1',
    viewport: [800, 600],
    captures: [{ run: behavior.run, source: behavior.source }],
    groups: [],
    variants: [{ role: 'input', count: 1, behavior, style: { color: 'red' } }],
  });
  writeFileSync(path, body);
  const post = (body: string) => fetch(origin + '/snapshot', { method: 'POST', headers, body });
  assert.equal((await post('bad JSON')).status, 400);
  assert.equal((await post(body)).status, 204);
  assert.equal((await post(body)).status, 409);
  const initial = await fetch(origin + '/review');
  const etag = initial.headers.get('etag')!;
  assert.equal(await initial.json(), null);
  const cliResult = spawnSync(process.execPath, [...cli, path, '--out', join(dir, 'other'), 'approve', '1']);
  assert.equal(cliResult.status, 0);
  const data = JSON.parse(readFileSync(join(dir, 'other', 'review.json'), 'utf8'));
  data.decisions[0].classes = ['forged'];
  const put = (value: unknown) =>
    fetch(origin + '/review', {
      method: 'PUT',
      headers: { ...headers, 'If-Match': etag },
      body: JSON.stringify(value),
    });
  assert.equal((await put({ ...data, fingerprint: 'wrong' })).status, 400);
  assert.equal((await put(data)).status, 204);
  data.decisions[0].status = 'rejected';
  assert.equal((await put(data)).status, 409);
  const restored = await (await fetch(origin + '/review')).json();
  assert.equal(restored.decisions[0].status, 'approved');
  assert.deepEqual(restored.decisions[0].classes, ['ui-input-1']);
  assert.match(readFileSync(join(dir, 'approved.css'), 'utf8'), /\.ui-input-1/);
});
