import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkOutcome, type ComponentRun } from './component-check.ts';
import { componentPreview } from './component-lab.ts';
import { replayComponent } from './component-replay.ts';
import { componentReport } from './component-report.ts';
import { reviewTasks, taskCheck, type ReviewTask } from './review-tasks.ts';

// Previous runs are data, never a source of executable markup. Recompute
// grades from the ordered observations before comparing two revisions.
function previousRun(path: string, task: ReviewTask, expected: string): ComponentRun {
  if (statSync(path).size > 32 * 1024 * 1024) throw Error('이전 실행 기록은 32MB 이내여야 합니다.');
  const run: ComponentRun = JSON.parse(readFileSync(path, 'utf8'));
  if (run?.schema !== 'component-run/1' || !run.check || run.checkId !== expected ||
      taskCheck(task,run.check).checkId !== expected || !/^[a-f0-9]{64}$/.test(run.revision))
    throw Error('같은 컴포넌트와 같은 검토 조건의 이전 실행 기록만 비교할 수 있습니다.');
  const invalid = () => Error('이전 실행의 사례·단계·관찰값이 누락됐거나 판정이 일치하지 않습니다.');
  if (!Array.isArray(run.cases) || run.cases.length !== run.check.cases.length) throw invalid();
  for (const [i, item] of run.check.cases.entries()) {
    const trial = run.cases[i];
    if (trial?.id !== item.id || !Array.isArray(trial.frames) || trial.frames.length !== item.steps.length) throw invalid();
    for (const [j, step] of item.steps.entries()) {
      const frame = trial.frames[j];
      if (!Array.isArray(frame?.readings) || (frame.issue ? frame.readings.length !== 0 : frame.readings.length !== step.expect.length)) throw invalid();
      let status: ComponentRun['status'] = frame.issue ? 'invalid' : 'match';
      for (const [n, reading] of frame.readings.entries()) {
        if (typeof reading?.issue === 'string' && reading.issue && reading.actual === undefined) status = 'invalid';
        else if ((typeof reading?.actual !== 'string' && typeof reading?.actual !== 'boolean') || reading.issue !== undefined) throw invalid();
        else if (status === 'match' && reading.actual !== step.expect[n].expected) status = 'mismatch';
      }
      if (frame.status !== status) throw invalid();
    }
    if (trial.status !== checkOutcome(trial.frames)) throw invalid();
  }
  if (run.status !== checkOutcome(run.cases)) throw invalid();
  return run;
}

export async function runComponentCheck(id: string, output: string, against?: string, baseline?: string) {
  const task = reviewTasks.find(item => item.id === id);
  if (!task) throw Error(`검토할 컴포넌트: ${reviewTasks.map(t=>t.id).join(', ')}`);
  const {check, checkId} = taskCheck(task, against ? JSON.parse(readFileSync(against,'utf8')) : undefined);
  const previous = baseline ? previousRun(baseline, task, checkId) : undefined;
  const preview = componentPreview(task);
  const run = await replayComponent(check, checkId, preview);
  const html = componentReport(run, previous);
  mkdirSync(output, {recursive:true});
  const save = (name: string, text: string) => writeFileSync(join(output,name),text,{flag:'wx',mode:0o600});
  save('check.json',JSON.stringify(check,null,2));
  save('run.json',JSON.stringify(run,null,2));
  save('preview.html',preview);
  save('index.html',html);
  console.log(JSON.stringify({component:id, checkId, revision:run.revision, status:run.status,
    cases:run.cases.map((item,i)=>({id:item.id,kind:check.cases[i].kind,status:item.status,
      firstDifference:item.frames.findIndex(frame=>frame.status!=='match') + 1 || undefined,
      regressions:item.frames.flatMap((frame,j)=>previous?.cases[i].frames[j].status==='match' && frame.status==='mismatch' ? [j+1] : []),
    })), report:join(output,'index.html')},null,2));
  if (run.status !== 'match') process.exitCode = run.status === 'mismatch' ? 1 : 2;
}
