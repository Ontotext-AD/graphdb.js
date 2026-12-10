# CHANGELOG

## Unreleased
**Breaking changes:**
* ASK queries with `RDFMimeType.BOOLEAN_RESULT` as the response type resolve to `true` or `false` instead of a stream. Callers that read the stream must be updated.
* Upgraded `n3` to 2.x for RDF 1.2 support. `n3` 2.x formats Turtle/TriG output with different whitespace than 1.x, which may affect snapshots or string comparisons of serialized data, but does not affect semantic correctness or data round-tripping. Triple terms (RDF 1.2 feature) are now parsed as Quad instances in the object position of the quad; applications using triple terms should handle this new representation.
* `RDFMimeType.N_TRIPLES` changed from `text/plain` to `application/n-triples`, and `RDFMimeType.N3` changed from `text/rdf+n3` to `text/n3`. These are the registered MIME types that GraphDB 12 answers with. Code that compares or hard-codes the old values changes behaviour: `GetQueryPayload.setResponseType` throws an error for the old values because they are no longer in `RDFMimeType`, passing `text/plain` as a response type no longer selects the N-Triples parser, and `text/rdf+n3` is no longer a registered parser key.
* RDFStar tests (old `<<<s p o>>>` syntax) are skipped for GraphDB 12+ because GraphDB 12 migrated to RDF 1.2 triple terms (`<<(s p o)>>` syntax). The old RDFStar syntax is no longer supported in GraphDB 12.
* **Response Models**: Server client methods now return strongly-typed response model objects instead of raw HTTP responses:
  * `GraphDBServerClient.getRepositoryIDs()` renamed to `getRepositories()`, which returns `RepositoryListResponse` with `getRepositories()` (descriptors) and `getRepositoryIds()` methods instead of a string array. It returns the same repositories as before: those of the local instance without a location, or those of the given `location`
  * `GraphDBServerClient.getAllRepositories()` is new. It returns the repositories of all locations, grouped by location through the new `RepositoryListResponse.getRepositoriesByLocation()` method (`""` for local, the location URI for each remote)
  * `GraphDBServerClient.getDefaultConfig()` returns `RepositoryConfig` instead of `HttpResponse`
  * `GraphDBServerClient.getRepositoryConfig()` returns `RepositoryConfig` instead of `HttpResponse`
  * `GraphDBServerClient.isSecurityEnabled()` returns `boolean` instead of `response.response.data`
  * `GraphDBServerClient.getFreeAccess()` returns `AuthSettingsResponse` with `isEnabled()`, `getAuthorities()` and `getAppSettings()` methods instead of raw response
  * `GraphDBServerClient.getUser()` returns `UserResponse` with accessor methods (`getUsername()`, `getPassword()`, `getGrantedAuthorities()`, etc.) instead of raw response
  * `UserResponse.getAppSettings()` returns the raw application settings object, not an `AppSettings` instance
  * `GraphDBServerClient.getRepository(id, config)` is now `getRepository(id, location)`, where `location` is an optional remote location. The `RepositoryClientConfig` is built from the server client's endpoint, timeout, keep-alive and credentials, so custom repository client settings (such as read/write timeouts set on the repository config or custom headers) are no longer taken from the caller

* **Constructor Changes**: Model classes now use options objects instead of positional parameters:
  * `AppSettings`: Changed from positional constructor `new AppSettings(inference, sameas, sharedQueries, executeCount)` to options object `new AppSettings({DEFAULT_INFERENCE: true, DEFAULT_SAMEAS: true, ...})`
  * `AppSettings` now includes `DEFAULT_VIS_GRAPH_SCHEMA` property for visualization configuration
  * `AppSettings` fields are upper case (`DEFAULT_INFERENCE`, `DEFAULT_SAMEAS`, `IGNORE_SHARED_QUERIES`, `EXECUTE_COUNT`, `DEFAULT_VIS_GRAPH_SCHEMA`) instead of camel case, and `DEFAULT_INFERENCE`, `DEFAULT_SAMEAS`, `EXECUTE_COUNT` and `DEFAULT_VIS_GRAPH_SCHEMA` default to `true`
  * `AppSettings.setDefaultSameas()` renamed to `setDefaultSameAs()`
  * `RepositoryConfig`: Changed from positional constructor `new RepositoryConfig(id, location, params, sesameType, title, type)` to options object `new RepositoryConfig({id, location, params, sesameType, title, type})`

