const HttpUtils = require('util/http-utils');
const RDFMimeType = require('http/rdf-mime-type');
const RdfVersion = require('http/rdf-version');

describe('HttpUtils.getAcceptHeader', () => {
  test('should return the response type unchanged without an RDF version', () => {
    expect(HttpUtils.getAcceptHeader(RDFMimeType.TURTLE))
      .toEqual('text/turtle');
  });

  test('should add the RDF version to an RDF format', () => {
    expect(HttpUtils.getAcceptHeader(RDFMimeType.TURTLE, RdfVersion.RDF_1_1))
      .toEqual('text/turtle;version=1.1');
  });

  test('should add each RDF version as written in RdfVersion', () => {
    expect(HttpUtils.getAcceptHeader(RDFMimeType.RDF_JSON, RdfVersion.RDF_1_2_BASIC))
      .toEqual('application/rdf+json;version=1.2-basic');
    expect(HttpUtils.getAcceptHeader(RDFMimeType.RDF_JSON, RdfVersion.RDF_1_2))
      .toEqual('application/rdf+json;version=1.2');
  });

  test('should not add the RDF version to SPARQL result formats', () => {
    expect(HttpUtils.getAcceptHeader(RDFMimeType.SPARQL_RESULTS_JSON,
      RdfVersion.RDF_1_1)).toEqual('application/sparql-results+json');
    expect(HttpUtils.getAcceptHeader(RDFMimeType.BOOLEAN_RESULT,
      RdfVersion.RDF_1_1)).toEqual('text/boolean');
  });
});
