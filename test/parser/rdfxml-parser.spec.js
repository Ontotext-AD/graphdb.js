const RDFXmlParser = require('parser/rdfxml-parser');
const RDFMimeType = require('http/rdf-mime-type');
const testUtils = require('../utils');
const {Readable} = require('stream');

describe('RDFXmlParser', () => {
  test('should create instance of underlying parser and store it as a member', () => {
    expect(new RDFXmlParser().parser).toBeDefined();
  });

  test('should store provided with the constructor configuration', () => {
    let parserInstance = new RDFXmlParser();
    expect(parserInstance.getConfig()).toEqual({});

    parserInstance = new RDFXmlParser({param: true});
    expect(parserInstance.getConfig()).toEqual({param: true});
  });

  test('should return supported type', () => {
    expect(new RDFXmlParser().getSupportedType()).toEqual(RDFMimeType.RDF_XML);
  });

  test('should invoke underlying parser for text stream result parsing', () => {
    const parserInstance = new RDFXmlParser();
    parserInstance.parser.import = jest.fn();
    parserInstance.parse('content');
    expect(parserInstance.parser.import).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.import).toHaveBeenCalledWith('content');
  });

  test('should be a streaming parser', () => {
    const parserInstance = new RDFXmlParser();
    expect(parserInstance.isStreaming()).toBeTruthy();
  });

  test('should parse an rdf:parseType="Triple" property to a Quad object', () => {
    const content = '<?xml version="1.0"?>' +
      '<rdf:RDF rdf:version="1.2" xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:ex="http://ex.org/">' +
      '<rdf:Description rdf:about="http://ex.org/s">' +
      '<ex:p rdf:parseType="Triple">' +
      '<rdf:Description rdf:about="http://ex.org/a"><ex:b rdf:resource="http://ex.org/c"/></rdf:Description>' +
      '</ex:p>' +
      '</rdf:Description>' +
      '</rdf:RDF>';

    return testUtils.readObjectsStream(new RDFXmlParser().parse(Readable.from([content]))).then((quads) => {
      expect(quads.length).toEqual(1);
      expect(quads[0].object.termType).toEqual('Quad');
      expect(quads[0].object.subject.value).toEqual('http://ex.org/a');
      expect(quads[0].object.object.value).toEqual('http://ex.org/c');
    });
  });
});