* **HTTP Methods**: Updated to match GraphDB API semantics:
  * GET requests now use `Accept` header instead of `Content-Type`
  * GET requests no longer include `Content-Type` header
  * Repository creation now uses `POST /rest/repositories` instead of `PUT /rest/repositories/{id}`
  * Repository configuration download now uses content negotiation on `/rest/repositories/{id}` with `Accept: text/turtle` instead of `/rest/repositories/{id}/download-ttl`

* **Return Types**: Methods that previously returned `HttpResponse` now return `void` where appropriate:
  * `GraphDBServerClient.createRepository()` returns `Promise<void>` instead of `HttpResponse`
  * `GraphDBServerClient.toggleSecurity()` returns `Promise<void>` instead of `HttpResponse`
  * `GraphDBServerClient.updateFreeAccess()` returns `Promise<void>` instead of `HttpResponse`
  * `GraphDBServerClient.createUser()` returns `Promise<void>` instead of `HttpResponse`
  * `GraphDBServerClient.updateUser()` returns `Promise<void>` instead of `HttpResponse`
  * `GraphDBServerClient.updateUserData()` returns `Promise<void>` instead of `HttpResponse`
  * `GraphDBServerClient.deleteUser()` returns `Promise<void>` instead of `HttpResponse`

* **New Methods**: 
  * `GraphDBServerClient.updateRepository(repositoryConfig)` for updating existing repositories using `PUT /rest/repositories/{id}`
  * `GraphDBServerClient.restartRepository(repositoryId, location)` for restarting repositories via `POST /rest/repositories/{id}/restart`
  * `GraphDBServerClient.getUsers()` for retrieving all users via `GET /rest/security/users`; returns `Promise<UserResponse[]>`
  * `RDFRepositoryClient.deleteData(data)` for deleting the statements contained in Turtle or TriG formatted data. The deletion runs in its own transaction, which is committed on success and rolled back on failure

* **Repository Types**: Added `RepositoryType.FEDX` for federation support

* **Authentication**: `ClientConfig.getPass()` renamed to `getPassword()` for clarity
  * `ClientConfig.disableAuthentication()` returns the `ClientConfig` so calls can be chained; it returned nothing before

* **Default Headers**: `setDefaultHeaders()` merges the given headers into the existing default headers instead of replacing them
* Fixed `QueryLanguage` to contain only `SPARQL`, the only query language GraphDB accepts. `QueryLanguage.SERQL` is removed, so `GetQueryPayload.setQueryLn` now throws for `serql`; GraphDB rejects SeRQL with `400 Unknown query language: serql`. Code that passed `QueryLanguage.SERQL` or `'serql'` must be removed.
* **Node.js and dependencies**: The library requires Node.js 20 or newer (`engines.node` is `>=20`, was `>=18`), because Node.js 18 is end of life. Applications on Node.js 18 must upgrade Node.js before upgrading the library.
  * `typescript` moved to `devDependencies`. It is only needed to build the type declarations, so it is no longer installed with the library.
  * `uuid` and `qs` are no longer dependencies. Request ids are generated with `crypto.randomUUID()`, and query parameters are serialized by the library itself with the same encoding as before.
  * `pino` upgraded to 10.x. The console logger no longer passes the `useLevelLabels` option, which had no effect; its output is unchanged.
