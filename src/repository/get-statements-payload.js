const StatementPayload = require('../repository/statement-payload');
const RDFMimeType = require('../http/rdf-mime-type');
const RdfVersionUtils = require('../util/rdf-version-utils');

/**
 * Payload object holding all request parameters applicable for the statements
 * endpoint.
 * <code>new GetStatementsPayload().setSubject('<http://ns>')
 *  .setInference(true).get()</code> returns a constructed payload <code>
 * { subject: '<http://ns>', inference: true }</code>
 *
 * By default <code>responseType</code> is set to
 * <code>application/rdf+json</code>.
 *
 * @class
 * @author Mihail Radkov
 * @author Svilen Velikov
 */
class GetStatementsPayload extends StatementPayload {
  /**
   * Constructs this payload class populating some reasonable defaults.
   */
  constructor() {
    super();
    this.setResponseType(RDFMimeType.RDF_JSON);
  }

  /**
   * @param {boolean} [inference] defines if inferred statements should be
   *      included in the result of GET requests.
   * @return {GetStatementsPayload}
   */
  setInference(inference) {
    this.payload.inference = inference;
    return this;
  }

  /**
   * @return {boolean} inference
   */
  getInference() {
    return this.payload.inference;
  }

  /**
   * Sets responseType parameter.
   *
   * The deprecated RDF-star types <code>RDFMimeType.TURTLE_STAR</code> and
   * <code>RDFMimeType.TRIG_STAR</code> are rejected, because GraphDB 12 answers
   * them with HTTP 406.
   *
   * @param {RDFMimeType} [responseType]
   * @return {GetStatementsPayload}
   * @throws {Error} if the response type is an RDF-star type
   */
  setResponseType(responseType) {
    if (responseType === RDFMimeType.TURTLE_STAR || responseType === RDFMimeType.TRIG_STAR) {
      throw new Error(`Response type ${responseType} is not supported by GraphDB 12. ` +
        `Use ${RDFMimeType.TURTLE} or ${RDFMimeType.TRIG} instead.`);
    }
    this.payload.responseType = responseType;
    return this;
  }

  /**
   * @return {string} responseType
   */
  getResponseType() {
    return this.payload.responseType;
  }

  /**
   * Sets the RDF version to return the data in. It overrides the version set on
   * the client configuration.
   *
   * @param {RdfVersion} [rdfVersion] leave unset to use the client's version
   * @return {GetStatementsPayload}
   * @throws {Error} if the version is not one of {@link RdfVersion}
   */
  setRdfVersion(rdfVersion) {
    RdfVersionUtils.validate(rdfVersion);
    this.payload.rdfVersion = rdfVersion;
    return this;
  }

  /**
   * @return {RdfVersion} the RDF version populated in this payload, if any
   */
  getRdfVersion() {
    return this.payload.rdfVersion;
  }
}

module.exports = GetStatementsPayload;
