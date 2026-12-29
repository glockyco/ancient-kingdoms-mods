import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import type Database from "better-sqlite3";
import ts from "typescript";

/**
 * Finds the SQL of the website with the TypeScript compiler, so that a test can
 * prepare it against `schema.sql` without the exported database.
 *
 * A statement is the argument of a parameter named `sql`, or of `source`, which
 * is what better-sqlite3 calls it. A function that hands its own `sql` parameter
 * on is skipped, because its callers are found the same way.
 */
export interface WebsiteStatement {
  /** The file and line, for a failure message. */
  at: string;
  /** The file and the function or constant that holds the statement. */
  owner: string;
  /** Whether the browser can run it, rather than only the build. */
  inBrowser: boolean;
  /** Every text the statement can have, or null when the source does not say. */
  texts: string[] | null;
  /** The fields that the code expects of a row, or null when it declares none. */
  fields: RowField[] | null;
}
interface RowField {
  name: string;
  optional: boolean;
  /** What SQLite must store to match the declared type. */
  storage: "text" | "number" | "impossible" | "any";
  declared: string;
}

const SVELTE_SCRIPT = ".script.ts";
const SQL_START = /^\s*(SELECT|WITH|PRAGMA)\s/;
const MAX_TEXTS = 512;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory())
      return entry.name === "testing" ? [] : sourceFiles(path);
    if (/\.test\.\w+$|\.d\.ts$/.test(entry.name)) return [];
    if (entry.name.endsWith(".svelte")) return [path + SVELTE_SCRIPT];
    return /\.(ts|mjs)$/.test(entry.name) ? [path] : [];
  });
}

/** The scripts of a component, with everything else blank so that lines keep their number. */
function svelteScripts(source: string): string {
  let scripts = "";
  let end = 0;
  for (const match of source.matchAll(
    /(<script\b[^>]*>)([\s\S]*?)<\/script>/g,
  )) {
    const start = match.index + match[1].length;
    scripts += source.slice(end, start).replace(/[^\n]/g, " ") + match[2];
    end = start + match[2].length;
  }
  return scripts;
}

function createProgram(root: string, paths: string[]): ts.Program {
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(join(root, "tsconfig.json"), ts.sys.readFile).config,
    ts.sys,
    root,
  );
  const options = {
    ...config.options,
    allowJs: true,
    noEmit: true,
    skipLibCheck: true,
  };
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile } = host;
  const component = (path: string) =>
    path.endsWith(SVELTE_SCRIPT) ? path.slice(0, -SVELTE_SCRIPT.length) : null;
  host.fileExists = (path) => fileExists(component(path) ?? path);
  host.readFile = (path) => {
    const svelte = component(path);
    return svelte
      ? svelteScripts(readFileSync(svelte, "utf8"))
      : readFile(path);
  };
  return ts.createProgram(paths, options, host);
}

/** The arguments of a function that is being read, with the arguments of its own caller. */
type Scope = ReadonlyMap<
  ts.Symbol,
  { value: ts.Expression; scope: Scope } | { text: string }
>;
const NO_SCOPE: Scope = new Map();

/** Thrown when the source does not say what a text is. */
class Unknown extends Error {}

/**
 * Works out which texts an expression can have. It follows constants, helper
 * functions and the callers of the function that holds the statement.
 *
 * It reads one text at a time. Where the source allows several, such as the arms
 * of a condition, it notes the choice and `texts` reads again for the next one.
 * One condition therefore decides the same way everywhere in a statement.
 */
class TextReader {
  /** The literals that ended up in a statement. */
  readonly read = new Set<ts.Node>();
  private readonly checker: ts.TypeChecker;
  private readonly callers: ReadonlyMap<ts.Symbol, ts.CallExpression[]>;
  private choices = new Map<unknown, { picked: number; options: number }>();

  constructor(
    checker: ts.TypeChecker,
    callers: ReadonlyMap<ts.Symbol, ts.CallExpression[]>,
  ) {
    this.checker = checker;
    this.callers = callers;
  }

  texts(expression: ts.Expression): string[] | null {
    this.choices = new Map();
    const texts = new Set<string>();
    try {
      for (let round = 0; round < MAX_TEXTS; round++) {
        texts.add(this.text(expression, NO_SCOPE));
        if (!this.nextChoice()) return [...texts];
      }
    } catch (error) {
      if (!(error instanceof Unknown)) throw error;
    }
    return null;
  }

