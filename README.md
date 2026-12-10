# graphdb.js

[![Build Status](https://new-jenkins.ontotext.com/buildStatus/icon?job=PRO%2FGraphDB+UI+Jobs%2Fgraphdb.js%2Fgraphdb.js%2Fmaster)](https://new-jenkins.ontotext.com/job/PRO/job/GraphDB%20UI%20Jobs/job/graphdb.js/job/graphdb.js/job/master/)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=Ontotext-AD_graphdb.js&metric=coverage)](https://sonarcloud.io/dashboard?id=Ontotext-AD_graphdb.js)
[![install size](https://packagephobia.now.sh/badge?p=graphdb)](https://packagephobia.now.sh/result?p=graphdb)
[![npm version](https://badge.fury.io/js/graphdb.svg)](https://badge.fury.io/js/graphdb)

A GraphDB and RDF4J data access library written in JavaScript to be used in Node.js.  

## Installation

### Prerequisites
* Node.js >= 20, tested with Node.js 22
* NPM ([npm](https://npmjs.org/))

```
npm install graphdb
```

## Development

*Library documentation* can be found [here](https://ontotext-ad.github.io/graphdb.js/)

The library is written in ES2016. During the build process source files `src/`
are transpiled to ES2015 and copied to `lib/` directory.

A typescript definition file `index.d.ts` is generated in the `lib/` as well.

Documentation is generated in `docs/` from the JSDoc annotations in the source
code.

### Project Structure

* `src` : The source code of the library.
* `test` : Unit and component level tests written with Jest.
* `lib` : Transpiled but files are built here when the library is published to npm.
* `docs` : Documentation generated with JSDoc when the library is published to npm.
* `src/index.js` : The library external API exporting main functional classes. This is also present in `lib`.
* `lib/index.d.ts` : The typescript definitions generated when the library is published to npm.
* `scripts` : Service scripts related to building, publishing and so on.

### Setup Environment

* Checkout or clone the project.
* Make sure prerequisites are covered: node js and npm must be present and versions
should be supported.
* Enter the project directory and execute

```
npm install
```

### Running Tests
After any change the tests should be run and check if any existing functionality
is not broken in result.

```
npm run test
```

or constantly watching for changes in source files and tests and re-execute the 
test suite

```
npm run test:watch
```

### Running e2e test locally
This will pack the project locally, install it and run all e2e test against it.
```
npm run e2e:run
```

or run a single e2e spec file
```
npm run e2e:run -t '{test_file_name.spec.js}'
```

### Checking the codestyle

The library uses Google [style](https://google.github.io/styleguide/jsguide.html) 
in conjunction with ESLint's recommended ruleset.

```
npm run lint
```

### Testing the packaging

Library is managed by NPM package manager. During publishing npm consults the 
`.gitignore`, `.npmignore` and `package.json#files` property in order to decide 
which resources should be published. If any change in the project structure, 
`.gitignore` or `.npmignore` is made, then publishing must be verified in order
to be guaranteed that needed sources will be properly published.
The packaging could be verified using the `npm pack` command which generates 
a `*.tgz` archive in the project root. The archive should contain only the needed
resources.
Furture the archive could be used as a source for `npm install` where the path
pointing the archive is provided.

### Publishing

* Increase the package version.
```
npm version patch|minor|major
```
* Login in npm.
```
npm login
```
* Publish package in npm.
```
npm publish
```

## Usage

GraphDB supports two REST APIs for working with RDF data: the RDF4J REST API and the GraphDB API.
Two classes are used to interact with these APIs: `ServerClient` and `GraphDBServerClient`.

GraphDB allows connections to remote locations and data sources from a GraphDB instance.
Locations represent individual servers or endpoints that store data.
These can be other GraphDB instances or remote endpoints and can be attached, edited, and detached as needed.

### ServerClient

The `ServerClient` implements the RDF4J REST API and handles server-level operations,
such as retrieving a list of available repositories, accessing a specific repository,
and deleting repositories. It works only with a local instance of GraphDB.

To use the `ServerClient`, it must first be configured with `ServerClientConfig`.

* Configure `ServerClient`

```javascript
const {ServerClient, ServerClientConfig} = require('graphdb').server;
const {RDFMimeType} = require('graphdb').http;

const serverConfig = new ServerClientConfig('http://rdf4j-compliant-server/')
    .setTimeout(5000)
    .setHeaders({
        'Accept': RDFMimeType.SPARQL_RESULTS_JSON
    })
    .setKeepAlive(true);

const server = new ServerClient(serverConfig);
```

When created, configurations receive the following default parameters:
```javascript
    /**
    * The Server client configuration constructor
    * sets configuration default value to 
    * timeout = 10000,
    * keepAlive = true
    */
```

*  Fetch repository ids

```javascript
server.getRepositoryIDs().then(ids => {
    // work with ids
}).catch(err => console.log(err));
```

* Check if repository with given name exists

```javascript
server.hasRepository('repository-name').then(exists => {
    if (exists) {
        // repository exists -> delete it for example
    }
}).catch(err => console.log(err));
```

* Delete repository with given name

```javascript
server.deleteRepository('repository-name').then(() => {
    // successfully deleted
}).catch(err => console.log(err));
```

* Although a repository instance can be created using a constructor which can be
seen in the examples below a client could obtain an instance of `RDFRepositoryClient` 
through the server client

```javascript
server.getRepository('repository-name', repositoryClientConfig).then(repository => {
    // repository is a configured RDFRepositoryClient instance
}).catch(err => console.log(err));
```

`GraphDBServerClient.getRepository(id, location)` builds the
`RepositoryClientConfig` from the server client's own endpoint, timeout,
keep-alive and credentials, so it needs no configuration parameter;
the optional `location` addresses a repository on a remote location.

### GraphDBServerClient

The `GraphDBServerClient` extends the functionality of `ServerClient` by enabling operations with remote locations.

It is used to automate security user management, including adding, editing, and removing users. 
Additionally, it allows adding, editing, or removing repositories from any attached location.

* Setup client
```javascript
// Import all classes needed for work
const {GraphDBServerClient, ServerClientConfig} = require('graphdb').server; 
// Instance the server configuration
const serverConfig = new ServerClientConfig('http://GraphDB-server/')
    .useGdbTokenAuthentication('admin', 'root');
// Instance the server client
const serverClient = new GraphDBServerClient(serverConfig);
```

* Create, read, update, delete user
```javascript
 // create 
 serverClient.createUser('test_user', '123456');
 // update
 serverClient.updateUser('test_user', '111222');
 // read
 serverClient.getUser('test_user');
 // read all users; resolves to an array of UserResponse
 serverClient.getUsers();
 //delete user
 serverClient.deleteUser('test_user'); 
```
* Grant a user role and additional permissions.
Each user has one user role: `ROLE_USER`, `ROLE_MONITORING`, `ROLE_REPO_MANAGER`, `ROLE_ADMIN` or `ROLE_CLUSTER`.
A `ROLE_USER` can also get additional permissions for a repository: read (`READ_REPO_`), write (`WRITE_REPO_`)
and, since GraphDB 11.5, maintain (`MAINTAIN_REPO_`), which lets the user restart the repository and edit its
permissions, but not delete it. Write requires read, and maintain requires read and write for the same repository.
The `:GRAPHQL` suffix limits a read or write permission to GraphQL, e.g. `READ_REPO_Test_repo:GRAPHQL`.
Custom roles for fine-grained access control use the `CUSTOM_` prefix.
See [User roles and permissions](https://graphdb.ontotext.com/documentation/11.5/user-roles-and-permissions.html).
The `Authority` enum holds these values.
```javascript
 const {Authority} = require('graphdb').security;
 serverClient.createUser('test_user', '123456', [
   Authority.USER,
   Authority.READ_REPO_PREFIX + 'Test_repo',
   Authority.WRITE_REPO_PREFIX + 'Test_repo',
   Authority.MAINTAIN_REPO_PREFIX + 'Test_repo'
 ]);
```
* Update user application settings data
```javascript
 // Import application settings class
  const {AppSettings} = require('graphdb').server;
 // Use with extreme caution, as the changes that are made to the
 // application settings may possibly change the behavior of the
 // GraphDB Workbench for the logged-in user or for all users
 // if logged in as admin.
  const newAppSettings = new AppSettings({DEFAULT_INFERENCE: true, DEFAULT_SAMEAS: true, IGNORE_SHARED_QUERIES: true, EXECUTE_COUNT: false});
  return serverClient.updateUserData('test_user', '111222', newAppSettings);
```

* Fetch repository ids
  - From a local GraphDB instance:
    ```javascript
      serverClient.getRepositories().then((response) => {
        console.log(response.getRepositoryIds());
        // [ 'Test_repo' ]
      });
    ```
  - From a remote GraphDB instance:
    ```javascript
      serverClient.getRepositories('http://remote-GraphDB-server').then((response) => {
        console.log(response.getRepositoryIds());
        // [ 'Test_repo' ]
      });
    ```
  - From all locations (local and remote), grouped by location:
    ```javascript
      serverClient.getAllRepositories().then((response) => {
        console.log(response.getRepositoriesByLocation());
        // { '': [ { id: 'Test_repo', ... } ], 'http://remote-GraphDB-server': [ { id: 'Remote_repo', ... } ] }
      });
    ```

* Check if a repository with the given name exists

  - From a local GraphDB instance:
    ```javascript
      server.hasRepository('Test_repo').then(exists => {
        if (exists) {
            // Repository exists -> delete it, for example
        }
      }).catch(err => console.log(err));
    ```
  - From a remote GraphDB instance:
    ```javascript
      server.hasRepository('Test_repo', 'http://remote-GraphDB-server').then(exists => {
        if (exists) {
            // Repository exists -> delete it, for example
        }
      }).catch(err => console.log(err));
    ```

* Get repo type default config
```javascript
 serverClient.getDefaultConfig(RepositoryType.GRAPHDB).then((config) => {
    // config is a RepositoryConfig instance with properties:
    // config.id, config.location, config.params, config.sesameType, config.title, config.type
    console.log(config.id);
    console.log(config.params);
 });
```

* Get concrete repo configuration 
  - From a local GraphDB instance:
   ```javascript
    serverClient.getRepositoryConfig('Test_repo').then((config) => {
      // config is a RepositoryConfig instance with properties:
      // config.id, config.location, config.params, config.sesameType, config.title, config.type
      console.log(config.id);
      console.log(config.params);
    });
   ```
  - From a remote GraphDB instance:
   ```javascript
    serverClient.getRepositoryConfig('Test_repo', 'http://remote-GraphDB-server').then((config) => {
      console.log(config);
    });
   ```

* Get concrete repo configuration as stream in turtle format.
  - From a local GraphDB instance:
    ```javascript
     serverClient.downloadRepositoryConfig('Test_repo').then((stream) => {
     stream.on('data', (data) => {
          // data contains requested configuration in turtle format
       });
     });
     ```
  - From a remote GraphDB instance:
     ```javascript
     serverClient.downloadRepositoryConfig('Test_repo', 'http://remote-GraphDB-server').then((stream) => {
     stream.on('data', (data) => {
          // data contains requested configuration in turtle format
       });
     });
     ```

* Create repository
  - On a local GraphDB instance:
    ```javascript
      // Import repository configuration class
      const {RepositoryConfig, RepositoryType} = require('graphdb').repository;
      // GraphDB needs all configuration parameters, so start from the default
      // configuration for the repository type
      serverClient.getDefaultConfig(RepositoryType.GRAPHDB)
          .then((defaultConfig) => {
            const config = new RepositoryConfig({id: 'repo_id', location: '', params: defaultConfig.params, sesameType: '', title: 'Repo title', type: RepositoryType.GRAPHDB});
            // Use the configuration to create new repository
            return serverClient.createRepository(config);
          })
          .then(() => {
            // do work
      });
    ```
  - On a remote GraphDB instance:
     ```javascript
      // Import repository configuration class
      const {RepositoryConfig, RepositoryType} = require('graphdb').repository;
      serverClient.getDefaultConfig(RepositoryType.GRAPHDB)
          .then((defaultConfig) => {
            // The location is the remote GraphDB instance where the repository will be created.
            const config = new RepositoryConfig({id: 'repo_id', location: 'http://remote-GraphDB-server', params: defaultConfig.params, sesameType: '', title: 'Repo title', type: RepositoryType.GRAPHDB});
            // Use the configuration to create new repository
            return serverClient.createRepository(config);
          })
          .then(() => {
            // do work
      });
    ```
  - Encrypted at rest (since GraphDB 11.4):
    ```javascript
      const {RepositoryConfig, RepositoryType} = require('graphdb').repository;
      // GraphDB needs all parameters, so start from the default configuration
      serverClient.getDefaultConfig(RepositoryType.GRAPHDB)
          .then((config) => {
            // config is now a RepositoryConfig instance
            const params = config.params;
            params.storageEncryption.value = 'true';
            const encryptedConfig = new RepositoryConfig({id: 'encrypted_repo', location: '', params: params, sesameType: '', title: 'Encrypted repo', type: RepositoryType.GRAPHDB});
            return serverClient.createRepository(encryptedConfig);
          })
          .then(() => {
            // do work
      });
    ```
    The GraphDB instance must have a master key configured with `graphdb.data.encryption.type`
    (`file` or `pkcs12`) and `graphdb.data.encryption.file`, and for `pkcs12` also
    `graphdb.data.encryption.keystore.password` and `graphdb.data.encryption.keystore.alias`.
    Otherwise, the creation is rejected with status `400`. Encryption can be enabled only when the
    repository is created, it cannot be turned on or off later. In a cluster, all nodes must have
    the same master key. See [Encryption at rest](https://graphdb.ontotext.com/documentation/11.5/encryption.html#encryption-at-rest).

* Rotate the data encryption key of an encrypted repository (since GraphDB 11.4).
  New writes use the new key, the existing data stays encrypted with the previous keys.
  ```javascript
    serverClient.rotateDataEncryptionKey('encrypted_repo').then(() => {
      // do work
    });
  ```

* Restart repository. The second argument is an optional remote location.
  ```javascript
    serverClient.restartRepository('repo_id').then(() => {
      // do work
    });
  ```

* Update repository
  - On a local GraphDB instance (use `updateRepository()` to edit existing repositories):
    ```javascript
      // Import repository configuration class
      const {RepositoryConfig} = require('graphdb').repository;  
      // Get current configuration and modify it
      serverClient.getRepositoryConfig('repo_id').then((config) => {
        config.title = 'Updated title';
        // Use the updated configuration to edit the repository
        return serverClient.updateRepository(config);
      })
          .then(() => {
            // do work
      });
    ```
  - On a remote GraphDB instance:
     ```javascript
      const {RepositoryConfig} = require('graphdb').repository;
      serverClient.getRepositoryConfig('repo_id', 'http://remote-GraphDB-server')
          .then((config) => {
            config.title = 'Updated title';
            return serverClient.updateRepository(config);
          })
          .then(() => {
            // do work
      });
    ```

* Delete repository
  - From a local GraphDB instance:
    ```javascript
      serverClient.deleteRepository('new_repo').then(() => {
        // do work  
      });
    ```
  - From a remote GraphDB instance:
    ```javascript
      serverClient.deleteRepository('new_repo', 'http://remote-GraphDB-server').then(() => {
        // do work  
      });
    ```

* Checks if GraphDB security is enabled
```javascript
 serverClient.isSecurityEnabled().then((enabled) => {
   console.log(enabled)
 });
```

* Toggle GraphDB security
```javascript
 // turn security off
 serverClient.toggleSecurity(false);
```

* Check free access state
```javascript
 serverClient.getFreeAccess().then((response) => {
         console.log(response.isEnabled());
 });
```

* Update free access and the additional permissions of the free access user.
Use with extreme caution, as the changes that are made to the application settings may possibly change the behavior of the GraphDB Workbench for all users.
```javascript
 const authorities = [
      'WRITE_REPO_Test_repo',
      'READ_REPO_Test_repo'
    ];
 const appSettings = new AppSettings({DEFAULT_INFERENCE: true, DEFAULT_SAMEAS: true, IGNORE_SHARED_QUERIES: false, EXECUTE_COUNT: true});
 
 serverClient.updateFreeAccess(true, authorities, appSettings);
```

### RDFRepositoryClient

* Instantiating repository client
   - Repository client that interacts with a local GraphDB instance
     ```javascript
      const endpoint = 'http://GDB';
      const readTimeout = 30000;
      const writeTimeout = 30000;
      const config = new RepositoryClientConfig(endpoint)
        .setEndpoints(['http://GDB/repositories/my-repo'])
        .setHeaders({
          'Accept': RDFMimeType.TURTLE
        })
        .setReadTimeout(readTimeout)
        .setWriteTimeout(writeTimeout);
        const repository = new RDFRepositoryClient(config);
     ```
   - Repository endpoints can be relative to the server base URL. Relative
     endpoints are prefixed with the URL passed to the constructor, while
     absolute ones are used unchanged.
     ```javascript
      const config = new RepositoryClientConfig('http://GDB')
        // Resolved to 'http://GDB/repositories/my-repo'
        .setEndpoints(['/repositories/my-repo']);
     ```
   - Repository client that interacts with a remote GraphDB instance
     ```javascript
      const endpoint = 'http://GDB';
      const readTimeout = 30000;
      const writeTimeout = 30000;
      const config = new RepositoryClientConfig(endpoint)
        .setEndpoints(['http://GDB/repositories/my-repo']);
     /**
     * When the `setLocation(location)` method is called on the repository
     * client configuration, it specifies the remote GraphDB repository's location,
     * e.g., `http://graphdb2:7200`.
     */
     config.setLocation('http://remote-GraphDB-server');
     /**
     * Once the client is instantiated, any HTTP request sent through the client will include
     * the custom header `x-graphdb-repository-location`. The value of this header will be
     * the location passed into `setLocation()`.
     * For example, if the location is `http://graphdb2:7200`, each request will include this header:
     * {
     *   'x-graphdb-repository-location': 'http://graphdb2:7200'
     * }
     */
     const repository = new RDFRepositoryClient(config);
     ```
   When created, configurations receive the following default parameters:
   ```javascript
    /**
    * The Repository client configuration constructor
    * sets configuration default value to 
    * defaultRDFMimeType = 'application/sparql-results+json',
    * keepAlive = true,
    * readTimeout = 10000,
    * writeTimeout = 10000
    */
  ```

* Obtaining repository client instance through a ServerClient

```javascript
const {ServerClient, ServerClientConfig} = require('graphdb').server;
const {RepositoryClientConfig} = require('graphdb').repository;

const endpoint = 'http://GDB';
const config = new ServerClientConfig(endpoint);
const server = new ServerClient(config);

const readTimeout = 30000;
const writeTimeout = 30000;

const repositoryClientConfig = new RepositoryClientConfig(endpoint)
    .setEndpoints(['http://GDB/repositories/my-repo'])
    .setReadTimeout(readTimeout)
    .setWriteTimeout(writeTimeout);
return server.getRepository('automotive', repositoryClientConfig)
    .then((rdfRepositoryClient) => {
    // rdfRepositoryClient is a configured instance of RDFRepositoryClient
});
```

#### Reading

Statements could be fetched using the `RDFRepositoryClient.get`, `RDFRepositoryClient.query`, 
`RDFRepositoryClient.download`. 

Every reading method can get the response parsed to data objects according to 
[RDFJS](http://rdf.js.org/data-model-spec/) data model specification (see [Response Parsers](#response-parsers)).

* Reading statements

```javascript
const payload = new GetStatementsPayload()
	.setResponseType(RDFMimeType.RDF_JSON)
	.setSubject('<http://eunis.eea.europa.eu/countries/AZ>')
	.setPredicate('<http://eunis.eea.europa.eu/rdf/schema.rdf#population>')
	.setObject('"7931000"^^http://www.w3.org/2001/XMLSchema#integer')
	.setContext('<http://example.org/graph3>')
	.setInference(true);

return repository.get(payload).then((data) => {
	// data contains requested staments in rdf json format
});
```

With the response type `RDFMimeType.BINARY_RDF`, `get` resolves with a `Buffer` holding the binary RDF data.

* Downloading data from repository by consuming a WritableStream

```javascript
const dest = __dirname + '/statements.ttl';
const output = fs.createWriteStream(dest);
const payload = new GetStatementsPayload()
    .setResponseType(RDFMimeType.TURTLE)
    .get();
repository.download(payload).then((response) => {
    response.on('data', (chunk) => {
        output.write(new Buffer(chunk));
    });
    response.on('end', () => {
        output.end();
    });
});
```

* Query evaluation against a sparql endpoint

 * SELECT query returning data objects

```javascript
repository.registerParser(new SparqlXmlResultParser());

const payload = new GetQueryPayload()
  .setQuery('select * where {?s ?p ?o}')
  .setQueryType(QueryType.SELECT)
  .setResponseType(RDFMimeType.SPARQL_RESULTS_XML)
  .setLimit(100);

return repository.query(payload).then((stream) => {
  stream.on('data', (bindings) => {
    // the bindings stream converted to data objects with the registered parser
  });
  stream.on('end', () => {
    // handle end of the stream
  });
});
```

 * ASK query returning a boolean result

```javascript
const payload = new GetQueryPayload()
  .setQuery('ask {?s ?p ?o}')
  .setQueryType(QueryType.ASK)
  .setResponseType(RDFMimeType.BOOLEAN_RESULT);

return repository.query(payload).then((data) => {
  // data => true|false
});
```

#### RDF version

GraphDB returns RDF data in the version set by the server's `graphdb.default.rdf.writer.version` setting, which is RDF 1.2 by default.
graphdb.js does not ask for a version unless one is set, so the server default applies.
To ask for another version, set an `RdfVersion` on the client configuration, which applies to every request, or on a single `GetStatementsPayload` or `GetQueryPayload`. The payload's version wins over the client's, and a transaction inherits the client's version.

```javascript
const config = new RepositoryClientConfig(endpoint)
  .setEndpoints(['http://GDB/repositories/my-repo'])
  .setRdfVersion(RdfVersion.RDF_1_1);

const payload = new GetStatementsPayload()
  .setResponseType(RDFMimeType.TURTLE)
  .setRdfVersion(RdfVersion.RDF_1_2);
```

With `RdfVersion.RDF_1_1` and `RdfVersion.RDF_1_2_BASIC`, triple terms are converted to the basic encoding: a blank node with `rdf:propositionFormSubject`, `rdf:propositionFormPredicate` and `rdf:propositionFormObject`.

The version applies to RDF formats only. GraphDB does not convert SPARQL results, so `SELECT` and `ASK` results can contain triple terms whatever the version. To get RDF 1.1 data from a query, use a `CONSTRUCT` query.

#### Writing

* Adding data to repository (POST) using ReadStream

```javascript
const contentType = RDFMimeType.TURTLE;
const turtleFile = __dirname + '/statements.ttl';
fs.readFile(turtleFile, (err, stream) => {
    repository.upload(stream, contentType).catch((e) => console.log(e));
});
```

* Overwriting data in repository (PUT) using ReadStream. Replaces all statements, or only those in the given context

```javascript
const contentType = RDFMimeType.TURTLE;
const file = __dirname + '/statements-overwrite.ttl';
fs.readFile(file, (err, stream) => {
    repository.overwrite(stream, contentType).catch((e) => console.log(e));
});
```

* Adding a literal with a language and an RDF 1.2 base direction (`"Title"@ar--rtl`). The direction is `ltr` or `rtl` and requires a language. Requires GraphDB 12. The data type is `RDF.DIR_LANG_STRING` (`rdf:dirLangString`), which also requires a direction

```javascript
const payload = new AddStatementPayload()
  .setSubject('http://domain/resource/resource-1')
  .setPredicate('http://domain/property/title')
  .setObjectLiteral('العنوان', RDF.DIR_LANG_STRING, 'ar', 'rtl');
// or
// .setObjectLiteral('العنوان', XSD.STRING, 'ar', 'rtl');
// .setObject('العنوان').setLanguage('ar').setDirection('rtl');

return repository.add(payload).then(() => {
    // do work
});
```

* Executing a sparql update query

```javascript
const payload = new UpdateQueryPayload()
  .setQuery('INSERT {?s ?p ?o} WHERE {?s ?p ?o}')
  .setContentType(QueryContentType.X_WWW_FORM_URLENCODED)
  .setInference(true)
  .setTimeout(5);

return repository.update(payload).then(() => {
    // repository should have been updated at this point
});
```

#### Deleting

* Delete statement from given context

```javascript
repository.deleteStatements(subj, pred, obj, contexts).then(() => {
    // do work
});
```

* Delete the statements contained in Turtle or TriG formatted data. The
  deletion runs in its own transaction, which is committed on success and
  rolled back on failure.

```javascript
const turtleData = fs.readFileSync(__dirname + '/statements.ttl', 'utf8');
repository.deleteData(turtleData).then(() => {
    // do work
});
```

#### Value bindings
Value bindings can be added using the `addBinding()` method.

The binding variable must be an N-Triple (RDF triple, URI, blank node or literal).

* For literals a language tag or data type can be specified.
```javascript
const payload = new GetQueryPayload()
  .setQuery(query)
  .setQueryType(QueryType.SELECT)
  // Simple string literal
  .addBinding('name', "24")
  // Literal with specified data type
  .addBinding('age', "\"24\"^^<http:\/\/www.w3.org\/2001\/XMLSchema#int>")
  // Literal with specified language tag according to RFC 3066
  .addBinding('name', "\"abc\"@en-gb")
  // Literal with a language and an RDF 1.2 base direction
  .addBinding('name', "\"abc\"@ar--rtl");
```

### Transactions

Repository operations can be executed in transaction. In order to work with 
transactions the `TransactionalRepositoryClient` is used.

#### Starting a transaction

`RDFRepositoryClient` can initiate a transaction via `beginTransaction()` which 
produces an instance of `TransactionalRepositoryClient`. 

Each started transaction allows to be committed or rolled back by using 
respectively `commit()` and `rollback()`

The following is a short use example of a transaction:
```javascript
const turtlePath = __dirname + '/statements.ttl';

let transactionClient;
return repository.beginTransaction().then((transaction) => {
  transactionClient = transaction;
  return transactionClient.addFile(turtlePath);
}).then(() => {
  // File upload was successful, commit the changes
  return transactionClient.commit();
}).catch((e) => {
  console.log(e);
  if (transactionClient) {
    // Couldn't upload the file, abort the transaction
    return transactionClient.rollback();
  }
  return Promise.reject(e);
});
```

For specific isolation level use `TransactionIsolationLevel` 
```javascript
return repository.beginTransaction(TransactionIsolationLevel.READ_UNCOMMITTED);
```

The default isolation level is specific for each store implementation. 

**Important:** After commit or rollback, a transaction cannot be reused, any 
attempts will result in an error. If you are not sure what is the state of the 
transaction, you can use `transaction.isActive()`

#### Working with a transaction

Almost all of the transaction methods for reading & modifying data have the same 
syntax and parameters as those in `RDFRepositoryClient`.

##### Reading

`TransactionalRepositoryClient` supports the following methods for reading data, 
including any changes that are not yet committed: 

* `getSize()`
* `get()`
* `download()`
* `query()`

##### Writing

* `add()`
* `addQuads()`
* `upload()`
* `addFile()`

#### Deleting

Deleting data during a transaction is different than the one in 
`RDFRepositoryClient`, it expects RDF data document instead of statements 
filter parameters.

Currently it supports only Turtle or TriG formatted RDF data:
```javascript
const turtlePath = __dirname + '/statements.ttl';
const turtleData = fs.readFileSync(turtlePath, 'utf8');
return transaction.deleteData(turtleData);
```

### Namespaces

* Retrieving all available namespace declarations. The resolved value is an 
array of `Namespace` instances.
```javascript
return repository.getNamespaces().then((namespaces) => {
  namespaces.forEach((namespace) => {
    console.log(namespace.getPrefix() + ' -> ' + namespace.getNamespace());
   });
})
```

* Retrieving specific namespace declaration
```javascript
return repository.getNamespace('rdf').then((namespace) => {
  console.log(namespace);
})
```

* Setting the namespace declaration. This can act as create or update:
```javascript
return repository.saveNamespace('rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#');
```

* Deleting specific namespace declaration
```javascript
return repository.deleteNamespace('rdf');
```

* Deleting all namespaces declarations
```javascript
return repository.deleteNamespaces();
```

### Repository management

Repository operations like create, edit, delete, shutdown are not supported by the library at the moment. Supporting these is planned for next versions. Follow the [issue](https://github.com/Ontotext-AD/graphdb.js/issues/25).

### Authentication

#### GDB token

If the library is going to be used agains a secured server, then all API calls must be authenticated by sending an http authorization header with a token which is obtained after a `POST` to `rest/login` with the username and password in a JSON body.

In case the server requires that requests should be authenticated, then in the `ServerClientConfig` and `RepositoryClientConfig` must be configured the `username` and `password` which to be used for the authentication. If those are provided, then the client assumes that authentication is mandatory and the login with the provided credentials is performed authomatically before the first API call. After a successful login, user details which are received and the JWT auth token are stored in the `AuthenticationService`. From that moment on, with every API call is sent also an `authorization` header with the GDB token as value.
##### ServerClient
```javascript
 const headers = {'Accept': 'text/plain'};
 const config = new ServerClientConfig('/endpoint')
    .setTimeout(5000)
    .setHeaders(headers)
    .useGdbTokenAuthentication('user', 'root');
 const client = new ServerClient(config);
```
##### RepositoryClient
```javascript
const endpoint = 'http://host/';
const endpoints = ['http://host/repositories/repo1'];
const headers = {};
const contentType = '';
const readTimeout = 1000;
const writeTimeout = 1000;

const config = new RepositoryClientConfig(endpoint)
  .setEndpoints(endpoints)
  .setHeaders(headers)
  .setDefaultRDFMimeType(contentType)
  .setReadTimeout(readTimeout)
  .setWriteTimeout(writeTimeout)
  .useGdbTokenAuthentication('testuser', 'pass123');
const repository = new RDFRepositoryClient(config);
const httpRequest = repository.httpClients[0].request;
````
If the GDB token expires, then the first API call will be rejected with an http error with status `401`. The client handles this automatically by re-login the user with the same credentials, updates the stored token and retries the API call. This behavior is the default and can be changed if the `ServerClientConfig` or `RepositoryClientConfig` are configured with `keepAlive=false`.

The same happens when the server no longer accepts the token for another reason. Since GraphDB 11.5.2, the secret used to sign the tokens is regenerated on every restart unless `graphdb.auth.token.secret` is set, so all tokens issued before a restart are rejected. With `keepAlive=true` the client logs in again after the restart. With `keepAlive=false` the API call is rejected with status `401`.


> **Note:**  
> GDB token is serialized as “Authorization: GDB” header in every request, so it is vulnerable to a man-in-the-middle attack. Everyone who intercepts the GDB token can reuse the session. To prevent this, we recommend to always enable encryption in transit.

#### Basic Authentication¶
Instead of using GDB token, users can access secured GraphDB by passing valid base-64 encoded username:password combinations as a header.
In case Basic authentication will be used, then the headers in the `ServerClientConfig` and `RepositoryClientConfig` must be configured to send the `username` and `password` which to be used for the authentication. From this moment on, with every API call is sent also an `authorization` header with the encoded credentials as value.
```javascript
config.useBasicAuthentication('admin', 'root');
```

> **Note:**  
> Basic Authentication is even more vulnerable to man-in-the-middle attacks than GDB token! Anyone who intercepts your requests will be able to reuse your credentials indefinitely until you change them. Since the credentials are merely base-64 encoded, they will also get your username and password. This is why it is very important to always use encryption in transit.

##### Disable authentication
If necessary, authentication can be disabled in the configuration. 
```javascript
config.disableAuthentication();
```

### Response Parsers

Read responses of different content types might be parsed to data objects with
parsers registered in the repository instance.

The library provides a way parsers to be implemented and registered with given
repository instance which in turn will use them to parse the response before
returning it to the client.

#### Implementing a custom parser

A parser could be implemented by extending the `ContentParser` and implementing
the `parse` and `getSupportedType` methods.

```javascript
class RdfAsJsonParser extends ContentParser {
  getSupportedType() {
    return 'application/rdf+json';
  }

  parse(content) {
    // parse and return the content
    return parsedContent;
  }
}
```

The `getSupportedType` method must return one of the supported RDF and SPARQL
MIME types this way defining that the parser is responsible for converting from
that type. 

The `isStreaming` method tells the client what form of response body `parse`
receives. It defaults to `false`, so `parse` is called with the whole response
body as text, read before parsing. A parser that reads the response as a stream
must override `isStreaming` to return `true`, in which case `parse` receives the
response stream instead.

```javascript
class StreamingRdfAsJsonParser extends ContentParser {
  getSupportedType() {
    return 'application/rdf+json';
  }

  isStreaming() {
    return true;
  }

  parse(stream) {
    // read and parse the response stream
    return parsedContent;
  }
}
```

#### Registering parser in the repository

Parsers for response types other than `text/boolean` should be registered in the repository before executing a request that uses them. `BooleanResultParser` is registered by default.

```javascript
// Import any of the predefined parsers
const {NTriplesParser} = require('graphdb').parser;
// And register it in the repository
repository.registerParser(new NTriplesParser());
```

Multiple parsers could be registered for different response types. 

`Registering a second parser for same content type results in overriding the previously registerted parser!`

#### Predefined parsers

The library provides convenient parser wrappers for the rdf formats using third party libraries:

* `text/turtle`: TurtleParser ([N3](https://github.com/rdfjs/N3.js))
* `text/n3`: N3parser ([N3](https://github.com/rdfjs/N3.js))
* `text/x-nquads`: NQuadsParser ([N3](https://github.com/rdfjs/N3.js))
* `application/n-triples`: NTriplesParser ([N3](https://github.com/rdfjs/N3.js))
* `application/x-trig`: TrigParser ([N3](https://github.com/rdfjs/N3.js))
* `application/ld-json`: JsonLDParser ([jsonld-streaming-parser](https://github.com/rubensworks/jsonld-streaming-parser.js))
* `application/rdf+xml`: RDFXmlParser ([rdfxml-streaming-parser](https://github.com/rdfjs/rdfxml-streaming-parser.js))

The JSON-LD parser converts encoded triple term IRIs (`urn:rdf4j:tripleTerm:*` from GraphDB 12) to `Quad` objects in the object position, at any nesting depth. An encoded triple term that cannot be decoded or parsed fails the stream with an error that names the IRI, instead of being returned as a plain IRI.

For SELECT query results in `json` and `xml` formats as well as boolean results from ASK queries following parsers are wrapped and exposed:
* `application/sparql-results+xml`: SparqlXmlResultParser ([sparqlxml-parse](https://github.com/rubensworks/sparqlxml-parse.js))
* `application/sparql-results+json`: SparqlJsonResultParser ([sparqljson-parse](https://github.com/rubensworks/sparqljson-parse.js))
* `text/boolean`: BooleanResultParser, registered by default. It resolves ASK results to `true` or `false`.

### RDF 1.2 triple terms
 The library supports RDF 1.2 triple terms, which GraphDB 12 uses in place of RDF-star. A triple term is written
 `<<( subject predicate object )>>` and is only valid in the object position. RDF-star data such as `<< s p o >> :p :o`
 is stored as a reifier: a new blank node with `rdf:reifies <<( s p o )>>` and `:p :o`.

 For SELECT queries the following Mime-Types can be used:
 * `application/sparql-results+json`
 * `text/tab-separated-values`

 For DESCRIBE and CONSTRUCT queries, the RDF formats can be used, for example:
 * `text/turtle`
 * `application/x-trig`

 Because the reifier is a blank node, deleting the same RDF-star data in a transaction removes nothing.

 ```javascript
const payload = new GetQueryPayload()
     .setQuery(`CONSTRUCT { ?s ?p ?o } WHERE {
       ?s <http://www.w3.org/1999/02/22-rdf-syntax-ns#reifies> <<( <http://www.wikidata.org/entity/Q472> <http://www.wikidata.org/prop/direct/P1889> <http://www.wikidata.org/entity/Q202904> )>> .
       ?s ?p ?o
     }`)
     .setQueryType(QueryType.CONSTRUCT)
     .setResponseType(RDFMimeType.TRIG)
     .setLimit(100);

return repository.query(payload).then((stream) => {
     stream.on('data', (data) => {
       	// data contains the requested statements in TriG
     });
});
```

In JSON-LD, GraphDB returns a triple term as an IRI in the form `urn:rdf4j:tripleTerm:<base64url>`. Register
`JsonLDParser` and the triple term is converted to a `Quad` in the object position, so it can be read directly.
 ```javascript
repository.registerParser(new JsonLDParser());

const payload = new GetQueryPayload()
     .setQuery(`CONSTRUCT { ?s ?p ?o } WHERE {
       ?s <http://www.w3.org/1999/02/22-rdf-syntax-ns#reifies> <<( <http://www.wikidata.org/entity/Q472> <http://www.wikidata.org/prop/direct/P1889> <http://www.wikidata.org/entity/Q202904> )>> .
       ?s ?p ?o
     }`)
     .setQueryType(QueryType.CONSTRUCT)
     .setResponseType(RDFMimeType.JSON_LD)
     .setLimit(100);

return repository.query(payload).then((stream) => {
     stream.on('data', (data) => {
        if (data.object.termType === 'Quad') {
          console.log(data.object.subject.value);   // http://www.wikidata.org/entity/Q472
          console.log(data.object.predicate.value); // http://www.wikidata.org/prop/direct/P1889
          console.log(data.object.object.value);    // http://www.wikidata.org/entity/Q202904
        }
     });
});
```

Without a registered `JsonLDParser`, the stream yields the raw JSON-LD, and the triple term remains the
`urn:rdf4j:tripleTerm:<base64url>` IRI. It can then be decoded with `TermConverter.fromBase64TripleTerm`, which returns
`<<( <http://www.wikidata.org/entity/Q472> <http://www.wikidata.org/prop/direct/P1889> <http://www.wikidata.org/entity/Q202904> )>>`.

Only the RDF 1.2 `<<( subject predicate object )>>` syntax is parsed as a triple term. `TermConverter.parseTripleTerm` and `TermConverter.decodeTripleTerm` return `null` for the RDF-star `<< subject predicate object >>` syntax. `TermConverter.fromBase64TripleTerm` decodes only the GraphDB 12 `urn:rdf4j:tripleTerm:*` prefix. A GraphDB 11 `urn:rdf4j:triple:*` IRI is returned unchanged, and `JsonLDParser` keeps it as a `NamedNode`.

Blank nodes are scoped per JSON-LD document: a label such as `_:b1` maps to the same blank node inside triple terms and in the statements outside them, and the same label in two different parsed documents maps to different blank nodes.

### GraphDB and graphdb.js Version Compatibility
| graphdb.js | GraphDB Version |
|------------|-----------------|
| 1+         | 8+              |
| 1.1+       | 9+              |
| 2+         | 9.6+            |
| 3+         | 10+             |
| 4+         | 11+             |
| 5+         | 12+             |

### Migration Guide: Upgrading from 4.x to 5.0

Version 5.0 introduces breaking API changes to align with the GraphDB Workbench API. Here are the key changes:

#### Response Models
`GraphDBServerClient` methods now return strongly-typed response models.
`getRepositoryIDs()` was replaced by `getRepositories()`
(`ServerClient.getRepositoryIDs()`, which uses the RDF4J endpoint,
is unchanged):

```javascript
// Before (4.x)
graphDBServerClient.getRepositoryIDs().then(ids => {
  console.log(ids); // string[]
});

// After (5.0)
graphDBServerClient.getRepositories().then(response => {
  console.log(response.getRepositoryIds()); // string[]
});
```

#### AppSettings Constructor
AppSettings now uses an options object:

```javascript
// Before (4.x)
const settings = new AppSettings(true, true, true, false);

// After (5.0)
const settings = new AppSettings({
  DEFAULT_INFERENCE: true,
  DEFAULT_SAMEAS: true,
  IGNORE_SHARED_QUERIES: true,
  EXECUTE_COUNT: false,
  DEFAULT_VIS_GRAPH_SCHEMA: true // optional
});
```

The `DEFAULT_SAMEAS` setter is now `setDefaultSameAs()`:

```javascript
// Before (4.x)
settings.setDefaultSameas(false);

// After (5.0)
settings.setDefaultSameAs(false);
```

#### RepositoryConfig Constructor
RepositoryConfig now uses an options object:

```javascript
// Before (4.x)
const config = new RepositoryConfig('my-repo', '', params, 'graphdb', 'My Repo', RepositoryType.GRAPHDB);

// After (5.0)
const config = new RepositoryConfig({
  id: 'my-repo',
  location: '',
  params: params,
  sesameType: 'graphdb',
  title: 'My Repo',
  type: RepositoryType.GRAPHDB
});
```

#### Repository creation and updates
`createRepository()` is used for new repositories and `updateRepository()` for edits. Both used `PUT` before, so code that relied on `createRepository()` to edit an existing repository must switch to `updateRepository()`.

```javascript
// After (5.0)
serverClient.createRepository(newConfig);
serverClient.updateRepository(existingConfig);
```

#### Security API
Checking whether security is enabled now resolves to a boolean, and the free access methods return model objects with accessor methods:

```javascript
// Before (4.x)
server.isSecurityEnabled().then(response => {
  console.log(response.response.data); // boolean
});

// After (5.0)
server.isSecurityEnabled().then(enabled => {
  console.log(enabled); // boolean
});
```

#### Users
`getUser()` returns a `UserResponse`. Its `getAppSettings()` method returns the raw application settings object, not an `AppSettings` instance:

```javascript
server.getUser('test_user').then(response => {
  console.log(response.getAppSettings()); // plain object
});
```



### License
[LICENSE](LICENSE)
