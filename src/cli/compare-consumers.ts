#!/usr/bin/env node
// Run in a trusted product checkout whose TypeScript compiler is installed locally.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type * as TypeScript from 'typescript';

type Use = { line: number; props: string[] };
type Inspection = { status: 'absent'; uses: [] } | { status: 'inspected'; blob: string; uses: Use[] };

const git = (...args: string[]) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 16 * 1024 * 1024,
  });
try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { module: { type: 'string' }, export: { type: 'string', default: 'default' } },
  });
  const [base, head, ...paths] = positionals;
  if (!base || !head || !values.module || !values.export || !paths.length)
    throw Error(
      'usage (product root): node src/cli/compare-consumers.ts BASE HEAD --module exact/import [--export default|Name] path.tsx ...',
    );
  if (git('rev-parse', '--show-prefix').trim()) throw Error('run in product root');
  if (
    paths.some(
      (p) =>
        !p.endsWith('.tsx') ||
        p.includes('\\') ||
        p.includes(':') ||
        p.split('/').some((v) => !v || v === '.' || v === '..'),
    ) ||
    paths.length !== new Set(paths).size
  )
    throw Error('use distinct repository-relative .tsx paths');
  const ts: typeof TypeScript = createRequire(resolve('package.json'))('typescript');
  const commit = (ref: string) => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
  const revisions = [commit(base), commit(head)] as const;
  const inspect = (rev: string, path: string): Inspection => {
    const entry = git('ls-tree', '-z', rev, '--', ':(literal)' + path);
    if (!entry) return { status: 'absent', uses: [] };
    const blob = /^100(?:644|755) blob ([0-9a-f]+)\t/.exec(entry)?.[1];
    if (!blob) throw Error(`not a regular tracked file: ${path}`);
    const file = ts.createSourceFile(
      'consumer.tsx',
      git('cat-file', 'blob', blob),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const compiler = ts.createProgram(
      ['consumer.tsx'],
      { noLib: true, noResolve: true, jsx: ts.JsxEmit.Preserve },
      {
        getSourceFile: (p) => (p === file.fileName ? file : undefined),
        getDefaultLibFileName: () => '',
        writeFile() {},
        getCurrentDirectory: () => '',
        getDirectories: () => [],
        fileExists: (p) => p === file.fileName,
        readFile: () => undefined,
        getCanonicalFileName: (p) => p,
        useCaseSensitiveFileNames: () => true,
        getNewLine: () => '\n',
      },
    );
    if (compiler.getSyntacticDiagnostics(file).length) throw Error(`invalid TSX: ${rev}:${path}`);
    const checker = compiler.getTypeChecker(),
      bindings = new Set<TypeScript.Symbol>();
    function bind(name: TypeScript.Identifier) {
      const symbol = checker.getSymbolAtLocation(name);
      if (symbol) bindings.add(symbol);
    }
    for (const s of file.statements) {
      if (
        !ts.isImportDeclaration(s) ||
        !ts.isStringLiteral(s.moduleSpecifier) ||
        s.moduleSpecifier.text !== values.module ||
        !s.importClause ||
        s.importClause.isTypeOnly
      )
        continue;
      const c = s.importClause;
      if (c.name && values.export === 'default') bind(c.name);
      if (c.namedBindings && ts.isNamedImports(c.namedBindings))
        for (const el of c.namedBindings.elements) {
          if (!el.isTypeOnly && (el.propertyName || el.name).text === values.export) bind(el.name);
        }
    }
    const uses: Use[] = [];
    function visit(n: TypeScript.Node) {
      if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && ts.isIdentifier(n.tagName)) {
        const symbol = checker.getSymbolAtLocation(n.tagName);
        if (symbol && bindings.has(symbol))
          uses.push({
            line: 1 + file.getLineAndCharacterOfPosition(n.getStart(file)).line,
            props: n.attributes.properties.map((p) =>
              ts.isJsxSpreadAttribute(p) ? '...' : p.name.getText(file),
            ),
          });
      }
      ts.forEachChild(n, visit);
    }
    if (bindings.size) visit(file);
    return { status: 'inspected', blob, uses };
  };
  const consumers = paths.map((path) => ({
    path,
    before: inspect(revisions[0], path),
    after: inspect(revisions[1], path),
  }));
  if (consumers.some((x) => x.before.status === 'absent' && x.after.status === 'absent'))
    throw Error('consumer path absent at both revisions');
  console.log(
    JSON.stringify(
      {
        revisions,
        module: values.module,
        export: values.export,
        typescript: ts.version,
        scope: 'direct default/named imports and identifier JSX tags in listed TSX paths only',
        consumers,
      },
      null,
      2,
    ),
  );
} catch (error) {
  const stderr = error instanceof Error && 'stderr' in error ? error.stderr : undefined;
  console.error(stderr?.toString().trim() || (error instanceof Error ? error.message : String(error)));
  process.exitCode = 2;
}
