const TermConverter = require('model/term-converter');
const XSD = require('model/types').XSD;
const RDF = require('model/types').RDF;

const TRIPLE_TERM = '<<( <http://ex.org/s> <http://ex.org/p> <http://ex.org/o> )>>';
const TRIPLE_TERM_WITH_LITERAL = '<<( <http://ex.org/s> <http://ex.org/p> "София"@bg )>>';
const ENCODED_PAYLOAD = 'PDwoIDxodHRwOi8vZXgub3JnL3M-IDxodHRwOi8vZXgub3JnL3A-ICLQodC-0YTQuNGPIkBiZyApPj4=';
const ENCODED_TRIPLE_TERM_WITH_LITERAL = `urn:rdf4j:tripleTerm:${ENCODED_PAYLOAD}`;

describe('TermConverter', () => {
  describe('getQuads()', () => {
    test('should support variables', () => {
      const quads = TermConverter.getQuads('subject', '?p', '?o');
      expect(quads.length).toEqual(1);

      const quad = quads[0];
      const subjectTerm = quad.subject;
      expect(subjectTerm.termType).toEqual('NamedNode');
      expect(subjectTerm.value).toEqual('subject');

      const predicateTerm = quad.predicate;
      expect(predicateTerm.termType).toEqual('Variable');
      expect(predicateTerm.value).toEqual('p');

      const objectTerm = quad.object;
      expect(objectTerm.termType).toEqual('Variable');
      expect(objectTerm.value).toEqual('o');
    });
  });

  describe('fromBase64TripleTerm()', () => {
    test('should decode correctly', () => {
      const encoded = 'urn:rdf4j:tripleTerm:' +
        'PDwoIDxodHRwOi8vZXgub3JnL3M-IDxodHRwOi8vZXgub3JnL3A-IDxodHRwOi8vZXgub3JnL28-ICk-Pg==';
      const decoded = TermConverter.fromBase64TripleTerm(encoded);
      expect(decoded).toEqual(TRIPLE_TERM);
    });

    test('should decode a payload without the padding', () => {
      const encoded = 'urn:rdf4j:tripleTerm:' +
        'PDwoIDxodHRwOi8vZXgub3JnL3M-IDxodHRwOi8vZXgub3JnL3A-IDxodHRwOi8vZXgub3JnL28-ICk-Pg';
      expect(TermConverter.fromBase64TripleTerm(encoded)).toEqual(TRIPLE_TERM);
    });

    test('should decode non-ASCII literals as UTF-8', () => {
      const decoded = TermConverter.fromBase64TripleTerm(ENCODED_TRIPLE_TERM_WITH_LITERAL);
      expect(decoded).toEqual(TRIPLE_TERM_WITH_LITERAL);
    });

    test('should not decode without the urn:rdf4j:tripleTerm: prefix', () => {
      const decoded = TermConverter.fromBase64TripleTerm(ENCODED_PAYLOAD);
      expect(decoded).toEqual(ENCODED_PAYLOAD);
    });

    test('should not decode the urn:rdf4j:triple: prefix of GraphDB 11', () => {
      const encoded = `urn:rdf4j:triple:${ENCODED_PAYLOAD}`;
      const decoded = TermConverter.fromBase64TripleTerm(encoded);
      expect(decoded).toEqual(encoded);
    });
  });

  describe('toBase64TripleTerm()', () => {
    test('should encode correctly', () => {
      const encoded = TermConverter.toBase64TripleTerm(TRIPLE_TERM);
      expect(encoded).toEqual('urn:rdf4j:tripleTerm:' +
        'PDwoIDxodHRwOi8vZXgub3JnL3M-IDxodHRwOi8vZXgub3JnL3A-IDxodHRwOi8vZXgub3JnL28-ICk-Pg==');
    });

    test('should encode non-ASCII literals as UTF-8', () => {
      const encoded = TermConverter.toBase64TripleTerm(TRIPLE_TERM_WITH_LITERAL);
      expect(encoded).toEqual(ENCODED_TRIPLE_TERM_WITH_LITERAL);
    });

    test('should round trip a triple term', () => {
      const decoded = TermConverter.fromBase64TripleTerm(TermConverter.toBase64TripleTerm(TRIPLE_TERM_WITH_LITERAL));
      expect(decoded).toEqual(TRIPLE_TERM_WITH_LITERAL);
    });

    test('should not encode values that are not triple terms', () => {
      const value = '<http://ex.org/s>';
      const encoded = TermConverter.toBase64TripleTerm(value);
      expect(encoded).toEqual(value);
    });

    test('should not encode the RDF-star syntax, which is not an RDF 1.2 triple term', () => {
      const rdfStar = '<< <http://ex.org/s> <http://ex.org/p> <http://ex.org/o> >>';
      const encoded = TermConverter.toBase64TripleTerm(rdfStar);
      expect(encoded).toEqual(rdfStar);
    });
  });

  describe('parseTripleTerm()', () => {
    test('should parse a triple term to a quad with the triple as the subject and the object', () => {
      const quad = TermConverter.parseTripleTerm(TRIPLE_TERM);
      expect(quad.subject.value).toEqual('http://ex.org/s');
      expect(quad.predicate.value).toEqual('http://ex.org/p');
      expect(quad.object.value).toEqual('http://ex.org/o');
    });

    test('should parse a triple term with a literal object', () => {
      const quad = TermConverter.parseTripleTerm(TRIPLE_TERM_WITH_LITERAL);
      expect(quad.object.termType).toEqual('Literal');
      expect(quad.object.value).toEqual('София');
      expect(quad.object.language).toEqual('bg');
    });

    test('should return null for a value that is not a triple term', () => {
      expect(TermConverter.parseTripleTerm('<http://ex.org/s>')).toBeNull();
      expect(TermConverter.parseTripleTerm(undefined)).toBeNull();
    });

    test('should return null for a triple term that cannot be parsed', () => {
      expect(TermConverter.parseTripleTerm('<<( <http://ex.org/s> <http://ex.org/p> )>>')).toBeNull();
    });

    test('should give the same blank node for the same label when parsed with the same prefix', () => {
      const first = TermConverter.parseTripleTerm('<<( _:b1 <http://ex.org/q> "v" )>>', 'doc1_');
      const second = TermConverter.parseTripleTerm('<<( _:b1 <http://ex.org/r> "w" )>>', 'doc1_');
      expect(first.subject.termType).toEqual('BlankNode');
      expect(first.subject.equals(second.subject)).toBeTruthy();
    });

    test('should give different blank nodes for the same label when parsed with different prefixes', () => {
      const first = TermConverter.parseTripleTerm('<<( _:b1 <http://ex.org/q> "v" )>>', 'doc1_');
      const second = TermConverter.parseTripleTerm('<<( _:b1 <http://ex.org/q> "v" )>>', 'doc2_');
      expect(first.subject.equals(second.subject)).toBeFalsy();
    });

    test('should return null for the RDF-star << s p o >> syntax', () => {
      expect(TermConverter.parseTripleTerm('<< <http://ex.org/s> <http://ex.org/p> <http://ex.org/o> >>')).toBeNull();
    });

    test('should return null for the RDF-star << s p o >> syntax with a literal object', () => {
      expect(TermConverter.parseTripleTerm('<< <http://ex.org/s> <http://ex.org/p> "София"@bg >>')).toBeNull();
    });
  });

  describe('decodeTripleTerm()', () => {
    test('should decode an encoded triple term IRI to a quad', () => {
      const quad = TermConverter.decodeTripleTerm(ENCODED_TRIPLE_TERM_WITH_LITERAL);
      expect(quad.subject.value).toEqual('http://ex.org/s');
      expect(quad.object.value).toEqual('София');
    });

    test('should return null for an IRI that is not an encoded triple term', () => {
      expect(TermConverter.decodeTripleTerm('http://ex.org/s')).toBeNull();
    });

    test('should return null for a GraphDB 11 urn:rdf4j:triple: IRI, whose payload is RDF-star syntax', () => {
      const rdfStar = '<< <http://ex.org/s> <http://ex.org/p> <http://ex.org/o> >>';
      const encoded = `urn:rdf4j:triple:${Buffer.from(rdfStar, 'utf8').toString('base64url')}`;
      expect(TermConverter.decodeTripleTerm(encoded)).toBeNull();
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
