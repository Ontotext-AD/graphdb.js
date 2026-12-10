const path = require('path');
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
const {TermConverter} = require('graphdb').model;
const {Readable} = require('stream');
const N3 = require('n3');
const {RdfXmlParser} = require('rdfxml-streaming-parser');
const {SparqlJsonParser} = require('sparqljson-parse');
const {SparqlXmlParser} = require('sparqlxml-parse');
const Utils = require('utils.js');
const Config = require('config.js');

/**
 * Reads RDF 1.2 triple terms back from GraphDB 12 and checks that every parser used by the client turns them into
 * RDF/JS Quad terms (termType 'Quad'). The exact responses of GraphDB are checked against the expected files in
 * data/rdf12.
 *
 * Triple terms are only inserted in object position (via rdf:reifies). RDF 1.2 does not allow a triple term as a
 * subject, and GraphDB 12 rejects such a request.
 */
const EX = 'http://example.com/';
const RDF_REIFIES = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#reifies';
const FIXTURE = path.resolve(__dirname, './../../data/rdf12/rdf12-triple-terms.ttl');
const TRIG_FIXTURE = path.resolve(__dirname, './../../data/rdf12/rdf12-triple-terms.trig');
const STATEMENT1 = `<${EX}statement1>`;
const TRIPLE_TERM = '<<( <http://example.com/alice> <http://example.com/knows> <http://example.com/bob> )>>';

const SELECT_QUERY = `
  PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
  SELECT ?statement ?triple WHERE {
    ?statement rdf:reifies ?triple .
  } ORDER BY ?statement
`;

const CONSTRUCT_QUERY = `
  CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }
`;

const DESCRIBE_QUERY = `
  DESCRIBE <${EX}statement1>
`;

const REIFIER_CONSTRUCT_QUERY = `
  PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
  CONSTRUCT { ?s ?p ?o } WHERE { ?s rdf:reifies ?triple . ?s ?p ?o }
`;

