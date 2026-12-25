import ts from "typescript";

export const parseSource = (path: string, text: string): ts.SourceFile =>
    path.endsWith(".json")
        ? ts.parseJsonText(path, text)
        : ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);

export function unwrap(node: ts.Expression): ts.Expression {
    return ts.isAsExpression(node) ||
        ts.isSatisfiesExpression(node) ||
        ts.isParenthesizedExpression(node)
        ? unwrap(node.expression)
        : node;
}

/** A top-level `const`, or a top-level function declaration. */
export function findVariable(
    source: ts.SourceFile,
    name: string
): ts.Expression | ts.FunctionDeclaration | undefined {
    for (const statement of source.statements) {
        if (
            ts.isFunctionDeclaration(statement) &&
            statement.name?.text === name
        ) {
            return statement;
        }
        if (ts.isVariableStatement(statement)) {
            const found = statement.declarationList.declarations.find(
                (declaration) => declaration.name.getText(source) === name
            );
            if (found?.initializer) {
                return unwrap(found.initializer);
            }
        }
    }
}

export const propertyName = (property: ts.ObjectLiteralElementLike) =>
    property.name && "text" in property.name ? property.name.text : undefined;

export function dig(
    node: ts.Node | undefined,
    path: string[]
): ts.Expression | undefined {
    let current = node as ts.Expression | undefined;
    for (const key of path) {
        if (!(current && ts.isObjectLiteralExpression(current))) {
            return;
        }
        const property = current.properties.find(
            (candidate) => propertyName(candidate) === key
        );
        current =
            property && ts.isPropertyAssignment(property)
                ? unwrap(property.initializer)
                : undefined;
    }
    return current;
}

/** What the function returns, ignoring functions nested inside it. */
export function returnedValue(
    node: ts.Node | undefined
): ts.Expression | undefined {
    if (!(node && ts.isFunctionLike(node) && "body" in node && node.body)) {
        return;
    }
    const body = node.body as ts.ConciseBody;
    if (!ts.isBlock(body)) {
        return unwrap(body);
    }
    const statement = body.statements.find(ts.isReturnStatement);
    return statement?.expression && unwrap(statement.expression);
}

export const insertAt = (text: string, position: number, added: string) =>
    text.slice(0, position) + added + text.slice(position);

/** Appends an item to an object or array literal, with or without trailing comma. */
export function appendTo(
    text: string,
    list: ts.ObjectLiteralExpression | ts.ArrayLiteralExpression,
    item: string
): string {
    const items: ts.NodeArray<ts.Node> = ts.isArrayLiteralExpression(list)
        ? list.elements
        : list.properties;
    const last = items.at(-1);
    return last
        ? insertAt(text, last.end, `,\n${item}`)
        : insertAt(text, list.end - 1, `\n${item},\n`);
}

export function addImport(text: string, statement: string): string {
    const source = parseSource("imports.ts", text);
    const last = source.statements.filter(ts.isImportDeclaration).at(-1);
    return last
        ? insertAt(text, last.end, `\n${statement}`)
        : `${statement}\n${text}`;
}
