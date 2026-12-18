#!/usr/bin/env node
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { parseArgs, stripVTControlCharacters } from 'node:util';
import type { Snapshot } from '../screen/observe-screen.ts';
import type { Status } from '../screen/screen-review.ts';
import type { Disposition } from '../screen/screen-evidence.ts';
import { openReview, serveReview } from './review-server.ts';
import { surveyScreens } from '../screen/screen-survey.ts';
import { readScreen, readScreens } from '../screen/screen-system.ts';
import { componentInventory } from '../screen/screen-inventory.ts';
import { researchFor } from '../screen/ux-research.ts';

const usage = `node src/review/review.ts [SNAPSHOT.json | --url URL] [--out DIR] [--port PORT] [--no-open] [--hide-ads]
  --url URL: 시작 주소부터 같은 출처의 공개 화면을 따라갑니다. 여러 시작 주소를 지정할 수 있습니다.
  --routes FILE: 메뉴에서 연결되지 않은 주소도 먼저 조사합니다. 파일에 한 줄에 한 경로를 적으세요.
  --scope site|listed: 기본 site는 내부 링크를 따라가고, listed는 지정한 화면만 비교합니다.
  --max-screens N: 방문 한도입니다. 기본 100개 또는 지정 주소 수 중 큰 값입니다. 미방문 경로도 기록합니다.
  --hide-ads: --url 수집 시 명시된 광고 영역을 측정과 캡처에서 제외합니다.
  --screen 이름=FILE: 저장한 관찰 기록을 비교하거나 --url 조사에 별도 상태를 추가합니다.
  --out DIR: 검토 저장 위치입니다. --url과 함께 지정하면 화면 조각을 포함한 screens.json도 보관합니다.
  로컬 웹 검토를 시작합니다. 파일을 생략하면 브라우저에서 관찰 JSON을 선택합니다.
node src/review/review.ts SNAPSHOT.json [--out DIR] COMMAND
  research: 화면별 관찰 요소와 대조할 UX 연구·반례·검증 질문을 JSON으로 출력합니다.
  list | show ID | discuss ID | disposition ID reuse|compose|extract|local|hold
  approve ID... | reject ID... | pending ID... | merge NAME ID... | export`;
const statusLabel = { pending: '대기', approved: '승인', rejected: '거절' };
const actions: Record<string, Status> = { approve: 'approved', reject: 'rejected', pending: 'pending' };

