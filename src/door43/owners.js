import { getDoor43Json } from "./http.js";

export async function searchDoor43Owners(query, isCancelled) {
  const userParams = new URLSearchParams({ q: query, limit: "50" });
  const getOrganizations = async () => {
    const organizations = [];
    let page = 1;
    let limit = 50;
    while (true) {
      const result = await getDoor43Json(
        `/api/v1/orgs?limit=${limit}&page=${page}`,
        isCancelled,
      );
      if (!result.ok) return result;
      const batch = result.data;
      if (
        !Array.isArray(batch) ||
        batch.some((org) => typeof org?.username !== "string" || !org.username)
      ) {
        return { ok: false, error: "Invalid Door43 organizations response" };
      }
      organizations.push(...batch);
      if (batch.length < limit) return { ok: true, data: organizations };
      page += 1;
    }
  };
  const [userResult, organizationResult] = await Promise.all([
    getDoor43Json(`/api/v1/users/search?${userParams}`, isCancelled),
    getOrganizations(),
  ]);
  if (!userResult.ok) return userResult;
  if (!organizationResult.ok) return organizationResult;
  const users = userResult.data;
  const organizations = organizationResult.data;
  if (
    users?.ok !== true ||
    !Array.isArray(users.data) ||
    users.data.some(
      (user) => typeof user?.username !== "string" || !user.username,
    )
  ) {
    return { ok: false, error: "Invalid Door43 users response" };
  }
  const normalizedQuery = query.toLowerCase();
  const matches = [
    ...organizations
      .filter((org) => org.username.toLowerCase().includes(normalizedQuery))
      .map(({ username }) => ({ username, type: "organization" })),
    ...users.data.map(({ username }) => ({ username, type: "user" })),
  ];
  const owners = new Map(
    matches.map((owner) => [owner.username.toLowerCase(), owner]),
  );
  return {
    ok: true,
    owners: [...owners.values()],
    usersTruncated: users.data.length === 50,
  };
}
