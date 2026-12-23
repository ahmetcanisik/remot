import type { IncomingMessage, ServerResponse } from "node:http";
import { getDb } from "../db.ts";
import {
  generateRecoveryCode,
  hashSecret,
  normalizeRecoveryCode,
  verifySecret,
} from "../crypto.ts";
import {
  clearRefreshCookie,
  enforceActiveSession,
  logAudit,
  readJsonBody,
  requireAuth,
  sendError,
  sendJson,
} from "../security.ts";
import {
  isValidEmail,
  isValidPassword,
  normalizeEmail,
  normalizeName,
  sanitizeAvatarColor,
  VALID_AVATAR_COLORS,
} from "../validation.ts";
import { formatUser, type DbUserRow } from "./auth.ts";

export async function handleAccountRoute(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL
): Promise<boolean> {
  const method = req.method ?? "GET";
  const path = url.pathname;
  if (!path.startsWith("/api/v1/me")) return false;

  const auth = requireAuth(req, res);
  if (!auth) return true;
  if (!(await enforceActiveSession(auth, res))) return true;

  const sql = getDb();

  // GET /api/v1/me
  if (method === "GET" && path === "/api/v1/me") {
    const rows = (await sql`SELECT * FROM users WHERE id = ${auth.sub} LIMIT 1`) as DbUserRow[];
    if (rows.length === 0) {
      sendError(res, 404, "Account not found.");
      return true;
    }
    sendJson(res, 200, { user: formatUser(rows[0]) });
    return true;
  }

  // PATCH /api/v1/me
  if (method === "PATCH" && path === "/api/v1/me") {
    const body = await readJsonBody(req);
    const currentRows = (await sql`SELECT * FROM users WHERE id = ${auth.sub} LIMIT 1`) as DbUserRow[];
    const current = currentRows[0];
    if (!current) {
      sendError(res, 404, "Account not found.");
      return true;
    }

    const nextName = body.name !== undefined ? normalizeName(body.name) : current.name;
    const nextEmail = body.email !== undefined ? normalizeEmail(body.email) : current.email;
    const nextColor =
      body.avatarColor !== undefined &&
      typeof body.avatarColor === "string" &&
      VALID_AVATAR_COLORS.has(body.avatarColor)
        ? sanitizeAvatarColor(body.avatarColor)
        : current.avatar_color;

    if (nextName.length < 2) {
      sendError(res, 400, "Name must be at least 2 characters.");
      return true;
    }
    if (!isValidEmail(nextEmail)) {
      sendError(res, 400, "Enter a valid email address.");
      return true;
    }

    if (nextEmail !== current.email) {
      const dup = (await sql`
        SELECT id FROM users WHERE email = ${nextEmail} AND id <> ${auth.sub} LIMIT 1
      `) as Array<{ id: string }>;
      if (dup.length > 0) {
        sendError(res, 409, "This email is already used by another account.");
        return true;
      }
    }

    const updated = (await sql`
      UPDATE users
      SET name = ${nextName},
          email = ${nextEmail},
          avatar_color = ${nextColor},
          updated_at = NOW()
      WHERE id = ${auth.sub}
      RETURNING *
    `) as DbUserRow[];

    await logAudit(auth.sub, "account.profile_updated", req);
    sendJson(res, 200, { user: formatUser(updated[0]) });
    return true;
  }

  // POST /api/v1/me/password
  if (method === "POST" && path === "/api/v1/me/password") {
    const body = await readJsonBody(req);
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = body.newPassword;

    if (!isValidPassword(newPassword)) {
      sendError(res, 400, "New password must be at least 8 characters.");
      return true;
    }

    const rows = (await sql`SELECT * FROM users WHERE id = ${auth.sub} LIMIT 1`) as DbUserRow[];
    const user = rows[0];
    if (!user) {
      sendError(res, 404, "Account not found.");
      return true;
    }

    if (user.password_hash) {
      if (!verifySecret(currentPassword, user.password_hash)) {
        sendError(res, 401, "Current password is incorrect.");
        return true;
      }
    }

    const newHash = hashSecret(newPassword);
    const updated = (await sql`
      UPDATE users
      SET password_hash = ${newHash},
          updated_at = NOW()
      WHERE id = ${auth.sub}
      RETURNING *
    `) as DbUserRow[];

    // Revoke all other sessions when password changes
    await sql`
      UPDATE sessions
      SET revoked_at = NOW()
      WHERE user_id = ${auth.sub} AND id <> ${auth.sid} AND revoked_at IS NULL
    `;

    await logAudit(auth.sub, "account.password_changed", req);
    sendJson(res, 200, { ok: true, user: formatUser(updated[0]) });
    return true;
  }

  // POST /api/v1/me/recovery-code
  if (method === "POST" && path === "/api/v1/me/recovery-code") {
    const body = await readJsonBody(req);
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";

    const rows = (await sql`SELECT password_hash FROM users WHERE id = ${auth.sub} LIMIT 1`) as Array<{
      password_hash: string | null;
    }>;
    const user = rows[0];
    if (!user) {
      sendError(res, 404, "Account not found.");
      return true;
    }

    if (user.password_hash && !verifySecret(currentPassword, user.password_hash)) {
      sendError(res, 401, "Current password is incorrect.");
      return true;
    }

    const recoveryCode = generateRecoveryCode();
    const recoveryHash = hashSecret(normalizeRecoveryCode(recoveryCode));
    await sql`
      UPDATE users
      SET recovery_hash = ${recoveryHash},
          updated_at = NOW()
      WHERE id = ${auth.sub}
    `;

    await logAudit(auth.sub, "account.recovery_code_regenerated", req);
    sendJson(res, 200, { ok: true, newRecoveryCode: recoveryCode });
    return true;
  }

  // GET /api/v1/me/sessions
  if (method === "GET" && path === "/api/v1/me/sessions") {
    const rows = (await sql`
      SELECT id, platform, user_agent, created_at, last_used_at
      FROM sessions
      WHERE user_id = ${auth.sub} AND revoked_at IS NULL AND expires_at > NOW()
      ORDER BY last_used_at DESC
    `) as Array<{
      id: string;
      platform: string;
      user_agent: string | null;
      created_at: string;
      last_used_at: string;
    }>;

    sendJson(res, 200, {
      sessions: rows.map((r) => ({
        id: r.id,
        platform: r.platform,
        userAgent: r.user_agent ?? "",
        createdAt: new Date(r.created_at).toISOString(),
        lastUsedAt: new Date(r.last_used_at).toISOString(),
        current: r.id === auth.sid,
      })),
    });
    return true;
  }

  // POST /api/v1/me/sessions/revoke-others
  if (method === "POST" && path === "/api/v1/me/sessions/revoke-others") {
    await sql`
      UPDATE sessions
      SET revoked_at = NOW()
      WHERE user_id = ${auth.sub} AND id <> ${auth.sid} AND revoked_at IS NULL
    `;
    await logAudit(auth.sub, "account.sessions_revoked_others", req);
    sendJson(res, 200, { ok: true });
    return true;
  }

  // DELETE /api/v1/me/sessions/:id
  if (method === "DELETE" && path.startsWith("/api/v1/me/sessions/")) {
    const sessionId = path.slice("/api/v1/me/sessions/".length).trim();
    if (!sessionId) {
      sendError(res, 400, "Missing session id.");
      return true;
    }
    await sql`
      UPDATE sessions
      SET revoked_at = NOW()
      WHERE id = ${sessionId} AND user_id = ${auth.sub} AND revoked_at IS NULL
    `;
    await logAudit(auth.sub, "account.session_revoked", req, { sessionId });
    sendJson(res, 200, { ok: true });
    return true;
  }

  // DELETE /api/v1/me
  if (method === "DELETE" && path === "/api/v1/me") {
    const body = await readJsonBody(req);
    const password = typeof body.password === "string" ? body.password : "";
    const confirmation = typeof body.confirmation === "string" ? body.confirmation.trim() : "";

    const rows = (await sql`SELECT password_hash FROM users WHERE id = ${auth.sub} LIMIT 1`) as Array<{
      password_hash: string | null;
    }>;
    const user = rows[0];
    if (!user) {
      sendError(res, 404, "Account not found.");
      return true;
    }

    if (user.password_hash) {
      if (!verifySecret(password, user.password_hash)) {
        sendError(res, 401, "Incorrect password.");
        return true;
      }
    } else if (confirmation !== "DELETE") {
      sendError(res, 400, "Type DELETE to confirm account deletion.");
      return true;
    }

    await logAudit(auth.sub, "account.deleted", req);
    await sql`DELETE FROM users WHERE id = ${auth.sub}`;
    clearRefreshCookie(req, res);
    sendJson(res, 200, { ok: true });
    return true;
  }

  return false;
}
