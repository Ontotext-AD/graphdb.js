const BaseRepositoryClient = require('repository/base-repository-client');
const RepositoryClientConfig = require('repository/repository-client-config');
const HttpClient = require('http/http-client');
const TurtleParser = require('parser/turtle-parser');
const JsonLDParser = require('parser/jsonld-parser');
const RDFMimeType = require('http/rdf-mime-type');
const httpClientStub = require('../http/http-client.stub');
const testUtils = require('../utils');
const {Readable} = require('stream');

jest.mock('http/http-client');

describe('BaseRepositoryClient.parse()', () => {
  let repositoryClient;

  beforeEach(() => {
    HttpClient.mockImplementation(() => httpClientStub());
    repositoryClient = new BaseRepositoryClient(
        new RepositoryClientConfig('http://localhost:7200').setEndpoints(['http://localhost:7200/repositories/test']));
    repositoryClient.registerParser(new TurtleParser());
    repositoryClient.registerParser(new JsonLDParser());
  });

  test('should parse a string with a non-streaming parser', () => {
    const quads = repositoryClient.parse(
        '<http://ex.org/s> <http://ex.org/p> <<( <http://ex.org/a> <http://ex.org/b> <http://ex.org/c> )>> .',
        RDFMimeType.TURTLE);

    expect(quads.length).toEqual(1);
    expect(quads[0].object.termType).toEqual('Quad');
  });

  test('should return a string unchanged for a streaming parser', () => {
    const content = '{"@id": "http://ex.org/s"}';

    expect(repositoryClient.parse(content, RDFMimeType.JSON_LD)).toEqual(content);
  });

  test('should parse a stream with a streaming parser', () => {
    const content = JSON.stringify({'@id': 'http://ex.org/s', 'http://ex.org/p': {'@id': 'http://ex.org/o'}});

    return testUtils.readObjectsStream(
        repositoryClient.parse(Readable.from([content]), RDFMimeType.JSON_LD)).then((quads) => {
      expect(quads.length).toEqual(1);
      expect(quads[0].object.value).toEqual('http://ex.org/o');
    });
  });
});
