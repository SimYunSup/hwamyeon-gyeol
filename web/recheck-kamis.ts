import assert from 'node:assert/strict';
import type {Page} from 'playwright';
import {composedText} from './cases/ready-for-capture.ts';
import data from './cases/kamis/kamis-data.json' with {type:'json'};
import type {CheckResult} from './recheck.ts';

export async function checkKamis(page:Page,id:string,tag:string):Promise<CheckResult>{
  const screen=page.locator(`gyol-${id}`);
  const field=(name:string)=>screen.locator(`select[data-test=${name}]:visible`);
  const choose=(name:string,label:string)=>field(name).selectOption({label});
  const steps:CheckResult['steps']=[];
  const rows=async()=>screen.locator(`${tag} tbody tr:visible`).evaluateAll(rows=>rows.map(row=>
    [...row.querySelectorAll('th,td')].map(cell=>(cell as HTMLElement).innerText.replaceAll('−','-').replace(/\s+/g,''))));
  const compact=(cells:string[])=>cells.map(text=>text.replaceAll('−','-').replace(/\s+/g,''));
  if(id==='kamisprice'){
    async function prices(action:string,number:string,region:string){
      const report=data.kamisprice.reports.find(entry=>entry.number===number&&entry.region===region)!;
      const actual=await rows();
      const expected=report.retail.flatMap(table=>table.rows);
      const rendered=new Set(actual.map(row=>row.join('\\t')));
      for(const row of expected)assert(rendered.has(compact(row).join('\\t')),`${action}: ${row.join(' / ')}`);
      const target=expected.find(row=>row[0].includes('딸기'))!;
      const [item,unit,before,after]=target;
      steps.push({action,result:`${number} ${region} · ${item} ${unit} · ${before}원 → ${after}원`});
    }
    await prices('처음 열기','772호','전국');
    await choose('region','경기');await prices('경기로 변경','772호','경기');
    await choose('issue','771호');await prices('지난 호 선택','771호','경기');
    await choose('region','전국');await prices('전국으로 복귀','771호','전국');
    await choose('issue','772호');await prices('이번 호로 복귀','772호','전국');
    return {summary:'지역이나 발행호를 바꾸면 그 조건의 가격으로 바뀌고 처음 조건으로 돌아오면 원래 금액이 복구됩니다.',steps};
  }
  assert.equal(id,'kamisitem');
  const search=screen.locator('[data-test=search]:visible');
  async function costs(action:string,item:string){
    const result=data.kamisitem.results.find(entry=>entry.item===item)!;
    const actual=await rows();
    const content=(await screen.locator('[data-test=costs]:visible').evaluateAll(composedText)).join('');
    assert(content.includes(item),`${action}: 표에 ${item}이 표시되지 않았습니다.`);
    assert.deepEqual(actual.map(row=>row[0]).sort(),result.rows.map(row=>row[0]).sort(),`${action}: 조사 연도가 다릅니다.`);
    const byYear=new Map(actual.map(row=>[row[0],row]));
    for(const row of result.rows)assert.deepEqual(byYear.get(row[0]),compact(row),`${item} ${row[0]}년`);
    const year=result.rows.at(-1)![0];
    const row=byYear.get(year)!;
    steps.push({action,result:`${item} · 마지막 조사 ${year}년 · 비용별 계 ${row[1]}%, 단계별 계 ${row[5]}%`});
  }
  await costs('처음 열기','쌀');
  await choose('category','과일류');await costs('과일류 선택, 검색 전','쌀');
  await search.press('Enter');await costs('Enter로 검색','사과');
  await choose('item','저장사과');await costs('저장사과 선택, 검색 전','사과');
  await search.click();await costs('저장사과 검색','저장사과');
  await choose('category','식량작물');await search.click();await costs('쌀로 복귀','쌀');
  return {summary:'품목을 고른 것만으로는 표가 바뀌지 않습니다. 저장사과를 검색하면 사과의 2024년 행이 사라지고 2012년이 마지막입니다.',steps};
}
