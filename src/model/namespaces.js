/**
 * Namespaces of the prefixed data type names, such as <code>xsd:string</code>.
 *
 * @private
 */
const PREFIX_NAMESPACES = {
  'xsd:': 'http://www.w3.org/2001/XMLSchema#',
  'rdf:': 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
};

/**
 * Expands the <code>xsd:</code> and <code>rdf:</code> prefixes of the
 * provided data type to their namespaces. Any other value is returned as is.
 *
 * @private
 * @param {string} dataType the data type to expand
 * @return {string} the data type as a full IRI
 */
function expandPrefix(dataType) {
  const prefix = Object.keys(PREFIX_NAMESPACES)
    .find((candidate) => dataType.startsWith(candidate));
  if (prefix) {
    return PREFIX_NAMESPACES[prefix] + dataType.substring(prefix.length);
  }
  return dataType;
}

module.exports = {PREFIX_NAMESPACES, expandPrefix};
