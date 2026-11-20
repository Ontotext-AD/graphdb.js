const {loadFile} = require('../utils');

class GraphdbServerStubs {
  static stubRequest(server, data, method = 'get') {
    server.httpClient.axios.request = jest.fn().mockImplementation((config) => {
      expect(config.method).toBe(method);
      return Promise.resolve({
        data
      });
    });
  }

  static stubGetRepositoriesRequest(server, pathToResponseFile = 'server/data/graphdb-server-get-local-repositories-response.json') {
    GraphdbServerStubs.stubRequest(server, JSON.parse(loadFile(pathToResponseFile)));
  }

  // Mimics GET /rest/repositories[?location=]: without a location the local
  // repositories are returned, with the remote location its repositories and
  // with any other location none.
  static stubGetRepositoriesByLocationRequest(server, remoteLocation = 'http://example.com:7200') {
    const local = JSON.parse(loadFile('server/data/graphdb-server-get-local-repositories-response.json'));
    const remote = JSON.parse(loadFile('server/data/graphdb-server-get-remote-repositories-response.json'));
    server.httpClient.axios.request = jest.fn().mockImplementation((config) => {
      expect(config.method).toBe('get');
      let data = local;
      if (config.url.includes('?location=')) {
        data = config.url.includes(encodeURIComponent(remoteLocation)) ? remote : [];
      }
      return Promise.resolve({data});
    });
  }

  // Mimics GET /rest/repositories/all, which returns the repositories of every
  // location grouped by location ("" for local)
  static stubGetAllRepositoriesRequest(server) {
    GraphdbServerStubs.stubRequest(server, JSON.parse(loadFile('server/data/graphdb-server-get-all-repositories-response.json')));
  }

  static stubGetUserRequest(server, pathToResponseFile = 'server/data/graphdb-server-get-user-response.json') {
    GraphdbServerStubs.stubRequest(server, JSON.parse(loadFile(pathToResponseFile)));
  }
}

module.exports = GraphdbServerStubs;
