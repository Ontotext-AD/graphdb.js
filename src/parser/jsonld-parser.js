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
      const transformed = this._convertTripleTerms(quadOrTriple);
      callback(null, transformed);
    } catch (error) {
      callback(error);
    }
  }

  /**
   * Convert triple terms encoded as Base64 IRIs to actual Quad objects.
   * @param {Quad} inputQuad
   * @return {Quad}
   * @private
   */
  _convertTripleTerms(inputQuad) {
    if (!inputQuad || !inputQuad.object) {
      return inputQuad;
    }

    let object = inputQuad.object;
    if (object.termType === 'NamedNode') {
      const tripleQuad = TermConverter.decodeTripleTerm(object.value, this.blankNodePrefix);
      if (tripleQuad) {
        object = tripleQuad;
      }
    }

    // Blank nodes outside triple terms get the same prefix as the ones inside
    // them, so that one label always denotes one blank node in the document.
    return quad(this._scopeBlankNode(inputQuad.subject), inputQuad.predicate,
      this._scopeBlankNode(object), this._scopeBlankNode(inputQuad.graph));
  }

  /**
   * @param {Term} term
   * @return {Term} the term with its blank node label prefixed, other terms
   * unchanged
   * @private
   */
  _scopeBlankNode(term) {
    if (term && term.termType === 'BlankNode') {
      return DataFactory.blankNode(this.blankNodePrefix + term.value);
    }
    return term;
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
