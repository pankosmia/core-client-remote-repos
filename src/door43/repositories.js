import {
  DOOR43_HOST,
  SEARCH_PAGE_SIZE,
  getDoor43Json,
  getJsonResponse,
} from "./http.js";

export async function searchDoor43(query, page, isCancelled, tcReady = false) {
  const params = new URLSearchParams({
    q: query || " ",
    sort: "stars",
    limit: String(SEARCH_PAGE_SIZE),
    page: String(page),
  });
  if (tcReady) params.set("topic", "tc-ready");
  if (!query) params.set("order", "desc");
  const response = await getDoor43Json(
    `/api/v1/repos/search?${params}`,
    isCancelled,
  );
  if (!response.ok) return response;
  const result = response.data;
  if (
    !result ||
    result.ok !== true ||
    !Array.isArray(result.data) ||
    result.data.some(
      (repo) =>
        typeof repo?.name !== "string" ||
        !repo.name ||
        typeof repo.owner?.login !== "string" ||
        !repo.owner.login,
    )
  ) {
    return { ok: false, error: "Invalid Door43 search response" };
  }
  return { ok: true, repos: result.data };
}

export async function searchDoor43Collections(
  query,
  page,
  isCancelled,
  collections,
  tcReady = false,
) {
  if (collections.length === 0) {
    const result = await searchDoor43(query, page, isCancelled, tcReady);
    if (!result.ok) return result;
    return {
      ok: true,
      repos: result.repos,
      hasMore: result.repos.length === SEARCH_PAGE_SIZE,
    };
  }
  const batches = await Promise.all(
    collections.map(async (collection) => {
      const parts = collection.value.split("/");
      if (
        parts.length !== 2 ||
        parts[0].toLowerCase() !== DOOR43_HOST ||
        !parts[1] ||
        !["organization", "user"].includes(collection.type)
      ) {
        return {
          ok: false,
          error: `Unsupported collection: ${collection.value}`,
        };
      }
      const endpoint =
        collection.type === "organization"
          ? "remote-repos"
          : "user-remote-repos";
      const response = await getJsonResponse(
        `/api/gitea/${endpoint}/${DOOR43_HOST}/${encodeURIComponent(parts[1])}`,
        isCancelled,
      );
      if (!response.ok) return response;
      const repos = response.data;
      if (
        !Array.isArray(repos) ||
        repos.some((repo) => typeof repo?.name !== "string" || !repo.name)
      ) {
        return {
          ok: false,
          error: `Invalid repositories response for ${collection.value}`,
        };
      }
      return {
        ok: true,
        repos: repos.map((repo) => ({
          ...repo,
          owner: { login: collection.owner || parts[1] },
        })),
      };
    }),
  );
  const failed = batches.find((batch) => !batch.ok);
  if (failed) return failed;
  const normalizedQuery = query.toLowerCase();
  const repos = batches
    .flatMap((batch) => batch.repos)
    .filter(
      (repo) =>
        !normalizedQuery ||
        [repo.name, repo.abbreviation, repo.description].some(
          (value) =>
            typeof value === "string" &&
            value.toLowerCase().includes(normalizedQuery),
        ),
    )
    .sort((a, b) =>
      (b.updated_at ?? b.released ?? "").localeCompare(
        a.updated_at ?? a.released ?? "",
      ),
    );
  return {
    ok: true,
    repos,
    hasMore: false,
  };
}
