import assert from 'node:assert/strict';
import type {Page} from 'playwright';
import type {CheckResult} from './recheck.ts';

export async function checkWellcoms(page:Page, id:string):Promise<CheckResult> {
  const result = page.locator('[data-ux=result]');
  if (id === 'wellcomsjson') {
    const editor = page.locator('[data-ux=input] textarea');
    const input = {도시:'서울', 개수:2};
    const original = JSON.stringify(input);
    const format = page.getByRole('button',{name:'포맷 (2space)',exact:true});
    await editor.fill(original);
    await format.press('Enter');
    assert.equal(await result.innerText(), JSON.stringify(input,null,2));
    const broken = original.replace('"개수"','개수');
    await editor.fill(broken);
    await page.getByRole('button',{name:'검증',exact:true}).press('Space');
    assert.equal(await editor.inputValue(), broken, '오류를 고칠 원문이 사라졌습니다.');
    assert.equal(await editor.getAttribute('aria-invalid'),'true');
    assert.match(await page.getByRole('alert').innerText(), /JSON 문법 오류/);
    assert.doesNotMatch(await result.innerText(),/서울/, '이전 문서의 정렬 결과가 남았습니다.');
    const corrected = {...input,개수:3};
    await editor.fill(JSON.stringify(corrected));
    await format.press('Enter');
    assert.equal(await editor.getAttribute('aria-invalid'),'false');
    assert.equal(await page.getByRole('alert').count(),0);
    const value = await result.innerText();
    assert.equal(value,JSON.stringify(corrected,null,2));
    return {
      summary:'JSON 문법이 틀려도 원문은 남고, 고치면 수정한 값으로 다시 정렬됩니다.',
      steps:[
        {action:'한글 JSON을 두 칸 들여쓰기',result:'도시 서울 · 개수 2'},
        {action:'키의 따옴표를 빼고 검증',result:'문법 오류 안내 · 원문 유지 · 이전 결과 제거'},
        {action:'따옴표를 복원하고 개수를 3으로 수정',result:`오류 해제 · 새 결과의 개수 ${JSON.parse(value).개수}`},
      ],
    };
  }
  assert.equal(id,'wellcomscolor');
  const hex = page.locator('[data-key=color] input');
  const swatch = page.locator('input[type=color]');
  const copy = page.locator('[data-ux=action] button');
  async function checkColor(code:string, expected:string, rgb:string) {
    await hex.fill(code);
    assert.equal(await swatch.inputValue(), expected);
    assert.equal(await hex.getAttribute('aria-invalid'), 'false');
    const output = await result.innerText();
    assert(output.includes(rgb), `색상 출력이 다릅니다: ${output}`);
    assert.equal(await page.locator('gyol-wellcoms-astra-swatch figure').evaluate(el=>getComputedStyle(el).backgroundColor),rgb);
    assert(await copy.isEnabled());
    return rgb;
  }
  const first = await checkColor('#336699','#336699','rgb(51, 102, 153)');
  await hex.fill('#36');
  await hex.press('Tab');
  assert(await copy.isDisabled());
  assert.equal(await hex.getAttribute('aria-invalid'),'true');
  assert.match(await page.getByRole('alert').innerText(),/HEX/);
  assert(!(await result.innerText()).includes(first),'잘못 입력한 동안 이전 RGB가 보입니다.');
  // A different valid color proves the result really updated rather than reappeared.
  const next = await checkColor('#3699cc','#3699cc','rgb(54, 153, 204)');
  const restored = await checkColor('#369','#336699',first);
  return {
    summary:'HEX가 불완전할 때는 이전 결과를 복사할 수 없고, 값을 고치면 견본과 RGB가 함께 바뀝니다.',
    steps:[
      {action:'#336699 입력',result:first},
      {action:'#36만 남기고 Tab',result:'오류 안내 · 이전 RGB 제거 · 복사 비활성화'},
      {action:'#3699cc로 수정',result:`${next} · 복사 가능`},
      {action:'축약형 #369 입력',result:`${restored} · 처음 색으로 복귀`},
    ],
  };
}