* `AddStatementPayload.setObjectLiteral` throws an error when a language is combined with a data type that is not a string type, such as `XSD.BOOLEAN`. It used to drop the language silently. A language is kept for `xsd:string` (`Types.XSD.STRING` or its full IRI), `rdf:langString` and `rdf:dirLangString` (`Types.RDF.LANG_STRING`, `Types.RDF.DIR_LANG_STRING` or their full IRIs); without a data type, `xsd:string` is used. `rdf:langString` and `rdf:dirLangString` require a language, and `rdf:dirLangString` also requires a direction.
* `AddStatementPayload.setObjectLiteral` clears the language and direction set earlier on the same payload when it is called without a language, so a reused payload no longer keeps a stale language or direction. A language set with `setLanguage` before `setObjectLiteral` is cleared too; set the language as an argument of `setObjectLiteral` instead.
* `AddStatementPayload.setObjectLiteral(value, undefined, language)` keeps the language. It used to drop it and send a plain `xsd:string` literal, so statements added this way are now language-tagged (`"Title"@en`) instead of untagged. Data written earlier this way is not changed; check the callers that pass a language without a data type.
* `AddStatementPayload.setDirection` requires a language that is already set, so call `setLanguage` before `setDirection`. Calling it first throws `A direction requires a language` at once, where it used to fail later in `add()`. Clearing the direction with `undefined` or an empty string still works without a language.
* **Custom non-streaming parsers**: `RDFRepositoryClient.query()` and `TransactionalRepositoryClient.query()` now pass a non-streaming `ContentParser` (`isStreaming()` returns `false`) the whole response body as text, read before parsing. Before, such a parser received the response stream. `get()` already passed text. Parsers that read a stream must return `true` from `isStreaming()`.
* The JSON-LD parser fails the response stream with an error when an encoded triple term IRI (`urn:rdf4j:tripleTerm:*`) cannot be decoded or parsed. Previously the IRI was returned as a plain NamedNode without an error. Callers that relied on receiving that IRI must handle the error instead.
* Removed `RDFMimeType.SPARQL_STAR_RESULTS_JSON` and `RDFMimeType.SPARQL_STAR_RESULTS_TSV`. The constants no longer exist, so they are `undefined`, and GraphDB 12 returns HTTP 406 for the types they held. Use `RDFMimeType.SPARQL_RESULTS_JSON` and `RDFMimeType.SPARQL_RESULTS_TSV`, which carry triple terms in RDF 1.2.
* Removed `RDFMimeType.TURTLE_STAR` and `RDFMimeType.TRIG_STAR` from the supported response types of DESCRIBE and CONSTRUCT queries, and of `GetStatementsPayload.setResponseType()`, which `get()` and `download()` use. GraphDB 12 returns HTTP 406 for them. Use `RDFMimeType.TURTLE` and `RDFMimeType.TRIG`. Setting them on a `GetStatementsPayload` throws an error.
* RDF-star data is stored by GraphDB 12 as RDF 1.2 triple terms. `<< s p o >> :p :o` becomes a reifier: a new blank node with `rdf:reifies <<( s p o )>>`. A DELETE of the same RDF-star data in a transaction returns 200 but removes nothing. Triple terms are only valid in the object position.
* `TermConverter.parseTripleTerm` and `TermConverter.decodeTripleTerm` accept only the RDF 1.2 `<<( s p o )>>` syntax. The RDF-star `<< s p o >>` syntax returns `null`.
* `TermConverter.fromBase64TripleTerm` decodes only the `urn:rdf4j:tripleTerm:` prefix of GraphDB 12. A `urn:rdf4j:triple:` IRI from GraphDB 11 is returned unchanged, so `JsonLDParser` keeps it as a `NamedNode`. GraphDB 12 triple terms are unaffected.
* Removed `TermConverter.fromBase64RdfStarTriple` and `TermConverter.toBase64RdfStarTriple`. Use `TermConverter.fromBase64TripleTerm` and `TermConverter.toBase64TripleTerm`, which use the `<<( s p o )>>` syntax and the `urn:rdf4j:tripleTerm:` prefix of GraphDB 12. GraphDB 12 does not read the `urn:rdf4j:triple:` IRI as a triple term, so there is no GraphDB 12 replacement for the encoding of the RDF-star syntax.

