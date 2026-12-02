const TriGParser = require('parser/trig-parser');
const RDFMimeType = require('http/rdf-mime-type');

describe('TriGParser', () => {
  test('should create instance of underlying parser and store it as a member', () => {
    expect(new TriGParser().parser).toBeDefined();
  });

  test('should store provided with the constructor configuration', () => {
    let parserInstance = new TriGParser();
    expect(parserInstance.getConfig()).toEqual({});

    parserInstance = new TriGParser({param: true});
    expect(parserInstance.getConfig()).toEqual({param: true});
  });

  test('should return supported type', () => {
    expect(new TriGParser().getSupportedType()).toEqual(RDFMimeType.TRIG);
  });

  test('should invoke underlying parser', () => {
    const parserInstance = new TriGParser();
    parserInstance.parser.parse = jest.fn();
    parserInstance.parse('content');
    expect(parserInstance.parser.parse).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.parse).toHaveBeenCalledWith('content');
  });

  test('should not be a streaming parser', () => {
    expect(new TriGParser().isStreaming()).toBeFalsy();
  });

  test('should parse a triple term in the object position to a Quad in the named graph', () => {
    const quads = new TriGParser().parse(
        '<http://ex.org/g> { <http://ex.org/s> <http://ex.org/p> <<( <http://ex.org/a> <http://ex.org/b> <http://ex.org/c> )>> }');

    expect(quads.length).toEqual(1);
    expect(quads[0].graph.value).toEqual('http://ex.org/g');
    const tripleTerm = quads[0].object;
    expect(tripleTerm.termType).toEqual('Quad');
    expect(tripleTerm.object.value).toEqual('http://ex.org/c');
  });
});
