import { DOOR43_HOST } from "./http.js";

export async function downloadBurrito({
  remoteRepoPath,
  postType,
  debug,
  getJson,
  postEmpty,
  noMainMessage,
}) {
  const path = remoteRepoPath.split("/").map(encodeURIComponent).join("/");
  if (postType === "fetch") {
    return postEmpty(`/api/git/pull-repo/origin/${path}`, debug);
  }
  if (postType !== "clone") {
    return {
      ok: false,
      status: 0,
      error: { reason: `Unsupported operation: ${postType}` },
    };
  }
  const [, owner, repo] = remoteRepoPath.split("/");
  for (const branch of ["main", "scribe-main"]) {
    const response = await getJson(
      `https://${DOOR43_HOST}/api/v1/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches/${branch}`,
      debug,
    );
    if (!response.ok) {
      if (response.status === 404) continue;
      return response;
    }
    if (response.json?.name !== branch) {
      return {
        ok: false,
        status: 0,
        error: { reason: "Invalid branch response" },
      };
    }
    return postEmpty(
      `/api/git/clone-repo/${path}?branch=${encodeURIComponent(branch)}`,
      debug,
    );
  }
  return { ok: false, status: 404, error: { reason: noMainMessage } };
}
