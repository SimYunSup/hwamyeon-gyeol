import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { auditFields } from '../src/audit/field-audit.ts';

function checkPlaceFields(metadata: URL, cases: URL) {
  const {
    cases: [withError, withoutError],
  } = auditFields(readFileSync(metadata, 'utf8'), readFileSync(cases, 'utf8'));
  assert.deepEqual(withError.comparison, { independentLabel: 'both-cases', errorText: 'expected-text-appears' });
  assert.deepEqual(withoutError.comparison, { independentLabel: 'both-cases', errorText: 'none-exposed-in-either' });
  return withError;
}

test('일정 오류 상태에서도 장소 메시지는 회의·행사 사용처마다 다르다', () => {
  const meeting = checkPlaceFields(
    new URL('./fixtures/field-metadata.txt', import.meta.url),
    new URL('./fixtures/field-cases.json', import.meta.url),
  );
  assert.deepEqual(meeting.default.errorTexts, [
    { id: '2:8', name: '시간을 선택하세요.', hiddenBy: '2:6' },
  ]);
  assert.deepEqual(meeting.error.errorTexts, [
    { id: '3:8', name: '회의 장소를 입력하세요.', hiddenBy: null },
  ]);
});

if (process.env.FIELD_SNAPSHOT_DIR) {
  const root = pathToFileURL(process.env.FIELD_SNAPSHOT_DIR + '/');
  const localMetadata = new URL('figma/metadata.txt', root);
  const localCases = new URL('field-cases.json', root);
  test('로컬 전체 스냅샷에서도 장소 필드의 오류 노출을 확인한다', () => {
    checkPlaceFields(localMetadata, localCases);
  });
}

const profile = JSON.stringify({
  pageId: 'p',
  scopeName: 'field',
  inputName: 'Input',
  errorGroupName: 'feedback',
  cases: [
    {
      consumer: '번호',
      defaultScreen: 'a',
      errorScreen: 'b',
      label: '번호',
      errorText: '번호를 입력하세요.',
    },
  ],
});
const field = (id: string, children = '') => `<frame id="${id}" name="field">${children}</frame>`;
const input = (id: string) =>
  `<instance id="${id}" name="Input"><text id="${id}.placeholder" name="번호" /></instance>`;
function canvas(baseField: string, errorField: string) {
  return `<canvas id="p" name="page"><frame id="a" name="form">${baseField}</frame><frame id="b" name="form">${errorField}</frame></canvas>`;
}
const compare = (base: string, error: string) =>
  auditFields(canvas(base, error), profile).cases[0].comparison;

test('입력 내부 플레이스홀더나 인접 필드의 레이블·오류 문구를 빌려오지 않는다', () => {
  const other =
    '<frame id="other" name="sibling"><text id="label" name="번호" /><frame id="e" name="feedback"><text id="msg" name="번호를 입력하세요." /></frame></frame>';
  const result = compare(field('fa', input('ia')), field('fb', input('ib')) + other);
  assert.deepEqual(result, { independentLabel: 'review', errorText: 'not-exposed-in-error' });
});

test('오류 그룹은 있어도 다른 항목의 오류 문구라면 목표 사례와 다르다', () => {
  const wrong = '<frame id="e" name="feedback"><text id="msg" name="다른 항목을 선택하세요." /></frame>';
  assert.equal(
    compare(field('fa', input('ia')), field('fb', input('ib') + wrong)).errorText,
    'different-text-in-error',
  );
});

test('한 화면에 같은 이름의 필드 범위가 둘이면 첫 번째 것으로 결정하지 않는다', () => {
  assert.equal(
    compare(field('fa', input('ia')), field('fb', input('ib')) + field('extra')).errorText,
    'unresolved',
  );
});

test('완료되지 않은 스냅샷과 기준 사례의 잘못된 화면 ID는 입력 오류다', () => {
  const meta = canvas(field('fa'), field('fb'));
  assert.throws(() => auditFields(meta.replace('</canvas>', ''), profile), /완전한/);
  assert.throws(
    () => auditFields(meta, profile.replace('"errorScreen":"b"', '"errorScreen":"other"')),
    /대상 화면 없음/,
  );
});
