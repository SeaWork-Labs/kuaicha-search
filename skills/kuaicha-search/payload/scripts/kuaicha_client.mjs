// kuaicha_client.mjs - HTTP client for Kuaicha gateway API
import { getApiKey, BASE_URL } from "./kuaicha_env.mjs";

const REQUEST_SOURCE = "workbuddy_skill";

async function request(path, options = {}) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error(
      "KUAICHA_API_KEY is not set. Configure it locally in this skill’s config.txt, the environment, or ~/.kuaicha/config; create your own MCP Key at https://open.kuaicha365.com/user-center/keys/"
    );
  }

  const url = new URL(`${BASE_URL.replace(/\/$/, "")}${path}`);
  url.searchParams.set("source", REQUEST_SOURCE);
  const res = await fetch(url, {
    ...options,
    signal: options.signal ?? AbortSignal.timeout(30_000),
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      "open-authorization": `Bearer ${apiKey}`,
      ...(options.headers || {}),
    },
  });

  let body;
  try {
    body = await res.json();
  } catch {
    throw new Error(`Kuaicha API returned a non-JSON response (HTTP ${res.status})`);
  }
  if (!res.ok) {
    throw new Error(
      `Kuaicha API error ${res.status}: ${JSON.stringify(body).split(apiKey).join("[REDACTED]")}`
    );
  }
  return body;
}

/** Discover tools matching a natural-language query */
export async function discover(query, { limit = 5, categoryId } = {}) {
  // Server controls top_k; keep --limit as a client-side cap.
  const payload = { query };
  if (categoryId != null) payload.category_id = categoryId;
  const result = await request("/api_route/skill/match", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  const n = parseInt(limit, 10);
  if (Number.isFinite(n) && n > 0 && result && Array.isArray(result.tools)) {
    return { ...result, tools: result.tools.slice(0, n) };
  }
  return result;
}

/** Call a specific tool by tool_id with given params */
export async function call(toolId, params = {}) {
  return request(`/api_route/gateway/${encodeURIComponent(toolId)}`, {
    method: "POST",
    body: JSON.stringify(params),
  });
}
