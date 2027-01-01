import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import type {Page} from 'playwright';
import {composedText} from './cases/ready-for-capture.ts';
import data from './cases/kamis/kamis-data.json' with {type:'json'};
import type {CheckResult} from './recheck.ts';
import {compareReading} from './recheck-draft.ts';

const compact=(cells:string[])=>cells.map(text=>text.replaceAll('−','-').replace(/\s+/g,''));

// Side-by-side tables can be stacked on a phone. Compare complete rows with
// multiplicity, not their layout order or the mere presence of a sample price.
export function checkRetailRows(action:string,expected:string[][],actual:string[][]){
  const key=(row:string[])=>compact(row).join('\t');
  const rows=new Map<string,number>();
  for(const row of expected){
    const id=key(row);
    rows.set(id,(rows.get(id)??0)+1);
  }
  compareReading(action,`소매가격 ${expected.length}행`,`소매가격 ${actual.length}행`);
  for(const row of actual){
    const id=key(row),remaining=rows.get(id)??0;
    if(!remaining){
      const name=row[0].replace(/\s/g,'');
      const wanted=expected.find(item=>item[0].replace(/\s/g,'')===name);
      compareReading(action,wanted&&rows.get(key(wanted))?wanted.join(' · '):'해당 조건의 행만 한 번씩 표시',row.join(' · '));
    }
    rows.set(id,remaining-1);
  }
}

// These survey cells contain only years and numeric values. The title and
// one- or two-tier CSV headings vary across implementations.
export function checkCostFile(action:string,source:string,expected:string[][]){
  const lines=source.trim().split(/\r?\n/);
  const start=lines.findIndex(line=>/^(?:"\d{4}"|\d{4}),/.test(line));
  assert(start>0,'저장한 파일에서 열 제목과 조사 연도를 읽을 수 없습니다.');
  const header=lines.slice(0,start).join(' ');
  for(const label of ['연도','비용별','단계별'])assert(header.includes(label),`저장한 표에 ${label} 제목이 없습니다.`);
  const rows=lines.slice(start).map(line=>line.split(',').map(value=>value.replace(/^"(.*)"$/,'$1')));
  compareReading(action,`CSV ${expected.length}행`,`CSV ${rows.length}행`);
  for(const [index,row] of expected.entries())compareReading(`${action} · CSV ${index+1}행`,row.join(' · '),rows[index].join(' · '));
  return rows.length;
}

