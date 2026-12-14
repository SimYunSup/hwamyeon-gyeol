#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { layers } from '../figma/figma-metadata.ts';

type FieldCase = {
  consumer: string;
  defaultScreen: string;
  errorScreen: string;
  label: string;
  errorText: string | null;
};
type Profile = {
  pageId: string;
  scopeName: string;
  inputName: string;
  errorGroupName: string;
  cases: FieldCase[];
};
type Evidence = { id: string; name: string; hiddenBy: string | null };
type FieldNode = Evidence & { type: string; children: FieldNode[] };
type Predicate = (node: FieldNode) => boolean;
type Inspection = { screen: Evidence; scopes: Evidence[] } & (
  | { inputs?: never; errorTexts?: never }
  | { inputs: Evidence[]; labels: Evidence[]; errorGroups: Evidence[]; errorTexts: Evidence[] }
);

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
function validate(p: unknown): asserts p is Profile {
  if (!record(p) || !nonempty(p.pageId)) throw Error('프로필에 pageId 문자열 필요');
  for (const key of ['scopeName', 'inputName', 'errorGroupName']) {
    if (!nonempty(p[key])) throw Error(`프로필에 ${key} 문자열 필요`);
  }
  if (!Array.isArray(p.cases) || !p.cases.length) throw Error('cases 배열이 비어 있습니다');
  const consumers = new Set<string>();
  const cases: unknown[] = p.cases;
  for (const c of cases) {
    if (
      !record(c) ||
      !nonempty(c.consumer) ||
      !nonempty(c.defaultScreen) ||
      !nonempty(c.errorScreen) ||
      !nonempty(c.label) ||
      !(c.errorText === null || nonempty(c.errorText))
    )
      throw Error('사례에는 사용처, 기본/오류 화면 ID, 레이블과 errorText(문자열 또는 null)가 필요합니다');
    if (c.defaultScreen === c.errorScreen) throw Error('기본/오류 화면은 서로 다른 ID여야 합니다');
    if (consumers.has(c.consumer)) throw Error(`사용처 중복: ${c.consumer}`);
    consumers.add(c.consumer);
  }
}

function screensFrom(text: string, ids: Set<string>, pageId: string) {
  const screens = new Map<string, FieldNode>();
  const selected: { depth: number; node: FieldNode }[] = [];
  let page: { id: string; name: string } | undefined;
  for (const layer of layers(text)) {
    const { type, id, name, hiddenBy, depth } = layer;
    if (!depth) {
      if (id !== pageId) throw Error(`대상 canvas가 아닙니다: ${id} (기대 ${pageId})`);
      page = { id, name };
    }
    while (selected.length && selected[selected.length - 1].depth >= depth) selected.pop();
    const parent = selected.at(-1)?.node;
    const target = ids.has(id);
    if (!parent && !target) continue;
    const node: FieldNode = { type, id, name, hiddenBy, children: [] };
    if (target) {
      if (type !== 'frame' || parent || screens.has(id))
        throw Error(`중복·중첩 또는 frame이 아닌 대상 화면: ${id}`);
      screens.set(id, node);
    } else if (parent) parent.children.push(node);
    selected.push({ depth, node });
  }
  function screen(id: string) {
    const node = screens.get(id);
    if (!node) throw Error(`대상 화면 없음: ${id}`);
    return node;
  }
  return { page, screen };
}

function descendants(root: FieldNode, match: Predicate, prune?: Predicate) {
  const found: FieldNode[] = [];
  function visit(parent: FieldNode) {
    for (const n of parent.children) {
      if (match(n)) found.push(n);
      if (!prune?.(n)) visit(n);
    }
  }
  visit(root);
  return found;
}
const evidence = ({ id, name, hiddenBy }: FieldNode): Evidence => ({ id, name, hiddenBy });
const visible = (nodes: Evidence[]) => nodes.filter((n) => n.hiddenBy === null);
function inspect(screen: FieldNode, p: Profile, c: FieldCase): Inspection {
  const scopeNodes = descendants(screen, (n) => n.type === 'frame' && n.name === p.scopeName);
  const result = { screen: evidence(screen), scopes: scopeNodes.map(evidence) };
  if (scopeNodes.length !== 1) return result;
  const [scope] = scopeNodes;
  const isInput: Predicate = (n) => n.type === 'instance' && n.name === p.inputName;
  const isError: Predicate = (n) => n.type === 'frame' && n.name === p.errorGroupName;
  const errors = descendants(scope, isError, isInput);
  return {
    ...result,
    inputs: descendants(scope, isInput, isError).map(evidence),
    labels: descendants(
      scope,
      (n) => n.type === 'text' && n.name === c.label,
      (n) => isInput(n) || isError(n),
    ).map(evidence),
    errorGroups: errors.map(evidence),
    errorTexts: errors.flatMap((group) =>
      descendants(group, (n) => n.type === 'text' && nonempty(n.name)).map(evidence),
    ),
  };
}

function compare(base: Inspection, error: Inspection, expected: string | null) {
  if (
    !base.inputs ||
    !error.inputs ||
    visible(base.inputs).length !== 1 ||
    visible(error.inputs).length !== 1
  ) {
    return { independentLabel: 'review', errorText: 'unresolved' };
  }
  const independentLabel =
    visible(base.labels).length === 1 && visible(error.labels).length === 1 ? 'both-cases' : 'review';
  let errorText = 'unresolved';
  if (base.errorGroups.length <= 1 && error.errorGroups.length <= 1) {
    const before = visible(base.errorTexts),
      after = visible(error.errorTexts);
    if (before.length) errorText = 'text-in-default';
    else if (!after.length) errorText = expected === null ? 'none-exposed-in-either' : 'not-exposed-in-error';
    else if (expected === null) errorText = 'unexpected-text-in-error';
    else
      errorText =
        after.length === 1 && after[0].name === expected
          ? 'expected-text-appears'
          : 'different-text-in-error';
  }
  return { independentLabel, errorText };
}

export function auditFields(metadata: string, profileText: string) {
  const p: unknown = JSON.parse(profileText);
  validate(p);
  const ids = new Set(p.cases.flatMap((c) => [c.defaultScreen, c.errorScreen]));
  const { page, screen } = screensFrom(metadata, ids, p.pageId);
  return {
    evidenceType: 'figma-layer-metadata',
    page,
    metadataSha256: sha256(metadata),
    profileSha256: sha256(profileText),
    selectors: { scopeName: p.scopeName, inputName: p.inputName, errorGroupName: p.errorGroupName },
    cases: p.cases.map((c) => {
      const base = inspect(screen(c.defaultScreen), p, c),
        error = inspect(screen(c.errorScreen), p, c);
      return {
        consumer: c.consumer,
        expectedLabel: c.label,
        expectedErrorText: c.errorText,
        default: base,
        error,
        comparison: compare(base, error, c.errorText),
      };
    }),
    notEvaluated: [
      'DOM 레이블·오류 연결',
      '화면 렌더링과 명도 대비',
      '검증 동작·초점·스크린 리더 낭독',
      'WCAG 적합성',
    ],
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    if (process.argv.length !== 4) throw Error('사용법: node src/audit/field-audit.ts METADATA.txt CASES.json');
    const [meta, profile] = process.argv.slice(2).map((path) => readFileSync(path, 'utf8'));
    console.log(JSON.stringify(auditFields(meta, profile), null, 2));
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exitCode = 2;
  }
}
