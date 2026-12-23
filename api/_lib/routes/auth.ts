import type { IncomingMessage, ServerResponse } from "node:http";
import { getDb } from "../db.js";
import {
  ACCESS_TOKEN_TTL_SEC,
  createPkcePair,
  decryptText,
  encryptText,
  generateId,
  generateOpaqueToken,
  generateRecoveryCode,
  hashIp,
  hashSecret,
  normalizeRecoveryCode,
  sha256Hex,
  signAccessToken,
  verifySecret,
} from "../crypto.js";
import {
  REFRESH_COOKIE_NAME,
  REFRESH_TTL_DAYS,
  checkRateLimit,
  clearRefreshCookie,
  enforceActiveSession,
  getClientIp,
  getClientPlatform,
  getHeader,
  getRequestBaseUrl,
  isServerLocalDev,
  logAudit,
  parseCookies,
  readJsonBody,
  requireAuth,
  resolveSafeWebOrigin,
  sendError,
  sendHtml,
  sendJson,
  setRefreshCookie,
} from "../security.js";
import {
  buildGoogleAuthUrl,
  exchangeGoogleCode,
  isGoogleConfigured,
  verifyGoogleIdToken,
} from "../google.js";
import {
  isValidEmail,
  isValidPassword,
  normalizeEmail,
  normalizeName,
  sanitizeAvatarColor,
  toSafeString,
} from "../validation.js";

const LOCAL_ADMIN_EMAIL = "admin@remot.local";

export interface DbUserRow {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  password_hash: string | null;
  recovery_hash: string | null;
  google_sub: string | null;
  avatar_color: string;
  avatar_url: string | null;
  failed_login_attempts: number;
  locked_until: string | null;
  created_at: string;
  updated_at: string;
  last_login_at: string;
}

export function formatUser(row: DbUserRow) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role === "admin" ? "admin" : "user",
    avatarColor: sanitizeAvatarColor(row.avatar_color),
    avatarUrl: row.avatar_url ?? undefined,
    hasPassword: Boolean(row.password_hash),
    googleLinked: Boolean(row.google_sub),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    lastLoginAt: new Date(row.last_login_at).toISOString(),
  };
}

function getLocalAdminPassword(): string {
  return process.env.LOCAL_ADMIN_PASSWORD?.trim() || "Admin1234!";
}

async function createSessionForUser(
  req: IncomingMessage,
  res: ServerResponse,
  user: DbUserRow,
  remember: boolean,
  extra: Record<string, unknown> = {},
  status = 200
): Promise<void> {
  const sql = getDb();
  const sessionId = generateId("ses");
  const familyId = generateId("fam");
  const refreshToken = generateOpaqueToken(32);
  const refreshHash = sha256Hex(refreshToken);
  const platform = getClientPlatform(req);
  const userAgent = getHeader(req, "user-agent").slice(0, 240);
  const ipHashed = hashIp(getClientIp(req));
  const ttlDays = remember ? REFRESH_TTL_DAYS : 1;
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000).toISOString();

  await sql`
    INSERT INTO sessions (id, user_id, family_id, refresh_token_hash, platform, user_agent, ip_hash, expires_at)
    VALUES (${sessionId}, ${user.id}, ${familyId}, ${refreshHash}, ${platform}, ${userAgent}, ${ipHashed}, ${expiresAt})
  `;

  const role = user.role === "admin" ? "admin" : "user";
  const accessToken = signAccessToken({ userId: user.id, sessionId, role });

  if (platform === "web") {
    setRefreshCookie(req, res, refreshToken, ttlDays * 24 * 60 * 60);
    sendJson(res, status, {
      accessToken,
      expiresIn: ACCESS_TOKEN_TTL_SEC,
      user: formatUser(user),
      ...extra,
    });
  } else {
    sendJson(res, status, {
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SEC,
      user: formatUser(user),
      ...extra,
    });
  }
}

