const {RDFRepositoryClient, RepositoryClientConfig, GetStatementsPayload} = require('graphdb').repository;
const {AddStatementPayload} = require('graphdb').repository;
const {
  TurtleParser,
  TriGParser,
  NTriplesParser,
  NQuadsParser,
  N3Parser,
  RDFXmlParser,
  JsonLDParser,
  SparqlJsonResultParser,
  SparqlXmlResultParser
} = require('graphdb').parser;
const {GetQueryPayload, QueryType, QueryLanguage, UpdateQueryPayload} = require('graphdb').query;
const {RDFMimeType, RdfVersion} = require('graphdb').http;
const N3 = require('n3');
const {XSD} = require('graphdb').model.Types;
const Utils = require('utils.js');
const Config = require('config.js');

/**
 * Writes a language-tagged literal with an RDF 1.2 base direction (<code>"Title"@ar--rtl</code>) and reads it back
 * from GraphDB 12 in every RDF and SPARQL result format the client supports. The language and the direction must
 * both survive the round trip.
 */
const EX = 'http://example.com/';
const SUBJECT = `${EX}resource-1`;
const PREDICATE = `${EX}title`;
const RTL_LITERAL = {value: 'Title', language: 'ar', direction: 'rtl'};

const RDF_DIR_LANG_STRING = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#dirLangString';
const RDF_LANG_STRING = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#langString';

const INSERT_QUERY = `
  PREFIX ex: <http://example.com/>
  INSERT DATA {
    ex:doc ex:title "Hello"@en--ltr .
    ex:doc ex:title "Shalom"@he--rtl .
    ex:doc ex:note "plain"@en .
  }
`;

// The directional literals inserted above, with the language and direction they carry in RDF 1.2
const DIRECTIONAL_LITERALS = [
  {value: 'Hello', language: 'en', direction: 'ltr'},
  {value: 'Shalom', language: 'he', direction: 'rtl'}
];

const SELECT_QUERY = `
  SELECT ?o WHERE { <${SUBJECT}> <${PREDICATE}> ?o }
`;

const CONSTRUCT_QUERY = `
  CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }
`;

// --- helpers -----------------------------------------------------------------------------------------------------

function collect(stream) {
  return new Promise((resolve, reject) => {
    const items = [];
    stream.on('data', (item) => items.push(item));
    stream.on('error', reject);
    stream.on('end', () => resolve(items));
  });
}

/**
 * The client resolves with a stream for streaming parsers (RDF/XML, JSON-LD, SPARQL results) and with the parsed
 * array for the others. Both are normalized to an array here.
 */
function toItems(result) {
  return result && typeof result.on === 'function' ? collect(result) : Promise.resolve(result);
}

function getStatements(mimeType) {
  const payload = new GetStatementsPayload().setResponseType(mimeType);
  return rdfClient.get(payload).then(toItems);
}

function runQuery(query, queryType, mimeType) {
  const payload = new GetQueryPayload()
    .setQuery(query)
    .setQueryType(queryType)
    .setResponseType(mimeType)
    .setQueryLn(QueryLanguage.SPARQL);
  return rdfClient.query(payload).then(toItems);
}

// --- assertions --------------------------------------------------------------------------------------------------

/**
 * @param {boolean} keepsDirection <code>false</code> for formats where GraphDB 12 does not emit the base direction at
 * all. Their output carries only the language, so the direction is expected to be empty there.
 */
function expectRtlLiteral(term, keepsDirection = true) {
  expect(term).toBeDefined();
  expect(term.termType).toBe('Literal');
  expect(term.value).toBe(RTL_LITERAL.value);
  expect(term.language).toBe(RTL_LITERAL.language);
  expect(term.direction).toBe(keepsDirection ? RTL_LITERAL.direction : '');
}

function findTitle(quads) {
  const quad = quads.find((q) => q.subject.value === SUBJECT && q.predicate.value === PREDICATE);
  return quad && quad.object;
}

// Result rows are plain objects keyed by variable name; also support Bindings-like objects.
function getVar(row, name) {
  return typeof row.get === 'function' ? row.get(name) : row[name];
}

/**
 * Creates a client for the test repository. An undefined version leaves the choice to the server.
 */
function clientWithVersion(rdfVersion) {
  const config = new RepositoryClientConfig(Config.serverAddress)
    .setEndpoints([`${Config.serverAddress}/repositories/${Config.testRepoId}`])
    .setRdfVersion(rdfVersion);
  return new RDFRepositoryClient(config);
}

function getStatementsWithVersion(client, mimeType, rdfVersion) {
  const payload = new GetStatementsPayload()
    .setResponseType(mimeType)
    .setRdfVersion(rdfVersion);
  return client.get(payload).then((response) => {
    return typeof response === 'string' ? response : JSON.stringify(response);
  });
}

function parseTurtle(text) {
  return Promise.resolve(new N3.Parser({format: 'text/turtle'}).parse(text));
}

function findLiteral(quads, value) {
  const quad = quads.find((q) => q.object.termType === 'Literal' && q.object.value === value);
  expect(quad).toBeDefined();
  return quad.object;
}

// The plain language-tagged literal is the same in every RDF version.
function expectPlainLiteral(quads) {
  const plain = findLiteral(quads, 'plain');
  expect(plain.language).toBe('en');
  expect(plain.datatype.value).toBe(RDF_LANG_STRING);
}

