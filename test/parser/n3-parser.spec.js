const N3Parser = require('parser/n3-parser');

describe('N3Parser', () => {
  test('should create instance of underlying parser and store it as a member', () => {
    expect(new N3Parser().parser).toBeDefined();
  });

  test('should store provided with the constructor configuration', () => {
    let parserInstance = new N3Parser();
    expect(parserInstance.getConfig()).toEqual({});

    parserInstance = new N3Parser({param: true});
    expect(parserInstance.getConfig()).toEqual({param: true});
  });

  test('should return supported type', () => {
    expect(new N3Parser().getSupportedType()).toEqual('text/n3');
  });

  test('should parse N3 content into quads', () => {
    const quads = new N3Parser().parse(
      '@prefix ex: <http://example.com/> . ex:s ex:p "o" .');
    expect(quads).toHaveLength(1);
    expect(quads[0].subject.value).toEqual('http://example.com/s');
  });

  test('should invoke underlying parser', () => {
    const parserInstance = new N3Parser();
    parserInstance.parser.parse = jest.fn();
    parserInstance.parse('content');
    expect(parserInstance.parser.parse).toHaveBeenCalledTimes(1);
    expect(parserInstance.parser.parse).toHaveBeenCalledWith('content');
  });

  test('should not be a streaming parser', () => {
    expect(new N3Parser().isStreaming()).toBeFalsy();
  });

  test('should parse a triple term in the object position to a Quad', () => {
    const quads = new N3Parser().parse(
        '<http://ex.org/s> <http://ex.org/p> <<( <http://ex.org/a> <http://ex.org/b> <http://ex.org/c> )>> .');

    expect(quads.length).toEqual(1);
    const tripleTerm = quads[0].object;
    expect(tripleTerm.termType).toEqual('Quad');
    expect(tripleTerm.predicate.value).toEqual('http://ex.org/b');
  });
});
