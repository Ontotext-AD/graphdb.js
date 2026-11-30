const RDFMimeType = require('./rdf-mime-type');

/**
 * RDF serialization formats. Unlike the SPARQL result formats, GraphDB converts
 * these to the requested {@link RdfVersion}.
 *
 * @type {string[]}
 */
const RDF_FORMATS = [
  RDFMimeType.RDF_XML,
  RDFMimeType.N_TRIPLES,
  RDFMimeType.TURTLE,
  RDFMimeType.N3,
  RDFMimeType.N_QUADS,
  RDFMimeType.JSON_LD,
  RDFMimeType.RDF_JSON,
  RDFMimeType.TRIX,
  RDFMimeType.TRIG,
  RDFMimeType.BINARY_RDF,
  RDFMimeType.TURTLE_STAR,
  RDFMimeType.TRIG_STAR
];

module.exports = RDF_FORMATS;
