const TermConverter = require('model/term-converter');
const XSD = require('model/types').XSD;
const RDF = require('model/types').RDF;

describe('TermConverter', () => {
  describe('getQuads()', () => {
    test('should support variables', () => {
      let quads = TermConverter.getQuads('subject', '?p', '?o');
      expect(quads.length).toEqual(1);

      let quad = quads[0];
      let subjectTerm = quad.subject;
      expect(subjectTerm.termType).toEqual('NamedNode');
      expect(subjectTerm.value).toEqual('subject');

      let predicateTerm = quad.predicate;
      expect(predicateTerm.termType).toEqual('Variable');
      expect(predicateTerm.value).toEqual('p');

      let objectTerm = quad.object;
      expect(objectTerm.termType).toEqual('Variable');
      expect(objectTerm.value).toEqual('o');
    });
  });

  describe('fromBase64RdfStarTriple()', () => {
    test('should decode correctly', () => {
      let expected = '<<<http://www.wikidata.org/entity/Q472> <http://www.wikidata.org/prop/direct/P206> <http://www.wikidata.org/entity/Q3657979>>>';
      let encoded = 'urn:rdf4j:triple:PDw8aHR0cDovL3d3dy53aWtpZGF0YS5vcmcvZW50aXR5L1E0NzI-IDxodHRwOi8vd3d3Lndpa2lkYXRhLm9yZy9wcm9wL2RpcmVjdC9QMjA2PiA8aHR0cDovL3d3dy53aWtpZGF0YS5vcmcvZW50aXR5L1EzNjU3OTc5Pj4-';
      let decoded = TermConverter.fromBase64RdfStarTriple(encoded);
      expect(decoded).toEqual(expected);
    });

    test('should not decode without base64 prefix', () => {
      let encoded = 'PDw8aHR0cDovL3d3dy53aWtpZGF0YS5vcmcvZW50aXR5L1E0NzI-IDxodHRwOi8vd3d3Lndpa2lkYXRhLm9yZy9wcm9wL2RpcmVjdC9QMjA2PiA8aHR0cDovL3d3dy53aWtpZGF0YS5vcmcvZW50aXR5L1EzNjU3OTc5Pj4-';
      let decoded = TermConverter.fromBase64RdfStarTriple(encoded);
      expect(decoded).toEqual(encoded);
    });
  });

  describe('toBase64RdfStarTriple()', () => {
    test('should encode correctly', () => {
      let expected = 'urn:rdf4j:triple:PDw8aHR0cDovL3d3dy53aWtpZGF0YS5vcmcvZW50aXR5L1E0NzI-IDxodHRwOi8vd3d3Lndpa2lkYXRhLm9yZy9wcm9wL2RpcmVjdC9QMjA2PiA8aHR0cDovL3d3dy53aWtpZGF0YS5vcmcvZW50aXR5L1EzNjU3OTc5Pj4-';
      let decoded = '<<<http://www.wikidata.org/entity/Q472> <http://www.wikidata.org/prop/direct/P206> <http://www.wikidata.org/entity/Q3657979>>>';
      let encoded = TermConverter.toBase64RdfStarTriple(decoded);
      expect(encoded).toEqual(expected);
    });

    test('should not encode without correct triple prefix', () => {
      let decoded = '<http://www.wikidata.org/entity/Q472>';
      let encoded = TermConverter.toBase64RdfStarTriple(decoded);
      expect(encoded).toEqual(decoded);
    });
  });

  describe('getLiteralQuads()', () => {
    test('should serialize a language literal with direction', () => {
      const quads = TermConverter.getLiteralQuads('subject', 'predicate', 'Title',
        undefined, undefined, 'ar', 'rtl');
      const writer = TermConverter.getWriter();
      writer.addQuads(quads);
      let serialized;
      writer.end((error, result) => serialized = result);
      expect(serialized.trim()).toContain('"Title"@ar--rtl');
    });

    test('should keep the language literal without direction unchanged', () => {
      const quads = TermConverter.getLiteralQuads('subject', 'predicate', 'Title',
        undefined, undefined, 'en');
      expect(quads[0].object.language).toEqual('en');
      expect(quads[0].object.direction).toEqual('');
    });

    test('should throw if a direction is provided without a language', () => {
      expect(() => TermConverter.getLiteralQuads('subject', 'predicate', 'Title',
        undefined, XSD.STRING, undefined, 'rtl')).toThrow('A direction requires a language');
    });

    test('should expand the rdf: prefix of a data type to the RDF namespace', () => {
      const quads = TermConverter.getLiteralQuads('subject', 'predicate', 'Title',
        undefined, RDF.LANG_STRING);
      expect(quads[0].object.datatype.value)
        .toEqual('http://www.w3.org/1999/02/22-rdf-syntax-ns#langString');
    });

    test('should expand the xsd: prefix of a data type to the XSD namespace', () => {
      const quads = TermConverter.getLiteralQuads('subject', 'predicate', '5',
        undefined, XSD.INTEGER);
      expect(quads[0].object.datatype.value)
        .toEqual('http://www.w3.org/2001/XMLSchema#integer');
    });
  });
});
