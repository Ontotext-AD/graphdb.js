const {RDFRepositoryClient, RepositoryClientConfig, GetStatementsPayload} = require('graphdb').repository;
const {GetQueryPayload, UpdateQueryPayload, QueryType, QueryLanguage} = require('graphdb').query;
const {RDFMimeType, RdfVersion} = require('graphdb').http;
const {SparqlJsonParser} = require('sparqljson-parse');
const N3 = require('n3');
const Utils = require('utils.js');
const Config = require('config.js');

/**
 * Reads RDF 1.2 triple terms back from GraphDB 12 with each RDF version the client can ask for. RDF 1.2 keeps the triple
 * terms, while RDF 1.1 and 1.2-basic convert them to the basic encoding (rdf:propositionFormSubject and so on).
 * SPARQL results are not converted, so SELECT returns triple terms whatever the version.
 * Downloads and transactions follow the same rules as getStatements: the client's version applies unless the payload
 * sets one.
 */
const EX = 'http://example.com/';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const RDF_REIFIES = `${RDF}reifies`;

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
 * Creates a client for the test repository. An undefined version leaves the choice to the server.
 */
function clientWithVersion(rdfVersion) {
  const config = new RepositoryClientConfig(Config.serverAddress)
    .setEndpoints([`${Config.serverAddress}/repositories/Test_repo`])
    .setRdfVersion(rdfVersion);
  return new RDFRepositoryClient(config);
}

function getStatements(client, mimeType, rdfVersion) {
  const payload = new GetStatementsPayload()
    .setResponseType(mimeType)
    .setRdfVersion(rdfVersion);
  return client.get(payload).then(toText);
}

function download(client, mimeType, rdfVersion) {
  const payload = new GetStatementsPayload()
    .setResponseType(mimeType)
    .setRdfVersion(rdfVersion);
  return client.download(payload).then((stream) => Utils.readStream(stream));
}

/**
 * Runs a read in a transaction and rolls the transaction back, so the test leaves no transaction open.
 */
async function inTransaction(client, read) {
  const transaction = await client.beginTransaction();
  try {
    return await read(transaction);
  } finally {
    await transaction.rollback();
  }
}

function runQuery(client, query, queryType, mimeType, rdfVersion) {
  const payload = new GetQueryPayload()
    .setQuery(query)
    .setQueryType(queryType)
    .setResponseType(mimeType)
    .setQueryLn(QueryLanguage.SPARQL)
    .setRdfVersion(rdfVersion);
  return client.query(payload).then((response) => {
    if (response && typeof response.on === 'function') {
      return Utils.readStream(response);
    }
    return response;
  }).then(toText);
}

