import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { formatFinding } from '@tools/findings';
import type { Finding } from '@tools/findings';
import ts from 'typescript';

/**
 * Verifies cross-platform adapter parity between `packages/design-system/ui/web.ts`
 * and `packages/design-system/ui/native.ts`, and ensures shared component options
 * come from one contract in `packages/design-system/ui/options.ts`.
 * See docs/contributing/decisions/0013-effectcn-adapter-design-system.md.
 */
const webFile = 'packages/design-system/ui/web.ts';
const nativeFile = 'packages/design-system/ui/native.ts';
const optionsFile = 'packages/design-system/ui/options.ts';
const optionsSpecifier = '@repo/design-system/ui/options';

/** Documented platform-only value exports that do not need a counterpart on the other host. */
export const webOnlyExports = new Set<string>();
export const nativeOnlyExports = new Set<string>([
  'NativeThemeProvider',
  'nativeThemeReads',
  'Header',
  'ListRow',
]);

type ParamInfo = {
  readonly optional: boolean;
  readonly typeText: string;
  readonly optionsType: string | null;
  readonly isPrimitive: boolean;
};

type ComponentExport = {
  readonly name: string;
  readonly line: number;
  readonly paramCount: number;
  readonly secondParam: ParamInfo | null;
};

const isExported = (node: ts.Node) =>
  ts.canHaveModifiers(node) &&
  (ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ??
    false);

/** Whether a TypeScript type node is a simple primitive or literal union (such as `1 | 2`). */
function isPrimitiveType(typeNode: ts.TypeNode): boolean {
  if (
    typeNode.kind === ts.SyntaxKind.StringKeyword ||
    typeNode.kind === ts.SyntaxKind.NumberKeyword ||
    typeNode.kind === ts.SyntaxKind.BooleanKeyword ||
    ts.isLiteralTypeNode(typeNode)
  ) {
    return true;
  }
  if (ts.isUnionTypeNode(typeNode)) {
    return typeNode.types.every(isPrimitiveType);
  }
  return false;
}

/** Collects local alias -> original exported type name for imports from `@repo/design-system/ui/options`. */
function optionsImports(source: ts.SourceFile): Map<string, string> {
  const imported = new Map<string, string>();
  for (const statement of source.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== optionsSpecifier
    ) {
      continue;
    }
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) {
        imported.set(element.name.text, element.propertyName?.text ?? element.name.text);
      }
    }
  }
  return imported;
}

function readParam(
  parameter: ts.ParameterDeclaration,
  source: ts.SourceFile,
  importedOptions: Map<string, string>,
): ParamInfo {
  const optional = parameter.questionToken !== undefined || parameter.initializer !== undefined;
  const typeNode = parameter.type;
  if (!typeNode) {
    return { optional, typeText: '', optionsType: null, isPrimitive: false };
  }
  const typeText = typeNode.getText(source).replaceAll(/\s+/gu, ' ').trim();
  const optionsType =
    ts.isTypeReferenceNode(typeNode) && ts.isIdentifier(typeNode.typeName)
      ? (importedOptions.get(typeNode.typeName.text) ?? null)
      : null;
  return { optional, typeText, optionsType, isPrimitive: isPrimitiveType(typeNode) };
}

function exportedComponents(filePath: string): Map<string, ComponentExport> {
  const text = readFileSync(filePath, 'utf-8');
  const source = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
  const importedOptions = optionsImports(source);
  const exports = new Map<string, ComponentExport>();

  const record = (
    name: string,
    node: ts.Node,
    parameters: ts.NodeArray<ts.ParameterDeclaration>,
  ) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    const second = parameters[1];
    exports.set(name, {
      name,
      line: line + 1,
      paramCount: parameters.length,
      secondParam: second ? readParam(second, source, importedOptions) : null,
    });
  };

  for (const statement of source.statements) {
    if (!isExported(statement)) {
      continue;
    }
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      record(statement.name.text, statement, statement.parameters);
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) {
          continue;
        }
        const init = declaration.initializer;
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
          record(declaration.name.text, declaration, init.parameters);
        } else {
          const { line } = source.getLineAndCharacterOfPosition(declaration.getStart(source));
          exports.set(declaration.name.text, {
            name: declaration.name.text,
            line: line + 1,
            paramCount: 0,
            secondParam: null,
          });
        }
      }
    }
  }
  return exports;
}

function exportedOptionTypes(filePath: string): Set<string> {
  const text = readFileSync(filePath, 'utf-8');
  const source = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (
      isExported(statement) &&
      (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement))
    ) {
      names.add(statement.name.text);
    }
  }
  return names;
}

