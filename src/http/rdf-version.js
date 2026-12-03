/**
 * RDF versions GraphDB can return RDF data in. The version is sent as the
 * <code>version</code> parameter of the RDF media type in the
 * <code>Accept</code> header. With {@link RdfVersion#RDF_1_1} and
 * {@link RdfVersion#RDF_1_2_BASIC} triple terms are converted to the basic
 * encoding (<code>rdf:propositionFormSubject</code> and so on).
 *
 * @readonly
 * @enum {string}
 */
const RdfVersion = {
  RDF_1_1: '1.1',
  RDF_1_2_BASIC: '1.2-basic',
  RDF_1_2: '1.2'
};

module.exports = RdfVersion;