export async function handleAuthRoute(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL
): Promise<boolean> {
  const method = req.method ?? "GET";
  const path = url.pathname;
  const sql = getDb();
  const ipKey = hashIp(getClientIp(req));

  // GET /api/v1/auth/providers
  if (method === "GET" && path === "/api/v1/auth/providers") {
    sendJson(res, 200, {
      googleEnabled: isGoogleConfigured(),
      localAdminEnabled: isServerLocalDev(req),
    });
    return true;
  }

  // POST /api/v1/auth/register
  if (method === "POST" && path === "/api/v1/auth/register") {
    const rl = await checkRateLimit(`register:${ipKey}`, 10, 600, 900);
    if (!rl.allowed) {
      res.setHeader("Retry-After", String(rl.retryAfterSec ?? 60));
      sendError(res, 429, "Too many registration attempts. Try again later.");
      return true;
    }

    const body = await readJsonBody(req);
    const name = normalizeName(body.name);
    const email = normalizeEmail(body.email);
    const password = body.password;
    const avatarColor = sanitizeAvatarColor(body.avatarColor);
    const remember = body.remember !== false;

    if (name.length < 2) {
      sendError(res, 400, "Name must be at least 2 characters.");
      return true;
    }
    if (!isValidEmail(email)) {
      sendError(res, 400, "Enter a valid email address.");
      return true;
    }
    if (isServerLocalDev(req) && email === LOCAL_ADMIN_EMAIL) {
      sendError(res, 409, "This email is reserved for the local admin account.");
      return true;
    }
    if (!isValidPassword(password)) {
      sendError(res, 400, "Password must be at least 8 characters.");
      return true;
    }

    const existing = (await sql`SELECT id FROM users WHERE email = ${email} LIMIT 1`) as Array<{ id: string }>;
    if (existing.length > 0) {
      sendError(res, 409, "An account with this email already exists.");
      return true;
    }

    const userId = generateId("usr");
    const passwordHash = hashSecret(password);
    const recoveryCode = generateRecoveryCode();
    const recoveryHash = hashSecret(normalizeRecoveryCode(recoveryCode));

    const inserted = (await sql`
      INSERT INTO users (id, email, name, role, password_hash, recovery_hash, avatar_color)
      VALUES (${userId}, ${email}, ${name}, 'user', ${passwordHash}, ${recoveryHash}, ${avatarColor})
      RETURNING *
    `) as DbUserRow[];
    const user = inserted[0];

    await sql`
      INSERT INTO user_settings (user_id)
      VALUES (${user.id})
      ON CONFLICT (user_id) DO NOTHING
    `;

    await logAudit(user.id, "auth.register", req);
    await createSessionForUser(req, res, user, remember, { recoveryCode }, 201);
    return true;
  }

  // POST /api/v1/auth/login
  if (method === "POST" && path === "/api/v1/auth/login") {
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    const remember = body.remember !== false;

    const ipRl = await checkRateLimit(`login-ip:${ipKey}`, 25, 300, 900);
    if (!ipRl.allowed) {
      res.setHeader("Retry-After", String(ipRl.retryAfterSec ?? 60));
      sendError(res, 429, "Too many login attempts. Try again later.");
      return true;
    }

    if (!email || !password) {
      sendError(res, 400, "Enter your email and password.");
      return true;
    }

    // Strict local-development-only admin account (4-layer env + localhost guard)
    if (email === LOCAL_ADMIN_EMAIL) {
      if (!isServerLocalDev(req)) {
        sendError(res, 401, "Invalid email or password.");
        return true;
      }
      if (password !== getLocalAdminPassword()) {
        sendError(res, 401, "Invalid email or password.");
        return true;
      }
      const adminPassHash = hashSecret(getLocalAdminPassword());
      const rows = (await sql`
        INSERT INTO users (id, email, name, role, password_hash, avatar_color)
        VALUES ('usr-local-admin', ${LOCAL_ADMIN_EMAIL}, 'Local Admin', 'admin', ${adminPassHash}, 'lime')
        ON CONFLICT (email) DO UPDATE SET
          role = 'admin',
          last_login_at = NOW(),
          updated_at = NOW(),
          failed_login_attempts = 0,
          locked_until = NULL
        RETURNING *
      `) as DbUserRow[];
      const adminUser = rows[0];
      await sql`
        INSERT INTO user_settings (user_id, setup_completed)
        VALUES (${adminUser.id}, TRUE)
        ON CONFLICT (user_id) DO NOTHING
      `;
      await logAudit(adminUser.id, "auth.local_admin_login", req);
      await createSessionForUser(req, res, adminUser, remember);
      return true;
    }

    const emailRl = await checkRateLimit(`login-email:${sha256Hex(email).slice(0, 24)}`, 12, 300, 600);
    if (!emailRl.allowed) {
      res.setHeader("Retry-After", String(emailRl.retryAfterSec ?? 60));
      sendError(res, 429, "Too many attempts for this account. Try again later.");
      return true;
    }

    const rows = (await sql`SELECT * FROM users WHERE email = ${email} LIMIT 1`) as DbUserRow[];
    const user = rows[0];
    if (!user || !user.password_hash) {
      sendError(res, 401, "Invalid email or password.");
      return true;
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      sendError(res, 423, "Account temporarily locked after failed attempts. Try again later.");
      return true;
    }

    const valid = verifySecret(password, user.password_hash);
    if (!valid) {
      const nextAttempts = (user.failed_login_attempts ?? 0) + 1;
      const shouldLock = nextAttempts >= 5;
      await sql`
        UPDATE users
        SET failed_login_attempts = ${nextAttempts},
            locked_until = ${shouldLock ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null},
            updated_at = NOW()
        WHERE id = ${user.id}
      `;
      await logAudit(user.id, "auth.login_failed", req, { attempts: nextAttempts });
      sendError(
        res,
        shouldLock ? 423 : 401,
        shouldLock
          ? "Account locked for 15 minutes after 5 failed attempts."
          : "Invalid email or password."
      );
      return true;
    }

    const updated = (await sql`
      UPDATE users
      SET failed_login_attempts = 0,
          locked_until = NULL,
          last_login_at = NOW(),
          updated_at = NOW()
      WHERE id = ${user.id}
      RETURNING *
    `) as DbUserRow[];

    await logAudit(user.id, "auth.login", req);
    await createSessionForUser(req, res, updated[0], remember);
    return true;
  }

  // POST /api/v1/auth/refresh
  if (method === "POST" && path === "/api/v1/auth/refresh") {
    const body = await readJsonBody(req);
    const cookies = parseCookies(req);
    const platform = getClientPlatform(req);
    const refreshToken =
      typeof body.refreshToken === "string" && body.refreshToken.trim()
        ? body.refreshToken.trim()
        : cookies[REFRESH_COOKIE_NAME] ?? "";

    if (!refreshToken) {
      sendError(res, 401, "Missing refresh token.");
      return true;
    }

    const tokenHash = sha256Hex(refreshToken);

    // Check reuse detection first
    const reusedRows = (await sql`
      SELECT id, user_id, family_id FROM sessions
      WHERE previous_token_hash = ${tokenHash}
      LIMIT 1
    `) as Array<{ id: string; user_id: string; family_id: string }>;

    if (reusedRows.length > 0) {
      const reused = reusedRows[0];
      await sql`
        UPDATE sessions
        SET revoked_at = NOW()
        WHERE family_id = ${reused.family_id} AND revoked_at IS NULL
      `;
      clearRefreshCookie(req, res);
      await logAudit(reused.user_id, "auth.refresh_reuse_detected", req, {
        familyId: reused.family_id,
      });
      sendError(res, 401, "Session compromised and revoked. Please sign in again.");
      return true;
    }

    const sessionRows = (await sql`
      SELECT s.id, s.user_id, s.family_id, s.expires_at, s.revoked_at, u.*
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.refresh_token_hash = ${tokenHash}
      LIMIT 1
    `) as Array<
      DbUserRow & {
        user_id: string;
        family_id: string;
        expires_at: string;
        revoked_at: string | null;
      }
    >;

    const record = sessionRows[0];
    if (!record || record.revoked_at || new Date(record.expires_at).getTime() <= Date.now()) {
      clearRefreshCookie(req, res);
      sendError(res, 401, "Refresh token is invalid or expired.");
      return true;
    }

    // Rotate refresh token atomically
    const newRefreshToken = generateOpaqueToken(32);
    const newRefreshHash = sha256Hex(newRefreshToken);
    const sessionId = record.id;

    // Fetch true session id cleanly (since SELECT u.* overrides s.id)
    const exactSession = (await sql`
      UPDATE sessions
      SET previous_token_hash = refresh_token_hash,
          refresh_token_hash = ${newRefreshHash},
          last_used_at = NOW()
      WHERE refresh_token_hash = ${tokenHash}
        AND revoked_at IS NULL
      RETURNING id, expires_at
    `) as Array<{ id: string; expires_at: string }>;

    if (exactSession.length === 0) {
      clearRefreshCookie(req, res);
      sendError(res, 401, "Refresh token already rotated.");
      return true;
    }

    const actualSessionId = exactSession[0].id || sessionId;
    const role = record.role === "admin" ? "admin" : "user";
    const accessToken = signAccessToken({
      userId: record.user_id,
      sessionId: actualSessionId,
      role,
    });
    const maxAgeSec = Math.max(
      60,
      Math.floor((new Date(exactSession[0].expires_at).getTime() - Date.now()) / 1000)
    );

    const userRow: DbUserRow = {
      ...record,
      id: record.user_id,
    };

    if (platform === "web") {
      setRefreshCookie(req, res, newRefreshToken, maxAgeSec);
      sendJson(res, 200, {
        accessToken,
        expiresIn: ACCESS_TOKEN_TTL_SEC,
        user: formatUser(userRow),
      });
    } else {
      sendJson(res, 200, {
        accessToken,
        refreshToken: newRefreshToken,
        expiresIn: ACCESS_TOKEN_TTL_SEC,
        user: formatUser(userRow),
      });
    }
    return true;
  }

  // POST /api/v1/auth/logout
  if (method === "POST" && path === "/api/v1/auth/logout") {
    const body = await readJsonBody(req);
    const cookies = parseCookies(req);
    const refreshToken =
      typeof body.refreshToken === "string" && body.refreshToken.trim()
        ? body.refreshToken.trim()
        : cookies[REFRESH_COOKIE_NAME] ?? "";
    if (refreshToken) {
      const hash = sha256Hex(refreshToken);
      await sql`
        UPDATE sessions SET revoked_at = NOW()
        WHERE refresh_token_hash = ${hash} AND revoked_at IS NULL
      `;
    }
    clearRefreshCookie(req, res);
    sendJson(res, 200, { ok: true });
    return true;
  }

  // POST /api/v1/auth/verify-password
  if (method === "POST" && path === "/api/v1/auth/verify-password") {
    const auth = requireAuth(req, res);
    if (!auth) return true;
    if (!(await enforceActiveSession(auth, res))) return true;

    const body = await readJsonBody(req);
    const password = typeof body.password === "string" ? body.password : "";
    if (!password) {
      sendError(res, 400, "Enter your password.");
      return true;
    }

    const rows = (await sql`SELECT password_hash, email, role FROM users WHERE id = ${auth.sub} LIMIT 1`) as Array<{
      password_hash: string | null;
      email: string;
      role: string;
    }>;
    const user = rows[0];
    if (!user) {
      sendError(res, 401, "Account not found.");
      return true;
    }
    if (
      isServerLocalDev(req) &&
      user.email === LOCAL_ADMIN_EMAIL &&
      user.role === "admin" &&
      password === getLocalAdminPassword()
    ) {
      sendJson(res, 200, { ok: true });
      return true;
    }
    if (!verifySecret(password, user.password_hash)) {
      sendError(res, 401, "Incorrect password.");
      return true;
    }
    sendJson(res, 200, { ok: true });
    return true;
  }

  // POST /api/v1/auth/recover
  if (method === "POST" && path === "/api/v1/auth/recover") {
    const rl = await checkRateLimit(`recover:${ipKey}`, 10, 600, 900);
    if (!rl.allowed) {
      res.setHeader("Retry-After", String(rl.retryAfterSec ?? 60));
      sendError(res, 429, "Too many recovery attempts. Try again later.");
      return true;
    }

    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const recoveryCode = normalizeRecoveryCode(toSafeString(body.recoveryCode, 64));
    const newPassword = body.newPassword;

    if (!isValidEmail(email)) {
      sendError(res, 400, "Enter a valid email address.");
      return true;
    }
    if (recoveryCode.length < 12) {
      sendError(res, 400, "Enter your full recovery code.");
      return true;
    }
    if (!isValidPassword(newPassword)) {
      sendError(res, 400, "New password must be at least 8 characters.");
      return true;
    }

    const rows = (await sql`SELECT * FROM users WHERE email = ${email} LIMIT 1`) as DbUserRow[];
    const user = rows[0];
    if (!user || !verifySecret(recoveryCode, user.recovery_hash)) {
      sendError(res, 401, "Invalid email or recovery code.");
      return true;
    }

    const newPasswordHash = hashSecret(newPassword);
    const nextRecoveryCode = generateRecoveryCode();
    const nextRecoveryHash = hashSecret(normalizeRecoveryCode(nextRecoveryCode));

    await sql`
      UPDATE users
      SET password_hash = ${newPasswordHash},
          recovery_hash = ${nextRecoveryHash},
          failed_login_attempts = 0,
          locked_until = NULL,
          updated_at = NOW()
      WHERE id = ${user.id}
    `;
    await sql`
      UPDATE sessions SET revoked_at = NOW()
      WHERE user_id = ${user.id} AND revoked_at IS NULL
    `;
    await logAudit(user.id, "auth.password_recovered", req);
    sendJson(res, 200, { ok: true, newRecoveryCode: nextRecoveryCode });
    return true;
  }

  // GET /api/v1/auth/google/start (Web redirect flow)
  if (method === "GET" && path === "/api/v1/auth/google/start") {
    if (!isGoogleConfigured()) {
      sendError(res, 503, "Google Sign-In is not configured yet.");
      return true;
    }
    const state = generateOpaqueToken(24);
    const stateHash = sha256Hex(state);
    const nonce = generateOpaqueToken(16);
    const { verifier, challenge } = createPkcePair();
    const verifierEnc = encryptText(verifier);
    const baseUrl = getRequestBaseUrl(req);
    const redirectUri = `${baseUrl}/api/v1/auth/google/callback`;
    const clientOrigin = resolveSafeWebOrigin(req, url.searchParams.get("origin"));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await sql`
      INSERT INTO oauth_states (state_hash, code_verifier_enc, nonce, platform, client_origin, expires_at)
      VALUES (${stateHash}, ${verifierEnc}, ${nonce}, 'web', ${clientOrigin}, ${expiresAt})
    `;

    const authUrl = buildGoogleAuthUrl({ state, codeChallenge: challenge, nonce, redirectUri });
    res.statusCode = 302;
    res.setHeader("Location", authUrl);
    res.end();
    return true;
  }

  // POST /api/v1/auth/google/init (Desktop / Android polling flow)
  if (method === "POST" && path === "/api/v1/auth/google/init") {
    if (!isGoogleConfigured()) {
      sendError(res, 503, "Google Sign-In is not configured yet.");
      return true;
    }
    const rl = await checkRateLimit(`oauth-init:${ipKey}`, 20, 300, 600);
    if (!rl.allowed) {
      sendError(res, 429, "Too many sign-in attempts. Try again later.");
      return true;
    }
    const state = generateOpaqueToken(24);
    const stateHash = sha256Hex(state);
    const pollToken = generateOpaqueToken(24);
    const pollTokenHash = sha256Hex(pollToken);
    const nonce = generateOpaqueToken(16);
    const { verifier, challenge } = createPkcePair();
    const verifierEnc = encryptText(verifier);
    const platform = getClientPlatform(req);
    const baseUrl = getRequestBaseUrl(req);
    const redirectUri = `${baseUrl}/api/v1/auth/google/callback`;
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await sql`
      INSERT INTO oauth_states (state_hash, code_verifier_enc, nonce, platform, client_origin, poll_token_hash, expires_at)
      VALUES (${stateHash}, ${verifierEnc}, ${nonce}, ${platform}, ${baseUrl}, ${pollTokenHash}, ${expiresAt})
    `;

    const authUrl = buildGoogleAuthUrl({ state, codeChallenge: challenge, nonce, redirectUri });
    sendJson(res, 200, { authUrl, pollToken });
    return true;
  }

  // GET /api/v1/auth/google/callback
  if (method === "GET" && path === "/api/v1/auth/google/callback") {
    const code = url.searchParams.get("code") ?? "";
    const state = url.searchParams.get("state") ?? "";
    const oauthErr = url.searchParams.get("error");

    if (oauthErr || !code || !state) {
      sendHtml(
        res,
        400,
        `<!doctype html><html><body style="font-family:sans-serif;padding:40px;text-align:center"><h2>Google Sign-In Cancelled</h2><p>You can close this tab and return to remot.</p></body></html>`
      );
      return true;
    }

    const stateHash = sha256Hex(state);
    const rows = (await sql`
      SELECT * FROM oauth_states
      WHERE state_hash = ${stateHash} AND consumed_at IS NULL AND expires_at > NOW()
      LIMIT 1
    `) as Array<{
      state_hash: string;
      code_verifier_enc: string;
      nonce: string;
      platform: string;
      client_origin: string;
      poll_token_hash: string | null;
    }>;

    const oauthRow = rows[0];
    if (!oauthRow) {
      sendHtml(
        res,
        400,
        `<!doctype html><html><body style="font-family:sans-serif;padding:40px;text-align:center"><h2>Session Expired</h2><p>Please try signing in with Google again.</p></body></html>`
      );
      return true;
    }

    try {
      const codeVerifier = decryptText(oauthRow.code_verifier_enc);
      const baseUrl = getRequestBaseUrl(req);
      const redirectUri = `${baseUrl}/api/v1/auth/google/callback`;
      const { idToken } = await exchangeGoogleCode({ code, codeVerifier, redirectUri });
      const identity = await verifyGoogleIdToken(idToken, oauthRow.nonce);

      // Upsert user by google_sub or verified email
      let userRows = (await sql`
        SELECT * FROM users WHERE google_sub = ${identity.sub} OR email = ${identity.email} LIMIT 1
      `) as DbUserRow[];

      let user: DbUserRow;
      if (userRows.length > 0) {
        const updated = (await sql`
          UPDATE users
          SET google_sub = COALESCE(google_sub, ${identity.sub}),
              avatar_url = COALESCE(${identity.picture ?? null}, avatar_url),
              last_login_at = NOW(),
              updated_at = NOW()
          WHERE id = ${userRows[0].id}
          RETURNING *
        `) as DbUserRow[];
        user = updated[0];
      } else {
        const userId = generateId("usr");
        const inserted = (await sql`
          INSERT INTO users (id, email, name, role, google_sub, avatar_color, avatar_url)
          VALUES (${userId}, ${identity.email}, ${identity.name}, 'user', ${identity.sub}, 'blue', ${identity.picture ?? null})
          RETURNING *
        `) as DbUserRow[];
        user = inserted[0];
        await sql`
          INSERT INTO user_settings (user_id)
          VALUES (${user.id})
          ON CONFLICT (user_id) DO NOTHING
        `;
      }

      const handoffCode = generateOpaqueToken(32);
      const handoffHash = sha256Hex(handoffCode);
      await sql`
        UPDATE oauth_states
        SET handoff_code_hash = ${handoffHash},
            handoff_user_id = ${user.id},
            consumed_at = NOW()
        WHERE state_hash = ${oauthRow.state_hash}
      `;

      await logAudit(user.id, "auth.google_callback", req);

      if (oauthRow.platform === "web") {
        const target = new URL("/", oauthRow.client_origin || baseUrl);
        target.searchParams.set("oauth_code", handoffCode);
        res.statusCode = 302;
        res.setHeader("Location", target.toString());
        res.end();
      } else {
        // Store encrypted handoff temporarily for poll endpoint by setting a short-lived marker
        const handoffEnc = encryptText(handoffCode);
        await sql`
          UPDATE oauth_states
          SET code_verifier_enc = ${handoffEnc},
              expires_at = ${new Date(Date.now() + 2 * 60 * 1000).toISOString()}
          WHERE state_hash = ${oauthRow.state_hash}
        `;
        sendHtml(
          res,
          200,
          `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:48px 24px;text-align:center;background:#f6f8fa;color:#16212c"><div style="max-width:360px;margin:0 auto;background:#fff;border-radius:24px;padding:32px;box-shadow:0 4px 20px rgba(0,0,0,0.06)"><h2 style="margin:0 0 8px">Signed in!</h2><p style="margin:0;color:#6c7a89;font-size:14px">You can close this browser tab and return to <strong>remot</strong>.</p></div></body></html>`
        );
      }
    } catch {
      sendHtml(
        res,
        400,
        `<!doctype html><html><body style="font-family:sans-serif;padding:40px;text-align:center"><h2>Google Sign-In Failed</h2><p>Verification could not be completed. Please try again.</p></body></html>`
      );
    }
    return true;
  }

  // POST /api/v1/auth/google/poll (Desktop / Android)
  if (method === "POST" && path === "/api/v1/auth/google/poll") {
    const body = await readJsonBody(req);
    const pollToken = toSafeString(body.pollToken, 128);
    if (!pollToken) {
      sendError(res, 400, "Missing poll token.");
      return true;
    }
    const pollHash = sha256Hex(pollToken);
    const rows = (await sql`
      SELECT state_hash, handoff_code_hash, handoff_user_id, code_verifier_enc, consumed_at, expires_at
      FROM oauth_states
      WHERE poll_token_hash = ${pollHash}
      LIMIT 1
    `) as Array<{
      state_hash: string;
      handoff_code_hash: string | null;
      handoff_user_id: string | null;
      code_verifier_enc: string;
      consumed_at: string | null;
      expires_at: string;
    }>;

    const row = rows[0];
    if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
      sendJson(res, 200, { status: "expired" });
      return true;
    }
    if (!row.handoff_code_hash || !row.handoff_user_id) {
      sendJson(res, 200, { status: "pending" });
      return true;
    }
    const handoffCode = decryptText(row.code_verifier_enc);
    sendJson(res, 200, { status: "ready", handoffCode });
    return true;
  }

  // POST /api/v1/auth/google/exchange (Single-use handoff -> session)
  if (method === "POST" && path === "/api/v1/auth/google/exchange") {
    const body = await readJsonBody(req);
    const handoffCode = toSafeString(body.handoffCode, 128);
    if (!handoffCode) {
      sendError(res, 400, "Missing handoff code.");
      return true;
    }
    const handoffHash = sha256Hex(handoffCode);
    const claimed = (await sql`
      DELETE FROM oauth_states
      WHERE handoff_code_hash = ${handoffHash} AND expires_at > NOW()
      RETURNING handoff_user_id
    `) as Array<{ handoff_user_id: string | null }>;

    const userId = claimed[0]?.handoff_user_id;
    if (!userId) {
      sendError(res, 401, "Invalid or expired sign-in code.");
      return true;
    }

    const userRows = (await sql`SELECT * FROM users WHERE id = ${userId} LIMIT 1`) as DbUserRow[];
    if (userRows.length === 0) {
      sendError(res, 404, "Account not found.");
      return true;
    }

    await logAudit(userId, "auth.google_login", req);
    await createSessionForUser(req, res, userRows[0], true);
    return true;
  }

  return false;
}
