import { createPublicKey, verify } from "node:crypto";

const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_ENDPOINT = "https://www.googleapis.com/oauth2/v3/certs";

interface GoogleJwk {
  kty: string;
  kid?: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
  crv?: string;
  x?: string;
  y?: string;
}

interface JwkCache {
  keys: GoogleJwk[];
  expiresAt: number;
}

let cachedJwks: JwkCache | null = null;

export function isGoogleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function buildGoogleAuthUrl(input: {
  state: string;
  codeChallenge: string;
  nonce: string;
  redirectUri: string;
}): string {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: input.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: input.state,
    nonce: input.nonce,
    code_challenge: input.codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH_ENDPOINT}?${params.toString()}`;
}

export async function exchangeGoogleCode(input: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<{ idToken: string }> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code: input.code,
    code_verifier: input.codeVerifier,
    grant_type: "authorization_code",
    redirect_uri: input.redirectUri,
  });

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error("Google token exchange failed.");
  }

  const json = (await res.json()) as { id_token?: string };
  if (!json.id_token) {
    throw new Error("Google did not return an ID token.");
  }
  return { idToken: json.id_token };
}

async function getGoogleJwks(): Promise<GoogleJwk[]> {
  if (cachedJwks && cachedJwks.expiresAt > Date.now()) {
    return cachedJwks.keys;
  }
  const res = await fetch(GOOGLE_JWKS_ENDPOINT);
  if (!res.ok) {
    throw new Error("Failed to fetch Google signing keys.");
  }
  const data = (await res.json()) as { keys?: GoogleJwk[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  cachedJwks = { keys, expiresAt: Date.now() + 60 * 60 * 1000 };
  return keys;
}

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedNonce: string
): Promise<VerifiedGoogleIdentity> {
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed Google ID token.");
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as {
    kid?: string;
    alg?: string;
  };
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Unsupported Google ID token algorithm.");
  }

  const keys = await getGoogleJwks();
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    cachedJwks = null;
    const freshKeys = await getGoogleJwks();
    jwk = freshKeys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    throw new Error("Unknown Google signing key.");
  }

  const pubKey = createPublicKey({ key: jwk as never, format: "jwk" });
  const sigValid = verify(
    "RSA-SHA256",
    Buffer.from(`${headerB64}.${payloadB64}`, "utf8"),
    pubKey,
    Buffer.from(signatureB64, "base64url")
  );
  if (!sigValid) {
    throw new Error("Invalid Google ID token signature.");
  }

  const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
    iss?: string;
    aud?: string;
    exp?: number;
    nonce?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const now = Math.floor(Date.now() / 1000);
  if (payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com") {
    throw new Error("Invalid Google issuer.");
  }
  if (payload.aud !== clientId) {
    throw new Error("Invalid Google audience.");
  }
  if (typeof payload.exp !== "number" || payload.exp <= now) {
    throw new Error("Google ID token expired.");
  }
  if (payload.nonce !== expectedNonce) {
    throw new Error("Google nonce mismatch.");
  }
  if (!payload.sub || !payload.email || payload.email_verified !== true) {
    throw new Error("Google email is not verified.");
  }

  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: (payload.name || payload.email.split("@")[0] || "Google User").trim().slice(0, 80),
    picture: typeof payload.picture === "string" ? payload.picture : undefined,
  };
}
