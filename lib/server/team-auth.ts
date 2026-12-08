import { headers } from "next/headers";
import { getDatabase, jsonError, normalizeEmail } from "./database";

export const demoTeamEmail = "equipe@achala.demo";
export const demoTeamPassword = "AchaLaEquipe26";
const isProduction = process.env.NODE_ENV === "production";
const demoSessionCookie = isProduction ? "__Host-achala-team-demo" : "achala-team-demo";
const demoSessionLifetimeSeconds = 30 * 24 * 60 * 60;
const demoTeamDisplayName = "Equipe AchaLá";

export type TeamMember = {
  displayName: string;
  email: string;
};

let schemaTask: Promise<void> | null = null;

export function ensureTeamAuthTables() {
  if (!schemaTask) {
    schemaTask = (async () => {
      const db = getDatabase();
      await db.prepare(`CREATE TABLE IF NOT EXISTS team_demo_sessions (
          token_hash TEXT PRIMARY KEY NOT NULL,
          email TEXT NOT NULL,
          display_name TEXT NOT NULL,
          expires_at INTEGER NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`).run();
      await db.prepare("CREATE INDEX IF NOT EXISTS team_demo_sessions_expiry_idx ON team_demo_sessions (expires_at)").run();
    })().catch((error) => {
      schemaTask = null;
      throw error;
    });
  }
  return schemaTask;
}

export async function verifyTeamCredentials(emailValue: unknown, passwordValue: unknown) {
  const email = normalizeEmail(emailValue);
  const password = typeof passwordValue === "string" ? passwordValue : "";
  if (email !== demoTeamEmail || !password || password.length > 128) return null;
  const supplied = new TextEncoder().encode(password);
  const expected = new TextEncoder().encode(demoTeamPassword);
  if (!constantTimeEqual(supplied, expected)) return null;
  return { email: demoTeamEmail, displayName: demoTeamDisplayName };
}

export async function createDemoTeamSession(account: { email: string; displayName: string }) {
  await ensureTeamAuthTables();
  const token = encodeBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await hashSessionToken(token);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + demoSessionLifetimeSeconds;
  const db = getDatabase();
  await db.prepare("DELETE FROM team_demo_sessions WHERE expires_at <= ?").bind(now).run();
  await db
    .prepare("INSERT INTO team_demo_sessions (token_hash, email, display_name, expires_at) VALUES (?, ?, ?, ?)")
    .bind(tokenHash, account.email, account.displayName, expiresAt)
    .run();
  return sessionCookie(token, demoSessionLifetimeSeconds);
}

export async function clearDemoTeamSession() {
  const token = await readDemoSessionToken();
  if (token) {
    try {
      await getDatabase()
        .prepare("DELETE FROM team_demo_sessions WHERE token_hash = ?")
        .bind(await hashSessionToken(token))
        .run();
    } catch (error) {
      console.warn("AchaLá demo session cleanup failed", error instanceof Error ? error.message : "unknown error");
    }
  }
  return sessionCookie("", 0);
}

export async function getDemoTeamMember(): Promise<TeamMember | null> {
  const token = await readDemoSessionToken();
  if (!token) return null;
  const tokenHash = await hashSessionToken(token);
  const row = await getDatabase()
    .prepare("SELECT email, display_name FROM team_demo_sessions WHERE token_hash = ? AND expires_at > ?")
    .bind(tokenHash, Math.floor(Date.now() / 1000))
    .first<{ email: string; display_name: string }>();
  return row ? { email: row.email, displayName: row.display_name } : null;
}

export async function requireTeamAccess() {
  await ensureTeamAuthTables();
  const member = await getDemoTeamMember();
  if (!member) {
    return { member: null, response: jsonError("Entre na área da equipe para continuar.", 401) };
  }
  return { member, response: null };
}

export async function getCurrentTeamState() {
  const member = await getDemoTeamMember();
  return { member: member ? { displayName: member.displayName, email: member.email } : null };
}

function sessionCookie(value: string, maxAge: number) {
  const secure = isProduction ? "; Secure" : "";
  return `${demoSessionCookie}=${value}; Path=/; HttpOnly; SameSite=Lax${secure}; Max-Age=${maxAge}`;
}

function readCookie(cookieHeader: string, name: string) {
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(";")) {
    const cookie = part.trim();
    if (cookie.startsWith(prefix)) return cookie.slice(prefix.length);
  }
  return null;
}

async function readDemoSessionToken() {
  const requestHeaders = await headers();
  const token = readCookie(requestHeaders.get("cookie") ?? "", demoSessionCookie);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

async function hashSessionToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return encodeBase64Url(new Uint8Array(digest));
}

function encodeBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}
