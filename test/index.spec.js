const graphdb = require('index');
const Authority = require('security/authority');
const RdfVersion = require('http/rdf-version');

describe('Package entry point', () => {
  it('should export Authority as security.Authority', () => {
    expect(graphdb.security.Authority).toBe(Authority);
  });

  it('should export RdfVersion as http.RdfVersion', () => {
    expect(graphdb.http.RdfVersion).toBe(RdfVersion);
  });
});
