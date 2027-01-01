import assert from 'node:assert/strict';
import test from 'node:test';
import {cartReading} from './recheck-aladin.ts';
import {compareReading,stopped} from './recheck-draft.ts';
import {checkCostFile,checkRetailRows} from './recheck-kamis.ts';

test('한 권의 가격과 합계가 같아도 되지만, 직전 대여료가 섞이면 두 금액을 모두 남긴다',()=>{
  assert.equal(cartReading('버지니아 울프 산문선 · 50년 대여 19,600원\n상품금액 19,600원'),'버지니아 울프 산문선 · 대여 19,600원');
  const action='단권 구매로 복귀';
  const observed=cartReading('듄 구매 18,000원\n상품금액 19,600원');
  assert.throws(()=>compareReading(action,'듄 · 구매 18,000원',observed),error=>{
    assert.deepEqual(stopped('aladin',390,error),{id:'aladin',width:390,status:'mismatch',action,
      expected:'듄 · 구매 18,000원',actual:'듄 · 구매 18,000원, 19,600원'});
    return true;
  });
});

test('소매가격이 전부 있어도 이전 지역의 행이나 다른 품목을 대신한 중복 행을 거절한다',()=>{
  const seoul=['딸기 설향','500g','14,752','11,929','-19.1%'];
  const berry=['딸기 설향','500g','14,005','11,585','-17.3%'];
  const other=['감자','1kg','2,000','2,200','10%'];
  const read=(...rows:string[][])=>checkRetailRows('경기 선택',[berry,other],rows);
  assert.throws(()=>read(berry,other,seoul),/2행.*3행/);
  assert.throws(()=>read(berry,berry),/딸기 설향/);
  assert.throws(()=>read(other,seoul),/11,585.*11,929/);
});

test('표가 바뀌었어도 파일에 이전 품목의 값이 남거나 두 계가 뒤섞이면 저장을 통과시키지 않는다',()=>{
  const row=['2024','59.6','23.5','7.6','28.5','59.6','18.2','17.3','24.1'];
  const header='연도,비용별_계,직접비,간접비,이윤,단계별_계,출하,도매,소매\r\n';
  const file=header+row.map(value=>`"${value}"`).join(',');
  assert.throws(()=>checkCostFile('방울토마토 저장',file.replace('23.5','19.1'),[row]),/23.5.*19.1/);
  assert.throws(()=>checkCostFile('방울토마토 저장',file.replace('59.6','41.9'),[row]),/59.6.*41.9/);
  assert.equal(checkCostFile('방울토마토 저장',file,[row]),1);
});

test('금액을 읽지 못한 경우를 금액 불일치로 집계하지 않는다',()=>{
  assert.throws(()=>cartReading('듄 · 구매'),error=>{
    const record=stopped('aladin',390,error);
    assert.equal(record.status,'invalid');
    assert(!('actual' in record));
    return true;
  });
});
