const {RDFRepositoryClient, GetStatementsPayload} = require('graphdb').repository;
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
const {GetQueryPayload, UpdateQueryPayload, QueryType, QueryLanguage} = require('graphdb').query;
const {RDFMimeType} = require('graphdb').http;
const Utils = require('utils.js');
const Config = require('config.js');

/**
 * Reads RDF 1.2 triple terms back from GraphDB 12 and checks that every parser used by the client turns them into
 * RDF/JS Quad terms (termType 'Quad').
 *
 * Triple terms are only inserted in object position (via rdf:reifies). RDF 1.2 does not allow a triple term as a
 * subject, and n3 2.x rejects such documents.
 */
const EX = 'http://example.com/';
const RDF_REIFIES = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#reifies';

const INSERT_QUERY = `
  PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
  PREFIX ex: <http://example.com/>
  INSERT {
    ex:statement1 rdf:reifies <<( ex:alice ex:knows ex:bob )>> .
    ex:statement1 ex:confidence 0.95 .
    ex:statement2 rdf:reifies <<( ex:carol ex:name "Carol" )>> .
    ex:statement2 ex:source "test-source" .
  } WHERE {}
`;

const SELECT_QUERY = `
  PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
  SELECT ?statement ?triple WHERE {
    ?statement rdf:reifies ?triple .
  } ORDER BY ?statement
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

// Result rows are plain objects keyed by variable name; also support Bindings-like objects.
function getVar(row, name) {
  return typeof row.get === 'function' ? row.get(name) : row[name];
}

// --- assertions --------------------------------------------------------------------------------------------------

function expectTripleTerm(term, subject, predicate, object) {
  expect(term).toBeDefined();
  expect(term.termType).toBe('Quad');
  expect(term.subject.value).toBe(subject);
  expect(term.predicate.value).toBe(predicate);
  expect(term.object.value).toBe(object);
}

function reifiedTriple(quads, reifier) {
  const reification = quads.find((q) => q.subject.value === reifier && q.predicate.value === RDF_REIFIES);
  return reification && reification.object;
}

function expectInsertedData(quads) {
  // The RDF/XML parser only keeps triple terms when the document declares rdf:version="1.2". Without it the triple
  // terms are dropped silently, so name that cause instead of failing with a bare missing-term assertion.
  if (!reifiedTriple(quads, `${EX}statement1`)) {
    throw new Error('No triple term was read. For RDF/XML, the response must declare rdf:version="1.2".');
  }
  expectTripleTerm(reifiedTriple(quads, `${EX}statement1`), `${EX}alice`, `${EX}knows`, `${EX}bob`);
  expectTripleTerm(reifiedTriple(quads, `${EX}statement2`), `${EX}carol`, `${EX}name`, 'Carol');

  // Statements around the triple terms keep their ordinary terms.
  const confidence =
    quads.find((q) => q.subject.value === `${EX}statement1` && q.predicate.value === `${EX}confidence`);
  expect(confidence.object.termType).toBe('Literal');
  expect(confidence.object.value).toBe('0.95');
}

function expectSelectRows(rows) {
  expect(rows).toHaveLength(2);
  const [first, second] = rows;
  expect(getVar(first, 'statement').value).toBe(`${EX}statement1`);
  expectTripleTerm(getVar(first, 'triple'), `${EX}alice`, `${EX}knows`, `${EX}bob`);
  expect(getVar(second, 'statement').value).toBe(`${EX}statement2`);
  expectTripleTerm(getVar(second, 'triple'), `${EX}carol`, `${EX}name`, 'Carol');
}

// --- tests -------------------------------------------------------------------------------------------------------

const rdfClient = new RDFRepositoryClient(Config.restApiConfig);

// [name, response mime type]
// GraphDB's N3 serialization is Turtle-compatible, and is read with the N3 parser.
const RDF_FORMATS = [
  ['Turtle', RDFMimeType.TURTLE],
  ['TriG', RDFMimeType.TRIG],
  ['N-Triples', RDFMimeType.N_TRIPLES],
  ['N-Quads', RDFMimeType.N_QUADS],
  ['N3', RDFMimeType.N3],
  ['RDF/XML', RDFMimeType.RDF_XML],
  ['JSON-LD', RDFMimeType.JSON_LD]
];

// [name, response mime type]
const SPARQL_RESULT_FORMATS = [
  ['SPARQL JSON', RDFMimeType.SPARQL_RESULTS_JSON],
  ['SPARQL XML', RDFMimeType.SPARQL_RESULTS_XML]
];

describe('RDF 1.2 triple terms', () => {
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
    await rdfClient.update(new UpdateQueryPayload().setQuery(INSERT_QUERY));
  });

  afterAll(() => {
    return Utils.deleteRepo(Config.testRepoId);
  });

  describe('getStatements', () => {
    test.each(RDF_FORMATS)('Should read triple terms as Quad terms in %s', async (name, mimeType) => {
      const quads = await getStatements(mimeType);
      expect(quads.length).toBeGreaterThan(0);
      expectInsertedData(quads);
    });
  });

  describe('CONSTRUCT', () => {
    test.each(RDF_FORMATS)('Should read triple terms as Quad terms in %s', async (name, mimeType) => {
      const quads = await runQuery(CONSTRUCT_QUERY, QueryType.CONSTRUCT, mimeType);
      expect(quads.length).toBeGreaterThan(0);
      expectInsertedData(quads);
    });
  });

  describe('SELECT', () => {
    test.each(SPARQL_RESULT_FORMATS)('Should read triple terms as Quad terms in %s', async (name, mimeType) => {
      const rows = await runQuery(SELECT_QUERY, QueryType.SELECT, mimeType);
      expectSelectRows(rows);
    });
  });
});
