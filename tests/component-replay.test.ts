import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { componentCheck, type CheckAssertion, type ComponentCheck } from '../src/review/component-check.ts';
import { replayComponent } from '../src/review/component-replay.ts';
import { componentLibrary } from '../src/screen/component-library.ts';

const button = { role: 'button', name: '추가' } as const;
const added = { role: 'status', name: '' } as const;
const email = { role: 'textbox', name: '회신 이메일 (필수)' } as const;
const switchTarget = { role: 'switch', name: '알림 받기' } as const;

function expected(target: CheckAssertion['target'], property: CheckAssertion['property'], value: string | boolean): CheckAssertion {
  return { target, property, expected: value };
}
function sample(component: string, cases: ComponentCheck['cases']) {
  return componentCheck({ schema: 'component-check/1', fingerprint: 'review-fingerprint', component,
    width: 430, question: '실제 조작과 초점, 상태를 확인합니다.', cases }, 'review-fingerprint');
}
function preview(kind: string) {
  const library = componentLibrary([{kind}]);
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${library.styles}</style>
    <main>${library.templates}</main><script>
      const template=document.querySelector('template[data-component]');
      const main=document.querySelector('main');
      main.append(template.content);template.remove();
      const mount=${library.runtime};mount(main,${JSON.stringify(kind)});
    </script></html>`;
}
function framesAreReal(frames: { image?: string }[]) {
  for (const frame of frames) {
    assert.match(frame.image ?? '', /^data:image\/png;base64,/);
    assert.equal(Buffer.from(frame.image!.split(',')[1], 'base64').subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  }
}

test('생성한 버튼 시연을 실제로 누르고 사례마다 별도 페이지에서 상태를 판정한다', async () => {
  const html = preview('button');
  const { check, checkId } = sample('Button', [
    { id:'change', kind:'change', title:'추가 누르기', steps:[
      { label:'초기', expect:[expected(button, 'visible', true)] },
      { label:'클릭', action:{kind:'click', target:button}, expect:[expected(button, 'focused', true), expected(added, 'text', '1개')] },
      { label:'현재 초점에서 Enter', action:{kind:'press', key:'Enter'}, expect:[expected(added, 'text', '2개')] },
    ] },
    { id:'guard', kind:'guard', title:'새 실행의 초기화', steps:[
      { label:'처음 누르기', action:{kind:'click', target:button}, expect:[expected(added, 'text', '1개')] },
    ] },
  ]);
  const run = await replayComponent(check, checkId, html);
  assert.equal(run.status, 'match');
  assert.equal(run.checkId, checkId);
  assert.equal(run.revision, createHash('sha256').update(html).digest('hex'));
  assert.deepEqual(run.cases.map(item => item.status), ['match','match']);
  assert.deepEqual(run.cases[0].frames[2].readings, [{actual:'2개'}]);
  framesAreReal(run.cases.flatMap(item => item.frames));
});

test('실제 입력의 native validity와 aria 오류·설명을 구분하고 예상 오류는 mismatch로 나타낸다', async () => {
  const { check, checkId } = sample('Input', [
    { id:'change', kind:'change', title:'입력 오류', steps:[
      { label:'형식 오류 입력', action:{kind:'fill', target:email, value:'wrong'}, expect:[
        expected(email, 'value', 'wrong'), expected(email, 'valid', false), expected(email, 'invalid', false),
      ] },
      { label:'초점 이탈', action:{kind:'press', key:'Tab', target:email}, expect:[
        expected(email, 'invalid', true), expected(email, 'description', '이메일 주소를 입력하세요. 예: name@example.org'),
      ] },
    ] },
    { id:'guard', kind:'guard', title:'올바른 입력', steps:[
      { label:'형식 맞춤', action:{kind:'fill', target:email, value:'name@example.org'}, expect:[
        expected(email, 'valid', true), expected(email, 'value', 'name@example.org'),
      ] },
    ] },
  ]);
  const run = await replayComponent(check, checkId, preview('input'));
  assert.equal(run.status, 'match');
  assert.deepEqual(run.cases[0].frames[1].readings, [{actual:true},{actual:'이메일 주소를 입력하세요. 예: name@example.org'}]);
  framesAreReal(run.cases.flatMap(item => item.frames));
  const wrong = structuredClone(check);
  wrong.cases[0].steps[0].expect[1].expected = true;
  const mismatch = await replayComponent(wrong, checkId, preview('input'));
  assert.equal(mismatch.status, 'mismatch');
  assert.equal(mismatch.cases[0].frames[0].status, 'mismatch');
  assert.deepEqual(mismatch.cases[0].frames[0].readings[1], {actual:false});
  assert.equal(mismatch.cases[1].status, 'match');
});

test('없거나 애매한 대상과 정의되지 않은 의미 상태는 거짓이 아니라 invalid다', async () => {
  const { check, checkId } = sample('Switch', [
    { id:'change', kind:'change', title:'스위치', steps:[
      { label:'처음', expect:[expected(switchTarget,'checked',false)] },
      { label:'Space 누르기', action:{kind:'press', key:'Space', target:switchTarget}, expect:[expected(switchTarget,'checked',true)] },
    ] },
    { id:'guard', kind:'guard', title:'의미 없는 상태와 누락', steps:[
      { label:'눌림 상태는 스위치에 없음', expect:[expected(switchTarget,'pressed',false), expected({role:'text',name:'없는 문장'},'visible',false)] },
      { label:'대상 없는 조작', action:{kind:'click',target:{role:'button',name:'없는 버튼'}}, expect:[expected(switchTarget,'checked',false)] },
      { label:'남은 독립 관찰', action:{kind:'press',key:'Tab',target:switchTarget}, expect:[expected(switchTarget,'checked',false)] },
    ] },
  ]);
  const run = await replayComponent(check, checkId, preview('toggle'));
  assert.equal(run.cases[0].status, 'match');
  assert.equal(run.status, 'invalid');
  assert.equal(run.cases[1].frames.length, 3);
  assert.equal(run.cases[1].frames[0].status, 'invalid');
  assert.deepEqual(run.cases[1].frames[0].readings.map(item => !!item.issue), [true,true]);
  assert.equal(run.cases[1].frames[1].status, 'invalid');
  assert.deepEqual(run.cases[1].frames[1].readings, []);
  assert.equal(run.cases[1].frames[2].status, 'match');
  framesAreReal(run.cases.flatMap(item => item.frames));
});

test('이름은 선택자·코드가 아니며 시연 밖 대상과 링크 키 작동을 허용하지 않는다', async () => {
  const html = `<!doctype html><main><div class="api-stage">
    <button type="button" onclick="this.textContent='선택됨'">안쪽</button>
    <a href="https://example.invalid/">바깥 이동</a>
    <span>보임</span><span hidden>숨김</span>
    <button type="button">중복</button><button type="button">중복</button>
  </div></main><button type="button">바깥쪽</button>`;
  const badName = { role:'button', name:'button, .api-stage button' } as const;
  const { check, checkId } = sample('Button', [
    { id:'change', kind:'change', title:'시연 내부', steps:[
      { label:'찾지 못한 선택자 문자열', action:{kind:'click',target:badName}, expect:[expected({role:'button',name:'안쪽'},'visible',true)] },
      { label:'진짜 버튼', action:{kind:'click',target:{role:'button',name:'안쪽'}}, expect:[expected({role:'button',name:'선택됨'},'visible',true)] },
      { label:'숨긴 글자', action:{kind:'press',key:'Tab',target:{role:'button',name:'선택됨'}}, expect:[expected({role:'text',name:'숨김'},'visible',false), expected({role:'text',name:'보임'},'visible',true)] },
      { label:'중복 이름은 모호함', action:{kind:'click',target:{role:'button',name:'중복'}}, expect:[expected({role:'text',name:'보임'},'visible',true)] },
    ] },
    { id:'guard', kind:'guard', title:'밖과 이동 차단', steps:[
      { label:'시연 밖은 찾지 않음', action:{kind:'click',target:{role:'button',name:'바깥쪽'}}, expect:[expected({role:'button',name:'안쪽'},'visible',true)] },
      { label:'링크는 키 대상 아님', action:{kind:'press',key:'Enter',target:{role:'button',name:'안쪽'}}, expect:[expected({role:'text',name:'보임'},'visible',true)] },
    ] },
  ]);
  check.cases[1].steps[1].action = {kind:'press',key:'Enter',target:{role:'link',name:'바깥 이동'}} as never;
  const run = await replayComponent(check, checkId, html);
  assert.equal(run.status, 'invalid');
  assert.deepEqual(run.cases[0].frames.map(frame=>frame.status), ['invalid','match','match','invalid']);
  assert.deepEqual(run.cases[1].frames.map(frame=>frame.status), ['invalid','invalid']);
  assert.deepEqual(run.cases[0].frames[2].readings, [{actual:false},{actual:true}]);
  framesAreReal(run.cases.flatMap(item=>item.frames));
});
