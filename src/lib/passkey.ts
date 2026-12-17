// Login do painel com chaves de acesso (WebAuthn / passkeys). Gratuito, sem palavras-passe guardadas
// e sem segredos de terceiros: o servidor guarda apenas chaves públicas.
import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { audit, first, run } from "./db";
import { createSession } from "./auth";
import { Env, HttpError, json, nowIso, randomToken, sha256 } from "./util";

const RP_NAME = "Painel FitGroupStudio";
const CHALLENGE_TTL = 10 * 60e3;

function rp(url: URL) { return { rpID: url.hostname, origin: url.origin }; }

// Pedidos JSON do mesmo site apenas (proteção CSRF: Origin + Content-Type JSON)
async function readJson(req: Request, url: URL): Promise<any> {
  if (req.headers.get("origin") !== url.origin) throw new HttpError(403, "Origem inválida.");
  if (!(req.headers.get("content-type") || "").includes("application/json")) throw new HttpError(415, "Pedido inválido.");
  if (Number(req.headers.get("content-length") || "0") > 32 * 1024) throw new HttpError(413, "Pedido demasiado grande.");
  return req.json();
}

async function saveChallenge(env: Env, challenge: string, purpose: "registo" | "login", ref: string | null) {
  const id = randomToken(18);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM webauthn_challenges WHERE created_at < ?").bind(new Date(Date.now() - CHALLENGE_TTL).toISOString()),
    env.DB.prepare("INSERT INTO webauthn_challenges (id, challenge, purpose, ref) VALUES (?, ?, ?, ?)").bind(id, challenge, purpose, ref),
  ]);
  return id;
}
async function takeChallenge(env: Env, id: string, purpose: string) {
  const c = await first<any>(env, "SELECT * FROM webauthn_challenges WHERE id = ? AND purpose = ?", String(id || ""), purpose);
  await run(env, "DELETE FROM webauthn_challenges WHERE id = ?", String(id || ""));
  if (!c || c.created_at < new Date(Date.now() - CHALLENGE_TTL).toISOString()) throw new HttpError(400, "O pedido expirou. Tente novamente.");
  return c;
}

// ---------- Convites ----------
export async function createInvite(env: Env, userId: number, createdBy: number | null, days = 7) {
  const token = randomToken(24);
  await env.DB.batch([
    env.DB.prepare("UPDATE admin_invites SET used_at = ? WHERE user_id = ? AND used_at IS NULL").bind(nowIso(), userId),
    env.DB.prepare("INSERT INTO admin_invites (token_hash, user_id, created_by, expires_at) VALUES (?, ?, ?, ?)").bind(await sha256(token), userId, createdBy, new Date(Date.now() + days * 864e5).toISOString()),
  ]);
  return token;
}

export async function inviteInfo(env: Env, token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  return first<any>(env, `SELECT i.token_hash, i.expires_at, i.used_at, u.id AS user_id, u.email, u.name, u.role, u.active
    FROM admin_invites i JOIN admin_users u ON u.id = i.user_id WHERE i.token_hash = ?`, await sha256(token));
}

function validInvite(inv: any) {
  return inv && !inv.used_at && inv.active && inv.expires_at > nowIso();
}

// ---------- Registo (a partir de um convite) ----------
export async function registerOptions(req: Request, env: Env, url: URL) {
  const body = await readJson(req, url);
  const inv = await inviteInfo(env, String(body.token || ""));
  if (!validInvite(inv)) throw new HttpError(400, "Este convite já foi usado ou expirou. Peça um novo a um administrador.");
  const existing = await env.DB.prepare("SELECT id, transports FROM admin_passkeys WHERE user_id = ?").bind(inv.user_id).all<any>();
  const opts = await generateRegistrationOptions({
    rpName: RP_NAME, rpID: rp(url).rpID,
    userName: inv.email, userDisplayName: inv.name || inv.email,
    userID: new TextEncoder().encode(`fgs-user-${inv.user_id}`),
    attestationType: "none",
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
    excludeCredentials: (existing.results || []).map((c) => ({ id: c.id, transports: c.transports ? JSON.parse(c.transports) : undefined })),
  });
  const cid = await saveChallenge(env, opts.challenge, "registo", inv.token_hash);
  return json({ cid, options: opts });
}