const NAMED_GRAPH_QUERY = `
  PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
  SELECT ?graph ?statement ?triple WHERE {
    GRAPH ?graph { ?statement rdf:reifies ?triple }
  }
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

/**
 * Normalizes a response body to text. The raw client has no parsers, so it returns the body as a string.
 */
function toText(response) {
  if (typeof response === 'string') {
    return response;
  }
  if (Buffer.isBuffer(response)) {
    return response.toString('utf8');
  }
  return JSON.stringify(response);
}

// Exact-response tests read the body as GraphDB sent it, so this client has no parsers registered.
function getStatementsAbout(subject, mimeType) {
  const payload = new GetStatementsPayload().setSubject(subject).setResponseType(mimeType);
  return rawRdfClient.get(payload).then(toText);
}

// GraphDB returns the namespaces in an order that depends on how they were added, so the prefixes are compared
// regardless of their order.
function sortPrefixes(rdf) {
  const lines = rdf.trim().split('\n');
  const prefixes = lines.filter((line) => line.startsWith('@prefix')).sort();
  const rest = lines.filter((line) => !line.startsWith('@prefix'));
  return [...prefixes, ...rest].join('\n');
}

/**
 * rdfClient.query() resolves with a stream, which has to be read before the body can be used.
 */
function runQuery(query, queryType, mimeType) {
  const payload = new GetQueryPayload()
    .setQuery(query)
    .setQueryType(queryType)
    .setResponseType(mimeType)
    .setQueryLn(QueryLanguage.SPARQL);
  return rdfClient.query(payload).then(toItems);
}

/**
 * Like runQuery, but resolves with the response body as text, for the exact-response tests.
 */
function runRawQuery(query, queryType, mimeType) {
  const payload = new GetQueryPayload()
    .setQuery(query)
    .setQueryType(queryType)
    .setResponseType(mimeType)
    .setQueryLn(QueryLanguage.SPARQL);
  return rawRdfClient.query(payload).then((response) => {
    return response && typeof response.on === 'function' ? Utils.readStream(response) : response;
  }).then(toText);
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
const rawRdfClient = new RDFRepositoryClient(Config.restApiConfig);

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
    await rdfClient.addFile(FIXTURE, RDFMimeType.TURTLE, null, null);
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

  // A registered parser gets the query result, which the client returns as a stream. The parser must read it as text,
  // so the quads are returned, not the stream or an error.
  describe('CONSTRUCT and DESCRIBE with a registered parser', () => {
    test.each([
      ['Turtle', TurtleParser, RDFMimeType.TURTLE],
      ['TriG', TriGParser, RDFMimeType.TRIG],
      ['N-Triples', NTriplesParser, RDFMimeType.N_TRIPLES]
    ])('Should return triple terms as Quad terms from a registered %s parser', async (name, ParserClass, mimeType) => {
      const client = new RDFRepositoryClient(Config.restApiConfig);
      client.registerParser(new ParserClass());

      const quads = await client.query(new GetQueryPayload()
        .setQuery(CONSTRUCT_QUERY)
        .setQueryType(QueryType.CONSTRUCT)
        .setResponseType(mimeType)
        .setQueryLn(QueryLanguage.SPARQL));
      expectInsertedData(quads);
    });

    test.each([
      ['Turtle', TurtleParser, RDFMimeType.TURTLE],
      ['TriG', TriGParser, RDFMimeType.TRIG],
      ['N-Triples', NTriplesParser, RDFMimeType.N_TRIPLES]
    ])('Should describe a reified triple term as a Quad term with a registered %s parser', async (name, ParserClass, mimeType) => {
      const client = new RDFRepositoryClient(Config.restApiConfig);
      client.registerParser(new ParserClass());

      const quads = await client.query(new GetQueryPayload()
        .setQuery(DESCRIBE_QUERY)
        .setQueryType(QueryType.DESCRIBE)
        .setResponseType(mimeType)
        .setQueryLn(QueryLanguage.SPARQL));
      expectTripleTerm(reifiedTriple(quads, `${EX}statement1`), `${EX}alice`, `${EX}knows`, `${EX}bob`);
    });
  });

  describe('SELECT', () => {
    test.each(SPARQL_RESULT_FORMATS)('Should read triple terms as Quad terms in %s', async (name, mimeType) => {
      const rows = await runQuery(SELECT_QUERY, QueryType.SELECT, mimeType);
      expectSelectRows(rows);
    });
  });

  describe('exact responses', () => {
    test('Should return the reified triple term in Turtle', async () => {
      const text = await getStatementsAbout(STATEMENT1, RDFMimeType.TURTLE);
      expect(sortPrefixes(text)).toEqual(sortPrefixes(Utils.loadFile('./data/rdf12/expected_response_turtle.txt')));
    });

    test('Should return the reified triple term in TriG', async () => {
      const text = await getStatementsAbout(STATEMENT1, RDFMimeType.TRIG);
      expect(sortPrefixes(text)).toEqual(sortPrefixes(Utils.loadFile('./data/rdf12/expected_response_trig.txt')));
    });

    test('Should return the reifier and its triple term in CONSTRUCT Turtle output', async () => {
      const text = await runRawQuery(REIFIER_CONSTRUCT_QUERY, QueryType.CONSTRUCT, RDFMimeType.TURTLE);
      expect(text).toMatch(/rdf:reifies <<\( \S*alice>? \S*knows>? \S*bob>? \)>>/);
      expect(text).toMatch(/rdf:reifies <<\( \S*carol>? \S*name>? "Carol" \)>>/);
    });

    test('Should return the triple terms in SPARQL JSON', async () => {
      const text = await runRawQuery(SELECT_QUERY, QueryType.SELECT, RDFMimeType.SPARQL_RESULTS_JSON);
      expect(text.trim()).toEqual(Utils.loadFile('./data/rdf12/expected_response_sparql_json.txt').trim());
    });

    test('Should return the triple terms in SPARQL TSV', async () => {
      const text = await runRawQuery(SELECT_QUERY, QueryType.SELECT, RDFMimeType.SPARQL_RESULTS_TSV);
      expect(text.trim()).toEqual(Utils.loadFile('./data/rdf12/expected_response_sparql_tsv.txt').trim());
    });
  });

  describe('JSON-LD', () => {
    test('Should return a triple term as a urn:rdf4j:tripleTerm IRI that TermConverter decodes', async () => {
      const text = await getStatementsAbout(STATEMENT1, RDFMimeType.JSON_LD);
      const [encodedTripleTerm] = text.match(/urn:rdf4j:tripleTerm:[\w=-]+/);
      expect(TermConverter.fromBase64TripleTerm(encodedTripleTerm)).toEqual(TRIPLE_TERM);
    });
  });

  describe('triple terms outside the object position', () => {
    test('Should reject a triple term as the subject with HTTP 400', async () => {
      await expect(getStatementsAbout(TRIPLE_TERM, RDFMimeType.TURTLE))
        .rejects.toMatchObject({response: {status: 400}});
    });
  });

  describe('named graph upload', () => {
    const GRAPH = `${EX}graph1`;

    beforeAll(async () => {
      await rdfClient.addFile(TRIG_FIXTURE, RDFMimeType.TRIG, null, null);
    });

    afterAll(async () => {
      await rdfClient.update(new UpdateQueryPayload().setQuery(`CLEAR GRAPH <${GRAPH}>`));
    });

    test('Should read a triple term uploaded in a TriG named graph', async () => {
      const rows = await runQuery(NAMED_GRAPH_QUERY, QueryType.SELECT, RDFMimeType.SPARQL_RESULTS_JSON);
      expect(rows).toHaveLength(1);
      expect(getVar(rows[0], 'graph').value).toBe(GRAPH);
      expect(getVar(rows[0], 'statement').value).toBe(`${EX}statement3`);
      expectTripleTerm(getVar(rows[0], 'triple'), `${EX}dave`, `${EX}knows`, `${EX}erin`);
    });
  });

  describe('RDF-star Content-Type', () => {
    // New IRIs, so that the suite's beforeAll data cannot make the assertions pass by themselves.
    const RDF_STAR_DATA = `<< <${EX}heidi> <${EX}knows> <${EX}ivan> >> <${EX}confidence> "0.7" .`;
    const HEIDI_QUERY = `
      PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
      SELECT ?statement ?confidence WHERE {
        ?statement rdf:reifies <<( <${EX}heidi> <${EX}knows> <${EX}ivan> )>> ;
          <${EX}confidence> ?confidence .
      }
    `;

    test('Should store RDF-star data sent with the deprecated RDF-star Content-Type as a reifier', async () => {
      const queryHeidi = () => runQuery(HEIDI_QUERY, QueryType.SELECT, RDFMimeType.SPARQL_RESULTS_JSON);

      expect(await queryHeidi()).toHaveLength(0);

      await rdfClient.upload(Readable.from([RDF_STAR_DATA]), RDFMimeType.TURTLE_STAR, null, null);

      const rows = await queryHeidi();
      expect(rows).toHaveLength(1);
      expect(getVar(rows[0], 'confidence').value).toBe('0.7');
    });
  });

  describe('DELETE with RDF-star data', () => {
    const RDF_STAR_DATA = `<< <${EX}frank> <${EX}knows> <${EX}grace> >> <${EX}confidence> "0.8" .`;
    const REIFIER_QUERY = `
      PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
      SELECT ?statement WHERE {
        ?statement rdf:reifies <<( <${EX}frank> <${EX}knows> <${EX}grace> )>>
      }
    `;

    function countReifiers() {
      return runQuery(REIFIER_QUERY, QueryType.SELECT, RDFMimeType.SPARQL_RESULTS_JSON)
        .then((rows) => rows.length);
    }

    test('Should return 200 but remove nothing when the same RDF-star data is deleted in a transaction', async () => {
      await rdfClient.upload(Readable.from([RDF_STAR_DATA]), RDFMimeType.TURTLE_STAR, null, null);
      expect(await countReifiers()).toEqual(1);

      const transaction = await rdfClient.beginTransaction();
      await transaction.deleteData(RDF_STAR_DATA);
      await transaction.commit();

      expect(await countReifiers()).toEqual(1);
    });
  });
});
