const {RDFRepositoryClient, RepositoryClientConfig, GetStatementsPayload} = require('graphdb').repository;
const {UpdateQueryPayload} = require('graphdb').query;
const {RDFMimeType, RdfVersion} = require('graphdb').http;
const N3 = require('n3');
const Utils = require('utils.js');
const Config = require('config.js');

/**
 * Reads RDF 1.2 directional language-tagged strings (such as "Hello"@en--ltr) back from GraphDB 12 with each RDF version
 * the client can ask for. RDF 1.2 and 1.2-basic keep the direction on the literal. RDF 1.1 has no direction, so GraphDB
 * encodes it in an i18n datatype (such as https://www.w3.org/ns/i18n#en_ltr).
 */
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

// --- helpers -----------------------------------------------------------------------------------------------------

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

// --- assertions --------------------------------------------------------------------------------------------------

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
    return Utils.deleteRepo('Test_repo');
  });

  describe('getStatements', () => {
    test.each(TURTLE_VERSIONS)('Should read directional literals with %s from the client version', async (name, rdfVersion, expectation) => {
      const text = await getStatements(clientWithVersion(rdfVersion), RDFMimeType.TURTLE);
      expect(text.length).toBeGreaterThan(0);
      expectation(await parseTurtle(text));
    });

    test('Should prefer the RDF version of the payload over the client version', async () => {
      const text = await getStatements(clientWithVersion(RdfVersion.RDF_1_1), RDFMimeType.TURTLE, RdfVersion.RDF_1_2);
      expectDirectionKept(await parseTurtle(text));
    });
  });
});
