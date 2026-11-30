const RDF_FORMATS = require('../http/rdf-formats');

/**
 * Utility class for HTTP-related helper methods.
 * @class
 * @author Boyan Tonchev
 */
class HttpUtils {
  /**
   * Utility method which serializes a single level json object to properly
   * encoded string that can be used in a request.
   *
   * @private
   * @param {Object} data object which holds request parameter key:value pairs.
   * @return {string} provided object serialized and encoded to string.
   */
  static serialize(data) {
    return Object.entries(data)
      .filter((x) => x[1] !== undefined)
      .map((x) => `${encodeURIComponent(x[0])}=${encodeURIComponent(x[1])}`)
      .join('&');
  }

  /**
   * Builds the value of the <code>Accept</code> header for a response type.
   * An RDF format gets the <code>version</code> parameter when an RDF version
   * is provided. SPARQL result formats never do, as GraphDB does not convert
   * them.
   *
   * @private
   * @param {string} responseType the response MIME type
   * @param {RdfVersion} [rdfVersion] the RDF version to ask for
   * @return {string} the value of the <code>Accept</code> header
   */
  static getAcceptHeader(responseType, rdfVersion) {
    if (!rdfVersion || RDF_FORMATS.indexOf(responseType) === -1) {
      return responseType;
    }
    return `${responseType};version=${rdfVersion}`;
  }
}

module.exports = HttpUtils;
