/**
 * Response model for the repository list endpoints.
 *
 * Accepts either:
 *  - an array of repository descriptors, as returned by
 *    `GET /rest/repositories[?location=]`, or
 *  - an object of repository descriptors grouped by location, as returned by
 *    `GET /rest/repositories/all`. The key is `""` for the local location and
 *    the location URI for each remote location.
 *
 * @class
 */
class RepositoryListResponse {
  /**
   * @param {Object[]|Object<string, Object[]>} repositories Repository
   * descriptors, either as a flat array or grouped by location
   */
  constructor(repositories = []) {
    if (Array.isArray(repositories)) {
      this.repositoriesByLocation = {};
      repositories.forEach((repository) => {
        const location = repository.location || '';
        this.repositoriesByLocation[location] = this.repositoriesByLocation[location] || [];
        this.repositoriesByLocation[location].push(repository);
      });
    } else {
      this.repositoriesByLocation = repositories;
    }
    this.repositories = Object.values(this.repositoriesByLocation).flat();
  }

  /**
   * Get the repositories
   * @return {Object[]} array of repository descriptors
   */
  getRepositories() {
    return this.repositories;
  }

  /**
   * Get repository IDs
   * @return {string[]} array of repository IDs
   */
  getRepositoryIds() {
    return this.repositories.map((repo) => repo.id);
  }

  /**
   * Get the repository descriptors grouped by location
   * @return {Object<string, Object[]>} repository descriptors keyed by
   * location (`""` for the local location)
   */
  getRepositoriesByLocation() {
    return this.repositoriesByLocation;
  }
}

module.exports = RepositoryListResponse;
