#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { parseArgs, stripVTControlCharacters } from 'node:util';
import type { Snapshot } from '../screen/observe-screen.ts';
import type { Status } from '../screen/screen-review.ts';
import type { Disposition } from '../screen/screen-evidence.ts';
import { openReview, serveReview } from './review-server.ts';
import { captureScreen } from '../screen/capture-screen.ts';
import { readScreens, combineScreens } from '../screen/screen-system.ts';

const usage = `node src/review/review.ts [SNAPSHOT.json | --url URL] [--out DIR] [--port PORT] [--no-open] [--hide-ads]
  --url URL: 여러 번 지정하면 공개 화면을 순서대로 수집해 비교합니다.
  --hide-ads: --url 수집 시 명시된 광고 영역을 측정과 캡처에서 제외합니다.
  --screen 이름=FILE: 저장한 관찰 기록을 두 개 이상 지정해 서로 비교합니다.
  로컬 웹 검토를 시작합니다. 파일을 생략하면 브라우저에서 관찰 JSON을 선택합니다.
node src/review/review.ts SNAPSHOT.json [--out DIR] COMMAND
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
  if ([!!path, !!values.url, !!values.screen].filter(Boolean).length > 1) throw Error(usage);
  if (values['hide-ads'] && !values.url) throw Error('--hide-ads는 --url로 원본을 수집할 때만 사용할 수 있습니다.');
  const snapshot: Snapshot | undefined = values.screen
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
      const urls = values.url.map((raw) => {
        const url = new URL(raw);
        url.hash = '';
        return url.href;
      });
      if (new Set(urls).size !== urls.length) throw Error('같은 URL을 중복 지정할 수 없습니다.');
      if (new Set(urls.map((url) => new URL(url).origin)).size > 1)
        throw Error('사이트별로 검토를 따로 실행하세요.');
      const captures = [];
      for (const [i, url] of urls.entries()) {
        console.log(`화면 ${i + 1}/${urls.length} 수집 중`);
        captures.push({
          name: `화면 ${i + 1} · ${new URL(url).pathname}`,
          snapshot: await captureScreen(url, values.channel, values.labels, values['hide-ads']),
        });
      }
      data = captures.length === 1 ? captures[0].snapshot : combineScreens(captures);
    }
    serveReview(data, dir, port, !values['no-open']).on('error', fail);
    return;
  }
  if (!snapshot) throw Error(usage);
  const { input, review, save } = openReview(snapshot, dir);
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
