import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "hn_session";
const SESSION_DAYS = 30;

/**
 * Auth is optional. Leave `APP_PASSWORD` unset to run an open instance behind
 * your own reverse-proxy auth, or set it to require a password (recommended
 * when the instance is reachable from the internet).
 */
export function authEnabled(): boolean {
  return (process.env.APP_PASSWORD ?? "").length > 0;
}

function secret(): string {
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 16) return fromEnv;

  if (process.env.NETLIFY === "true" || process.env.NODE_ENV === "production") {
    if (authEnabled()) {
      console.warn(
        "SESSION_SECRET is not set (or < 16 chars); falling back to an insecure default secret.",
      );
    }
    return "hyper-notepad-insecure-dev-secret";
  }

  // Fall back to a persisted random secret in local development.
  const file = path.join(
    process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data"),
    ".session-secret",
  );
  try {
    if (fs.existsSync(file)) return fs.readFileSync(file, "utf8").trim();
    const value = randomBytes(32).toString("hex");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, value, { mode: 0o600 });
    return value;
  } catch {
    return "hyper-notepad-insecure-dev-secret";
  }
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function checkPassword(input: string): boolean {
  const expected = process.env.APP_PASSWORD ?? "";
  if (!expected) return true;
  const a = Buffer.from(String(input ?? ""));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function createSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ exp: Date.now() + SESSION_DAYS * 864e5 }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  if (!timingSafeEqual(a, b)) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}

export async function isAuthenticated(): Promise<boolean> {
  if (!authEnabled()) return true;
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

/** Guard for route handlers. Returns a Response when the caller must stop. */
export async function requireAuth(): Promise<{ ok: true } | { ok: false; response: Response }> {
  if (await isAuthenticated()) return { ok: true };
  return {
    ok: false,
    response: Response.json({ error: "Unauthorized" }, { status: 401 }),
  };
}
