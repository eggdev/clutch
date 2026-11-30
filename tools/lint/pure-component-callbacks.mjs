/** Effect UI callbacks compute data and requests; executing I/O belongs to declared Effects. */
const pureProperties = new Set(['init', 'update', 'view', 'head']);
const skipped = new Set(['parent', 'loc', 'range', 'start', 'end', 'tokens', 'comments']);
const runNames = new Set([
  'runSync',
  'runPromise',
  'runFork',
  'runCallback',
  'runSyncExit',
  'runPromiseExit',
]);
const calls = new Set([
  'fetch',
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'queueMicrotask',
]);
const resources = new Set(['WebSocket', 'XMLHttpRequest', 'EventSource', 'Promise']);
const hostObjects = new Set([
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'console',
]);
const globals = new Set(['window', 'globalThis', 'self']);
const functions = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration']);
const member = (node) => (node?.computed ? node.property?.value : node?.property?.name);
const key = (node) => (node?.computed ? node.key?.value : (node?.key?.name ?? node?.key?.value));

function walk(node, visit) {
  if (!node || typeof node !== 'object') {
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      walk(item, visit);
    }
    return;
  }
  if (typeof node.type !== 'string') {
    return;
  }
  visit(node);
  for (const [name, value] of Object.entries(node)) {
    if (!skipped.has(name)) {
      walk(value, visit);
    }
  }
}

/** Names are checked against actual imported/global references, including lexical shadowing. */
function componentImports(program) {
  const ui = new Set();
  const uiNamespaces = new Set();
  const hosts = new Set();
  const effect = new Set();
  const effectNamespaces = new Set();
  const directRunners = new Set();
  function record(specifier, source) {
    const local = specifier.local.name;
    const imported = specifier.imported?.name;
    if (source === '@effect/ui') {
      if (imported === 'Component') {
        ui.add(local);
      }
      if (specifier.type === 'ImportNamespaceSpecifier') {
        uiNamespaces.add(local);
      }
    }
    if (source === '@effect/ui/Component') {
      ui.add(local);
    }
    if (
      (source === '@effect/ui/html' && imported === 'Html') ||
      source === '@effect/ui-native/Native'
    ) {
      hosts.add(local);
    }
    if (source === 'effect' && imported === 'Effect') {
      effect.add(local);
    }
    if (source === 'effect' && specifier.type === 'ImportNamespaceSpecifier') {
      effectNamespaces.add(local);
    }
    if (source === 'effect/Effect') {
      if (specifier.type === 'ImportSpecifier' && runNames.has(imported)) {
        directRunners.add(local);
      } else if (specifier.type !== 'ImportSpecifier') {
        effect.add(local);
      }
    }
  }
  for (const node of program.body) {
    if (node.type !== 'ImportDeclaration' || node.importKind === 'type') {
      continue;
    }
    for (const specifier of node.specifiers) {
      record(specifier, node.source.value);
    }
  }
  return { ui, uiNamespaces, hosts, effect, effectNamespaces, directRunners };
}