function compareShared(
  name: string,
  web: ComponentExport,
  native: ComponentExport,
  declaredOptions: Set<string>,
): Array<Finding> {
  const findings: Array<Finding> = [];
  if (web.paramCount !== native.paramCount) {
    findings.push({
      id: 'design-system/parameter-mismatch',
      file: nativeFile,
      line: native.line,
      problem: `\`${name}\` takes ${web.paramCount} parameters on web and ${native.paramCount} on native.`,
      fix: `Give \`${name}\` the same parameter list on both hosts, backed by \`${optionsFile}\`.`,
    });
    return findings;
  }
  const webParam = web.secondParam;
  const nativeParam = native.secondParam;
  if (webParam === null && nativeParam === null) {
    return findings;
  }
  if (webParam === null || nativeParam === null) {
    const missingFile = webParam === null ? webFile : nativeFile;
    const line = webParam === null ? web.line : native.line;
    findings.push({
      id: 'design-system/parameter-mismatch',
      file: missingFile,
      line,
      problem: `\`${name}\` takes different parameters on web and native.`,
      fix: `Give \`${name}\` the same second parameter on both hosts, backed by \`${optionsFile}\`.`,
    });
    return findings;
  }
  if (webParam.optional !== nativeParam.optional) {
    findings.push({
      id: 'design-system/parameter-mismatch',
      file: nativeFile,
      line: native.line,
      problem: `\`${name}\` has optional options on one host and required options on the other.`,
      fix: `Make the second parameter of \`${name}\` match on both web and native.`,
    });
  }
  if (webParam.isPrimitive && nativeParam.isPrimitive) {
    if (webParam.typeText !== nativeParam.typeText) {
      findings.push({
        id: 'design-system/options-type-mismatch',
        file: nativeFile,
        line: native.line,
        problem: `\`${name}\` accepts \`${webParam.typeText}\` on web and \`${nativeParam.typeText}\` on native.`,
        fix: `Align the parameter type of \`${name}\` across \`${webFile}\` and \`${nativeFile}\`.`,
      });
    }
    return findings;
  }
  if (webParam.optionsType === null || !declaredOptions.has(webParam.optionsType)) {
    findings.push({
      id: 'design-system/unshared-options',
      file: webFile,
      line: web.line,
      problem: `\`${name}\` does not type its options with a shared type from \`${optionsSpecifier}\`.`,
      fix: `Declare the options type in \`${optionsFile}\` and import it in both \`${webFile}\` and \`${nativeFile}\`.`,
    });
  }
  if (nativeParam.optionsType === null || !declaredOptions.has(nativeParam.optionsType)) {
    findings.push({
      id: 'design-system/unshared-options',
      file: nativeFile,
      line: native.line,
      problem: `\`${name}\` does not type its options with a shared type from \`${optionsSpecifier}\`.`,
      fix: `Declare the options type in \`${optionsFile}\` and import it in both \`${webFile}\` and \`${nativeFile}\`.`,
    });
  }
  if (
    webParam.optionsType !== null &&
    nativeParam.optionsType !== null &&
    webParam.optionsType !== nativeParam.optionsType
  ) {
    findings.push({
      id: 'design-system/options-type-mismatch',
      file: nativeFile,
      line: native.line,
      problem: `\`${name}\` uses \`${webParam.optionsType}\` on web and \`${nativeParam.optionsType}\` on native.`,
      fix: `Use the same shared options type from \`${optionsFile}\` on both hosts.`,
    });
  }
  return findings;
}

/** Checks design-system adapter parity and shared option contracts under `root`. */
export function checkDesignSystem(root: string): Array<Finding> {
  const designSystemDir = path.join(root, 'packages/design-system/ui');
  if (!existsSync(designSystemDir)) {
    return [];
  }
  const findings: Array<Finding> = [];
  for (const file of [webFile, nativeFile, optionsFile]) {
    if (!existsSync(path.join(root, file))) {
      findings.push({
        id: 'design-system/missing-file',
        file,
        problem: `\`${file}\` is missing.`,
        fix: `Keep \`${webFile}\`, \`${nativeFile}\` and \`${optionsFile}\` in \`packages/design-system/ui/\`.`,
      });
    }
  }
  if (findings.length > 0) {
    return findings;
  }

  const webExports = exportedComponents(path.join(root, webFile));
  const nativeExports = exportedComponents(path.join(root, nativeFile));
  const declaredOptions = exportedOptionTypes(path.join(root, optionsFile));

  for (const [name, web] of webExports) {
    if (webOnlyExports.has(name)) {
      continue;
    }
    const native = nativeExports.get(name);
    if (!native) {
      findings.push({
        id: 'design-system/missing-native-export',
        file: webFile,
        line: web.line,
        problem: `\`${name}\` is exported from \`${webFile}\` with no native counterpart in \`${nativeFile}\`.`,
        fix: `Export \`${name}\` from \`${nativeFile}\` with the same options type from \`${optionsFile}\`.`,
      });
      continue;
    }
    findings.push(...compareShared(name, web, native, declaredOptions));
  }

  for (const [name, native] of nativeExports) {
    if (nativeOnlyExports.has(name) || webExports.has(name)) {
      continue;
    }
    findings.push({
      id: 'design-system/missing-web-export',
      file: nativeFile,
      line: native.line,
      problem: `\`${name}\` is exported from \`${nativeFile}\` with no web counterpart in \`${webFile}\`.`,
      fix: `Export \`${name}\` from \`${webFile}\`, or document it as native-only in \`tools/check-design-system.ts\`.`,
    });
  }

  return findings;
}

if (import.meta.main) {
  const findings = checkDesignSystem(process.cwd());
  if (findings.length > 0) {
    console.error(
      [
        `Design system parity check failed (${findings.length}).`,
        'See docs/contributing/architecture/styling.md and docs/contributing/decisions/0013-effectcn-adapter-design-system.md.',
        '',
        ...findings.map(formatFinding),
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log(
      'Web and native design-system adapters export matching shared components and options contracts.',
    );
  }
}
