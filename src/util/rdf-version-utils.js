const RdfVersion = require('../http/rdf-version');
const ObjectUtils = require('./object-utils');

/**
 * Utility class for the RDF version a request asks GraphDB for.
 *
 * @class
 */
class RdfVersionUtils {
  /**
   * Checks that an RDF version is one of {@link RdfVersion}. An unset version
   * is valid, as it means the server default applies.
   *
   * @param {RdfVersion} [rdfVersion] the version to check
   * @throws {Error} if the version is set and not one of {@link RdfVersion}
   */
  static validate(rdfVersion) {
    const supportedVersions = Object.values(RdfVersion);
    if (!ObjectUtils.isNullOrUndefined(rdfVersion) &&
      !supportedVersions.includes(rdfVersion)) {
      throw new Error(`RDF version must be one of ${supportedVersions}!`);
    }
  }

  /**
   * Picks the RDF version for a request: the version set on the request if
   * any, otherwise the version set on the client.
   *
   * @param {RdfVersion} [payloadVersion] the version set on the request
   * @param {RdfVersion} [configVersion] the version set on the client
   * @return {RdfVersion} the version to ask for, or undefined for the server
   * default
   */
  static resolve(payloadVersion, configVersion) {
    return payloadVersion || configVersion;
  }
}

module.exports = RdfVersionUtils;