  /** Moves the last open choice on and forgets the ones made after it. */
  private nextChoice(): boolean {
    for (const [key, choice] of [...this.choices].reverse()) {
      if (++choice.picked < choice.options) return true;
      this.choices.delete(key);
    }
    return false;
  }

  private choose<T>(key: unknown, options: readonly T[]): T {
    if (!options.length) throw new Unknown();
    let choice = this.choices.get(key);
    if (!choice) {
      choice = { picked: 0, options: options.length };
      this.choices.set(key, choice);
    }
    return options[choice.picked];
  }

  private text(node: ts.Expression, scope: Scope): string {
    const expression = unwrapped(node);
    if (ts.isStringLiteralLike(expression)) {
      this.read.add(expression);
      return expression.text;
    }
    if (ts.isTemplateExpression(expression)) {
      this.read.add(expression);
      return expression.templateSpans.reduce(
        (text, span) =>
          text + this.text(span.expression, scope) + span.literal.text,
        expression.head.text,
      );
    }
    if (ts.isConditionalExpression(expression))
      return this.text(
        this.choose(this.source(expression.condition, scope), [
          expression.whenTrue,
          expression.whenFalse,
        ]),
        scope,
      );
    if (
      ts.isBinaryExpression(expression) &&
      expression.operatorToken.kind === ts.SyntaxKind.PlusToken
    )
      return (
        this.text(expression.left, scope) + this.text(expression.right, scope)
      );
    if (ts.isCallExpression(expression)) return this.call(expression, scope);
    if (ts.isIdentifier(expression)) return this.identifier(expression, scope);
    if (ts.isElementAccessExpression(expression)) {
      const members = this.members(expression.expression);
      if (members)
        return this.text(
          this.choose(
            this.source(expression.argumentExpression, scope),
            members,
          ).initializer,
          NO_SCOPE,
        );
    }
    return this.literal(expression, expression);
  }

  /** A text that only the type of an expression gives away. */
  private literal(expression: ts.Expression, key: unknown): string {
    return this.choose(
      key,
      literals(this.checker.getTypeAtLocation(expression)),
    );
  }

  symbol(node: ts.Node): ts.Symbol | undefined {
    const symbol = this.checker.getSymbolAtLocation(node);
    return symbol && symbol.flags & ts.SymbolFlags.Alias
      ? this.checker.getAliasedSymbol(symbol)
      : symbol;
  }

  /** What a choice depends on: the variable behind a name, or the expression itself. */
  private source(expression: ts.Expression, scope: Scope): unknown {
    if (!ts.isIdentifier(expression)) return expression;
    const symbol = this.symbol(expression);
    const given = symbol && scope.get(symbol);
    return given && "value" in given
      ? this.source(given.value, given.scope)
      : symbol;
  }

  private identifier(name: ts.Identifier, scope: Scope): string {
    const symbol = this.symbol(name);
    const declaration = symbol?.valueDeclaration;
    if (!symbol || !declaration) throw new Unknown();
    const given = scope.get(symbol);
    if (given)
      return "text" in given ? given.text : this.text(given.value, given.scope);
    if (ts.isVariableDeclaration(declaration))
      return this.text(
        this.choose(symbol, this.assigned(symbol, declaration)),
        scope,
      );
    if (ts.isParameter(declaration)) {
      const argument = this.argument(declaration);
      if (argument) return this.text(argument, NO_SCOPE);
    }
    return this.literal(name, symbol);
  }

  /** The value of a constant, or every value a variable is given. */
  private assigned(symbol: ts.Symbol, declaration: ts.VariableDeclaration) {
    const values = declaration.initializer ? [declaration.initializer] : [];
    if (!(ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const))
      visit(declaration.parent.parent.parent, (node) => {
        if (
          ts.isBinaryExpression(node) &&
          node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
          ts.isIdentifier(node.left) &&
          this.symbol(node.left) === symbol
        )
          values.push(node.right);
      });
    return values;
  }

  /** What one of the callers passes for a parameter. */
  private argument(
    parameter: ts.ParameterDeclaration,
  ): ts.Expression | undefined {
    const target = parameter.parent;
    const name =
      ts.isArrowFunction(target) && ts.isVariableDeclaration(target.parent)
        ? target.parent.name
        : target.name;
    const symbol = name && this.symbol(name);
    const callers = symbol && this.callers.get(symbol);
    if (!callers) return undefined;
    return (
      this.choose(target, callers).arguments[
        target.parameters.indexOf(parameter)
      ] ?? parameter.initializer
    );
  }

