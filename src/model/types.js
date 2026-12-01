/**
 * Data types from the XSD schema.
 *
 * @readonly
 * @enum {string}
 *
 * @author Mihail Radkov
 */
const XSD = {
  INTEGER: 'xsd:integer',
  DECIMAL: 'xsd:decimal',
  STRING: 'xsd:string',
  BOOLEAN: 'xsd:boolean'
};

/**
 * Data types from the RDF 1.2 schema.
 *
 * <code>LANG_STRING</code> requires a language and <code>DIR_LANG_STRING</code>
 * requires a language and a base direction.
 *
 * @readonly
 * @enum {string}
 */
const RDF = {
  LANG_STRING: 'rdf:langString',
  DIR_LANG_STRING: 'rdf:dirLangString'
};

module.exports = {XSD, RDF};
