import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { parseArgs, stripVTControlCharacters } from 'node:util';
import { surfaceLabel, type Snapshot } from '../screen/observe-screen.ts';
import type { Status } from '../screen/screen-review.ts';
import { retentionFor, type Disposition } from '../screen/screen-evidence.ts';
import { openReview, serveReview } from './review-server.ts';
import { surveyScreens } from '../screen/screen-survey.ts';
import { effectCount, generatedTogether, probeTasks, verifiedInputs } from '../screen/input-checks.ts';
import { taskSummary } from '../screen/task-design.ts';
import { replaySummary } from '../screen/input-design.ts';
import { generate, readScreen, readScreens } from '../screen/screen-system.ts';
import { evaluateDiscovery, imageEvidence, snapshotEvidence } from './domain-eval.ts';
import { discoveryReport } from './discovery-report.ts';
import { componentInventory } from '../screen/screen-inventory.ts';
import { researchFor } from '../screen/ux-research.ts';
import { serveComponentLab } from './component-lab.ts';
import { runComponentCheck } from './component-run.ts';

const usage = `hwamyeon-gyeol review [SNAPSHOT.json | --url URL] [--out DIR] [--static | --port PORT --no-open] [--hide-ads]
  --url URL: 시작 주소부터 같은 출처의 공개 화면을 따라갑니다. 여러 시작 주소를 지정할 수 있습니다.
  --routes FILE: 메뉴에서 연결되지 않은 주소도 먼저 조사합니다. 파일에 한 줄에 한 경로를 적으세요.
  --scope site|listed: 기본 site는 내부 링크를 따라가고, listed는 지정한 화면만 비교합니다.
  --viewport 390x844: 공개 화면을 이 크기의 CSS 픽셀로 관찰합니다. 기본 1365x900입니다.
  --max-screens N: 방문 한도입니다. 기본 100개 또는 지정 주소 수 중 큰 값입니다. 미방문 경로도 기록합니다.
  --hide-ads: --url 수집 시 명시된 광고 영역을 측정과 캡처에서 제외합니다.
  --probe-inputs: 공개 화면을 격리하고 입력 반응과 복원을 검사합니다. 단위 입력의 환산 결과와 자릿수를 비교하고, 입력 범위나 간격이 있으면 오류와 복구 과정을 기록합니다.
  --task sum|selection: --url로 지정한 화면에서 숫자 합계나 선택 개수와 안내만 검사합니다. 여러 번 지정할 수 있습니다.
  --screen 이름=FILE: 저장한 관찰 기록을 비교하거나 --url 조사에 별도 상태를 추가합니다.
  --out DIR: 검토 저장 위치입니다. --url과 함께 지정하면 화면 조각을 포함한 screens.json도 보관합니다.
  --static: 서버 대신 DIR에 정적 보드와 디자인 시스템을 생성합니다. 입력 반응은 자동으로 설계안에 연결합니다.
  --evidence-dir DIR: 저장된 관찰의 동작 기록이 참조하는 PNG를 해당 폴더에서만 읽어 로컬 보드에 표시합니다.
  로컬 웹 검토를 시작합니다. 파일을 생략하면 브라우저에서 관찰 JSON을 선택합니다.
hwamyeon-gyeol review --components [--port PORT]
  컴포넌트를 직접 조작하고 판단과 메모를 현재 브라우저에만 저장합니다. 기본 주소는 http://127.0.0.1:43812 입니다.
hwamyeon-gyeol review --components --check ID --out DIR [--against CHECK.json] [--baseline RUN.json]
  검토 화면과 같은 예제를 독립 실행합니다. 브라우저의 사용자 판단은 읽지 않습니다. 매번 새 폴더를 지정하세요.
hwamyeon-gyeol review --examples [--out DIR]
  --examples: 로컬 예제 6쌍과 의도적으로 넣은 오류를 자동 검사합니다. DIR/behavior.html에서 결과와 처음 달라진 단계를 확인할 수 있습니다.
hwamyeon-gyeol review SNAPSHOT.json discover [--against FEEDBACK.json] [REPORT.json ...] [--out DIR]
hwamyeon-gyeol review --image IMAGE [--image IMAGE ...] discover [--against FEEDBACK.json] [REPORT.json ...] [--out DIR]
  --out: 로컬 사전 검수 화면을 DIR/discovery.html에 저장합니다. 판정 파일 없이 원본부터 검수할 수도 있습니다.
  --against: 검수한 관찰만 담은 경계 질문을 만들거나, 제출한 발견·경계 답변을 검수 기준과 대조합니다.
  discover: 서비스 특화 역할 조사 질문을 만들거나 동일 원본에 대한 하나 이상의 독립 판정을 대조합니다.
hwamyeon-gyeol review SNAPSHOT.json [--out DIR] COMMAND
  research: 화면별 관찰 요소와 대조할 UX 연구·반례·검증 질문을 JSON으로 출력합니다.
  list | show ID | discuss ID | disposition ID reuse|compose|extract|local|hold
  approve ID... | reject ID... | pending ID... | merge NAME ID... | export`;
