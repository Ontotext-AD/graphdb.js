const SparqlXmlResultParser = require('parser/sparql-xml-result-parser');
const RDFMimeType = require('http/rdf-mime-type');
const QueryType = require('query/query-type');
const testUtils = require('../utils');
const {Readable} = require('stream');

describe('SparqlXmlResultParser', () => {
  test('should create instance of underlying parser and store it as a member', () => {
    expect(new SparqlXmlResultParser().parser).toBeDefined();
  });

  test('should store provided with the constructor configuration', () => {
    let parserInstance = new SparqlXmlResultParser();
    expect(parserInstance.getConfig()).toEqual({});

    parserInstance = new SparqlXmlResultParser({param: true});
    expect(parserInstance.getConfig()).toEqual({param: true});
  });

  test('should return supported type', () => {
    expect(new SparqlXmlResultParser().getSupportedType()).toEqual(RDFMimeType.SPARQL_RESULTS_XML);
  });

  test('should invoke underlying parser for test stream result parsing', () => {
    const parserInstance = new SparqlXmlResultParser();
    parserInstance.parser.parseXmlResultsStream = jest.fn();
    parserInstance.parse('content', {queryType: QueryType.SELECT});
    expect(parserInstance.parser.parseXmlResultsStream).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.parseXmlResultsStream).toHaveBeenCalledWith('content');
  });

  test('should invoke underlying parser for boolean stream result parsing', () => {
    const parserInstance = new SparqlXmlResultParser();
    parserInstance.parser.parseXmlBooleanStream = jest.fn();
    parserInstance.parse('content', {queryType: QueryType.ASK});
    expect(parserInstance.parser.parseXmlBooleanStream).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.parseXmlBooleanStream).toHaveBeenCalledWith('content');
  });

  test('should be a streaming parser', () => {
    expect(new SparqlXmlResultParser().isStreaming()).toBeTruthy();
  });

  test('should parse a triple term binding to a Quad', () => {
    const results = '<?xml version="1.0"?>' +
      '<sparql xmlns="http://www.w3.org/2005/sparql-results#"><head><variable name="t"/></head>' +
      '<results><result><binding name="t"><triple>' +
      '<subject><uri>http://ex.org/a</uri></subject>' +
      '<predicate><uri>http://ex.org/b</uri></predicate>' +
      '<object><literal>x</literal></object>' +
      '</triple></binding></result></results></sparql>';

    return testUtils.readObjectsStream(new SparqlXmlResultParser().parse(
        Readable.from([results]), {queryType: QueryType.SELECT})).then((bindings) => {
      expect(bindings.length).toEqual(1);
      expect(bindings[0].t.termType).toEqual('Quad');
      expect(bindings[0].t.subject.value).toEqual('http://ex.org/a');
      expect(bindings[0].t.object.value).toEqual('x');
    });
  });
});
