const NQuadsParser = require('parser/n-quads-parser');
const RDFMimeType = require('http/rdf-mime-type');

describe('NQuadsParser', () => {
  test('should create instance of underlying parser and store it as a member', () => {
    expect(new NQuadsParser().parser).toBeDefined();
  });

  test('should store provided with the constructor configuration', () => {
    let parserInstance = new NQuadsParser();
    expect(parserInstance.getConfig()).toEqual({});

    parserInstance = new NQuadsParser({param: true});
    expect(parserInstance.getConfig()).toEqual({param: true});
  });

  test('should return supported type', () => {
    expect(new NQuadsParser().getSupportedType()).toEqual(RDFMimeType.N_QUADS);
  });

  test('should invoke underlying parser', () => {
    const parserInstance = new NQuadsParser();
    parserInstance.parser.parse = jest.fn();
    parserInstance.parse('content');
    expect(parserInstance.parser.parse).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.parse).toHaveBeenCalledWith('content');
  });

  test('should not be a streaming parser', () => {
    expect(new NQuadsParser().isStreaming()).toBeFalsy();
  });

  test('should parse a triple term in the object position to a Quad', () => {
    const quads = new NQuadsParser().parse(
        '<http://ex.org/s> <http://ex.org/p> <<( <http://ex.org/a> <http://ex.org/b> <http://ex.org/c> )>> <http://ex.org/g> .\n');

    expect(quads.length).toEqual(1);
    expect(quads[0].graph.value).toEqual('http://ex.org/g');
    const tripleTerm = quads[0].object;
    expect(tripleTerm.termType).toEqual('Quad');
    expect(tripleTerm.subject.value).toEqual('http://ex.org/a');
  });
});
