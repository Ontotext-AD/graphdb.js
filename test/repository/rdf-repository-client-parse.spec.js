const HttpClient = require('http/http-client');
const RDFRepositoryClient = require('repository/rdf-repository-client');
const RepositoryClientConfig = require('repository/repository-client-config');
const RDFMimeType = require('http/rdf-mime-type');
const TurtleParser = require('parser/turtle-parser');
const RDFXmlParser = require('parser/rdfxml-parser');
const {Readable} = require('stream');

const httpClientStub = require('../http/http-client.stub');

jest.mock('http/http-client');

const TURTLE = '<http://e/s> <http://e/p> "Title"@ar--rtl .';

describe('RDFRepositoryClient - parse', () => {
  let repository;

  beforeEach(() => {
    HttpClient.mockImplementation(() => httpClientStub());
    const config = new RepositoryClientConfig('http://host')
      .setEndpoints(['http://host/repositories/repo1']);
    repository = new RDFRepositoryClient(config);
    repository.registerParser(new TurtleParser());
    repository.registerParser(new RDFXmlParser());
  });

  it('should parse a text response with a non-streaming parser', () => {
    const quads = repository.parse(TURTLE, RDFMimeType.TURTLE);

    expect(quads).toHaveLength(1);
    expect(quads[0].object.value).toBe('Title');
    expect(quads[0].object.direction).toBe('rtl');
  });

  it('should read a response stream before parsing it with a non-streaming parser', () => {
    return repository.parse(Readable.from([TURTLE]), RDFMimeType.TURTLE).then((quads) => {
      expect(quads).toHaveLength(1);
      expect(quads[0].object.language).toBe('ar');
      expect(quads[0].object.direction).toBe('rtl');
    });
  });

  it('should pass a stream to a streaming parser without reading it as text', () => {
    const emptyRdfXml = '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/>';
    const parsed = repository.parse(Readable.from([emptyRdfXml]), RDFMimeType.RDF_XML);

    expect(typeof parsed.on).toBe('function');
    return new Promise((resolve, reject) => {
      parsed.on('data', () => {});
      parsed.on('error', reject);
      parsed.on('end', resolve);
    });
  });

  it('should return the content untouched when no parser is registered for the type', () => {
    const stream = Readable.from([TURTLE]);

    expect(repository.parse(stream, RDFMimeType.N_TRIPLES)).toBe(stream);
  });
});
