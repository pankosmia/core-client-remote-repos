import { DOOR43_HOST } from "./http.js";

export function createDoor43SearchList(repos, localSummaries, catalog) {
  const catalogByPath = new Map(
    catalog.map((entry) => [entry.local_path, entry]),
  );
  const localPaths = new Map(
    Object.keys(localSummaries).map((path) => [path.toLowerCase(), path]),
  );
  console.log("🚀 ~ createDoor43SearchList ~ repos:", repos);
  return repos.map((repo) => {
    const remotePath = `${DOOR43_HOST}/${repo.owner.login}/${repo.name}`;
    const localPath = localPaths.get(remotePath.toLowerCase()) ?? remotePath;
    return {
      ...repo,
      abbreviation: repo.abbreviation.toUpperCase(),
      name: repo.title ?? repo.name,
      language_code: repo.language_code ?? repo.language,
      language_name: repo.language_name ?? repo.language_title,
      ...catalogByPath.get(localPath),
      local_path: localPath,
      timestamp: localSummaries[localPath]?.timestamp,
    };
  });
}

export function createDoor43List(remoteRepos, localSummaries, sourcePath) {
  return remoteRepos.map((repo) => {
    const localPath = `${sourcePath}/${repo.name}`;
    return {
      ...repo,
      local_path: localPath,
      timestamp: localSummaries[localPath]?.timestamp,
    };
  });
}
