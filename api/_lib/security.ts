import type { IncomingMessage, ServerResponse } from "node:http";
import { getDb } from "./db.ts";
import { hashIp, verifyAccessToken, type AccessTokenPayload } from "./crypto.ts";

export const REFRESH_COOKIE_NAME = "remot_rt";
export const REFRESH_TTL_DAYS = 30;
const MAX_JSON_BODY_BYTES = 256 * 1024;

const PROD_ALLOWED_ORIGINS = new Set([
  "https://remot-app.vercel.app",
  "tauri://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
]);

const LOCAL_DEV_ORIGINS = new Set([
  "http://localhost:1420",
  "http://127.0.0.1:1420",
  "http://localhost:3001",
  "http://127.0.0.1:3001",
]);

export function getHeader(req: IncomingMessage, name: string): string {
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

export function isLocalHost(host: string): boolean {
  const clean = host.trim().toLowerCase().split(":")[0];
  return clean === "localhost" || clean === "127.0.0.1";
}

export function isServerLocalDev(req: IncomingMessage): boolean {
  const envOk =
    process.env.VERCEL_ENV !== "production" &&
    process.env.VERCEL_ENV !== "preview" &&
    process.env.NODE_ENV !== "production" &&
    process.env.REMOT_LOCAL_DEV === "1";
  if (!envOk) return false;
  const host = getHeader(req, "host");
  return isLocalHost(host);
}

export function getClientIp(req: IncomingMessage): string {
  const fwd = getHeader(req, "x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = getHeader(req, "x-real-ip");
  if (realIp) return realIp.trim();
  return req.socket?.remoteAddress ?? "unknown";
}

export function getRequestBaseUrl(req: IncomingMessage): string {
  const protoHeader = getHeader(req, "x-forwarded-proto").split(",")[0].trim();
  const host = getHeader(req, "x-forwarded-host").split(",")[0].trim() || getHeader(req, "host");
  const proto = protoHeader || (isLocalHost(host) ? "http" : "https");
  return `${proto}://${host}`;
}

export function getAllowedOrigin(req: IncomingMessage): string | null {
  const origin = getHeader(req, "origin").trim();
  if (!origin) return null;
  if (PROD_ALLOWED_ORIGINS.has(origin)) return origin;
  if (isServerLocalDev(req) && LOCAL_DEV_ORIGINS.has(origin)) return origin;
  return null;
}

export function resolveSafeWebOrigin(req: IncomingMessage, candidate?: string | null): string {
  const clean = (candidate ?? "").trim().replace(/\/+$/, "");
  if (clean === "https://remot-app.vercel.app") {
    return clean;
  }
  if (
    isServerLocalDev(req) &&
    (clean === "http://localhost:1420" || clean === "http://127.0.0.1:1420")
  ) {
    return clean;
  }
  return isServerLocalDev(req) ? "http://localhost:1420" : "https://remot-app.vercel.app";
}

export function applySecurityHeaders(req: IncomingMessage, res: ServerResponse): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");

  const allowedOrigin = getAllowedOrigin(req);
  if (allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Client-Platform"
    );
    res.setHeader("Access-Control-Max-Age", "86400");
  }
}

export function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

export function sendHtml(res: ServerResponse, status: number, html: string): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
  );
  res.end(html);
}

export function sendError(res: ServerResponse, status: number, error: string): void {
  sendJson(res, status, { error });
}

export async function readJsonBody<T = Record<string, unknown>>(req: IncomingMessage): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_JSON_BODY_BYTES) {
        reject(new Error("PAYLOAD_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({} as T);
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        if (!raw) {
          resolve({} as T);
          return;
        }
        const parsed = JSON.parse(raw) as T;
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(new Error("INVALID_JSON"));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });

    req.on("error", () => reject(new Error("INVALID_JSON")));
  });
}

export function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = getHeader(req, "cookie");
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