async function main() {
  const {
    values,
    positionals: [path, command, ...args],
  } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      url: { type: 'string', multiple: true },
      routes: { type: 'string' },
      scope: { type: 'string' },
      'max-screens': { type: 'string' },
      screen: { type: 'string', multiple: true },
      channel: { type: 'string' },
      labels: { type: 'boolean' },
      port: { type: 'string' },
      'no-open': { type: 'boolean' },
      'hide-ads': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (path && (values.url || values.screen)) throw Error(usage);
  if (values['hide-ads'] && !values.url) throw Error('--hide-ads는 --url로 원본을 수집할 때만 사용할 수 있습니다.');
  if (!values.url && [values.routes, values.scope, values['max-screens']].some(v => v !== undefined))
    throw Error('조사 범위를 지정하려면 --url 시작 주소가 필요합니다.');
  if (values.scope !== undefined && values.scope !== 'site' && values.scope !== 'listed')
    throw Error('--scope는 site 또는 listed만 지원합니다.');
  const snapshot: Snapshot | undefined = values.screen && !values.url
    ? readScreens(values.screen)
    : path
      ? JSON.parse(readFileSync(path, 'utf8'))
      : undefined;
  const dir = values.out ?? (path && !snapshot?.screens ? join('out', basename(path, extname(path))) : undefined);
  if (!command) {
    const port = Number(values.port ?? 0);
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('포트 범위: 0~65535');
    let data = snapshot;
    if (values.url) {
      const routes = values.routes === undefined ? [] :
        readFileSync(values.routes, 'utf8').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      const status = {captured: '관찰', duplicate: '중복', skipped: '제외', failed: '실패', pending: '미방문'};
      data = await surveyScreens(values.url, {
        routes, scope: values.scope, states: values.screen?.map(readScreen),
        maxScreens: values['max-screens'] === undefined ? undefined : Number(values['max-screens']),
        channel: values.channel, labels: values.labels, hideAds: values['hide-ads'],
        report: ({name, result, reason}) => console.log(`${status[result]} · ${stripVTControlCharacters(name)}${reason ? ` · ${reason}` : ''}`),
      });
      const {pages} = data.survey!;
      const gaps = pages.filter(p => p.screen === undefined).length;
      console.log(`경로·상태 ${pages.length}개 · 고유 화면 ${data.screens?.length ?? 1}개 · 미확인 ${gaps}개`);
    }
    const server = serveReview(data, dir, port, !values['no-open']).on('error', fail);
    if (values.url && values.out) {
      try {
        mkdirSync(values.out, {recursive: true});
        const path = join(values.out, 'screens.json');
        const temp = `${path}.${process.pid}.tmp`;
        writeFileSync(temp, JSON.stringify(data), {mode: 0o600, flag: 'wx'});
        renameSync(temp, path);
      } catch (error) {
        server.close();
        throw error;
      }
    }
    return;
  }
  if (!snapshot) throw Error(usage);
  const { input, review, save } = openReview(snapshot, dir);
  if (command === 'research' && !args.length) {
    const checks = researchFor(componentInventory(snapshot), snapshot.screens?.length ?? 1);
    console.log(JSON.stringify({schema:'screen-research/1', fingerprint:input.fingerprint, ...checks}, null, 2));
    return;
  }
  function list() {
    for (const row of review.rows) {
      const { groups, variants } = review.resolve(row);
      const count = row.sources.reduce((n, id) => n + review.candidates[id].count, 0);
      const roles = new Set(variants.map((id) => snapshot!.variants[id].role));
      const screens = new Set(row.sources.flatMap((id) => review.candidates[id].screenIds ?? []));
      const origin = screens.size ? `  |  ${[...screens].map((i) => input.screens![i]).join(' / ')}` : '';
      const generation = review.candidates[row.sources[0]].generation ?? 'unknown';
      console.log(
        `#${row.sources[0] + 1}  ${stripVTControlCharacters(row.title)}  ·  ${statusLabel[row.status]} · ${row.disposition} · ${generation}  |  관찰 ${count}회 · 구성 ${groups.length}종 · 스타일 ${variants.length}종  |  ${[...roles].join(' / ')}${origin}`,
      );
    }
  }
  if (command === 'list' && !args.length) return list();
  if (command === 'export' && !args.length) {
    const css = review.approvedCSS();
    if (!css) throw Error('승인된 후보가 없습니다.');
    process.stdout.write(css);
    return;
  }
  const name = command === 'merge' ? args.shift() : undefined;
  const disposition = command === 'disposition' && args.length === 2 ? args.pop() as Disposition : undefined;
  if (!args.length) throw Error(usage);
  const indexes = args.map((id) => {
    const index = review.rows.findIndex((row) => String(row.sources[0] + 1) === id);
    if (index < 0) throw Error(`없는 후보 번호: ${id}`);
    return index;
  });
  if (command === 'discuss' && indexes.length === 1) {
    const row = review.rows[indexes[0]];
    // Never forward a whole decision: titles, examples and link labels may contain private text.
    const members = row.sources.map((source, position) => {
      const plan = review.plans[source];
      const candidate = review.candidates[source];
      return {
        component: plan.name,
        generation: candidate.generation ?? 'unknown',
        observations: candidate.count,
        screens: candidate.screenIds?.length ?? 1,
        strategy: row.strategies[position],
        recommended: plan.recommended,
        regions: plan.regions.map(({ key, roles, optional }) => ({ key, roles, optional })),
        controls: input.branches?.candidates.filter(c => c.child?.parent === source)
          .map(c => ({ area: c.child?.area, role: c.controlRole, count: c.count })),
      };
    });
    console.log(JSON.stringify({ schema: 'hwamyeon-gyeol/discuss-1', status: row.status, disposition: row.disposition, members }));
    return;
  }
  if (command === 'show' && indexes.length === 1) {
    const row = review.rows[indexes[0]];
    const { groups, variants } = review.resolve(row);
    console.log(`#${row.sources[0] + 1} ${stripVTControlCharacters(row.title)} · ${statusLabel[row.status]} · ${row.disposition}`);
    console.log('구현 세대:', review.candidates[row.sources[0]].generation ?? 'unknown');
    const issue = review.approvalIssue(indexes[0]);
    if (issue) console.log(issue);
    for (const id of groups)
      console.log(
        `ui-composition-${id + 1}: ${snapshot.groups[id].parts.map((p) => input.classes[p]).join(' → ')}`,
      );
    for (const id of variants) console.log(input.classes[id], JSON.stringify(snapshot.variants[id].style));
    return;
  }
  if (name) review.merge(indexes, name);
  else if (disposition) review.setDisposition(indexes[0], disposition);
  else if (Object.hasOwn(actions, command)) review.decide(indexes, actions[command]);
  else throw Error(usage);
  save();
  list();
}
function fail(error: unknown) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
main().catch(fail);