**New features:**
* Added `RdfVersion`, exported from `http`, to ask GraphDB for the RDF version of the RDF responses (`1.1`, `1.2-basic` or `1.2`). Set it for a client with `RepositoryClientConfig.setRdfVersion`, or for a request with `GetStatementsPayload.setRdfVersion` and `GetQueryPayload.setRdfVersion`; the request's version wins, and a transaction inherits the client's version. Without a version the server default applies, as before. The version is never sent for SPARQL results.
* Added `BooleanResultParser`, exported from `parser`, which resolves `text/boolean` results to `true` or `false`. It is registered by default in the repository clients.
* GraphDB 12 support with RDF 1.2. GraphDB 12 returns RDF 1.2 by default (`graphdb.default.rdf.writer.version`, GDB-14480), which includes support for triple terms (`<<( s p o )>>` syntax in Turtle, TriG, and N-Triples formats). The library now correctly parses these responses.
* JSON-LD parser now converts Base64-encoded triple term IRIs (`urn:rdf4j:tripleTerm:*` from GraphDB 12) to RDF/JS Quad objects with the triple as the object. Triple terms nested in other triple terms are converted at every depth.
* Added RDF 1.2 base direction for language-tagged strings (`"Title"@ar--rtl`, `rdf:dirLangString`). `AddStatementPayload.setDirection` sets the direction (`ltr` or `rtl`) and `setObjectLiteral(value, type, language, direction)` accepts it too. A direction requires a language. `setLanguage('ar--rtl')` is not the supported way to write it. The new `Types.RDF` enum (`RDF.LANG_STRING`, `RDF.DIR_LANG_STRING`) holds the RDF data types, and `rdf:` prefixed data types are expanded to the RDF namespace the same way as `xsd:` ones.
* SPARQL JSON results keep the base direction of language literals. GraphDB 12 returns it as `"its:dir": "--rtl"`, which is normalized to `rtl`. The direction is also kept in SPARQL XML, and in the RDF formats that GraphDB 12 writes it to (Turtle, TriG, N-Triples, N-Quads, N3). GraphDB 12.0.0-TR21 does not write it to JSON-LD or RDF/XML responses, so these carry only the language.
* Query responses can be parsed by the non-streaming parsers (Turtle, TriG, N-Triples, N-Quads, N3) when they are registered on the client. `CONSTRUCT` queries previously failed with them, because the client passes query responses as a stream.
* Added E2E tests for RDF 1.2 triple terms to verify parsing correctness with GraphDB 12.
* Added E2E tests for writing and reading a language literal with a base direction (`"Title"@ar--rtl`) with GraphDB 12.
* Added `<<( s p o )>>` triple term support for GraphDB 12 with RDF 1.2. GraphDB 12 returns RDF 1.2 by default (`graphdb.default.rdf.writer.version`, GDB-14480), which includes triple terms in Turtle, TriG, and N-Triples formats. The library now correctly parses these responses.
* Added triple term conversion to `JsonLDParser`: Base64-encoded `urn:rdf4j:tripleTerm:*` IRIs from GraphDB 12 are converted to RDF/JS Quad objects with the triple as the object. Blank nodes keep their labels within one JSON-LD document, including inside triple terms: the same label, such as `_:b1`, maps to the same blank node both in the triple term and in the statements outside it. Blank nodes of different documents are never shared.
* `TermConverter.toBase64TripleTerm` pads the Base64url payload with `=`, as GraphDB 12 does, so the encoded IRI equals the one returned by the server. Padded and unpadded IRIs both decode.
* Added `TermConverter.parseTripleTerm`, which parses a triple term in the `<<( s p o )>>` syntax to a Quad and returns `null` for any other syntax, and `TermConverter.decodeTripleTerm`, which decodes a Base64url triple term IRI to a Quad. The JSON-LD parser uses them.
* Added `RDFMimeType.SPARQL_RESULTS_TSV` (`text/tab-separated-values`) as a supported response type for SELECT queries. It carries triple terms in RDF 1.2.
* Added the `rdf12-triple-terms.spec.js` E2E tests to verify triple term parsing correctness with GraphDB 12.

