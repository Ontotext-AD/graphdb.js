const BaseRepositoryClient = require('repository/base-repository-client');
const RepositoryClientConfig = require('repository/repository-client-config');
const ContentParser = require('parser/content-parser');
const JsonLDParser = require('parser/jsonld-parser');
const BooleanResultParser = require('parser/boolean-result-parser');
const NTriplesParser = require('parser/n-triples-parser');
const TurtleParser = require('parser/turtle-parser');
const TriGParser = require('parser/trig-parser');
const RDFMimeType = require('http/rdf-mime-type');
const HttpClient = require('http/http-client');
const httpClientStub = require('../http/http-client.stub');
const {Readable} = require('stream');

jest.mock('http/http-client');

const JSON_LD_DOCUMENT = JSON.stringify({
  '@id': 'http://subject',
  'http://predicate': {'@id': 'http://object'}
});

// Valid N-Triples, Turtle and TriG
const TRIPLE_DOCUMENT = '<http://subject> <http://predicate> <http://object> .\n';

/**
 * Parser that resolves after a delay, to check the logged elapsed time.
 */
class DelayedParser extends ContentParser {
  parse() {
    return new Promise((resolve) => setTimeout(() => resolve('done'), 50));
  }

  getSupportedType() {
    return 'application/x-delayed';
  }
}

/**
 * Parser that rejects, to check that failures are still logged.
 */
class FailingParser extends ContentParser {
  parse() {
    return Promise.reject(new Error('parse failed'));
  }

  getSupportedType() {
    return 'application/x-failing';
  }
}

/**
 * Reads every item of a stream into an array.
 */
function collect(stream) {
  return new Promise((resolve, reject) => {
    const items = [];
    stream.on('data', (item) => items.push(item));
    stream.on('error', reject);
    stream.on('end', () => resolve(items));
  });
}

describe('BaseRepositoryClient#parse', () => {
  let client;
  let debugLog;

  beforeEach(() => {
    HttpClient.mockImplementation(() => httpClientStub());
    const config = new RepositoryClientConfig('http://localhost:7200')
      .setEndpoints(['http://localhost:7200/repositories/test']);
    client = new BaseRepositoryClient(config);
    debugLog = jest.fn();
    client.logger = {debug: debugLog};
    client.registerParser(new JsonLDParser());
    client.registerParser(new BooleanResultParser());
    client.registerParser(new DelayedParser());
    client.registerParser(new FailingParser());
    client.registerParser(new NTriplesParser());
    client.registerParser(new TurtleParser());
    client.registerParser(new TriGParser());
  });

  describe('streaming parsers and non-stream content', () => {
    test('should parse a string with a streaming parser', () => {
      const stream = client.parse(JSON_LD_DOCUMENT, RDFMimeType.JSON_LD);

      return collect(stream).then((quads) => {
        expect(quads).toHaveLength(1);
        expect(quads[0].object.value).toEqual('http://object');
      });
    });

    test('should parse a Buffer with a streaming parser', () => {
      const stream = client.parse(Buffer.from(JSON_LD_DOCUMENT),
        RDFMimeType.JSON_LD);

      return collect(stream).then((quads) => {
        expect(quads).toHaveLength(1);
      });
    });

    test('should parse an empty string to no quads', () => {
      const stream = client.parse('', RDFMimeType.JSON_LD);

      return collect(stream).then((quads) => {
        expect(quads).toHaveLength(0);
      });
    });

    test('should pass a stream through to a streaming parser', () => {
      const input = Readable.from([JSON_LD_DOCUMENT]);
      const parseSpy = jest.spyOn(client.parserRegistry.get(RDFMimeType.JSON_LD),
        'parse');

      client.parse(input, RDFMimeType.JSON_LD);

      expect(parseSpy).toHaveBeenCalledWith(input, {});
    });

    test.each([
      ['null', null],
      ['undefined', undefined],
      ['a number', 42]
    ])('should reject %s with a streaming parser', (label, content) => {
      expect(() => client.parse(content, RDFMimeType.JSON_LD))
        .toThrow('expects a stream, a string or a Buffer');
    });
  });

  describe('non-streaming parsers and stream content', () => {
    test.each([
      ['N-Triples', RDFMimeType.N_TRIPLES],
      ['Turtle', RDFMimeType.TURTLE],
      ['TriG', RDFMimeType.TRIG]
    ])('should parse a stream with a non-streaming %s parser', (label, responseType) => {
      const result = client.parse(Readable.from([TRIPLE_DOCUMENT]), responseType);

      return result.then((quads) => {
        expect(quads).toHaveLength(1);
        expect(quads[0].object.value).toEqual('http://object');
        expect(debugLog).toHaveBeenCalledTimes(1);
      });
    });

    test('should read the whole stream before parsing it with a non-streaming parser', () => {
      const chunks = ['<http://subject> <http://predicate> ', '<http://object> .\n'];

      return client.parse(Readable.from(chunks), RDFMimeType.N_TRIPLES).then((quads) => {
        expect(quads).toHaveLength(1);
        expect(quads[0].object.value).toEqual('http://object');
      });
    });

    test('should reject when the stream of a non-streaming parser fails', () => {
      const stream = new Readable({
        read() {
          this.destroy(new Error('stream failed'));
        }
      });

      return expect(client.parse(stream, RDFMimeType.N_TRIPLES)).rejects.toThrow('stream failed').then(() => {
        expect(debugLog).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('elapsed time logging', () => {
    test('should log the elapsed time after an async parser resolves', () => {
      const result = client.parse('ignored', 'application/x-delayed');

      expect(debugLog).not.toHaveBeenCalled();
      return expect(result).resolves.toEqual('done').then(() => {
        expect(debugLog).toHaveBeenCalledTimes(1);
        const [{elapsedTime, responseType}, message] = debugLog.mock.calls[0];
        expect(message).toEqual('Parsed content');
        expect(responseType).toEqual('application/x-delayed');
        expect(elapsedTime).toBeGreaterThanOrEqual(40);
      });
    });

    test('should log the elapsed time for a boolean result', () => {
      const result = client.parse('true', RDFMimeType.BOOLEAN_RESULT);

      return expect(result).resolves.toBe(true).then(() => {
        expect(debugLog).toHaveBeenCalledTimes(1);
        expect(debugLog.mock.calls[0][0].responseType)
          .toEqual(RDFMimeType.BOOLEAN_RESULT);
      });
    });

    test('should still log and reject when an async parser fails', () => {
      const result = client.parse('ignored', 'application/x-failing');

      return expect(result).rejects.toThrow('parse failed').then(() => {
        expect(debugLog).toHaveBeenCalledTimes(1);
      });
    });

    test('should log the elapsed time when a returned stream closes', () => {
      const stream = client.parse(JSON_LD_DOCUMENT, RDFMimeType.JSON_LD);
      expect(debugLog).not.toHaveBeenCalled();

      const closed = new Promise((resolve) => stream.on('close', resolve));
      stream.resume();
      return closed.then(() => {
        expect(debugLog).toHaveBeenCalledTimes(1);
        expect(debugLog.mock.calls[0][0].responseType)
          .toEqual(RDFMimeType.JSON_LD);
      });
    });

    test('should return content untouched when no parser is registered', () => {
      expect(client.parse('raw', 'text/unknown')).toEqual('raw');
      expect(debugLog).not.toHaveBeenCalled();
    });
  });
});
