#!/usr/bin/env node
// Run from a trusted TypeScript product checkout. Do not execute the inspected components.
import { createRequire } from 'node:module';
import { relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type * as TypeScript from 'typescript';

function inspect() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { require: { type: 'string', multiple: true } },
  });
  if (
    !positionals.length ||
    positionals.some((path) => !/\.tsx?$/.test(path) || /(?:\.d|\.test|\.spec|\.stories)\.tsx?$/.test(path))
  ) {
    throw Error(
      'usage: node consumers.ts [--require path/to/part.ts#name] consumer.ts consumer.tsx ... (exclude tests and stories)',
    );
  }
  const ts: typeof TypeScript = createRequire(resolve('package.json'))('typescript');
  const program = ts.createProgram(
    positionals.map((path) => resolve(path)),
    {
      noLib: true,
      types: [],
      noEmit: true,
      jsx: ts.JsxEmit.Preserve,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      allowImportingTsExtensions: true,
    },
  );
  const checker = program.getTypeChecker();
  const pathOf = (path: string) => relative(process.cwd(), path).replaceAll('\\', '/');
  const required = new Set(
    (values.require ?? []).map((spec) => {
      const split = spec.lastIndexOf('#');
      if (split <= 0 || split === spec.length - 1) throw Error('expected --require file.ts#name');
      return pathOf(resolve(spec.slice(0, split))) + spec.slice(split);
    }),
  );
  type Caller = { file: string; owner: string; lines: number[] };
  const uses = new Map<string, Map<TypeScript.Node, Caller>>();
  function definition(name: TypeScript.Node) {
    let symbol = checker.getSymbolAtLocation(name);
    if (!symbol) return;
    if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    const decl = symbol.valueDeclaration;
    if (!decl || decl.getSourceFile().isDeclarationFile) return;
    // Same-named helpers nested in different consumers are different implementations.
    if (ts.isFunctionDeclaration(decl) && decl.body && ts.isSourceFile(decl.parent)) return decl;
    if (
      ts.isVariableDeclaration(decl) &&
      ts.isVariableStatement(decl.parent.parent) &&
      ts.isSourceFile(decl.parent.parent.parent) &&
      decl.initializer &&
      (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))
    )
      return decl;
  }
  for (const fileName of new Set(program.getRootFileNames())) {
    const file = program.getSourceFile(fileName)!;
    if (!file || program.getSyntacticDiagnostics(file).length)
      throw Error(`Cannot read or parse ${fileName}`);
    const path = pathOf(file.fileName);
    // Loops, inline callbacks and repeated instances in the same consumer count once.
    function visit(node: TypeScript.Node, owner: TypeScript.Node, label: string) {
      if (
        owner === file &&
        (ts.isFunctionDeclaration(node) ||
          ts.isMethodDeclaration(node) ||
          (ts.isVariableDeclaration(node) &&
            node.initializer &&
            (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))))
      ) {
        owner = node;
        label = node.name?.getText(file) ?? 'default';
      }
      const name = ts.isCallExpression(node)
        ? node.expression
        : ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)
          ? node.tagName
          : undefined;
      if (name) {
        const decl = definition(name);
        if (decl && decl !== owner) {
          const source = decl.getSourceFile();
          const id = `${pathOf(source.fileName)}#${decl.name?.getText(source) ?? 'default'}`;
          let callers = uses.get(id);
          if (!callers) uses.set(id, (callers = new Map()));
          let caller = callers.get(owner);
          if (!caller) callers.set(owner, (caller = { file: path, owner: label, lines: [] }));
          caller.lines.push(file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1);
        }
      }
      ts.forEachChild(node, (child) => visit(child, owner, label));
    }
    visit(file, file, '<module>');
  }
  const components = [];
  for (const [id, callers] of uses) {
    if (values.require ? !required.has(id) : callers.size < 2) continue;
    components.push({ id, consumers: [...callers.values()] });
    if (callers.size >= 2) required.delete(id);
  }
  console.log(JSON.stringify({ components, insufficient: [...required] }, null, 2));
  if (required.size) process.exitCode = 1;
}

try {
  inspect();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