export function pureComponentCallbacks(context) {
  return {
    'Program:exit'(program) {
      const scope = context.sourceCode.getScope(program);
      const unresolved = new WeakSet([
        ...scope.through.map((reference) => reference.identifier),
        ...scope.variables
          .filter((variable) => variable.defs.length === 0)
          .flatMap((variable) => variable.references.map((reference) => reference.identifier)),
      ]);
      const { ui, uiNamespaces, hosts, effect, effectNamespaces, directRunners } =
        componentImports(program);
      const namedFunctions = new Map();
      const declarations = [];
      walk(program, (node) => {
        if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') {
          declarations.push(node);
          if (functions.has(node.init?.type)) {
            namedFunctions.set(node.id.name, node.init);
          }
        }
        if (node.type === 'FunctionDeclaration' && node.id) {
          namedFunctions.set(node.id.name, node);
        }
      });
      const frames = new Set();
      const importedName = (node, names) => {
        if (node?.type !== 'Identifier' || !names.has(node.name)) {
          return false;
        }
        for (let current = context.sourceCode.getScope(node); current; current = current.upper) {
          const variable = current.set.get(node.name);
          if (variable) {
            return variable.defs.some((definition) => definition.type === 'ImportBinding');
          }
        }
        return false;
      };
      const uiObject = (node) =>
        importedName(node, ui) ||
        (node?.type === 'MemberExpression' &&
          member(node) === 'Component' &&
          importedName(node.object, uiNamespaces));
      const frame = (node) => {
        if (node?.type === 'Identifier') {
          return frames.has(node.name);
        }
        if (node?.type !== 'CallExpression' || node.callee.type !== 'MemberExpression') {
          return false;
        }
        const { object } = node.callee;
        return (
          (member(node.callee) === 'define' && uiObject(object)) ||
          (member(node.callee) === 'component' && importedName(object, hosts)) ||
          (member(node.callee) === 'make' && frame(object))
        );
      };
      for (let changed = true; changed;) {
        changed = false;
        for (const declaration of declarations) {
          if (!frames.has(declaration.id.name) && frame(declaration.init)) {
            frames.add(declaration.id.name);
            changed = true;
          }
        }
      }
      const effectObject = (node) =>
        importedName(node, effect) ||
        (node?.type === 'MemberExpression' &&
          member(node) === 'Effect' &&
          importedName(node.object, effectNamespaces));
      const isGlobal = (node, names) =>
        node?.type === 'Identifier' && unresolved.has(node) && names.has(node.name);
      const hostMember = (node) => {
        if (node?.type !== 'MemberExpression') {
          return false;
        }
        if (isGlobal(node.object, hostObjects)) {
          return true;
        }
        if (isGlobal(node.object, globals)) {
          return (
            calls.has(member(node)) || resources.has(member(node)) || hostObjects.has(member(node))
          );
        }
        return hostMember(node.object);
      };
      const reported = new WeakSet();
      const report = (node) => {
        if (!reported.has(node)) {
          reported.add(node);
          context.report({ node, messageId: 'pure' });
        }
      };
      const runnerCall = (callee) =>
        importedName(callee, directRunners) ||
        (callee.type === 'MemberExpression' &&
          effectObject(callee.object) &&
          runNames.has(member(callee)));
      const directIo = (node) =>
        isGlobal(node.callee, calls) ||
        (node.type === 'NewExpression' &&
          (isGlobal(node.callee, resources) ||
            (isGlobal(node.callee, new Set(['Date'])) && node.arguments.length === 0)));
      const ambientCall = (callee) =>
        callee.type === 'MemberExpression' &&
        ((isGlobal(callee.object, new Set(['Date'])) && member(callee) === 'now') ||
          (isGlobal(callee.object, new Set(['Math'])) && member(callee) === 'random') ||
          (isGlobal(callee.object, new Set(['crypto'])) &&
            ['randomUUID', 'getRandomValues'].includes(member(callee))));
      const check = (value) => {
        const fn = value?.type === 'Identifier' ? namedFunctions.get(value.name) : value;
        if (!functions.has(fn?.type)) {
          return;
        }
        walk(fn, (node) => {
          if (functions.has(node.type) && node.async) {
            report(node);
          }
          if (node.type !== 'CallExpression' && node.type !== 'NewExpression') {
            return;
          }
          const { callee } = node;
          if (
            runnerCall(callee) ||
            directIo(node) ||
            ambientCall(callee) ||
            hostMember(callee) ||
            hostMember(callee.object)
          ) {
            report(node);
          }
        });
      };
      const handlers = (node) => {
        if (node?.type === 'ObjectExpression') {
          for (const property of node.properties) {
            if (property.type === 'Property') {
              handlers(property.value);
            }
          }
        } else {
          check(node);
        }
      };
      walk(program, (node) => {
        if (node.type !== 'CallExpression' || node.callee.type !== 'MemberExpression') {
          return;
        }
        const method = member(node.callee);
        if (pureProperties.has(method) && frame(node.callee.object)) {
          for (const argument of node.arguments) {
            check(argument);
          }
        }
        if (method !== 'make' || !frame(node.callee.object)) {
          return;
        }
        const [config] = node.arguments;
        if (config?.type !== 'ObjectExpression') {
          return;
        }
        for (const property of config.properties) {
          if (property.type === 'Property' && pureProperties.has(key(property))) {
            const { value } = property;
            if (
              key(property) === 'update' &&
              (functions.has(value.type) ||
                (value.type === 'Identifier' && namedFunctions.has(value.name)))
            ) {
              context.report({ node: value, messageId: 'tagged' });
            }
            handlers(value);
          }
        }
      });
    },
  };
}