export async function registerVerify(req: Request, env: Env, url: URL) {
  const body = await readJson(req, url);
  const inv = await inviteInfo(env, String(body.token || ""));
  if (!validInvite(inv)) throw new HttpError(400, "Este convite já foi usado ou expirou.");
  const ch = await takeChallenge(env, body.cid, "registo");
  if (ch.ref !== inv.token_hash) throw new HttpError(400, "Pedido inválido.");
  const { rpID, origin } = rp(url);
  let v;
  try {
    v = await verifyRegistrationResponse({ response: body.response, expectedChallenge: ch.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false });
  } catch { throw new HttpError(400, "Não foi possível validar a chave de acesso. Tente novamente."); }
  if (!v.verified || !v.registrationInfo) throw new HttpError(400, "A chave de acesso não foi aceite.");
  const cred = v.registrationInfo.credential;
  const label = String(body.label || "").slice(0, 60) || null;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO admin_passkeys (id, user_id, public_key, counter, transports, label) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(cred.id, inv.user_id, cred.publicKey.buffer.slice(cred.publicKey.byteOffset, cred.publicKey.byteOffset + cred.publicKey.byteLength), cred.counter, JSON.stringify(cred.transports || []), label),
    env.DB.prepare("UPDATE admin_invites SET used_at = ? WHERE token_hash = ?").bind(nowIso(), inv.token_hash),
  ]);
  await audit(env, inv.user_id, "registar_chave_acesso", "admin_passkeys", cred.id.slice(0, 12));
  const cookie = await createSession(env, url, inv.user_id);
  return new Response(JSON.stringify({ ok: true, redirect: "/admin" }), { headers: { "Content-Type": "application/json", "Set-Cookie": cookie } });
}

// ---------- Entrada ----------
export async function loginOptions(req: Request, env: Env, url: URL) {
  await readJson(req, url);
  const opts = await generateAuthenticationOptions({ rpID: rp(url).rpID, userVerification: "preferred" });
  const cid = await saveChallenge(env, opts.challenge, "login", null);
  return json({ cid, options: opts });
}

export async function loginVerify(req: Request, env: Env, url: URL) {
  const body = await readJson(req, url);
  const ch = await takeChallenge(env, body.cid, "login");
  const credId = String(body.response?.id || "");
  const pk = await first<any>(env, `SELECT p.*, u.active FROM admin_passkeys p JOIN admin_users u ON u.id = p.user_id WHERE p.id = ?`, credId);
  if (!pk || !pk.active) {
    await audit(env, null, "login_recusado", "admin_passkeys", credId.slice(0, 12), "chave desconhecida ou utilizador desativado");
    throw new HttpError(403, "Esta chave de acesso não está autorizada no painel.");
  }
  const { rpID, origin } = rp(url);
  let v;
  try {
    v = await verifyAuthenticationResponse({
      response: body.response, expectedChallenge: ch.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false,
      credential: { id: pk.id, publicKey: new Uint8Array(pk.public_key as ArrayBuffer), counter: pk.counter, transports: pk.transports ? JSON.parse(pk.transports) : undefined },
    });
  } catch { throw new HttpError(401, "Não foi possível validar a chave de acesso."); }
  if (!v.verified) throw new HttpError(401, "Chave de acesso inválida.");
  await run(env, "UPDATE admin_passkeys SET counter = ?, last_used_at = ? WHERE id = ?", v.authenticationInfo.newCounter, nowIso(), pk.id);
  await audit(env, pk.user_id, "login", "admin_users", pk.user_id, "chave de acesso");
  const cookie = await createSession(env, url, pk.user_id);
  return new Response(JSON.stringify({ ok: true, redirect: "/admin" }), { headers: { "Content-Type": "application/json", "Set-Cookie": cookie } });
}
