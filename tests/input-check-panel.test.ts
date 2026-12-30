import assert from 'node:assert/strict';
import test from 'node:test';
import {inputCheckPanel} from '../src/screen/input-check-panel.ts';
import type {Snapshot} from '../src/screen/observe-screen.ts';

const box: [number,number,number,number] = [10,20,80,24];
const field: [number,number,number,number] = [95,20,55,24];
const base: Snapshot = {schema:'screen-styles/1',viewport:[600,400],variants:[],groups:[]};

test('검증과 불확실·미시도 결과를 분리하고 정적 후보를 승인으로 세지 않는다', () => {
  const html=inputCheckPanel({
    ...base,
    pieces:[{kind:'sliderInput',variant:'linked',box,count:1}],
    domainRegions:[{box,targets:[field],signals:['sliderInput'],count:1}],
    domainCrops:[{box,image:'data:image/png;base64,SCREENSHOT'}],
    inputProbes:[{structural:0,checks:[
      {kind:'sliderInput',status:'verified',boxes:[box,field]},
      {kind:'dimensionInput',status:'ambiguous',boxes:[box,field,box]},
      {kind:'sliderInput',status:'limit',boxes:[]},
    ]}],
  });
  assert.match(html,/조작 검증 1건 · 시도 후 미확인 1건 · 추가 대상 미시도 1건/);
  assert.match(html,/조작 전 구조로 추정한 입력 0곳/);
  assert.match(html,/슬라이더→숫자 칸, 숫자 칸→슬라이더를 각각 변경/);
  assert.match(html,/시작값을 복원했습니다/);
  assert.match(html,/data-capture="domain-0"/);
  assert.match(html,/href="#component-sliderInput"/);
  assert.doesNotMatch(html,/href="#component-dimensionInput"/);
  assert.doesNotMatch(html,/SCREENSHOT/);
  assert.match(html,/data-input-status="limit"/);
  assert.match(html,/추가 대상은 확인 한도에 도달해 조작하지 않았습니다/);
});

test('화면별 원본만 연결하고 임의 화면 이름은 HTML로 해석하지 않는다', () => {
  const html=inputCheckPanel({
    ...base,
    screens:['첫 화면','<img src=x onerror="alert(1)">'],
    pieces:[{kind:'dimensionInput',variant:'locked',count:1,box,screen:1,image:'data:image/png;base64,PIECE'}],
    domainCrops:[
      {box,screen:0,image:'data:image/png;base64,WRONG'},
      {box,screen:1,image:'data:image/png;base64,CORRECT'},
    ],
    inputProbes:[null,{checks:[{kind:'dimensionInput',status:'verified',boxes:[box,field,box]}]}],
  });
  assert.match(html,/검증 기록 없음 · 이전에 수집한 화면/);
  assert.match(html,/&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.doesNotMatch(html,/<img src=x/);
  assert.match(html,/data-capture="domain-1"/);
  assert.doesNotMatch(html,/data-capture="domain-0"/);
  assert.match(html,/href="#component-dimensionInput"/);
  assert.match(html,/잠금·해제 상태에서 너비와 높이를 각각 변경/);
  assert.doesNotMatch(html,/CORRECT|WRONG|PIECE/);
});

test('복원 실패와 조작 불가를 검증 성공과 구별해 명시한다', () => {
  const html=inputCheckPanel({...base,screens:['복원 실패','조작 불가'],inputProbes:[
    {checks:[{kind:'sliderInput',status:'notRestored',boxes:[box,field]}]},
    {checks:[{kind:'dimensionInput',status:'unavailable',boxes:[box,field,box]}]},
  ]});
  assert.match(html,/조작 검증 0건 · 시도 후 미확인 1건 \(복원 실패 1건 포함\) · 조작 미확인 1건/);
  assert.match(html,/시작 상태로 복원하지 못했습니다. 안전을 위해 이후 대상은 조작하지 않았습니다/);
  assert.match(html,/대상은 찾았으나 조작 가능 여부나 값의 반응을 확인하지 못했습니다/);
  assert.doesNotMatch(html,/class=\"input-check-images\"/);
});

test('이전 기록은 보드를 바꾸지 않고 범위 제외는 검증으로 오인하지 않는다', () => {
  assert.equal(inputCheckPanel(base),'');
  const html=inputCheckPanel({...base,inputProbes:[
    {checks:[],skipped:'structureOnly'},
    {checks:[],sample:'unavailable'},
  ],screens:['구조만','불러오기 실패']});
  assert.match(html,/조작 검증 0건 · 시도 후 미확인 0건/);
  assert.match(html,/구조만 기록한 화면 · 입력 조작 제외/);
  assert.match(html,/오프라인 예제 이미지를 열지 못해 입력 조작 제외/);
  assert.doesNotMatch(html,/data-input-status="verified"/);
});
