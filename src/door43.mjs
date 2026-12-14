export const DOOR43_HOST = "git.door43.org";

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
    throw new Error(`Unsupported operation: ${postType}`);
  }
  const [, owner, repo] = remoteRepoPath.split("/");
  const branches = await getJson(
    `https://${DOOR43_HOST}/api/v1/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`,
    debug,
  );
  if (!branches.ok) return branches;
  if (!Array.isArray(branches.json)) {
    return {
      ok: false,
      status: 0,
      error: { reason: "Invalid branch response" },
    };
  }
  const branch = ["main", "scribe-main"].find((candidate) =>
    branches.json.some((item) => item.name === candidate),
  );
  if (!branch) {
    return { ok: false, status: 404, error: { reason: noMainMessage } };
  }
  return postEmpty(
    `/api/git/clone-repo/${path}?branch=${encodeURIComponent(branch)}`,
    debug,
  );
}
