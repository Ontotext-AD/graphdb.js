const TurtleParser = require('parser/turtle-parser');
const RDFMimeType = require('http/rdf-mime-type');

describe('TurtleParser', () => {
  test('should create instance of underlying parser and store it as a member', () => {
    expect(new TurtleParser().parser).toBeDefined();
  });

  test('should store provided with the constructor configuration', () => {
    let parserInstance = new TurtleParser();
    expect(parserInstance.getConfig()).toEqual({});

    parserInstance = new TurtleParser({param: true});
    expect(parserInstance.getConfig()).toEqual({param: true});
  });

  test('should return supported type', () => {
    expect(new TurtleParser().getSupportedType()).toEqual(RDFMimeType.TURTLE);
  });

  test('should invoke underlying parser', () => {
    const parserInstance = new TurtleParser();
    parserInstance.parser.parse = jest.fn();
    parserInstance.parse('content');
    expect(parserInstance.parser.parse).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.parse).toHaveBeenCalledWith('content');
  });

  test('should not be a streaming parser', () => {
    expect(new TurtleParser().isStreaming()).toBeFalsy();
  });

  test('should parse a triple term in the object position to a Quad', () => {
    const quads = new TurtleParser().parse(
        '<http://ex.org/s> <http://ex.org/p> <<( <http://ex.org/a> <http://ex.org/b> "x"@en )>> .');

    expect(quads.length).toEqual(1);
    const tripleTerm = quads[0].object;
    expect(tripleTerm.termType).toEqual('Quad');
    expect(tripleTerm.subject.value).toEqual('http://ex.org/a');
    expect(tripleTerm.predicate.value).toEqual('http://ex.org/b');
    expect(tripleTerm.object.value).toEqual('x');
    expect(tripleTerm.object.language).toEqual('en');
  });
});
