import { getJson } from "pankosmia-lib/http";

export const DOOR43_HOST = "git.door43.org";
export const SEARCH_PAGE_SIZE = 100;

export async function getJsonResponse(url, isCancelled) {
  if (isCancelled?.()) {
    return { ok: false, cancelled: true };
  }
  const response = await getJson(url);
  if (isCancelled?.()) {
    return { ok: false, cancelled: true };
  }
  if (!response.ok) {
    const reason =
      typeof response.error === "string"
        ? response.error
        : response.error?.reason || response.error?.message;
    return {
      ok: false,
      error: [`HTTP ${response.status}`, reason].filter(Boolean).join(": "),
    };
  }
  return { ok: true, data: response.json };
}

export function getDoor43Json(path, isCancelled) {
  return getJsonResponse(`https://${DOOR43_HOST}${path}`, isCancelled);
}
