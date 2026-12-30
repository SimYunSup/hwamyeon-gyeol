import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const cli = fileURLToPath(new URL('../src/cli/hwamyeon-gyeol.ts', import.meta.url));
type ReviewFixture = {
  title: string;
  capture: string;
  provenance: string;
  revision: string;
  decision: string;
  exception: string;
  unverified: string;
  action: 'reuse' | 'extract' | 'local';
  consumers: { flow: string; source: string }[];
  extractionEvidence?: {
    existingComposition: string;
    remainingGap?: string;
    observableImprovement: string;
    evidenceSource: string;
  };
};
function setup(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'design-review-'));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const data: ReviewFixture = {
    title: '알림 헤더',
    capture: fileURLToPath(new URL('./fixtures/pixel.png', import.meta.url)),
    provenance: '테스트 이미지',
    revision: 'v1',
    action: 'reuse',
    consumers: [
      { flow: '홈 → 알림', source: 'Home.ts' },
      { flow: '프로필 → 알림', source: 'Profile.ts' },
    ],
    decision: '기존 헤더 사용',
    exception: '상세 화면',
    unverified: '키보드 탐색',
  };
  return {
    data,
    svg: () => readFileSync(join(dir, 'out.svg'), 'utf8'),
    run: () => {
      writeFileSync(join(dir, 'input.json'), JSON.stringify(data));
      return spawnSync(process.execPath, [cli, 'svg', 'input.json', 'out.svg'], { cwd: dir, encoding: 'utf8' });
    },
  };
}
test('multiple uses alone do not justify an extraction proposal', (t) => {
  const { data, run, svg } = setup(t);
  data.action = 'extract';
  assert.equal(run().status, 2);
  data.extractionEvidence = {
    existingComposition: '기존 조합 A',
    remainingGap: '두 소비 화면에서 동일한 복귀 상태를 직접 관리',
    observableImprovement: '복귀 상태를 두 화면에서 같은 동작으로 검증',
    evidenceSource: 'observed flow A & B',
  };
  assert.equal(run().status, 0);
  assert.match(svg(), /observed flow A &amp; B/);
  delete data.extractionEvidence.remainingGap;
  assert.equal(run().status, 2);
});
test('a local result is valid with one consumer; a reuse claim is not', (t) => {
  const { data, run } = setup(t);
  data.consumers = data.consumers.slice(0, 1);
  assert.equal(run().status, 2);
  data.action = 'local';
  assert.equal(run().status, 0);
});