const statusLabel = { pending: '대기', approved: '승인', rejected: '거절' };
const actions: Record<string, Status> = { approve: 'approved', reject: 'rejected', pending: 'pending' };

// Model replies are sometimes delivered as a single Markdown code block or
// with JavaScript's escaped apostrophe. Never evaluate code or guess missing data.
function readReport(path: string, index: number) {
  const source = readFileSync(path, 'utf8').trim();
  const body = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i.exec(source)?.[1] ?? source;
  const json = body.includes("\\'") ? body.replace(/\\(?:\\|')/g, token => token[1] === "'" ? "'" : token) : body;
  try {
    const result: unknown = JSON.parse(json);
    if (json !== body) console.error(`판정 ${index + 1}: 작은따옴표 앞의 불필요한 이스케이프를 제거해 읽었습니다. 원본 파일은 바꾸지 않았습니다.`);
    return result;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    const location = /line (\d+) column (\d+)/.exec(error.message);
    const at = location ? ` ${location[1]}행 ${location[2]}열` : '';
    throw Error(`판정 ${index + 1}${at}: JSON 객체 하나만 제출하세요. 앞뒤 설명이나 잘린 답변이 없는지 확인하세요.`);
  }
}

export async function reviewCommand(argv: string[]) {
  const {
    values,
    positionals,
  } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      url: { type: 'string', multiple: true },
      routes: { type: 'string' },
      scope: { type: 'string' },
      viewport: { type: 'string' },
      'max-screens': { type: 'string' },
      screen: { type: 'string', multiple: true },
      image: { type: 'string', multiple: true },
      against: { type: 'string' },
      examples: { type: 'boolean' },
      components: { type: 'boolean' },
      check: { type: 'string' },
      baseline: { type: 'string' },
      'evidence-dir': { type:'string' },
      channel: { type: 'string' },
      labels: { type: 'boolean' },
      port: { type: 'string' },
      'no-open': { type: 'boolean' },
      static: { type: 'boolean' },
      'hide-ads': { type: 'boolean' },
      'probe-inputs': { type: 'boolean' },
      task: { type: 'string', multiple:true },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  const [path, command, ...args] = positionals;
  if (values.components) {
    const run = values.check !== undefined;
    const allowed = run ? ['components','check','against','baseline','out'] : ['components','port'];
    if (positionals.length || Object.keys(values).some(key => !allowed.includes(key))) throw Error(usage);
    if (run) {
      if (!values.check?.trim() || !values.out?.trim() || values.against?.trim() === '' || values.baseline?.trim() === '')
        throw Error('컴포넌트 ID와 새 결과 폴더를 지정하세요.');
      return runComponentCheck(values.check, values.out, values.against, values.baseline);
    }
    const port = Number(values.port ?? 43812);
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('포트 범위: 0~65535');
    const lab = serveComponentLab(port).on('error', fail);
    lab.once('listening', () => {
      const address = lab.address();
      if (address && typeof address !== 'string') console.log(`컴포넌트 검토: http://127.0.0.1:${address.port}/`);
    });
    return;
  }
  if (values.check !== undefined || values.baseline !== undefined) throw Error(usage);
  if (values.examples) {
    if (positionals.length || Object.keys(values).some(key => !['examples', 'out'].includes(key)) ||
        (values.out !== undefined && !values.out.trim())) throw Error('review --examples [--out DIR]는 로컬 예제만 실행합니다.');
    const { runExamples } = await import('./behavior-report.ts');
    return runExamples(values.out ?? join('out', 'examples'));
  }
  if (values.static && (!values.out?.trim() || command || values.port !== undefined || values['no-open'] ||
      (!path && !values.url && !values.screen)))
    throw Error('--static은 화면과 --out DIR을 지정해야 하며 서버 옵션이나 검토 명령과 함께 사용할 수 없습니다.');
  if (values.image || command === 'discover' || values.against !== undefined) {
    if (Object.keys(values).some(key => !['image', 'against', 'out'].includes(key)) ||
        (values.image ? path : command) !== 'discover') throw Error(usage);
    const feedback = values.against === undefined ? undefined : JSON.parse(readFileSync(values.against, 'utf8'));
    const reports = (values.image ? positionals.slice(1) : args).map(readReport);
    if (values.out !== undefined && !values.out.trim()) throw Error('--out 저장 위치가 필요합니다.');
    const original: Snapshot | undefined = values.image ? undefined : JSON.parse(readFileSync(path, 'utf8'));
    const images = values.out && values.image ? [] as string[] : undefined;
    const evidence = values.image ? await imageEvidence(values.image, images) : snapshotEvidence(original!);
    const result = evaluateDiscovery(evidence, reports, feedback, values.out ? 'inspect' : 'auto');
    if (values.out && 'readings' in result) {
      const html = discoveryReport(result, original, images);
      mkdirSync(values.out, { recursive: true });
      const file = join(values.out, 'discovery.html');
      const temp = `${file}.${process.pid}.tmp`;
      writeFileSync(temp, html, { mode: 0o600, flag: 'wx' });
      renameSync(temp, file);
      console.log(`사전 검수 · ${evidence.screens.length}개 화면 · ${file}`);
    } else console.log(JSON.stringify(result, null, 2));
    return;
  }
  if (path && (values.url || values.screen)) throw Error(usage);
  const tasks=probeTasks(values.task);
  if (tasks && (!values.url || values.scope==='site' || values.routes!==undefined || values.screen || values['probe-inputs']))
    throw Error('--task는 --url로 직접 지정한 화면만 검사합니다. --scope site, --routes, --screen, --probe-inputs와 함께 쓸 수 없습니다.');
  if (values['hide-ads'] && !values.url) throw Error('--hide-ads는 --url로 원본을 수집할 때만 사용할 수 있습니다.');
  if (values['probe-inputs'] && !values.url) throw Error('--probe-inputs는 --url로 새 화면을 수집할 때만 사용할 수 있습니다.');
  if (!values.url && [values.routes, values.scope, values.viewport, values['max-screens']].some(v => v !== undefined))
    throw Error('조사 범위를 지정하려면 --url 시작 주소가 필요합니다.');
  if (values.scope !== undefined && values.scope !== 'site' && values.scope !== 'listed')
    throw Error('--scope는 site 또는 listed만 지원합니다.');
  const snapshot: Snapshot | undefined = values.screen && !values.url
    ? readScreens(values.screen)
    : path
      ? JSON.parse(readFileSync(path, 'utf8'))
      : undefined;
  if (values['evidence-dir']!==undefined && (!snapshot || command))
    throw Error('--evidence-dir는 저장한 화면 관찰을 로컬 보드로 열 때만 사용할 수 있습니다.');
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
        routes, scope: tasks ? 'listed' : values.scope, states: values.screen?.map(readScreen),
        maxScreens: values['max-screens'] === undefined ? undefined : Number(values['max-screens']),
        channel: values.channel, labels: values.labels, hideAds: values['hide-ads'], viewport:values.viewport,
        probeInputs:!!tasks || values['probe-inputs'], tasks,
        report: ({name, result, reason, structureOnly},limit) => console.log(
          `${status[result]} · ${stripVTControlCharacters(name)}${structureOnly ? ' · 구조만' : ''}${limit ? ` · ${surfaceLabel(limit)}` : ''}${reason ? ` · ${reason}` : ''}`),
      });
      const {pages} = data.survey!;
      const limits = data.surfaceLimits;
      const gaps = pages.filter(p => p.screen === undefined || p.structureOnly || limits?.[p.screen]).length;
      console.log(`경로·상태 ${pages.length}개 · 고유 화면 ${data.screens?.length ?? 1}개 · 미확인·제한 ${gaps}개`);
      if (values['probe-inputs']) {
        const checks=data.inputProbes?.flatMap(p=>p?.checks??[])??[];
        const verified=verifiedInputs(checks);
        const directions=data.inputProbes?.reduce((sum,p)=>sum+effectCount(p),0)??0;
        const joint=data.inputProbes?.reduce((sum,p)=>sum+generatedTogether(p),0)??0;
        const stopped=data.inputProbes?.some(p=>p?.effects?.notRestored || p?.checks.some(c=>c.status==='notRestored'));
        console.log(`입력 자동 검사 · ${verified||'검증한 입력 조합 없음'} · 미확인 ${checks.filter(c=>c.status!=='verified' && c.status!=='limit').length}건 · 입력 반응 ${directions}개 방향 · 코드와 미리보기 함께 변경 ${joint}곳${stopped?' · 복원 실패로 중단':''}`);
      }
    }
    if (values.static) {
      const {inputDesigns,taskDesigns} = await generate(data!, values.out!, values['evidence-dir']);
      const checks=data!.inputProbes?.map(p=>p ? taskSummary(p,taskDesigns) : '').filter(Boolean) ?? [];
      if (inputDesigns.length) checks.unshift(replaySummary(inputDesigns));
      console.log(`정적 보드 · ${join(values.out!, 'index.html')} · 자동 설계안 ${inputDesigns.length+taskDesigns.length}개` +
        (checks.length ? ` · ${checks.join(' · ')}` : ''));
    }
    const server = values.static ? undefined :
      serveReview(data, dir, port, !values['no-open'], values['evidence-dir']).on('error', fail);
    if ((values.url || (values.static && values.screen)) && values.out) {
      try {
        mkdirSync(values.out, {recursive: true});
        const path = join(values.out, 'screens.json');
        const temp = `${path}.${process.pid}.tmp`;
        writeFileSync(temp, JSON.stringify(data), {mode: 0o600, flag: 'wx'});
        renameSync(temp, path);
      } catch (error) {
        server?.close();
        throw error;
      }
    }
    return;
  }
  if (!snapshot) throw Error(usage);
  const { input, review, save } = openReview(snapshot, dir);
  if (command === 'research' && !args.length) {
    const checks = researchFor(componentInventory(snapshot), snapshot);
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
        strategy: review.strategyFor(row,position),
        recommended: row.disposition==='extract' ? plan.recommended : undefined,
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
    if (issue) console.log(stripVTControlCharacters(issue));
    for (const id of row.sources) {
      for (const item of review.candidates[id].guardrail?.evidence ?? []) {
        for (const event of item.transitions) {
          const check=retentionFor(item,event);
          if (check && check.summary!==issue) console.log(stripVTControlCharacters(`${item.flow} · ${check.summary}`));
        }
      }
    }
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
