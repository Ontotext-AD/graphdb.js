const SparqlJsonResultParser = require('parser/sparql-json-result-parser');
const RDFMimeType = require('http/rdf-mime-type');
const QueryType = require('query/query-type');
const testUtils = require('../utils');
const {Readable} = require('stream');

describe('SparqlJsonResultParser', () => {
  test('should create instance of underlying parser and store it as a member', () => {
    expect(new SparqlJsonResultParser().parser).toBeDefined();
  });

  test('should store provided with the constructor configuration', () => {
    let parserInstance = new SparqlJsonResultParser();
    expect(parserInstance.getConfig()).toEqual({});

    parserInstance = new SparqlJsonResultParser({param: true});
    expect(parserInstance.getConfig()).toEqual({param: true});
  });

  test('should return supported type', () => {
    expect(new SparqlJsonResultParser().getSupportedType()).toEqual(RDFMimeType.SPARQL_RESULTS_JSON);
  });

  test('should invoke underlying parser for text stream result parsing', () => {
    const parserInstance = new SparqlJsonResultParser();
    parserInstance.parser.parseJsonResultsStream = jest.fn();
    parserInstance.parse('content', {queryType: QueryType.SELECT});
    expect(parserInstance.parser.parseJsonResultsStream).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.parseJsonResultsStream).toHaveBeenCalledWith('content');
  });

  test('should invoke underlying parser for boolean stream result parsing', () => {
    const parserInstance = new SparqlJsonResultParser();
    parserInstance.parser.parseJsonBooleanStream = jest.fn();
    parserInstance.parse('content', {queryType: QueryType.ASK});
    expect(parserInstance.parser.parseJsonBooleanStream).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.parseJsonBooleanStream).toHaveBeenCalledWith('content');
  });

  test('should be a streaming parser', () => {
    expect(new SparqlJsonResultParser().isStreaming()).toBeTruthy();
  });

  describe('base direction of language literals', () => {
    const {Readable} = require('stream');

    function parseBindings(json) {
      const parserInstance = new SparqlJsonResultParser();
      const stream = parserInstance.parse(Readable.from([JSON.stringify(json)]), {queryType: QueryType.SELECT});
      return new Promise((resolve, reject) => {
        const rows = [];
        stream.on('data', (row) => rows.push(row));
        stream.on('error', reject);
        stream.on('end', () => resolve(rows));
      });
    }

    function sparqlJson(literal) {
      return {
        head: {vars: ['o']},
        results: {bindings: [{o: Object.assign({type: 'literal', value: 'Title'}, literal)}]}
      };
    }

    test('should keep rtl direction when GraphDB returns it with a leading dash pair', () => {
      return parseBindings(sparqlJson({'xml:lang': 'ar', 'its:dir': '--rtl'})).then((rows) => {
        const literal = rows[0].o;
        expect(literal.language).toEqual('ar');
        expect(literal.direction).toEqual('rtl');
      });
    });

    test('should keep rtl direction when returned without dashes', () => {
      return parseBindings(sparqlJson({'xml:lang': 'ar', 'its:dir': 'rtl'})).then((rows) => {
        const literal = rows[0].o;
        expect(literal.direction).toEqual('rtl');
      });
    });

    test('should not add a direction to a language literal without one', () => {
      return parseBindings(sparqlJson({'xml:lang': 'en'})).then((rows) => {
        const literal = rows[0].o;
        expect(literal.language).toEqual('en');
        expect(literal.direction).toEqual('');
      });
    });
  });

  test('should parse a triple term binding to a Quad', () => {
    const results = {
      head: {vars: ['t']},
      results: {
        bindings: [{
          t: {type: 'triple', value: {
            subject: {type: 'uri', value: 'http://ex.org/a'},
            predicate: {type: 'uri', value: 'http://ex.org/b'},
            object: {type: 'literal', value: 'x'}
          }}
        }]
      }
    };

    const stream = new SparqlJsonResultParser().parse(Readable.from([JSON.stringify(results)]),
      {queryType: QueryType.SELECT});
    return testUtils.readObjectsStream(stream).then((bindings) => {
      expect(bindings.length).toEqual(1);
      expect(bindings[0].t.termType).toEqual('Quad');
      expect(bindings[0].t.subject.value).toEqual('http://ex.org/a');
      expect(bindings[0].t.object.value).toEqual('x');
    });
  });
});