/**
 * Normalizes the response body to text. The client may hand back a string, a Buffer or an already parsed JSON value.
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

function parseTurtle(text) {
  return Promise.resolve(new N3.Parser({format: 'text/turtle'}).parse(text));
}

function parseSparqlJson(text) {
  return Promise.resolve(new SparqlJsonParser().parseJsonResults(JSON.parse(text)));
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

// RDF 1.2: the triple terms are read as Quad terms in object position.
function expectTripleTermsKept(quads) {
  const reified = (reifier) => {
    const reification = quads.find((q) => q.subject.value === reifier && q.predicate.value === RDF_REIFIES);
    return reification && reification.object;
  };
  expectTripleTerm(reified(`${EX}statement1`), `${EX}alice`, `${EX}knows`, `${EX}bob`);
  expectTripleTerm(reified(`${EX}statement2`), `${EX}carol`, `${EX}name`, 'Carol');
}

// RDF 1.1 and 1.2-basic: no triple term is left, the reifier is a blank node that holds the proposition form.
function expectBasicEncoding(quads) {
  const quadTerms = quads.filter((q) => q.subject.termType === 'Quad' || q.object.termType === 'Quad');
  expect(quadTerms).toHaveLength(0);

  const reifier = quads.find((q) => q.subject.value === `${EX}statement1` && q.predicate.value === RDF_REIFIES).object;
  expect(reifier.termType).toBe('BlankNode');

  const formValue = (name) => quads.find((q) => q.subject.equals(reifier) && q.predicate.value === `${RDF}${name}`).object.value;
  expect(formValue('propositionFormSubject')).toBe(`${EX}alice`);
  expect(formValue('propositionFormPredicate')).toBe(`${EX}knows`);
  expect(formValue('propositionFormObject')).toBe(`${EX}bob`);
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

// [name, RDF version, expectation on the parsed Turtle]
const TURTLE_VERSIONS = [
  ['RDF 1.1', RdfVersion.RDF_1_1, expectBasicEncoding],
  ['RDF 1.2-basic', RdfVersion.RDF_1_2_BASIC, expectBasicEncoding],
  ['RDF 1.2', RdfVersion.RDF_1_2, expectTripleTermsKept]
];

describe('RDF version of the RDF responses', () => {
  beforeAll(async () => {
    await Utils.createRepo(Config.testRepoPath);
    await clientWithVersion().update(new UpdateQueryPayload().setQuery(INSERT_QUERY));
  });

  afterAll(() => {
    return Utils.deleteRepo('Test_repo');
  });

  describe('getStatements', () => {
    test.each(TURTLE_VERSIONS)('Should read triple terms with %s from the client version', async (name, rdfVersion, expectation) => {
      const text = await getStatements(clientWithVersion(rdfVersion), RDFMimeType.TURTLE);
      expect(text.length).toBeGreaterThan(0);
      expectation(await parseTurtle(text));
    });

    test('Should prefer the RDF version of the payload over the client version', async () => {
      const text = await getStatements(clientWithVersion(RdfVersion.RDF_1_1), RDFMimeType.TURTLE, RdfVersion.RDF_1_2);
      expectTripleTermsKept(await parseTurtle(text));
    });
  });

  describe('CONSTRUCT', () => {
    test.each(TURTLE_VERSIONS)('Should read triple terms with %s from the payload version', async (name, rdfVersion, expectation) => {
      const text = await runQuery(clientWithVersion(), CONSTRUCT_QUERY, QueryType.CONSTRUCT, RDFMimeType.TURTLE, rdfVersion);
      expect(text.length).toBeGreaterThan(0);
      expectation(await parseTurtle(text));
    });
  });

  describe('SELECT', () => {
    test('Should return triple terms whatever the RDF version', async () => {
      const text = await runQuery(clientWithVersion(RdfVersion.RDF_1_1), SELECT_QUERY, QueryType.SELECT,
        RDFMimeType.SPARQL_RESULTS_JSON);
      expectSelectRows(await parseSparqlJson(text));
    });
  });

  describe('download', () => {
    test.each(TURTLE_VERSIONS)('Should download triple terms with %s from the client version', async (name, rdfVersion, expectation) => {
      const text = await download(clientWithVersion(rdfVersion), RDFMimeType.TURTLE);
      expect(text.length).toBeGreaterThan(0);
      expectation(await parseTurtle(text));
    });

    test('Should prefer the RDF version of the payload over the client version', async () => {
      const text = await download(clientWithVersion(RdfVersion.RDF_1_1), RDFMimeType.TURTLE, RdfVersion.RDF_1_2);
      expectTripleTermsKept(await parseTurtle(text));
    });
  });

  describe('transactions', () => {
    test.each(TURTLE_VERSIONS)('Should read triple terms with %s in a transaction from the client version', async (name, rdfVersion, expectation) => {
      const text = await inTransaction(clientWithVersion(rdfVersion),
        (transaction) => getStatements(transaction, RDFMimeType.TURTLE));
      expect(text.length).toBeGreaterThan(0);
      expectation(await parseTurtle(text));
    });

    test.each(TURTLE_VERSIONS)('Should download triple terms with %s in a transaction from the client version', async (name, rdfVersion, expectation) => {
      const text = await inTransaction(clientWithVersion(rdfVersion),
        (transaction) => download(transaction, RDFMimeType.TURTLE));
      expect(text.length).toBeGreaterThan(0);
      expectation(await parseTurtle(text));
    });
  });
});
