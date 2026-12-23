import { getJsonResponse } from "./http.js";

const MAX_CONCURRENT_REQUESTS = 6;

export async function findDoor43Updates(localSummaries, isCancelled) {
  const localRepos = Object.entries(localSummaries)
    .map(([path, summary]) => ({ path, parts: path.split("/"), summary }))
    .filter(
      ({ parts, summary }) =>
        parts.length === 3 &&
        parts[0].toLowerCase() === "git.door43.org" &&
        parts[1] &&
        parts[2] &&
        typeof summary?.timestamp === "number" &&
        Number.isFinite(summary.timestamp),
    );
  const results = new Array(localRepos.length);
  let nextIndex = 0;
  const reposByOwner = new Map();
  // Le type (org ou utilisateur) n'est pas connu depuis le chemin local.
  const getOwnerRepos = (owner) => {
    const key = owner.toLowerCase();
    if (!reposByOwner.has(key)) {
      const name = encodeURIComponent(owner);
      reposByOwner.set(
        key,
        (async () => {
          const org = await getJsonResponse(
            `/api/gitea/remote-repos/git.door43.org/${name}`,
            isCancelled,
          );
          if (org.ok) return org;
          return getJsonResponse(
            `/api/gitea/user-remote-repos/git.door43.org/${name}`,
            isCancelled,
          );
        })(),
      );
    }
    return reposByOwner.get(key);
  };

  const checkNext = async () => {
    while (nextIndex < localRepos.length) {
      const index = nextIndex++;
      const { path, parts, summary } = localRepos[index];
      const response = await getOwnerRepos(parts[1]);
      if (response.cancelled) return;
      if (!response.ok) {
        results[index] = { ok: false, error: `${path}: ${response.error}` };
        continue;
      }
      const repo = Array.isArray(response.data)
        ? response.data.find(
            (item) => item?.name?.toLowerCase() === parts[2].toLowerCase(),
          )
        : undefined;
      if (!repo) {
        results[index] = {
          ok: false,
          error: `Invalid repository response for ${path}`,
        };
        continue;
      }
      results[index] = {
        ok: true,
        repo: {
          ...repo,
          abbreviation:
            typeof repo.abbreviation === "string"
              ? repo.abbreviation
              : repo.name,
          owner: { login: parts[1] },
        },
        timestamp: summary.timestamp,
      };
    }
  };
  await Promise.all(
    Array.from(
      { length: Math.min(MAX_CONCURRENT_REQUESTS, localRepos.length) },
      () => checkNext(),
    ),
  );
  if (isCancelled?.()) return { ok: false, cancelled: true };
  const failed = results.find((result) => !result.ok);
  if (failed) return failed;
  return {
    ok: true,
    repos: results
      .filter(
        ({ repo, timestamp }) => Date.parse(repo.released) / 1000 > timestamp,
      )
      .map(({ repo }) => repo),
  };
}