export function setRefreshCookie(
  req: IncomingMessage,
  res: ServerResponse,
  token: string,
  maxAgeSeconds = REFRESH_TTL_DAYS * 24 * 60 * 60
): void {
  const secure = !isServerLocalDev(req);
  const parts = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "SameSite=Strict",
    "Path=/api/v1/auth",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function clearRefreshCookie(req: IncomingMessage, res: ServerResponse): void {
  setRefreshCookie(req, res, "", 0);
}

export function getClientPlatform(req: IncomingMessage): "web" | "desktop" | "android" {
  const val = getHeader(req, "x-client-platform").trim().toLowerCase();
  if (val === "desktop" || val === "android" || val === "web") return val;
  return "web";
}

export function requireAuth(req: IncomingMessage, res: ServerResponse): AccessTokenPayload | null {
  const auth = getHeader(req, "authorization").trim();
  if (!auth.startsWith("Bearer ")) {
    sendError(res, 401, "Authentication required.");
    return null;
  }
  const token = auth.slice(7).trim();
  const payload = verifyAccessToken(token);
  if (!payload) {
    sendError(res, 401, "Invalid or expired access token.");
    return null;
  }
  return payload;
}

export async function checkRateLimit(
  bucket: string,
  maxHits: number,
  windowSeconds: number,
  blockSeconds = 900
): Promise<{ allowed: boolean; retryAfterSec?: number }> {
  const sql = getDb();
  const rows = (await sql`
    INSERT INTO rate_limits (bucket, hits, window_start, blocked_until)
    VALUES (${bucket}, 1, NOW(), NULL)
    ON CONFLICT (bucket) DO UPDATE SET
      hits = CASE
        WHEN rate_limits.blocked_until IS NOT NULL AND rate_limits.blocked_until > NOW()
          THEN rate_limits.hits
        WHEN rate_limits.window_start + (${windowSeconds} * INTERVAL '1 second') < NOW()
          THEN 1
        ELSE rate_limits.hits + 1
      END,
      window_start = CASE
        WHEN rate_limits.blocked_until IS NOT NULL AND rate_limits.blocked_until > NOW()
          THEN rate_limits.window_start
        WHEN rate_limits.window_start + (${windowSeconds} * INTERVAL '1 second') < NOW()
          THEN NOW()
        ELSE rate_limits.window_start
      END,
      blocked_until = CASE
        WHEN rate_limits.blocked_until IS NOT NULL AND rate_limits.blocked_until > NOW()
          THEN rate_limits.blocked_until
        WHEN rate_limits.window_start + (${windowSeconds} * INTERVAL '1 second') >= NOW()
          AND rate_limits.hits + 1 > ${maxHits}
          THEN NOW() + (${blockSeconds} * INTERVAL '1 second')
        ELSE NULL
      END
    RETURNING hits, blocked_until
  `) as Array<{ hits: number; blocked_until: string | null }>;

  const row = rows[0];
  if (row?.blocked_until) {
    const retryMs = new Date(row.blocked_until).getTime() - Date.now();
    if (retryMs > 0) {
      return { allowed: false, retryAfterSec: Math.ceil(retryMs / 1000) };
    }
  }
  return { allowed: true };
}

export async function logAudit(
  userId: string | null,
  event: string,
  req: IncomingMessage,
  meta: Record<string, unknown> = {}
): Promise<void> {
  try {
    const sql = getDb();
    const ipHashed = hashIp(getClientIp(req));
    const platform = getClientPlatform(req);
    await sql`
      INSERT INTO audit_logs (user_id, event, ip_hash, platform, meta)
      VALUES (${userId}, ${event}, ${ipHashed}, ${platform}, ${JSON.stringify(meta)}::jsonb)
    `;
  } catch {
    // Audit logging must never break primary request handling
  }
}

export async function enforceActiveSession(
  auth: AccessTokenPayload,
  res: ServerResponse
): Promise<boolean> {
  const sql = getDb();
  const rows = (await sql`
    SELECT id FROM sessions
    WHERE id = ${auth.sid}
      AND user_id = ${auth.sub}
      AND revoked_at IS NULL
      AND expires_at > NOW()
    LIMIT 1
  `) as Array<{ id: string }>;
  if (rows.length === 0) {
    sendError(res, 401, "Session has been revoked.");
    return false;
  }
  return true;
}