**Deprecated:**
* `RDFMimeType.TURTLE_STAR` and `RDFMimeType.TRIG_STAR` are deprecated. GraphDB 12 accepts them only as the `Content-Type` of uploaded data. Use `RDFMimeType.TURTLE` and `RDFMimeType.TRIG`.

## 4.1.0 (2026-10-30)
* Tested with GraphDB 11.5.2. Since GraphDB 11.4.0, the repository configuration contains the `storageEncryption` parameter.
* Documented creating repositories encrypted at rest with the `storageEncryption` parameter (GraphDB 11.4+).
* Added `GraphDBServerClient.rotateDataEncryptionKey` for rotating the data encryption key of an encrypted repository (GraphDB 11.4+).
* Documented the user roles, additional permissions and custom roles for `GraphDBServerClient.createUser`, `GraphDBServerClient.updateUser` and `GraphDBServerClient.updateFreeAccess`, including the repository maintain permission `MAINTAIN_REPO_{repository ID}` (GraphDB 11.5+).
* Fixed the values of the internal `Authority` enum (`lib/security/authority`) to the spelling GraphDB accepts (`ROLE_ADMIN`, `ROLE_REPO_MANAGER`, `ROLE_USER`, `READ_REPO_`, `WRITE_REPO_`); GraphDB rejected the previous values with `400`. Added `MONITORING`, `CLUSTER`, `CUSTOM_ROLE_PREFIX`, `MAINTAIN_REPO_PREFIX` and `GRAPHQL_ONLY_SUFFIX`.
* Fixed `AddStatementPayload` sending literal data types with the `xsd:` prefix, such as the values of `Types.XSD` and the data types that `setObjectLiteral` detects for numbers and booleans, as the IRI `xsd:integer` instead of `http://www.w3.org/2001/XMLSchema#integer`. GraphDB stored these literals with the wrong data type, so they were not numeric and did not match a query by value such as `ASK { ?s ?p 5 }`. The `xsd:` prefix is now expanded to the XSD namespace. Data added earlier this way keeps the wrong data type and has to be fixed in the repository, for example with this SPARQL update, which fixes the named graphs first and then the default graph:
  ```sparql
  DELETE { GRAPH ?g { ?s ?p ?o } } INSERT { GRAPH ?g { ?s ?p ?fixed } }
  WHERE {
    GRAPH ?g { ?s ?p ?o }
    FILTER(isLiteral(?o) && STRSTARTS(STR(DATATYPE(?o)), "xsd:"))
    BIND(STRDT(STR(?o), IRI(CONCAT("http://www.w3.org/2001/XMLSchema#", STRAFTER(STR(DATATYPE(?o)), "xsd:")))) AS ?fixed)
  };
  DELETE { ?s ?p ?o } INSERT { ?s ?p ?fixed }
  WHERE {
    ?s ?p ?o
    FILTER(isLiteral(?o) && STRSTARTS(STR(DATATYPE(?o)), "xsd:"))
    BIND(STRDT(STR(?o), IRI(CONCAT("http://www.w3.org/2001/XMLSchema#", STRAFTER(STR(DATATYPE(?o)), "xsd:")))) AS ?fixed)
  }
  ```
