const fs = require('fs');
const path = require('path');

// Regex to match namespace and module export structure.
// It captures the namespace and its associated `require` statements.
// The regex will match structures like:
//   http: {
//     ServerClient: require('./server/server-client'),
//     ServerClientConfig: require('./server/server-client-config'),
//     ...
//   }
//
// This regex consists of two capturing groups:
// 1. The first group matches the namespace name (e.g., `http`, `server`).
//    It allows alphanumeric characters and underscores.
// 2. The second group matches the contents of the namespace,
//    including all `require` statements. It captures all lines inside
//    the curly braces `{}` (including module names and their paths).
//
// Example matches:
// "http: {...}" will be captured as:
//   Group 1: "http"
//   Group 2: "ServerClient: require('./server/server-client'), ... "
//
const moduleRegex = /([a-zA-Z0-9_]+): \{([\s\S]+?)},/g;


// Regex to match individual module exports within the namespace.
// It captures the structure of each `require` statement in the form:
//   ServerClient: require(''./server/server-client'')
//
// This regex consists of two capturing groups:
// 1. The first group matches the export name
//    (e.g., `ServerClient`, `HttpClient`).
//    It allows alphanumeric characters and underscores.
// 2. The second group matches the path to the module within
//    the `require()` statement. It matches strings enclosed in either single or
//    double quotes (e.g., `./server/server-client`).
//
// Example matches:
// "ServerClient: require('./server/server-client')" will be captured as:
//   Group 1: "ServerClient"
//   Group 2: "./server/server-client"
//
const requireRegex = /([a-zA-Z0-9_]+): require\(['"](.+?)['"]\)/g;

/**
 * Processes the <code>content</code> to extract and generate
 * TypeScript namespace exports. This function loops through
 * the matched namespaces and their associated module exports.
 *
 * @param {string} content - The string content of the file to be processed.
 * @return {string} - The generated TypeScript namespace export content.
 *
 * Example:
 * Given the following content:
 * ```
 * server: {
 *    ServerClient: require('./server/server-client'),
 *    ServerClientConfig: require('./server/server-client-config'),
 * },
 * ```
 * The output will be:
 * ```
 * export namespace server {
 *   export { ServerClient } from "./server/server-client";
 *   export { ServerClientConfig } from "./server/server-client-config";
 * }
 * ```
 */
function processNamespaces(content) {
  let outputFileContent = '';

  for (const match of content.matchAll(moduleRegex)) {
    const namespace = match[1];
    const moduleContent = match[2];
    outputFileContent += `export namespace ${namespace} {\n`;
    outputFileContent += processExports(moduleContent);
    outputFileContent += '}\n\n';
  }

  return outputFileContent;
}

/**
 * Processes the <code>moduleContent</code> and generates
 * TypeScript export statements. This function loops through
 * the matched require statements inside a namespace.
 *
 * @param {string} moduleContent - The string content inside
 *                                 a namespace to extract exports from.
 * @return {string} - The generated TypeScript export statements.
 *
 * Example:
 * Given the following module content:
 * ```
 * ServerClient: require('./server/server-client'),
 * ServerClientConfig: require('./server/server-client-config'),
 * ```
 * The output will be:
 * ```
 * export { ServerClient } from "./server/server-client";
 * export { ServerClientConfig } from "./server/server-client-config";
 * ```
 */
function processExports(moduleContent) {
  let exportContent = '';

  for (const subMatch of moduleContent.matchAll(requireRegex)) {
    const exportName = subMatch[1];
    const filePath = subMatch[2];
    exportContent += `  export { ${exportName} } from "${filePath}";\n`;
  }
  return exportContent;
}


/**
 * Formats the text of a doc comment as a doc comment with the given indent.
 *
 * @param {string} comment the text between the opening and the closing of the doc comment
 * @param {string} indent the indent of the declaration the doc comment belongs to
 * @return {string} the doc comment
 */
function toJsDoc(comment, indent) {
  const lines = comment.split('\n')
    .map((line) => line.trim().replace(/^\*\s?/, ''))
    .filter((line) => line.length > 0);
  return [`${indent}/**`, ...lines.map((line) => `${indent} * ${line}`), `${indent} */`].join('\n');
}

/**
 * Copies the <code>@deprecated</code> notes of the members of an object literal to the declaration tsc generated for
 * it. tsc does not copy the doc comments of object literal members, so without this step a deprecated member would
 * lose its note.
 *
 * @param {string} sourcePath the JavaScript file that defines the object literal
 * @param {string} declarationPath the declaration file generated for that file
 */
function addDeprecatedMembers(sourcePath, declarationPath) {
  const source = fs.readFileSync(sourcePath, 'utf8');
  let declaration = fs.readFileSync(declarationPath, 'utf8');

  // A doc comment without a nested comment end, followed by the name of the member it documents
  const memberRegex = /\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*(\w+):/g;
  for (const match of source.matchAll(memberRegex)) {
    const [, comment, name] = match;
    if (comment.includes('@deprecated')) {
      const declarationRegex = new RegExp(`^(\\s*)(let ${name}: )`, 'm');
      declaration = declaration.replace(declarationRegex,
        (line, indent, rest) => `${toJsDoc(comment, indent)}\n${indent}${rest}`);
    }
  }

  fs.writeFileSync(declarationPath, declaration, 'utf8');
}

const filePath = path.join(__dirname, '../src/index.js');
const content = fs.readFileSync(filePath, 'utf8');
const outputFile = path.join(__dirname, '../lib/index.d.ts');

fs.writeFileSync(outputFile, processNamespaces(content), 'utf8');

// The members of RDFMimeType are declared by tsc, which runs before this script
addDeprecatedMembers(
  path.join(__dirname, '../src/http/rdf-mime-type.js'),
  path.join(__dirname, '../lib/http/rdf-mime-type.d.ts'));

