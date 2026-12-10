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
   * Each RDF format in the response type, which may hold several comma-separated
   * media ranges with parameters, gets the <code>version</code> parameter
   * before its other parameters. SPARQL result formats never do, as GraphDB does
   * not convert them.
   *
   * @private
   * @param {string} responseType the response MIME type
   * @param {RdfVersion} [rdfVersion] the RDF version to ask for
   * @return {string} the value of the <code>Accept</code> header
   */
  static getAcceptHeader(responseType, rdfVersion) {
    if (!rdfVersion || typeof responseType !== 'string') {
      return responseType;
    }
    return responseType.split(',')
      .map((mediaRange) => HttpUtils.addRdfVersion(mediaRange, rdfVersion))
      .join(',');
  }

  /**
   * Adds the <code>version</code> parameter to a single media range if its
   * bare type is an RDF format.
   *
   * @private
   * @param {string} mediaRange a media type, with or without parameters
   * @param {RdfVersion} rdfVersion the RDF version to ask for
   * @return {string} the media range, with the version added if it is an RDF
   * format
   */
  static addRdfVersion(mediaRange, rdfVersion) {
    const [bareType, ...parameters] = mediaRange.split(';');
    const type = bareType.trim();
    if (!RDF_FORMATS.includes(type)) {
      return mediaRange;
    }
    return [bareType, `version=${rdfVersion}`, ...parameters].join(';');
  }
}

module.exports = HttpUtils;
