const HttpClient = require('http/http-client');
const RDFRepositoryClient = require('repository/rdf-repository-client');
const RepositoryClientConfig = require('repository/repository-client-config');
const GetStatementsPayload = require('repository/get-statements-payload');
const GetQueryPayload = require('query/get-query-payload');
const QueryType = require('query/query-type');
const RDFMimeType = require('http/rdf-mime-type');
const RdfVersion = require('http/rdf-version');

const httpClientStub = require('../http/http-client.stub');

jest.mock('http/http-client');

describe('RDFRepositoryClient - RDF version', () => {
  let config;
  let repository;
  let httpRequest;

  beforeEach(() => {
    HttpClient.mockImplementation(() => httpClientStub());
    config = new RepositoryClientConfig('http://host')
      .setEndpoints(['http://host/repositories/repo1']);
  });

  function createRepository() {
    repository = new RDFRepositoryClient(config);
    httpRequest = repository.httpClients[0].request;
  }

  function sentAccept() {
    return httpRequest.mock.calls[0][0].getHeaders().Accept;
  }

  function statementsPayload(responseType, rdfVersion) {
    return new GetStatementsPayload()
      .setResponseType(responseType)
      .setRdfVersion(rdfVersion);
  }

  function constructPayload(rdfVersion) {
    return new GetQueryPayload()
      .setQuery('construct {?s ?p ?o} where {?s ?p ?o}')
      .setQueryType(QueryType.CONSTRUCT)
      .setResponseType(RDFMimeType.TURTLE)
      .setRdfVersion(rdfVersion);
  }

  function describePayload(rdfVersion) {
    return new GetQueryPayload()
      .setQuery('describe <http://example.com/subject>')
      .setQueryType(QueryType.DESCRIBE)
      .setResponseType(RDFMimeType.TURTLE)
      .setRdfVersion(rdfVersion);
  }

  describe('Accept header of reading statements', () => {
    test('should send the client RDF version for an RDF format', () => {
      config.setRdfVersion(RdfVersion.RDF_1_1);
      createRepository();

      return repository.get(statementsPayload(RDFMimeType.TURTLE))
        .then(() => {
          expect(sentAccept()).toEqual('text/turtle;version=1.1');
        });
    });

    test('should prefer the payload RDF version over the client version', () => {
      config.setRdfVersion(RdfVersion.RDF_1_1);
      createRepository();

      return repository.get(statementsPayload(RDFMimeType.TURTLE,
        RdfVersion.RDF_1_2)).then(() => {
        expect(sentAccept()).toEqual('text/turtle;version=1.2');
      });
    });

    test('should add the version to the RDF format of a response type with parameters', () => {
      config.setRdfVersion(RdfVersion.RDF_1_1);
      createRepository();

      return repository.get(statementsPayload(
        'text/turtle;charset=UTF-8, application/sparql-results+json;q=0.9'))
        .then(() => {
          expect(sentAccept()).toEqual(
            'text/turtle;version=1.1;charset=UTF-8, application/sparql-results+json;q=0.9');
        });
    });

    test('should send the Accept header without a version when none is set',
      () => {
        createRepository();

        return repository.get(statementsPayload(RDFMimeType.TURTLE))
          .then(() => {
            expect(sentAccept()).toEqual('text/turtle');
          });
      });
  });

  describe('Accept header of downloading statements', () => {
    test('should send the client RDF version for an RDF format', () => {
      config.setRdfVersion(RdfVersion.RDF_1_2_BASIC);
      createRepository();

      return repository.download(statementsPayload(RDFMimeType.N_TRIPLES))
        .then(() => {
          expect(sentAccept()).toEqual('application/n-triples;version=1.2-basic');
        });
    });
  });

  describe('Accept header of queries', () => {
    test('should send the client RDF version for CONSTRUCT', () => {
      config.setRdfVersion(RdfVersion.RDF_1_1);
      createRepository();

      return repository.query(constructPayload()).then(() => {
        expect(sentAccept()).toEqual('text/turtle;version=1.1');
      });
    });

    test('should prefer the payload RDF version for CONSTRUCT', () => {
      config.setRdfVersion(RdfVersion.RDF_1_1);
      createRepository();

      return repository.query(constructPayload(RdfVersion.RDF_1_2))
        .then(() => {
          expect(sentAccept()).toEqual('text/turtle;version=1.2');
        });
    });

    test('should send the client RDF version for DESCRIBE', () => {
      config.setRdfVersion(RdfVersion.RDF_1_1);
      createRepository();

      return repository.query(describePayload()).then(() => {
        expect(sentAccept()).toEqual('text/turtle;version=1.1');
      });
    });

    test('should prefer the payload RDF version for DESCRIBE', () => {
      config.setRdfVersion(RdfVersion.RDF_1_1);
      createRepository();

      return repository.query(describePayload(RdfVersion.RDF_1_2))
        .then(() => {
          expect(sentAccept()).toEqual('text/turtle;version=1.2');
        });
    });

    test('should never send a version for SPARQL results', () => {
      config.setRdfVersion(RdfVersion.RDF_1_1);
      createRepository();

      const payload = new GetQueryPayload()
        .setQuery('select * where {?s ?p ?o}')
        .setQueryType(QueryType.SELECT)
        .setResponseType(RDFMimeType.SPARQL_RESULTS_JSON);

      return repository.query(payload).then(() => {
        expect(sentAccept()).toEqual('application/sparql-results+json');
      });
    });
  });

  describe('Accept header of a transaction', () => {
    test('should send the client RDF version from a transaction', () => {
      const transactionUrl = 'http://host/repositories/repo1/transactions/1';
      config.setRdfVersion(RdfVersion.RDF_1_1);
      createRepository();
      httpRequest.mockResolvedValue({headers: {location: transactionUrl}});

      return repository.beginTransaction().then((transaction) => {
        const transactionRequest = transaction.httpClients[0].request;
        return transaction.get(statementsPayload(RDFMimeType.TURTLE))
          .then(() => {
            const requestBuilder = transactionRequest.mock.calls[0][0];
            expect(requestBuilder.getHeaders().Accept)
              .toEqual('text/turtle;version=1.1');
          });
      });
    });
  });
});
