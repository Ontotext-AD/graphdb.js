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
    const TRIPLE_TERM = '<<( <http://ex.org/a> <http://ex.org/b> <http://ex.org/c> )>>';

    const parseObject = (object) => testUtils.readObjectsStream(new JsonLDParser().parse(Readable.from([JSON.stringify({
      '@id': 'http://ex.org/s',
      'http://ex.org/p': object
    })])));

    test('should convert a GraphDB 12 urn:rdf4j:tripleTerm: IRI to a Quad', () => {
      return parseObject({'@id': TermConverter.toBase64TripleTerm(TRIPLE_TERM)}).then(([quad]) => {
        expect(quad.object.termType).toEqual('Quad');
        expect(quad.object.subject.value).toEqual('http://ex.org/a');
        expect(quad.object.predicate.value).toEqual('http://ex.org/b');
        expect(quad.object.object.value).toEqual('http://ex.org/c');
      });
    });

    test('should convert a GraphDB 11 urn:rdf4j:triple: IRI to a Quad', () => {
      const encoded = `urn:rdf4j:triple:${Buffer.from(TRIPLE_TERM, 'utf8').toString('base64url')}`;
      return parseObject({'@id': encoded}).then(([quad]) => {
        expect(quad.object.termType).toEqual('Quad');
        expect(quad.object.object.value).toEqual('http://ex.org/c');
      });
    });

    test('should keep an IRI that is not a triple term as a NamedNode', () => {
      return parseObject({'@id': 'http://ex.org/plain'}).then(([quad]) => {
        expect(quad.object.termType).toEqual('NamedNode');
        expect(quad.object.value).toEqual('http://ex.org/plain');
      });
    });

    test('should keep a urn:rdf4j:tripleTerm: IRI with an invalid payload as a NamedNode', () => {
      return parseObject({'@id': 'urn:rdf4j:tripleTerm:bm90IGEgdHJpcGxl'}).then(([quad]) => {
        expect(quad.object.termType).toEqual('NamedNode');
        expect(quad.object.value).toEqual('urn:rdf4j:tripleTerm:bm90IGEgdHJpcGxl');
      });
    });
  });
});