export async function checkKamis(page:Page,id:string,tag:string):Promise<CheckResult>{
  const screen=page.locator(`gyol-${id}`);
  const field=(name:string)=>screen.locator(`select[data-test=${name}]:visible`);
  const choose=(name:string,label:string)=>field(name).selectOption({label});
  const steps:CheckResult['steps']=[];
  const rows=async()=>screen.locator(id==='kamisprice'?'[data-test=retail] tbody tr:visible':`${tag} tbody tr:visible`).evaluateAll(rows=>rows.map(row=>
    [...row.querySelectorAll('th,td')].map(cell=>(cell as HTMLElement).innerText.trim())));
  if(id==='kamisprice'){
    async function prices(action:string,number:string,region:string){
      const report=data.kamisprice.reports.find(entry=>entry.number===number&&entry.region===region)!;
      const actual=await rows();
      assert(actual.length&&await screen.locator(`[data-test=retail] ${tag}:visible,${tag}[data-test=retail]:visible`).count(),'소매가격 비교표를 찾지 못했습니다.');
      const expected=report.retail.flatMap(table=>table.rows);
      const selected=await screen.locator('select[data-test=issue]:visible,select[data-test=region]:visible').evaluateAll(fields=>
        Object.fromEntries(fields.map(el=>[el.getAttribute('data-test'),(el as HTMLSelectElement).selectedOptions[0].label])));
      compareReading(action,`${number} ${region}`,`${selected.issue} ${selected.region}`);
      checkRetailRows(action,expected,actual);
      const [item,unit,before,after]=actual.find(row=>row[0].includes('딸기'))!;
      steps.push({action,result:`${number} ${region} · ${item.replace(/\s+/g,' ')} ${unit} · ${before}원 → ${after}원`});
    }
    await prices('처음 열기','772호','전국');
    await choose('region','경기');await prices('경기로 변경','772호','경기');
    await choose('issue','771호');await prices('지난 호 선택','771호','경기');
    await choose('region','전국');await prices('전국으로 복귀','771호','전국');
    await choose('issue','772호');await prices('이번 호로 복귀','772호','전국');
    await choose('issue','771호');await prices('발행호부터 변경','771호','전국');
    await choose('region','호남');await prices('호남 선택','771호','호남');
    await choose('issue','772호');await prices('지역을 유지하고 이번 호 선택','772호','호남');
    await choose('region','전국');await prices('전국 가격으로 복귀','772호','전국');
    return {summary:'지역과 발행호를 어느 순서로 바꿔도 소매가격 30행이 해당 조건과 일치하고 이전 지역의 행은 남지 않습니다.',steps};
  }
  assert.equal(id,'kamisitem');
  const search=screen.locator('[data-test=search]:visible');
  async function saveCosts(action:string,item:string){
    const source=data.kamisitem.results.find(entry=>entry.item===item)!;
    const save=screen.getByRole('button',{name:/데이터 저장|CSV/});
    const [download]=await Promise.all([page.waitForEvent('download'),save.press('Enter')]);
    try{
      const name=download.suggestedFilename();
      assert(name.endsWith('.csv')&&name.includes(item),`저장 대상 불일치: ${name}`);
      const text=await readFile(await download.path(),'utf8');
      const count=checkCostFile(action,text,source.rows);
      steps.push({action,result:`${item} · CSV ${count}행 · 연도와 비용 8개 열 일치`});
    }finally{await download.delete()}
  }
  async function costs(action:string,item:string){
    const result=data.kamisitem.results.find(entry=>entry.item===item)!;
    const actual=(await rows()).map(compact);
    assert(actual.length,'품목별 유통비용을 읽을 수 없습니다.');
    const content=(await screen.locator('[data-test=costs]:visible').evaluateAll(composedText)).join('');
    assert(content.includes(item),`${action}: 표에 ${item}이 표시되지 않았습니다.`);
    const period=(rows:string[][])=>`${Math.min(...rows.map(row=>Number(row[0])))}~${Math.max(...rows.map(row=>Number(row[0])))}년 · ${rows.length}행`;
    compareReading(action,period(result.rows),period(actual));
    const byYear=new Map(actual.map(row=>[row[0],row]));
    for(const row of result.rows)compareReading(`${action} · ${item} ${row[0]}년`,compact(row).join(' · '),byYear.get(row[0])?.join(' · ')??'해당 연도 누락');
    const year=result.rows.at(-1)![0];
    const row=byYear.get(year)!;
    steps.push({action,result:`${item} · 마지막 조사 ${year}년 · 비용별 계 ${row[1]}%, 단계별 계 ${row[5]}%`});
  }
  await costs('처음 열기','쌀');
  await choose('category','과일류');await costs('과일류 선택, 검색 전','쌀');
  await search.press('Enter');await costs('Enter로 검색','사과');
  await choose('item','저장사과');await costs('저장사과 선택, 검색 전','사과');
  await search.click();await costs('저장사과 검색','저장사과');
  await choose('category','과채류');await choose('item','토마토');await costs('토마토 선택, 검색 전','저장사과');
  await search.press('Enter');await costs('토마토 검색','토마토');
  await choose('item','방울토마토');await costs('방울토마토 선택, 검색 전','토마토');
  await saveCosts('검색 전에 파일 저장','토마토');
  await search.click();await costs('방울토마토 검색','방울토마토');
  await saveCosts('검색을 마치고 파일 저장','방울토마토');
  await choose('category','식량작물');await search.click();await costs('쌀로 복귀','쌀');
  return {summary:'방울토마토를 골라도 검색 전에는 토마토 4개 연도가 저장됩니다. 검색하면 표와 저장 파일이 함께 방울토마토 27개 연도로 바뀝니다.',steps};
}
