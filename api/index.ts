import type { IncomingMessage, ServerResponse } from "node:http";
import { applySecurityHeaders, getRequestBaseUrl, sendError, sendJson } from "./_lib/security.js";
import { handleAuthRoute } from "./_lib/routes/auth.js";
import { handleAccountRoute } from "./_lib/routes/account.js";
import { handleWorkspaceRoute } from "./_lib/routes/workspace.js";

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  applySecurityHeaders(req, res);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    const baseUrl = getRequestBaseUrl(req);
    const url = new URL(req.url ?? "/", baseUrl);

    if (url.pathname === "/api/v1/health" && req.method === "GET") {
      sendJson(res, 200, { ok: true, service: "remot-api" });
      return;
    }

    if (await handleAuthRoute(req, res, url)) return;
    if (await handleAccountRoute(req, res, url)) return;
    if (await handleWorkspaceRoute(req, res, url)) return;

    sendError(res, 404, "Endpoint not found.");
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "PAYLOAD_TOO_LARGE") {
      sendError(res, 413, "Request body too large.");
      return;
    }
    if (code === "INVALID_JSON") {
      sendError(res, 400, "Invalid JSON payload.");
      return;
    }
    sendError(res, 500, "Internal server error.");
  }
}
