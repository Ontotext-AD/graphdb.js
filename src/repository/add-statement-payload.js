const StatementPayload = require('../repository/statement-payload');
const {XSD, RDF} = require('../model/types');
const {expandPrefix} = require('../model/namespaces');

const DIRECTIONS = ['ltr', 'rtl'];

// The lists hold full IRIs only. A data type is expanded once in setObjectLiteral, so each type is listed once.

// Language string data types, they are only valid together with a language
const LANG_STRING_TYPES = [RDF.LANG_STRING, RDF.DIR_LANG_STRING].map(expandPrefix);

// Language string data types which also require a base direction
const DIR_LANG_STRING_TYPES = [RDF.DIR_LANG_STRING].map(expandPrefix);

// Data types a language tag can be combined with
const LANGUAGE_COMPATIBLE_TYPES = [XSD.STRING, ...LANG_STRING_TYPES].map(expandPrefix);

const RDF_LANG_STRING = expandPrefix(RDF.LANG_STRING);

/**
 * Normalizes a base direction, so it can be checked before any payload state is changed.
 * @param {string} [direction] the base direction; an empty value means no direction
 * @return {string|undefined} the lower-case direction, or undefined when none is given
 * @throws {Error} if the direction is neither <code>ltr</code> nor <code>rtl</code>
 */
function normalizeDirection(direction) {
  if (direction === undefined || direction === null || direction === '') {
    return undefined;
  }
  const normalized = String(direction).toLowerCase();
  if (!DIRECTIONS.includes(normalized)) {
    throw new Error(`Invalid direction '${direction}', expected one of: ` +
      DIRECTIONS.join(', '));
  }
  return normalized;
}

/**
 * Checks the data type and direction of a language-tagged literal.
 * @param {string} language the language tag
 * @param {string} [type] the data type as given by the caller
 * @param {string} [expandedType] the data type with its prefix expanded
 * @param {string} [direction] the base direction
 * @throws {Error} if the data type cannot take a language or the direction does not fit the data type
 */
function validateLanguageLiteral(language, type, expandedType, direction) {
  if (expandedType && !LANGUAGE_COMPATIBLE_TYPES.includes(expandedType)) {
    throw new Error(`Language '${language}' cannot be combined with ` +
      `data type '${type}'. Only string data types support a language.`);
  }
  if (DIR_LANG_STRING_TYPES.includes(expandedType) && !direction) {
    throw new Error(`Data type '${type}' requires a direction`);
  }
  if (expandedType === RDF_LANG_STRING && direction) {
    throw new Error(`Data type '${type}' cannot have a direction. ` +
      'Use rdf:dirLangString for a language string with a base direction');
  }
}

/**
 * Object builder used for constructing a statement addition payload.
 *
 * @class
 * @author Mihail Radkov
 * @author Svilen Velikov
 */
class AddStatementPayload extends StatementPayload {
  /**
   * Sets the language this statement's object.
   *
   * This makes the statement a literal.
   *
   * @param {string} [language] the object's language
   * @return {AddStatementPayload} the payload for method chaining
   */
  setLanguage(language) {
    this.payload.language = language;
    return this;
  }

  /**
   * Returns the statement object's language.
   *
   * Having a language means it is a literal.
   *
   * @return {string} the language
   */
  getLanguage() {
    return this.payload.language;
  }

  /**
   * Sets the base direction of the statement's object language string, as
   * defined by RDF 1.2 (<code>"Title"@ar--rtl</code>).
   *
   * A direction requires a language, see {@link AddStatementPayload#setLanguage}.
   *
   * @param {string} [direction] the base direction, <code>ltr</code> or
   * <code>rtl</code>
   * @return {AddStatementPayload} the payload for method chaining
   * @throws {Error} if the direction is not <code>ltr</code> or <code>rtl</code>
   */
  setDirection(direction) {
    const normalized = normalizeDirection(direction);
    if (normalized && !this.payload.language) {
      throw new Error('A direction requires a language');
    }
    this.payload.direction = normalized;
    return this;
  }

  /**
   * Returns the statement object's base direction.
   *
   * @return {string} the direction, <code>ltr</code>, <code>rtl</code> or
   * <code>undefined</code> if not set
   */
  getDirection() {
    return this.payload.direction;
  }

