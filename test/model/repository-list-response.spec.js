const RepositoryListResponse = require('model/repository-list-response');

describe('RepositoryListResponse', () => {
  const local = {id: 'localRepoId', location: ''};
  const remote = {id: 'remoteRepoId', location: 'http://example.com:7200'};

  test('should group a flat array of repositories by their location', () => {
    const response = new RepositoryListResponse([local, remote]);
    expect(response.getRepositoriesByLocation()).toEqual({
      '': [local],
      'http://example.com:7200': [remote]
    });
    expect(response.getRepositoryIds()).toEqual(['localRepoId', 'remoteRepoId']);
  });

  test('should keep repositories grouped by location when given a map', () => {
    const response = new RepositoryListResponse({'': [local], 'http://example.com:7200': [remote]});
    expect(response.getRepositoriesByLocation()).toEqual({
      '': [local],
      'http://example.com:7200': [remote]
    });
    expect(response.getRepositories()).toEqual([local, remote]);
    expect(response.getRepositoryIds()).toEqual(['localRepoId', 'remoteRepoId']);
  });

  test('should be empty when no repositories are given', () => {
    const response = new RepositoryListResponse();
    expect(response.getRepositories()).toEqual([]);
    expect(response.getRepositoryIds()).toEqual([]);
    expect(response.getRepositoriesByLocation()).toEqual({});
  });
});
