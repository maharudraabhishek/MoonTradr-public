// This Worker has one responsibility: proxy the small Birdeye read surface used
// by MoonTradr while keeping the upstream API key out of the mobile bundle.

export interface Env {
  BIRDEYE_API_KEY: string;
  // Comma-separated browser origins. Native mobile requests normally have no
  // Origin header; Expo Web origins must be explicitly listed.
  ALLOWED_ORIGINS?: string;
}

const BIRDEYE_BASE_URL = "https://public-api.birdeye.so";
const UPSTREAM_TIMEOUT_MS = 12_000;
const MAX_REQUEST_URL_LENGTH = 8_192;

const ALLOWED_QUERY_PARAMS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  [
    "/defi/token_trending",
    new Set(["sort_by", "sort_type", "offset", "limit", "ui_amount_mode"]),
  ],
  ["/defi/multi_price", new Set(["list_address", "ui_amount_mode"])],
  ["/defi/ohlcv", new Set(["address", "type", "time_from", "time_to"])],
  [
    "/defi/txs/token",
    new Set([
      "address",
      "offset",
      "limit",
      "tx_type",
      "sort_type",
      "ui_amount_mode",
    ]),
  ],
]);

const BLOCKED_QUERY_PARAMS = new Set([
  "api_key",
  "apikey",
  "x-api-key",
  "key",
  "token",
  "secret",
]);

const SOLANA_ADDRESS_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function parseAllowedOrigins(value: string | undefined): ReadonlySet<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
}

function isOriginAllowed(request: Request, env: Env): boolean {
  const origin = request.headers.get("Origin");
  return !origin || parseAllowedOrigins(env.ALLOWED_ORIGINS).has(origin);
}

function createCorsHeaders(request: Request, env: Env): Headers {
  const headers = new Headers();
  const origin = request.headers.get("Origin");

  if (origin && parseAllowedOrigins(env.ALLOWED_ORIGINS).has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Accept, Content-Type");
    headers.set("Vary", "Origin");
  }

  return headers;
}

function jsonResponse(
  request: Request,
  env: Env,
  body: unknown,
  status = 200,
): Response {
  const headers = createCorsHeaders(request, env);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(JSON.stringify(body), { status, headers });
}