* Fixed `GraphDBServerClient` retrying requests endlessly after a `401` response: when the server rejected the token (for example after a GraphDB restart, which regenerates the token secret since 11.5.2) or the login failed, the client did not log in again.
* Fixed `RDFRepositoryClient` and `TransactionalRepositoryClient` without credentials failing with `TypeError: Cannot read properties of undefined (reading 'clearToken')` on a `401` response, for example against a GraphDB with security enabled. They now reject with the `401` error, like `GraphDBServerClient`.
* Fixed a regression in 3.1.0: `RDFRepositoryClient.upload` and `RDFRepositoryClient.addFile` replaced the repository data instead of adding to it. In 3.1.0–4.0.0 they sent `PUT` instead of `POST` to `/statements`, so they deleted the existing statements, like `overwrite` and `putFile`: all statements when no context was given, including those in named graphs, or the statements in the given context. `TransactionalRepositoryClient` was not affected.
* Fixed `RDFRepositoryClient.overwrite` and `RDFRepositoryClient.putFile` keeping the connection open until the read timeout, which kept the Node.js process alive after the request completed.
* Fixed `RDFRepositoryClient.get` and `TransactionalRepositoryClient.get` decoding binary RDF (`RDFMimeType.BINARY_RDF`) as UTF-8 text, which corrupted data with non-ASCII characters: uploading it back failed with `400 MALFORMED DATA`. They now resolve with a `Buffer`.
* Fixed `RepositoryClientConfig` ignoring the server base URL for relative repository endpoints: endpoints such as `/repositories/my-repo` are now prefixed with the URL passed to the constructor. Absolute endpoints are used unchanged.
* Fixed `GraphDBServerClient` not URL-encoding the username in the `createUser`, `updateUser`, `updateUserData`, `getUser` and `deleteUser` requests and the `location` query parameter. A username with `#` or `?` sent the request to another user (`deleteUser('a#b')` deleted the user `a`), `+` was read as a space and `%` was rejected with `400`; a location with `&` was cut. The username is encoded as in the GraphDB Workbench, except for `/`, which GraphDB rejects when encoded. A username with `%` still works only when security is disabled: with security enabled, GraphDB rejects it in the path with `400`. A caller who encoded the username or location before passing it must stop doing so, or it is encoded twice.
* Fixed the GraphDB token authentication (`useGdbTokenAuthentication`) failing for a username with `#`, `?`, `+` or `%`: the client now logs in with `POST /rest/login` and the username and password in a JSON body, as the GraphDB Workbench does, instead of putting the username in the URL path.
* Fixed `TransactionalRepositoryClient.query` and `TransactionalRepositoryClient.update` failing with the `application/x-www-form-urlencoded` content type, the default for `GetQueryPayload`: GraphDB answered `503 Query execution interrupted` to queries and `406 Could not read SPARQL update string from body` to updates. In a transaction, the query is now sent as an `application/sparql-query` or `application/sparql-update` body and the other payload parameters in the URL.
* Raised the minimum Node.js version to 18 (`engines.node` is `>=18`, was `>=14.17.0`); the library is tested with Node.js 22. npm only warns on an older Node.js, but Yarn 1 refuses to install the package.

## 4.0.0 (2025-08-20)
* GraphDB 11 support. Tested with GraphDB 11.0.2.

## 3.1.0 (2025-05-19)
* Added `RepositoryClientConfig.setLocation` for working with repositories of a remote
  GraphDB instance. The location is sent in the `x-graphdb-repository-location` header;
* Fixed an issue where a 400 error occurred when attempting to execute long queries;
* Fixed issues where some methods in graphdb.js were not properly utilizing the repository 
  location parameter, causing incorrect behavior when working with repositories that are 
  not located in the default location.
* Resolved a problem with UploadService where the request remained active until timeout, 
  even after a successful RDF statement upload;
* Addressed an issue reported by clients where type definitions were not accessible in versions after 3.0.0;
* Updated dependencies to fix the latest security vulnerabilities and improve performance and stability.