  /** The members of an object that is written out where it is declared. */
  private members(node: ts.Expression): ts.PropertyAssignment[] | null {
    let object = unwrapped(node);
    if (ts.isIdentifier(object)) {
      const declaration = this.symbol(object)?.valueDeclaration;
      if (
        declaration &&
        ts.isVariableDeclaration(declaration) &&
        declaration.initializer
      )
        object = unwrapped(declaration.initializer);
    }
    return ts.isObjectLiteralExpression(object)
      ? object.properties.filter(ts.isPropertyAssignment)
      : null;
  }

  private call(call: ts.CallExpression, scope: Scope): string {
    const callee = call.expression;
    if (ts.isPropertyAccessExpression(callee)) {
      if (callee.name.text === "join") return this.join(call, callee, scope);
      if (callee.name.text !== "replaceAll") throw new Unknown();
      return this.text(callee.expression, scope).replaceAll(
        this.text(call.arguments[0], scope),
        this.text(call.arguments[1], scope),
      );
    }
    const declaration = this.symbol(callee)?.valueDeclaration;
    const target =
      declaration && ts.isVariableDeclaration(declaration)
        ? declaration.initializer
        : declaration;
    if (
      !target ||
      !(ts.isFunctionDeclaration(target) || ts.isArrowFunction(target)) ||
      !target.body
    )
      throw new Unknown();
    const inner = new Map(scope);
    target.parameters.forEach((parameter, index) => {
      const value = call.arguments[index] ?? parameter.initializer;
      const symbol = this.symbol(parameter.name);
      if (symbol && value) inner.set(symbol, { value, scope });
    });
    if (!ts.isBlock(target.body)) return this.text(target.body, inner);
    const results: ts.Expression[] = [];
    visit(target.body, (node) => {
      if (ts.isReturnStatement(node) && node.expression)
        results.push(node.expression);
    });
    return this.text(this.choose(target, results), inner);
  }

  /** `list.map((entry) => text).join(separator)`. */
  private join(
    call: ts.CallExpression,
    callee: ts.PropertyAccessExpression,
    scope: Scope,
  ): string {
    const map = callee.expression;
    if (
      !ts.isCallExpression(map) ||
      !ts.isPropertyAccessExpression(map.expression) ||
      map.expression.name.text !== "map"
    )
      throw new Unknown();
    const write = map.arguments[0];
    if (!ts.isArrowFunction(write) || ts.isBlock(write.body))
      throw new Unknown();
    const body = write.body;
    const entry = write.parameters[0] && this.symbol(write.parameters[0].name);
    const entries = this.checker.getIndexTypeOfType(
      this.checker.getTypeAtLocation(map.expression.expression),
      ts.IndexKind.Number,
    );
    // A list whose entries are not known by name, such as the values behind
    // placeholders, stands in the text with one entry.
    const names = entry && entries ? literals(entries) : [];
    if (!entry || !names.length) return this.text(body, scope);
    return names
      .map((text) => this.text(body, new Map(scope).set(entry, { text })))
      .join(this.text(call.arguments[0], scope));
  }
}

/** An expression without the parentheses and type assertions around it. */
function unwrapped(expression: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isNonNullExpression(expression)
    ? unwrapped(expression.expression)
    : expression;
}

function visit(node: ts.Node, see: (node: ts.Node) => void) {
  see(node);
  ts.forEachChild(node, (child) => visit(child, see));
}

/** The members of a union of string literals. */
function literals(type: ts.Type): string[] {
  const types = type.isUnion() ? type.types : [type];
  return types.every((member) => member.isStringLiteral())
    ? types.map((member) => (member as ts.StringLiteralType).value)
    : [];
}

