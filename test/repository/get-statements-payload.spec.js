const GetStatementsPayload = require('repository/get-statements-payload');
const RDFMimeType = require('http/rdf-mime-type');

describe('GetStatementsPayload', () => {
  test('should set responseType=application/rdf+json by default', () => {
    expect(new GetStatementsPayload().get().responseType)
      .toEqual('application/rdf+json');
  });

  test('should populate properties in the underlying payload', () => {
    const payload = new GetStatementsPayload()
      .setResponseType(RDFMimeType.RDF_XML)
      .setSubject('<http://eunis.eea.europa.eu/countries/AZ>')
      .setPredicate('<http://eunis.eea.europa.eu/rdf/schema.rdf#population>')
      .setObject('"7931000"^^http://www.w3.org/2001/XMLSchema#integer')
      .setContext('<http://example.org/graph3>')
      .setInference(true)
      .get();
    expect(payload).toEqual({
      subject: '<http://eunis.eea.europa.eu/countries/AZ>',
      predicate: '<http://eunis.eea.europa.eu/rdf/schema.rdf#population>',
      object: '"7931000"^^http://www.w3.org/2001/XMLSchema#integer',
      context: '<http://example.org/graph3>',
      inference: true,
      responseType: 'application/rdf+xml'
    });
  });

  test('should set the RDF version and throw error for an unsupported one', () => {
    expect(new GetStatementsPayload().setRdfVersion('1.2-basic').getRdfVersion())
      .toEqual('1.2-basic');
    expect(() => new GetStatementsPayload().setRdfVersion('2.0'))
      .toThrow(`RDF version must be one of 1.1,1.2-basic,1.2!`);
  });
});
