const JsonLDParser = require('parser/jsonld-parser');
const RDFMimeType = require('http/rdf-mime-type');
const TermConverter = require('model/term-converter');
const testUtils = require('../utils');
const {Readable} = require('stream');

describe('JsonLDParser', () => {
  test('should create instance of underlying parser and store it as a member', () => {
    expect(new JsonLDParser().parser).toBeDefined();
  });

  test('should store provided with the constructor configuration', () => {
    let parserInstance = new JsonLDParser();
    expect(parserInstance.getConfig()).toEqual({});

    parserInstance = new JsonLDParser({param: true});
    expect(parserInstance.getConfig()).toEqual({param: true});
  });

  test('should return supported type', () => {
    expect(new JsonLDParser().getSupportedType()).toEqual(RDFMimeType.JSON_LD);
  });

  test('should invoke underlying parser for text stream result parsing', () => {
    const parserInstance = new JsonLDParser();
    parserInstance.parser.import = jest.fn(() => Readable.from([]));
    parserInstance.parse('content');
    expect(parserInstance.parser.import).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.import).toHaveBeenCalledWith('content');
  });

  test('should be a streaming parser', () => {
    const parserInstance = new JsonLDParser();
    expect(parserInstance.isStreaming()).toBeTruthy();
  });

  describe('triple terms', () => {
    const {Readable} = require('stream');
    const encode = (triple) => `urn:rdf4j:tripleTerm:${Buffer.from(triple, 'utf8').toString('base64url')}`;
    const jsonLd = (objectIri) => JSON.stringify({
      '@id': 'http://subject',
      'http://predicate': {'@id': objectIri}
    });

    const parseAll = (document) => new Promise((resolve, reject) => {
      const quads = [];
      const stream = new JsonLDParser().parse(Readable.from([document]));
      stream.on('data', (quad) => quads.push(quad));
      stream.on('error', reject);
      stream.on('end', () => resolve(quads));
    });

    test('should convert an encoded triple term to a quad', () => {
      const encoded = encode('<<( <http://s> <http://p> <http://o> )>>');
      return parseAll(jsonLd(encoded)).then(([result]) => {
        expect(result.object.termType).toEqual('Quad');
        expect(result.object.subject.value).toEqual('http://s');
        expect(result.object.predicate.value).toEqual('http://p');
        expect(result.object.object.value).toEqual('http://o');
      });
    });

    test('should convert nested encoded triple terms at every depth', () => {
      const inner = encode('<<( <http://a> <http://b> <http://c> )>>');
      const outer = encode(`<<( <http://s> <http://p> <${inner}> )>>`);
      return parseAll(jsonLd(outer)).then(([result]) => {
        expect(result.object.termType).toEqual('Quad');
        expect(result.object.object.termType).toEqual('Quad');
        expect(result.object.object.subject.value).toEqual('http://a');
        expect(result.object.object.object.value).toEqual('http://c');
      });
    });

    test('should keep literals containing triple term markers unchanged', () => {
      const literal = '"<<( not a triple )>>"';
      const outer = encode(`<<( <http://s> <http://p> ${literal} )>>`);
      return parseAll(jsonLd(outer)).then(([result]) => {
        expect(result.object.termType).toEqual('Quad');
        expect(result.object.object.termType).toEqual('Literal');
        expect(result.object.object.value).toEqual('<<( not a triple )>>');
      });
    });

    test('should fail the stream for a malformed encoded triple term', () => {
      const malformed = encode('<<( <http://s> <http://p> )>>');

      return expect(parseAll(jsonLd(malformed))).rejects.toThrow(
        'Malformed encoded triple term');
    });

    test('should leave ordinary IRIs unchanged', () => {
      return parseAll(jsonLd('http://plain/object')).then(([result]) => {
        expect(result.object.termType).toEqual('NamedNode');
        expect(result.object.value).toEqual('http://plain/object');
      });
    });
  });
});
