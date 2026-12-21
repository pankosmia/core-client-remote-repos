import { getJsonResponse } from "./http.js";

export async function searchDoor43Owners(query, isCancelled) {
  const getOrganizations = async () => {
    const result = await getJsonResponse(
      `/api/gitea/orgs/git.door43.org`,
      isCancelled,
    );
    if (!result.ok) return result;
    if (
      !Array.isArray(result.data) ||
      result.data.some((org) => typeof org !== "string" || !org)
    ) {
      return { ok: false, error: "Invalid Door43 organizations response" };
    }
    return result;
  };
  const getUsers = async () => {
    const result = await getJsonResponse(
      `/api/gitea/users/git.door43.org?query=${encodeURIComponent(query)}`,
      isCancelled,
    );
    if (!result.ok) return result;
    if (
      !Array.isArray(result.data) ||
      result.data.some((user) => typeof user?.name !== "string" || !user.name)
    ) {
      return { ok: false, error: "Invalid Door43 users response" };
    }
    return result;
  };
  const [userResult, organizationResult] = await Promise.all([
    getUsers(),
    getOrganizations(),
  ]);
  if (userResult.cancelled || organizationResult.cancelled) {
    return userResult.cancelled ? userResult : organizationResult;
  }
  // Un échec d'une seule source ne doit pas masquer les résultats de l'autre.
  if (!userResult.ok && !organizationResult.ok) return userResult;
  const users = userResult.ok ? userResult.data : [];
  const organizations = organizationResult.ok ? organizationResult.data : [];
  const normalizedQuery = query.toLowerCase();
  const matches = [
    ...organizations
      .filter((org) => org.toLowerCase().includes(normalizedQuery))
      .map((username) => ({ username, type: "organization" })),
    ...users.map(({ name }) => ({ username: name, type: "user" })),
  ];
  const owners = new Map(
    matches.map((owner) => [owner.username.toLowerCase(), owner]),
  );
  return {
    ok: true,
    owners: [...owners.values()],
    usersTruncated: users.length === 50,
  };
}
