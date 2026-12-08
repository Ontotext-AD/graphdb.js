const HttpClient = require('http/http-client');
const RDFRepositoryClient = require('repository/rdf-repository-client');
const RepositoryClientConfig = require('repository/repository-client-config');
const GetQueryPayload = require('query/get-query-payload');
const QueryLanguage = require('query/query-language');
const QueryType = require('query/query-type');
const RDFMimeType = require('http/rdf-mime-type');
const {ObjectReadableMock} = require('stream-mock');
const {Readable} = require('stream');
const SparqlJsonResultParser = require('parser/sparql-json-result-parser');
const SparqlXmlResultParser = require('parser/sparql-xml-result-parser');
const DataFactory = require('n3').DataFactory;
const namedNode = DataFactory.namedNode;
const HttpRequestBuilder = require('http/http-request-builder');
const GetStatementsPayload = require('repository/get-statements-payload');
const TurtleParser = require('parser/turtle-parser');
const TriGParser = require('parser/trig-parser');
const N3Parser = require('parser/n3-parser');
const NTriplesParser = require('parser/n-triples-parser');
const NQuadsParser = require('parser/n-quads-parser');

const httpClientStub = require('../http/http-client.stub');

import data from './data/sparql-query-result';

jest.mock('http/http-client');

describe('RDFRepositoryClient - query', () => {
  let config;
  let repository;
  let httpRequest;

  beforeEach(() => {
    HttpClient.mockImplementation(() => httpClientStub());
    config = new RepositoryClientConfig('http://host')
      .setEndpoints(['http://host/repositories/repo1'])
      .setReadTimeout(1000)
      .setWriteTimeout(1000);
    repository = new RDFRepositoryClient(config);
    httpRequest = repository.httpClients[0].request;
  });

  describe('should execute query and stream the result', () => {
    let source;
    let reader;
    let expected;
    let expectedIt;

    beforeEach(() => {
      source = streamSource();
      reader = new ObjectReadableMock(source);
      expected = expectedStream();
      expectedIt = expected[Symbol.iterator]();
      httpRequest.mockResolvedValue({
        data: reader
      });
    });

    test('from SELECT query', (done) => {
      const payload = new GetQueryPayload()
        .setQuery('select * where {?s ?p ?o}')
        .setQueryType(QueryType.SELECT)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_JSON)
        .setLimit(100);

      repository.query(payload).then((stream) => {
        stream.on('data', (chunk) => {
          expect(chunk).toEqual(expectedIt.next().value);
        });
        stream.on('end', done);
      });
    });

    test('from DESCRIBE query', (done) => {
      const payload = new GetQueryPayload()
        .setQuery('PREFIX books: <http://www.example/book/> DESCRIBE books:book6')
        .setQueryType(QueryType.DESCRIBE)
        .setResponseType(RDFMimeType.RDF_XML)
        .setLimit(100);

      repository.query(payload).then((stream) => {
        stream.on('data', (chunk) => {
          expect(chunk).toEqual(expectedIt.next().value);
        });
        stream.on('end', done);
      });
    });

    test('from CONSTRUCT query', (done) => {
      const payload = new GetQueryPayload()
        .setQuery('PREFIX books: <http://www.example/book/> DESCRIBE books:book6')
        .setQueryType(QueryType.CONSTRUCT)
        .setResponseType(RDFMimeType.RDF_XML)
        .setLimit(100);

      repository.query(payload).then((stream) => {
        stream.on('data', (chunk) => {
          expect(chunk).toEqual(expectedIt.next().value);
        });
        stream.on('end', done);
      });
    });

    test('from ASK query', (done) => {
      const payload = new GetQueryPayload()
        .setQuery('ask {?s ?p ?o}')
        .setQueryType(QueryType.ASK)
        .setResponseType(RDFMimeType.BOOLEAN_RESULT)
        .setLimit(100);

      const booleanReader = new ObjectReadableMock(['true']);
      httpRequest.mockResolvedValueOnce({
        data: booleanReader
      });

      repository.query(payload).then((result) => {
        expect(result).toBe(true);
        done();
      });
    });
  });

  describe('should execute query and stream parsed to objects', () => {
    test('xml result', (done) => {
      const source = [data.select.xml];
      const reader = new ObjectReadableMock(source);
      const expected = expectedParsedStream();
      const expectedIt = expected[Symbol.iterator]();
      httpRequest.mockResolvedValue({
        data: reader
      });

      const payload = new GetQueryPayload()
        .setQuery('select * where {?s ?p ?o}')
        .setQueryType(QueryType.SELECT)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_XML)
        .setLimit(100);

      repository.registerParser(new SparqlXmlResultParser());

      repository.query(payload).then((stream) => {
        stream.on('data', (bindings) => {
          expect(bindings).toEqual(expectedIt.next().value);
        });
        stream.on('end', done);
      });
    });

    test('xml boolean result', (done) => {
      const source = [data.ask.xml];
      const reader = new ObjectReadableMock(source);
      httpRequest.mockResolvedValue({
        data: reader
      });

      const payload = new GetQueryPayload()
        .setQuery('ask {?s ?p ?o}')
        .setQueryType(QueryType.ASK)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_XML)
        .setLimit(100);

      repository.registerParser(new SparqlXmlResultParser());

      repository.query(payload).then((data) => {
        expect(data).toEqual(true);
        done();
      });
    });

    test('json result', (done) => {
      const source = [data.select.json];
      const reader = new ObjectReadableMock(source);
      const expected = expectedParsedStream();
      const expectedIt = expected[Symbol.iterator]();
      httpRequest.mockResolvedValue({
        data: reader
      });

      const payload = new GetQueryPayload()
        .setQuery('select * where {?s ?p ?o}')
        .setQueryType(QueryType.SELECT)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_JSON)
        .setLimit(100);

      repository.registerParser(new SparqlJsonResultParser());

      repository.query(payload).then((stream) => {
        stream.on('data', (bindings) => {
          expect(bindings).toEqual(expectedIt.next().value);
        });
        stream.on('end', done);
      });
    });

    test('json boolean result', (done) => {
      const source = [data.ask.json];
      const reader = new ObjectReadableMock(source);
      httpRequest.mockResolvedValue({
        data: reader
      });

      const payload = new GetQueryPayload()
        .setQuery('ask {?s ?p ?o}')
        .setQueryType(QueryType.ASK)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_JSON);

      repository.registerParser(new SparqlJsonResultParser());

      repository.query(payload).then((data) => {
        expect(data).toEqual(false);
        done();
      });
    });
  });

  test('should make a POST request with proper parameters and headers', () => {
    const payload = new GetQueryPayload()
      .setQuery('select * where {?s ?p ?o}')
      .setQueryType(QueryType.SELECT)
      .setResponseType(RDFMimeType.SPARQL_RESULTS_JSON)
      .setQueryLn(QueryLanguage.SPARQL)
      .setInference(true)
      .setDistinct(true)
      .setLimit(100)
      .setOffset(0)
      .setTimeout(5);

    const expectedData = 'queryLn=sparql&infer=true&distinct=true&limit=100&offset=0&timeout=5&' +
        'query=select%20*%20where%20%7B%3Fs%20%3Fp%20%3Fo%7D';
    const expectedRequestConfig = HttpRequestBuilder.httpPost('')
      .setData(expectedData)
      .setHeaders({
        'Accept': 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded'
      })
      .setResponseType('stream');

    return repository.query(payload).then(() => {
      expect(httpRequest).toHaveBeenCalledTimes(1);
      expect(httpRequest).toHaveBeenCalledWith(expectedRequestConfig);
    });
  });

  describe('should parse CONSTRUCT and DESCRIBE results with non-streaming parsers', () => {
    const TRIPLE = '<http://ex/s> <http://ex/p> <http://ex/o> .';
    const parsers = [
      ['TurtleParser', () => new TurtleParser(), RDFMimeType.TURTLE],
      ['TriGParser', () => new TriGParser(), RDFMimeType.TRIG],
      ['N3Parser', () => new N3Parser(), RDFMimeType.N3],
      ['NTriplesParser', () => new NTriplesParser(), RDFMimeType.N_TRIPLES],
      ['NQuadsParser', () => new NQuadsParser(), RDFMimeType.N_QUADS]
    ];

    test.each(parsers)('should resolve parsed quads with %s registered',
      (name, createParser, responseType) => {
        repository.registerParser(createParser());
        httpRequest.mockResolvedValueOnce({
          data: new ObjectReadableMock([TRIPLE])
        });

        return repository.query(constructPayload(responseType))
          .then((quads) => {
            expect(quads).toHaveLength(1);
            expect(quads[0].subject.value).toEqual('http://ex/s');
            expect(quads[0].predicate.value).toEqual('http://ex/p');
            expect(quads[0].object.value).toEqual('http://ex/o');
          });
      });

    test('should read stream chunks as bytes so multi-byte characters ' +
      'split across chunks are decoded', () => {
      const turtle = '<http://ex/s> <http://ex/p> "ü" .';
      const bytes = Buffer.from(turtle, 'utf8');
      const split = bytes.indexOf(0xc3) + 1; // between the two bytes of "ü"
      repository.registerParser(new TurtleParser());
      httpRequest.mockResolvedValueOnce({
        data: new ObjectReadableMock([bytes.subarray(0, split),
          bytes.subarray(split)])
      });

      return repository.query(constructPayload(RDFMimeType.TURTLE))
        .then((quads) => {
          expect(quads[0].object.value).toEqual('ü');
        });
    });

    test('should reject instead of hanging when the response stream ' +
      'closes before it ends', () => {
      const stream = new Readable({read() {}});
      httpRequest.mockResolvedValueOnce({data: stream});
      repository.registerParser(new TurtleParser());

      const result = repository.query(constructPayload(RDFMimeType.TURTLE));
      // Destroy after the client has attached its listeners
      setTimeout(() => {
        stream.push('<http://ex/s> <http://ex/p> <http://ex/o> .');
        stream.destroy();
      }, 0);

      return expect(result).rejects.toThrow('closed before it ended');
    });

    test('should read Uint8Array chunks as bytes, not as their ' +
      'comma-separated numbers', () => {
      const turtle = '<http://ex/s> <http://ex/p> "ü" .';
      const bytes = new Uint8Array(Buffer.from(turtle, 'utf8'));
      repository.registerParser(new TurtleParser());
      httpRequest.mockResolvedValueOnce({
        data: new ObjectReadableMock([bytes])
      });

      return repository.query(constructPayload(RDFMimeType.TURTLE))
        .then((quads) => {
          expect(quads[0].object.value).toEqual('ü');
        });
    });

    test('should keep RDF 1.2 triple terms as Quad objects', () => {
      repository.registerParser(new TurtleParser());
      httpRequest.mockResolvedValueOnce({
        data: new ObjectReadableMock([
          '<http://ex/s> <http://ex/p> <<( <http://ex/a> <http://ex/b> ' +
          '<http://ex/c> )>> .'
        ])
      });

      return repository.query(constructPayload(RDFMimeType.TURTLE))
        .then((quads) => {
          expect(quads[0].object.termType).toEqual('Quad');
          expect(quads[0].object.subject.value).toEqual('http://ex/a');
        });
    });

    test('should still parse get() results with the same parsers', () => {
      repository.registerParser(new TurtleParser());
      httpRequest.mockResolvedValueOnce({data: TRIPLE});

      return repository.get(new GetStatementsPayload()
        .setResponseType(RDFMimeType.TURTLE))
        .then((quads) => {
          expect(quads).toHaveLength(1);
          expect(quads[0].object.value).toEqual('http://ex/o');
        });
    });

    function constructPayload(responseType) {
      return new GetQueryPayload()
        .setQuery('CONSTRUCT {?s ?p ?o} WHERE {?s ?p ?o}')
        .setQueryType(QueryType.CONSTRUCT)
        .setResponseType(responseType);
    }
  });

  describe('on payload misconfiguration', () => {
    test('should throw error if responseType is not properly configured for ' +
      'CONSTRUCT query', () => {
      const payload = new GetQueryPayload()
        .setQuery('select * where {?s ?p ?o}')
        .setQueryType(QueryType.SELECT)
        .setResponseType(RDFMimeType.RDF_XML);

      return expect(() => repository.query(payload)).toThrow(Error);
    });

    test('should throw error if responseType is not properly configured for ' +
      'DESCRIBE query', () => {
      const payload = new GetQueryPayload()
        .setQuery('PREFIX books: <http://www.example/book/> DESCRIBE books:book6')
        .setQueryType(QueryType.DESCRIBE)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_JSON);

      return expect(() => repository.query(payload)).toThrow(Error);
    });

    test('should throw error if responseType is not properly configured for ' +
      'CONSTRUCT query', () => {
      const payload = new GetQueryPayload()
        .setQuery('construct {?s ?p ?o} where {?s ?p ?o}')
        .setQueryType(QueryType.CONSTRUCT)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_JSON);

      return expect(() => repository.query(payload)).toThrow(Error);
    });

    test('should throw error if responseType is not properly configured for ' +
      'ASK query', () => {
      const payload = new GetQueryPayload()
        .setQuery('ask {?s ?p ?o}')
        .setQueryType(QueryType.ASK)
        .setResponseType(RDFMimeType.BINARY_RDF);

      return expect(() => repository.query(payload)).toThrow(Error);
    });

    test('should throw error if query is missing and send no request', () => {
      const payload = new GetQueryPayload()
        .setQueryType(QueryType.SELECT)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_JSON);
      expect(() => repository.query(payload)).toThrow(Error('Parameter query is mandatory!'));
      expect(httpRequest).not.toHaveBeenCalled();
    });

    test('should throw error if queryType is missing and send no request', () => {
      const payload = new GetQueryPayload()
        .setQuery('select * where {?s ?p ?o}')
        .setResponseType(RDFMimeType.SPARQL_RESULTS_JSON);
      expect(() => repository.query(payload)).toThrow(Error('Parameter queryType is mandatory!'));
      expect(httpRequest).not.toHaveBeenCalled();
    });

    test('should throw error if responseType is missing and send no request', () => {
      const payload = new GetQueryPayload()
        .setQuery('select * where {?s ?p ?o}')
        .setQueryType(QueryType.SELECT);
      expect(() => repository.query(payload)).toThrow(Error('Parameter responseType is mandatory!'));
      expect(httpRequest).not.toHaveBeenCalled();
    });

    test('should throw error if the RDF-star Turtle type is used for CONSTRUCT and send no request', () => {
      const payload = new GetQueryPayload()
        .setQuery('construct {?s ?p ?o} where {?s ?p ?o}')
        .setQueryType(QueryType.CONSTRUCT)
        .setResponseType(RDFMimeType.TURTLE_STAR);
      expect(() => repository.query(payload))
        .toThrow(/Invalid responseType=application\/x-turtlestar\s+for CONSTRUCT query/);
      expect(httpRequest).not.toHaveBeenCalled();
    });

    test('should throw error if the RDF-star TriG type is used for CONSTRUCT and send no request', () => {
      const payload = new GetQueryPayload()
        .setQuery('construct {?s ?p ?o} where {?s ?p ?o}')
        .setQueryType(QueryType.CONSTRUCT)
        .setResponseType(RDFMimeType.TRIG_STAR);
      expect(() => repository.query(payload))
        .toThrow(/Invalid responseType=application\/x-trigstar\s+for CONSTRUCT query/);
      expect(httpRequest).not.toHaveBeenCalled();
    });

    test('should send a SELECT query with SPARQL TSV results in the Accept header', () => {
      const payload = new GetQueryPayload()
        .setQuery('select * where {?s ?p ?o}')
        .setQueryType(QueryType.SELECT)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_TSV);
      const expectedRequestConfig = HttpRequestBuilder.httpPost('')
        .setData('query=select%20*%20where%20%7B%3Fs%20%3Fp%20%3Fo%7D')
        .setHeaders({
          'Accept': 'text/tab-separated-values',
          'Content-Type': 'application/x-www-form-urlencoded'
        })
        .setResponseType('stream');

      return repository.query(payload).then(() => {
        expect(httpRequest).toHaveBeenCalledTimes(1);
        expect(httpRequest).toHaveBeenCalledWith(expectedRequestConfig);
      });
    });
  });

  describe('on invalid payload settings', () => {
    test.each([
      ['a non-string query', (payload) => payload.setQuery(1)],
      ['an unsupported query language', (payload) => payload.setQueryLn('unsupported')],
      ['a non-boolean distinct', (payload) => payload.setDistinct('yes')],
      ['a non-numeric limit', (payload) => payload.setLimit('123')],
      ['a negative offset', (payload) => payload.setOffset(-1)],
      ['an unsupported query type', (payload) => payload.setQueryType('unsupported')],
      ['an unsupported response type', (payload) => payload.setResponseType('unsupported')],
      ['an unsupported content type', (payload) => payload.setContentType('unsupported')],
      ['the RDF-star JSON results type, which GraphDB 12 no longer supports',
        (payload) => payload.setResponseType('application/x-sparqlstar-results+json')],
      ['the RDF-star TSV results type, which GraphDB 12 no longer supports',
        (payload) => payload.setResponseType('application/x-sparqlstar-results+tsv')]
    ])('should throw error when the payload has %s', (name, configure) => {
      expect(() => configure(new GetQueryPayload())).toThrowError();
    });
  });

  function streamSource() {
    return [
      '<rdf:Description rdf:about="http://www.w3.org/1999/02/22-rdf-syntax-ns#type"><rdf:type rdf:resource="http://www.w3.org/1999/02/22-rdf-syntax-ns#Property"/></rdf:Description>',
      '<rdf:Description rdf:about="http://www.w3.org/2000/01/rdf-schema#subPropertyOf"><rdf:type rdf:resource="http://www.w3.org/1999/02/22-rdf-syntax-ns#Property"/><rdf:type rdf:resource="http://www.w3.org/2002/07/owl#TransitiveProperty"/></rdf:Description>',
      '<rdf:Description rdf:about="http://www.w3.org/2000/01/rdf-schema#domain"><rdf:type rdf:resource="http://www.w3.org/1999/02/22-rdf-syntax-ns#Property"/></rdf:Description>'
    ];
  }

  function expectedStream() {
    return [
      '<rdf:Description rdf:about="http://www.w3.org/1999/02/22-rdf-syntax-ns#type"><rdf:type rdf:resource="http://www.w3.org/1999/02/22-rdf-syntax-ns#Property"/></rdf:Description>',
      '<rdf:Description rdf:about="http://www.w3.org/2000/01/rdf-schema#subPropertyOf"><rdf:type rdf:resource="http://www.w3.org/1999/02/22-rdf-syntax-ns#Property"/><rdf:type rdf:resource="http://www.w3.org/2002/07/owl#TransitiveProperty"/></rdf:Description>',
      '<rdf:Description rdf:about="http://www.w3.org/2000/01/rdf-schema#domain"><rdf:type rdf:resource="http://www.w3.org/1999/02/22-rdf-syntax-ns#Property"/></rdf:Description>'
    ];
  }

  function expectedParsedStream() {
    return [
      {
        p: namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
        s: namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
        o: namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#Property')
      },
      {
        p: namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
        s: namedNode('http://www.w3.org/2000/01/rdf-schema#subPropertyOf'),
        o: namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#Property')
      },
      {
        p: namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
        s: namedNode('http://www.w3.org/2000/01/rdf-schema#subPropertyOf'),
        o: namedNode('http://www.w3.org/2002/07/owl#TransitiveProperty')
      },
      {
        p: namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
        s: namedNode('http://www.w3.org/2000/01/rdf-schema#subClassOf'),
        o: namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#Property')
      }
    ];
  }
});
