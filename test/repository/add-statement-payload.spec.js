const AddStatementPayload = require('repository/add-statement-payload');
const {XSD, RDF} = require('model/types');

describe('AddStatementPayload', () => {

  test('should properly create a payload with the provided values', () => {
    const payload = new AddStatementPayload()
      .setSubject('http://domain/resource/resource-1')
      .setPredicate('http://domain/property/relation-1')
      .setObject('http://domain/resource/resource-2')
      .setContext('http://domain/graph/graph-1')
      .setBaseURI('http://domain/base');
    expect(payload.getSubject()).toEqual('http://domain/resource/resource-1');
    expect(payload.getPredicate()).toEqual('http://domain/property/relation-1');
    expect(payload.getObject()).toEqual('http://domain/resource/resource-2');
    expect(payload.getContext()).toEqual('http://domain/graph/graph-1');
    expect(payload.getLanguage()).toBeUndefined();
    expect(payload.getDataType()).toBeUndefined();
    expect(payload.getBaseURI()).toEqual('http://domain/base');
    expect(payload.isLiteral()).toEqual(false);
  });

  test('should properly create a payload with literal having a language', () => {
    const payload = new AddStatementPayload()
      .setSubject('http://domain/resource/resource-1')
      .setPredicate('http://domain/property/property-1')
      .setObject('Some multi language property')
      .setLanguage('en')
      .setContext(['http://domain/graph/graph-1']);
    expect(payload.getSubject()).toEqual('http://domain/resource/resource-1');
    expect(payload.getPredicate()).toEqual('http://domain/property/property-1');
    expect(payload.getObject()).toEqual('Some multi language property');
    expect(payload.getContext()).toEqual(['http://domain/graph/graph-1']);
    expect(payload.getLanguage()).toEqual('en');
    expect(payload.getDataType()).toBeUndefined();
    expect(payload.getBaseURI()).toBeUndefined();
    expect(payload.isLiteral()).toEqual(true);
  });

  test('should properly create a payload with literal having a data type', () => {
    const payload = new AddStatementPayload()
      .setSubject('http://domain/resource/resource-1')
      .setPredicate('http://domain/property/property-1')
      .setObject('4')
      .setDataType(XSD.INTEGER);
    expect(payload.getSubject()).toEqual('http://domain/resource/resource-1');
    expect(payload.getPredicate()).toEqual('http://domain/property/property-1');
    expect(payload.getObject()).toEqual('4');
    expect(payload.getContext()).toBeUndefined();
    expect(payload.getLanguage()).toBeUndefined();
    expect(payload.getDataType()).toEqual(XSD.INTEGER);
    expect(payload.getBaseURI()).toBeUndefined();
    expect(payload.isLiteral()).toEqual(true);
  });

  describe('setObjectLiteral()', () => {
    test('should autodetect string literal', () => {
      const payload = new AddStatementPayload().setObjectLiteral('String literal');
      expect(payload.getObject()).toEqual('String literal');
      expect(payload.getDataType()).toEqual(XSD.STRING);
    });

    test('should autodetect integer literal', () => {
      const payload = new AddStatementPayload().setObjectLiteral(4);
      expect(payload.getObject()).toEqual(4);
      expect(payload.getDataType()).toEqual(XSD.INTEGER);
    });

    test('should autodetect float literal', () => {
      const payload = new AddStatementPayload().setObjectLiteral(3.1415);
      expect(payload.getObject()).toEqual(3.1415);
      expect(payload.getDataType()).toEqual(XSD.DECIMAL);
    });

    test('should autodetect boolean literal', () => {
      const payload = new AddStatementPayload().setObjectLiteral(true);
      expect(payload.getObject()).toEqual(true);
      expect(payload.getDataType()).toEqual(XSD.BOOLEAN);
    });

    test('should allow to explicitly set the literal data type', () => {
      const payload = new AddStatementPayload().setObjectLiteral('true', XSD.BOOLEAN);
      expect(payload.getObject()).toEqual('true');
      expect(payload.getDataType()).toEqual(XSD.BOOLEAN);
    });

    test('should allow to set the literal language if the data type is xsd:string', () => {
      const payload = new AddStatementPayload().setObjectLiteral('String literal', XSD.STRING, 'en');
      expect(payload.getObject()).toEqual('String literal');
      expect(payload.getDataType()).toEqual(XSD.STRING);
      expect(payload.getLanguage()).toEqual('en');
    });

    test('should throw if a language is combined with a data type that is NOT a string type', () => {
      expect(() => new AddStatementPayload().setObjectLiteral('true', XSD.BOOLEAN, 'en'))
        .toThrow(/cannot be combined with data type/);
    });

    test('should keep the language for the full xsd:string IRI', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('Title', 'http://www.w3.org/2001/XMLSchema#string', 'en');
      expect(payload.getLanguage()).toEqual('en');
    });

    test('should default to xsd:string when a language is provided without a data type', () => {
      const payload = new AddStatementPayload().setObjectLiteral('Title', undefined, 'ar');
      expect(payload.getDataType()).toEqual(XSD.STRING);
      expect(payload.getLanguage()).toEqual('ar');
    });

    test('should set the direction together with the language', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('العنوان', XSD.STRING, 'ar', 'rtl');
      expect(payload.getLanguage()).toEqual('ar');
      expect(payload.getDirection()).toEqual('rtl');
    });

    test('should throw if a direction is provided without a language', () => {
      expect(() => new AddStatementPayload().setObjectLiteral('Title', XSD.STRING, undefined, 'rtl'))
        .toThrow('A direction requires a language');
    });

    test('should ignore an empty direction when a language is provided', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('Title', XSD.STRING, 'en', '');
      expect(payload.getLanguage()).toEqual('en');
      expect(payload.getDirection()).toBeUndefined();
    });

    test('should clear the language and direction of an earlier call when reused', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('Title', XSD.STRING, 'en', 'rtl')
        .setObjectLiteral(5);
      expect(payload.getLanguage()).toBeUndefined();
      expect(payload.getDirection()).toBeUndefined();
      expect(payload.getDataType()).toEqual(XSD.INTEGER);
      expect(payload.isLiteral()).toEqual(true);
    });

    test('should clear the language of an earlier call when reused with a data type', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('Title', XSD.STRING, 'en')
        .setObjectLiteral('Other', XSD.STRING);
      expect(payload.getLanguage()).toBeUndefined();
      expect(payload.getDataType()).toEqual(XSD.STRING);
    });

    test('should clear a language set before the literal', () => {
      const payload = new AddStatementPayload()
        .setLanguage('en')
        .setObjectLiteral('Title');
      expect(payload.getLanguage()).toBeUndefined();
      expect(payload.getDataType()).toEqual(XSD.STRING);
    });

    test('should not change the payload when the call throws', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('Title', XSD.STRING, 'en');
      expect(() => payload.setObjectLiteral('Title', XSD.STRING, undefined, 'rtl'))
        .toThrow('A direction requires a language');
      expect(payload.getLanguage()).toEqual('en');
    });

    test('should accept rdf:langString with a language', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('Title', RDF.LANG_STRING, 'en');
      expect(payload.getDataType()).toEqual(RDF.LANG_STRING);
      expect(payload.getLanguage()).toEqual('en');
    });

    test('should accept the full rdf:langString IRI with a language', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('Title', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#langString', 'en');
      expect(payload.getLanguage()).toEqual('en');
    });

    test('should accept rdf:dirLangString with a language and a direction', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('العنوان', RDF.DIR_LANG_STRING, 'ar', 'rtl');
      expect(payload.getDataType()).toEqual(RDF.DIR_LANG_STRING);
      expect(payload.getLanguage()).toEqual('ar');
      expect(payload.getDirection()).toEqual('rtl');
    });

    test('should throw if rdf:dirLangString is used without a direction', () => {
      expect(() => new AddStatementPayload().setObjectLiteral('Title', RDF.DIR_LANG_STRING, 'ar'))
        .toThrow('requires a direction');
    });

    test('should throw if rdf:langString is used with a direction', () => {
      expect(() => new AddStatementPayload().setObjectLiteral('Title', RDF.LANG_STRING, 'ar', 'rtl'))
        .toThrow('cannot have a direction');
    });

    test('should throw if the full rdf:langString IRI is used with a direction', () => {
      expect(() => new AddStatementPayload()
        .setObjectLiteral('Title', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#langString', 'ar', 'rtl'))
        .toThrow('cannot have a direction');
    });

    test('should throw if rdf:langString is used without a language', () => {
      expect(() => new AddStatementPayload().setObjectLiteral('Title', RDF.LANG_STRING))
        .toThrow('requires a language');
    });

    test('should throw if the full rdf:dirLangString IRI is used without a language', () => {
      expect(() => new AddStatementPayload()
        .setObjectLiteral('Title', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#dirLangString'))
        .toThrow('requires a language');
    });

    test('should throw if the full rdf:dirLangString IRI is used without a direction', () => {
      expect(() => new AddStatementPayload()
        .setObjectLiteral('Title', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#dirLangString', 'ar'))
        .toThrow('requires a direction');
    });

    test('should accept the full rdf:dirLangString IRI with a language and a direction', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('العنوان', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#dirLangString', 'ar', 'rtl');
      expect(payload.getDirection()).toEqual('rtl');
    });

    test('should accept the full xsd:string IRI with a language', () => {
      const payload = new AddStatementPayload()
        .setObjectLiteral('Title', 'http://www.w3.org/2001/XMLSchema#string', 'en');
      expect(payload.getLanguage()).toEqual('en');
    });

    test('should throw if a language is combined with a non-string data type given as a full IRI', () => {
      expect(() => new AddStatementPayload()
        .setObjectLiteral('5', 'http://www.w3.org/2001/XMLSchema#integer', 'en'))
        .toThrow('Only string data types support a language');
    });
  });

  describe('setDirection()', () => {
    test('should store a valid direction in lower case', () => {
      const payload = new AddStatementPayload().setLanguage('ar').setDirection('RTL');
      expect(payload.getDirection()).toEqual('rtl');
    });

    test('should throw if a direction is set without a language', () => {
      expect(() => new AddStatementPayload().setDirection('ltr'))
        .toThrow('A direction requires a language');
    });

    test('should clear the direction when set to undefined', () => {
      const payload = new AddStatementPayload().setLanguage('en').setDirection('ltr').setDirection(undefined);
      expect(payload.getDirection()).toBeUndefined();
    });

    test('should clear the direction when set to an empty string', () => {
      const payload = new AddStatementPayload().setLanguage('en').setDirection('ltr').setDirection('');
      expect(payload.getDirection()).toBeUndefined();
    });

    test('should allow clearing the direction without a language', () => {
      expect(() => new AddStatementPayload().setDirection(undefined)).not.toThrow();
    });

    test('should throw for a falsy value other than undefined, null or empty string', () => {
      expect(() => new AddStatementPayload().setDirection(0))
        .toThrow('Invalid direction');
    });

    test('should throw for an unsupported direction', () => {
      expect(() => new AddStatementPayload().setDirection('up'))
        .toThrow("Invalid direction 'up'");
    });

    test('should leave the payload unchanged when setObjectLiteral gets an invalid direction', () => {
      const payload = new AddStatementPayload().setObjectLiteral('Title', XSD.STRING, 'en');
      expect(() => payload.setObjectLiteral('العنوان', RDF.DIR_LANG_STRING, 'ar', 'up'))
        .toThrow("Invalid direction 'up'");
      expect(payload.getLanguage()).toEqual('en');
      expect(payload.getDataType()).toEqual(XSD.STRING);
      expect(payload.getDirection()).toBeUndefined();
    });

    test('should make a language string a literal', () => {
      const payload = new AddStatementPayload().setLanguage('ar').setDirection('ltr');
      expect(payload.isLiteral()).toEqual(true);
    });
  });

});
