import { DOOR43_HOST, getDoor43Json } from "./http.js";

const MAX_CONCURRENT_REQUESTS = 6;

export async function findDoor43Updates(localSummaries, isCancelled) {
  const localRepos = Object.entries(localSummaries)
    .map(([path, summary]) => ({ path, parts: path.split("/"), summary }))
    .filter(
      ({ parts, summary }) =>
        parts.length === 3 &&
        parts[0].toLowerCase() === DOOR43_HOST &&
        parts[1] &&
        parts[2] &&
        typeof summary?.timestamp === "number" &&
        Number.isFinite(summary.timestamp),
    );
  const results = new Array(localRepos.length);
  let nextIndex = 0;

  const checkNext = async () => {
    while (nextIndex < localRepos.length) {
      const index = nextIndex++;
      const { path, parts, summary } = localRepos[index];
      const response = await getDoor43Json(
        `/api/v1/repos/${encodeURIComponent(parts[1])}/${encodeURIComponent(parts[2])}`,
        isCancelled,
      );
      if (response.cancelled) return;
      if (!response.ok) {
        results[index] = { ok: false, error: `${path}: ${response.error}` };
        continue;
      }
      const repo = response.data;
      if (
        typeof repo?.name !== "string" ||
        repo.name.toLowerCase() !== parts[2].toLowerCase()
      ) {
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
          released: repo.catalog?.latest?.released,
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
