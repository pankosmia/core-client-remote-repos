import { getJson } from "pankosmia-lib/http";

export async function getJsonResponse(url, isCancelled) {
  if (isCancelled?.()) {
    return { ok: false, cancelled: true };
  }
  const response = await getJson(url, true); // Hardwired debug for now, should pass in system value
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