// RDF 1.2 and 1.2-basic: the literal keeps its language and direction.
function expectDirectionKept(quads) {
  expectPlainLiteral(quads);
  DIRECTIONAL_LITERALS.forEach(({value, language, direction}) => {
    const literal = findLiteral(quads, value);
    expect(literal.datatype.value).toBe(RDF_DIR_LANG_STRING);
    expect(literal.language).toBe(language);
    expect(literal.direction).toBe(direction);
  });
}

// RDF 1.1: the direction is encoded in the i18n datatype, and the literal has no language tag.
function expectI18nDatatype(quads) {
  expectPlainLiteral(quads);
  DIRECTIONAL_LITERALS.forEach(({value, language, direction}) => {
    const literal = findLiteral(quads, value);
    expect(literal.language).toBe('');
    expect(literal.datatype.value).toBe(`https://www.w3.org/ns/i18n#${language}_${direction}`);
  });
}

// --- tests -------------------------------------------------------------------------------------------------------

const rdfClient = new RDFRepositoryClient(Config.restApiConfig);

// [name, response mime type, whether GraphDB 12 emits the direction]
// RDF/XML and JSON-LD responses from GraphDB 12.0.0-TR21 carry only the language (xml:lang / @language). Update the
// last column when GraphDB starts emitting the direction there.
const RDF_FORMATS = [
  ['Turtle', RDFMimeType.TURTLE, true],
  ['TriG', RDFMimeType.TRIG, true],
  ['N-Triples', RDFMimeType.N_TRIPLES, true],
  ['N-Quads', RDFMimeType.N_QUADS, true],
  ['N3', RDFMimeType.N3, true],
  ['RDF/XML', RDFMimeType.RDF_XML, false],
  ['JSON-LD', RDFMimeType.JSON_LD, false]
];

// [name, response mime type]
const SPARQL_RESULT_FORMATS = [
  ['SPARQL JSON', RDFMimeType.SPARQL_RESULTS_JSON],
  ['SPARQL XML', RDFMimeType.SPARQL_RESULTS_XML]
];

describe('RDF 1.2 directional language strings', () => {
  beforeAll(async () => {
    // The client parses every response with the library's own parsers, as users get them
    rdfClient.registerParser(new TurtleParser());
    rdfClient.registerParser(new TriGParser());
    rdfClient.registerParser(new NTriplesParser());
    rdfClient.registerParser(new NQuadsParser());
    rdfClient.registerParser(new N3Parser());
    rdfClient.registerParser(new RDFXmlParser());
    rdfClient.registerParser(new JsonLDParser());
    rdfClient.registerParser(new SparqlJsonResultParser());
    rdfClient.registerParser(new SparqlXmlResultParser());

    await Utils.createRepo(Config.testRepoPath);
    const payload = new AddStatementPayload()
      .setSubject(SUBJECT)
      .setPredicate(PREDICATE)
      .setObjectLiteral(RTL_LITERAL.value, XSD.STRING, RTL_LITERAL.language, RTL_LITERAL.direction);
    await rdfClient.add(payload);
  });

  afterAll(() => {
    return Utils.deleteRepo(Config.testRepoId);
  });

  describe('getStatements', () => {
    test.each(RDF_FORMATS)('Should read the rtl language literal in %s', async (name, mimeType, keepsDirection) => {
      const quads = await getStatements(mimeType);
      expect(quads.length).toBeGreaterThan(0);
      expectRtlLiteral(findTitle(quads), keepsDirection);
    });
  });

  describe('CONSTRUCT', () => {
    test.each(RDF_FORMATS)('Should read the rtl language literal in %s', async (name, mimeType, keepsDirection) => {
      const quads = await runQuery(CONSTRUCT_QUERY, QueryType.CONSTRUCT, mimeType);
      expect(quads.length).toBeGreaterThan(0);
      expectRtlLiteral(findTitle(quads), keepsDirection);
    });
  });

  describe('SELECT', () => {
    test.each(SPARQL_RESULT_FORMATS)('Should read the rtl language literal in %s', async (name, mimeType) => {
      const rows = await runQuery(SELECT_QUERY, QueryType.SELECT, mimeType);
      expect(rows).toHaveLength(1);
      expectRtlLiteral(getVar(rows[0], 'o'));
    });
  });
});

// [name, RDF version, expectation on the parsed Turtle]
const TURTLE_VERSIONS = [
  ['RDF 1.1', RdfVersion.RDF_1_1, expectI18nDatatype],
  ['RDF 1.2-basic', RdfVersion.RDF_1_2_BASIC, expectDirectionKept],
  ['RDF 1.2', RdfVersion.RDF_1_2, expectDirectionKept]
];

describe('RDF version of directional literals', () => {
  beforeAll(async () => {
    await Utils.createRepo(Config.testRepoPath);
    await clientWithVersion().update(new UpdateQueryPayload().setQuery(INSERT_QUERY));
  });

  afterAll(() => {
    return Utils.deleteRepo(Config.testRepoId);
  });

  describe('getStatements', () => {
    test.each(TURTLE_VERSIONS)('Should read directional literals with %s from the client version', async (name, rdfVersion, expectation) => {
      const text = await getStatementsWithVersion(clientWithVersion(rdfVersion), RDFMimeType.TURTLE);
      expect(text.length).toBeGreaterThan(0);
      expectation(await parseTurtle(text));
    });

    test('Should prefer the RDF version of the payload over the client version', async () => {
      const text = await getStatementsWithVersion(clientWithVersion(RdfVersion.RDF_1_1), RDFMimeType.TURTLE, RdfVersion.RDF_1_2);
      expectDirectionKept(await parseTurtle(text));
    });
  });
});