export function readWebsiteStatements(root = resolve(".")) {
  const paths = [join(root, "src"), join(root, "scripts")].flatMap(sourceFiles);
  const scanned = new Set(paths);
  const program = createProgram(root, paths);
  const checker = program.getTypeChecker();
  const files = [...program.getSourceFiles()].filter(({ fileName }) =>
    scanned.has(fileName),
  );
  const callers = new Map<ts.Symbol, ts.CallExpression[]>();
  const reader = new TextReader(checker, callers);
  for (const file of files)
    visit(file, (node) => {
      if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression))
        return;
      const symbol = reader.symbol(node.expression);
      if (symbol) callers.set(symbol, [...(callers.get(symbol) ?? []), node]);
    });
  const statements: WebsiteStatement[] = [];
  const written: { at: string; node: ts.Node }[] = [];

  /** The call that prepared the statement that `node` stands for. */
  const prepared = (node: ts.Expression): ts.CallExpression | null => {
    if (ts.isCallExpression(node)) return sqlArgument(node) ? node : null;
    if (!ts.isIdentifier(node)) return null;
    const declaration = reader.symbol(node)?.valueDeclaration;
    return declaration &&
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer
      ? prepared(declaration.initializer)
      : null;
  };

  function sqlArgument(call: ts.CallExpression): ts.Expression | null {
    const parameters =
      checker.getResolvedSignature(call)?.getParameters() ?? [];
    const index = parameters.findIndex(
      ({ name }) =>
        name === "sql" || (name === "source" && calls(call, "prepare")),
    );
    return call.arguments[index] ?? null;
  }

  /** Whether a function only hands on the SQL that its caller wrote. */
  function handsOn(argument: ts.Expression): boolean {
    if (!ts.isIdentifier(argument) || argument.text !== "sql") return false;
    const declaration = reader.symbol(argument)?.valueDeclaration;
    return Boolean(declaration && ts.isParameter(declaration));
  }

  const reads = new Map<ts.CallExpression, ts.Type[]>();
  const declareRow = (call: ts.CallExpression, type: ts.Type) => {
    const row = rowType(checker, type);
    if (row) reads.set(call, [...(reads.get(call) ?? []), row]);
  };

  const found: { call: ts.CallExpression; argument: ts.Expression }[] = [];
  for (const file of files) {
    const position = (node: ts.Node) =>
      `${relative(root, file.fileName).replace(SVELTE_SCRIPT, "")}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
    visit(file, (node) => {
      if (
        (ts.isStringLiteralLike(node) && SQL_START.test(node.text)) ||
        (ts.isTemplateExpression(node) && SQL_START.test(node.head.text))
      )
        written.push({ at: position(node), node });
      if (!ts.isCallExpression(node)) return;
      const argument = sqlArgument(node);
      if (argument) {
        if (!handsOn(argument)) found.push({ call: node, argument });
        if (!calls(node, "prepare"))
          declareRow(node, declaredType(checker, node));
      } else if (["get", "all", "iterate"].some((name) => calls(node, name))) {
        const statement = prepared(
          (node.expression as ts.PropertyAccessExpression).expression,
        );
        if (statement) declareRow(statement, declaredType(checker, node));
      }
    });
  }

  const browser = browserFiles(files, checker);
  for (const { call, argument } of found) {
    const file = call.getSourceFile();
    const name = relative(root, file.fileName).replace(SVELTE_SCRIPT, "");
    const rows = reads.get(call);
    statements.push({
      at: `${name}:${file.getLineAndCharacterOfPosition(call.getStart()).line + 1}`,
      owner: `${name} ${ownerName(call)}`,
      inBrowser: browser.has(file),
      texts: reader.texts(argument),
      fields: rows?.flatMap((row) => rowFields(checker, row, call)) ?? null,
    });
  }
  return {
    statements,
    /** SQL in the source that no statement uses, so nothing checks it. */
    unused: written
      .filter(({ node }) => !reader.read.has(node))
      .map(({ at }) => at),
  };
}

function calls(call: ts.CallExpression, name: string): boolean {
  return (
    ts.isPropertyAccessExpression(call.expression) &&
    call.expression.name.text === name
  );
}

/** The outermost function or constant around a statement. */
function ownerName(node: ts.Node): string {
  let owner = "module";
  for (let at = node.parent; at; at = at.parent)
    if (
      (ts.isFunctionDeclaration(at) || ts.isVariableDeclaration(at)) &&
      at.name
    )
      owner = at.name.getText();
  return owner;
}

/** The type that a call's result is cast to, or else its own. */
function declaredType(
  checker: ts.TypeChecker,
  call: ts.CallExpression,
): ts.Type {
  let outer: ts.Node = call;
  while (
    ts.isParenthesizedExpression(outer.parent) ||
    ts.isNonNullExpression(outer.parent) ||
    ts.isAwaitExpression(outer.parent)
  )
    outer = outer.parent;
  return ts.isAsExpression(outer.parent)
    ? checker.getTypeFromTypeNode(outer.parent.type)
    : checker.getTypeAtLocation(call);
}

/** The row in `Promise<Row[]>`, `Row[]` or `Row | undefined`. */
function rowType(checker: ts.TypeChecker, type: ts.Type): ts.Type | null {
  const row = checker.getNonNullableType(checker.getAwaitedType(type) ?? type);
  const element = checker.getIndexTypeOfType(row, ts.IndexKind.Number);
  if (element) return rowType(checker, element);
  return row.flags & ts.TypeFlags.Object &&
    !checker.getIndexTypeOfType(row, ts.IndexKind.String)
    ? row
    : row.isIntersection()
      ? row
      : null;
}

function rowFields(
  checker: ts.TypeChecker,
  row: ts.Type,
  at: ts.Node,
): RowField[] {
  return checker.getPropertiesOfType(row).map((property) => {
    const type = checker.getTypeOfSymbolAtLocation(property, at);
    return {
      name: property.name,
      optional: Boolean(property.flags & ts.SymbolFlags.Optional),
      storage: storageOf(checker.getNonNullableType(type)),
      declared: checker.typeToString(type),
    };
  });
}

function storageOf(type: ts.Type): RowField["storage"] {
  const kinds = new Set(
    (type.isUnion() ? type.types : [type]).map(({ flags }) =>
      flags & ts.TypeFlags.StringLike
        ? "text"
        : flags & ts.TypeFlags.NumberLike
          ? "number"
          : flags &
              (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never)
            ? "any"
            : "impossible",
    ),
  );
  if (kinds.has("impossible")) return "impossible";
  return kinds.size === 1 ? [...kinds][0] : "any";
}

/**
 * The files that can run a statement in the browser: the importers of
 * `lib/db.ts` and everything they import. Type imports do not run.
 */
function browserFiles(
  files: readonly ts.SourceFile[],
  checker: ts.TypeChecker,
): Set<ts.SourceFile> {
  const importsOf = (file: ts.SourceFile) => {
    const targets: ts.SourceFile[] = [];
    visit(file, (node) => {
      const specifier =
        (ts.isImportDeclaration(node) &&
          node.importClause?.phaseModifier !== ts.SyntaxKind.TypeKeyword) ||
        (ts.isExportDeclaration(node) && !node.isTypeOnly)
          ? node.moduleSpecifier
          : ts.isCallExpression(node) &&
              node.expression.kind === ts.SyntaxKind.ImportKeyword
            ? node.arguments[0]
            : undefined;
      const target =
        specifier && checker.getSymbolAtLocation(specifier)?.valueDeclaration;
      if (target && ts.isSourceFile(target)) targets.push(target);
    });
    return targets;
  };
  const imports = new Map(files.map((file) => [file, importsOf(file)]));
  const reached = new Set(
    files.filter((file) =>
      imports
        .get(file)!
        .some(({ fileName }) => fileName.endsWith("/src/lib/db.ts")),
    ),
  );
  for (const file of reached)
    for (const target of imports.get(file) ?? []) reached.add(target);
  return reached;
}

const STORAGE = {
  TEXT: "text",
  INTEGER: "number",
  REAL: "number",
  BOOLEAN: "number",
};

/** What is wrong with one text of a statement, on a database with this schema. */
export function statementProblems(
  db: Database.Database,
  text: string,
  fields: RowField[] | null,
): string[] {
  let statement: Database.Statement;
  try {
    statement = db.prepare(text);
  } catch (error) {
    return [(error as Error).message];
  }
  if (!statement.reader || !fields) return [];
  const columns = new Map(
    statement.columns().map((column) => [column.name, column]),
  );
  return fields.flatMap((field) => {
    const column = columns.get(field.name);
    if (!column) return field.optional ? [] : [`does not select ${field.name}`];
    if (field.storage === "impossible")
      return [
        `declares ${field.name} as ${field.declared}, which SQLite never returns`,
      ];
    const stored = STORAGE[column.type as keyof typeof STORAGE];
    return stored && field.storage !== "any" && field.storage !== stored
      ? [
          `declares ${field.name} as ${field.declared}, but the column is ${column.type}`,
        ]
      : [];
  });
}
