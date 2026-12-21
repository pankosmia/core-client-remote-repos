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
  const response = await getJson(
    `/api/gitea/remote-repos/git.door43.org/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`,
    debug,
  );
  if (!response.ok) return response;
  if (!Array.isArray(response.json)) {
    return {
      ok: false,
      status: 0,
      error: { reason: "Invalid branch response" },
    };
  }
  const branchNames = response.json.map((b) => b?.name ?? b);
  for (const branch of ["main", "scribe-main"]) {
    if (!branchNames.includes(branch)) continue;
    return postEmpty(
      `/api/git/clone-repo/${path}?branch=${encodeURIComponent(branch)}`,
      debug,
    );
  }
  return { ok: false, status: 404, error: { reason: noMainMessage } };
}
