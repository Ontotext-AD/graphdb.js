const ContentParser = require('../parser/content-parser');
const RDFMimeType = require('../http/rdf-mime-type');
const JsonLdParser = require('jsonld-streaming-parser').JsonLdParser;
const {Transform} = require('stream');
const TermConverter = require('../model/term-converter');
const N3 = require('n3');
const {DataFactory} = N3;
const {quad} = DataFactory;

let blankNodeScopes = 0;

/**
 * Transform stream that converts encoded triple terms to Quad objects.
 * Triple terms may be nested, so the conversion is applied recursively.
 * Malformed encoded triple terms fail the stream instead of passing through.
 * @class
 * @private
 */
class TripleTermTransform extends Transform {
  /**
   * @param {string} blankNodePrefix prefix for the blank node labels of the
   * triple terms, see {@link TermConverter#parseTripleTerm}
   * @constructor
   */
  constructor(blankNodePrefix) {
    super({objectMode: true});
    this.blankNodePrefix = blankNodePrefix;
  }

  /**
   * @param {Quad} quadOrTriple
   * @param {string} encoding
   * @param {Function} callback
   * @private
   */
  _transform(quadOrTriple, encoding, callback) {
    try {
      const transformed = this._convertQuad(quadOrTriple);
      callback(null, transformed);
    } catch (error) {
      callback(error);
    }
  }

  /**
   * Convert the object of a quad, if it is an encoded triple term.
   * RDF 1.2 allows triple terms only in the object position, so the subject
   * is never converted.
   * @param {Quad} inputQuad
   * @return {Quad}
   * @private
   */
  _convertQuad(inputQuad) {
    if (!inputQuad) {
      return inputQuad;
    }
    const object = this._convertTerm(inputQuad.object);
    if (object === inputQuad.object) {
      return inputQuad;
    }
    return quad(inputQuad.subject, inputQuad.predicate, object, inputQuad.graph);
  }

  /**
   * Convert a term to a Quad if it is an encoded triple term IRI.
   * Any other term is returned unchanged.
   * @param {Term} term
   * @return {Term}
   * @private
   */
  _convertTerm(term) {
    if (!term || term.termType !== 'NamedNode') {
      return term;
    }
    const decoded = TermConverter.fromBase64TripleTerm(term.value);
    if (decoded === term.value) {
      return term;
    }
    return this._parseTripleTerm(decoded, term.value);
  }

  /**
   * Parse a decoded triple term string to a Quad object.
   * @param {string} tripleStr the decoded triple term, e.g. <<( s p o )>>
   * @param {string} encoded the encoded IRI, used for error messages
   * @return {Quad}
   * @throws {Error} if the triple term is malformed
   * @private
   */
  _parseTripleTerm(tripleStr, encoded) {
    if (!tripleStr.startsWith('<<(') || !tripleStr.endsWith(')>>')) {
      throw new Error(`Malformed encoded triple term: ${encoded}`);
    }
    const content = tripleStr.slice(3, -3);

    let quads;
    try {
      quads = new N3.Parser().parse(`${content} .`);
    } catch (error) {
      throw new Error(`Malformed encoded triple term: ${encoded} (${error.message})`);
    }
    if (quads.length !== 1) {
      throw new Error(`Malformed encoded triple term: ${encoded}`);
    }
    return this._convertQuad(quads[0]);
  }
}

/**
 * Parse jsonld data to triple/quads
 *
 * @class
 * @author Mihail Radkov
 * @author Svilen Velikov
 */
class JsonLDParser extends ContentParser {
  /**
   * @param {Object} config is an object containing the parser configuration.
   */
  constructor(config) {
    super(config);

    this.parser = new JsonLdParser(this.config);
  }

  /**
   * @inheritDoc
   */
  parse(content, config) {
    const stream = this.parser.import(content);
    // Each parsed document gets its own blank node scope, so that the same
    // label in its triple terms maps to the same blank node.
    const transform = new TripleTermTransform(`triple${++blankNodeScopes}_`);
    stream.on('error', (error) => transform.destroy(error));
    return stream.pipe(transform);
  }

  /**
   * @inheritDoc
   */
  getSupportedType() {
    return RDFMimeType.JSON_LD;
  }

  /**
   * @inheritDoc
   */
  isStreaming() {
    return true;
  }
}

module.exports = JsonLDParser;