  /**
   * Sets the data type this statement's object.
   *
   * This makes the statement a literal. A data type with the
   * <code>xsd:</code> prefix, such as the values of {@link XSD}, is expanded
   * to the XSD namespace when the statement is sent.
   *
   * @param {string} [dataType] the object's data type
   * @return {AddStatementPayload} the payload for method chaining
   */
  setDataType(dataType) {
    this.payload.dataType = dataType;
    return this;
  }

  /**
   * Returns the statement object's data type.
   *
   * Having a data type means it is a literal.
   *
   * @return {string} the data type
   */
  getDataType() {
    return this.payload.dataType;
  }

  /**
   * Sets the statement's object value making it a literal.
   *
   * If the data type is not provided, it will try to autodetect it:
   * <ul>
   *   <li>integer -> xsd:integer</li>
   *   <li>float -> xsd:decimal</li>
   *   <li>boolean -> xsd:boolean</li>
   * </ul>
   * Everything else will be considered as xsd:string.
   *
   * A language can only be combined with a string data type (xsd:string, its
   * full IRI, rdf:langString or rdf:dirLangString). If no data type is
   * provided together with a language, xsd:string is used. rdf:langString and
   * rdf:dirLangString require a language, and rdf:dirLangString also requires a
   * direction. rdf:langString cannot take a direction; use rdf:dirLangString.
   *
   * @param {*} value the statements object value
   * @param {string} [type] the statements object data type
   * @param {string} [language] the statements object language
   * @param {string} [direction] the base direction of the language string,
   * <code>ltr</code> or <code>rtl</code>
   * @return {AddStatementPayload} the payload for method chaining
   * @throws {Error} if a language is combined with a non-string data type, a
   * direction is provided without a language, or a language string data type
   * is used without a language or a direction, or rdf:langString is used with
   * a direction
   */
  setObjectLiteral(value, type, language, direction) {
    if (!language && direction) {
      throw new Error('A direction requires a language');
    }
    // Expanded once, so the checks below see the same IRI whether the type was given prefixed or in full
    const expandedType = type && expandPrefix(type);
    // Checked before the payload changes, so an invalid direction leaves it as it was
    const normalizedDirection = normalizeDirection(direction);
    if (language) {
      validateLanguageLiteral(language, type, expandedType, normalizedDirection);
      this.setLanguage(language);
      this.setDataType(type || XSD.STRING);
      this.setDirection(normalizedDirection);
    } else if (type) {
      if (LANG_STRING_TYPES.includes(expandedType)) {
        throw new Error(`Data type '${type}' requires a language`);
      }
      this.setLanguage(undefined);
      this.setDirection(undefined);
      this.setDataType(type);
    } else {
      this.setLanguage(undefined);
      this.setDirection(undefined);
      this.setDataType(this.detectLiteralType(value));
    }
    this.setObject(value);
    return this;
  }

  /**
   * Autodetect the provided value's data type.
   *
   * @private
   * @param {*} value the value which type will be autodetected
   * @return {string} the detected data type
   */
  detectLiteralType(value) {
    const valueType = typeof value;
    if (valueType === 'number') {
      if (value % 1 === 0) {
        return XSD.INTEGER;
      } else {
        return XSD.DECIMAL;
      }
    } else if (valueType === 'boolean') {
      return XSD.BOOLEAN;
    }
    // Default
    return XSD.STRING;
  }

  /**
   * Returns if this statement payload is for a literal. A literal have
   * data type and/or language.
   *
   * @return {boolean} <code>true</code> if it is a literal payload or
   * <code>false</code> otherwise
   */
  isLiteral() {
    return !!(this.payload.language || this.payload.dataType || this.payload.direction);
  }

  /**
   * Sets the base URI that is used for resolving any relative URIs in the
   * current payload.
   *
   * @param {string} baseURI the base URI
   * @return {AddStatementPayload} the payload for method chaining
   */
  setBaseURI(baseURI) {
    this.payload.baseURI = baseURI;
    return this;
  }

  /**
   * Returns the base URI that is used for resolving any relative URIs.
   *
   * @return {string} the base URI
   */
  getBaseURI() {
    return this.payload.baseURI;
  }
}

module.exports = AddStatementPayload;
