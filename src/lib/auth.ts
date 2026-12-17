// Autenticação do painel: Google OpenID Connect (gratuito) + sessão em D1.
// Não há palavras-passe guardadas: o hashing seguro de palavras-passe excede o limite de CPU do plano gratuito.
import { all, audit, first, run } from "./db";
import { Env, HttpError, nowIso, randomToken, redirect, sha256 } from "./util";

export interface User { id: number; email: string; name: string | null; role: "admin" | "colaborador"; csrf: string; }

const COOKIE = "fgs_s";
const SESSION_HOURS = 12;

function getCookie(req: Request, name: string) {
  const c = req.headers.get("cookie") || "";
  for (const part of c.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}

const isLocal = (url: URL) => url.hostname === "localhost" || url.hostname === "127.0.0.1";
const cookieAttrs = (url: URL) => `Path=/; HttpOnly; SameSite=Lax${isLocal(url) ? "" : "; Secure"}`;

export async function currentUser(req: Request, env: Env): Promise<User | null> {
  const tok = getCookie(req, COOKIE);
  if (!tok || tok.length > 100) return null;
  const h = await sha256(tok);
  const row = await first<any>(env,
    `SELECT u.id, u.email, u.name, u.role, s.csrf, s.expires_at FROM sessions s JOIN admin_users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND u.active = 1`, h);
  if (!row || row.expires_at < nowIso()) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role, csrf: row.csrf };
}

export async function createSession(env: Env, url: URL, userId: number) {
  const tok = randomToken(32);
  const csrf = randomToken(18);
  const exp = new Date(Date.now() + SESSION_HOURS * 3600e3).toISOString();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, csrf, expires_at) VALUES (?, ?, ?, ?)").bind(await sha256(tok), userId, csrf, exp),
    env.DB.prepare("UPDATE admin_users SET last_login_at = ? WHERE id = ?").bind(nowIso(), userId),
  ]);
  return `${COOKIE}=${tok}; ${cookieAttrs(url)}; Max-Age=${SESSION_HOURS * 3600}`;
}

export async function destroySession(req: Request, env: Env, url: URL) {
  const tok = getCookie(req, COOKIE);
  if (tok) await run(env, "DELETE FROM sessions WHERE token_hash = ?", await sha256(tok));
  return `${COOKIE}=; ${cookieAttrs(url)}; Max-Age=0`;
}

// Proteção CSRF: Origin tem de coincidir + token por sessão em todos os POST do painel.
export function checkCsrf(req: Request, url: URL, user: User, form: Map<string, string>) {
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) throw new HttpError(403, "Origem inválida.");
  if (form.get("_csrf") !== user.csrf) throw new HttpError(403, "Sessão expirada. Volte a carregar a página.");
}

export function requireRole(user: User, role: "admin" | "colaborador") {
  if (role === "admin" && user.role !== "admin") throw new HttpError(403, "Esta área é reservada a administradores.");
}

// ---------- Google OAuth ----------
export function baseUrl(env: Env, url: URL) {
  return (env.PUBLIC_BASE_URL || url.origin).replace(/\/$/, "");
}

export async function startGoogle(env: Env, url: URL) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new HttpError(503, "O login Google ainda não está configurado (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).");
  const state = randomToken(24);
  const nonce = randomToken(24);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM oauth_states WHERE created_at < ?").bind(new Date(Date.now() - 15 * 60e3).toISOString()),
    env.DB.prepare("INSERT INTO oauth_states (state, nonce) VALUES (?, ?)").bind(state, nonce),
  ]);
  const p = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${baseUrl(env, url)}/admin/auth/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    prompt: "select_account",
  });
  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${p}`, 302);
}

function b64urlDecode(s: string) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
}

export async function finishGoogle(req: Request, env: Env, url: URL): Promise<Response> {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) throw new HttpError(400, "Pedido de login inválido.");
  const st = await first<any>(env, "SELECT nonce, created_at FROM oauth_states WHERE state = ?", state);
  await run(env, "DELETE FROM oauth_states WHERE state = ?", state);
  if (!st || st.created_at < new Date(Date.now() - 15 * 60e3).toISOString()) throw new HttpError(400, "O pedido de login expirou. Tente novamente.");

  // Troca direta do código com a Google por TLS: o id_token recebido desta forma é de confiança (OIDC Core 3.1.3.7).
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${baseUrl(env, url)}/admin/auth/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!r.ok) throw new HttpError(401, "Não foi possível validar o login Google.");
  const tok = (await r.json()) as { id_token?: string };
  if (!tok.id_token) throw new HttpError(401, "Resposta da Google sem identificação.");
  const claims = JSON.parse(b64urlDecode(tok.id_token.split(".")[1]));
  const issOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  if (!issOk || claims.aud !== env.GOOGLE_CLIENT_ID || claims.nonce !== st.nonce || claims.exp * 1000 < Date.now() || claims.email_verified !== true || !claims.email)
    throw new HttpError(401, "Identificação Google inválida.");
  return loginEmail(env, url, String(claims.email).toLowerCase(), claims.name || null);
}

export async function loginEmail(env: Env, url: URL, email: string, name: string | null): Promise<Response> {
  let user = await first<any>(env, "SELECT id, active FROM admin_users WHERE email = ?", email);
  if (!user) {
    // Primeiro arranque: o email definido em ADMIN_BOOTSTRAP_EMAIL torna-se administrador, só se ainda não existir nenhum.
    const count = await first<any>(env, "SELECT COUNT(*) AS n FROM admin_users");
    const boot = (env.ADMIN_BOOTSTRAP_EMAIL || "").toLowerCase().trim();
    if (count?.n === 0 && boot && boot === email) {
      await run(env, "INSERT INTO admin_users (email, name, role) VALUES (?, ?, 'admin')", email, name);
      user = await first<any>(env, "SELECT id, active FROM admin_users WHERE email = ?", email);
      await audit(env, user.id, "bootstrap_admin", "admin_users", user.id);
    }
  }
  if (!user || !user.active) {
    await audit(env, null, "login_recusado", "admin_users", undefined, email.replace(/(.{2}).*(@.*)/, "$1***$2"));
    throw new HttpError(403, "Esta conta Google não tem acesso ao painel. Peça a um administrador para a adicionar.");
  }
  if (name) await run(env, "UPDATE admin_users SET name = COALESCE(name, ?) WHERE id = ?", name, user.id);
  const cookie = await createSession(env, url, user.id);
  await audit(env, user.id, "login", "admin_users", user.id);
  return redirect("/admin", 303, { "Set-Cookie": cookie });
}

export async function listUsers(env: Env) {
  return all(env, "SELECT id, email, name, role, active, last_login_at, created_at FROM admin_users ORDER BY role, name");
}
