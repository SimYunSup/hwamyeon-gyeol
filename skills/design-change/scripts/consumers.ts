#!/usr/bin/env node
// Run from a trusted TypeScript product checkout. Do not execute the inspected components.
import { createRequire } from 'node:module';
import { dirname, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type * as TypeScript from 'typescript';

function inspect() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      require: { type:'string', multiple:true },
      owner: { type:'string', multiple:true },
      project: { type:'string' },
    },
  });
  const pathOf = (path: string) => relative(process.cwd(), path).replaceAll('\\', '/');
  const roots = [...new Set(positionals.map(file=>resolve(file)))];
  const excluded = /(?:^|\/)(?:__tests__|__stories__|tests?|stories|fixtures|demos?)\/|(?:\.d|\.test|\.spec|\.stories|\.story|\.demo|\.specimen)\.tsx?$/i;
  if (!roots.length || roots.some(file => !/\.tsx?$/.test(file) || excluded.test(pathOf(file)))) {
    throw Error(
      'usage: node consumers.ts [--project tsconfig.json] [--require file.ts#name] [--owner file.tsx#Screen] consumer.ts consumer.tsx ... (product files only)',
    );
  }
  const ts: typeof TypeScript = createRequire(resolve('package.json'))('typescript');
  let options: TypeScript.CompilerOptions = {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  if (values.project) {
    const path = resolve(values.project);
    const config = ts.readConfigFile(path,ts.sys.readFile);
    if (config.error) throw Error(ts.flattenDiagnosticMessageText(config.error.messageText,'\\n'));
    // Use the project's path resolution without scanning all of its consumers.
    const parsed = ts.parseJsonConfigFileContent({ ...config.config, files:roots, include:[] },ts.sys,dirname(path),{},path);
    if (parsed.errors.length) throw Error(ts.flattenDiagnosticMessageText(parsed.errors[0].messageText,'\\n'));
    options = parsed.options;
  }
  const program = ts.createProgram(roots, {
    ...options, noLib:true, types:[], noEmit:true, noCheck:false, jsx:ts.JsxEmit.Preserve, allowImportingTsExtensions:true,
  });
  const checker = program.getTypeChecker();
  function ids(values: string[] = []) {
    return new Set(values.map(spec => {
      const split = spec.lastIndexOf('#');
      if (split <= 0 || split === spec.length-1) throw Error('expected a file.ts#name identifier');
      return pathOf(resolve(spec.slice(0,split))) + spec.slice(split);
    }));
  }
  const required = ids(values.require), owners = ids(values.owner), missing = new Set(owners);
  type Caller = { file: string; owner: string; lines: number[] };
  const uses = new Map<string, Map<string, Caller>>();
  function definition(name: TypeScript.Node) {
    let symbol = checker.getSymbolAtLocation(name);
    if (!symbol) return;
    if (symbol.flags & ts.SymbolFlags.Alias) {
      if (symbol.declarations?.some(ts.isTypeOnlyImportOrExportDeclaration)) return;
      symbol = checker.getAliasedSymbol(symbol);
    }
    const decl = symbol.valueDeclaration;
    if (!decl || decl.getSourceFile().isDeclarationFile || excluded.test(pathOf(decl.getSourceFile().fileName))) return;
    // Same-named helpers nested in different consumers are different implementations.
    if (ts.isFunctionDeclaration(decl) && decl.body && ts.isSourceFile(decl.parent)) return decl;
    if (ts.isClassDeclaration(decl) && ts.isSourceFile(decl.parent)) return decl;
    if (ts.isExportAssignment(decl) && !decl.isExportEquals &&
        (ts.isArrowFunction(decl.expression) || ts.isFunctionExpression(decl.expression))) return decl;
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
    // The final value symbol skips `export type *` barrels and qualifiers
    // such as `import type * as UI`. TS1361/1362 identify the actual use site.
    // Ignore unrelated diagnostics; this deliberately isn't a project build.
    const typeOnly = new Set<number>();
    for (const diagnostic of program.getSemanticDiagnostics(file))
      if ((diagnostic.code===1361 || diagnostic.code===1362) && diagnostic.start!==undefined)
        typeOnly.add(diagnostic.start);
    // Methods, field callbacks and repeated instances of a screen class belong
    // to the same consumer. Two unrelated render() methods are not the same owner.
    missing.delete(`${path}#<module>`);
    function visit(node: TypeScript.Node, owner: TypeScript.Node, label: string) {
      if (
        owner === file &&
        (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) ||
          (ts.isExportAssignment(node) && !node.isExportEquals &&
            (ts.isArrowFunction(node.expression) || ts.isFunctionExpression(node.expression))) ||
          (ts.isVariableDeclaration(node) && node.initializer &&
            (ts.isClassExpression(node.initializer) || ts.isArrowFunction(node.initializer) ||
              ts.isFunctionExpression(node.initializer))))
      ) {
        owner = node;
        label = ts.isExportAssignment(node) ? 'default' : node.name?.getText(file) ?? 'default';
        missing.delete(`${path}#${label}`);
      }
      const name = ts.isCallExpression(node)
        ? node.expression
        : ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)
          ? node.tagName
          : undefined;
      const intrinsic = name && !ts.isCallExpression(node) && ts.isIdentifier(name) && /^[a-z]/.test(name.text);
      if (name && !intrinsic && !typeOnly.has(name.getStart(file)) && (!owners.size || owners.has(`${path}#${label}`))) {
        const decl = definition(name);
        if (decl && decl !== owner) {
          const source = decl.getSourceFile();
          const part = ts.isExportAssignment(decl) ? 'default' : decl.name?.getText(source) ?? 'default';
          const id = `${pathOf(source.fileName)}#${part}`;
          let callers = uses.get(id);
          if (!callers) uses.set(id, (callers = new Map()));
          const key = `${path}#${label}`;
          let caller = callers.get(key);
          if (!caller) callers.set(key, (caller = { file: path, owner: label, lines: [] }));
          caller.lines.push(file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1);
        }
      }
      ts.forEachChild(node, (child) => visit(child, owner, label));
    }
    visit(file, file, '<module>');
  }
  if (missing.size) throw Error(`Unknown consumer: ${[...missing].join(', ')}`);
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
