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

  test('should add the RDF version before the other parameters of an RDF format', () => {
    expect(HttpUtils.getAcceptHeader('text/turtle;charset=UTF-8', RdfVersion.RDF_1_1))
      .toEqual('text/turtle;version=1.1;charset=UTF-8');
    expect(HttpUtils.getAcceptHeader('application/ld+json;q=0.9', RdfVersion.RDF_1_2))
      .toEqual('application/ld+json;version=1.2;q=0.9');
  });

  test('should add the RDF version to each RDF format of several media ranges', () => {
    expect(HttpUtils.getAcceptHeader(
      'text/turtle;q=0.9, application/ld+json, application/sparql-results+json;q=0.5',
      RdfVersion.RDF_1_2_BASIC))
      .toEqual('text/turtle;version=1.2-basic;q=0.9, application/ld+json;version=1.2-basic, application/sparql-results+json;q=0.5');
  });

  test('should return an undefined response type unchanged even with an RDF version', () => {
    expect(HttpUtils.getAcceptHeader(undefined, RdfVersion.RDF_1_1)).toBeUndefined();
  });

  test('should not add the RDF version to SPARQL result formats', () => {
    expect(HttpUtils.getAcceptHeader(RDFMimeType.SPARQL_RESULTS_JSON,
      RdfVersion.RDF_1_1)).toEqual('application/sparql-results+json');
    expect(HttpUtils.getAcceptHeader(RDFMimeType.BOOLEAN_RESULT,
      RdfVersion.RDF_1_1)).toEqual('text/boolean');
  });
});