function isIntegerInRange(
  value: string | null,
  minimum: number,
  maximum: number,
): boolean {
  if (!value || !/^\d+$/.test(value)) {
    return false;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum;
}

function validateAddressList(value: string | null): boolean {
  if (!value) {
    return false;
  }

  const addresses = value.split(",");
  return (
    addresses.length >= 1 &&
    addresses.length <= 100 &&
    addresses.every((address) => SOLANA_ADDRESS_PATTERN.test(address))
  );
}

function validateEndpointValues(url: URL): string | null {
  const get = (name: string): string | null => url.searchParams.get(name);

  switch (url.pathname) {
    case "/defi/token_trending":
      if (get("sort_by") !== "rank" || get("sort_type") !== "asc") {
        return "Unsupported trending sort parameters";
      }
      if (!isIntegerInRange(get("offset"), 0, 10_000)) {
        return "Invalid trending offset";
      }
      if (!isIntegerInRange(get("limit"), 1, 100)) {
        return "Invalid trending limit";
      }
      if (get("ui_amount_mode") !== "scaled") {
        return "Unsupported amount mode";
      }
      return null;

    case "/defi/multi_price":
      if (!validateAddressList(get("list_address"))) {
        return "Invalid token address list";
      }
      if (get("ui_amount_mode") !== "scaled") {
        return "Unsupported amount mode";
      }
      return null;

    case "/defi/ohlcv": {
      if (!SOLANA_ADDRESS_PATTERN.test(get("address") ?? "")) {
        return "Invalid token address";
      }
      if (!["1m", "5m", "15m", "30m", "1H"].includes(get("type") ?? "")) {
        return "Unsupported candle type";
      }
      if (!isIntegerInRange(get("time_from"), 1, 4_102_444_800)) {
        return "Invalid start time";
      }
      if (!isIntegerInRange(get("time_to"), 1, 4_102_444_800)) {
        return "Invalid end time";
      }

      const timeFrom = Number(get("time_from"));
      const timeTo = Number(get("time_to"));
      if (timeTo <= timeFrom || timeTo - timeFrom > 31 * 86_400) {
        return "Invalid OHLCV time range";
      }
      return null;
    }

    case "/defi/txs/token":
      if (!SOLANA_ADDRESS_PATTERN.test(get("address") ?? "")) {
        return "Invalid token address";
      }
      if (!isIntegerInRange(get("offset"), 0, 10_000)) {
        return "Invalid transaction offset";
      }
      if (!isIntegerInRange(get("limit"), 1, 100)) {
        return "Invalid transaction limit";
      }
      if (!["swap", "all"].includes(get("tx_type") ?? "")) {
        return "Unsupported transaction type";
      }
      if (get("sort_type") !== "desc" || get("ui_amount_mode") !== "scaled") {
        return "Unsupported transaction parameters";
      }
      return null;

    default:
      return "Unsupported Birdeye endpoint";
  }
}

function validateBirdeyeRequest(url: URL): string | null {
  if (url.toString().length > MAX_REQUEST_URL_LENGTH) {
    return "Request URL is too long";
  }

  const allowedParams = ALLOWED_QUERY_PARAMS.get(url.pathname);
  if (!allowedParams) {
    return "Unsupported Birdeye endpoint";
  }

  const seenParams = new Set<string>();
  for (const [rawName] of url.searchParams) {
    const name = rawName.toLowerCase();
    if (BLOCKED_QUERY_PARAMS.has(name)) {
      return "Secret query parameters are not allowed";
    }
    if (!allowedParams.has(rawName)) {
      return "Unsupported query parameter";
    }
    if (seenParams.has(rawName)) {
      return "Duplicate query parameters are not allowed";
    }
    seenParams.add(rawName);
  }

  return validateEndpointValues(url);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!isOriginAllowed(request, env)) {
      return jsonResponse(request, env, { error: "Origin is not allowed" }, 403);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: createCorsHeaders(request, env),
      });
    }

    if (request.method !== "GET") {
      return jsonResponse(request, env, { error: "Method not allowed" }, 405);
    }

    const incomingUrl = new URL(request.url);
    if (incomingUrl.pathname === "/" || incomingUrl.pathname === "/health") {
      return jsonResponse(request, env, {
        ok: true,
        service: "moontradr-public-birdeye-proxy",
      });
    }

    const validationError = validateBirdeyeRequest(incomingUrl);
    if (validationError) {
      return jsonResponse(request, env, { error: validationError }, 400);
    }

    if (!env.BIRDEYE_API_KEY) {
      return jsonResponse(
        request,
        env,
        { error: "Market-data service is not configured" },
        503,
      );
    }

    const birdeyeUrl = new URL(incomingUrl.pathname, BIRDEYE_BASE_URL);
    birdeyeUrl.search = incomingUrl.search;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    try {
      const birdeyeResponse = await fetch(birdeyeUrl.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          "X-API-KEY": env.BIRDEYE_API_KEY,
          "x-chain": "solana",
        },
        signal: controller.signal,
      });

      const responseHeaders = createCorsHeaders(request, env);
      responseHeaders.set("Content-Type", "application/json; charset=utf-8");
      responseHeaders.set("Cache-Control", "no-store");
      responseHeaders.set("X-Content-Type-Options", "nosniff");

      return new Response(birdeyeResponse.body, {
        status: birdeyeResponse.status,
        headers: responseHeaders,
      });
    } catch (error: unknown) {
      const status = error instanceof Error && error.name === "AbortError" ? 504 : 502;
      return jsonResponse(
        request,
        env,
        { error: "Market-data upstream is temporarily unavailable" },
        status,
      );
    } finally {
      clearTimeout(timeout);
    }
  },
};