## 3.0.4 (2024-06-19)
* When executing a query with a POST request and a valid QueryPayload, 
regardless of the content type, the parameters will be included in the request.

## 3.0.3 (2024-06-18)
* No changes, the same as 3.0.2.

## 3.0.2 (2024-02-14)
* When the back-end server returns 401, a new attempt to log in will be made, in order to fetch a new token.
  
## 3.0.1 (2023-07-18)
* Fix passing of credentials to the TransactionalRepositoryClient configuration, if set in the RepositoryClientConfig
* Moved `typescript` from the dev dependencies to the dependencies

## 3.0.0 (2023-03-24)
**Breaking changes**
This version won't work with GDB<10 due to changes in the REST API.
* GDB 10 support.
  * Changes in the services internal implementation to match the changes in the GDB REST API
  which are mainly syntactic changes in the endpoints at least in these supported by this 
    library.
* Updates in the readme.

## 2.0.2 (2022-06-08)
* No changes in the library, the same as 2.0.1. Fixed the release pipeline.

## 2.0.1 (2022-06-08)
* Updated the third party dependencies to fix high CVEs
* Updated `n3`
* Documented value bindings in queries in the README

## 2.0.0 (2021-02-10)
* Major changes in the construction of server and repository client configurations.
* Update Readme.md

## 1.7.0 (2021-02-10)
* Upgrade to graphDb 9.6.0

## 1.6.1 (2021-02-09)
**Bugfixes**
* Repository client authentication endpoint fix

## 1.6.0 (2021-01-15)
* Authenticate against a secured GDB server
* Manage repositories through GraphDBServerClient
* Fix latest vulnerabilities and lib updates
* Migrate to Jenkins
* Update repository tutorials in Readme.md
* Created README for the e2e-test package
  
## 1.5.0 (2020-12-10)
* Upgrade to graphDb 9.5.0

## 1.4.0 (2020-12-10)
* Upgrade GDB to 9.4.0 and fix tests
* Fix latest vulnerabilities in tests

## 1.3.0 (2020-12-09)
* Upgrade to graphDb 9.3.0

## 1.2.2 (2020-12-09)
**Improvements**
* Implement authentication

**Bug fixes**

* Update library vulnerabilities

## 1.2.1 (2020-09-09)
* Fix security dependency issues

## 1.2.0 (2020-04-24)
**Changes**
* RDFStar support added
* RDFStar e2e tests added 

**Bug fixes**
* fixed e2e tests graphdb.js dependency

## 1.1.1 (2019-09-19)
**Changes**
* Updated to GraphDB Free version 8.11.0 for the acceptance tests
* Stabilised acceptance tests
* Configured Travis to deploy once
* Updated NPM packages 

**Bug fixes**
* Increase maxContentLength in axios 

## 1.1.0 (2019-06-27)
**Improvements**

* Reduce code duplication
* Update libraries to account security issues reported by snyk
* Added E2E acceptance tests as part of the build 

**Bugfixes**

* GraphDB java script driver cannot upload ttl files larger than 10mb

## 1.0.0 (2019-05-29)
* Reading data (SPARQL/RDF4J protocols).
* Consume SPARQL Query results with Node streams.
* Writing data (SPARQL/RDF4J protocols (POST+PUT)). 
* Delete data (RDF4J protocols).
* Context (i.e. named graph) & namespace management (RDF4J).
* Transactions (RDF4J).
* Compliant with [RDFJS](http://rdf.js.org/data-model-spec/) by plugable parsers.
* Support multiple GDB endpoints to ensure high-availability - there should be a
list of endpoints iterated by the client if one of them fails. Always test the 
first endpoint and if it fails, switch to the next endpoint.
* Allow configuring the HTTP connect and response timeout value so the user can 
give up requests failing to return a result in the expected time.
* Add X-Request-id to each client request.
* Consistent structured logging mechanism in JSON format.
