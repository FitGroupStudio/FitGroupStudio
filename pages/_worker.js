var __freeze = Object.freeze;
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __template = (cooked, raw2) => __freeze(__defProp(cooked, "raw", { value: __freeze(raw2 || cooked.slice()) }));

// src/lib/db.ts
var siteMemo = null;
async function loadSite(env) {
  if (siteMemo && Date.now() - siteMemo.at < 6e4) return siteMemo.data;
  try {
    const data = await loadSiteFresh(env);
    siteMemo = { at: Date.now(), data };
    return data;
  } catch (e) {
    if (siteMemo) return siteMemo.data;
    throw e;
  }
}
__name(loadSite, "loadSite");
async function loadSiteFresh(env) {
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const [s, b, c, pl] = await env.DB.batch([
    env.DB.prepare("SELECT key, value FROM settings"),
    env.DB.prepare("SELECT key, value FROM content_blocks"),
    env.DB.prepare(
      "SELECT id, name, code, banner_text FROM campaigns WHERE active = 1 AND banner_text IS NOT NULL AND banner_text <> '' AND (starts_on IS NULL OR starts_on = '' OR starts_on <= ?1) AND (ends_on IS NULL OR ends_on = '' OR ends_on >= ?1) ORDER BY id DESC LIMIT 1"
    ).bind(today),
    env.DB.prepare("SELECT id, slug, name, price_cents, next_price_cents, next_price_from, highlight FROM membership_plans WHERE active = 1 ORDER BY sort")
  ]);
  const settings = {};
  for (const r of s.results || []) settings[r.key] = r.value;
  const blocks = {};
  for (const r of b.results || []) blocks[r.key] = r.value;
  return { settings, blocks, activeCampaign: (c.results || [])[0] || null, plans: pl.results || [] };
}
__name(loadSiteFresh, "loadSiteFresh");
async function all(env, sql, ...binds) {
  const r = await env.DB.prepare(sql).bind(...binds).all();
  return r.results || [];
}
__name(all, "all");
async function first(env, sql, ...binds) {
  return await env.DB.prepare(sql).bind(...binds).first() ?? null;
}
__name(first, "first");
async function run(env, sql, ...binds) {
  return env.DB.prepare(sql).bind(...binds).run();
}
__name(run, "run");
async function audit(env, userId, action, entity, entityId, details) {
  await run(env, "INSERT INTO audit_log (user_id, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?)", userId, action, entity ?? null, entityId != null ? String(entityId) : null, details ?? null);
}
__name(audit, "audit");

// src/lib/util.ts
var SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Strict-Transport-Security": "max-age=31536000"
};
function page(body, init = {}) {
  const h = {
    "Content-Type": "text/html; charset=utf-8",
    ...SECURITY_HEADERS,
    "Content-Security-Policy": init.csp || "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' https://challenges.cloudflare.com; frame-src https://www.google.com https://challenges.cloudflare.com; connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'",
    "X-Frame-Options": "DENY",
    ...init.headers || {}
  };
  if (init.noindex) h["X-Robots-Tag"] = "noindex, nofollow";
  return new Response(typeof body === "string" ? body : body.value, { status: init.status || 200, headers: h });
}
__name(page, "page");
var redirect = /* @__PURE__ */ __name((to, status = 303, headers = {}) => new Response(null, { status, headers: { Location: to, ...headers } }), "redirect");
var json = /* @__PURE__ */ __name((data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...SECURITY_HEADERS } }), "json");
var nowIso = /* @__PURE__ */ __name(() => (/* @__PURE__ */ new Date()).toISOString(), "nowIso");
var LIS = "Europe/Lisbon";
function lisbonParts(d = /* @__PURE__ */ new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: LIS, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const wd = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday] || 1;
  return { day: `${p.year}-${p.month}-${p.day}`, month: `${p.year}-${p.month}`, time: `${p.hour === "24" ? "00" : p.hour}:${p.minute}`, weekday: wd };
}
__name(lisbonParts, "lisbonParts");
function fmtDate(iso, withTime = false) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-PT", { timeZone: LIS, day: "2-digit", month: "2-digit", year: "numeric", ...withTime ? { hour: "2-digit", minute: "2-digit" } : {} }).format(d);
}
__name(fmtDate, "fmtDate");
function lisbonLocalToIso(v) {
  if (!v || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v)) return null;
  const [d, t = "09:00"] = v.split("T");
  const guess = /* @__PURE__ */ new Date(`${d}T${t}:00Z`);
  const lp = lisbonParts(guess);
  const asLis = /* @__PURE__ */ new Date(`${lp.day}T${lp.time}:00Z`);
  const offset = asLis.getTime() - guess.getTime();
  return new Date(guess.getTime() - offset).toISOString();
}
__name(lisbonLocalToIso, "lisbonLocalToIso");
function isoToLisbonLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = lisbonParts(d);
  return `${p.day}T${p.time}`;
}
__name(isoToLisbonLocal, "isoToLisbonLocal");
var euro = /* @__PURE__ */ __name((cents) => cents === null || cents === void 0 ? "" : new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(cents / 100), "euro");
async function sha256(s) {
  const data = typeof s === "string" ? new TextEncoder().encode(s) : s;
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(sha256, "sha256");
function randomToken(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(randomToken, "randomToken");
async function readForm(req, maxBytes = 64 * 1024, maxValue = 5e3) {
  const len = Number(req.headers.get("content-length") || "0");
  if (len > maxBytes) throw new HttpError(413, "Pedido demasiado grande.");
  const fd = await req.formData();
  const m = /* @__PURE__ */ new Map();
  for (const [k, v] of fd.entries()) if (typeof v === "string") m.set(k, v.slice(0, maxValue));
  return m;
}
__name(readForm, "readForm");
var str = /* @__PURE__ */ __name((f, k, max = 200) => (f.get(k) || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max), "str");
var intOrNull = /* @__PURE__ */ __name((v) => v && /^\d+$/.test(v) ? parseInt(v, 10) : null, "intOrNull");
var HttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
  status;
  static {
    __name(this, "HttpError");
  }
};
function normalizePhone(v) {
  let d = v.replace(/[\s().-]/g, "");
  if (d.startsWith("00")) d = "+" + d.slice(2);
  if (/^\+351[29]\d{8}$/.test(d)) return d;
  if (/^[29]\d{8}$/.test(d)) return "+351" + d;
  if (/^\+\d{8,15}$/.test(d)) return d;
  return null;
}
__name(normalizePhone, "normalizePhone");
var isEmail = /* @__PURE__ */ __name((v) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(v), "isEmail");
function slugify(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " e ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";
}
__name(slugify, "slugify");
function detectChannel(utmSource, referrerHost) {
  const s = (utmSource || "").toLowerCase();
  const r = (referrerHost || "").toLowerCase();
  const hit2 = /* @__PURE__ */ __name((x) => s.includes(x) || r.includes(x), "hit");
  if (hit2("instagram") || s === "ig") return "instagram";
  if (hit2("facebook") || s === "fb" || s === "meta" || r === "fb.com" || r.endsWith(".fb.com") || r === "l.facebook.com") return "facebook";
  if (hit2("tiktok")) return "tiktok";
  if (hit2("whatsapp")) return "whatsapp";
  if (hit2("google")) return "google";
  if (hit2("bing") || hit2("duckduckgo") || hit2("ecosia")) return "pesquisa";
  if (s) return "campanha";
  if (r) return "referencia";
  return "direto";
}
__name(detectChannel, "detectChannel");
var STATUS = {
  novo: "Novo contacto",
  contactado: "Contactado",
  aguarda_resposta: "A aguardar resposta",
  aula_agendada: "Aula experimental agendada",
  aula_realizada: "Aula experimental realizada",
  negociacao: "Em negocia\xE7\xE3o",
  convertido: "Convertido em s\xF3cio",
  nao_convertido: "N\xE3o convertido"
};
var STATUS_ORDER = Object.keys(STATUS);
var GOALS = {
  perder_peso: "Perder peso",
  tonificar: "Tonificar",
  condicao_fisica: "Melhorar condi\xE7\xE3o f\xEDsica",
  forca: "Ganhar for\xE7a",
  resistencia: "Melhorar resist\xEAncia",
  mobilidade: "Melhorar mobilidade",
  comecar: "Come\xE7ar a praticar exerc\xEDcio",
  outro: "Outro"
};
var EXPERIENCE = {
  nunca: "Nunca treinei",
  parado: "Estou parado h\xE1 algum tempo",
  ocasional: "Treino ocasionalmente",
  regular: "Treino regularmente"
};
var PREFERRED_TIME = {
  manha: "Manh\xE3 (07:30\u201311:30)",
  almoco: "Almo\xE7o (12:45\u201317:00)",
  final_dia: "Tarde (17:45\u201320:30)",
  fim_semana: "Fim de semana (manh\xE3)",
  indiferente: "Indiferente"
};
var FILTER_GOALS = {
  perda_peso: "Perda de peso",
  tonificacao: "Tonifica\xE7\xE3o",
  forca: "For\xE7a",
  resistencia: "Resist\xEAncia",
  cardio: "Condi\xE7\xE3o cardiovascular",
  gluteos_pernas: "Gl\xFAteos e pernas",
  core: "Core e abd\xF3men",
  mobilidade: "Mobilidade"
};
var FORMS = {
  aula_experimental: "Aula experimental",
  adesao: "Pedido de ades\xE3o",
  servico: "Treino personalizado",
  contacto: "Contacto",
  manual: "Registo manual"
};
var CHANNELS = {
  google: "Google",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
  pesquisa: "Outros motores de pesquisa",
  campanha: "Campanha (UTM)",
  referencia: "Outro site",
  direto: "Direto",
  presencial: "Presencial",
  telefone: "Telefone",
  recomendacao: "Recomenda\xE7\xE3o",
  outro: "Outro"
};
var INTERACTION = {
  chamada: "Chamada telef\xF3nica",
  whatsapp: "Conversa WhatsApp",
  email: "Email",
  presencial: "Contacto presencial",
  nota: "Observa\xE7\xE3o"
};
var CATEGORIES = {
  cardio: "Cardio e resist\xEAncia",
  forca: "For\xE7a e tonifica\xE7\xE3o",
  gluteos: "Gl\xFAteos",
  funcional: "Funcional e performance",
  mobilidade: "Mobilidade e equil\xEDbrio"
};
var PREFERRED_DAY = {
  "1": "Segunda-feira",
  "2": "Ter\xE7a-feira",
  "3": "Quarta-feira",
  "4": "Quinta-feira",
  "5": "Sexta-feira",
  "6": "S\xE1bado",
  "7": "Domingo",
  qualquer: "Qualquer dia"
};
var WEEKDAYS = ["", "Segunda", "Ter\xE7a", "Quarta", "Quinta", "Sexta", "S\xE1bado", "Domingo"];
var PERIODS = { mensal: "m\xEAs", trimestral: "trimestre", semestral: "semestre", anual: "ano", unico: "pagamento \xFAnico" };

// src/lib/auth.ts
var COOKIE = "fgs_s";
var SESSION_HOURS = 12;
function getCookie(req, name) {
  const c = req.headers.get("cookie") || "";
  for (const part of c.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}
__name(getCookie, "getCookie");
var isLocal = /* @__PURE__ */ __name((url) => url.hostname === "localhost" || url.hostname === "127.0.0.1", "isLocal");
var cookieAttrs = /* @__PURE__ */ __name((url) => `Path=/; HttpOnly; SameSite=Lax${isLocal(url) ? "" : "; Secure"}`, "cookieAttrs");
async function currentUser(req, env) {
  const tok = getCookie(req, COOKIE);
  if (!tok || tok.length > 100) return null;
  const h = await sha256(tok);
  const row = await first(
    env,
    `SELECT u.id, u.email, u.name, u.role, s.csrf, s.expires_at FROM sessions s JOIN admin_users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND u.active = 1`,
    h
  );
  if (!row || row.expires_at < nowIso()) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role, csrf: row.csrf };
}
__name(currentUser, "currentUser");
async function createSession(env, url, userId) {
  const tok = randomToken(32);
  const csrf2 = randomToken(18);
  const exp = new Date(Date.now() + SESSION_HOURS * 36e5).toISOString();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, csrf, expires_at) VALUES (?, ?, ?, ?)").bind(await sha256(tok), userId, csrf2, exp),
    env.DB.prepare("UPDATE admin_users SET last_login_at = ? WHERE id = ?").bind(nowIso(), userId)
  ]);
  return `${COOKIE}=${tok}; ${cookieAttrs(url)}; Max-Age=${SESSION_HOURS * 3600}`;
}
__name(createSession, "createSession");
async function destroySession(req, env, url) {
  const tok = getCookie(req, COOKIE);
  if (tok) await run(env, "DELETE FROM sessions WHERE token_hash = ?", await sha256(tok));
  return `${COOKIE}=; ${cookieAttrs(url)}; Max-Age=0`;
}
__name(destroySession, "destroySession");
function checkCsrf(req, url, user, form) {
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) throw new HttpError(403, "Origem inv\xE1lida.");
  if (form.get("_csrf") !== user.csrf) throw new HttpError(403, "Sess\xE3o expirada. Volte a carregar a p\xE1gina.");
}
__name(checkCsrf, "checkCsrf");
function requireRole(user, role) {
  if (role === "admin" && user.role !== "admin") throw new HttpError(403, "Esta \xE1rea \xE9 reservada a administradores.");
}
__name(requireRole, "requireRole");
function baseUrl(env, url) {
  return (env.PUBLIC_BASE_URL || url.origin).replace(/\/$/, "");
}
__name(baseUrl, "baseUrl");
async function startGoogle(env, url) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new HttpError(503, "O login Google ainda n\xE3o est\xE1 configurado (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).");
  const state = randomToken(24);
  const nonce = randomToken(24);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM oauth_states WHERE created_at < ?").bind(new Date(Date.now() - 15 * 6e4).toISOString()),
    env.DB.prepare("INSERT INTO oauth_states (state, nonce) VALUES (?, ?)").bind(state, nonce)
  ]);
  const p = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${baseUrl(env, url)}/admin/auth/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    prompt: "select_account"
  });
  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${p}`, 302);
}
__name(startGoogle, "startGoogle");
function b64urlDecode(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
}
__name(b64urlDecode, "b64urlDecode");
async function finishGoogle(req, env, url) {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) throw new HttpError(400, "Pedido de login inv\xE1lido.");
  const st = await first(env, "SELECT nonce, created_at FROM oauth_states WHERE state = ?", state);
  await run(env, "DELETE FROM oauth_states WHERE state = ?", state);
  if (!st || st.created_at < new Date(Date.now() - 15 * 6e4).toISOString()) throw new HttpError(400, "O pedido de login expirou. Tente novamente.");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${baseUrl(env, url)}/admin/auth/callback`,
      grant_type: "authorization_code"
    })
  });
  if (!r.ok) throw new HttpError(401, "N\xE3o foi poss\xEDvel validar o login Google.");
  const tok = await r.json();
  if (!tok.id_token) throw new HttpError(401, "Resposta da Google sem identifica\xE7\xE3o.");
  const claims = JSON.parse(b64urlDecode(tok.id_token.split(".")[1]));
  const issOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  if (!issOk || claims.aud !== env.GOOGLE_CLIENT_ID || claims.nonce !== st.nonce || claims.exp * 1e3 < Date.now() || claims.email_verified !== true || !claims.email)
    throw new HttpError(401, "Identifica\xE7\xE3o Google inv\xE1lida.");
  return loginEmail(env, url, String(claims.email).toLowerCase(), claims.name || null);
}
__name(finishGoogle, "finishGoogle");
async function loginEmail(env, url, email, name) {
  let user = await first(env, "SELECT id, active FROM admin_users WHERE email = ?", email);
  if (!user) {
    const count = await first(env, "SELECT COUNT(*) AS n FROM admin_users");
    const boot = (env.ADMIN_BOOTSTRAP_EMAIL || "").toLowerCase().trim();
    if (count?.n === 0 && boot && boot === email) {
      await run(env, "INSERT INTO admin_users (email, name, role) VALUES (?, ?, 'admin')", email, name);
      user = await first(env, "SELECT id, active FROM admin_users WHERE email = ?", email);
      await audit(env, user.id, "bootstrap_admin", "admin_users", user.id);
    }
  }
  if (!user || !user.active) {
    await audit(env, null, "login_recusado", "admin_users", void 0, email.replace(/(.{2}).*(@.*)/, "$1***$2"));
    throw new HttpError(403, "Esta conta Google n\xE3o tem acesso ao painel. Pe\xE7a a um administrador para a adicionar.");
  }
  if (name) await run(env, "UPDATE admin_users SET name = COALESCE(name, ?) WHERE id = ?", name, user.id);
  const cookie = await createSession(env, url, user.id);
  await audit(env, user.id, "login", "admin_users", user.id);
  return redirect("/admin", 303, { "Set-Cookie": cookie });
}
__name(loginEmail, "loginEmail");

// src/lib/html.ts
var Raw = class {
  constructor(value) {
    this.value = value;
  }
  value;
  static {
    __name(this, "Raw");
  }
  toString() {
    return this.value;
  }
};
var raw = /* @__PURE__ */ __name((s) => new Raw(s), "raw");
function esc(v) {
  if (v === null || v === void 0 || v === false) return "";
  return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
__name(esc, "esc");
function render(v) {
  if (v instanceof Raw) return v.value;
  if (Array.isArray(v)) return v.map(render).join("");
  return esc(v);
}
__name(render, "render");
function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += render(values[i]) + strings[i + 1];
  return new Raw(out);
}
__name(html, "html");
var lines = /* @__PURE__ */ __name((s) => (s || "").split("\n").map((l) => l.trim()).filter(Boolean), "lines");
function md(src) {
  const text = (src || "").replace(/\r/g, "");
  const blocks = text.split(/\n{2,}/);
  const inline = /* @__PURE__ */ __name((s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>'), "inline");
  const out = [];
  for (const b of blocks) {
    const t = b.trim();
    if (!t) continue;
    const ls = t.split("\n");
    if (t.startsWith("### ")) out.push(`<h3>${inline(t.slice(4))}</h3>`);
    else if (t.startsWith("## ")) out.push(`<h2>${inline(t.slice(3))}</h2>`);
    else if (ls.every((l) => l.trim().startsWith("- "))) out.push(`<ul>${ls.map((l) => `<li>${inline(l.trim().slice(2))}</li>`).join("")}</ul>`);
    else if (ls.every((l) => /^\d+\.\s/.test(l.trim()))) out.push(`<ol>${ls.map((l) => `<li>${inline(l.trim().replace(/^\d+\.\s/, ""))}</li>`).join("")}</ol>`);
    else if (ls.every((l) => l.trim().startsWith(">"))) out.push(`<blockquote>${inline(ls.map((l) => l.replace(/^\s*>\s?/, "")).join(" "))}</blockquote>`);
    else if (ls.every((l) => l.trim().startsWith("|"))) {
      const rows = ls.filter((l) => !/^\|\s*-/.test(l.trim())).map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      const [head, ...body] = rows;
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else out.push(`<p>${ls.map(inline).join("<br>")}</p>`);
  }
  return raw(out.join("\n"));
}
__name(md, "md");

// src/admin/layout.ts
var NAV = [
  { href: "/admin", label: "Painel", group: "Comercial" },
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/tarefas", label: "Tarefas e seguimento" },
  { href: "/admin/contactos", label: "Pedidos de contacto" },
  { href: "/admin/funil", label: "Funil e m\xE9tricas" },
  { href: "/admin/modalidades", label: "Modalidades", admin: true, group: "Site" },
  { href: "/admin/horarios", label: "Hor\xE1rios", admin: true },
  { href: "/admin/instrutores", label: "Instrutores", admin: true },
  { href: "/admin/planos", label: "Planos", admin: true },
  { href: "/admin/servicos", label: "Treino personalizado", admin: true },
  { href: "/admin/campanhas", label: "Campanhas", admin: true },
  { href: "/admin/conteudos", label: "Textos e imagens", admin: true },
  { href: "/admin/testemunhos", label: "Testemunhos", admin: true },
  { href: "/admin/faq", label: "Perguntas frequentes", admin: true },
  { href: "/admin/configuracoes", label: "Configura\xE7\xF5es", admin: true, group: "Administra\xE7\xE3o" },
  { href: "/admin/utilizadores", label: "Utilizadores", admin: true },
  { href: "/admin/rgpd", label: "RGPD", admin: true },
  { href: "/admin/auditoria", label: "Registo de atividade", admin: true }
];
var _a;
function adminPage(ctx, title, body, opts2 = {}) {
  const u = ctx.user;
  const path = ctx.url.pathname;
  const flash = opts2.flash ?? ctx.url.searchParams.get("ok");
  const isCurrent = /* @__PURE__ */ __name((h) => h === "/admin" ? path === "/admin" : path === h || path.startsWith(h + "/"), "isCurrent");
  const out = html(_a || (_a = __template(['<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<title>', ' \xB7 Painel FGS</title><meta name="robots" content="noindex, nofollow"><link rel="icon" href="/favicon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="/css/admin.css?v=2"></head>\n<body data-csrf="', '">\n<div class="shell">\n<aside class="side">\n  <a class="side-brand" href="/admin">FGS <span>Painel</span></a>\n  <details class="side-nav" open><summary>Menu</summary>\n  <nav>', '</nav>\n  </details>\n  <div class="side-user"><p><strong>', "</strong><span>", '</span></p>\n  <form method="post" action="/admin/logout"><input type="hidden" name="_csrf" value="', '"><button class="link">Terminar sess\xE3o</button></form>\n  <a href="/" target="_blank" rel="noopener">Ver site \u2197</a></div>\n</aside>\n<main class="main">\n  ', "\n  ", '\n</main>\n</div>\n<script src="/js/admin.js?v=1" defer><\/script>\n</body></html>'])), title, u.csrf, NAV.filter((n) => !n.admin || u.role === "admin").map((n) => html`${n.group ? html`<p class="nav-group">${n.group}</p>` : ""}<a href="${n.href}"${isCurrent(n.href) ? raw(' aria-current="page"') : ""}>${n.label}</a>`), u.name || u.email, u.role === "admin" ? "Administrador" : "Colaborador", u.csrf, flash ? html`<p class="flash" role="status">${flash}</p>` : "", body);
  return page(out, {
    status: opts2.status,
    noindex: true,
    headers: { "Cache-Control": "no-store" },
    csp: "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'self' https://accounts.google.com; base-uri 'self'; frame-ancestors 'none'"
  });
}
__name(adminPage, "adminPage");
var csrf = /* @__PURE__ */ __name((ctx) => html`<input type="hidden" name="_csrf" value="${ctx.user.csrf}">`, "csrf");
var _b;
function loginPage(msg, devLogin, googleReady) {
  return page(html(_b || (_b = __template(['<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Entrar \xB7 Painel FGS</title><meta name="robots" content="noindex, nofollow"><link rel="stylesheet" href="/css/admin.css?v=2"></head>\n<body class="login"><main class="login-box">\n<p class="side-brand">FGS <span>Painel</span></p>\n<h1>\xC1rea reservada</h1>\n<p>Acesso exclusivo \xE0 equipa FitGroupStudio.</p>\n', '\n<button type="button" class="btn btn-primary btn-block" data-passkey-login>Entrar com chave de acesso</button>\n<p data-passkey-msg class="small">Use a impress\xE3o digital, o rosto ou o PIN do dispositivo onde registou a sua chave.</p>\n', "\n", '\n<p class="small">Sem palavras-passe: o site guarda apenas a parte p\xFAblica da sua chave de acesso. N\xE3o tem acesso? Pe\xE7a um convite a um administrador.</p>\n</main><script src="/js/passkey.js?v=1" defer><\/script></body></html>'])), msg ? html`<p class="flash error" role="alert">${msg}</p>` : "", googleReady ? html`<a class="btn btn-block" href="/admin/auth/google">Entrar com Google</a>` : "", devLogin ? html`<form method="post" action="/admin/auth/dev" class="dev"><p class="small">Modo de desenvolvimento local</p><input name="email" type="email" placeholder="email" required><button class="btn">Entrar (dev)</button></form>` : ""), { noindex: true, headers: { "Cache-Control": "no-store" } });
}
__name(loginPage, "loginPage");
function pager(url, page2, hasMore) {
  const mk = /* @__PURE__ */ __name((p) => {
    const u = new URL(url);
    u.searchParams.set("p", String(p));
    u.searchParams.delete("ok");
    return u.pathname + u.search;
  }, "mk");
  if (page2 <= 1 && !hasMore) return "";
  return html`<nav class="pager">${page2 > 1 ? html`<a href="${mk(page2 - 1)}">← Anterior</a>` : html`<span></span>`}<span>Página ${page2}</span>${hasMore ? html`<a href="${mk(page2 + 1)}">Seguinte →</a>` : html`<span></span>`}</nav>`;
}
__name(pager, "pager");
var _c;
function invitePage(info, token) {
  const ok = info && !info.used_at && info.active && info.expires_at > (/* @__PURE__ */ new Date()).toISOString();
  return page(html(_c || (_c = __template(['<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Convite \xB7 Painel FGS</title><meta name="robots" content="noindex, nofollow"><link rel="stylesheet" href="/css/admin.css?v=2"></head>\n<body class="login"><main class="login-box">\n<p class="side-brand">FGS <span>Painel</span></p>\n', '\n</main><script src="/js/passkey.js?v=1" defer><\/script></body></html>'])), ok ? html`<h1>Criar a sua chave de acesso</h1>
<p>Olá${info.name ? html` <strong>${info.name}</strong>` : ""}! Foi convidado para o painel do FitGroupStudio como <strong>${info.role === "admin" ? "administrador" : "colaborador"}</strong>.</p>
<p>Vai criar uma chave de acesso neste dispositivo: o telemóvel ou o computador pede a impressão digital, o rosto ou o PIN. Não há palavra-passe para decorar.</p>
<label for="lb" class="small">Nome do dispositivo (opcional)</label><input id="lb" data-passkey-label maxlength="60" placeholder="Ex.: iPhone da receção">
<button type="button" class="btn btn-primary btn-block" data-passkey-register data-token="${token}">Criar chave de acesso</button>
<p data-passkey-msg class="small">Este convite só pode ser usado uma vez.</p>` : html`<h1>Convite inválido</h1><p>Este convite já foi usado ou expirou. Peça um novo a um administrador do painel.</p><a class="btn btn-block" href="/admin/login">Ir para a entrada</a>`), { noindex: true, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
__name(invitePage, "invitePage");

// src/admin/crud.ts
async function opts(f, ctx) {
  return typeof f.options === "function" ? await f.options(ctx) : f.options || [];
}
__name(opts, "opts");
async function fieldInput(f, value, ctx) {
  const id = `f-${f.name}`;
  const req = f.required ? raw(" required") : "";
  const help = f.help ? html`<p class="hint">${f.help}</p>` : "";
  const v = value ?? "";
  switch (f.type) {
    case "textarea":
      return html`<div class="field"><label for="${id}">${f.label}</label><textarea id="${id}" name="${f.name}" rows="${f.rows || 4}"${req}>${v}</textarea>${help}</div>`;
    case "checkbox":
      return html`<div class="field"><label class="check"><input type="checkbox" name="${f.name}" value="1"${v == 1 ? raw(" checked") : ""}> ${f.label}</label>${help}</div>`;
    case "money":
      return html`<div class="field"><label for="${id}">${f.label} (€)</label><input id="${id}" name="${f.name}" inputmode="decimal" value="${v === "" || v === null ? "" : (Number(v) / 100).toFixed(2).replace(".", ",")}"${req}>${help}</div>`;
    case "number":
      return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" type="number" name="${f.name}" value="${v}"${f.min !== void 0 ? raw(` min="${f.min}"`) : ""}${f.max !== void 0 ? raw(` max="${f.max}"`) : ""}${req}>${help}</div>`;
    case "date":
      return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" type="date" name="${f.name}" value="${v}"${req}>${help}</div>`;
    case "time":
      return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" type="time" name="${f.name}" value="${v}"${req}>${help}</div>`;
    case "color":
      return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" type="color" name="${f.name}" value="${v || "#ff5a1f"}">${help}</div>`;
    case "select": {
      const o = await opts(f, ctx);
      return html`<div class="field"><label for="${id}">${f.label}</label><select id="${id}" name="${f.name}"${req}>${f.required ? "" : html`<option value="">—</option>`}${o.map(([k, l]) => html`<option value="${k}"${String(v) === k ? raw(" selected") : ""}>${l}</option>`)}</select>${help}</div>`;
    }
    case "tags": {
      const o = await opts(f, ctx);
      const set = new Set(String(v).split(",").filter(Boolean));
      return html`<fieldset class="field tags-field"><legend>${f.label}</legend>${o.map(([k, l]) => html`<label class="check"><input type="checkbox" name="${f.name}" value="${k}"${set.has(k) ? raw(" checked") : ""}> ${l}</label>`)}${help}</fieldset>`;
    }
    case "image":
      return imageField(f.name, f.label, v, f.help);
    default:
      return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" name="${f.name}" value="${v}" maxlength="${f.max || 200}"${req}>${help}</div>`;
  }
}
__name(fieldInput, "fieldInput");
function imageField(name, label, value, help) {
  return html`<div class="field image-field" data-image-field>
  <p class="label">${label}</p>
  <div class="img-preview">${value ? html`<img src="/media/${value}" alt="">` : html`<span>Sem imagem</span>`}</div>
  <input type="hidden" name="${name}" value="${value || ""}">
  <div class="row"><label class="btn btn-small">Carregar imagem<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-upload></label>
  <button type="button" class="btn btn-small btn-ghost" data-clear>Remover</button></div>
  <p class="hint">${help || "A imagem \xE9 redimensionada automaticamente (m\xE1x. 1600 px) antes de ser guardada."}</p>
</div>`;
}
__name(imageField, "imageField");
function parseValue(f, form, all2) {
  const raw2 = form.get(f.name) ?? "";
  switch (f.type) {
    case "checkbox":
      return raw2 === "1" ? 1 : 0;
    case "number": {
      if (raw2.trim() === "") return f.required ? NaN : null;
      const n = Number(raw2);
      return Number.isFinite(n) ? Math.round(n) : NaN;
    }
    case "money": {
      if (raw2.trim() === "") return f.required ? NaN : null;
      const n = Number(raw2.replace(/\s|€/g, "").replace(",", "."));
      return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
    }
    case "tags":
      return (all2.get(f.name) || []).join(",");
    case "slug":
      return slugify(raw2 || form.get("name") || "");
    case "time":
      return /^\d{2}:\d{2}$/.test(raw2) ? raw2 : f.required ? NaN : null;
    case "date":
      return /^\d{4}-\d{2}-\d{2}$/.test(raw2) ? raw2 : null;
    case "image":
      return /^[a-f0-9]{64}$/.test(raw2) ? raw2 : null;
    case "color":
      return /^#[0-9a-fA-F]{6}$/.test(raw2) ? raw2 : null;
    default: {
      const s = raw2.trim().slice(0, f.type === "textarea" ? 8e3 : f.max || 200);
      return s === "" ? null : s;
    }
  }
}
__name(parseValue, "parseValue");
async function crudList(ctx, d) {
  requireRole(ctx.user, "admin");
  const rows = await all(ctx.env, d.listSql || `SELECT * FROM ${d.table} ORDER BY ${d.order}`);
  return adminPage(ctx, d.title, html`
<header class="page-title"><h1>${d.title}</h1><a class="btn btn-primary" href="${d.path}/novo">Adicionar ${d.singular}</a></header>
${d.intro ? html`<p class="intro">${d.intro}</p>` : ""}
<div class="table-wrap"><table class="table">
<thead><tr>${d.list.map(([, l]) => html`<th>${l}</th>`)}<th></th></tr></thead>
<tbody>${rows.map((r) => html`<tr${r.active === 0 || r.archived === 1 || r.published === 0 ? raw(' class="muted"') : ""}>${d.list.map(([k, , fmt]) => html`<td>${fmt ? fmt(r) : r[k]}</td>`)}<td class="actions"><a href="${d.path}/${r.id}">Editar</a></td></tr>`)}
${rows.length ? "" : html`<tr><td colspan="${d.list.length + 1}" class="empty">Ainda não há registos.</td></tr>`}</tbody></table></div>`);
}
__name(crudList, "crudList");
async function crudForm(ctx, d, id, err2, values) {
  requireRole(ctx.user, "admin");
  const row = values || (id ? await first(ctx.env, `SELECT * FROM ${d.table} WHERE id = ?`, id) : { ...d.newDefaults || {} });
  if (id && !row) throw new HttpError(404, "Registo n\xE3o encontrado.");
  const inputs = [];
  for (const f of d.fields) inputs.push(await fieldInput(f, row?.[f.name], ctx));
  return adminPage(ctx, `${id ? "Editar" : "Novo"} ${d.singular}`, html`
<header class="page-title"><h1>${id ? `Editar ${d.singular}` : `Adicionar ${d.singular}`}</h1><a href="${d.path}">← Voltar à lista</a></header>
${err2 ? html`<p class="flash error" role="alert">${err2}</p>` : ""}
<form method="post" action="${d.path}/${id || "novo"}" class="card form-grid">${csrf(ctx)}
${inputs}
<div class="form-actions"><button class="btn btn-primary">Guardar</button></div>
</form>
${id && d.remove !== "none" ? html`<form method="post" action="${d.path}/${id}/remover" class="danger-zone" data-confirm="${d.remove === "delete" ? "Eliminar definitivamente este registo?" : "Arquivar este registo? Deixa de aparecer no site."}">${csrf(ctx)}
<button class="btn btn-danger">${d.remove === "delete" ? "Eliminar" : "Arquivar"} ${d.singular}</button></form>` : ""}`, { status: err2 ? 422 : 200 });
}
__name(crudForm, "crudForm");
async function crudSave(ctx, d, id) {
  requireRole(ctx.user, "admin");
  const fd = await ctx.req.formData();
  const form = /* @__PURE__ */ new Map();
  const multi = /* @__PURE__ */ new Map();
  for (const [k, v] of fd.entries()) if (typeof v === "string") {
    form.set(k, v);
    multi.set(k, [...multi.get(k) || [], v]);
  }
  checkCsrf(ctx.req, ctx.url, ctx.user, form);
  const data = {};
  for (const f of d.fields) {
    const v = parseValue(f, form, multi);
    if (Number.isNaN(v) || f.required && (v === null || v === "")) return crudForm(ctx, d, id, `Verifique o campo "${f.label}".`, { ...Object.fromEntries(form), id });
    if (f.type === "select" && v !== null) {
      const o = await opts(f, ctx);
      if (!o.some(([k]) => k === String(v))) return crudForm(ctx, d, id, `Valor inv\xE1lido em "${f.label}".`, { ...Object.fromEntries(form), id });
    }
    data[f.name] = v;
  }
  const verr = d.validate ? await d.validate(data, ctx, id) : null;
  if (verr) return crudForm(ctx, d, id, verr, { ...data, id });
  const cols = Object.keys(data);
  try {
    if (id) {
      await ctx.env.DB.prepare(`UPDATE ${d.table} SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`).bind(...cols.map((c) => data[c]), id).run();
    } else {
      const r = await ctx.env.DB.prepare(`INSERT INTO ${d.table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")}) RETURNING id`).bind(...cols.map((c) => data[c])).first();
      id = r.id;
    }
  } catch (e) {
    const msg = String(e?.message || e);
    return crudForm(ctx, d, id, msg.includes("UNIQUE") ? "J\xE1 existe um registo com o mesmo identificador (slug/c\xF3digo/email)." : "N\xE3o foi poss\xEDvel guardar. Verifique os dados.", { ...data, id });
  }
  await audit(ctx.env, ctx.user.id, id ? "editar" : "criar", d.table, id);
  return redirect(`${d.path}?ok=${encodeURIComponent("Altera\xE7\xF5es guardadas.")}`);
}
__name(crudSave, "crudSave");
async function crudRemove(ctx, d, id) {
  requireRole(ctx.user, "admin");
  const form = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, form);
  if (d.remove === "delete") await ctx.env.DB.prepare(`DELETE FROM ${d.table} WHERE id = ?`).bind(id).run();
  else if (d.remove === "archive") await ctx.env.DB.prepare(`UPDATE ${d.table} SET archived = 1, active = 0 WHERE id = ?`).bind(id).run();
  await audit(ctx.env, ctx.user.id, d.remove === "delete" ? "eliminar" : "arquivar", d.table, id);
  return redirect(`${d.path}?ok=${encodeURIComponent(d.remove === "delete" ? "Registo eliminado." : "Registo arquivado.")}`);
}
__name(crudRemove, "crudRemove");
var yesNo = /* @__PURE__ */ __name((v) => v ? "Sim" : "N\xE3o", "yesNo");
var money = /* @__PURE__ */ __name((v) => euro(v), "money");

// src/lib/automation.ts
var H = 36e5;
var inHours = /* @__PURE__ */ __name((h, from = Date.now()) => new Date(from + h * H).toISOString(), "inHours");
function taskStmt(env, leadId, title, dueIso, assignee = null) {
  return env.DB.prepare(
    "INSERT INTO lead_tasks (lead_id, title, due_at, assignee_id) SELECT ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM lead_tasks WHERE lead_id = ? AND title = ? AND done_at IS NULL)"
  ).bind(leadId, title, dueIso, assignee, leadId, title);
}
__name(taskStmt, "taskStmt");
var AUTO = {
  novo: "Contactar novo lead (at\xE9 24 h)",
  confirmar: "Confirmar presen\xE7a na aula experimental",
  posAula: "Seguimento p\xF3s-aula experimental",
  faltou: "Remarcar aula experimental (faltou)",
  semResposta: "Voltar a contactar (sem resposta h\xE1 5 dias)",
  negociacao: "Fechar proposta de ades\xE3o"
};
async function dailyAutomation(env, base) {
  const fiveDays = new Date(Date.now() - 5 * 24 * H).toISOString();
  const stale = await all(
    env,
    `SELECT id, owner_id, status FROM leads WHERE anonymized_at IS NULL AND status IN ('aguarda_resposta','contactado','negociacao') AND updated_at < ?
     AND NOT EXISTS (SELECT 1 FROM lead_tasks t WHERE t.lead_id = leads.id AND t.done_at IS NULL) LIMIT 200`,
    fiveDays
  );
  const stmts = stale.map((l) => taskStmt(env, l.id, l.status === "negociacao" ? AUTO.negociacao : AUTO.semResposta, inHours(6), l.owner_id));
  if (stmts.length) await env.DB.batch(stmts);
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    const [n] = await all(
      env,
      `SELECT
      (SELECT COUNT(*) FROM leads WHERE status = 'novo' AND anonymized_at IS NULL) AS novos,
      (SELECT COUNT(*) FROM lead_tasks WHERE done_at IS NULL AND due_at < ?) AS atrasadas,
      (SELECT COUNT(*) FROM booking_requests WHERE status = 'agendada' AND scheduled_at >= ? AND scheduled_at < ?) AS aulas_hoje`,
      (/* @__PURE__ */ new Date()).toISOString(),
      (/* @__PURE__ */ new Date()).toISOString(),
      inHours(24)
    );
    if (n && (n.novos || n.atrasadas || n.aulas_hoje)) {
      const text = `Resumo FGS: ${n.novos} lead(s) novo(s), ${n.atrasadas} tarefa(s) em atraso, ${n.aulas_hoje} aula(s) experimental(is) nas pr\xF3ximas 24 h.
${base}/admin/tarefas`;
      try {
        await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true })
        });
      } catch {
      }
    }
  }
  return stale.length;
}
__name(dailyAutomation, "dailyAutomation");

// src/admin/leads.ts
var PAGE = 50;
var sel = /* @__PURE__ */ __name((a, b) => String(a ?? "") === b ? raw(" selected") : "", "sel");
var statusPill = /* @__PURE__ */ __name((s) => html`<span class="pill st-${s}">${STATUS[s] || s}</span>`, "statusPill");
var waPhone = /* @__PURE__ */ __name((p) => (p || "").replace(/\D/g, ""), "waPhone");
async function owners(ctx) {
  return all(ctx.env, "SELECT id, COALESCE(name, email) AS name FROM admin_users WHERE active = 1 ORDER BY name");
}
__name(owners, "owners");
function buildFilter(url) {
  const w = ["l.anonymized_at IS NULL"];
  const b = [];
  const q = url.searchParams;
  const st = q.get("status");
  if (st && STATUS[st]) {
    w.push("l.status = ?");
    b.push(st);
  } else if (q.get("status") === "abertos") w.push("l.status NOT IN ('convertido','nao_convertido')");
  const from = q.get("de");
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
    w.push("l.created_at >= ?");
    b.push(lisbonLocalToIso(from + "T00:00"));
  }
  const to = q.get("ate");
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    w.push("l.created_at < ?");
    b.push(new Date(new Date(lisbonLocalToIso(to + "T00:00")).getTime() + 864e5).toISOString());
  }
  const ct = intOrNull(q.get("modalidade"));
  if (ct) {
    w.push("l.class_type_id = ?");
    b.push(ct);
  }
  const g = q.get("objetivo");
  if (g && GOALS[g]) {
    w.push("l.goal = ?");
    b.push(g);
  }
  const ch = q.get("origem");
  if (ch && CHANNELS[ch]) {
    w.push("l.channel = ?");
    b.push(ch);
  }
  const ow = q.get("responsavel");
  if (ow === "nenhum") w.push("l.owner_id IS NULL");
  else if (intOrNull(ow)) {
    w.push("l.owner_id = ?");
    b.push(intOrNull(ow));
  }
  const camp = intOrNull(q.get("campanha"));
  if (camp) {
    w.push("l.campaign_id = ?");
    b.push(camp);
  }
  const nx = q.get("proximo");
  const now = nowIso();
  if (nx === "atrasado") {
    w.push("l.next_contact_at IS NOT NULL AND l.next_contact_at < ?");
    b.push(now);
  }
  if (nx === "hoje") {
    const d0 = lisbonLocalToIso(lisbonParts().day + "T00:00");
    w.push("l.next_contact_at >= ? AND l.next_contact_at < ?");
    b.push(d0, new Date(new Date(d0).getTime() + 864e5).toISOString());
  }
  if (nx === "semana") {
    w.push("l.next_contact_at >= ? AND l.next_contact_at < ?");
    b.push(now, new Date(Date.now() + 7 * 864e5).toISOString());
  }
  if (nx === "sem") w.push("l.next_contact_at IS NULL AND l.status NOT IN ('convertido','nao_convertido')");
  const s = (q.get("q") || "").trim().slice(0, 60);
  if (s) {
    const digits = s.replace(/\D/g, "");
    if (digits.length >= 3) {
      w.push("(l.phone LIKE ? OR l.name LIKE ?)");
      b.push(`%${digits}%`, `%${s}%`);
    } else {
      w.push("l.name LIKE ?");
      b.push(`%${s}%`);
    }
  }
  return { where: w.join(" AND "), binds: b };
}
__name(buildFilter, "buildFilter");
async function leadsList(ctx) {
  const env = ctx.env;
  const q = ctx.url.searchParams;
  const p = Math.max(1, intOrNull(q.get("p")) || 1);
  const { where, binds } = buildFilter(ctx.url);
  const [rows, types, own, camps, counts] = await Promise.all([
    all(env, `SELECT l.id, l.name, l.phone, l.status, l.channel, l.created_at, l.next_contact_at, l.form, t.name AS tname, COALESCE(u.name, u.email) AS owner
      FROM leads l LEFT JOIN class_types t ON t.id = l.class_type_id LEFT JOIN admin_users u ON u.id = l.owner_id
      WHERE ${where} ORDER BY l.created_at DESC LIMIT ? OFFSET ?`, ...binds, PAGE + 1, (p - 1) * PAGE),
    all(env, "SELECT id, name FROM class_types ORDER BY name"),
    owners(ctx),
    all(env, "SELECT id, name FROM campaigns ORDER BY id DESC"),
    all(env, "SELECT status, COUNT(*) AS n FROM leads WHERE anonymized_at IS NULL GROUP BY status")
  ]);
  const cnt = Object.fromEntries(counts.map((c) => [c.status, c.n]));
  const more = rows.length > PAGE;
  const list2 = rows.slice(0, PAGE);
  const now = nowIso();
  const exportUrl = `/admin/leads.csv${ctx.url.search}`;
  return adminPage(ctx, "Leads", html`
<header class="page-title"><h1>Leads</h1><div class="row"><a class="btn btn-primary" href="/admin/leads/novo">Registar lead</a>${ctx.user.role === "admin" ? html`<a class="btn" href="${exportUrl}">Exportar CSV</a>` : ""}</div></header>
<nav class="status-tabs" aria-label="Estados">
  <a href="/admin/leads"${!q.get("status") ? raw(' aria-current="page"') : ""}>Todos</a>
  <a href="/admin/leads?status=abertos"${q.get("status") === "abertos" ? raw(' aria-current="page"') : ""}>Em aberto</a>
  ${STATUS_ORDER.map((s) => html`<a href="/admin/leads?status=${s}"${q.get("status") === s ? raw(' aria-current="page"') : ""}>${STATUS[s]} <span class="count">${cnt[s] || 0}</span></a>`)}
</nav>
<form class="filters card" method="get" action="/admin/leads">
  <input type="hidden" name="status" value="${q.get("status") || ""}">
  <div class="field"><label for="q">Pesquisar nome ou telefone</label><input id="q" name="q" value="${q.get("q") || ""}" type="search"></div>
  <div class="field"><label for="de">Entrada de</label><input id="de" type="date" name="de" value="${q.get("de") || ""}"></div>
  <div class="field"><label for="ate">até</label><input id="ate" type="date" name="ate" value="${q.get("ate") || ""}"></div>
  <div class="field"><label for="fm">Modalidade</label><select id="fm" name="modalidade"><option value="">Todas</option>${types.map((t) => html`<option value="${t.id}"${sel(q.get("modalidade"), String(t.id))}>${t.name}</option>`)}</select></div>
  <div class="field"><label for="fo">Objetivo</label><select id="fo" name="objetivo"><option value="">Todos</option>${Object.entries(GOALS).map(([k, v]) => html`<option value="${k}"${sel(q.get("objetivo"), k)}>${v}</option>`)}</select></div>
  <div class="field"><label for="fc">Origem</label><select id="fc" name="origem"><option value="">Todas</option>${Object.entries(CHANNELS).map(([k, v]) => html`<option value="${k}"${sel(q.get("origem"), k)}>${v}</option>`)}</select></div>
  <div class="field"><label for="fr">Responsável</label><select id="fr" name="responsavel"><option value="">Todos</option><option value="nenhum"${sel(q.get("responsavel"), "nenhum")}>Sem responsável</option>${own.map((o) => html`<option value="${o.id}"${sel(q.get("responsavel"), String(o.id))}>${o.name}</option>`)}</select></div>
  <div class="field"><label for="fn">Próximo contacto</label><select id="fn" name="proximo"><option value="">Qualquer</option><option value="atrasado"${sel(q.get("proximo"), "atrasado")}>Em atraso</option><option value="hoje"${sel(q.get("proximo"), "hoje")}>Hoje</option><option value="semana"${sel(q.get("proximo"), "semana")}>Próximos 7 dias</option><option value="sem"${sel(q.get("proximo"), "sem")}>Sem data definida</option></select></div>
  ${camps.length ? html`<div class="field"><label for="fca">Campanha</label><select id="fca" name="campanha"><option value="">Todas</option>${camps.map((c) => html`<option value="${c.id}"${sel(q.get("campanha"), String(c.id))}>${c.name}</option>`)}</select></div>` : ""}
  <div class="field actions"><button class="btn btn-primary">Filtrar</button><a href="/admin/leads">Limpar</a></div>
</form>
<div class="table-wrap"><table class="table">
<thead><tr><th>Nome</th><th>Estado</th><th>Modalidade</th><th>Origem</th><th>Entrada</th><th>Próximo contacto</th><th>Responsável</th><th></th></tr></thead>
<tbody>${list2.map((l) => html`<tr>
  <td><a href="/admin/leads/${l.id}"><strong>${l.name}</strong></a><br><span class="small">${l.phone || ""} · ${FORMS[l.form] || l.form}</span></td>
  <td>${statusPill(l.status)}</td><td>${l.tname || "\u2014"}</td><td>${CHANNELS[l.channel] || l.channel}</td>
  <td>${fmtDate(l.created_at, true)}</td>
  <td class="${l.next_contact_at && l.next_contact_at < now ? "late" : ""}">${fmtDate(l.next_contact_at, true) || "\u2014"}</td>
  <td>${l.owner || "\u2014"}</td>
  <td class="actions">${l.phone ? html`<a href="https://wa.me/${waPhone(l.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</td></tr>`)}
${list2.length ? "" : html`<tr><td colspan="8" class="empty">Nenhum lead encontrado com estes filtros.</td></tr>`}</tbody></table></div>
${pager(ctx.url, p, more)}`);
}
__name(leadsList, "leadsList");
async function leadNewForm(ctx, err2) {
  const types = await all(ctx.env, "SELECT id, name FROM class_types WHERE archived = 0 ORDER BY name");
  return adminPage(ctx, "Registar lead", html`
<header class="page-title"><h1>Registar lead</h1><a href="/admin/leads">← Leads</a></header>
${err2 ? html`<p class="flash error">${err2}</p>` : ""}
<form class="card form-grid" method="post" action="/admin/leads/novo">${csrf(ctx)}
  <div class="field"><label for="n">Nome *</label><input id="n" name="name" required maxlength="120"></div>
  <div class="field"><label for="ph">Telemóvel *</label><input id="ph" name="phone" required maxlength="20"></div>
  <div class="field"><label for="em">Email</label><input id="em" name="email" type="email" maxlength="200"></div>
  <div class="field"><label for="ch">Origem *</label><select id="ch" name="channel" required>${["presencial", "telefone", "whatsapp", "instagram", "facebook", "recomendacao", "google", "outro"].map((k) => html`<option value="${k}">${CHANNELS[k]}</option>`)}</select></div>
  <div class="field"><label for="g">Objetivo</label><select id="g" name="goal"><option value="">—</option>${Object.entries(GOALS).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select></div>
  <div class="field"><label for="x">Experiência</label><select id="x" name="experience"><option value="">—</option>${Object.entries(EXPERIENCE).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select></div>
  <div class="field"><label for="m">Modalidade</label><select id="m" name="class_type_id"><option value="">—</option>${types.map((t) => html`<option value="${t.id}">${t.name}</option>`)}</select></div>
  <div class="field"><label for="pt">Horário preferido</label><select id="pt" name="preferred_time"><option value="">—</option>${Object.entries(PREFERRED_TIME).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select></div>
  <div class="field wide"><label for="no">Observações internas</label><textarea id="no" name="internal_notes" rows="3"></textarea></div>
  <p class="hint wide">Informe a pessoa de que os dados ficam registados para seguimento do pedido (ver política de privacidade). Não registe dados de saúde.</p>
  <div class="form-actions"><button class="btn btn-primary">Guardar lead</button></div>
</form>`);
}
__name(leadNewForm, "leadNewForm");
async function leadCreate(ctx) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const name = str(f, "name", 120);
  const phone = normalizePhone(str(f, "phone", 30));
  const email = str(f, "email", 200).toLowerCase() || null;
  if (name.length < 2 || !phone || email && !isEmail(email)) return leadNewForm(ctx, "Verifique o nome, o telem\xF3vel e o email.");
  const dup = await first(ctx.env, "SELECT id FROM leads WHERE phone = ? AND anonymized_at IS NULL AND status NOT IN ('convertido','nao_convertido')", phone);
  if (dup) return redirect(`/admin/leads/${dup.id}?ok=${encodeURIComponent("J\xE1 existia um lead em aberto com este telem\xF3vel.")}`);
  const ch = str(f, "channel", 30);
  const id = crypto.randomUUID();
  const goal = GOALS[str(f, "goal", 30)] ? str(f, "goal", 30) : null;
  const exp = EXPERIENCE[str(f, "experience", 30)] ? str(f, "experience", 30) : null;
  const pt = PREFERRED_TIME[str(f, "preferred_time", 30)] ? str(f, "preferred_time", 30) : null;
  await ctx.env.DB.batch([
    ctx.env.DB.prepare(`INSERT INTO leads (id, name, phone, email, goal, experience, class_type_id, preferred_time, form, channel, internal_notes, owner_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?)`).bind(id, name, phone, email, goal, exp, intOrNull(f.get("class_type_id")), pt, CHANNELS[ch] ? ch : "outro", str(f, "internal_notes", 4e3) || null, ctx.user.id),
    ctx.env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status, user_id) VALUES (?, NULL, 'novo', ?)").bind(id, ctx.user.id)
  ]);
  await audit(ctx.env, ctx.user.id, "criar", "leads", id);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Lead registado.")}`);
}
__name(leadCreate, "leadCreate");
async function leadDetail(ctx, id) {
  const env = ctx.env;
  const l = await first(env, `SELECT l.*, t.name AS tname, p.name AS pname, s.name AS sname, cp.name AS cpname, c.name AS campname
    FROM leads l LEFT JOIN class_types t ON t.id = l.class_type_id LEFT JOIN membership_plans p ON p.id = l.plan_id LEFT JOIN services s ON s.id = l.service_id
    LEFT JOIN membership_plans cp ON cp.id = l.converted_plan_id LEFT JOIN campaigns c ON c.id = l.campaign_id WHERE l.id = ?`, id);
  if (!l) throw new HttpError(404, "Lead n\xE3o encontrado.");
  const [inter, tasks, hist, bookings, own, plans2, types, consents] = await Promise.all([
    all(env, "SELECT i.*, COALESCE(u.name, u.email) AS uname FROM lead_interactions i LEFT JOIN admin_users u ON u.id = i.user_id WHERE lead_id = ? ORDER BY created_at DESC", id),
    all(env, "SELECT t.*, COALESCE(u.name, u.email) AS aname FROM lead_tasks t LEFT JOIN admin_users u ON u.id = t.assignee_id WHERE lead_id = ? ORDER BY done_at IS NOT NULL, due_at", id),
    all(env, "SELECT h.*, COALESCE(u.name, u.email) AS uname FROM lead_status_history h LEFT JOIN admin_users u ON u.id = h.user_id WHERE lead_id = ? ORDER BY created_at DESC", id),
    all(env, "SELECT b.*, t.name AS tname FROM booking_requests b LEFT JOIN class_types t ON t.id = b.class_type_id WHERE lead_id = ? ORDER BY created_at DESC", id),
    owners(ctx),
    all(env, "SELECT id, name FROM membership_plans ORDER BY sort"),
    all(env, "SELECT id, name FROM class_types WHERE archived = 0 ORDER BY name"),
    all(env, "SELECT * FROM consent_records WHERE subject_type = 'lead' AND subject_id = ? ORDER BY created_at DESC", id)
  ]);
  if (l.anonymized_at) {
    return adminPage(ctx, "Lead anonimizado", html`<header class="page-title"><h1>Lead anonimizado</h1><a href="/admin/leads">← Leads</a></header>
      <p class="card">Este registo foi anonimizado em ${fmtDate(l.anonymized_at)}. Mantêm-se apenas dados estatísticos (estado: ${STATUS[l.status]}, origem: ${CHANNELS[l.channel] || l.channel}).</p>`);
  }
  const openBooking = bookings.find((b) => b.status === "pedido" || b.status === "agendada");
  const mkt = consents.find((c) => c.purpose === "marketing" && !c.withdrawn_at);
  return adminPage(ctx, l.name, html`
<header class="page-title"><div><p class="crumb"><a href="/admin/leads">Leads</a></p><h1>${l.name}</h1><p>${statusPill(l.status)} <span class="small">Entrada ${fmtDate(l.created_at, true)} · ${FORMS[l.form] || l.form} · ${CHANNELS[l.channel] || l.channel}</span></p></div>
<div class="row">${l.phone ? html`<details class="wa-menu"><summary class="btn btn-wa">WhatsApp ▾</summary><div>${waTemplates(l).map(([label, msg]) => html`<a href="https://wa.me/${waPhone(l.phone)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${label}</a>`)}<a href="https://wa.me/${waPhone(l.phone)}" target="_blank" rel="noopener">Mensagem em branco</a></div></details><a class="btn" href="tel:${l.phone}">Ligar</a>` : ""}${l.email ? html`<a class="btn" href="mailto:${l.email}">Email</a>` : ""}</div></header>

<div class="lead-grid">
<section class="card">
  <h2>Mudar estado</h2>
  <form method="post" action="/admin/leads/${l.id}/estado" class="stack" data-status-form>${csrf(ctx)}
    <div class="status-picker">${STATUS_ORDER.map((s) => html`<label class="st-opt st-${s}"><input type="radio" name="status" value="${s}"${l.status === s ? raw(" checked") : ""}><span>${STATUS[s]}</span></label>`)}</div>
    <div class="cond" data-when="aula_agendada"><label for="sch">Data e hora da aula experimental</label><input id="sch" type="datetime-local" name="scheduled_at" value="${isoToLisbonLocal(openBooking?.scheduled_at)}">
      <label for="sct">Modalidade</label><select id="sct" name="class_type_id"><option value="">—</option>${types.map((t) => html`<option value="${t.id}"${sel(openBooking?.class_type_id ?? l.class_type_id, String(t.id))}>${t.name}</option>`)}</select></div>
    <div class="cond" data-when="convertido"><label for="cp">Plano escolhido</label><select id="cp" name="converted_plan_id"><option value="">Ainda não sei</option>${plans2.map((p) => html`<option value="${p.id}"${sel(l.converted_plan_id ?? l.plan_id, String(p.id))}>${p.name}</option>`)}</select>
      <label for="cd">Data de conversão</label><input id="cd" type="date" name="converted_on" value="${(l.converted_at || nowIso()).slice(0, 10)}">
      <p class="hint">A inscrição no Regybox continua a ser feita no Regybox.</p></div>
    <div class="cond" data-when="nao_convertido"><label for="lr">Motivo</label><input id="lr" name="lost_reason" maxlength="200" value="${l.lost_reason || ""}" placeholder="Ex.: preço, horário, sem resposta"></div>
    <button class="btn btn-primary">Guardar estado</button>
  </form>
</section>

<section class="card">
  <h2>Dados do pedido</h2>
  <dl class="facts">
    <dt>Telemóvel</dt><dd>${l.phone || "\u2014"}</dd><dt>Email</dt><dd>${l.email || "\u2014"}</dd>
    <dt>Objetivo</dt><dd>${GOALS[l.goal] || "\u2014"}</dd><dt>Experiência</dt><dd>${EXPERIENCE[l.experience] || "\u2014"}</dd>
    <dt>Modalidade</dt><dd>${l.tname || "\u2014"}</dd><dt>Período preferido</dt><dd>${PREFERRED_TIME[l.preferred_time] || "\u2014"}</dd><dt>Dia preferido</dt><dd>${PREFERRED_DAY[l.preferred_day] || "\u2014"}</dd>
    ${l.pname ? html`<dt>Plano de interesse</dt><dd>${l.pname}</dd>` : ""}${l.sname ? html`<dt>Serviço</dt><dd>${l.sname}</dd>` : ""}
    <dt>Página de origem</dt><dd>${l.source_page || "\u2014"}${l.landing_page && l.landing_page !== l.source_page ? html` <span class="small">(entrada: ${l.landing_page})</span>` : ""}</dd>
    <dt>Campanha</dt><dd>${l.campname || l.utm_campaign || "\u2014"}${l.utm_source ? html` <span class="small">${l.utm_source}/${l.utm_medium || ""}</span>` : ""}</dd>
    <dt>Marketing</dt><dd>${mkt?.granted ? "Consentiu" : "N\xE3o consentiu"}</dd>
    ${l.converted_at ? html`<dt>Convertido em</dt><dd>${fmtDate(l.converted_at)}${l.cpname ? ` \xB7 ${l.cpname}` : ""}</dd>` : ""}
    ${l.lost_reason ? html`<dt>Motivo</dt><dd>${l.lost_reason}</dd>` : ""}
  </dl>
  ${l.message ? html`<h3>Observações do visitante</h3><p class="quote-box">${l.message}</p>` : ""}
</section>

<section class="card">
  <h2>Seguimento</h2>
  <form method="post" action="/admin/leads/${l.id}/seguimento" class="stack">${csrf(ctx)}
    <label for="ow">Responsável</label><select id="ow" name="owner_id"><option value="">—</option>${own.map((o) => html`<option value="${o.id}"${sel(l.owner_id, String(o.id))}>${o.name}</option>`)}</select>
    <label for="nc">Próxima data de contacto</label><input id="nc" type="datetime-local" name="next_contact_at" value="${isoToLisbonLocal(l.next_contact_at)}">
    <label for="in">Observações internas</label><textarea id="in" name="internal_notes" rows="4">${l.internal_notes || ""}</textarea>
    <button class="btn">Guardar seguimento</button>
  </form>
</section>

<section class="card">
  <h2>Registar interação</h2>
  <form method="post" action="/admin/leads/${l.id}/interacao" class="stack">${csrf(ctx)}
    <label for="it">Tipo</label><select id="it" name="type">${Object.entries(INTERACTION).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select>
    <label for="io">Resultado</label><select id="io" name="outcome"><option value="">—</option>${["Atendeu", "N\xE3o atendeu", "Pediu para ligar mais tarde", "Aula marcada", "Interessado", "Sem interesse", "Sem resposta", "Ades\xE3o conclu\xEDda"].map((o) => html`<option>${o}</option>`)}</select>
    <label for="inn">Notas</label><textarea id="inn" name="notes" rows="3"></textarea>
    <label for="ind">Próximo contacto (opcional)</label><input id="ind" type="datetime-local" name="next_contact_at">
    <button class="btn btn-primary">Registar</button>
  </form>
</section>

<section class="card">
  <h2>Tarefas e lembretes</h2>
  <ul class="tasks">${tasks.map((t) => html`<li class="${t.done_at ? "done" : t.due_at < nowIso() ? "late" : ""}"><span><strong>${t.title}</strong><br><span class="small">${fmtDate(t.due_at, true)}${t.aname ? ` \xB7 ${t.aname}` : ""}</span></span>
    ${t.done_at ? html`<span class="small">Concluída</span>` : html`<form method="post" action="/admin/tarefas/${t.id}/concluir">${csrf(ctx)}<button class="btn btn-small">Concluir</button></form>`}</li>`)}
    ${tasks.length ? "" : html`<li class="empty">Sem tarefas.</li>`}</ul>
  <form method="post" action="/admin/leads/${l.id}/tarefa" class="stack">${csrf(ctx)}
    <label for="tt">Nova tarefa</label><input id="tt" name="title" required maxlength="160" placeholder="Ex.: Ligar para confirmar aula">
    <label for="td">Data</label><input id="td" type="datetime-local" name="due_at" required>
    <label for="ta">Atribuir a</label><select id="ta" name="assignee_id">${own.map((o) => html`<option value="${o.id}"${sel(ctx.user.id, String(o.id))}>${o.name}</option>`)}</select>
    <button class="btn">Adicionar tarefa</button>
  </form>
</section>

<section class="card">
  <h2>Aulas experimentais</h2>
  <ul class="tasks">${bookings.map((b) => html`<li><span><strong>${b.tname || "Modalidade por definir"}</strong><br><span class="small">${b.scheduled_at ? fmtDate(b.scheduled_at, true) : `Pedido: ${PREFERRED_TIME[b.preferred_time] || "\u2014"}`}</span></span>
    <form method="post" action="/admin/aulas/${b.id}" class="row">${csrf(ctx)}<select name="status" aria-label="Estado da aula">${["pedido", "agendada", "realizada", "faltou", "cancelada"].map((s) => html`<option value="${s}"${sel(b.status, s)}>${s[0].toUpperCase() + s.slice(1)}</option>`)}</select><button class="btn btn-small">OK</button></form></li>`)}
  ${bookings.length ? "" : html`<li class="empty">Sem pedidos de aula experimental.</li>`}</ul>
  <p class="hint">Registo interno. Não cria reservas no Regybox.</p>
</section>

<section class="card wide">
  <h2>Histórico</h2>
  <ol class="timeline">
    ${[
    ...inter.map((i) => ({ at: i.created_at, html: html`<strong>${INTERACTION[i.type]}</strong>${i.outcome ? html` — ${i.outcome}` : ""}${i.notes ? html`<br>${i.notes}` : ""}<br><span class="small">${i.uname || "Site"}</span>` })),
    ...hist.map((h) => ({ at: h.created_at, html: html`Estado: ${h.from_status ? html`${STATUS[h.from_status]} → ` : ""}<strong>${STATUS[h.to_status]}</strong><br><span class="small">${h.uname || "Site"}</span>` }))
  ].sort((a, b) => a.at < b.at ? 1 : -1).map((e) => html`<li><time>${fmtDate(e.at, true)}</time><div>${e.html}</div></li>`)}
  </ol>
</section>

${ctx.user.role === "admin" ? html`<section class="card wide danger-zone"><h2>Proteção de dados</h2>
  <p>Pedidos dos titulares: exporte os dados deste lead (direito de acesso/portabilidade) ou anonimize-o (direito ao apagamento). A anonimização é irreversível e mantém apenas dados estatísticos.</p>
  <div class="row"><a class="btn" href="/admin/leads/${l.id}/dados.json">Exportar dados (JSON)</a>
  ${mkt?.granted ? html`<form method="post" action="/admin/leads/${l.id}/retirar-marketing">${csrf(ctx)}<button class="btn">Registar retirada do consentimento de marketing</button></form>` : ""}
  <form method="post" action="/admin/leads/${l.id}/anonimizar" data-confirm="Anonimizar este lead? Esta ação não pode ser desfeita.">${csrf(ctx)}<button class="btn btn-danger">Anonimizar lead</button></form></div>
  <details><summary>Registos de consentimento (${consents.length})</summary><ul>${consents.map((c) => html`<li>${fmtDate(c.created_at, true)} · ${c.purpose} · ${c.granted ? "concedido" : "n\xE3o concedido"} · versão ${c.policy_version}${c.withdrawn_at ? html` · retirado em ${fmtDate(c.withdrawn_at)}` : ""}</li>`)}</ul></details>
</section>` : ""}
</div>`);
}
__name(leadDetail, "leadDetail");
function waTemplates(l) {
  const n = (l.name || "").split(" ")[0];
  const aula = l.tname ? ` de ${l.tname}` : "";
  return [
    ["1.\xBA contacto", `Ol\xE1 ${n}! Fala o FitGroupStudio \u{1F44B} Recebemos o teu pedido${aula ? ` para experimentar a aula${aula}` : ""}. Que dia e hora te d\xE3o mais jeito para vires treinar connosco?`],
    ["Confirmar aula experimental", `Ol\xE1 ${n}! S\xF3 para confirmar a tua aula experimental${aula} no FitGroupStudio. Traz roupa confort\xE1vel, \xE1gua e toalha. Estamos no Pavilh\xE3o Multiusos de Rio Maior (topo norte, 1.\xBA piso). At\xE9 j\xE1!`],
    ["Depois da aula", `Ol\xE1 ${n}! Obrigado por teres experimentado o FitGroupStudio. Como te sentiste na aula? Se quiseres, explico-te os planos que encaixam melhor na tua rotina.`],
    ["Faltou \xE0 aula", `Ol\xE1 ${n}! Sentimos a tua falta na aula experimental. Queres marcar outro dia? Diz-nos o hor\xE1rio que te d\xE1 mais jeito.`],
    ["Sem resposta", `Ol\xE1 ${n}! Ainda tens interesse em experimentar o FitGroupStudio? Se preferires, podemos falar noutra altura.`]
  ];
}
__name(waTemplates, "waTemplates");
async function getLead(ctx, id) {
  const l = await first(ctx.env, "SELECT * FROM leads WHERE id = ? AND anonymized_at IS NULL", id);
  if (!l) throw new HttpError(404, "Lead n\xE3o encontrado.");
  return l;
}
__name(getLead, "getLead");
async function leadStatus(ctx, id) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const l = await getLead(ctx, id);
  const to = str(f, "status", 30);
  if (!STATUS[to]) throw new HttpError(400, "Estado inv\xE1lido.");
  const env = ctx.env;
  const stmts = [];
  const sets = ["status = ?", "updated_at = ?"];
  const binds = [to, nowIso()];
  if (to === "convertido") {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(f.get("converted_on") || "") ? lisbonLocalToIso(`${f.get("converted_on")}T12:00`) : nowIso();
    sets.push("converted_at = ?", "converted_plan_id = ?");
    binds.push(d, intOrNull(f.get("converted_plan_id")));
  } else if (l.status === "convertido") {
    sets.push("converted_at = NULL", "converted_plan_id = NULL");
  }
  if (to === "nao_convertido") {
    sets.push("lost_reason = ?");
    binds.push(str(f, "lost_reason", 200) || null);
  }
  stmts.push(env.DB.prepare(`UPDATE leads SET ${sets.join(", ")} WHERE id = ?`).bind(...binds, id));
  if (to !== l.status) stmts.push(env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status, user_id) VALUES (?, ?, ?, ?)").bind(id, l.status, to, ctx.user.id));
  const open = await first(env, "SELECT id FROM booking_requests WHERE lead_id = ? AND status IN ('pedido','agendada') ORDER BY created_at DESC LIMIT 1", id);
  if (to === "aula_agendada") {
    const when = lisbonLocalToIso(f.get("scheduled_at"));
    const ct = intOrNull(f.get("class_type_id"));
    if (open) stmts.push(env.DB.prepare("UPDATE booking_requests SET status = 'agendada', scheduled_at = COALESCE(?, scheduled_at), class_type_id = COALESCE(?, class_type_id), updated_at = ? WHERE id = ?").bind(when, ct, nowIso(), open.id));
    else stmts.push(env.DB.prepare("INSERT INTO booking_requests (lead_id, class_type_id, status, scheduled_at) VALUES (?, ?, 'agendada', ?)").bind(id, ct ?? l.class_type_id, when));
  }
  if (to === "aula_realizada") {
    const last = open || await first(env, "SELECT id FROM booking_requests WHERE lead_id = ? ORDER BY created_at DESC LIMIT 1", id);
    if (last) stmts.push(env.DB.prepare("UPDATE booking_requests SET status = 'realizada', updated_at = ? WHERE id = ?").bind(nowIso(), last.id));
    else stmts.push(env.DB.prepare("INSERT INTO booking_requests (lead_id, class_type_id, status, scheduled_at) VALUES (?, ?, 'realizada', ?)").bind(id, l.class_type_id, nowIso()));
  }
  const owner = l.owner_id ?? ctx.user.id;
  if (to !== l.status) {
    stmts.push(env.DB.prepare("UPDATE lead_tasks SET done_at = ? WHERE lead_id = ? AND done_at IS NULL AND title IN (?, ?)").bind(nowIso(), id, AUTO.novo, AUTO.semResposta));
    if (to === "aula_agendada") {
      const when = lisbonLocalToIso(f.get("scheduled_at"));
      if (when) stmts.push(taskStmt(env, id, AUTO.confirmar, new Date(Math.max(Date.now() + 36e5, new Date(when).getTime() - 20 * 36e5)).toISOString(), owner));
    }
    if (to === "aula_realizada") stmts.push(taskStmt(env, id, AUTO.posAula, inHours(24), owner));
    if (to === "negociacao") stmts.push(taskStmt(env, id, AUTO.negociacao, inHours(72), owner));
    if (to === "convertido" || to === "nao_convertido") stmts.push(env.DB.prepare("UPDATE lead_tasks SET done_at = ? WHERE lead_id = ? AND done_at IS NULL").bind(nowIso(), id));
  }
  await env.DB.batch(stmts);
  await audit(env, ctx.user.id, "estado", "leads", id, `${l.status} \u2192 ${to}`);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent(`Estado alterado para "${STATUS[to]}".`)}`);
}
__name(leadStatus, "leadStatus");
async function leadFollowUp(ctx, id) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await getLead(ctx, id);
  await run(
    ctx.env,
    "UPDATE leads SET owner_id = ?, next_contact_at = ?, internal_notes = ?, updated_at = ? WHERE id = ?",
    intOrNull(f.get("owner_id")),
    lisbonLocalToIso(f.get("next_contact_at")),
    str(f, "internal_notes", 4e3) || null,
    nowIso(),
    id
  );
  await audit(ctx.env, ctx.user.id, "seguimento", "leads", id);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Seguimento guardado.")}`);
}
__name(leadFollowUp, "leadFollowUp");
async function leadInteraction(ctx, id) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await getLead(ctx, id);
  const type = str(f, "type", 20);
  if (!INTERACTION[type]) throw new HttpError(400, "Tipo inv\xE1lido.");
  const stmts = [ctx.env.DB.prepare("INSERT INTO lead_interactions (lead_id, type, outcome, notes, user_id) VALUES (?, ?, ?, ?, ?)").bind(id, type, str(f, "outcome", 80) || null, str(f, "notes", 2e3) || null, ctx.user.id)];
  const next = lisbonLocalToIso(f.get("next_contact_at"));
  stmts.push(ctx.env.DB.prepare(`UPDATE leads SET updated_at = ?${next ? ", next_contact_at = ?" : ""} WHERE id = ?`).bind(...next ? [nowIso(), next, id] : [nowIso(), id]));
  await ctx.env.DB.batch(stmts);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Intera\xE7\xE3o registada.")}`);
}
__name(leadInteraction, "leadInteraction");
async function leadTask(ctx, id) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await getLead(ctx, id);
  const due = lisbonLocalToIso(f.get("due_at"));
  const title = str(f, "title", 160);
  if (!due || !title) throw new HttpError(400, "Indique o t\xEDtulo e a data da tarefa.");
  await run(ctx.env, "INSERT INTO lead_tasks (lead_id, title, due_at, assignee_id, created_by) VALUES (?, ?, ?, ?, ?)", id, title, due, intOrNull(f.get("assignee_id")) ?? ctx.user.id, ctx.user.id);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Tarefa adicionada.")}`);
}
__name(leadTask, "leadTask");
async function taskDone(ctx, tid) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const t = await first(ctx.env, "SELECT lead_id FROM lead_tasks WHERE id = ?", tid);
  if (!t) throw new HttpError(404, "Tarefa n\xE3o encontrada.");
  await run(ctx.env, "UPDATE lead_tasks SET done_at = ? WHERE id = ?", nowIso(), tid);
  const back = ctx.req.headers.get("referer") || "";
  return redirect(back.includes("/admin/tarefas") ? "/admin/tarefas?ok=Tarefa%20conclu%C3%ADda." : `/admin/leads/${t.lead_id}?ok=Tarefa%20conclu%C3%ADda.`);
}
__name(taskDone, "taskDone");
async function bookingStatus(ctx, bid) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const st = str(f, "status", 20);
  if (!["pedido", "agendada", "realizada", "faltou", "cancelada"].includes(st)) throw new HttpError(400, "Estado inv\xE1lido.");
  const b = await first(ctx.env, "SELECT b.lead_id, l.status FROM booking_requests b JOIN leads l ON l.id = b.lead_id WHERE b.id = ?", bid);
  if (!b) throw new HttpError(404, "Pedido n\xE3o encontrado.");
  const stmts = [ctx.env.DB.prepare("UPDATE booking_requests SET status = ?, updated_at = ? WHERE id = ?").bind(st, nowIso(), bid)];
  if (st === "faltou") stmts.push(taskStmt(ctx.env, b.lead_id, AUTO.faltou, inHours(24), ctx.user.id));
  if (st === "realizada") stmts.push(taskStmt(ctx.env, b.lead_id, AUTO.posAula, inHours(24), ctx.user.id));
  const rank = /* @__PURE__ */ __name((s) => STATUS_ORDER.indexOf(s), "rank");
  if (st === "realizada" && rank(b.status) < rank("aula_realizada") && b.status !== "nao_convertido") {
    stmts.push(ctx.env.DB.prepare("UPDATE leads SET status = 'aula_realizada', updated_at = ? WHERE id = ?").bind(nowIso(), b.lead_id));
    stmts.push(ctx.env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status, user_id) VALUES (?, ?, 'aula_realizada', ?)").bind(b.lead_id, b.status, ctx.user.id));
  }
  await ctx.env.DB.batch(stmts);
  return redirect(`/admin/leads/${b.lead_id}?ok=${encodeURIComponent("Aula experimental atualizada.")}`);
}
__name(bookingStatus, "bookingStatus");
async function leadExportJson(ctx, id) {
  requireRole(ctx.user, "admin");
  const l = await first(ctx.env, "SELECT * FROM leads WHERE id = ?", id);
  if (!l) throw new HttpError(404, "Lead n\xE3o encontrado.");
  const [inter, consents, bookings] = await Promise.all([
    all(ctx.env, "SELECT type, outcome, notes, created_at FROM lead_interactions WHERE lead_id = ?", id),
    all(ctx.env, "SELECT purpose, granted, policy_version, text_shown, created_at, withdrawn_at FROM consent_records WHERE subject_type = 'lead' AND subject_id = ?", id),
    all(ctx.env, "SELECT class_type_id, preferred_time, status, scheduled_at, created_at FROM booking_requests WHERE lead_id = ?", id)
  ]);
  await audit(ctx.env, ctx.user.id, "exportar_titular", "leads", id);
  return new Response(JSON.stringify({ exportado_em: nowIso(), lead: l, interacoes: inter, consentimentos: consents, aulas_experimentais: bookings }, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="dados-lead-${id.slice(0, 8)}.json"`, "Cache-Control": "no-store" }
  });
}
__name(leadExportJson, "leadExportJson");
async function anonymizeLead(env, id) {
  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare(`UPDATE leads SET name = 'Anonimizado', phone = NULL, email = NULL, message = NULL, internal_notes = NULL, lost_reason = NULL,
      landing_page = NULL, source_page = NULL, referrer_host = NULL, next_contact_at = NULL, anonymized_at = ?, updated_at = ? WHERE id = ?`).bind(now, now, id),
    env.DB.prepare("UPDATE lead_interactions SET notes = NULL WHERE lead_id = ?").bind(id),
    env.DB.prepare("DELETE FROM lead_tasks WHERE lead_id = ?").bind(id),
    env.DB.prepare("UPDATE contact_requests SET lead_id = NULL WHERE lead_id = ?").bind(id)
  ]);
}
__name(anonymizeLead, "anonymizeLead");
async function leadAnonymize(ctx, id) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await anonymizeLead(ctx.env, id);
  await audit(ctx.env, ctx.user.id, "anonimizar", "leads", id);
  return redirect(`/admin/leads?ok=${encodeURIComponent("Lead anonimizado.")}`);
}
__name(leadAnonymize, "leadAnonymize");
async function leadWithdrawMarketing(ctx, id) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await ctx.env.DB.batch([
    ctx.env.DB.prepare("UPDATE consent_records SET withdrawn_at = ? WHERE subject_type = 'lead' AND subject_id = ? AND purpose = 'marketing' AND withdrawn_at IS NULL").bind(nowIso(), id),
    ctx.env.DB.prepare("UPDATE leads SET marketing_consent = 0, updated_at = ? WHERE id = ?").bind(nowIso(), id)
  ]);
  await audit(ctx.env, ctx.user.id, "retirar_marketing", "leads", id);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Retirada do consentimento registada.")}`);
}
__name(leadWithdrawMarketing, "leadWithdrawMarketing");
async function leadsCsv(ctx) {
  requireRole(ctx.user, "admin");
  const { where, binds } = buildFilter(ctx.url);
  const rows = await all(ctx.env, `SELECT l.*, t.name AS tname, p.name AS pname, cp.name AS cpname, COALESCE(u.name, u.email) AS owner FROM leads l
    LEFT JOIN class_types t ON t.id = l.class_type_id LEFT JOIN membership_plans p ON p.id = l.plan_id LEFT JOIN membership_plans cp ON cp.id = l.converted_plan_id
    LEFT JOIN admin_users u ON u.id = l.owner_id WHERE ${where} ORDER BY l.created_at DESC LIMIT 5000`, ...binds);
  const cols = [
    ["id", (r) => r.id],
    ["nome", (r) => r.name],
    ["telemovel", (r) => r.phone],
    ["email", (r) => r.email],
    ["estado", (r) => STATUS[r.status]],
    ["objetivo", (r) => GOALS[r.goal] || ""],
    ["experiencia", (r) => EXPERIENCE[r.experience] || ""],
    ["modalidade", (r) => r.tname],
    ["horario_preferido", (r) => PREFERRED_TIME[r.preferred_time] || ""],
    ["dia_preferido", (r) => PREFERRED_DAY[r.preferred_day] || ""],
    ["formulario", (r) => FORMS[r.form]],
    ["origem", (r) => CHANNELS[r.channel] || r.channel],
    ["pagina_origem", (r) => r.source_page],
    ["campanha", (r) => r.utm_campaign],
    ["plano_interesse", (r) => r.pname],
    ["responsavel", (r) => r.owner],
    ["proximo_contacto", (r) => fmtDate(r.next_contact_at, true)],
    ["entrada", (r) => fmtDate(r.created_at, true)],
    ["convertido_em", (r) => fmtDate(r.converted_at)],
    ["plano_convertido", (r) => r.cpname],
    ["consentimento_marketing", (r) => r.marketing_consent ? "sim" : "n\xE3o"]
  ];
  const cell = /* @__PURE__ */ __name((v) => {
    let s = v === null || v === void 0 ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  }, "cell");
  const csv = "\uFEFF" + [cols.map(([h]) => h).join(";"), ...rows.map((r) => cols.map(([, fn]) => cell(fn(r))).join(";"))].join("\r\n");
  await audit(ctx.env, ctx.user.id, "exportar_csv", "leads", void 0, `${rows.length} registos; filtros: ${ctx.url.search}`);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="leads-fgs-${nowIso().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
__name(leadsCsv, "leadsCsv");

// src/admin/dashboard.ts
var RANK_SQL = `(SELECT MAX(CASE h.to_status WHEN 'novo' THEN 0 WHEN 'contactado' THEN 1 WHEN 'aguarda_resposta' THEN 2 WHEN 'aula_agendada' THEN 3
  WHEN 'aula_realizada' THEN 4 WHEN 'negociacao' THEN 5 WHEN 'convertido' THEN 6 ELSE 0 END) FROM lead_status_history h WHERE h.lead_id = l.id)`;
var pct = /* @__PURE__ */ __name((a, b) => b > 0 ? `${(a / b * 100).toFixed(1).replace(".", ",")}%` : "\u2014", "pct");
function period(url) {
  const today = lisbonParts().day;
  const de = url.searchParams.get("de");
  const ate = url.searchParams.get("ate");
  const from = de && /^\d{4}-\d{2}-\d{2}$/.test(de) ? de : today.slice(0, 8) + "01";
  const to = ate && /^\d{4}-\d{2}-\d{2}$/.test(ate) ? ate : today;
  const fromIso = lisbonLocalToIso(from + "T00:00");
  const toIso = new Date(new Date(lisbonLocalToIso(to + "T00:00")).getTime() + 864e5).toISOString();
  return { from, to, fromIso, toIso };
}
__name(period, "period");
function periodForm(url, action) {
  const p = period(url);
  const t = lisbonParts().day;
  const y = t.slice(0, 4);
  const firstOfMonth = t.slice(0, 8) + "01";
  const prev = new Date(Date.UTC(Number(y), Number(t.slice(5, 7)) - 2, 1)).toISOString().slice(0, 10);
  const prevEnd = new Date(Date.UTC(Number(y), Number(t.slice(5, 7)) - 1, 0)).toISOString().slice(0, 10);
  return html`<form class="period" method="get" action="${action}">
  <label>De <input type="date" name="de" value="${p.from}"></label><label>até <input type="date" name="ate" value="${p.to}"></label><button class="btn btn-small">Aplicar</button>
  <a href="${action}?de=${firstOfMonth}&ate=${t}">Este mês</a><a href="${action}?de=${prev}&ate=${prevEnd}">Mês anterior</a><a href="${action}?de=${y}-01-01&ate=${t}">Este ano</a>
</form>`;
}
__name(periodForm, "periodForm");
async function funnel(ctx, fromIso, toIso, fromDay, toDay) {
  const env = ctx.env;
  const [cohort, visits, conv, show, avg, byChannel, convByChannel] = await Promise.all([
    first(env, `WITH c AS (SELECT l.id, ${RANK_SQL} AS mr, l.status FROM leads l WHERE l.created_at >= ? AND l.created_at < ?)
      SELECT COUNT(*) AS total, SUM(mr >= 1) AS contactados, SUM(mr >= 3) AS agendadas, SUM(mr >= 4) AS realizadas, SUM(mr >= 5) AS negociacao, SUM(mr >= 6) AS convertidos,
      SUM(status = 'nao_convertido') AS perdidos FROM c`, fromIso, toIso),
    first(env, "SELECT COALESCE(SUM(count), 0) AS n FROM visits_daily WHERE day >= ? AND day <= ?", fromDay, toDay),
    first(env, "SELECT COUNT(*) AS n FROM leads WHERE status = 'convertido' AND converted_at >= ? AND converted_at < ?", fromIso, toIso),
    first(env, "SELECT SUM(status = 'realizada') AS r, SUM(status = 'faltou') AS f FROM booking_requests WHERE scheduled_at >= ? AND scheduled_at < ?", fromIso, toIso),
    first(env, "SELECT AVG(julianday(converted_at) - julianday(created_at)) AS d FROM leads WHERE status = 'convertido' AND converted_at >= ? AND converted_at < ?", fromIso, toIso),
    all(env, "SELECT channel, COUNT(*) AS n FROM leads WHERE created_at >= ? AND created_at < ? GROUP BY channel ORDER BY n DESC", fromIso, toIso),
    all(env, "SELECT channel, COUNT(*) AS n FROM leads WHERE status = 'convertido' AND converted_at >= ? AND converted_at < ? GROUP BY channel ORDER BY n DESC", fromIso, toIso)
  ]);
  return { cohort: cohort || {}, visits: visits?.n || 0, newMembers: conv?.n || 0, show: show || {}, avgDays: avg?.d, byChannel, convByChannel };
}
__name(funnel, "funnel");
function bars(rows, la, lb) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.a, r.b)));
  const W = 720, H2 = 220, pad = 28, bw = (W - pad * 2) / rows.length;
  return raw(`<figure class="chart"><svg viewBox="0 0 ${W} ${H2 + 30}" role="img" aria-label="Leads e novos s\xF3cios por m\xEAs">
${rows.map((r, i) => {
    const x = pad + i * bw;
    const ha = r.a / max * H2;
    const hb = r.b / max * H2;
    return `<g><rect x="${x + bw * 0.12}" y="${H2 - ha}" width="${bw * 0.36}" height="${ha}" rx="3" class="ba"><title>${r.label}: ${r.a} ${la}</title></rect>
<rect x="${x + bw * 0.52}" y="${H2 - hb}" width="${bw * 0.36}" height="${hb}" rx="3" class="bb"><title>${r.label}: ${r.b} ${lb}</title></rect>
${r.a ? `<text x="${x + bw * 0.3}" y="${H2 - ha - 4}" text-anchor="middle" class="v">${r.a}</text>` : ""}${r.b ? `<text x="${x + bw * 0.7}" y="${H2 - hb - 4}" text-anchor="middle" class="v">${r.b}</text>` : ""}
<text x="${x + bw / 2}" y="${H2 + 18}" text-anchor="middle" class="l">${r.label}</text></g>`;
  }).join("")}
<line x1="${pad}" x2="${W - pad}" y1="${H2}" y2="${H2}" class="axis"/></svg>
<figcaption><span class="key ka"></span>${la} <span class="key kb"></span>${lb}</figcaption></figure>`);
}
__name(bars, "bars");
async function dashboard(ctx) {
  const env = ctx.env;
  const p = period(ctx.url);
  const now = nowIso();
  const months = [];
  const t = lisbonParts();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(Number(t.day.slice(0, 4)), Number(t.day.slice(5, 7)) - 1 - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  const [f, pipeline, monthlyLeads, monthlyConv, overdue, upcoming, newCount, contacts] = await Promise.all([
    funnel(ctx, p.fromIso, p.toIso, p.from, p.to),
    all(env, "SELECT status, COUNT(*) AS n FROM leads WHERE anonymized_at IS NULL GROUP BY status"),
    all(env, "SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM leads WHERE created_at >= ? GROUP BY m", months[0] + "-01"),
    all(env, "SELECT substr(converted_at, 1, 7) AS m, COUNT(*) AS n FROM leads WHERE status = 'convertido' AND converted_at >= ? GROUP BY m", months[0] + "-01"),
    first(env, "SELECT COUNT(*) AS n FROM leads WHERE anonymized_at IS NULL AND status NOT IN ('convertido','nao_convertido') AND next_contact_at < ?", now),
    all(env, `SELECT b.scheduled_at, l.id, l.name, t.name AS tname FROM booking_requests b JOIN leads l ON l.id = b.lead_id LEFT JOIN class_types t ON t.id = b.class_type_id
      WHERE b.status = 'agendada' AND b.scheduled_at >= ? ORDER BY b.scheduled_at LIMIT 6`, new Date(Date.now() - 3 * 36e5).toISOString()),
    first(env, "SELECT COUNT(*) AS n FROM leads WHERE status = 'novo' AND anonymized_at IS NULL"),
    first(env, "SELECT COUNT(*) AS n FROM contact_requests WHERE status = 'novo'")
  ]);
  const pc = Object.fromEntries(pipeline.map((r) => [r.status, r.n]));
  const total = pipeline.reduce((a, r) => a + r.n, 0);
  const ml = Object.fromEntries(monthlyLeads.map((r) => [r.m, r.n]));
  const mc = Object.fromEntries(monthlyConv.map((r) => [r.m, r.n]));
  const MON = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const c = f.cohort;
  return adminPage(ctx, "Painel", html`
<header class="page-title"><h1>Painel comercial</h1>${periodForm(ctx.url, "/admin")}</header>
${(newCount?.n || 0) + (contacts?.n || 0) + (overdue?.n || 0) ? html`<div class="alerts">
  ${newCount?.n ? html`<a class="alert" href="/admin/leads?status=novo"><strong>${newCount.n}</strong> lead(s) novo(s) por contactar</a>` : ""}
  ${overdue?.n ? html`<a class="alert warn" href="/admin/leads?proximo=atrasado"><strong>${overdue.n}</strong> contacto(s) em atraso</a>` : ""}
  ${contacts?.n ? html`<a class="alert" href="/admin/contactos"><strong>${contacts.n}</strong> pedido(s) de contacto por tratar</a>` : ""}
</div>` : ""}
<section class="kpis">
  <div class="kpi hero"><p>Novos sócios</p><strong>${f.newMembers}</strong><span>convertidos no período</span></div>
  <div class="kpi"><p>Leads no período</p><strong>${c.total || 0}</strong><span>${f.visits ? `${pct(c.total || 0, f.visits)} das visitas` : "sem visitas registadas"}</span></div>
  <div class="kpi"><p>Aulas experimentais agendadas</p><strong>${c.agendadas || 0}</strong><span>${pct(c.agendadas || 0, c.total || 0)} dos leads</span></div>
  <div class="kpi"><p>Aulas experimentais realizadas</p><strong>${c.realizadas || 0}</strong><span>comparência ${pct(f.show.r || 0, (f.show.r || 0) + (f.show.f || 0))}</span></div>
  <div class="kpi"><p>Taxa de conversão</p><strong>${pct(c.convertidos || 0, c.total || 0)}</strong><span>leads do período que já são sócios</span></div>
  <div class="kpi"><p>Não convertidos</p><strong>${c.perdidos || 0}</strong><span>dos leads do período</span></div>
</section>
<div class="grid-2">
<section class="card"><h2>Situação atual dos leads</h2><p class="small">Total: ${total}</p>
  <ul class="pipeline">${STATUS_ORDER.map((s) => html`<li><a href="/admin/leads?status=${s}">${statusPill(s)}<strong>${pc[s] || 0}</strong></a><span class="bar" style="width:${total ? Math.round((pc[s] || 0) / total * 100) : 0}%"></span></li>`)}</ul>
</section>
<section class="card"><h2>Origem dos contactos (período)</h2>
  ${f.byChannel.length ? html`<table class="table compact"><thead><tr><th>Origem</th><th>Leads</th><th>Sócios</th></tr></thead><tbody>${f.byChannel.map((r) => html`<tr><td>${CHANNELS[r.channel] || r.channel}</td><td>${r.n}</td><td>${f.convByChannel.find((x) => x.channel === r.channel)?.n || 0}</td></tr>`)}</tbody></table>` : html`<p class="empty">Ainda sem leads neste período.</p>`}
</section>
</div>
<section class="card"><h2>Evolução mensal (últimos 12 meses)</h2>
  ${bars(months.map((m) => ({ label: `${MON[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`, a: ml[m] || 0, b: mc[m] || 0 })), "leads", "novos s\xF3cios")}
</section>
<section class="card"><h2>Próximas aulas experimentais</h2>
  ${upcoming.length ? html`<ul class="tasks">${upcoming.map((u) => html`<li><span><a href="/admin/leads/${u.id}"><strong>${u.name}</strong></a><br><span class="small">${u.tname || "\u2014"}</span></span><time>${fmtDate(u.scheduled_at, true)}</time></li>`)}</ul>` : html`<p class="empty">Sem aulas experimentais agendadas.</p>`}
</section>`);
}
__name(dashboard, "dashboard");
async function funnelPage(ctx) {
  const p = period(ctx.url);
  const f = await funnel(ctx, p.fromIso, p.toIso, p.from, p.to);
  const [evs, evPages] = await Promise.all([
    all(ctx.env, "SELECT event, SUM(count) AS n FROM events_daily WHERE day >= ? AND day <= ? GROUP BY event", p.from, p.to),
    all(ctx.env, "SELECT event, path, SUM(count) AS n FROM events_daily WHERE day >= ? AND day <= ? AND event IN ('click_whatsapp','click_experimental_class','form_submit','promo_view','promo_regybox','promo_submit') GROUP BY event, path ORDER BY n DESC LIMIT 12", p.from, p.to)
  ]);
  const EV = [
    ["click_experimental_class", "Cliques em \xABMarcar aula experimental\xBB"],
    ["form_start", "Formul\xE1rios come\xE7ados"],
    ["form_submit", "Pedidos de aula experimental enviados"],
    ["promo_view", "Promo\xE7\xE3o de janeiro: visitas \xE0 p\xE1gina"],
    ["promo_regybox", "Promo\xE7\xE3o: cliques para a inscri\xE7\xE3o na Regybox"],
    ["promo_submit", "Promo\xE7\xE3o: contactos enviados"],
    ["promo_trial", "Promo\xE7\xE3o: pedidos de aula experimental"],
    ["promo_wa_promocao", "WhatsApp: como funciona a promo\xE7\xE3o"],
    ["promo_wa_aulas", "WhatsApp: que aulas t\xEAm"],
    ["promo_wa_pt", "WhatsApp: treinos de PT"],
    ["promo_wa_app", "WhatsApp: app alimentar"],
    ["promo_wa_visita", "WhatsApp: visitar o est\xFAdio"],
    ["promo_wa_avaliacao", "WhatsApp: marcar avalia\xE7\xE3o"],
    ["promo_wa_direto", "WhatsApp: falar diretamente"],
    ["promo_wa_campanha", "WhatsApp: bot\xE3o geral da campanha"],
    ["promo_offer_view", "Promo\xE7\xE3o: viram a oferta"],
    ["promo_nutrition_view", "Promo\xE7\xE3o: viram a Nutrition"],
    ["promo_rb_ig_ads", "Cliques para a inscri\xE7\xE3o: an\xFAncios Instagram"],
    ["promo_rb_fb_ads", "Cliques para a inscri\xE7\xE3o: an\xFAncios Facebook"],
    ["promo_rb_social", "Cliques para a inscri\xE7\xE3o: redes sociais, sem an\xFAncio"],
    ["promo_rb_whatsapp", "Cliques para a inscri\xE7\xE3o: WhatsApp"],
    ["promo_rb_google", "Cliques para a inscri\xE7\xE3o: Google"],
    ["promo_rb_direto", "Cliques para a inscri\xE7\xE3o: acesso direto"],
    ["promo_rb_outro", "Cliques para a inscri\xE7\xE3o: outra origem"],
    ["click_whatsapp", "Cliques no WhatsApp"],
    ["click_phone", "Cliques para telefonar"],
    ["click_email", "Cliques no email"],
    ["play_video", "V\xEDdeos das aulas vistos"],
    ["click_membership", "Cliques em planos / ades\xE3o"],
    ["click_schedule", "Cliques nos hor\xE1rios"],
    ["click_personal_training", "Cliques no treino personalizado"],
    ["click_nutrition", "Cliques na Nutrition"]
  ];
  const evN = /* @__PURE__ */ __name((k) => Number(evs.find((r) => r.event === k)?.n || 0), "evN");
  const c = f.cohort;
  const steps = [
    ["Visitantes (visitas ao site)", f.visits, null],
    ["Leads", c.total || 0, f.visits],
    ["Aulas marcadas", c.agendadas || 0, c.total || 0],
    ["Aulas realizadas", c.realizadas || 0, c.agendadas || 0],
    ["Negocia\xE7\xE3o", c.negociacao || 0, c.realizadas || 0],
    ["Novos s\xF3cios", c.convertidos || 0, c.negociacao || 0]
  ];
  const max = Math.max(1, ...steps.map((s) => s[1]));
  return adminPage(ctx, "Funil e m\xE9tricas", html`
<header class="page-title"><h1>Funil comercial</h1>${periodForm(ctx.url, "/admin/funil")}</header>
<p class="intro">Coorte: leads que entraram entre ${fmtDate(p.fromIso)} e ${fmtDate(new Date(new Date(p.toIso).getTime() - 1).toISOString())}, e até onde chegaram no funil (mesmo que tenham saltado etapas). Pedidos de informação geral não contam como sócios.</p>
<section class="card"><ol class="funnel">${steps.map(([l, n, prev]) => html`<li><span class="fl">${l}</span><span class="fb"><i style="width:${Math.max(2, Math.round(n / max * 100))}%"></i></span><strong>${n}</strong><span class="small">${prev !== null ? pct(n, prev) : ""}</span></li>`)}</ol></section>
<section class="kpis">
  <div class="kpi"><p>Visitante → lead</p><strong>${pct(c.total || 0, f.visits)}</strong></div>
  <div class="kpi"><p>Lead → aula marcada</p><strong>${pct(c.agendadas || 0, c.total || 0)}</strong></div>
  <div class="kpi"><p>Taxa de comparência</p><strong>${pct(f.show.r || 0, (f.show.r || 0) + (f.show.f || 0))}</strong><span>aulas com data no período: ${f.show.r || 0} realizadas, ${f.show.f || 0} faltas</span></div>
  <div class="kpi"><p>Aula → sócio</p><strong>${pct(c.convertidos || 0, c.realizadas || 0)}</strong></div>
  <div class="kpi hero"><p>Conversão global</p><strong>${pct(c.convertidos || 0, c.total || 0)}</strong><span>lead → sócio</span></div>
  <div class="kpi"><p>Tempo médio até conversão</p><strong>${f.avgDays !== null && f.avgDays !== void 0 ? `${Math.round(f.avgDays)} dias` : "\u2014"}</strong><span>sócios convertidos no período</span></div>
</section>
<section class="card"><h2>Origem dos novos sócios (convertidos no período)</h2>
${f.convByChannel.length ? html`<table class="table compact"><thead><tr><th>Origem</th><th>Novos sócios</th></tr></thead><tbody>${f.convByChannel.map((r) => html`<tr><td>${CHANNELS[r.channel] || r.channel}</td><td>${r.n}</td></tr>`)}</tbody></table>` : html`<p class="empty">Sem conversões neste período.</p>`}
</section>
<section class="card"><h2>Interações no site</h2>
<table class="table compact"><thead><tr><th>Interação</th><th>Total no período</th></tr></thead><tbody>${EV.map(([k, l]) => html`<tr><td>${l}</td><td>${evN(k)}</td></tr>`)}</tbody></table>
${evPages.length ? html`<h3>Páginas que geram mais contactos</h3><table class="table compact"><thead><tr><th>Página</th><th>Interação</th><th>Total</th></tr></thead><tbody>${evPages.map((r) => html`<tr><td>${r.path}</td><td>${(EV.find(([k]) => k === r.event) || ["", r.event])[1]}</td><td>${r.n}</td></tr>`)}</tbody></table>` : ""}
</section>
<p class="small">As visitas e interações são contadas sem cookies nem dados pessoais (só o tipo de interação e a página). (uma por entrada no site vinda de fora). Leitores com bloqueadores ou sem JavaScript não são contados, por isso a taxa visitante → lead é aproximada.</p>`);
}
__name(funnelPage, "funnelPage");
async function tasksPage(ctx) {
  const env = ctx.env;
  const now = nowIso();
  const mine = ctx.url.searchParams.get("minhas") === "1";
  const own = mine ? " AND t.assignee_id = ?" : "";
  const b = mine ? [ctx.user.id] : [];
  const [tasks, followups, stale, trials] = await Promise.all([
    all(env, `SELECT t.*, l.name, l.id AS lid, COALESCE(u.name, u.email) AS aname FROM lead_tasks t JOIN leads l ON l.id = t.lead_id LEFT JOIN admin_users u ON u.id = t.assignee_id
      WHERE t.done_at IS NULL${own} ORDER BY t.due_at LIMIT 200`, ...b),
    all(env, `SELECT l.id, l.name, l.status, l.next_contact_at FROM leads l WHERE l.anonymized_at IS NULL AND l.status NOT IN ('convertido','nao_convertido')
      AND l.next_contact_at IS NOT NULL AND l.next_contact_at < ?${mine ? " AND l.owner_id = ?" : ""} ORDER BY l.next_contact_at LIMIT 100`, new Date(Date.now() + 7 * 864e5).toISOString(), ...b),
    all(env, `SELECT l.id, l.name, l.status, l.created_at, l.updated_at FROM leads l WHERE l.anonymized_at IS NULL AND l.status NOT IN ('convertido','nao_convertido')
      AND l.next_contact_at IS NULL AND NOT EXISTS (SELECT 1 FROM lead_tasks t WHERE t.lead_id = l.id AND t.done_at IS NULL)
      AND l.updated_at < ?${mine ? " AND l.owner_id = ?" : ""} ORDER BY l.updated_at LIMIT 100`, new Date(Date.now() - 2 * 864e5).toISOString(), ...b),
    all(env, `SELECT b.id, b.scheduled_at, b.status, l.id AS lid, l.name, t.name AS tname FROM booking_requests b JOIN leads l ON l.id = b.lead_id LEFT JOIN class_types t ON t.id = b.class_type_id
      WHERE b.status = 'agendada' AND b.scheduled_at >= ? ORDER BY b.scheduled_at LIMIT 50`, new Date(Date.now() - 24 * 36e5).toISOString())
  ]);
  const newNoContact = await all(env, "SELECT id, name, created_at FROM leads WHERE status = 'novo' AND anonymized_at IS NULL ORDER BY created_at LIMIT 50");
  return adminPage(ctx, "Tarefas e seguimento", html`
<header class="page-title"><h1>Tarefas e seguimento</h1><nav class="row"><a href="/admin/tarefas"${!mine ? raw(' aria-current="page"') : ""}>Todas</a><a href="/admin/tarefas?minhas=1"${mine ? raw(' aria-current="page"') : ""}>Só as minhas</a></nav></header>
<div class="grid-2">
<section class="card"><h2>Novos contactos por tratar (${newNoContact.length})</h2>
  ${newNoContact.length ? html`<ul class="tasks">${newNoContact.map((l) => html`<li><a href="/admin/leads/${l.id}"><strong>${l.name}</strong></a><span class="small">entrou ${fmtDate(l.created_at, true)}</span></li>`)}</ul>` : html`<p class="empty">Tudo tratado.</p>`}</section>
<section class="card"><h2>Aulas experimentais próximas</h2>
  ${trials.length ? html`<ul class="tasks">${trials.map((t) => html`<li><span><a href="/admin/leads/${t.lid}"><strong>${t.name}</strong></a><br><span class="small">${t.tname || "\u2014"}</span></span><time class="${t.scheduled_at < now ? "late" : ""}">${fmtDate(t.scheduled_at, true)}</time></li>`)}</ul>` : html`<p class="empty">Sem aulas agendadas.</p>`}</section>
<section class="card"><h2>Tarefas pendentes</h2>
  ${tasks.length ? html`<ul class="tasks">${tasks.map((t) => html`<li class="${t.due_at < now ? "late" : ""}"><span><strong>${t.title}</strong><br><a href="/admin/leads/${t.lid}">${t.name}</a> <span class="small">· ${fmtDate(t.due_at, true)}${t.aname ? ` \xB7 ${t.aname}` : ""}</span></span>
    <form method="post" action="/admin/tarefas/${t.id}/concluir">${csrf(ctx)}<button class="btn btn-small">Concluir</button></form></li>`)}</ul>` : html`<p class="empty">Sem tarefas pendentes.</p>`}</section>
<section class="card"><h2>Contactos agendados (atrasados e próximos 7 dias)</h2>
  ${followups.length ? html`<ul class="tasks">${followups.map((l) => html`<li class="${l.next_contact_at < now ? "late" : ""}"><span><a href="/admin/leads/${l.id}"><strong>${l.name}</strong></a><br>${statusPill(l.status)}</span><time>${fmtDate(l.next_contact_at, true)}</time></li>`)}</ul>` : html`<p class="empty">Nada agendado.</p>`}</section>
<section class="card wide"><h2>Leads sem seguimento</h2><p class="small">Em aberto, sem próxima data de contacto nem tarefas, e sem alterações há mais de 2 dias.</p>
  ${stale.length ? html`<ul class="tasks">${stale.map((l) => html`<li><span><a href="/admin/leads/${l.id}"><strong>${l.name}</strong></a> ${statusPill(l.status)}</span><span class="small">última alteração ${fmtDate(l.updated_at)}</span></li>`)}</ul>` : html`<p class="empty">Todos os leads em aberto têm seguimento.</p>`}</section>
</div>`);
}
__name(tasksPage, "tasksPage");

// src/admin/defs.ts
var classOptions = /* @__PURE__ */ __name(async (ctx) => (await all(ctx.env, "SELECT id, name FROM class_types WHERE archived = 0 ORDER BY name")).map((r) => [String(r.id), r.name]), "classOptions");
var instructorOptions = /* @__PURE__ */ __name(async (ctx) => (await all(ctx.env, "SELECT id, name FROM instructors WHERE active = 1 ORDER BY name")).map((r) => [String(r.id), r.name]), "instructorOptions");
var planOptions = /* @__PURE__ */ __name(async (ctx) => (await all(ctx.env, "SELECT id, name FROM membership_plans ORDER BY sort")).map((r) => [String(r.id), r.name]), "planOptions");
var goalOpts = Object.entries(FILTER_GOALS);
var DEFS = {
  modalidades: {
    table: "class_types",
    path: "/admin/modalidades",
    title: "Modalidades",
    singular: "modalidade",
    order: "archived, sort, name",
    remove: "archive",
    listSql: "SELECT t.*, (SELECT COUNT(*) FROM class_schedules s WHERE s.class_type_id = t.id AND s.published = 1) AS n FROM class_types t ORDER BY archived, sort, name",
    intro: "As modalidades inativas ou arquivadas deixam de aparecer no site. Os filtros por objetivo usam as etiquetas escolhidas.",
    list: [["name", "Nome"], ["intensity", "Intensidade"], ["duration_min", "Dura\xE7\xE3o", (r) => `${r.duration_min} min`], ["n", "Aulas/semana"], ["active", "Ativa", (r) => r.archived ? "Arquivada" : yesNo(r.active)]],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true, max: 60 },
      { name: "slug", label: "Endere\xE7o (slug)", type: "slug", help: "Gerado a partir do nome se ficar vazio. Ex.: treino-funcional" },
      { name: "summary", label: "Resumo (uma frase)", type: "text", max: 160 },
      { name: "description", label: "Descri\xE7\xE3o", type: "textarea" },
      { name: "objectives", label: "Objetivos (um por linha)", type: "textarea" },
      { name: "benefits", label: "Benef\xEDcios (um por linha)", type: "textarea" },
      { name: "category", label: "Categoria (cor no hor\xE1rio)", type: "select", options: Object.entries(CATEGORIES) },
      { name: "goals", label: "Filtros por objetivo", type: "tags", options: goalOpts },
      { name: "intensity", label: "Intensidade (1 a 5)", type: "number", min: 1, max: 5, required: true },
      { name: "duration_min", label: "Dura\xE7\xE3o habitual (minutos)", type: "number", min: 5, max: 180, required: true },
      { name: "photo_id", label: "Fotografia", type: "image" },
      { name: "sort", label: "Ordem", type: "number" },
      { name: "active", label: "Ativa (vis\xEDvel no site)", type: "checkbox" }
    ],
    newDefaults: { intensity: 3, duration_min: 30, active: 1, sort: 50 },
    validate: /* @__PURE__ */ __name(async (d) => {
      d.archived = 0;
      if (d.intensity < 1 || d.intensity > 5) return "A intensidade tem de estar entre 1 e 5.";
      return null;
    }, "validate")
  },
  horarios: {
    table: "class_schedules",
    path: "/admin/horarios",
    title: "Hor\xE1rios",
    singular: "aula",
    order: "weekday, start_time",
    remove: "delete",
    listSql: "SELECT s.*, t.name AS tname, i.name AS iname FROM class_schedules s JOIN class_types t ON t.id = s.class_type_id LEFT JOIN instructors i ON i.id = s.instructor_id ORDER BY s.weekday, s.start_time",
    intro: "Hor\xE1rio semanal informativo apresentado no site. As reservas e vagas continuam a ser geridas no Regybox.",
    list: [["weekday", "Dia", (r) => WEEKDAYS[r.weekday]], ["start_time", "Hora"], ["tname", "Modalidade"], ["iname", "Instrutor"], ["duration_min", "Dura\xE7\xE3o", (r) => `${r.duration_min} min`], ["published", "Publicada", (r) => yesNo(r.published)]],
    fields: [
      { name: "weekday", label: "Dia da semana", type: "select", required: true, options: [1, 2, 3, 4, 5, 6, 7].map((d) => [String(d), WEEKDAYS[d]]) },
      { name: "start_time", label: "Hora de in\xEDcio", type: "time", required: true },
      { name: "class_type_id", label: "Modalidade", type: "select", required: true, options: classOptions },
      { name: "instructor_id", label: "Instrutor", type: "select", options: instructorOptions },
      { name: "duration_min", label: "Dura\xE7\xE3o (minutos)", type: "number", min: 5, max: 180, required: true },
      { name: "availability", label: "Disponibilidade (nota informativa)", type: "text", help: "Ex.: 12 bicicletas. N\xE3o indique vagas em tempo real." },
      { name: "published", label: "Publicada no site", type: "checkbox" }
    ],
    newDefaults: { duration_min: 30, published: 1 }
  },
  instrutores: {
    table: "instructors",
    path: "/admin/instrutores",
    title: "Instrutores",
    singular: "instrutor",
    order: "sort, name",
    remove: "delete",
    list: [["name", "Nome"], ["role_title", "Fun\xE7\xE3o"], ["show_public", "Vis\xEDvel no site", (r) => yesNo(r.show_public)], ["active", "Ativo", (r) => yesNo(r.active)]],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true },
      { name: "role_title", label: "Fun\xE7\xE3o", type: "text" },
      { name: "bio", label: "Apresenta\xE7\xE3o curta", type: "textarea", rows: 3 },
      { name: "photo_id", label: "Fotografia", type: "image", help: "Publique apenas com autoriza\xE7\xE3o do instrutor." },
      { name: "show_public", label: "Mostrar no site (equipa e hor\xE1rios)", type: "checkbox" },
      { name: "active", label: "Ativo", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" }
    ],
    newDefaults: { active: 1, show_public: 1, sort: 50 }
  },
  planos: {
    table: "membership_plans",
    path: "/admin/planos",
    title: "Planos e mensalidades",
    singular: "plano",
    order: "sort",
    remove: "none",
    intro: "Desative um plano para o retirar do site sem perder o hist\xF3rico de convers\xF5es.",
    list: [["name", "Plano"], ["price_cents", "Pre\xE7o", (r) => `${euro(r.price_cents)}/${PERIODS[r.period]}`], ["commitment", "Fideliza\xE7\xE3o"], ["active", "Ativo", (r) => yesNo(r.active)]],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true },
      { name: "slug", label: "Endere\xE7o (slug)", type: "slug" },
      { name: "tagline", label: "Frase curta", type: "text" },
      { name: "price_cents", label: "Pre\xE7o atual", type: "money", required: true },
      { name: "next_price_cents", label: "Pr\xF3ximo pre\xE7o (opcional)", type: "money", help: "Pre\xE7o que entra em vigor na data abaixo. At\xE9 l\xE1 o site mostra os dois pre\xE7os e a campanha de mudan\xE7a de pre\xE7o." },
      { name: "next_price_from", label: "Data em que o pr\xF3ximo pre\xE7o entra em vigor", type: "date", help: "A partir das 00:00 (hora de Lisboa) deste dia o pr\xF3ximo pre\xE7o passa a ser o atual, automaticamente." },
      { name: "period", label: "Periodicidade", type: "select", required: true, options: Object.entries(PERIODS).map(([k, v]) => [k, v]) },
      { name: "hours_included", label: "Hor\xE1rios inclu\xEDdos", type: "text" },
      { name: "classes_included", label: "Modalidades inclu\xEDdas", type: "text" },
      { name: "commitment", label: "Fideliza\xE7\xE3o", type: "text" },
      { name: "benefits", label: "Benef\xEDcios (um por linha)", type: "textarea" },
      { name: "conditions", label: "Condi\xE7\xF5es", type: "textarea", rows: 3 },
      { name: "highlight", label: "Destacar este plano", type: "checkbox" },
      { name: "active", label: "Ativo (vis\xEDvel no site)", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" }
    ],
    newDefaults: { period: "mensal", active: 1, sort: 50 }
  },
  servicos: {
    table: "services",
    path: "/admin/servicos",
    title: "Treino personalizado",
    singular: "servi\xE7o",
    order: "sort",
    remove: "none",
    list: [["name", "Servi\xE7o"], ["price_from_cents", "Desde", (r) => r.price_from_cents ? money(r.price_from_cents) : "Sob consulta"], ["active", "Ativo", (r) => yesNo(r.active)]],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true },
      { name: "slug", label: "Endere\xE7o (slug)", type: "slug" },
      { name: "summary", label: "Resumo", type: "text", max: 200 },
      { name: "description", label: "Descri\xE7\xE3o", type: "textarea" },
      { name: "features", label: "O que inclui (um por linha)", type: "textarea" },
      { name: "benefits", label: "Benef\xEDcios (um por linha)", type: "textarea" },
      { name: "headline", label: "T\xEDtulo da apresenta\xE7\xE3o", type: "text", max: 120 },
      { name: "audience", label: "Indicado para", type: "textarea", rows: 2 },
      { name: "conditions", label: "Funcionamento (sem pre\xE7os)", type: "textarea", rows: 3, help: "O site n\xE3o mostra pre\xE7os de treino personalizado." },
      { name: "whatsapp_message", label: "Mensagem de WhatsApp deste servi\xE7o", type: "textarea", rows: 3 },
      { name: "photo_id", label: "Fotografia", type: "image" },
      { name: "active", label: "Ativo", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" }
    ],
    newDefaults: { active: 1, sort: 50 }
  },
  campanhas: {
    table: "campaigns",
    path: "/admin/campanhas",
    title: "Campanhas",
    singular: "campanha",
    order: "active DESC, id DESC",
    remove: "delete",
    listSql: "SELECT c.*, (SELECT COUNT(*) FROM leads l WHERE l.campaign_id = c.id) AS leads, (SELECT COUNT(*) FROM leads l WHERE l.campaign_id = c.id AND l.status = 'convertido') AS conv FROM campaigns c ORDER BY active DESC, id DESC",
    intro: "Use o c\xF3digo da campanha como utm_campaign nas liga\xE7\xF5es (ex.: ?utm_source=instagram&utm_campaign=janeiro2027). Os leads ficam associados automaticamente.",
    list: [
      ["name", "Campanha"],
      ["code", "C\xF3digo (utm_campaign)"],
      ["leads", "Leads"],
      ["conv", "S\xF3cios"],
      ["active", "Ativa", (r) => yesNo(r.active)],
      ["links", "Liga\xE7\xF5es para partilhar", (r) => html`<details><summary>Ver</summary><ul class="utm-links">${[["instagram", "social"], ["facebook", "social"], ["whatsapp", "mensagem"], ["cartaz", "offline"]].map(([src, med]) => html`<li><span class="small">${src}</span><input readonly value="/aula-experimental?utm_source=${src}&utm_medium=${med}&utm_campaign=${r.code}" data-utm></li>`)}</ul></details>`]
    ],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true },
      { name: "code", label: "C\xF3digo (utm_campaign)", type: "slug", required: true, help: "S\xF3 letras, n\xFAmeros e h\xEDfenes." },
      { name: "description", label: "Descri\xE7\xE3o interna", type: "textarea", rows: 3 },
      { name: "plan_id", label: "Plano associado", type: "select", options: planOptions },
      { name: "banner_text", label: "Faixa no topo do site (opcional)", type: "text", max: 160 },
      { name: "starts_on", label: "In\xEDcio", type: "date" },
      { name: "ends_on", label: "Fim", type: "date" },
      { name: "active", label: "Ativa", type: "checkbox" }
    ],
    newDefaults: { active: 1 }
  },
  testemunhos: {
    table: "testimonials",
    path: "/admin/testemunhos",
    title: "Testemunhos",
    singular: "testemunho",
    order: "sort",
    remove: "delete",
    intro: "Publique apenas testemunhos reais, com autoriza\xE7\xE3o escrita do autor. Sem autoriza\xE7\xE3o confirmada, o testemunho n\xE3o aparece no site.",
    list: [["author", "Autor"], ["quote", "Testemunho", (r) => String(r.quote).slice(0, 80)], ["consent_confirmed", "Autoriza\xE7\xE3o", (r) => yesNo(r.consent_confirmed)], ["active", "Ativo", (r) => yesNo(r.active)]],
    fields: [
      { name: "author", label: "Nome do autor", type: "text", required: true },
      { name: "detail", label: "Detalhe (ex.: S\xF3cia desde 2023)", type: "text" },
      { name: "quote", label: "Testemunho", type: "textarea", required: true },
      { name: "photo_id", label: "Fotografia (opcional)", type: "image" },
      { name: "consent_confirmed", label: "Confirmo que o autor autorizou a publica\xE7\xE3o", type: "checkbox" },
      { name: "active", label: "Ativo", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" }
    ],
    newDefaults: { active: 1, sort: 50 }
  },
  faq: {
    table: "faqs",
    path: "/admin/faq",
    title: "Perguntas frequentes",
    singular: "pergunta",
    order: "sort",
    remove: "delete",
    list: [["category", "Tema"], ["question", "Pergunta"], ["active", "Ativa", (r) => yesNo(r.active)]],
    fields: [
      { name: "category", label: "Tema", type: "text", required: true },
      { name: "question", label: "Pergunta", type: "text", required: true, max: 200 },
      { name: "answer", label: "Resposta", type: "textarea", required: true },
      { name: "active", label: "Ativa", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" }
    ],
    newDefaults: { active: 1, sort: 50, category: "Geral" }
  }
};
async function slugTaken(ctx, table, col, val, id) {
  return !!await first(ctx.env, `SELECT id FROM ${table} WHERE ${col} = ? AND id <> ?`, val, id || 0);
}
__name(slugTaken, "slugTaken");

// src/lib/webauthn.ts
var b64u = {
  enc(buf) {
    const a = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  },
  dec(str2) {
    let s = String(str2 || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
};
function cborDecode(data) {
  let pos = 0;
  const readLen = /* @__PURE__ */ __name((info) => {
    if (info < 24) return info;
    if (info === 24) return data[pos++];
    if (info === 25) {
      const v = data[pos] << 8 | data[pos + 1];
      pos += 2;
      return v;
    }
    if (info === 26) {
      const v = (data[pos] << 24 >>> 0) + (data[pos + 1] << 16) + (data[pos + 2] << 8) + data[pos + 3];
      pos += 4;
      return v;
    }
    throw new Error("CBOR: comprimento n\xE3o suportado");
  }, "readLen");
  const item = /* @__PURE__ */ __name(() => {
    if (pos >= data.length) throw new Error("CBOR: fim inesperado");
    const b = data[pos++];
    const major = b >> 5, info = b & 31;
    switch (major) {
      case 0:
        return readLen(info);
      case 1:
        return -1 - readLen(info);
      case 2: {
        const n = readLen(info);
        const v = data.slice(pos, pos + n);
        pos += n;
        return v;
      }
      case 3: {
        const n = readLen(info);
        const v = new TextDecoder().decode(data.slice(pos, pos + n));
        pos += n;
        return v;
      }
      case 4: {
        const n = readLen(info);
        const arr = [];
        for (let i = 0; i < n; i++) arr.push(item());
        return arr;
      }
      case 5: {
        const n = readLen(info);
        const m = /* @__PURE__ */ new Map();
        for (let i = 0; i < n; i++) {
          const k = item();
          m.set(k, item());
        }
        return m;
      }
      case 7:
        if (info === 20) return false;
        if (info === 21) return true;
        if (info === 22) return null;
        break;
    }
    throw new Error("CBOR: tipo n\xE3o suportado");
  }, "item");
  const value = item();
  return { value, end: pos };
}
__name(cborDecode, "cborDecode");
async function sha2562(d) {
  const bytes = typeof d === "string" ? new TextEncoder().encode(d) : d;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}
__name(sha2562, "sha256");
var eq = /* @__PURE__ */ __name((a, b) => a.length === b.length && a.every((v, i) => v === b[i]), "eq");
function parseAuthData(a) {
  if (a.length < 37) throw new Error("authData curto");
  const flags = a[32];
  const counter = (a[33] << 24 >>> 0) + (a[34] << 16) + (a[35] << 8) + a[36];
  const out = { rpIdHash: a.slice(0, 32), flags, counter };
  if (flags & 64) {
    const len = a[53] << 8 | a[54];
    out.credId = a.slice(55, 55 + len);
    const rest = a.slice(55 + len);
    const { end } = cborDecode(rest);
    out.coseKey = rest.slice(0, end);
  }
  return out;
}
__name(parseAuthData, "parseAuthData");
function checkClientData(clientDataB64, type, challenge, origin) {
  const raw2 = b64u.dec(clientDataB64);
  const cd = JSON.parse(new TextDecoder().decode(raw2));
  if (cd.type !== type) throw new Error("Tipo inv\xE1lido");
  if (cd.challenge !== challenge) throw new Error("Desafio inv\xE1lido");
  if (cd.origin !== origin) throw new Error("Origem inv\xE1lida");
  return raw2;
}
__name(checkClientData, "checkClientData");
function randomChallenge() {
  return b64u.enc(crypto.getRandomValues(new Uint8Array(32)));
}
__name(randomChallenge, "randomChallenge");
async function verifyRegistration(resp, challenge, origin, rpID) {
  if (!resp || resp.type !== "public-key" || !resp.response) throw new Error("Resposta inv\xE1lida");
  checkClientData(resp.response.clientDataJSON, "webauthn.create", challenge, origin);
  const att = cborDecode(b64u.dec(resp.response.attestationObject)).value;
  const auth = parseAuthData(att.get("authData"));
  if (!eq(auth.rpIdHash, await sha2562(rpID))) throw new Error("RP inv\xE1lido");
  if (!(auth.flags & 1)) throw new Error("Presen\xE7a do utilizador n\xE3o confirmada");
  if (!auth.credId || !auth.coseKey) throw new Error("Sem credencial");
  const alg = cborDecode(auth.coseKey).value.get(3);
  if (alg !== -7 && alg !== -257) throw new Error("Algoritmo n\xE3o suportado");
  return { id: b64u.enc(auth.credId), publicKey: auth.coseKey, counter: auth.counter };
}
__name(verifyRegistration, "verifyRegistration");
function derToRaw(der) {
  let p = 2;
  if (der[1] & 128) p = 2 + (der[1] & 127);
  const readInt = /* @__PURE__ */ __name(() => {
    if (der[p++] !== 2) throw new Error("DER inv\xE1lido");
    const len = der[p++];
    let v = der.slice(p, p + len);
    p += len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    const out = new Uint8Array(32);
    out.set(v, 32 - v.length);
    return out;
  }, "readInt");
  const r = readInt(), s = readInt();
  const raw2 = new Uint8Array(64);
  raw2.set(r);
  raw2.set(s, 32);
  return raw2;
}
__name(derToRaw, "derToRaw");
async function verifySig(coseKey, sig, data) {
  const k = cborDecode(coseKey).value;
  const alg = k.get(3);
  if (alg === -7) {
    const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: b64u.enc(k.get(-2)), y: b64u.enc(k.get(-3)), ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, derToRaw(sig), data);
  }
  if (alg === -257) {
    const key = await crypto.subtle.importKey("jwk", { kty: "RSA", n: b64u.enc(k.get(-1)), e: b64u.enc(k.get(-2)), alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, data);
  }
  throw new Error("Algoritmo n\xE3o suportado");
}
__name(verifySig, "verifySig");
async function verifyAuthentication(resp, challenge, origin, rpID, coseKey, storedCounter) {
  if (!resp || resp.type !== "public-key" || !resp.response) throw new Error("Resposta inv\xE1lida");
  const clientData = checkClientData(resp.response.clientDataJSON, "webauthn.get", challenge, origin);
  const authRaw = b64u.dec(resp.response.authenticatorData);
  const auth = parseAuthData(authRaw);
  if (!eq(auth.rpIdHash, await sha2562(rpID))) throw new Error("RP inv\xE1lido");
  if (!(auth.flags & 1)) throw new Error("Presen\xE7a do utilizador n\xE3o confirmada");
  const signed = new Uint8Array(authRaw.length + 32);
  signed.set(authRaw);
  signed.set(await sha2562(clientData), authRaw.length);
  if (!await verifySig(coseKey, b64u.dec(resp.response.signature), signed)) throw new Error("Assinatura inv\xE1lida");
  if (auth.counter !== 0 && auth.counter <= storedCounter) throw new Error("Contador inv\xE1lido (poss\xEDvel chave clonada)");
  return { newCounter: auth.counter };
}
__name(verifyAuthentication, "verifyAuthentication");

// src/lib/passkey.ts
var RP_NAME = "Painel FitGroupStudio";
var CHALLENGE_TTL = 10 * 6e4;
function rp(url) {
  return { rpID: url.hostname, origin: url.origin };
}
__name(rp, "rp");
async function readJson(req, url) {
  if (req.headers.get("origin") !== url.origin) throw new HttpError(403, "Origem inv\xE1lida.");
  if (!(req.headers.get("content-type") || "").includes("application/json")) throw new HttpError(415, "Pedido inv\xE1lido.");
  if (Number(req.headers.get("content-length") || "0") > 32 * 1024) throw new HttpError(413, "Pedido demasiado grande.");
  return req.json();
}
__name(readJson, "readJson");
async function saveChallenge(env, challenge, purpose, ref) {
  const id = randomToken(18);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM webauthn_challenges WHERE created_at < ?").bind(new Date(Date.now() - CHALLENGE_TTL).toISOString()),
    env.DB.prepare("INSERT INTO webauthn_challenges (id, challenge, purpose, ref) VALUES (?, ?, ?, ?)").bind(id, challenge, purpose, ref)
  ]);
  return id;
}
__name(saveChallenge, "saveChallenge");
async function takeChallenge(env, id, purpose) {
  const c = await first(env, "SELECT * FROM webauthn_challenges WHERE id = ? AND purpose = ?", String(id || ""), purpose);
  await run(env, "DELETE FROM webauthn_challenges WHERE id = ?", String(id || ""));
  if (!c || c.created_at < new Date(Date.now() - CHALLENGE_TTL).toISOString()) throw new HttpError(400, "O pedido expirou. Tente novamente.");
  return c;
}
__name(takeChallenge, "takeChallenge");
async function createInvite(env, userId, createdBy, days = 7) {
  const token = randomToken(24);
  await env.DB.batch([
    env.DB.prepare("UPDATE admin_invites SET used_at = ? WHERE user_id = ? AND used_at IS NULL").bind(nowIso(), userId),
    env.DB.prepare("INSERT INTO admin_invites (token_hash, user_id, created_by, expires_at) VALUES (?, ?, ?, ?)").bind(await sha256(token), userId, createdBy, new Date(Date.now() + days * 864e5).toISOString())
  ]);
  return token;
}
__name(createInvite, "createInvite");
async function inviteInfo(env, token) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  return first(env, `SELECT i.token_hash, i.expires_at, i.used_at, u.id AS user_id, u.email, u.name, u.role, u.active
    FROM admin_invites i JOIN admin_users u ON u.id = i.user_id WHERE i.token_hash = ?`, await sha256(token));
}
__name(inviteInfo, "inviteInfo");
function validInvite(inv2) {
  return inv2 && !inv2.used_at && inv2.active && inv2.expires_at > nowIso();
}
__name(validInvite, "validInvite");
async function registerOptions(req, env, url) {
  const body = await readJson(req, url);
  const inv2 = await inviteInfo(env, String(body.token || ""));
  if (!validInvite(inv2)) throw new HttpError(400, "Este convite j\xE1 foi usado ou expirou. Pe\xE7a um novo a um administrador.");
  const existing = await env.DB.prepare("SELECT id, transports FROM admin_passkeys WHERE user_id = ?").bind(inv2.user_id).all();
  const opts2 = {
    rp: { name: RP_NAME, id: rp(url).rpID },
    user: { id: b64u.enc(new TextEncoder().encode(`fgs-user-${inv2.user_id}`)), name: inv2.email, displayName: inv2.name || inv2.email },
    challenge: randomChallenge(),
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    timeout: 12e4,
    attestation: "none",
    excludeCredentials: (existing.results || []).map((c) => ({ id: c.id, type: "public-key", transports: c.transports ? JSON.parse(c.transports) : void 0 })),
    authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "preferred" }
  };
  const cid = await saveChallenge(env, opts2.challenge, "registo", inv2.token_hash);
  return json({ cid, options: opts2 });
}
__name(registerOptions, "registerOptions");
async function registerVerify(req, env, url) {
  const body = await readJson(req, url);
  const inv2 = await inviteInfo(env, String(body.token || ""));
  if (!validInvite(inv2)) throw new HttpError(400, "Este convite j\xE1 foi usado ou expirou.");
  const ch = await takeChallenge(env, body.cid, "registo");
  if (ch.ref !== inv2.token_hash) throw new HttpError(400, "Pedido inv\xE1lido.");
  const { rpID, origin } = rp(url);
  let cred;
  try {
    cred = await verifyRegistration(body.response, ch.challenge, origin, rpID);
  } catch {
    throw new HttpError(400, "N\xE3o foi poss\xEDvel validar a chave de acesso. Tente novamente.");
  }
  const label = String(body.label || "").slice(0, 60) || null;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO admin_passkeys (id, user_id, public_key, counter, transports, label) VALUES (?, ?, ?, ?, ?, ?)").bind(cred.id, inv2.user_id, cred.publicKey.buffer.slice(cred.publicKey.byteOffset, cred.publicKey.byteOffset + cred.publicKey.byteLength), cred.counter, JSON.stringify(Array.isArray(body.response?.response?.transports) ? body.response.response.transports.slice(0, 6) : []), label),
    env.DB.prepare("UPDATE admin_invites SET used_at = ? WHERE token_hash = ?").bind(nowIso(), inv2.token_hash)
  ]);
  await audit(env, inv2.user_id, "registar_chave_acesso", "admin_passkeys", cred.id.slice(0, 12));
  const cookie = await createSession(env, url, inv2.user_id);
  return new Response(JSON.stringify({ ok: true, redirect: "/admin" }), { headers: { "Content-Type": "application/json", "Set-Cookie": cookie } });
}
__name(registerVerify, "registerVerify");
async function loginOptions(req, env, url) {
  await readJson(req, url);
  const opts2 = { challenge: randomChallenge(), timeout: 12e4, rpId: rp(url).rpID, userVerification: "preferred", allowCredentials: [] };
  const cid = await saveChallenge(env, opts2.challenge, "login", null);
  return json({ cid, options: opts2 });
}
__name(loginOptions, "loginOptions");
async function loginVerify(req, env, url) {
  const body = await readJson(req, url);
  const ch = await takeChallenge(env, body.cid, "login");
  const credId = String(body.response?.id || "");
  const pk = await first(env, `SELECT p.*, u.active FROM admin_passkeys p JOIN admin_users u ON u.id = p.user_id WHERE p.id = ?`, credId);
  if (!pk || !pk.active) {
    await audit(env, null, "login_recusado", "admin_passkeys", credId.slice(0, 12), "chave desconhecida ou utilizador desativado");
    throw new HttpError(403, "Esta chave de acesso n\xE3o est\xE1 autorizada no painel.");
  }
  const { rpID, origin } = rp(url);
  let v;
  try {
    v = await verifyAuthentication(body.response, ch.challenge, origin, rpID, new Uint8Array(pk.public_key), pk.counter);
  } catch {
    throw new HttpError(401, "N\xE3o foi poss\xEDvel validar a chave de acesso.");
  }
  await run(env, "UPDATE admin_passkeys SET counter = ?, last_used_at = ? WHERE id = ?", v.newCounter, nowIso(), pk.id);
  await audit(env, pk.user_id, "login", "admin_users", pk.user_id, "chave de acesso");
  const cookie = await createSession(env, url, pk.user_id);
  return new Response(JSON.stringify({ ok: true, redirect: "/admin" }), { headers: { "Content-Type": "application/json", "Set-Cookie": cookie } });
}
__name(loginVerify, "loginVerify");

// src/lib/guard.ts
async function guardPublicForm(req, env, form, kind, perHour = 6) {
  if ((form.get("website") || "").trim() !== "") throw new HttpError(400, "Pedido inv\xE1lido.");
  const t = Number(form.get("_t") || "0");
  if (!t || Date.now() - t < 3e3 || Date.now() - t > 6 * 36e5) throw new HttpError(400, "Por favor, volte a submeter o formul\xE1rio.");
  const ip = req.headers.get("cf-connecting-ip") || "local";
  const hour = (/* @__PURE__ */ new Date()).toISOString().slice(0, 13);
  const salt = env.HASH_SALT || (await first(env, "SELECT value FROM settings WHERE key = 'hash_salt'"))?.value || "fgs";
  const key = await sha256(`${salt}|${kind}|${ip}|${hour}`);
  const row = await first(env, "SELECT count FROM rate_limits WHERE key = ?", key);
  if (row && row.count >= perHour) throw new HttpError(429, "Recebemos v\xE1rios pedidos seguidos. Tente mais tarde ou fale connosco pelo WhatsApp.");
  await run(env, "INSERT INTO rate_limits (key, count, expires_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = count + 1", key, new Date(Date.now() + 36e5).toISOString());
  if (env.TURNSTILE_SECRET) {
    const token = form.get("cf-turnstile-response") || "";
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip })
    });
    const j = await r.json();
    if (!j.success) throw new HttpError(400, "N\xE3o foi poss\xEDvel confirmar que \xE9 uma pessoa. Tente novamente.");
  }
}
__name(guardPublicForm, "guardPublicForm");
async function notifyAdmin(env, base, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: `${text}
${base}/admin/leads?status=novo`, disable_web_page_preview: true })
    });
  } catch {
  }
}
__name(notifyAdmin, "notifyAdmin");
var WEBHOOK_RE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/;
async function emailLead(url, d) {
  if (!url || !WEBHOOK_RE.test(url)) return;
  const wa2 = (d.phone || "").replace(/\D/g, "");
  const body = [...d.rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), "", ...wa2 ? [`Responder pelo WhatsApp: https://wa.me/${wa2}`] : [], `Ver no painel: ${d.panel}`].join("\n");
  const payload = JSON.stringify({ subject: d.subject.replace(/\s+/g, " ").slice(0, 200), body, replyTo: d.replyTo || "" });
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload });
      if (r.ok && (await r.text()).trim() === "ok") return;
    } catch {
    }
  }
  console.error("Aviso por email n\xE3o enviado. O pedido est\xE1 guardado no painel.");
}
__name(emailLead, "emailLead");

// src/admin/other.ts
async function contactsList(ctx) {
  const st = ctx.url.searchParams.get("estado") || "novo";
  const p = Math.max(1, intOrNull(ctx.url.searchParams.get("p")) || 1);
  const rows = await all(ctx.env, "SELECT * FROM contact_requests WHERE anonymized_at IS NULL AND status = ? ORDER BY created_at DESC LIMIT 51 OFFSET ?", st, (p - 1) * 50);
  return adminPage(ctx, "Pedidos de contacto", html`
<header class="page-title"><h1>Pedidos de contacto</h1><nav class="row">${["novo", "tratado", "arquivado"].map((s) => html`<a href="/admin/contactos?estado=${s}"${st === s ? raw(' aria-current="page"') : ""}>${s === "novo" ? "Por tratar" : s === "tratado" ? "Tratados" : "Arquivados"}</a>`)}</nav></header>
<p class="intro">Pedidos gerais de informação. Não contam como leads nem como novos sócios, a menos que os converta em lead.</p>
<div class="stack-list">${rows.slice(0, 50).map((r) => html`<article class="card">
  <header class="row between"><div><strong>${r.name}</strong> <span class="small">· ${fmtDate(r.created_at, true)}</span><br><span class="small">${r.contact || ""}${r.email ? html` · <a href="mailto:${r.email}">${r.email}</a>` : ""}</span></div>
  ${r.lead_id ? html`<a href="/admin/leads/${r.lead_id}">Ver lead</a>` : ""}</header>
  <h3>${r.subject}</h3><p class="quote-box">${r.message}</p>
  <form method="post" action="/admin/contactos/${r.id}" class="row">${csrf(ctx)}
    ${r.status !== "tratado" ? html`<button name="action" value="tratado" class="btn btn-small">Marcar como tratado</button>` : ""}
    ${!r.lead_id && r.contact ? html`<button name="action" value="lead" class="btn btn-small btn-primary">Converter em lead</button>` : ""}
    ${r.status !== "arquivado" ? html`<button name="action" value="arquivado" class="btn btn-small btn-ghost">Arquivar</button>` : ""}
    ${r.contact ? html`<a class="btn btn-small btn-wa" href="https://wa.me/${String(r.contact).replace(/\D/g, "")}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
  </form></article>`)}
${rows.length ? "" : html`<p class="empty card">Sem pedidos.</p>`}</div>
${pager(ctx.url, p, rows.length > 50)}`);
}
__name(contactsList, "contactsList");
async function contactAction(ctx, id) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const r = await first(ctx.env, "SELECT * FROM contact_requests WHERE id = ? AND anonymized_at IS NULL", id);
  if (!r) throw new HttpError(404, "Pedido n\xE3o encontrado.");
  const a = f.get("action");
  if (a === "tratado" || a === "arquivado") {
    await run(ctx.env, "UPDATE contact_requests SET status = ?, handled_by = ? WHERE id = ?", a, ctx.user.id, id);
    return redirect(`/admin/contactos?ok=${encodeURIComponent("Pedido atualizado.")}`);
  }
  if (a === "lead") {
    const lid = crypto.randomUUID();
    const mkt = await first(ctx.env, "SELECT granted FROM consent_records WHERE subject_type = 'contacto' AND subject_id = ? AND purpose = 'marketing' ORDER BY id DESC", String(id));
    await ctx.env.DB.batch([
      ctx.env.DB.prepare("INSERT INTO leads (id, name, phone, email, message, form, channel, source_page, owner_id, marketing_consent) VALUES (?, ?, ?, ?, ?, 'contacto', 'direto', ?, ?, ?)").bind(lid, r.name, r.contact, r.email, `${r.subject}: ${r.message}`.slice(0, 1e3), r.source_page, ctx.user.id, mkt?.granted ? 1 : 0),
      ctx.env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status, user_id) VALUES (?, NULL, 'novo', ?)").bind(lid, ctx.user.id),
      ctx.env.DB.prepare("UPDATE contact_requests SET lead_id = ?, status = 'tratado', handled_by = ? WHERE id = ?").bind(lid, ctx.user.id, id),
      ctx.env.DB.prepare(`INSERT INTO consent_records (subject_type, subject_id, purpose, granted, policy_version, text_shown, source_page, created_at)
        SELECT 'lead', ?, purpose, granted, policy_version, text_shown, source_page, created_at FROM consent_records WHERE subject_type = 'contacto' AND subject_id = ?`).bind(lid, String(id))
    ]);
    await audit(ctx.env, ctx.user.id, "converter_contacto", "leads", lid);
    return redirect(`/admin/leads/${lid}?ok=${encodeURIComponent("Lead criado a partir do pedido de contacto.")}`);
  }
  throw new HttpError(400, "A\xE7\xE3o inv\xE1lida.");
}
__name(contactAction, "contactAction");
var BLOCKS = [
  { group: "P\xE1gina inicial", items: [
    ["hero_kicker", "Sobret\xEDtulo", "text"],
    ["hero_title", "T\xEDtulo principal", "text"],
    ["hero_subtitle", "Subt\xEDtulo", "textarea"],
    ["hero_trust", "Frase de confian\xE7a (separar com \xB7)", "text"],
    ["value_title", "Proposta de valor \u2014 t\xEDtulo", "text"],
    ["value_text", "Proposta de valor \u2014 texto", "textarea"],
    ["value_quote", "Frase de destaque", "text"],
    ["location_parking", "Estacionamento", "text"],
    ["location_access", "Indica\xE7\xF5es de acesso", "text"],
    ["differentiators", "Diferencia\xE7\xE3o (um por linha: T\xEDtulo|Descri\xE7\xE3o)", "textarea"],
    ["home_photos", 'Fotografia da sec\xE7\xE3o "Porqu\xEA o FGS" (usa a primeira)', "images"],
    ["groups_intro", "Introdu\xE7\xE3o \xE0s aulas de grupo", "textarea"],
    ["pt_intro", "Introdu\xE7\xE3o ao treino personalizado", "textarea"]
  ] },
  { group: "Acompanhamento alimentar", items: [
    ["nutrition_title", "T\xEDtulo", "text"],
    ["nutrition_home_title", "T\xEDtulo na p\xE1gina inicial", "text"],
    ["nutrition_home_text", "Texto na p\xE1gina inicial", "textarea"],
    ["nutrition_home_features", "Destaques na p\xE1gina inicial (um por linha)", "textarea"],
    ["nutrition_privacy", "Prote\xE7\xE3o de dados (texto)", "textarea"],
    ["nutrition_intro", "Subt\xEDtulo", "textarea"],
    ["nutrition_why", "Porque importa a alimenta\xE7\xE3o", "textarea"],
    ["nutrition_disclaimer", "Aviso (n\xE3o substitui nutricionista)", "textarea"],
    ["nutrition_body", "O que \xE9", "textarea"],
    ["nutrition_features", "Funcionalidades (uma por linha: T\xEDtulo|Descri\xE7\xE3o)", "textarea"],
    ["nutrition_access", "Como aceder (um passo por linha: T\xEDtulo|Descri\xE7\xE3o)", "textarea"],
    ["nutrition_exclusive", "Condi\xE7\xE3o de exclusividade", "text"],
    ["nutrition_screens", "Capturas de ecr\xE3 reais da aplica\xE7\xE3o", "images"]
  ] },
  { group: "Sobre n\xF3s", items: [
    ["about_history", "Hist\xF3ria", "textarea"],
    ["about_mission", "Miss\xE3o", "textarea"],
    ["about_vision", "Vis\xE3o", "textarea"],
    ["about_values", "Valores", "textarea"],
    ["about_philosophy", "Filosofia de treino", "textarea"],
    ["about_difference", "Diferen\xE7a face a um gin\xE1sio", "textarea"],
    ["about_facilities", "Instala\xE7\xF5es", "textarea"],
    ["about_photos", "Fotografias das instala\xE7\xF5es", "images"],
    ["about_team", "Texto sobre a equipa", "textarea"]
  ] },
  { group: "Mensagens", items: [["trial_success", "Mensagem ap\xF3s pedido de aula experimental", "textarea"]] },
  { group: "P\xE1ginas legais (validar juridicamente antes de publicar)", items: [["legal_privacy", "Pol\xEDtica de privacidade", "textarea"], ["legal_cookies", "Pol\xEDtica de cookies", "textarea"], ["legal_data", "Informa\xE7\xE3o sobre tratamento de dados", "textarea"], ["legal_terms", "Termos de utiliza\xE7\xE3o", "textarea"]] }
];
async function contentPage(ctx) {
  requireRole(ctx.user, "admin");
  const rows = await all(ctx.env, "SELECT key, value FROM content_blocks");
  const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return adminPage(ctx, "Textos e imagens", html`
<header class="page-title"><h1>Textos e imagens do site</h1></header>
<p class="intro">Nos textos longos pode usar: linhas começadas por "## " para títulos, "- " para listas, **negrito** e [texto](https://ligação). Deixe vazio para ocultar uma secção.</p>
<form method="post" action="/admin/conteudos" class="stack-list">${csrf(ctx)}
${BLOCKS.map((g) => html`<details class="card" ${g.group === "P\xE1gina inicial" ? raw("open") : ""}><summary><h2>${g.group}</h2></summary><div class="form-grid">
  ${g.items.map(([k, label, type]) => type === "images" ? galleryField(k, label, v[k] || "") : type === "text" ? html`<div class="field wide"><label for="b-${k}">${label}</label><input id="b-${k}" name="${k}" value="${v[k] || ""}" maxlength="300"></div>` : html`<div class="field wide"><label for="b-${k}">${label}</label><textarea id="b-${k}" name="${k}" rows="${k.startsWith("legal_") ? 16 : 4}">${v[k] || ""}</textarea></div>`)}
</div></details>`)}
<div class="sticky-actions"><button class="btn btn-primary">Guardar textos</button></div>
</form>`);
}
__name(contentPage, "contentPage");
function galleryField(name, label, value) {
  const ids = value.split("\n").filter((x) => /^[a-f0-9]{64}$/.test(x.trim()));
  return html`<div class="field wide gallery-field" data-gallery-field><p class="label">${label}</p>
  <div class="gallery-list">${ids.map((id) => html`<figure data-id="${id}"><img src="/media/${id}" alt=""><button type="button" class="btn btn-small btn-ghost" data-remove>Remover</button></figure>`)}</div>
  <textarea name="${name}" hidden>${ids.join("\n")}</textarea>
  <label class="btn btn-small">Adicionar imagens<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-gallery-upload></label></div>`;
}
__name(galleryField, "galleryField");
async function contentSave(ctx) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req, 512 * 1024, 2e4);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const keys = BLOCKS.flatMap((g) => g.items.map(([k]) => k));
  const stmts = keys.filter((k) => f.has(k)).map((k) => ctx.env.DB.prepare("INSERT INTO content_blocks (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(k, (f.get(k) || "").slice(0, 2e4), nowIso()));
  if (stmts.length) await ctx.env.DB.batch(stmts);
  await audit(ctx.env, ctx.user.id, "editar", "content_blocks");
  return redirect(`/admin/conteudos?ok=${encodeURIComponent("Textos guardados.")}`);
}
__name(contentSave, "contentSave");
var SETTINGS = [
  ["studio_name", "Nome do est\xFAdio", "text"],
  ["tagline", "Frase de apresenta\xE7\xE3o", "text"],
  ["logo_id", "Log\xF3tipo", "image"],
  ["phone", "Telefone", "text"],
  ["mobile", "Telem\xF3vel", "text"],
  ["whatsapp", "N\xFAmero de WhatsApp (com indicativo, ex.: 351912345678)", "text"],
  ["whatsapp_default_msg", "Mensagem pr\xE9-preenchida do WhatsApp (geral)", "text"],
  ["email", "Email", "text"],
  ["address_line", "Morada", "text"],
  ["postal_code", "C\xF3digo postal", "text"],
  ["city", "Localidade", "text"],
  ["lat", "Latitude (mapa)", "text"],
  ["lng", "Longitude (mapa)", "text"],
  ["opening_hours", "Hor\xE1rio de funcionamento (JSON)", "textarea"],
  ["instagram", "Instagram (URL)", "text"],
  ["facebook", "Facebook (URL)", "text"],
  ["youtube", "YouTube (URL)", "text"],
  ["regybox_url", "Link de reservas Regybox", "text"],
  ["nutrition_app_url", "Link da app FitGroupStudio Nutrition", "text"],
  ["show_instructors", "Mostrar instrutores nos hor\xE1rios", "check"],
  ["seo_title", "SEO \u2014 t\xEDtulo da p\xE1gina inicial", "text"],
  ["seo_description", "SEO \u2014 descri\xE7\xE3o", "textarea"],
  ["og_image_id", "Imagem para partilhas (1200\xD7630)", "image"],
  ["hero_image_id", "Imagem de fundo da p\xE1gina inicial", "image"],
  ["brand_color", "Cor de destaque", "color"],
  ["google_site_verification", "Google Search Console \u2014 c\xF3digo de verifica\xE7\xE3o (meta tag)", "text"],
  ["meta_pixel_id", "Meta Pixel: ID (s\xF3 na p\xE1gina da promo\xE7\xE3o, com consentimento)", "text"],
  ["ga4_id", "Google Analytics 4: ID, ex.: G-XXXXXXX (s\xF3 na p\xE1gina da promo\xE7\xE3o, com consentimento)", "text"],
  ["regybox_signup_url", "Formul\xE1rio de inscri\xE7\xE3o na Regybox (p\xE1gina da promo\xE7\xE3o; vazio = liga\xE7\xE3o atual)", "text"],
  ["google_reviews_url", "Liga\xE7\xE3o para as avalia\xE7\xF5es no Google (p\xE1gina da promo\xE7\xE3o)", "text"],
  ["lead_webhook_url", "Email autom\xE1tico dos pedidos: endere\xE7o do Google Apps Script (ver docs/aviso-email.gs)", "text"],
  ["policy_version", "Vers\xE3o da pol\xEDtica de privacidade em vigor", "text"],
  ["retention_months_lost", "Reten\xE7\xE3o de leads n\xE3o convertidos (meses sem atividade)", "text"],
  ["retention_months_contact", "Reten\xE7\xE3o de pedidos de contacto (meses)", "text"]
];
async function settingsPage(ctx, err2) {
  requireRole(ctx.user, "admin");
  const rows = await all(ctx.env, "SELECT key, value FROM settings");
  const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return adminPage(ctx, "Configura\xE7\xF5es", html`
<header class="page-title"><h1>Configurações gerais</h1></header>
${err2 ? html`<p class="flash error">${err2}</p>` : ""}
<form method="post" action="/admin/configuracoes" class="card form-grid">${csrf(ctx)}
${SETTINGS.map(([k, label, t]) => t === "image" ? imageField(k, label, v[k] || "") : t === "textarea" ? html`<div class="field wide"><label for="s-${k}">${label}</label><textarea id="s-${k}" name="${k}" rows="${k === "opening_hours" ? 6 : 3}">${v[k] || ""}</textarea>${k === "opening_hours" ? html`<p class="hint">Formato: [{"days":"Segunda a sexta","periods":["07:00–11:30","12:45–17:00"]}]</p>` : ""}</div>` : t === "color" ? html`<div class="field"><label for="s-${k}">${label}</label><input type="color" id="s-${k}" name="${k}" value="${v[k] || "#ff5a1f"}"></div>` : t === "check" ? html`<div class="field"><input type="hidden" name="${k}" value="0"><label class="check"><input type="checkbox" name="${k}" value="1"${v[k] === "1" ? raw(" checked") : ""}> ${label}</label></div>` : html`<div class="field"><label for="s-${k}">${label}</label><input id="s-${k}" name="${k}" value="${v[k] || ""}" maxlength="300"></div>`)}
<div class="form-actions"><button class="btn btn-primary">Guardar configurações</button></div>
</form>`, { status: err2 ? 422 : 200 });
}
__name(settingsPage, "settingsPage");
async function settingsSave(ctx) {
  requireRole(ctx.user, "admin");
  const fd = await ctx.req.formData();
  const f = /* @__PURE__ */ new Map();
  for (const [k, val2] of fd.entries()) if (typeof val2 === "string") f.set(k, val2);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const val = /* @__PURE__ */ __name((k) => (f.get(k) || "").trim().slice(0, 2e3), "val");
  try {
    JSON.parse(val("opening_hours") || "[]");
  } catch {
    return settingsPage(ctx, "O hor\xE1rio de funcionamento n\xE3o est\xE1 num formato v\xE1lido.");
  }
  for (const k of ["instagram", "facebook", "youtube", "regybox_url", "nutrition_app_url", "google_reviews_url", "regybox_signup_url"]) if (val(k) && !/^https:\/\/[^\s"<>]+$/.test(val(k))) return settingsPage(ctx, `O endere\xE7o em "${k}" tem de come\xE7ar por https://`);
  if (val("meta_pixel_id") && !/^\d{10,20}$/.test(val("meta_pixel_id"))) return settingsPage(ctx, "O ID do Meta Pixel s\xF3 tem algarismos.");
  if (val("ga4_id") && !/^G-[A-Z0-9]{6,14}$/.test(val("ga4_id"))) return settingsPage(ctx, "O ID do Google Analytics 4 tem o formato G-XXXXXXX.");
  if (val("lead_webhook_url") && !WEBHOOK_RE.test(val("lead_webhook_url"))) return settingsPage(ctx, "O endere\xE7o do Google Apps Script come\xE7a por https://script.google.com/macros/s/ e acaba em /exec.");
  if (val("email") && !isEmail(val("email"))) return settingsPage(ctx, "Email inv\xE1lido.");
  if (val("whatsapp") && !/^\d{9,15}$/.test(val("whatsapp").replace(/\D/g, ""))) return settingsPage(ctx, "N\xFAmero de WhatsApp inv\xE1lido.");
  for (const k of ["logo_id", "og_image_id", "hero_image_id"]) if (val(k) && !/^[a-f0-9]{64}$/.test(val(k))) f.set(k, "");
  const stmts = SETTINGS.filter(([k]) => f.has(k)).map(([k]) => ctx.env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, k === "whatsapp" ? val(k).replace(/\D/g, "") : val(k)));
  await ctx.env.DB.batch(stmts);
  await audit(ctx.env, ctx.user.id, "editar", "settings");
  return redirect(`/admin/configuracoes?ok=${encodeURIComponent("Configura\xE7\xF5es guardadas.")}`);
}
__name(settingsSave, "settingsSave");
async function usersPage(ctx, err2, invite) {
  requireRole(ctx.user, "admin");
  const users = await all(ctx.env, "SELECT u.*, (SELECT COUNT(*) FROM admin_passkeys p WHERE p.user_id = u.id) AS keys FROM admin_users u ORDER BY active DESC, role, name");
  return adminPage(ctx, "Utilizadores", html`
<header class="page-title"><h1>Utilizadores do painel</h1></header>
<p class="intro">Cada pessoa entra com uma <strong>chave de acesso</strong> (impressão digital, rosto ou PIN do dispositivo). Ao adicionar alguém, o painel gera um convite de uso único, válido 7 dias: envie-o à pessoa por um canal privado. Colaboradores só acedem aos leads, tarefas e pedidos de contacto.</p>
${err2 ? html`<p class="flash error">${err2}</p>` : ""}
${invite ? html`<div class="card"><h2>Convite para ${invite.name}</h2><p>Envie esta ligação à pessoa (só funciona uma vez e expira em 7 dias). Não volta a ser mostrada.</p><input readonly value="${invite.link}" data-utm><p class="small">Clique na caixa para copiar.</p></div>` : ""}
<div class="table-wrap"><table class="table"><thead><tr><th>Nome</th><th>Email</th><th>Perfil</th><th>Chaves</th><th>Último acesso</th><th>Estado</th><th></th></tr></thead><tbody>
${users.map((u) => html`<tr${!u.active ? raw(' class="muted"') : ""}><td>${u.name || "\u2014"}</td><td>${u.email}</td><td>${u.role === "admin" ? "Administrador" : "Colaborador"}</td><td>${u.keys}</td><td>${fmtDate(u.last_login_at, true) || "Nunca"}</td><td>${u.active ? "Ativo" : "Desativado"}</td>
<td>${u.id !== ctx.user.id ? html`<form method="post" action="/admin/utilizadores/${u.id}" class="row">${csrf(ctx)}
  <select name="role" aria-label="Perfil"><option value="colaborador"${u.role === "colaborador" ? raw(" selected") : ""}>Colaborador</option><option value="admin"${u.role === "admin" ? raw(" selected") : ""}>Administrador</option></select>
  <select name="active" aria-label="Estado"><option value="1"${u.active ? raw(" selected") : ""}>Ativo</option><option value="0"${!u.active ? raw(" selected") : ""}>Desativado</option></select>
  <button class="btn btn-small">Guardar</button></form>
  <form method="post" action="/admin/utilizadores/${u.id}/convite" class="row">${csrf(ctx)}<button class="btn btn-small btn-ghost">Gerar convite</button></form>` : html`<form method="post" action="/admin/novo-dispositivo">${csrf(ctx)}<button class="btn btn-small">Adicionar outro dispositivo meu</button></form>`}</td></tr>`)}
</tbody></table></div>
<form method="post" action="/admin/utilizadores/novo" class="card form-grid">${csrf(ctx)}<h2 class="wide">Adicionar utilizador</h2>
  <div class="field"><label for="un">Nome</label><input id="un" name="name" maxlength="80"></div>
  <div class="field"><label for="ue">Email *</label><input id="ue" name="email" type="email" required maxlength="200"></div>
  <div class="field"><label for="ur">Perfil</label><select id="ur" name="role"><option value="colaborador">Colaborador</option><option value="admin">Administrador</option></select></div>
  <div class="form-actions"><button class="btn btn-primary">Adicionar</button></div>
</form>`, { status: err2 ? 422 : 200 });
}
__name(usersPage, "usersPage");
async function userCreate(ctx) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const email = str(f, "email", 200).toLowerCase();
  const role = f.get("role") === "admin" ? "admin" : "colaborador";
  if (!isEmail(email)) return usersPage(ctx, "Email inv\xE1lido.");
  let id;
  try {
    id = (await ctx.env.DB.prepare("INSERT INTO admin_users (email, name, role) VALUES (?, ?, ?) RETURNING id").bind(email, str(f, "name", 80) || null, role).first()).id;
  } catch {
    return usersPage(ctx, "Esse email j\xE1 est\xE1 registado.");
  }
  await audit(ctx.env, ctx.user.id, "criar_utilizador", "admin_users", email.replace(/(.{2}).*(@.*)/, "$1***$2"), role);
  const token = await createInvite(ctx.env, id, ctx.user.id);
  return usersPage(ctx, void 0, { name: str(f, "name", 80) || email, link: `${ctx.url.origin}/admin/convite/${token}` });
}
__name(userCreate, "userCreate");
async function userInvite(ctx, id) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const u = await first(ctx.env, "SELECT id, name, email, active FROM admin_users WHERE id = ?", id);
  if (!u || !u.active) throw new HttpError(404, "Utilizador n\xE3o encontrado ou desativado.");
  const token = await createInvite(ctx.env, id, ctx.user.id);
  await audit(ctx.env, ctx.user.id, "gerar_convite", "admin_users", id);
  return usersPage(ctx, void 0, { name: u.name || u.email, link: `${ctx.url.origin}/admin/convite/${token}` });
}
__name(userInvite, "userInvite");
async function userUpdate(ctx, id) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  if (id === ctx.user.id) throw new HttpError(400, "N\xE3o pode alterar o seu pr\xF3prio perfil.");
  const role = f.get("role") === "admin" ? "admin" : "colaborador";
  const active = f.get("active") === "1" ? 1 : 0;
  await ctx.env.DB.batch([
    ctx.env.DB.prepare("UPDATE admin_users SET role = ?, active = ? WHERE id = ?").bind(role, active, id),
    ...active ? [] : [ctx.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id)]
  ]);
  await audit(ctx.env, ctx.user.id, "alterar_utilizador", "admin_users", id, `${role}/${active}`);
  return redirect(`/admin/utilizadores?ok=${encodeURIComponent("Utilizador atualizado.")}`);
}
__name(userUpdate, "userUpdate");
async function gdprPage(ctx, err2) {
  requireRole(ctx.user, "admin");
  const [reqs, stats, settings] = await Promise.all([
    all(ctx.env, "SELECT * FROM data_subject_requests ORDER BY status = 'aberto' DESC, received_at DESC LIMIT 100"),
    first(ctx.env, `SELECT (SELECT COUNT(*) FROM consent_records) AS consents, (SELECT COUNT(*) FROM consent_records WHERE purpose = 'marketing' AND granted = 1 AND withdrawn_at IS NULL) AS mkt,
      (SELECT COUNT(*) FROM leads WHERE anonymized_at IS NOT NULL) AS anon`),
    all(ctx.env, "SELECT key, value FROM settings WHERE key IN ('retention_months_lost','retention_months_contact','policy_version')")
  ]);
  const s = Object.fromEntries(settings.map((r) => [r.key, r.value]));
  return adminPage(ctx, "RGPD", html`
<header class="page-title"><h1>Proteção de dados (RGPD)</h1></header>
${err2 ? html`<p class="flash error">${err2}</p>` : ""}
<section class="kpis"><div class="kpi"><p>Registos de consentimento</p><strong>${stats?.consents || 0}</strong></div><div class="kpi"><p>Consentimentos de marketing ativos</p><strong>${stats?.mkt || 0}</strong></div><div class="kpi"><p>Leads anonimizados</p><strong>${stats?.anon || 0}</strong></div></section>
<section class="card"><h2>Política de retenção (automática)</h2>
<ul><li>Leads não convertidos sem atividade há mais de <strong>${s.retention_months_lost || 24} meses</strong> são anonimizados automaticamente todos os dias às 03:17 UTC.</li>
<li>Pedidos de contacto com mais de <strong>${s.retention_months_contact || 12} meses</strong> são anonimizados.</li>
<li>Sessões expiradas e registos anti-spam (IP com hash) são apagados diariamente.</li>
<li>Versão da política em vigor: <strong>${s.policy_version}</strong>. Altere-a em Configurações quando publicar uma nova versão — os novos consentimentos ficam associados a ela.</li></ul>
<p class="small">Os prazos podem ser alterados em Configurações.</p></section>
<section class="card"><h2>Pedidos dos titulares</h2>
<p class="small">Registe aqui pedidos de acesso, retificação, apagamento, oposição, limitação ou portabilidade. Prazo legal de resposta: 1 mês. Para exportar ou anonimizar um lead, abra a ficha do lead.</p>
<div class="table-wrap"><table class="table"><thead><tr><th>Recebido</th><th>Titular</th><th>Tipo</th><th>Prazo</th><th>Estado</th><th></th></tr></thead><tbody>
${reqs.map((r) => html`<tr><td>${fmtDate(r.received_at)}</td><td>${r.requester}<br><span class="small">${r.contact || ""}</span>${r.lead_id ? html`<br><a href="/admin/leads/${r.lead_id}">Ver lead</a>` : ""}</td><td>${r.type}</td>
<td class="${r.status === "aberto" && r.due_at < nowIso() ? "late" : ""}">${fmtDate(r.due_at)}</td><td>${r.status}</td>
<td>${r.status === "aberto" ? html`<form method="post" action="/admin/rgpd/${r.id}" class="row">${csrf(ctx)}<input name="notes" placeholder="Nota de resolução" maxlength="300"><button name="status" value="concluido" class="btn btn-small">Concluir</button><button name="status" value="recusado" class="btn btn-small btn-ghost">Recusar</button></form>` : html`<span class="small">${r.notes || ""}</span>`}</td></tr>`)}
${reqs.length ? "" : html`<tr><td colspan="6" class="empty">Sem pedidos registados.</td></tr>`}</tbody></table></div>
<form method="post" action="/admin/rgpd/novo" class="form-grid">${csrf(ctx)}
  <div class="field"><label for="dr">Titular *</label><input id="dr" name="requester" required maxlength="120"></div>
  <div class="field"><label for="dc">Contacto</label><input id="dc" name="contact" maxlength="120"></div>
  <div class="field"><label for="dt">Tipo *</label><select id="dt" name="type">${["acesso", "retificacao", "eliminacao", "oposicao", "limitacao", "portabilidade"].map((t) => html`<option value="${t}">${t}</option>`)}</select></div>
  <div class="field"><label for="dl">ID do lead (opcional)</label><input id="dl" name="lead_id" maxlength="40"></div>
  <div class="form-actions"><button class="btn btn-primary">Registar pedido</button></div>
</form></section>`, { status: err2 ? 422 : 200 });
}
__name(gdprPage, "gdprPage");
async function gdprCreate(ctx) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const type = str(f, "type", 20);
  if (!["acesso", "retificacao", "eliminacao", "oposicao", "limitacao", "portabilidade"].includes(type) || !str(f, "requester", 120)) return gdprPage(ctx, "Preencha o titular e o tipo.");
  const lid = str(f, "lead_id", 40);
  const lead = lid ? await first(ctx.env, "SELECT id FROM leads WHERE id = ?", lid) : null;
  await run(
    ctx.env,
    "INSERT INTO data_subject_requests (requester, contact, type, lead_id, due_at, handled_by) VALUES (?, ?, ?, ?, ?, ?)",
    str(f, "requester", 120),
    str(f, "contact", 120) || null,
    type,
    lead ? lid : null,
    new Date(Date.now() + 30 * 864e5).toISOString(),
    ctx.user.id
  );
  await audit(ctx.env, ctx.user.id, "pedido_titular", "data_subject_requests", void 0, type);
  return redirect(`/admin/rgpd?ok=${encodeURIComponent("Pedido registado.")}`);
}
__name(gdprCreate, "gdprCreate");
async function gdprClose(ctx, id) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const st = f.get("status") === "recusado" ? "recusado" : "concluido";
  await run(ctx.env, "UPDATE data_subject_requests SET status = ?, notes = ?, closed_at = ?, handled_by = ? WHERE id = ?", st, str(f, "notes", 300) || null, nowIso(), ctx.user.id, id);
  return redirect(`/admin/rgpd?ok=${encodeURIComponent("Pedido atualizado.")}`);
}
__name(gdprClose, "gdprClose");
async function auditPage(ctx) {
  requireRole(ctx.user, "admin");
  const p = Math.max(1, intOrNull(ctx.url.searchParams.get("p")) || 1);
  const rows = await all(ctx.env, "SELECT a.*, COALESCE(u.name, u.email) AS uname FROM audit_log a LEFT JOIN admin_users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 101 OFFSET ?", (p - 1) * 100);
  return adminPage(ctx, "Registo de atividade", html`<header class="page-title"><h1>Registo de atividade</h1></header>
<div class="table-wrap"><table class="table compact"><thead><tr><th>Data</th><th>Utilizador</th><th>Ação</th><th>Entidade</th><th>Detalhe</th></tr></thead><tbody>
${rows.slice(0, 100).map((r) => html`<tr><td>${fmtDate(r.created_at, true)}</td><td>${r.uname || "Sistema"}</td><td>${r.action}</td><td>${r.entity || ""} ${r.entity_id ? html`<span class="small">${String(r.entity_id).slice(0, 12)}</span>` : ""}</td><td class="small">${r.details || ""}</td></tr>`)}
</tbody></table></div>${pager(ctx.url, p, rows.length > 100)}`);
}
__name(auditPage, "auditPage");
var MAGIC = [
  ["image/jpeg", (b) => b[0] === 255 && b[1] === 216 && b[2] === 255],
  ["image/png", (b) => b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71],
  ["image/webp", (b) => b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 && b[8] === 87 && b[9] === 69 && b[10] === 66 && b[11] === 80]
];
async function mediaUpload(ctx) {
  requireRole(ctx.user, "admin");
  const len = Number(ctx.req.headers.get("content-length") || "0");
  if (len > 17e5) return json({ error: "Imagem demasiado grande (m\xE1x. 1,5 MB depois de comprimida)." }, 413);
  const fd = await ctx.req.formData();
  const form = /* @__PURE__ */ new Map([["_csrf", String(fd.get("_csrf") || "")]]);
  checkCsrf(ctx.req, ctx.url, ctx.user, form);
  const file = fd.get("file");
  if (!file || typeof file === "string") return json({ error: "Ficheiro em falta." }, 400);
  const buf = await file.arrayBuffer();
  if (buf.byteLength > 1572864) return json({ error: "Imagem demasiado grande (m\xE1x. 1,5 MB)." }, 413);
  const head = new Uint8Array(buf.slice(0, 12));
  const mime = MAGIC.find(([, t]) => t(head))?.[0];
  if (!mime) return json({ error: "Formato n\xE3o suportado. Use JPEG, PNG ou WebP." }, 415);
  const id = await sha256(buf);
  const w = intOrNull(String(fd.get("width") || "")), h = intOrNull(String(fd.get("height") || ""));
  await run(ctx.env, "INSERT OR IGNORE INTO media (id, mime, bytes, size, width, height, alt) VALUES (?, ?, ?, ?, ?, ?, ?)", id, mime, buf, buf.byteLength, w, h, String(fd.get("alt") || "").slice(0, 200) || null);
  await audit(ctx.env, ctx.user.id, "upload", "media", id.slice(0, 12), `${Math.round(buf.byteLength / 1024)} KB`);
  return json({ id });
}
__name(mediaUpload, "mediaUpload");
async function serveMedia(env, id, req) {
  if (!/^[a-f0-9]{64}$/.test(id)) return new Response("Not found", { status: 404 });
  if (env.ASSETS && req) {
    const probe = await env.ASSETS.fetch(new Request(new URL(`/img/${id}.webp`, req.url), { method: "HEAD" }));
    if (probe.ok && (probe.headers.get("Content-Type") || "").includes("image")) return mediaFromAssets(env, id, req);
  }
  const r = await env.DB.prepare("SELECT mime, bytes, size FROM media WHERE id = ?").bind(id).first();
  if (!r) return new Response("Not found", { status: 404 });
  if (r.size === 0 && env.ASSETS && req) return mediaFromAssets(env, id, req);
  return new Response(new Uint8Array(r.bytes), {
    headers: { "Content-Type": r.mime, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" }
  });
}
__name(serveMedia, "serveMedia");
async function mediaFromAssets(env, id, req) {
  {
    let a = null;
    if (new URL(req.url).searchParams.get("w") === "640") {
      a = await env.ASSETS.fetch(new Request(new URL(`/img/${id}-640.webp`, req.url)));
      if (!a.ok) a = null;
    }
    let type = "image/webp";
    if (!a && /image\/avif/.test(req.headers.get("Accept") || "")) {
      const v = await env.ASSETS.fetch(new Request(new URL(`/img/${id}.avif`, req.url)));
      if (v.ok && (v.headers.get("Content-Type") || "").includes("avif")) {
        a = v;
        type = "image/avif";
      }
    }
    if (!a) a = await env.ASSETS.fetch(new Request(new URL(`/img/${id}.webp`, req.url)));
    if (!a.ok) return new Response("Not found", { status: 404 });
    return new Response(a.body, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "Vary": "Accept", "X-Content-Type-Options": "nosniff" } });
  }
}
__name(mediaFromAssets, "mediaFromAssets");
async function retentionJob(env) {
  const s = Object.fromEntries((await all(env, "SELECT key, value FROM settings WHERE key LIKE 'retention_%'")).map((r) => [r.key, Number(r.value)]));
  const lostCut = new Date(Date.now() - (s.retention_months_lost || 24) * 30.44 * 864e5).toISOString();
  const contactCut = new Date(Date.now() - (s.retention_months_contact || 12) * 30.44 * 864e5).toISOString();
  const old = await all(env, "SELECT id FROM leads WHERE anonymized_at IS NULL AND status <> 'convertido' AND updated_at < ? LIMIT 200", lostCut);
  for (const l of old) await anonymizeLead(env, l.id);
  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare("UPDATE contact_requests SET name = 'Anonimizado', contact = NULL, email = NULL, message = '[anonimizado]', anonymized_at = ? WHERE anonymized_at IS NULL AND created_at < ?").bind(now, contactCut),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    env.DB.prepare("DELETE FROM rate_limits WHERE expires_at < ?").bind(now),
    env.DB.prepare("DELETE FROM oauth_states WHERE created_at < ?").bind(new Date(Date.now() - 36e5).toISOString())
  ]);
  if (old.length) await audit(env, null, "retencao_automatica", "leads", void 0, `${old.length} anonimizados`);
}
__name(retentionJob, "retentionJob");

// src/admin/router.ts
var origModalidades = DEFS.modalidades.validate;
DEFS.modalidades.validate = async (d, ctx, id) => {
  const e = await origModalidades(d, ctx, id);
  if (e) return e;
  return await slugTaken(ctx, "class_types", "slug", d.slug, id) ? "J\xE1 existe uma modalidade com esse endere\xE7o." : null;
};
for (const [k, table] of [["planos", "membership_plans"], ["servicos", "services"]]) {
  DEFS[k].validate = async (d, ctx, id) => await slugTaken(ctx, table, "slug", d.slug, id) ? "J\xE1 existe um registo com esse endere\xE7o." : null;
}
DEFS.campanhas.validate = async (d, ctx, id) => await slugTaken(ctx, "campaigns", "code", d.code, id) ? "J\xE1 existe uma campanha com esse c\xF3digo." : null;
var isLocal2 = /* @__PURE__ */ __name((url) => url.hostname === "localhost" || url.hostname === "127.0.0.1", "isLocal");
async function handleAdmin(req, env, url, base) {
  const path = url.pathname.replace(/\/+$/, "") || "/admin";
  const m = req.method;
  const devLogin = env.DEV_LOGIN === "1" && isLocal2(url);
  if (path === "/admin/login") return loginPage(url.searchParams.get("erro"), devLogin, !!env.GOOGLE_CLIENT_ID);
  if (path === "/admin/auth/google") return startGoogle(env, url);
  if (path === "/admin/auth/callback") {
    try {
      return await finishGoogle(req, env, url);
    } catch (e) {
      if (e instanceof HttpError) return redirect(`/admin/login?erro=${encodeURIComponent(e.message)}`);
      throw e;
    }
  }
  if (path === "/admin/auth/dev" && m === "POST") {
    if (!devLogin) return new Response("Not found", { status: 404 });
    const f = await readForm(req);
    try {
      return await loginEmail(env, url, (f.get("email") || "").toLowerCase().trim(), null);
    } catch (e) {
      if (e instanceof HttpError) return redirect(`/admin/login?erro=${encodeURIComponent(e.message)}`);
      throw e;
    }
  }
  let pm;
  if ((pm = path.match(/^\/admin\/convite\/([A-Za-z0-9_-]{20,64})$/)) && m === "GET") return invitePage(await inviteInfo(env, pm[1]), pm[1]);
  if (path.startsWith("/admin/passkey/") && m === "POST") {
    try {
      if (path === "/admin/passkey/register/options") return await registerOptions(req, env, url);
      if (path === "/admin/passkey/register/verify") return await registerVerify(req, env, url);
      if (path === "/admin/passkey/login/options") return await loginOptions(req, env, url);
      if (path === "/admin/passkey/login/verify") return await loginVerify(req, env, url);
    } catch (e) {
      if (e instanceof HttpError) return new Response(JSON.stringify({ error: e.message }), { status: e.status, headers: { "Content-Type": "application/json" } });
      throw e;
    }
  }
  const user = await currentUser(req, env);
  if (!user) return m === "GET" ? redirect("/admin/login", 302) : new Response("Sess\xE3o expirada", { status: 401 });
  const ctx = { env, req, url, user, base };
  if (path === "/admin/logout" && m === "POST") {
    const f = await readForm(req);
    checkCsrf(req, url, user, f);
    return redirect("/admin/login", 303, { "Set-Cookie": await destroySession(req, env, url) });
  }
  if (path === "/admin" && m === "GET") return dashboard(ctx);
  if (path === "/admin/funil") return funnelPage(ctx);
  if (path === "/admin/tarefas") return tasksPage(ctx);
  if (path === "/admin/leads") return leadsList(ctx);
  if (path === "/admin/leads.csv") return leadsCsv(ctx);
  if (path === "/admin/leads/novo") return m === "POST" ? leadCreate(ctx) : leadNewForm(ctx);
  let r;
  if (r = path.match(/^\/admin\/leads\/([0-9a-f-]{36})(?:\/([a-z.-]+))?$/)) {
    const [, id, action] = r;
    if (!action && m === "GET") return leadDetail(ctx, id);
    if (m === "POST") {
      if (action === "estado") return leadStatus(ctx, id);
      if (action === "seguimento") return leadFollowUp(ctx, id);
      if (action === "interacao") return leadInteraction(ctx, id);
      if (action === "tarefa") return leadTask(ctx, id);
      if (action === "anonimizar") return leadAnonymize(ctx, id);
      if (action === "retirar-marketing") return leadWithdrawMarketing(ctx, id);
    }
    if (action === "dados.json" && m === "GET") return leadExportJson(ctx, id);
  }
  if ((r = path.match(/^\/admin\/tarefas\/(\d+)\/concluir$/)) && m === "POST") return taskDone(ctx, Number(r[1]));
  if ((r = path.match(/^\/admin\/aulas\/(\d+)$/)) && m === "POST") return bookingStatus(ctx, Number(r[1]));
  if (path === "/admin/contactos") return contactsList(ctx);
  if ((r = path.match(/^\/admin\/contactos\/(\d+)$/)) && m === "POST") return contactAction(ctx, Number(r[1]));
  if (path === "/admin/media" && m === "POST") return mediaUpload(ctx);
  if (path === "/admin/conteudos") return m === "POST" ? contentSave(ctx) : contentPage(ctx);
  if (path === "/admin/configuracoes") return m === "POST" ? settingsSave(ctx) : settingsPage(ctx);
  if (path === "/admin/utilizadores") return usersPage(ctx);
  if (path === "/admin/novo-dispositivo" && m === "POST") {
    const f = await readForm(req);
    checkCsrf(req, url, user, f);
    return redirect(`/admin/convite/${await createInvite(env, user.id, user.id, 1)}`);
  }
  if (path === "/admin/utilizadores/novo" && m === "POST") return userCreate(ctx);
  if ((r = path.match(/^\/admin\/utilizadores\/(\d+)$/)) && m === "POST") return userUpdate(ctx, Number(r[1]));
  if ((r = path.match(/^\/admin\/utilizadores\/(\d+)\/convite$/)) && m === "POST") return userInvite(ctx, Number(r[1]));
  if (path === "/admin/rgpd") return gdprPage(ctx);
  if (path === "/admin/rgpd/novo" && m === "POST") return gdprCreate(ctx);
  if ((r = path.match(/^\/admin\/rgpd\/(\d+)$/)) && m === "POST") return gdprClose(ctx, Number(r[1]));
  if (path === "/admin/auditoria") return auditPage(ctx);
  if ((r = path.match(/^\/admin\/([a-z]+)(?:\/(novo|\d+))?(?:\/(remover))?$/)) && DEFS[r[1]]) {
    const d = DEFS[r[1]];
    const id = r[2] && r[2] !== "novo" ? Number(r[2]) : null;
    if (!r[2]) return crudList(ctx, d);
    if (r[3] === "remover" && id && m === "POST") return crudRemove(ctx, d, id);
    if (m === "POST") return crudSave(ctx, d, id);
    return crudForm(ctx, d, id);
  }
  throw new HttpError(404, "P\xE1gina n\xE3o encontrada.");
}
__name(handleAdmin, "handleAdmin");

// src/site/media.ts
var CLASS_VIDEOS = {
  bike: { label: "Bike" },
  "treino-funcional": { label: "Treino Funcional" },
  hibrido: { label: "H\xEDbrido" },
  step: { label: "Step" },
  zumba: { label: "Zumba" },
  trx: { label: "TRX" },
  hiit: { label: "HIIT" },
  gap: { label: "GAP" },
  burn: { label: "Burn" },
  "gluteo-abs": { label: "Gl\xFAteo & ABS" },
  "abs-bracos": { label: "ABS & Bra\xE7os" }
};
var VIDEO_V = "2";
var videoSrc = /* @__PURE__ */ __name((slug) => `/video/${slug}.mp4?v=${VIDEO_V}`, "videoSrc");
var posterSrc = /* @__PURE__ */ __name((slug) => `/video/${slug}-poster.webp?v=${VIDEO_V}`, "posterSrc");
var MONTAGE = { src: `/video/montagem.mp4?v=${VIDEO_V}`, poster: `/video/montagem-poster.webp?v=${VIDEO_V}` };
function playButton(slug, cls = "play-btn") {
  const v = CLASS_VIDEOS[slug];
  if (!v) return "";
  return html`<button type="button" class="${cls}" data-video="${videoSrc(slug)}" data-poster="${posterSrc(slug)}" data-title="Aula de ${v.label}" aria-label="Ver vídeo da aula de ${v.label}">${icon("play")}<span>Ver vídeo</span></button>`;
}
__name(playButton, "playButton");
function videoStrip(slugs) {
  return html`<ul class="video-strip" aria-label="Vídeos das aulas">${slugs.filter((s) => CLASS_VIDEOS[s]).map((s) => html`<li>
    <button type="button" class="video-tile" data-video="${videoSrc(s)}" data-poster="${posterSrc(s)}" data-title="Aula de ${CLASS_VIDEOS[s].label}" aria-label="Ver vídeo da aula de ${CLASS_VIDEOS[s].label}">
      <img src="${posterSrc(s)}" alt="" width="480" height="853" loading="lazy" decoding="async"><span class="vt-play">${icon("play")}</span><span class="vt-label">${CLASS_VIDEOS[s].label}</span>
    </button></li>`)}</ul>`;
}
__name(videoStrip, "videoStrip");
var videoDialog = /* @__PURE__ */ __name(() => html`<dialog class="video-dlg" id="video-dlg" aria-labelledby="video-dlg-t">
  <div class="video-dlg-box"><div class="video-dlg-head"><h2 id="video-dlg-t" class="video-dlg-title">Vídeo</h2>
  <button type="button" class="video-dlg-close" data-close aria-label="Fechar vídeo">${icon("x")}</button></div>
  <video controls playsinline preload="none" width="720" height="1280"></video>
  <p class="video-dlg-note">Excerto real de uma aula no estúdio. Sem som.</p></div>
</dialog>`, "videoDialog");

// src/lib/pricing.ts
var MONTHS = ["janeiro", "fevereiro", "mar\xE7o", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
function longDate(day) {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
}
__name(longDate, "longDate");
function dayBefore(day) {
  const d = /* @__PURE__ */ new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
__name(dayBefore, "dayBefore");
function planPrice(p, today = lisbonParts().day) {
  const scheduled = p.next_price_cents !== null && p.next_price_cents !== void 0 && /^\d{4}-\d{2}-\d{2}$/.test(p.next_price_from || "");
  if (scheduled && today >= p.next_price_from) return { current: p.next_price_cents, future: null, futureFrom: null, diff: null };
  if (scheduled) return { current: p.price_cents, future: p.next_price_cents, futureFrom: p.next_price_from, diff: p.next_price_cents - p.price_cents };
  return { current: p.price_cents, future: null, futureFrom: null, diff: null };
}
__name(planPrice, "planPrice");
function priceCampaign(plans2, settings, today = lisbonParts().day) {
  if (settings.price_campaign === "0") return null;
  const dates = plans2.map((p) => planPrice(p, today)).filter((x) => x.future !== null && x.futureFrom).map((x) => x.futureFrom).sort();
  if (!dates.length) return null;
  const changeFrom = dates[0];
  const lastDay = dayBefore(changeFrom);
  return { changeFrom, lastDay, changeLabel: longDate(changeFrom), lastDayLabel: longDate(lastDay), deadlineIso: lisbonLocalToIso(`${changeFrom}T00:00`) || `${changeFrom}T00:00:00Z` };
}
__name(priceCampaign, "priceCampaign");

// src/site/layout.ts
var NAV2 = [
  ["/", "In\xEDcio"],
  ["/aulas-de-grupo", "Aulas de Grupo"],
  ["/treino-personalizado", "Treino Personalizado"],
  ["/nutricao", "Nutri\xE7\xE3o"],
  ["/horarios", "Hor\xE1rios"],
  ["/planos", "Planos"],
  ["/sobre-nos", "Sobre N\xF3s"],
  ["/contactos", "Contactos"]
];
var ICONS = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.8 2.8 2.5 3 5.2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  check: '<path d="M4.5 12.5l4.5 4.5L19.5 7"/>',
  pulse: '<path d="M3 12h4l2.5-6 5 12 2.5-6H21"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  unlock: '<rect x="4" y="10.5" width="16" height="10" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 7.6-1.7"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  car: '<path d="M5 16.5V12l2-5h10l2 5v4.5M3.5 16.5h17M7 19.5v-3M17 19.5v-3"/><circle cx="8" cy="13.5" r=".6"/><circle cx="16" cy="13.5" r=".6"/>',
  phone: '<path d="M6.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16.5 16.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  leaf: '<path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15"/><path d="M5 19l7-7"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/>'
};
var icon = /* @__PURE__ */ __name((name, cls = "ic") => raw(`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`), "icon");
var WA_PATH = '<path fill="currentColor" d="M16 3.2A12.7 12.7 0 0 0 5.1 22.3L3.3 28.8l6.7-1.8A12.8 12.8 0 1 0 16 3.2Zm0 23.3a10.5 10.5 0 0 1-5.4-1.5l-.4-.2-4 1 1.1-3.9-.3-.4A10.6 10.6 0 1 1 16 26.5Zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.6 8.6 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.4 14.4 0 0 0 5.5 4.9c2 .9 2.8.9 3.9.8a3.2 3.2 0 0 0 2.1-1.5 2.6 2.6 0 0 0 .2-1.5c-.1-.1-.3-.2-.6-.3Z"/>';
var waIcon = /* @__PURE__ */ __name((cls = "ic") => raw(`<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true">${WA_PATH}</svg>`), "waIcon");
var waLink = /* @__PURE__ */ __name((number, msg) => `https://wa.me/${(number || "").replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`, "waLink");
var mediaUrl = /* @__PURE__ */ __name((id) => id ? `/media/${id}?v=2` : "", "mediaUrl");
function gymJsonLd(ctx) {
  const s = ctx.site.settings;
  let hours = [];
  try {
    const oh = JSON.parse(s.opening_hours || "[]");
    for (const g of oh) {
      const days = /segunda a sexta/i.test(g.days) ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] : /s[áa]bado/i.test(g.days) ? ["Saturday", "Sunday"] : [];
      for (const p of g.periods || []) {
        const [o, c] = String(p).split(/[–-]/).map((x) => x.trim());
        if (days.length && o && c) hours.push({ "@type": "OpeningHoursSpecification", dayOfWeek: days, opens: o, closes: c });
      }
    }
  } catch {
    hours = [];
  }
  return {
    "@context": "https://schema.org",
    "@type": "ExerciseGym",
    "@id": `${ctx.base}/#estudio`,
    name: s.studio_name,
    description: s.seo_description,
    url: `${ctx.base}/`,
    telephone: s.phone ? `+351${s.phone.replace(/\D/g, "")}` : void 0,
    email: s.email || void 0,
    image: s.og_image_id ? `${ctx.base}/media/${s.og_image_id}` : void 0,
    address: { "@type": "PostalAddress", streetAddress: s.address_line, postalCode: s.postal_code, addressLocality: s.city, addressRegion: s.region, addressCountry: "PT" },
    geo: s.lat ? { "@type": "GeoCoordinates", latitude: Number(s.lat), longitude: Number(s.lng) } : void 0,
    openingHoursSpecification: hours,
    sameAs: [s.instagram, s.facebook, s.youtube].filter(Boolean),
    areaServed: { "@type": "City", name: "Rio Maior" }
  };
}
__name(gymJsonLd, "gymJsonLd");
function logo(ctx) {
  const s = ctx.site.settings;
  if (s.logo_id) return html`<img src="${mediaUrl(s.logo_id)}&w=640" alt="${s.studio_name} — FGS Fit Group Studio" class="logo-img" width="121" height="46">`;
  return html`<span class="wordmark"><b>Fit</b>Group<i>Studio</i></span>`;
}
__name(logo, "logo");
var _a2;
function layout(ctx, o) {
  const s = ctx.site.settings;
  const title = o.title === s.seo_title ? o.title : `${o.title} | ${s.studio_name} Rio Maior`;
  const desc = o.description || s.seo_description;
  const canonical = `${ctx.base}${o.path}`;
  const og = o.ogImage || (s.og_image_id ? `${ctx.base}/media/${s.og_image_id}` : `${ctx.base}/og-default.png`);
  const wa2 = waLink(s.whatsapp, o.waMsg || s.whatsapp_default_msg);
  const camp = ctx.site.activeCampaign;
  const brand = /^#[0-9a-f]{6}$/i.test(s.brand_color || "") ? s.brand_color : "#faca19";
  const ld = [gymJsonLd(ctx), ...o.jsonLd || []];
  const current = /* @__PURE__ */ __name((href) => o.path === href || href !== "/" && o.path.startsWith(href + "/") ? raw(' aria-current="page"') : "", "current");
  const pc = priceCampaign(ctx.site.plans, s);
  const promo = lisbonParts().day <= "2027-01-30" ? html`<aside class="promo-bar" aria-label="Promoção de janeiro"><p><span class="dot" aria-hidden="true"></span>Promoção de janeiro${lisbonParts().day < "2026-12-27" ? ", a partir de 27 de dezembro" : ""}: inscrição e seguro por 25€, janeiro e fevereiro sem mensalidade. <a href="/promocao-janeiro">Ver a promoção</a></p></aside>` : pc ? html`<aside class="promo-bar" aria-label="Aviso sobre preços"><p><span class="dot" aria-hidden="true"></span>Os preços mudam a ${pc.changeLabel}. Inscreve-te até ${pc.lastDayLabel} e garante o valor atual. <a href="/planos#comparacao">Ver planos</a></p></aside>` : camp ? html`<aside class="promo-bar" aria-label="Campanha"><p><span class="dot" aria-hidden="true"></span>${camp.banner_text} <a href="/planos?utm_campaign=${encodeURIComponent(camp.code)}">Saber mais</a></p></aside>` : "";
  return html(_a2 || (_a2 = __template(['<!doctype html>\n<html lang="pt-PT">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>', '</title>\n<meta name="description" content="', '">\n<link rel="canonical" href="', '">\n', "\n", '\n<meta property="og:type" content="website">\n<meta property="og:locale" content="pt_PT">\n<meta property="og:site_name" content="', '">\n<meta property="og:title" content="', '">\n<meta property="og:description" content="', '">\n<meta property="og:url" content="', '">\n<meta property="og:image" content="', '">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="theme-color" content="#0b0b0b">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" sizes="64x64"><link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="stylesheet" href="/css/site.css?v=7">\n<style>:root{--accent:', '}</style>\n<script type="application/ld+json">', '<\/script>\n</head>\n<body class="', "", '">\n<a class="skip" href="#conteudo">Saltar para o conte\xFAdo</a>\n', '\n<header class="site-header">\n  <div class="wrap header-row">\n    <a href="/" class="brand" aria-label="', ' \u2014 p\xE1gina inicial">', '</a>\n    <nav class="main-nav" aria-label="Principal">\n      <details class="nav-toggle">\n        <summary aria-label="Abrir menu"><span></span><span></span><span></span></summary>\n        <ul>\n          ', '\n          <li class="nav-cta-mobile"><a class="btn btn-accent btn-block" href="/aula-experimental">Marcar aula experimental</a></li>\n          ', '\n          <li class="nav-cta-mobile"><a class="btn btn-ghost btn-block" href="', '" rel="noopener" target="_blank">', " Falar no WhatsApp</a></li>\n        </ul>\n      </details>\n    </nav>\n    ", '\n    <a class="btn btn-accent header-cta" href="/aula-experimental"><span class="long">Marcar aula experimental</span><span class="short">Aula experimental</span></a>\n  </div>\n</header>\n<main id="conteudo">\n', '\n</main>\n<footer class="site-footer">\n  <div class="wrap footer-grid">\n    <div class="footer-col-brand">\n      <p class="footer-brand">', '</p>\n      <p class="footer-tag">Treina acompanhado. Evolui ao teu ritmo.</p>\n      <p class="footer-about">Est\xFAdio de aulas de grupo, treino personalizado e acompanhamento nutricional no Pavilh\xE3o Multiusos de Rio Maior. N\xE3o \xE9 um gin\xE1sio tradicional: aqui ningu\xE9m treina sozinho.</p>\n      <p class="footer-social">\n        ', "\n        ", "\n        ", '\n      </p>\n    </div>\n    <div>\n      <h2 class="footer-h">Explorar</h2>\n      <ul class="footer-links">', '<li><a href="/perguntas-frequentes">Perguntas frequentes</a></li></ul>\n    </div>\n    <div>\n      <h2 class="footer-h">Contactos</h2>\n      <ul class="footer-links">\n        ', "\n        ", "\n        ", '\n        <li><a href="', '" rel="noopener" target="_blank">WhatsApp</a></li>\n      </ul>\n      <h2 class="footer-h">Onde estamos</h2>\n      <address>', "<br>", " ", '</address>\n      <p><a href="/contactos#mapa">Ver no mapa</a></p>\n    </div>\n    <div>\n      <h2 class="footer-h">Hor\xE1rio</h2>\n      ', '\n      <h2 class="footer-h">S\xF3cios</h2>\n      <ul class="footer-links">\n        ', "\n        <li>", '</li>\n      </ul>\n      <a class="btn btn-accent" href="/aula-experimental">Marcar aula experimental</a>\n    </div>\n  </div>\n  <div class="wrap footer-legal">\n    <p>\xA9 ', " ", ' \xB7 Rio Maior</p>\n    <ul>\n      <li><a href="/privacidade">Privacidade</a></li>\n      <li><a href="/cookies">Cookies</a></li>\n      <li><a href="/tratamento-de-dados">Tratamento de dados</a></li>\n      <li><a href="/termos">Termos</a></li>\n      <li><a href="https://www.livroreclamacoes.pt" rel="noopener" target="_blank">Livro de Reclama\xE7\xF5es</a></li>\n    </ul>\n  </div>\n</footer>\n<aside aria-label="Contacto r\xE1pido"><a class="wa-float" href="', '" rel="noopener" target="_blank" aria-label="Falar connosco no WhatsApp">', "</a></aside>\n", '\n<script src="/js/site.js?v=6" defer><\/script>\n</body>\n</html>'])), title, desc, canonical, o.noindex ? raw('<meta name="robots" content="noindex">') : "", s.google_site_verification ? html`<meta name="google-site-verification" content="${s.google_site_verification}">` : "", s.studio_name, title, desc, canonical, og, raw(brand), raw(JSON.stringify(ld).replace(/</g, "\\u003c")), o.bodyClass || "", pc ? " has-promo" : "", promo, s.studio_name, logo(ctx), NAV2.map(([href, label]) => html`<li><a href="${href}"${current(href)}>${label}</a></li>`), s.nutrition_app_url ? html`<li class="nav-member"><a href="${s.nutrition_app_url}" rel="noopener" target="_blank">Plataforma Nutrition · sócios ↗</a></li>` : "", wa2, waIcon(), s.nutrition_app_url ? html`<a class="header-member" href="${s.nutrition_app_url}" rel="noopener" target="_blank">Área de sócios</a>` : "", o.body, logo(ctx), s.instagram ? html`<a href="${s.instagram}" rel="noopener" target="_blank">Instagram</a>` : "", s.facebook ? html`<a href="${s.facebook}" rel="noopener" target="_blank">Facebook</a>` : "", s.youtube ? html`<a href="${s.youtube}" rel="noopener" target="_blank">YouTube</a>` : "", NAV2.slice(1).map(([href, label]) => html`<li><a href="${href}">${label}</a></li>`), s.mobile ? html`<li><a href="tel:+351${s.mobile.replace(/\D/g, "")}">${s.mobile}</a></li>` : "", s.phone ? html`<li><a href="tel:+351${s.phone.replace(/\D/g, "")}">${s.phone}</a></li>` : "", s.email ? html`<li><a href="mailto:${s.email}">${s.email}</a></li>` : "", wa2, s.address_line, s.postal_code, s.city, openingHours(ctx), s.nutrition_app_url ? html`<li><a href="${s.nutrition_app_url}" rel="noopener" target="_blank">FitGroupStudio Nutrition ↗</a></li>` : "", s.regybox_url ? html`<a href="${s.regybox_url}" rel="noopener" target="_blank">Reservar aulas na Regybox ↗</a>` : html`<span>Reservas de aulas na app Regybox</span>`, (/* @__PURE__ */ new Date()).getFullYear(), s.studio_name, wa2, waIcon(), videoDialog());
}
__name(layout, "layout");
function openingHours(ctx) {
  let oh = [];
  try {
    oh = JSON.parse(ctx.site.settings.opening_hours || "[]");
  } catch {
    oh = [];
  }
  return html`<dl class="hours">${oh.map((g) => html`<dt>${g.days}</dt><dd>${(g.periods || []).join(" \xB7 ")}</dd>`)}</dl>`;
}
__name(openingHours, "openingHours");
function attributionFields(url, sourcePage) {
  const g = /* @__PURE__ */ __name((k) => (url.searchParams.get(k) || "").slice(0, 120), "g");
  return html`<input type="hidden" name="utm_source" value="${g("utm_source")}">
<input type="hidden" name="utm_medium" value="${g("utm_medium")}">
<input type="hidden" name="utm_campaign" value="${g("utm_campaign")}">
<input type="hidden" name="o" value="${g("o")}">
<input type="hidden" name="lp" value="${g("lp")}">
<input type="hidden" name="source_page" value="${(g("from") || sourcePage).slice(0, 200)}">
<input type="hidden" name="_t" value="${Date.now()}">
<div class="hp" aria-hidden="true"><label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>`;
}
__name(attributionFields, "attributionFields");
var _b2;
function turnstile(ctx) {
  if (!ctx.env.TURNSTILE_SITE_KEY) return "";
  return html(_b2 || (_b2 = __template(['<div class="cf-turnstile" data-sitekey="', '" data-language="pt-PT"></div><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer><\/script>'])), ctx.env.TURNSTILE_SITE_KEY);
}
__name(turnstile, "turnstile");
var intensityBar = /* @__PURE__ */ __name((n) => html`<span class="intensity" role="img" aria-label="Intensidade ${n} de 5">${[1, 2, 3, 4, 5].map((i) => html`<i class="${i <= n ? "on" : ""}"></i>`)}</span>`, "intensityBar");
function pageHead(kicker, title, lead, photoId) {
  return html`<section class="page-head${photoId ? " has-img" : ""}">${photoId ? html`<img class="page-head-img" src="${mediaUrl(photoId)}" alt="" fetchpriority="high">` : ""}<div class="wrap"><p class="kicker">${kicker}</p><h1>${title}</h1>${lead ? html`<p class="lead">${lead}</p>` : ""}</div></section>`;
}
__name(pageHead, "pageHead");

// src/site/forms.ts
var err = /* @__PURE__ */ __name((e, k) => e[k] ? html`<p class="field-error" id="e-${k}">${e[k]}</p>` : "", "err");
var inv = /* @__PURE__ */ __name((e, k) => e[k] ? raw(` aria-invalid="true" aria-describedby="e-${k}"`) : "", "inv");
var sel2 = /* @__PURE__ */ __name((a, b) => a === b ? raw(" selected") : "", "sel");
function consentBlock(ctx, f, e) {
  return html`<fieldset class="consent">
  <legend class="sr-only">Proteção de dados</legend>
  <label class="check"><input type="checkbox" name="consent_info" value="1" required ${f?.get("consent_info") ? raw("checked") : ""}${inv(e, "consent_info")}>
    <span>Li a <a href="/tratamento-de-dados" target="_blank">informação sobre o tratamento dos meus dados</a> e aceito ser contactado para responder a este pedido. *</span></label>
  ${err(e, "consent_info")}
  <label class="check"><input type="checkbox" name="consent_marketing" value="1" ${f?.get("consent_marketing") ? raw("checked") : ""}>
    <span>Quero receber novidades e campanhas do FitGroupStudio (opcional — podes retirar o consentimento quando quiseres).</span></label>
</fieldset>`;
}
__name(consentBlock, "consentBlock");
var CONSENT_INFO_TEXT = "Li a informa\xE7\xE3o sobre o tratamento dos meus dados e aceito ser contactado para responder a este pedido.";
var CONSENT_MKT_TEXT = "Quero receber novidades e campanhas do FitGroupStudio (opcional).";
function contactFields(f, e, emailOptional = true) {
  const v = /* @__PURE__ */ __name((k) => f?.get(k) || "", "v");
  return html`
<div class="field"><label for="name">Nome completo *</label><input id="name" name="name" autocomplete="name" required maxlength="120" value="${v("name")}"${inv(e, "name")}>${err(e, "name")}</div>
<div class="field-row">
  <div class="field"><label for="phone">Telemóvel *</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" placeholder="9xx xxx xxx" value="${v("phone")}"${inv(e, "phone")}>${err(e, "phone")}</div>
  <div class="field"><label for="email">Email${emailOptional ? html` <span class="opt">(opcional)</span>` : " *"}</label><input id="email" name="email" type="email" autocomplete="email" maxlength="200" value="${v("email")}"${emailOptional ? "" : raw(" required")}${inv(e, "email")}>${err(e, "email")}</div>
</div>`;
}
__name(contactFields, "contactFields");
async function trialForm(ctx, f = null, e = {}, status = 200) {
  const types = await all(ctx.env, "SELECT id, slug, name FROM class_types WHERE active = 1 AND archived = 0 ORDER BY name");
  const pre = f?.get("modalidade") ?? ctx.url.searchParams.get("modalidade") ?? "";
  const v = /* @__PURE__ */ __name((k) => f?.get(k) || "", "v");
  const s = ctx.site.settings;
  const body = html`${pageHead("Aula experimental", "O primeiro passo \xE9 mais simples do que pensas.", "Diz-nos o teu objetivo e quando te d\xE1 jeito treinar. A nossa equipa confirma contigo a disponibilidade e combina a aula.")}
<section class="section section-tight"><div class="wrap form-layout">
  <form class="form card" method="post" action="/aula-experimental" novalidate>
    ${Object.keys(e).length ? html`<div class="form-alert" role="alert"><strong>${e._form || "Falta corrigir alguns campos."}</strong>${e._form ? "" : " Rev\xEA os campos assinalados."}</div>` : ""}
    ${contactFields(f, e)}
    <div class="field-row">
      <div class="field"><label for="modalidade">Modalidade pretendida *</label><select id="modalidade" name="modalidade" required${inv(e, "modalidade")}><option value="">Escolher…</option><option value="nao-sei"${sel2(pre, "nao-sei")}>Ainda não sei — quero uma sugestão</option>${types.map((t) => html`<option value="${t.slug}"${sel2(pre, t.slug)}>${t.name}</option>`)}</select>${err(e, "modalidade")}</div>
      <div class="field"><label for="goal">Objetivo *</label><select id="goal" name="goal" required${inv(e, "goal")}><option value="">Escolher…</option>${Object.entries(GOALS).map(([k, l]) => html`<option value="${k}"${sel2(v("goal"), k)}>${l}</option>`)}</select>${err(e, "goal")}</div>
    </div>
    <div class="field-row">
      <div class="field"><label for="preferred_day">Dia preferencial *</label><select id="preferred_day" name="preferred_day" required${inv(e, "preferred_day")}><option value="">Escolher…</option>${Object.entries(PREFERRED_DAY).map(([k, l]) => html`<option value="${k}"${sel2(v("preferred_day"), k)}>${l}</option>`)}</select>${err(e, "preferred_day")}</div>
      <div class="field"><label for="preferred_time">Período preferencial *</label><select id="preferred_time" name="preferred_time" required${inv(e, "preferred_time")}><option value="">Escolher…</option>${Object.entries(PREFERRED_TIME).map(([k, l]) => html`<option value="${k}"${sel2(v("preferred_time"), k)}>${l}</option>`)}</select>${err(e, "preferred_time")}</div>
    </div>
    <div class="field"><label for="experience">Experiência de treino <span class="opt">(opcional)</span></label><select id="experience" name="experience"><option value="">Prefiro não dizer</option>${Object.entries(EXPERIENCE).map(([k, l]) => html`<option value="${k}"${sel2(v("experience"), k)}>${l}</option>`)}</select></div>
    <div class="field"><label for="message">Observações <span class="opt">(opcional)</span></label><textarea id="message" name="message" rows="3" maxlength="1000" placeholder="Ex.: prefiro ser contactado depois das 18h">${v("message")}</textarea>
      <p class="hint">Não incluas informação de saúde. Se for relevante, fala connosco pessoalmente.</p></div>
    ${consentBlock(ctx, f, e)}
    ${attributionFields(ctx.url, f?.get("source_page") || "/aula-experimental")}
    ${turnstile(ctx)}
    <button class="btn btn-accent btn-lg btn-block" type="submit">Pedir aula experimental</button>
    <p class="small">Este pedido ainda não é uma marcação confirmada: a nossa equipa vai confirmar contigo a disponibilidade, o dia e a hora.</p>
  </form>
  <aside class="form-aside">
    <h2 class="h-md">Como funciona</h2>
    <ol class="steps"><li><strong>Envias o pedido</strong><span>Leva menos de um minuto.</span></li><li><strong>Ligamos-te ou enviamos mensagem</strong><span>Para combinar dia, hora e modalidade.</span></li><li><strong>Vens treinar</strong><span>Roupa confortável, água e toalha. O resto é connosco.</span></li></ol>
    <p>Preferes falar já?</p>
    <a class="btn btn-ghost-dark" href="${waLink(s.whatsapp, "Ol\xE1! Gostava de marcar uma aula experimental.")}" rel="noopener" target="_blank">Marcar pelo WhatsApp</a>
  </aside>
</div></section>`;
  const res = layout(ctx, { title: "Marcar aula experimental", description: "Pede a tua aula experimental no FitGroupStudio, em Rio Maior. Escolhe a modalidade e o hor\xE1rio que preferes.", path: "/aula-experimental", body, waMsg: "Ol\xE1! Gostava de marcar uma aula experimental." });
  return page(res, { status });
}
__name(trialForm, "trialForm");
async function attribution(ctx, f) {
  const utm_source = str(f, "utm_source", 100) || null;
  const utm_medium = str(f, "utm_medium", 100) || null;
  const utm_campaign = str(f, "utm_campaign", 100) || null;
  let ref = str(f, "o", 120).toLowerCase().replace(/^www\./, "");
  if (ref === ctx.url.hostname) ref = "";
  const campaign = utm_campaign ? await first(ctx.env, "SELECT id FROM campaigns WHERE code = ?", utm_campaign) : null;
  const clean = /* @__PURE__ */ __name((p) => p.startsWith("/") ? p.split("?")[0].slice(0, 200) : null, "clean");
  return {
    channel: detectChannel(utm_source || "", ref),
    landing_page: clean(str(f, "lp", 200)),
    source_page: clean(str(f, "source_page", 200)),
    referrer_host: ref || null,
    utm_source,
    utm_medium,
    utm_campaign,
    campaign_id: campaign?.id ?? null
  };
}
__name(attribution, "attribution");
function validateContact(f, e, emailRequired = false) {
  const name = str(f, "name", 120);
  if (name.length < 2) e.name = "Indica o teu nome.";
  const phone = normalizePhone(str(f, "phone", 30));
  if (!phone) e.phone = "Indica um n\xFAmero de telem\xF3vel v\xE1lido (ex.: 912 345 678).";
  const email = str(f, "email", 200).toLowerCase();
  if (email && !isEmail(email)) e.email = "O email n\xE3o parece v\xE1lido.";
  if (emailRequired && !email) e.email = "Indica o teu email.";
  if (f.get("consent_info") !== "1") e.consent_info = "Precisamos da tua confirma\xE7\xE3o para podermos responder ao pedido.";
  return { name, phone, email: email || null };
}
__name(validateContact, "validateContact");
async function recordConsents(ctx, type, id, f, sourcePage) {
  const v = ctx.site.settings.policy_version || "v1";
  const stmts = [
    ctx.env.DB.prepare("INSERT INTO consent_records (subject_type, subject_id, purpose, granted, policy_version, text_shown, source_page) VALUES (?, ?, 'tratamento_pedido', 1, ?, ?, ?)").bind(type, id, v, CONSENT_INFO_TEXT, sourcePage),
    ctx.env.DB.prepare("INSERT INTO consent_records (subject_type, subject_id, purpose, granted, policy_version, text_shown, source_page) VALUES (?, ?, 'marketing', ?, ?, ?, ?)").bind(type, id, f.get("consent_marketing") === "1" ? 1 : 0, v, CONSENT_MKT_TEXT, sourcePage)
  ];
  return stmts;
}
__name(recordConsents, "recordConsents");
async function upsertLead(ctx, data, attr, f, note) {
  const env = ctx.env;
  const existing = await first(
    env,
    "SELECT id, status FROM leads WHERE phone = ? AND anonymized_at IS NULL AND status NOT IN ('convertido','nao_convertido') ORDER BY created_at DESC LIMIT 1",
    data.phone
  );
  const stmts = [];
  let id;
  if (existing) {
    id = existing.id;
    stmts.push(env.DB.prepare(
      `UPDATE leads SET email = COALESCE(?, email), goal = COALESCE(?, goal), experience = COALESCE(?, experience), class_type_id = COALESCE(?, class_type_id),
       preferred_time = COALESCE(?, preferred_time), preferred_day = COALESCE(?, preferred_day), plan_id = COALESCE(?, plan_id), service_id = COALESCE(?, service_id),
       marketing_consent = MAX(marketing_consent, ?), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`
    ).bind(data.email, data.goal ?? null, data.experience ?? null, data.class_type_id ?? null, data.preferred_time ?? null, data.preferred_day ?? null, data.plan_id ?? null, data.service_id ?? null, f.get("consent_marketing") === "1" ? 1 : 0, id));
    stmts.push(env.DB.prepare("INSERT INTO lead_interactions (lead_id, type, notes) VALUES (?, 'nota', ?)").bind(id, `Novo pedido pelo site \u2014 ${note}${data.message ? `: ${data.message}` : ""}`));
  } else {
    id = crypto.randomUUID();
    stmts.push(env.DB.prepare(
      `INSERT INTO leads (id, name, phone, email, goal, experience, class_type_id, preferred_time, preferred_day, message, form, plan_id, service_id, channel, landing_page, source_page,
        referrer_host, utm_source, utm_medium, utm_campaign, campaign_id, marketing_consent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id,
      data.name,
      data.phone,
      data.email,
      data.goal ?? null,
      data.experience ?? null,
      data.class_type_id ?? null,
      data.preferred_time ?? null,
      data.preferred_day ?? null,
      data.message ?? null,
      data.form,
      data.plan_id ?? null,
      data.service_id ?? null,
      attr.channel,
      attr.landing_page,
      attr.source_page,
      attr.referrer_host,
      attr.utm_source,
      attr.utm_medium,
      attr.utm_campaign,
      attr.campaign_id,
      f.get("consent_marketing") === "1" ? 1 : 0
    ));
    stmts.push(env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status) VALUES (?, NULL, 'novo')").bind(id));
  }
  stmts.push(...await recordConsents(ctx, "lead", id, f, attr.source_page));
  if (!existing) stmts.push(taskStmt(ctx.env, id, AUTO.novo, inHours(24)));
  return { id, stmts, reused: !!existing };
}
__name(upsertLead, "upsertLead");
async function submitTrial(ctx) {
  const f = await readForm(ctx.req);
  try {
    await guardPublicForm(ctx.req, ctx.env, f, "trial");
  } catch (x) {
    if (x instanceof HttpError && x.status === 400 && !f.get("website")) return trialForm(ctx, f, { _form: x.message }, 422);
    throw x;
  }
  const e = {};
  const c = validateContact(f, e);
  const goal = str(f, "goal", 30), experience = str(f, "experience", 30), pt = str(f, "preferred_time", 30), mod = str(f, "modalidade", 60);
  if (!GOALS[goal]) e.goal = "Escolhe o teu objetivo.";
  if (experience && !EXPERIENCE[experience]) e.experience = "Escolhe uma op\xE7\xE3o da lista.";
  if (!PREFERRED_TIME[pt]) e.preferred_time = "Escolhe o per\xEDodo preferencial.";
  const day = str(f, "preferred_day", 10);
  if (!PREFERRED_DAY[day]) e.preferred_day = "Escolhe o dia preferencial.";
  let classType = null;
  if (mod && mod !== "nao-sei") {
    classType = await first(ctx.env, "SELECT id, name FROM class_types WHERE slug = ? AND active = 1 AND archived = 0", mod);
    if (!classType) e.modalidade = "Escolhe uma modalidade da lista.";
  } else if (!mod) e.modalidade = 'Escolhe uma modalidade (ou "Ainda n\xE3o sei").';
  if (Object.keys(e).length) return trialForm(ctx, f, e, 422);
  const attr = await attribution(ctx, f);
  const message = str(f, "message", 1e3) || null;
  const dayNote = `dia preferencial: ${PREFERRED_DAY[day]}`;
  const { id, stmts, reused } = await upsertLead(ctx, { ...c, goal, experience: experience || null, preferred_time: pt, preferred_day: day, class_type_id: classType?.id ?? null, message: message ? `${message} (${dayNote})` : null, form: "aula_experimental" }, attr, f, `aula experimental, ${dayNote}`);
  const dup = reused ? await first(ctx.env, "SELECT id FROM booking_requests WHERE lead_id = ? AND status = 'pedido' AND created_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 minutes') LIMIT 1", id) : null;
  if (dup) return redirect("/obrigado?pedido=aula");
  stmts.push(ctx.env.DB.prepare("INSERT INTO booking_requests (lead_id, class_type_id, preferred_time, preferred_day) VALUES (?, ?, ?, ?)").bind(id, classType?.id ?? null, pt, day));
  stmts.push(ctx.env.DB.prepare("INSERT INTO events_daily (day, event, path, count) VALUES (?, 'form_submit', ?, 1) ON CONFLICT(day, event, path) DO UPDATE SET count = count + 1").bind(lisbonParts().day, String(attr.source_page || "/aula-experimental").split("?")[0].replace(/[^a-z0-9\/-]/gi, "").slice(0, 80) || "/"));
  await ctx.env.DB.batch(stmts);
  await notifyAdmin(ctx.env, ctx.base, "Novo pedido de aula experimental no site.");
  await mailLead(ctx, "Novo pedido de aula experimental", c, [["Objetivo", GOALS[goal]], ["Modalidade", classType?.name ?? "Ainda n\xE3o sabe"], ["Experi\xEAncia", EXPERIENCE[experience]], ["Dia preferencial", PREFERRED_DAY[day]], ["Per\xEDodo", PREFERRED_TIME[pt]], ["Mensagem", message]], `/admin/leads/${id}`);
  return redirect("/obrigado?pedido=aula");
}
__name(submitTrial, "submitTrial");
async function interestForm(ctx, kind, f = null, e = {}, status = 200) {
  const env = ctx.env;
  const slug = f?.get("item") || ctx.url.searchParams.get(kind === "adesao" ? "plano" : "servico") || "";
  const plans2 = kind === "adesao" ? await all(env, "SELECT slug, name, price_cents FROM membership_plans WHERE active = 1 ORDER BY sort") : [];
  const services = kind === "servico" ? await all(env, "SELECT slug, name FROM services WHERE active = 1 ORDER BY sort") : [];
  const options = kind === "adesao" ? plans2.map((p) => [p.slug, p.name]) : [...services.map((s) => [s.slug, s.name]), ["acompanhamento-alimentar", "Acompanhamento alimentar (FitGroupStudio Nutrition)"]];
  const chosen = options.find(([s]) => s === slug);
  const v = /* @__PURE__ */ __name((k) => f?.get(k) || "", "v");
  const path = kind === "adesao" ? "/aderir" : "/interesse";
  const title = kind === "adesao" ? "Pedido de ades\xE3o" : "Pedido de informa\xE7\xE3o";
  const body = html`${pageHead(
    kind === "adesao" ? "Ades\xE3o" : "Tenho interesse",
    chosen ? `${title}: ${chosen[1]}` : title,
    kind === "adesao" ? "Sem pagamentos online. Envia o pedido e a nossa equipa contacta-te para concluir a ades\xE3o." : "Deixa o teu contacto e explicamos-te tudo, sem compromisso."
  )}
<section class="section section-tight"><div class="wrap form-layout">
  <form class="form card" method="post" action="${path}" novalidate>
    ${Object.keys(e).length ? html`<div class="form-alert" role="alert"><strong>${e._form || "Falta corrigir alguns campos."}</strong></div>` : ""}
    <div class="field"><label for="item">${kind === "adesao" ? "Plano" : "Servi\xE7o"} *</label><select id="item" name="item" required${inv(e, "item")}><option value="">Escolher…</option>${options.map(([s, n]) => html`<option value="${s}"${sel2(slug, s)}>${n}</option>`)}</select>${err(e, "item")}</div>
    ${contactFields(f, e)}
    <div class="field"><label for="preferred_time">Melhor altura para te contactarmos <span class="opt">(opcional)</span></label><select id="preferred_time" name="preferred_time"><option value="">Indiferente</option>${Object.entries(PREFERRED_TIME).filter(([k]) => k !== "indiferente").map(([k, l]) => html`<option value="${k}"${sel2(v("preferred_time"), k)}>${l}</option>`)}</select></div>
    <div class="field"><label for="message">Mensagem <span class="opt">(opcional)</span></label><textarea id="message" name="message" rows="3" maxlength="1000">${v("message")}</textarea><p class="hint">Não incluas informação de saúde.</p></div>
    ${consentBlock(ctx, f, e)}
    ${attributionFields(ctx.url, f?.get("source_page") || path)}
    ${turnstile(ctx)}
    <button class="btn btn-accent btn-lg btn-block" type="submit">Enviar pedido</button>
  </form>
  <aside class="form-aside"><h2 class="h-md">O que acontece a seguir</h2><p>Uma pessoa da equipa FitGroupStudio contacta-te por telefone ou WhatsApp. Não há pagamentos no site.</p>
  <a class="btn btn-ghost-dark" href="${waLink(ctx.site.settings.whatsapp, chosen ? `Ol\xE1! Tenho interesse em ${chosen[1]}.` : ctx.site.settings.whatsapp_default_msg)}" rel="noopener" target="_blank">Falar no WhatsApp</a></aside>
</div></section>`;
  return page(layout(ctx, { title, path, body, noindex: true }), { status });
}
__name(interestForm, "interestForm");
async function submitInterest(ctx, kind) {
  const f = await readForm(ctx.req);
  try {
    await guardPublicForm(ctx.req, ctx.env, f, kind);
  } catch (x) {
    if (x instanceof HttpError && x.status === 400 && !f.get("website")) return interestForm(ctx, kind, f, { _form: x.message }, 422);
    throw x;
  }
  const e = {};
  const c = validateContact(f, e);
  const item = str(f, "item", 80);
  let plan = null, service = null, label = "";
  if (kind === "adesao") {
    plan = await first(ctx.env, "SELECT id, name FROM membership_plans WHERE slug = ? AND active = 1", item);
    if (!plan) e.item = "Escolhe um plano.";
    else label = `ades\xE3o ao plano ${plan.name}`;
  } else if (item === "acompanhamento-alimentar") label = "acompanhamento alimentar";
  else {
    service = await first(ctx.env, "SELECT id, name FROM services WHERE slug = ? AND active = 1", item);
    if (!service) e.item = "Escolhe um servi\xE7o.";
    else label = service.name;
  }
  const pt = str(f, "preferred_time", 30);
  if (Object.keys(e).length) return interestForm(ctx, kind, f, e, 422);
  const attr = await attribution(ctx, f);
  let message = str(f, "message", 1e3) || null;
  if (item === "acompanhamento-alimentar") message = `[Acompanhamento alimentar] ${message || ""}`.trim();
  const { id, stmts } = await upsertLead(ctx, { ...c, preferred_time: PREFERRED_TIME[pt] ? pt : null, plan_id: plan?.id ?? null, service_id: service?.id ?? null, message, form: kind === "adesao" ? "adesao" : "servico" }, attr, f, label);
  await ctx.env.DB.batch(stmts);
  await notifyAdmin(ctx.env, ctx.base, kind === "adesao" ? "Novo pedido de ades\xE3o no site." : "Novo pedido de informa\xE7\xE3o no site.");
  await mailLead(ctx, kind === "adesao" ? "Novo pedido de ades\xE3o" : "Novo pedido de informa\xE7\xE3o", c, [["Interesse", label], ["Melhor altura para contactar", PREFERRED_TIME[pt]], ["Mensagem", message]], `/admin/leads/${id}`);
  return redirect(`/obrigado?pedido=${kind}`);
}
__name(submitInterest, "submitInterest");
async function contactPage(ctx, f = null, e = {}, status = 200) {
  const s = ctx.site.settings;
  const v = /* @__PURE__ */ __name((k) => f?.get(k) || "", "v");
  const mapsQ = `${s.lat},${s.lng}`;
  const body = html`${pageHead("Contactos", "Fala connosco", "Estamos no Pavilh\xE3o Multiusos de Rio Maior. Escolhe a forma que te der mais jeito.")}
<section class="section section-tight"><div class="wrap form-layout">
  <div>
    <div class="contact-cards">
      <a class="contact-card" href="${waLink(s.whatsapp, s.whatsapp_default_msg)}" rel="noopener" target="_blank"><span>WhatsApp</span><strong>Enviar mensagem</strong></a>
      ${s.mobile ? html`<a class="contact-card" href="tel:+351${s.mobile.replace(/\D/g, "")}"><span>Telemóvel</span><strong>${s.mobile}</strong></a>` : ""}
      ${s.phone ? html`<a class="contact-card" href="tel:+351${s.phone.replace(/\D/g, "")}"><span>Telefone</span><strong>${s.phone}</strong></a>` : ""}
      ${s.email ? html`<a class="contact-card" href="mailto:${s.email}"><span>Email</span><strong>${s.email}</strong></a>` : ""}
    </div>
    <h2 class="h-md" id="mapa">Morada</h2>
    <address class="lead">${s.address_line}<br>${s.postal_code} ${s.city}</address>
    <div class="map" data-map="https://www.google.com/maps?q=${encodeURIComponent(mapsQ)}&z=16&output=embed">
      <p>O mapa é fornecido pela Google e só é carregado se clicares.</p>
      <button type="button" class="btn btn-dark" data-map-load>Mostrar mapa</button>
      <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQ)}" rel="noopener" target="_blank">Abrir no Google Maps</a>
    </div>
    <p class="footer-social">${s.instagram ? html`<a href="${s.instagram}" rel="noopener" target="_blank">Instagram</a>` : ""} ${s.facebook ? html`<a href="${s.facebook}" rel="noopener" target="_blank">Facebook</a>` : ""}</p>
  </div>
  <form class="form card" method="post" action="/contactos" novalidate>
    <h2 class="h-md">Enviar mensagem</h2>
    ${Object.keys(e).length ? html`<div class="form-alert" role="alert"><strong>${e._form || "Falta corrigir alguns campos."}</strong></div>` : ""}
    <div class="field"><label for="c-name">Nome *</label><input id="c-name" name="name" autocomplete="name" required maxlength="120" value="${v("name")}"${inv(e, "name")}>${err(e, "name")}</div>
    <div class="field-row">
      <div class="field"><label for="c-contact">Contacto telefónico *</label><input id="c-contact" name="phone" type="tel" autocomplete="tel" maxlength="20" required value="${v("phone")}"${inv(e, "phone")}>${err(e, "phone")}</div>
      <div class="field"><label for="c-email">Email <span class="opt">(opcional)</span></label><input id="c-email" name="email" type="email" autocomplete="email" maxlength="200" value="${v("email")}"${inv(e, "email")}>${err(e, "email")}</div>
    </div>
    <div class="field"><label for="c-subject">Assunto *</label><input id="c-subject" name="subject" required maxlength="150" value="${v("subject")}"${inv(e, "subject")}>${err(e, "subject")}</div>
    <div class="field"><label for="c-message">Mensagem *</label><textarea id="c-message" name="message" rows="5" required maxlength="2000"${inv(e, "message")}>${v("message")}</textarea>${err(e, "message")}<p class="hint">Não incluas informação de saúde.</p></div>
    ${consentBlock(ctx, f, e)}
    ${attributionFields(ctx.url, "/contactos")}
    ${turnstile(ctx)}
    <button class="btn btn-accent btn-block" type="submit">Enviar mensagem</button>
  </form>
</div></section>`;
  return page(layout(ctx, { title: "Contactos", description: "Contactos do FitGroupStudio em Rio Maior: WhatsApp, telefone, email e morada no Pavilh\xE3o Multiusos.", path: "/contactos", body }), { status });
}
__name(contactPage, "contactPage");
async function mailLead(ctx, title, c, rows, panel) {
  const job = emailLead(ctx.site.settings.lead_webhook_url, { subject: `${title}: ${c.name}`, replyTo: c.email, phone: c.phone, panel: `${ctx.base}${panel}`, rows: [["Nome", c.name], ["Telem\xF3vel", c.phone], ["Email", c.email], ...rows, ["Recebido", (/* @__PURE__ */ new Date()).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })]] });
  if (ctx.wait) ctx.wait(job);
  else await job;
}
__name(mailLead, "mailLead");
async function submitContact(ctx) {
  const f = await readForm(ctx.req);
  try {
    await guardPublicForm(ctx.req, ctx.env, f, "contact");
  } catch (x) {
    if (x instanceof HttpError && x.status === 400 && !f.get("website")) return contactPage(ctx, f, { _form: x.message }, 422);
    throw x;
  }
  const e = {};
  const c = validateContact(f, e);
  const subject = str(f, "subject", 150), message = str(f, "message", 2e3);
  if (subject.length < 2) e.subject = "Indica o assunto.";
  if (message.length < 5) e.message = "Escreve a tua mensagem.";
  if (Object.keys(e).length) return contactPage(ctx, f, e, 422);
  const r = await first(
    ctx.env,
    "INSERT INTO contact_requests (name, contact, email, subject, message, source_page) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
    c.name,
    c.phone,
    c.email,
    subject,
    message,
    "/contactos"
  );
  await ctx.env.DB.batch(await recordConsents(ctx, "contacto", String(r.id), f, "/contactos"));
  await notifyAdmin(ctx.env, ctx.base, "Nova mensagem de contacto no site.");
  await mailLead(ctx, "Nova mensagem de contacto", c, [["Assunto", subject], ["Mensagem", message]], "/admin");
  return redirect("/obrigado?pedido=contacto");
}
__name(submitContact, "submitContact");
function thanks(ctx) {
  const kind = ctx.url.searchParams.get("pedido") || "";
  const s = ctx.site.settings;
  const msgs = {
    aula: ["Pedido enviado com sucesso!", "A nossa equipa vai entrar em contacto contigo para confirmar a disponibilidade, o dia e a hora da tua aula experimental. O envio do formul\xE1rio n\xE3o representa uma reserva confirmada.", "Ol\xE1! Acabei de pedir uma aula experimental no site do FitGroupStudio."],
    adesao: ["Pedido de ades\xE3o recebido!", "A nossa equipa vai contactar-te para concluir a ades\xE3o. N\xE3o \xE9 feito nenhum pagamento no site.", "Ol\xE1! Acabei de enviar um pedido de ades\xE3o no site."],
    servico: ["Pedido recebido!", "Vamos contactar-te em breve com toda a informa\xE7\xE3o.", "Ol\xE1! Acabei de enviar um pedido de informa\xE7\xE3o no site."],
    contacto: ["Mensagem enviada!", "Obrigado pelo contacto. Respondemos assim que poss\xEDvel.", "Ol\xE1! Acabei de enviar uma mensagem pelo site."]
  };
  const [t, m, wa2] = msgs[kind] || msgs.contacto;
  const body = html`<section class="thanks"><div class="wrap narrow">
  <p class="kicker">Obrigado</p><h1 class="display">${t}</h1><p class="lead">${m}</p>
  ${kind === "aula" ? html`<ol class="steps"><li><strong>Recebemos o teu pedido</strong><span>Já está registado do nosso lado.</span></li><li><strong>Confirmamos a disponibilidade</strong><span>Contactamos-te para combinar o dia e a hora da aula.</span></li><li><strong>Vens experimentar</strong><span>Roupa confortável, água e toalha. O resto é connosco.</span></li></ol>` : ""}
  <div class="cta-row"><a class="btn btn-wa btn-lg" href="${waLink(s.whatsapp, wa2)}" rel="noopener" target="_blank">Falar já no WhatsApp</a><a class="btn btn-ghost-dark btn-lg" href="/horarios">Ver horários</a></div>
</div></section>`;
  return page(layout(ctx, { title: t, path: "/obrigado", body, noindex: true, waMsg: wa2 }));
}
__name(thanks, "thanks");

// src/site/pages.ts
var B = /* @__PURE__ */ __name((ctx, k) => ctx.site.blocks[k] || "", "B");
var wa = /* @__PURE__ */ __name((ctx, msg) => waLink(ctx.site.settings.whatsapp, msg || ctx.site.settings.whatsapp_default_msg), "wa");
var ext = raw(' rel="noopener" target="_blank"');
var srcset = /* @__PURE__ */ __name((id) => `${mediaUrl(id)}&w=640 640w, ${mediaUrl(id)} 1200w`, "srcset");
function photo(id, alt, cls = "", sizes = "(min-width: 900px) 50vw, 100vw") {
  if (!id) return "";
  return html`<img src="${mediaUrl(id)}" srcset="${srcset(id)}" sizes="${sizes}" alt="${alt}" loading="lazy" decoding="async" class="${cls}">`;
}
__name(photo, "photo");
function placeholder(name, cat) {
  return html`<div class="ph cat-${cat || "none"}" data-placeholder="sem-fotografia" aria-hidden="true"><span>${name}</span></div>`;
}
__name(placeholder, "placeholder");
var catLabel = /* @__PURE__ */ __name((c) => CATEGORIES[c] || "", "catLabel");
async function loadTypes(ctx) {
  return all(ctx.env, `SELECT t.*, (SELECT COUNT(*) FROM class_schedules s WHERE s.class_type_id = t.id AND s.published = 1) AS weekly
    FROM class_types t WHERE t.active = 1 AND t.archived = 0 ORDER BY weekly DESC, t.sort`);
}
__name(loadTypes, "loadTypes");
async function loadSchedule(ctx) {
  return all(ctx.env, `SELECT s.weekday, s.start_time, s.duration_min, t.name, t.slug, t.category FROM class_schedules s
    JOIN class_types t ON t.id = s.class_type_id AND t.active = 1 AND t.archived = 0 WHERE s.published = 1 ORDER BY s.weekday, s.start_time`);
}
__name(loadSchedule, "loadSchedule");
async function loadPlans(ctx) {
  return all(ctx.env, "SELECT * FROM membership_plans WHERE active = 1 ORDER BY sort");
}
__name(loadPlans, "loadPlans");
var monthly = /* @__PURE__ */ __name((ctx) => ctx.site.settings.monthly_classes || "300", "monthly");
function sectionHead(kicker, title, intro, action) {
  return html`<div class="section-head"><div><p class="kicker">${kicker}</p><h2 class="h-xl">${title}</h2>${intro ? html`<p class="intro">${intro}</p>` : ""}</div>${action || ""}</div>`;
}
__name(sectionHead, "sectionHead");
var sectionHeadId = /* @__PURE__ */ __name((id, ...a) => {
  const r = sectionHead(...a);
  const v = String(r.value ?? r).replace('<h2 class="h-xl">', `<h2 class="h-xl" id="${id}">`);
  return raw(v);
}, "sectionHeadId");
var arrowLink = /* @__PURE__ */ __name((href, label, cls = "link-arrow") => html`<a class="${cls}" href="${href}">${label} ${icon("arrow")}</a>`, "arrowLink");
function classCard(t, from) {
  const goals = (t.goals || "").split(",").filter(Boolean);
  return html`<article class="class-card" data-cat="${t.category || ""}" data-goals="${goals.join(" ")}" data-int="${t.intensity || ""}">
  <div class="class-card-img">${t.photo_id ? photo(t.photo_id, `Aula de ${t.name} no FitGroupStudio`, "", "(min-width: 1100px) 300px, (min-width: 640px) 45vw, 100vw") : placeholder(t.name, t.category)}<span class="cat-tag cat-${t.category}">${catLabel(t.category)}</span>${playButton(t.slug)}</div>
  <div class="class-card-body">
    <h3><a href="/aulas-de-grupo/${t.slug}">${t.name}</a></h3>
    <p>${t.summary}</p>
    <ul class="tags">${goals.slice(0, 3).map((g) => html`<li>${FILTER_GOALS[g] || g}</li>`)}</ul>
    <p class="meta">${t.intensity ? intensityBar(t.intensity) : ""}${t.duration_min ? html`<span>${t.duration_min} min</span>` : ""}${t.weekly ? html`<span>${t.weekly}× por semana</span>` : ""}</p>
  </div>
  <a class="card-link" href="/aula-experimental?modalidade=${t.slug}&from=${encodeURIComponent(from)}">Experimentar</a>
</article>`;
}
__name(classCard, "classCard");
function planCard(p, ctx, from = "/planos") {
  const pr = planPrice(p);
  return html`<article class="plan-card${p.highlight ? " is-highlight" : ""}">
  ${p.highlight ? html`<p class="plan-flag">A opção mais completa</p>` : ""}
  <h3>${p.name}</h3>
  <p class="plan-tag">${p.tagline}</p>
  <p class="price"><strong>${euro(pr.current)}</strong><span>/mês</span></p>
  ${pr.future !== null ? html`<p class="price-next">Preço em vigor até ${lisbonLast(pr.futureFrom)}. A partir de ${shortDate(pr.futureFrom)}: <b>${euro(pr.future)}/mês</b></p>` : html`<p class="price-next">Mensalidade</p>`}
  <p class="plan-hours">${icon("clock")} ${p.hours_included}</p>
  <ul class="checks">${lines(p.benefits).map((b) => html`<li>${b}</li>`)}</ul>
  <a class="btn ${p.highlight ? "btn-accent" : "btn-dark"} btn-block" href="/aderir?plano=${p.slug}&from=${encodeURIComponent(from)}">Quero aderir</a>
  <a class="plan-terms" href="/planos#condicoes">Condições completas</a>
</article>`;
}
__name(planCard, "planCard");
var MONTHS_S = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
function shortDate(day) {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS_S[m - 1]} ${y}`;
}
__name(shortDate, "shortDate");
function lisbonLast(day) {
  const d = /* @__PURE__ */ new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return shortDate(d.toISOString().slice(0, 10));
}
__name(lisbonLast, "lisbonLast");
function comparison(plans2, pc) {
  const rows = plans2.map((p) => ({ p, pr: planPrice(p) })).filter((x) => x.pr.future !== null);
  return html`<div class="compare" id="comparacao">
  <table>
    <caption class="sr-only">Comparação das mensalidades antes e depois de ${pc.changeLabel}</caption>
    <thead><tr><th scope="col">Plano</th><th scope="col"><span class="now-tag">Até ${pc.lastDayLabel}</span></th><th scope="col">A partir de ${pc.changeLabel}</th><th scope="col">Diferença</th></tr></thead>
    <tbody>${rows.map(({ p, pr }) => html`<tr${p.highlight ? raw(' class="is-highlight"') : ""}><th scope="row">${p.name}</th><td class="now"><strong>${euro(pr.current)}</strong><span>/mês</span></td><td>${euro(pr.future)}<span>/mês</span></td><td class="diff">+${euro(pr.diff)}/mês</td></tr>`)}</tbody>
  </table>
</div>`;
}
__name(comparison, "comparison");
function countdown(pc) {
  return html`<div class="countdown" data-countdown="${pc.deadlineIso}" role="timer" aria-label="Tempo até ao fim dos preços atuais">
  <div><b data-cd="d">–</b><span>dias</span></div><div><b data-cd="h">–</b><span>horas</span></div><div><b data-cd="m">–</b><span>minutos</span></div><div><b data-cd="s">–</b><span>segundos</span></div>
</div>`;
}
__name(countdown, "countdown");
function campaignSection(plans2, pc, from) {
  return html`<section class="section campaign" aria-labelledby="campanha-t">
  <div class="wrap campaign-grid">
    <div>
      <p class="kicker kicker-accent">Os preços vão aumentar</p>
      <h2 class="h-xl" id="campanha-t">Janeiro é a tua última oportunidade.</h2>
      <p class="intro">Começa agora a treinar e garante o valor atual da tua mensalidade antes da atualização de fevereiro. Em ${pc.changeLabel.replace(/^1 de /, "")} entram em vigor os novos valores: inscreve-te até ${pc.lastDayLabel} e aproveita os preços atuais.</p>
      <p class="deadline">${icon("calendar")} Data limite: <strong>${pc.lastDayLabel}</strong></p>
      ${countdown(pc)}
      <ul class="checks checks-inline"><li>Sem fidelização</li><li>Avaliação física inicial</li><li>Reavaliações incluídas</li></ul>
      <div class="cta-row"><a class="btn btn-accent btn-lg" href="/aderir?from=${encodeURIComponent(from)}">Quero garantir o preço atual</a></div>
      <p class="fine">Preços atuais válidos para adesões até ${pc.lastDayLabel}. As condições aplicáveis às mensalidades seguintes são confirmadas no momento da adesão.</p>
    </div>
    ${comparison(plans2, pc)}
  </div>
</section>`;
}
__name(campaignSection, "campaignSection");
var PERIOD_OF = /* @__PURE__ */ __name((t) => t < "12:00" ? "manha" : t < "17:30" ? "almoco" : "tarde", "PERIOD_OF");
var PERIOD_LABEL = { manha: "Manh\xE3 \xB7 07:30\u201311:30", almoco: "Almo\xE7o \xB7 12:45\u201317:00", tarde: "Tarde \xB7 17:45\u201320:30" };
function slotLink(r) {
  return html`<a class="cls cat-${r.category}" href="/aulas-de-grupo/${r.slug}" data-cat="${r.category}" data-slug="${r.slug}">${r.name}${r.duration_min ? html`<span class="dur">${r.duration_min} min</span>` : ""}</a>`;
}
__name(slotLink, "slotLink");
function scheduleFilters(types) {
  return html`<div class="sched-filters" data-sched-filters>
  <div class="chip-group" role="group" aria-label="Filtrar por objetivo">
    <button type="button" class="chip-btn is-on" data-cat-filter="">Todas</button>
    ${Object.entries(CATEGORIES).map(([k, v]) => html`<button type="button" class="chip-btn" data-cat-filter="${k}"><i class="dot cat-${k}"></i>${v}</button>`)}
  </div>
  <label class="sel"><span class="sr-only">Filtrar por modalidade</span><select data-slug-filter><option value="">Todas as modalidades</option>${types.map((t) => html`<option value="${t.slug}">${t.name}</option>`)}</select></label>
  <p class="small filter-note">Os filtros apenas destacam as aulas: o horário completo continua visível.</p>
</div>`;
}
__name(scheduleFilters, "scheduleFilters");
function scheduleGrid(rows) {
  const times = [...new Set(rows.map((r) => r.start_time))].sort();
  const at = {};
  for (const r of rows) at[`${r.weekday}-${r.start_time}`] = r;
  let lastP = "";
  const body = [];
  for (const t of times) {
    const p = PERIOD_OF(t);
    if (p !== lastP) {
      body.push(html`<tr class="period"><th colspan="8" scope="colgroup">${PERIOD_LABEL[p]}</th></tr>`);
      lastP = p;
    }
    body.push(html`<tr><th scope="row"><time>${t}</time></th>${[1, 2, 3, 4, 5, 6, 7].map((d) => {
      const r = at[`${d}-${t}`];
      return html`<td>${r ? slotLink(r) : ""}</td>`;
    })}</tr>`);
  }
  return html`<div class="sched-grid"><table>
  <caption class="sr-only">Horário semanal das aulas de grupo</caption>
  <thead><tr><th scope="col"><span class="sr-only">Hora</span></th>${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<th scope="col" data-day-col="${d}">${WEEKDAYS[d]}</th>`)}</tr></thead>
  <tbody>${body}</tbody></table></div>`;
}
__name(scheduleGrid, "scheduleGrid");
function scheduleDays(rows, id, extraCls = "") {
  const byDay = {};
  for (const r of rows) (byDay[r.weekday] ||= []).push(r);
  return html`<div class="sched-days ${extraCls}" data-tabs>
  <div class="day-tabs" role="tablist" aria-label="Dias da semana">
    ${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<button type="button" role="tab" id="${id}-tab-${d}" aria-controls="${id}-${d}" aria-selected="${d === 1 ? "true" : "false"}" data-day="${d}"><span class="d-long">${WEEKDAYS[d]}</span><span class="d-short">${WEEKDAYS[d].slice(0, 3)}</span></button>`)}
  </div>
  ${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<section class="day-panel" role="tabpanel" id="${id}-${d}" aria-labelledby="${id}-tab-${d}" data-panel="${d}">
    <h3 class="day-title">${WEEKDAYS[d]}</h3>
    <ol class="day-list">${(byDay[d] || []).map((r) => html`<li data-cat="${r.category}" data-slug="${r.slug}" data-period="${PERIOD_OF(r.start_time)}"><time>${r.start_time}</time>${slotLink(r)}<span class="cat-name">${catLabel(r.category)}${r.duration_min ? ` \xB7 ${r.duration_min} min` : ""}</span></li>`)}</ol>
  </section>`)}
</div>`;
}
__name(scheduleDays, "scheduleDays");
function finalCta(ctx, from, msg) {
  return html`<section class="final-cta"><div class="wrap">
  <h2 class="display-sm">O teu próximo passo começa aqui.</h2>
  <p class="intro">Experimenta uma aula, conhece a equipa e descobre uma forma diferente de treinar.</p>
  <div class="cta-row"><a class="btn btn-accent btn-lg" href="/aula-experimental?from=${encodeURIComponent(from)}">Marcar aula experimental</a>
  <a class="btn btn-ghost btn-lg" href="${wa(ctx, msg)}"${ext}>${waIcon()} Falar pelo WhatsApp</a></div>
</div></section>`;
}
__name(finalCta, "finalCta");
function mapBlock(ctx) {
  const s = ctx.site.settings;
  const q = `${s.lat},${s.lng}`;
  return html`<div class="map" data-map="https://www.google.com/maps?q=${encodeURIComponent(q)}&z=16&output=embed">
    <p>${icon("pin")} O mapa da Google só é carregado se o pedires (a Google pode recolher dados da tua visita).</p>
    <button type="button" class="btn btn-dark" data-map-load>Mostrar mapa</button>
  </div>`;
}
__name(mapBlock, "mapBlock");
var directionsUrl = /* @__PURE__ */ __name((ctx) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${ctx.site.settings.lat},${ctx.site.settings.lng}`)}`, "directionsUrl");
async function home(ctx) {
  const env = ctx.env;
  const [types, plans2, services, testimonials, faqs, rows] = await Promise.all([
    loadTypes(ctx),
    loadPlans(ctx),
    all(env, "SELECT * FROM services WHERE active = 1 ORDER BY sort"),
    all(env, "SELECT * FROM testimonials WHERE active = 1 AND consent_confirmed = 1 ORDER BY sort LIMIT 6"),
    all(env, "SELECT * FROM faqs WHERE active = 1 ORDER BY sort LIMIT 6"),
    loadSchedule(ctx)
  ]);
  const s = ctx.site.settings;
  const pc = priceCampaign(plans2, s);
  const diffs = lines(B(ctx, "differentiators")).map((l) => l.split("|"));
  const gallery = lines(B(ctx, "about_photos"));
  const whyPhoto = lines(B(ctx, "home_photos"))[0] || gallery[1];
  const DIFF_ICONS = ["users", "grid", "chart", "heart", "unlock", "calendar"];
  const goalCount = /* @__PURE__ */ __name((g) => types.filter((t) => (t.goals || "").split(",").includes(g)).length, "goalCount");
  const HOME_GOALS = [["perda_peso", "Perder peso"], ["tonificacao", "Tonificar"], ["forca", "Ganhar for\xE7a"], ["resistencia", "Melhorar a resist\xEAncia"], ["gluteos_pernas", "Gl\xFAteos e pernas"], ["mobilidade", "Melhorar a mobilidade"], ["cardio", "Melhorar a condi\xE7\xE3o f\xEDsica"]];
  const ptPhoto = services.find((x) => x.photo_id)?.photo_id;
  const today = lisbonParts().weekday;
  const body = html`
<section class="hero${s.hero_image_id ? " has-img" : ""}">
  ${s.hero_image_id ? html`<img class="hero-img" src="${mediaUrl(s.hero_image_id)}" srcset="${srcset(s.hero_image_id)}" sizes="100vw" alt="Aula de grupo no FitGroupStudio, em Rio Maior" fetchpriority="high">` : ""}
  <div class="wrap hero-inner">
    <p class="kicker kicker-accent">${B(ctx, "hero_kicker")}</p>
    <h1 class="display">${raw(B(ctx, "hero_title").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\. /, ".<br>"))}</h1>
    <p class="lead">${B(ctx, "hero_subtitle")}</p>
    <div class="cta-row">
      <a class="btn btn-accent btn-lg" href="/aula-experimental?from=/">Marcar aula experimental</a>
      <a class="btn btn-ghost btn-lg" href="/aulas-de-grupo">Conhecer as modalidades</a>
    </div>
    <p class="hero-trust">${lines(B(ctx, "hero_trust").replace(/ · /g, "\n")).map((t) => html`<span>${icon("check")}${t}</span>`)}</p>
  </div>
  <figure class="hero-reel" aria-label="Excertos reais das aulas do FitGroupStudio">
    <video class="reel-video" muted loop playsinline preload="none" poster="${MONTAGE.poster}" data-src="${MONTAGE.src}" width="720" height="900" aria-hidden="true"></video>
    <figcaption>Aulas reais no estúdio: Bike, Treino Funcional, HIIT, Híbrido, Step, Zumba, TRX e GAP.</figcaption>
    <button type="button" class="reel-toggle" aria-pressed="false" aria-label="Pausar vídeo">${icon("pause")}<span>Pausar</span></button>
  </figure>
</section>

<section class="stats-band" aria-label="O FitGroupStudio em números">
  <div class="wrap stats">
    <p><strong>${monthly(ctx)}</strong><span>aulas por mês</span></p>
    <p><strong>7</strong><span>dias por semana</span></p>
    <p><strong>${types.filter((t) => t.weekly).length}</strong><span>modalidades diferentes</span></p>
    <p><strong>100%</strong><span>das aulas acompanhadas por instrutores</span></p>
  </div>
</section>

<section class="section" aria-labelledby="porque-t">
  <div class="wrap why">
    <div class="why-intro">
      <p class="kicker">Porquê o FitGroupStudio</p>
      <h2 class="h-xl" id="porque-t">${B(ctx, "value_title")}</h2>
      <p class="intro">${B(ctx, "value_text")}</p>
      ${B(ctx, "value_quote") ? html`<p class="value-quote">${B(ctx, "value_quote")}</p>` : ""}
      ${whyPhoto ? html`<figure class="why-photo">${photo(whyPhoto, "S\xF3cios e instrutores do FitGroupStudio no est\xFAdio")}</figure>` : ""}
    </div>
    <ol class="why-list">
      ${diffs.map(([t, d], i) => html`<li>${icon(DIFF_ICONS[i] || "check", "ic ic-lg")}<div><h3>${t}</h3><p>${d || ""}</p></div></li>`)}
    </ol>
  </div>
</section>

${pc ? campaignSection(plans2, pc, "/") : ""}

<section class="section section-paper" aria-labelledby="obj-t">
  <div class="wrap">
    ${sectionHeadId("obj-t", "Objetivos", "Qual \xE9 o teu objetivo?", "Escolhe o que queres trabalhar e mostramos-te as aulas indicadas. Cada pessoa evolui ao seu ritmo.")}
    <ul class="goal-grid">${HOME_GOALS.map(([k, l]) => html`<li><a href="/aulas-de-grupo?objetivo=${k}"><span class="goal-name">${l}</span><span class="goal-n">${goalCount(k)} modalidades</span>${icon("arrow")}</a></li>`)}</ul>
  </div>
</section>

<section class="section section-dark" aria-labelledby="aulas-t">
  <div class="wrap">
    ${sectionHeadId("aulas-t", "Aulas de grupo", "Encontra o treino que combina contigo.", B(ctx, "groups_intro"), arrowLink("/aulas-de-grupo", "Ver todas as modalidades", "btn btn-light"))}
    <div class="chip-group on-dark" role="group" aria-label="Escolhe o teu objetivo" data-home-filter>
      <button type="button" class="chip-btn is-on" data-cat-filter="">Todas</button>
      ${Object.entries(CATEGORIES).map(([k, v]) => html`<button type="button" class="chip-btn" data-cat-filter="${k}"><i class="dot cat-${k}"></i>${v}</button>`)}
    </div>
    <div class="class-grid home-classes" data-home-grid>${types.map((t, i) => html`<div class="cell${i >= 8 ? " is-extra" : ""}">${classCard(t, "/")}</div>`)}</div>
    <p class="center mt">${arrowLink("/aulas-de-grupo", "Ver todas as modalidades", "btn btn-light")}</p>
  </div>
</section>

<section class="section" aria-labelledby="pt-t">
  <div class="wrap">
    ${sectionHeadId("pt-t", "Treino personalizado", "O teu objetivo. O nosso acompanhamento.", B(ctx, "pt_intro"), arrowLink("/treino-personalizado", "Conhecer o treino personalizado", "btn btn-dark"))}
    <div class="pt-grid">
      ${ptPhoto ? html`<figure class="pt-photo">${photo(ptPhoto, "Espa\xE7o de treino personalizado do FitGroupStudio")}</figure>` : ""}
      <div class="pt-list">${services.map((sv) => html`<article class="pt-item">
        <p class="pt-name">${sv.name}</p>
        <h3>${sv.headline || sv.name}</h3>
        <p>${sv.summary}</p>
        ${sv.audience ? html`<p class="pt-for"><strong>Indicado para:</strong> ${sv.audience}</p>` : ""}
        <ul class="tags">${lines(sv.benefits).slice(0, 3).map((b) => html`<li>${b}</li>`)}</ul>
        <a class="btn btn-wa" href="${wa(ctx, sv.whatsapp_message || `Ol\xE1! Tenho interesse no ${sv.name} do FitGroupStudio.`)}"${ext}>${waIcon()} Quero saber mais sobre ${sv.name}</a>
      </article>`)}</div>
    </div>
  </div>
</section>

${nutritionSection(ctx, "home")}

<section class="section" aria-labelledby="com-t">
  <div class="wrap">
    ${sectionHeadId("com-t", "Comunidade", "Uma comunidade que te ajuda a evoluir.", B(ctx, "community_intro"), s.instagram ? html`<a class="btn btn-ghost-dark" href="${s.instagram}"${ext}>Seguir no Instagram</a>` : "")}
    ${gallery.length ? html`<div class="mosaic">${(gallery.length > 5 ? gallery.slice(1, 6) : gallery).map((id, i) => html`<figure class="m${i}">${photo(id, "Momento de treino no FitGroupStudio")}</figure>`)}</div>` : ""}
    <h3 class="strip-title">As aulas em vídeo <span>Excertos curtos, sem som</span></h3>
    ${videoStrip(["bike", "step", "zumba", "treino-funcional", "hibrido", "trx"])}
    ${testimonials.length ? html`<div class="quotes">${testimonials.map((t) => html`<figure class="quote">${t.photo_id ? photo(t.photo_id, t.author, "quote-photo") : ""}<blockquote>“${t.quote}”</blockquote><figcaption><strong>${t.author}</strong>${t.detail ? html` · ${t.detail}` : ""}</figcaption></figure>`)}</div>` : ""}
  </div>
</section>

<section class="section section-paper" aria-labelledby="planos-t">
  <div class="wrap">
    ${sectionHeadId("planos-t", "Planos", "Um plano para a tua rotina.", "Quatro mensalidades, todas sem fideliza\xE7\xE3o, com avalia\xE7\xE3o f\xEDsica inicial e reavalia\xE7\xF5es inclu\xEDdas.", arrowLink("/planos", "Comparar planos", "btn btn-dark"))}
    <div class="plan-grid">${plans2.map((p) => planCard(p, ctx, "/"))}</div>
  </div>
</section>

<section class="section" aria-labelledby="hor-t">
  <div class="wrap">
    ${sectionHeadId("hor-t", "Hor\xE1rios", "H\xE1 sempre uma aula \xE0 tua hora.", "De segunda a domingo, de manh\xE3, \xE0 hora de almo\xE7o e ao fim do dia. Escolhe o dia para ver as aulas.", arrowLink("/horarios", "Consultar hor\xE1rio completo", "btn btn-dark"))}
    <div data-today="${today}">${scheduleDays(rows, "hd", "is-preview")}</div>
  </div>
</section>

<section class="section section-paper" aria-labelledby="loc-t">
  <div class="wrap loc">
    <div>
      <p class="kicker">Localização</p>
      <h2 class="h-xl" id="loc-t">Em Rio Maior, no Pavilhão Multiusos.</h2>
      <ul class="loc-facts">
        <li>${icon("pin")}<span><strong>Morada</strong>${s.address_line}, ${s.postal_code} ${s.city}</span></li>
        ${B(ctx, "location_access") ? html`<li>${icon("arrow")}<span><strong>Como chegar</strong>${B(ctx, "location_access")}</span></li>` : ""}
        <li>${icon("car")}<span><strong>Estacionamento</strong>${B(ctx, "location_parking")}</span></li>
        <li>${icon("clock")}<span><strong>Horário</strong>${openingHours(ctx)}</span></li>
      </ul>
      <div class="cta-row"><a class="btn btn-dark" href="${directionsUrl(ctx)}"${ext}>${icon("pin")} Como chegar</a><a class="btn btn-ghost-dark" href="/contactos">Contactos</a></div>
    </div>
    <div class="loc-media">
      ${gallery[0] ? html`<figure class="loc-photo">${photo(gallery[0], "Est\xFAdio do FitGroupStudio no Pavilh\xE3o Multiusos")}</figure>` : ""}
      ${mapBlock(ctx)}
    </div>
  </div>
</section>

<section class="section" aria-labelledby="faq-t">
  <div class="wrap faq-wrap">
    <div><p class="kicker">Perguntas frequentes</p><h2 class="h-xl" id="faq-t">Antes de começares.</h2>${arrowLink("/perguntas-frequentes", "Ver todas as perguntas")}</div>
    <div class="faq-list">${faqs.map((f) => html`<details><summary>${f.question}</summary>${md(f.answer)}</details>`)}</div>
  </div>
</section>

${finalCta(ctx, "/")}`;
  return layout(ctx, {
    title: s.seo_title,
    path: "/",
    body,
    jsonLd: [{ "@context": "https://schema.org", "@type": "WebSite", name: s.studio_name, url: `${ctx.base}/`, inLanguage: "pt-PT", publisher: { "@id": `${ctx.base}/#estudio` } }]
  });
}
__name(home, "home");
async function classes(ctx) {
  const goal = ctx.url.searchParams.get("objetivo") || "";
  const cat = ctx.url.searchParams.get("categoria") || "";
  const types = await loadTypes(ctx);
  const matches = /* @__PURE__ */ __name((t) => (!goal || !FILTER_GOALS[goal] || (t.goals || "").split(",").includes(goal)) && (!cat || !CATEGORIES[cat] || t.category === cat), "matches");
  const shown = types.filter(matches);
  const radio = /* @__PURE__ */ __name((name, value, label, checked) => html`<label class="chip"><input type="radio" name="${name}" value="${value}"${checked ? raw(" checked") : ""}><span>${label}</span></label>`, "radio");
  const body = html`${pageHead("Aulas de grupo", "Encontra o treino que combina contigo.", B(ctx, "groups_intro"), lines(B(ctx, "about_photos"))[3])}
<section class="section section-tight"><div class="wrap">
  <form class="filters" method="get" action="/aulas-de-grupo" data-filter>
    <fieldset><legend>Objetivo</legend><div class="chip-group">${radio("objetivo", "", "Todos", !goal)}${Object.entries(FILTER_GOALS).map(([k, v]) => radio("objetivo", k, v, goal === k))}</div></fieldset>
    <fieldset><legend>Modalidade</legend><div class="chip-group">${radio("categoria", "", "Todas", !cat)}${Object.entries(CATEGORIES).map(([k, v]) => radio("categoria", k, html`<i class="dot cat-${k}"></i>${v}`, cat === k))}</div></fieldset>
    <fieldset><legend>Intensidade</legend><div class="chip-group">${radio("intensidade", "", "Todas", true)}${radio("intensidade", "baixa", "Baixa", false)}${radio("intensidade", "media", "M\xE9dia", false)}${radio("intensidade", "alta", "Alta", false)}</div></fieldset>
    <noscript><button class="btn btn-dark" type="submit">Filtrar</button></noscript>
  </form>
  <h2 class="sr-only">Modalidades</h2>
  <p class="result-count" aria-live="polite"><span data-count>${shown.length}</span> modalidades</p>
  <div class="class-grid" data-grid>${types.map((t) => html`<div class="cell" data-wrap${matches(t) ? "" : raw(" hidden")}>${classCard(t, "/aulas-de-grupo")}</div>`)}</div>
  <p class="empty" data-empty hidden>Nenhuma modalidade corresponde a estes filtros. <button type="button" class="link-btn" data-reset>Limpar filtros</button></p>
</div></section>
${finalCta(ctx, "/aulas-de-grupo")}`;
  return layout(ctx, { title: "Aulas de grupo", description: "Bike, HIIT, Pilates, TRX, Pump, Gl\xFAteo & ABS e muito mais. Filtra as aulas de grupo do FitGroupStudio pelo teu objetivo e marca uma aula experimental.", path: "/aulas-de-grupo", body });
}
__name(classes, "classes");
async function classDetail(ctx, slug) {
  const t = await first(ctx.env, "SELECT * FROM class_types WHERE slug = ? AND active = 1 AND archived = 0", slug);
  if (!t) return null;
  const sched = await all(ctx.env, "SELECT weekday, start_time FROM class_schedules WHERE class_type_id = ? AND published = 1 ORDER BY weekday, start_time", t.id);
  const goals = (t.goals || "").split(",").filter(Boolean);
  const path = `/aulas-de-grupo/${t.slug}`;
  const byDay = {};
  for (const x of sched) (byDay[x.weekday] ||= []).push(x.start_time);
  const msg = `Ol\xE1! Gostava de experimentar a aula de ${t.name}.`;
  const body = html`
<section class="class-head"><div class="wrap class-head-grid">
  <div>
    <p class="kicker"><a href="/aulas-de-grupo">Aulas de grupo</a> / <span class="cat-tag cat-${t.category}">${catLabel(t.category)}</span></p>
    <h1 class="display">${t.name}</h1>
    <p class="lead">${t.summary}</p>
    <p class="meta big">${t.intensity ? html`${intensityBar(t.intensity)} <span>Intensidade ${t.intensity}/5</span>` : ""}${t.duration_min ? html`<span>${t.duration_min} min (duração habitual)</span>` : ""}<span>${sched.length}× por semana</span></p>
    <div class="cta-row"><a class="btn btn-accent btn-lg" href="/aula-experimental?modalidade=${t.slug}&from=${encodeURIComponent(path)}">Experimentar ${t.name}</a><a class="btn btn-ghost btn-lg" href="${wa(ctx, msg)}"${ext}>${waIcon()} Perguntar no WhatsApp</a></div>
  </div>
  <div class="class-head-media">${t.photo_id ? photo(t.photo_id, `Aula de ${t.name} no FitGroupStudio`) : placeholder(t.name, t.category)}${playButton(t.slug, "play-btn play-btn-lg")}</div>
</div></section>
<section class="section"><div class="wrap grid-3">
  <div><h2 class="h-md">Como é a aula</h2><p>${t.description}</p><ul class="tags">${goals.map((g) => html`<li><a href="/aulas-de-grupo?objetivo=${g}">${FILTER_GOALS[g] || g}</a></li>`)}</ul></div>
  <div><h2 class="h-md">Objetivos</h2><ul class="checks">${lines(t.objectives).map((x) => html`<li>${x}</li>`)}</ul></div>
  <div><h2 class="h-md">Benefícios</h2><ul class="checks">${lines(t.benefits).map((x) => html`<li>${x}</li>`)}</ul></div>
</div></section>
<section class="section section-paper"><div class="wrap">
  <h2 class="h-lg">Quando há ${t.name}</h2>
  ${sched.length ? html`<ul class="slot-days">${Object.keys(byDay).map((d) => html`<li><strong>${WEEKDAYS[Number(d)]}</strong><span>${byDay[Number(d)].join(" \xB7 ")}</span></li>`)}</ul>
  <p class="small">Os sócios reservam as aulas na aplicação Regybox. ${arrowLink("/horarios", "Ver o hor\xE1rio completo")}</p>` : html`<p>De momento esta modalidade não tem aulas no horário semanal. Fala connosco para saberes mais.</p>`}
</div></section>
${finalCta(ctx, path, msg)}`;
  return layout(ctx, {
    title: `${t.name} \u2014 aula de grupo`,
    description: `${t.summary} Aulas de ${t.name} no FitGroupStudio, em Rio Maior. Marca uma aula experimental.`.slice(0, 160),
    path,
    body,
    waMsg: msg,
    ogImage: t.photo_id ? `${ctx.base}/media/${t.photo_id}` : null,
    jsonLd: [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Aulas de grupo", item: `${ctx.base}/aulas-de-grupo` },
      { "@type": "ListItem", position: 2, name: t.name, item: `${ctx.base}${path}` }
    ] }]
  });
}
__name(classDetail, "classDetail");
async function schedule(ctx) {
  const [rows, types] = await Promise.all([loadSchedule(ctx), loadTypes(ctx)]);
  const s = ctx.site.settings;
  const scheduled = types.filter((t) => t.weekly).sort((a, b) => a.name.localeCompare(b.name, "pt"));
  const body = html`${pageHead("Hor\xE1rios", "Hor\xE1rio semanal das aulas", "Hor\xE1rio em vigor a partir de janeiro de 2027. As reservas dos s\xF3cios e a disponibilidade de vagas s\xE3o geridas na aplica\xE7\xE3o Regybox.")}
<section class="section section-tight"><div class="wrap" data-schedule data-today="${lisbonParts().weekday}">
  <div class="sched-top">
    ${scheduleFilters(scheduled)}
    <div class="sched-actions">
      ${s.regybox_url ? html`<a class="btn btn-dark" href="${s.regybox_url}"${ext}>Já és sócio? Reservar no Regybox</a>` : ""}
      <a class="btn btn-accent" href="/aula-experimental?from=/horarios">Marcar aula experimental</a>
    </div>
  </div>
  <h2 class="sr-only">Horário semanal</h2>
  <div class="legend">${Object.entries(CATEGORIES).map(([k, v]) => html`<span><i class="dot cat-${k}"></i>${v}</span>`)}</div>
  ${scheduleGrid(rows)}
  ${scheduleDays(rows, "sd", "is-mobile")}
  <div class="periods">
    <h2 class="h-md">Períodos de funcionamento</h2>
    ${openingHours(ctx)}
    <p class="small">Feriados: consulta a aplicação Regybox ou fala connosco.</p>
  </div>
</div></section>
${finalCta(ctx, "/horarios")}`;
  return layout(ctx, { title: "Hor\xE1rios das aulas", description: "Hor\xE1rio semanal das aulas de grupo do FitGroupStudio em Rio Maior: manh\xE3 (07:30\u201311:30), almo\xE7o (12:45\u201317:00), tarde (17:45\u201320:30) e fins de semana.", path: "/horarios", body });
}
__name(schedule, "schedule");
async function personal(ctx) {
  const services = await all(ctx.env, "SELECT * FROM services WHERE active = 1 ORDER BY sort");
  const body = html`${pageHead("Treino personalizado", "O acompanhamento certo muda tudo.", B(ctx, "pt_intro"), services.find((x) => x.photo_id)?.photo_id)}
<nav class="wrap pt-jump" aria-label="Serviços de treino personalizado">${services.map((sv) => html`<a href="#${sv.slug}">${sv.name}</a>`)}</nav>
<section class="section section-tight"><div class="wrap service-stack">
  ${services.map((sv, i) => html`<article class="service${i % 2 ? " is-alt" : ""}" id="${sv.slug}">
    <div class="service-main">
      <p class="kicker">${String(i + 1).padStart(2, "0")} · ${sv.name}</p>
      <h2 class="h-xl">${sv.headline || sv.name}</h2>
      <p class="intro">${sv.summary}</p>
      <p>${sv.description}</p>
      ${sv.audience ? html`<p class="pt-for"><strong>Indicado para:</strong> ${sv.audience}</p>` : ""}
      <div class="grid-2">
        <div><h3 class="h-sm">O que inclui</h3><ul class="checks">${lines(sv.features).map((x) => html`<li>${x}</li>`)}</ul></div>
        <div><h3 class="h-sm">Vantagens</h3><ul class="checks">${lines(sv.benefits).map((x) => html`<li>${x}</li>`)}</ul></div>
      </div>
    </div>
    <aside class="service-side">
      ${sv.conditions ? html`<p>${icon("calendar")} ${sv.conditions}</p>` : ""}
      <a class="btn btn-wa btn-block" href="${wa(ctx, sv.whatsapp_message || `Ol\xE1! Tenho interesse no ${sv.name} do FitGroupStudio.`)}"${ext}>${waIcon()} Quero saber mais sobre ${sv.name}</a>
      <a class="btn btn-ghost-dark btn-block" href="/interesse?servico=${sv.slug}">Prefiro que me contactem</a>
      <p class="small">Condições e horários disponíveis explicados pela nossa equipa.</p>
    </aside>
  </article>`)}
</div></section>
${finalCta(ctx, "/treino-personalizado", "Ol\xE1! Gostava de saber mais sobre o treino personalizado do FitGroupStudio.")}`;
  return layout(ctx, {
    title: "Treino personalizado",
    description: "PT Individual e PT Duo em Rio Maior: avalia\xE7\xE3o f\xEDsica, planeamento de treino e acompanhamento pr\xF3ximo.",
    path: "/treino-personalizado",
    body,
    waMsg: "Ol\xE1! Gostava de saber mais sobre o treino personalizado do FitGroupStudio.",
    jsonLd: services.map((sv) => ({ "@context": "https://schema.org", "@type": "Service", name: sv.name, serviceType: "Treino personalizado", description: sv.summary, provider: { "@id": `${ctx.base}/#estudio` }, areaServed: { "@type": "City", name: "Rio Maior" }, url: `${ctx.base}/treino-personalizado#${sv.slug}` }))
  });
}
__name(personal, "personal");
var nutUrl = /* @__PURE__ */ __name((ctx) => ctx.site.settings.nutrition_app_url || "", "nutUrl");
function nutFeatures(ctx) {
  return lines(B(ctx, "nutrition_features")).map((l) => {
    const [t, d] = l.split("|");
    return { t: t.trim(), d: (d || "").trim() };
  });
}
__name(nutFeatures, "nutFeatures");
function nutAccess(ctx, cls = "") {
  const url = nutUrl(ctx);
  if (!url) return "";
  return html`<div class="nut-access ${cls}">
    <a class="btn btn-accent btn-lg" href="${url}"${ext}>Aceder à minha plataforma ${icon("arrow")}</a>
    <p class="nut-excl">${icon("unlock")} Serviço exclusivo para sócios FitGroupStudio.</p>
  </div>`;
}
__name(nutAccess, "nutAccess");
var NUT_EQ = ["Treino", "Alimenta\xE7\xE3o", "Acompanhamento"];
function nutEquation() {
  return html`<div class="nut-eq" aria-label="Treino mais alimentação mais acompanhamento é igual a evolução">
    ${NUT_EQ.map((w, i) => html`<span class="t">${w}</span>${i < NUT_EQ.length - 1 ? html`<span class="op" aria-hidden="true">+</span>` : ""}`)}
    <span class="op eq" aria-hidden="true">=</span><span class="t res">Evolução</span>
  </div>`;
}
__name(nutEquation, "nutEquation");
function nutritionSection(ctx, from) {
  const homeFeats = lines(B(ctx, "nutrition_home_features"));
  return html`<section class="section nut-section" aria-labelledby="nut-t">
  <div class="wrap">
    <div class="nut-grid">
      <div>
        <p class="kicker kicker-accent">FitGroupStudio Nutrition</p>
        <h2 class="display-sm" id="nut-t">${B(ctx, "nutrition_home_title") || "Treino e alimenta\xE7\xE3o. Tudo a trabalhar em conjunto."}</h2>
        <p class="lead">${B(ctx, "nutrition_home_text")}</p>
        <div class="cta-row">
          <a class="btn btn-accent btn-lg" href="/nutricao">Conhecer a Nutrition</a>
          ${nutUrl(ctx) ? html`<a class="btn btn-ghost btn-lg" href="${nutUrl(ctx)}"${ext}>Já sou sócio ${icon("arrow")}</a>` : ""}
        </div>
        <p class="nut-excl">${icon("unlock")} Exclusivo para sócios com inscrição ativa. Não substitui acompanhamento médico ou nutricional individual.</p>
      </div>
      <div class="nut-side">
        ${nutEquation()}
        <ul class="nut-feats">${homeFeats.map((f) => html`<li>${icon("check")}<span>${f}</span></li>`)}</ul>
      </div>
    </div>
  </div>
</section>`;
}
__name(nutritionSection, "nutritionSection");
async function nutrition(ctx) {
  const feats = nutFeatures(ctx);
  const msg = "Ol\xE1! Gostava de saber mais sobre a FitGroupStudio Nutrition.";
  const NUT_SHOTS = [
    ["plano", "O teu plano de hoje", "Ecr\xE3 ilustrativo da plataforma com o plano alimentar do dia, as calorias aproximadas e as cinco refei\xE7\xF5es", "As refei\xE7\xF5es do dia, com calorias e macronutrientes aproximados."],
    ["registo", "Di\xE1rio", "Ecr\xE3 ilustrativo do di\xE1rio com registo de \xE1gua, refei\xE7\xF5es, treino e pesagem", "\xC1gua, refei\xE7\xF5es, treino, pesagens e como te sentiste."],
    ["codigo", "C\xF3digo de barras", "Ecr\xE3 ilustrativo da leitura de um c\xF3digo de barras com a informa\xE7\xE3o nutricional de um iogurte", "L\xEA o c\xF3digo de um produto e v\xEA a informa\xE7\xE3o nutricional."],
    ["assistente", "Assistente digital", "Ecr\xE3 ilustrativo de uma conversa com o assistente digital sobre o que comer antes do treino", "Tira d\xFAvidas do dia a dia sobre alimenta\xE7\xE3o."],
    ["evolucao", "Evolu\xE7\xE3o", "Ecr\xE3 ilustrativo da evolu\xE7\xE3o semanal com dias de plano cumprido, \xE1gua e treinos", "Acompanha a tua semana e a tua regularidade."]
  ];
  const FEAT_ICONS = ["target", "chart", "calendar", "pulse", "grid", "clock", "heart", "leaf"];
  const body = html`
<section class="nut-hero">
  <div class="wrap nut-hero-grid">
    <div>
      <p class="kicker kicker-accent">Nutrição · FitGroupStudio Nutrition</p>
      <h1 class="display">${B(ctx, "nutrition_title") || "A tua evolu\xE7\xE3o n\xE3o termina no treino."}</h1>
      <p class="lead">${B(ctx, "nutrition_intro")}</p>
      ${nutAccess(ctx)}
    </div>
    <div class="nut-hero-side">${nutEquation()}</div>
  </div>
</section>

<section class="section" aria-labelledby="conceito-t">
  <div class="wrap nut-concept">
    <div><p class="kicker">O conceito</p><h2 class="h-xl" id="conceito-t">Treino e alimentação a trabalhar em conjunto.</h2></div>
    <div class="nut-copy">${md(B(ctx, "nutrition_body"))}</div>
  </div>
</section>

<section class="section section-paper" aria-labelledby="importancia-t">
  <div class="wrap nut-concept">
    <div><p class="kicker">Porque importa</p><h2 class="h-xl" id="importancia-t">A alimentação faz parte da tua evolução.</h2></div>
    <div class="nut-copy">${md(B(ctx, "nutrition_why"))}</div>
  </div>
</section>

<section class="section" aria-labelledby="func-t">
  <div class="wrap">
    ${sectionHeadId("func-t", "A plataforma", "O que encontras na FitGroupStudio Nutrition.", "Funcionalidades dispon\xEDveis hoje na plataforma dos s\xF3cios.")}
    <ul class="feat-grid">${feats.map((f, i) => html`<li>${icon(FEAT_ICONS[i] || "check", "ic ic-lg")}<h3>${f.t}</h3>${f.d ? html`<p>${f.d}</p>` : ""}</li>`)}</ul>
  </div>
</section>

<section class="section section-paper" aria-labelledby="dentro-t">
  <div class="wrap">
    ${sectionHeadId("dentro-t", "Por dentro", "Como \xE9 a plataforma no telem\xF3vel.", "Imagens ilustrativas com dados de exemplo: o teu plano \xE9 criado a partir da tua pr\xF3pria avalia\xE7\xE3o.")}
    <ul class="nut-shots" tabindex="0" aria-label="Ecrãs da plataforma" aria-describedby="dentro-nota">
      ${NUT_SHOTS.map((x) => html`<li><figure><img src="/img/nutricao/${x[0]}.webp" width="640" height="1258" loading="lazy" decoding="async" alt="${x[2]}"><figcaption><strong>${x[1]}</strong>${x[3]}</figcaption></figure></li>`)}
    </ul>
    <p class="nut-shots-note" id="dentro-nota">Imagens ilustrativas. Os ecrãs reais podem variar ligeiramente. Os valores nutricionais são aproximados.</p>
  </div>
</section>

<section class="section section-dark" aria-labelledby="como-t">
  <div class="wrap nut-how">
    <div>
      <p class="kicker kicker-accent">Exclusivo para sócios</p>
      <h2 class="h-xl" id="como-t">Incluído na tua inscrição.</h2>
      <p class="intro">${B(ctx, "nutrition_exclusive")}</p>
      ${nutAccess(ctx)}
    </div>
    <ol class="steps steps-dark">${lines(B(ctx, "nutrition_access")).map((l) => {
    const [t, d] = l.split("|");
    return html`<li><strong>${t}</strong>${d ? html`<span>${d}</span>` : ""}</li>`;
  })}</ol>
  </div>
</section>

<section class="section" aria-labelledby="dados-t">
  <div class="wrap nut-concept">
    <div><p class="kicker">Privacidade</p><h2 class="h-xl" id="dados-t">Os teus dados são só teus.</h2></div>
    <div class="nut-copy">${md(B(ctx, "nutrition_privacy"))}
    ${nutUrl(ctx) ? html`<p><a class="link-arrow" href="${nutUrl(ctx).replace(/\/$/, "")}/privacidade"${ext}>Política de privacidade da plataforma ${icon("arrow")}</a></p>` : ""}</div>
  </div>
</section>

<section class="section section-paper" aria-label="Acesso à plataforma">
  <div class="wrap entry-grid">
    <div class="entry entry-dark"><p class="kicker kicker-accent">Já sou sócio</p><h2 class="h-lg">Entra na tua plataforma.</h2><p>Com o nome e o email que tens na app Regybox.</p>${nutUrl(ctx) ? html`<a class="btn btn-accent btn-lg" href="${nutUrl(ctx)}"${ext}>Aceder à minha plataforma ${icon("arrow")}</a>` : ""}</div>
    <div class="entry"><p class="kicker">Ainda não sou sócio</p><h2 class="h-lg">A Nutrition está incluída na inscrição.</h2><p>Escolhe o plano que encaixa na tua rotina ou experimenta primeiro uma aula.</p><div class="cta-row"><a class="btn btn-dark btn-lg" href="/planos">Conhecer os planos</a><a class="btn btn-ghost-dark btn-lg" href="/aula-experimental?from=/nutricao">Marcar aula experimental</a></div></div>
  </div>
</section>

<section class="section section-tight" aria-label="Informação importante">
  <div class="wrap narrow">
    <p class="badge-note">${B(ctx, "nutrition_disclaimer")}</p>
    <div class="cta-row">
      <a class="btn btn-wa" href="${wa(ctx, msg)}"${ext}>${waIcon()} Ainda não és sócio? Fala connosco</a>
      <a class="btn btn-ghost-dark" href="/planos">Ver planos</a>
    </div>
  </div>
</section>
${finalCta(ctx, "/nutricao", msg)}`;
  return layout(ctx, {
    title: "Nutri\xE7\xE3o e plano alimentar personalizado",
    description: "FitGroupStudio Nutrition: plano alimentar personalizado e acompanhamento alimentar digital, integrado com o teu treino. Exclusivo para s\xF3cios do FitGroupStudio em Rio Maior.",
    path: "/nutricao",
    body,
    waMsg: msg,
    ogImage: `${ctx.base}/og-nutricao.png`,
    jsonLd: [{
      "@context": "https://schema.org",
      "@type": "Service",
      name: "FitGroupStudio Nutrition",
      serviceType: "Acompanhamento alimentar",
      provider: { "@id": `${ctx.base}/#estudio` },
      areaServed: { "@type": "City", name: "Rio Maior" },
      url: `${ctx.base}/nutricao`,
      description: "Plataforma digital de acompanhamento alimentar, exclusiva para s\xF3cios do FitGroupStudio."
    }]
  });
}
__name(nutrition, "nutrition");
async function plans(ctx) {
  const plans2 = await loadPlans(ctx);
  const pc = priceCampaign(plans2, ctx.site.settings);
  const body = html`${pageHead("Planos e mensalidades", "Um plano para a tua rotina.", "Escolhe o plano, envia o pedido e a nossa equipa trata da ades\xE3o contigo. N\xE3o h\xE1 pagamentos no site.")}
${pc ? html`<section class="section section-tight campaign-inline"><div class="wrap campaign-grid">
  <div>
    <p class="kicker kicker-accent">Os preços vão aumentar</p>
    <h2 class="h-lg">Garante a tua mensalidade ao valor atual.</h2>
    <p>Em ${pc.changeLabel.replace(/^1 de /, "")} entram em vigor os novos valores das mensalidades FitGroupStudio. Inscreve-te até ${pc.lastDayLabel} e aproveita os preços atuais.</p>
    ${countdown(pc)}
    <p class="fine">Preços atuais válidos para adesões até ${pc.lastDayLabel}. As condições aplicáveis às mensalidades seguintes são confirmadas no momento da adesão.</p>
  </div>
  ${comparison(plans2, pc)}
</div></section>` : ""}
<section class="section section-tight"><div class="wrap">
  <div class="plan-grid">${plans2.map((p) => planCard(p, ctx))}</div>
</div></section>
${nutUrl(ctx) ? html`<section class="section section-tight"><div class="wrap"><div class="nut-band">
  <div><p class="kicker kicker-accent">Incluído na tua inscrição</p><h2 class="h-lg">FitGroupStudio Nutrition</h2><p>Todos os sócios com a inscrição ativa têm acesso à plataforma de acompanhamento alimentar: plano alimentar personalizado, diário e evolução.</p></div>
  <div class="nut-band-cta"><a class="btn btn-light" href="/nutricao">Conhecer a plataforma ${icon("arrow")}</a></div>
</div></div></section>` : ""}
<section class="section section-paper" id="condicoes"><div class="wrap grid-2">
  <div><h2 class="h-lg">Condições de todos os planos</h2><ul class="checks"><li>Sem fidelização</li><li>Avaliação física inicial incluída</li><li>Reavaliações incluídas</li><li>Acesso às aulas de acordo com o plano contratado</li>${nutUrl(ctx) ? html`<li>Acesso à plataforma FitGroupStudio Nutrition</li>` : ""}<li>Adesão tratada pela nossa equipa: envias o pedido e contactamos-te. Não há pagamentos no site.</li></ul></div>
  <div><h2 class="h-lg">Períodos de cada plano</h2><dl class="plan-periods">${plans2.map((p) => html`<dt>${p.name}</dt><dd>${p.hours_included}</dd>`)}</dl></div>
</div></section>
${finalCta(ctx, "/planos", "Ol\xE1! Gostava de saber mais sobre os planos do FitGroupStudio.")}`;
  return layout(ctx, { title: "Planos e mensalidades", description: "Planos Livre de Tr\xE2nsito, Manh\xE3s, Almo\xE7o e Fins de semana e feriados no FitGroupStudio em Rio Maior. Sem fideliza\xE7\xE3o, com avalia\xE7\xE3o f\xEDsica inclu\xEDda.", path: "/planos", body, waMsg: "Ol\xE1! Gostava de saber mais sobre os planos do FitGroupStudio." });
}
__name(plans, "plans");
async function about(ctx) {
  const team = await all(ctx.env, "SELECT * FROM instructors WHERE active = 1 AND show_public = 1 ORDER BY sort");
  const sec = /* @__PURE__ */ __name((k, t) => B(ctx, k).trim() ? html`<section class="about-block"><h2 class="h-lg">${t}</h2>${md(B(ctx, k))}</section>` : "", "sec");
  const gallery = lines(B(ctx, "about_photos"));
  const body = html`${pageHead("Sobre n\xF3s", "Mais do que treinar. \xC9 evoluir.", "Um espa\xE7o onde o treino \xE9 acompanhado, a motiva\xE7\xE3o \xE9 partilhada e cada pessoa tem objetivos pr\xF3prios.", gallery.length > 6 ? gallery[6] : gallery[1])}
<section class="section section-tight"><div class="wrap about-grid">
  <div class="about-lead"><p class="intro">O FitGroupStudio não é um ginásio tradicional. É um estúdio de aulas de grupo, treino personalizado e acompanhamento nutricional, onde qualquer pessoa pode começar — seja qual for a sua condição física.</p></div>
  <div>
    ${sec("about_history", "A nossa hist\xF3ria")}
    ${sec("about_mission", "Miss\xE3o")}
    ${sec("about_vision", "Vis\xE3o")}
    ${sec("about_values", "Valores")}
    ${sec("about_philosophy", "Filosofia de treino")}
    ${sec("about_difference", "Diferente de um gin\xE1sio tradicional")}
    ${sec("about_facilities", "Instala\xE7\xF5es")}
  </div>
</div></section>
<section class="section section-dark" aria-labelledby="dentro-t">
  <div class="wrap inside">
    <div class="inside-copy">
      <p class="kicker kicker-accent">Por dentro</p>
      <h2 class="h-xl" id="dentro-t">O FitGroupStudio por dentro.</h2>
      <p class="intro">Dezasseis segundos de aulas reais: Bike, Treino Funcional, HIIT, Híbrido, Step, Zumba, TRX e GAP. Sem atores e sem encenação — são os nossos sócios a treinar.</p>
      <a class="btn btn-accent btn-lg" href="/aula-experimental?from=/sobre-nos">Marcar aula experimental</a>
    </div>
    <figure class="inside-video"><video controls muted playsinline preload="none" poster="${MONTAGE.poster}" width="720" height="900" aria-label="Montagem com excertos das aulas do FitGroupStudio"><source src="${MONTAGE.src}" type="video/mp4"></video><figcaption>Vídeo sem som. Excertos de 2 segundos de cada modalidade.</figcaption></figure>
  </div>
</section>
${gallery.length ? html`<section class="section section-tight"><div class="wrap mosaic">${(gallery.length > 5 ? gallery.slice(1, 6) : gallery).map((id, i) => html`<figure class="m${i}">${photo(id, "O est\xFAdio e as aulas do FitGroupStudio")}</figure>`)}</div></section>` : ""}
${team.length ? html`<section class="section section-paper"><div class="wrap"><p class="kicker">Equipa</p><h2 class="h-xl">Quem te acompanha.</h2>${md(B(ctx, "about_team"))}
  <div class="team">${team.map((p) => html`<figure>${p.photo_id ? photo(p.photo_id, p.name) : html`<div class="avatar" aria-hidden="true">${p.name.split(" ").map((x) => x[0]).slice(0, 2).join("")}</div>`}<figcaption><strong>${p.name}</strong><span>${p.role_title || ""}</span>${p.bio ? html`<p>${p.bio}</p>` : ""}</figcaption></figure>`)}</div></div></section>` : ""}
${finalCta(ctx, "/sobre-nos")}`;
  return layout(ctx, { title: "Sobre n\xF3s", description: "Conhece o FitGroupStudio: est\xFAdio de aulas de grupo, treino personalizado e nutri\xE7\xE3o em Rio Maior. Treino acompanhado, para todos os n\xEDveis.", path: "/sobre-nos", body });
}
__name(about, "about");
async function faq(ctx) {
  const faqs = await all(ctx.env, "SELECT * FROM faqs WHERE active = 1 ORDER BY sort");
  const body = html`${pageHead("Perguntas frequentes", "Tudo o que precisas de saber antes de come\xE7ar.")}
<section class="section section-tight"><div class="wrap narrow faq-list">
  ${faqs.map((f) => html`<details><summary><span class="cat">${f.category}</span>${f.question}</summary>${md(f.answer)}</details>`)}
</div></section>${finalCta(ctx, "/perguntas-frequentes")}`;
  return layout(ctx, {
    title: "Perguntas frequentes",
    description: "Primeira aula, experi\xEAncia, hor\xE1rios, mensalidades, fideliza\xE7\xE3o, reservas e localiza\xE7\xE3o do FitGroupStudio em Rio Maior.",
    path: "/perguntas-frequentes",
    body,
    jsonLd: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }]
  });
}
__name(faq, "faq");
function legal(ctx, key, title, path) {
  const body = html`${pageHead("Informa\xE7\xE3o legal", title)}<section class="section section-tight"><div class="wrap narrow prose">${md(B(ctx, key))}</div></section>`;
  return layout(ctx, { title, path, body });
}
__name(legal, "legal");
function notFound(ctx) {
  const body = html`${pageHead("Erro 404", "P\xE1gina n\xE3o encontrada", "A p\xE1gina que procuras n\xE3o existe ou mudou de s\xEDtio.")}
<section class="section section-tight"><div class="wrap cta-row"><a class="btn btn-dark" href="/">Ir para a página inicial</a><a class="btn btn-accent" href="/aula-experimental">Marcar aula experimental</a></div></section>`;
  return layout(ctx, { title: "P\xE1gina n\xE3o encontrada", path: ctx.url.pathname, body, noindex: true });
}
__name(notFound, "notFound");
function errorPage(ctx, title, msg) {
  const body = html`${pageHead("Ups", title, msg)}<section class="section section-tight"><div class="wrap cta-row"><a class="btn btn-dark" href="/">Página inicial</a><a class="btn btn-accent" href="${wa(ctx)}">Falar no WhatsApp</a></div></section>`;
  return layout(ctx, { title, path: ctx.url.pathname, body, noindex: true });
}
__name(errorPage, "errorPage");

// src/site/promo.ts
var PROMO = {
  path: "/promocao-janeiro",
  code: "promocao-janeiro-2027",
  name: "Promo\xE7\xE3o de janeiro 2027",
  startDay: "2026-12-27",
  // primeiro dia da campanha (quem se inscreve ainda em dezembro fica logo com a campanha de janeiro; dezembro não tem oferta própria)
  endLocal: "2027-01-31T00:00",
  // hora de Lisboa: termina no fim do dia 30 de janeiro
  wa: "Ol\xE1! Vi a campanha de janeiro do FitGroupStudio e gostaria de saber mais informa\xE7\xF5es.",
  // Formulário oficial de inscrição na Regybox (o mesmo que a equipa envia por mensagem). Pode ser mudado em Painel > Configurações.
  regybox: "https://www.regyfit.com/admin2/modulos/crm/site_integrations/novo_registo.php?id_box=2025&id_int=2&acs=0bd8a456de2c02389801337d77857e89&lang=pt&site=nh"
};
var WA_QS = [
  ["promocao", "calendar", "Como funciona a promo\xE7\xE3o de janeiro?", "Ol\xE1! Gostaria de saber mais sobre a promo\xE7\xE3o de janeiro do FitGroupStudio, incluindo o valor da inscri\xE7\xE3o, as mensalidades gratuitas e o desconto de mar\xE7o."],
  ["aulas", "users", "Que aulas t\xEAm dispon\xEDveis?", "Ol\xE1! Gostaria de conhecer as modalidades e os hor\xE1rios das aulas do FitGroupStudio."],
  ["pt", "target", "Como funcionam as duas sess\xF5es de PT gr\xE1tis?", "Ol\xE1! Gostaria de saber como posso usufruir das duas sess\xF5es de treino personalizado gratuitas da promo\xE7\xE3o de janeiro."],
  ["app", "leaf", "Como funciona a app de acompanhamento alimentar?", "Ol\xE1! Gostaria de saber mais sobre a FitGroupStudio Nutrition e o acompanhamento alimentar inclu\xEDdo na promo\xE7\xE3o."],
  ["visita", "pin", "Posso visitar o est\xFAdio?", "Ol\xE1! Gostaria de visitar o FitGroupStudio e conhecer o espa\xE7o. Como posso combinar uma visita?"]
];
var WA_DIRECT = "Ol\xE1! Gostaria de falar diretamente com a equipa do FitGroupStudio.";
var HEROES = { A: { title: "2027 come\xE7a com uma decis\xE3o. A tua!" }, B: { title: "Come\xE7a a treinar por apenas 25\u20AC!" } };
var HERO_ATIVO = "A";
var V = "7";
var DEADLINE = lisbonLocalToIso(PROMO.endLocal);
function clock(ctx) {
  const t = ["localhost", "127.0.0.1"].includes(ctx.url.hostname) ? Date.parse(ctx.url.searchParams.get("agora") || "") : NaN;
  return isNaN(t) ? Date.now() : t;
}
__name(clock, "clock");
var isOpen = /* @__PURE__ */ __name((ctx) => clock(ctx) < Date.parse(DEADLINE), "isOpen");
var inDecember = /* @__PURE__ */ __name((ctx) => clock(ctx) < Date.parse("2027-01-01T00:00:00Z"), "inDecember");
var PROMO_GOALS = {
  perder_peso: ["Perder peso", "perder_peso"],
  tonificar: ["Tonificar", "tonificar"],
  saude: ["Melhorar a sa\xFAde", "condicao_fisica"],
  comecar: ["Come\xE7ar a treinar", "comecar"],
  mobilidade: ["Melhorar a postura e a mobilidade", "mobilidade"],
  conhecer: ["Conhecer as aulas", "outro"],
  outro: ["Outro", "outro"]
};
function tracking(ctx) {
  const s = ctx.site.settings;
  const pixel = /^\d{10,20}$/.test(s.meta_pixel_id || "") ? s.meta_pixel_id : "";
  const ga = /^G-[A-Z0-9]{6,14}$/.test(s.ga4_id || "") ? s.ga4_id : "";
  return { pixel, ga, any: !!(pixel || ga) };
}
__name(tracking, "tracking");
function csp(ctx) {
  const t = tracking(ctx);
  if (!t.any) return void 0;
  const fb = t.pixel ? " https://www.facebook.com" : "", ga = t.ga ? " https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com" : "";
  return `default-src 'self'; img-src 'self' data:${fb}${ga}; style-src 'self' 'unsafe-inline'; script-src 'self' https://challenges.cloudflare.com${t.pixel ? " https://connect.facebook.net" : ""}${t.ga ? " https://www.googletagmanager.com" : ""}; frame-src https://www.google.com https://challenges.cloudflare.com; connect-src 'self'${fb}${t.pixel ? " https://connect.facebook.net" : ""}${ga}; form-action 'self'${fb}; base-uri 'self'; frame-ancestors 'none'`;
}
__name(csp, "csp");
var ext2 = raw(' rel="noopener" target="_blank"');
var IMG = {
  grupo: "5cdce5bef803e52977b54f7b730df6d28bb9bc8af919caee4d215ce2a7b9a72c",
  equipa: "5ffc6d8603dd4b9cacae6dee7c75735339ca7369808799c393de82b7efcd179d",
  maos: "fda3ab812485720eb5d558b83a6a35105997a5bd4644e44e217891d0f82ead57",
  sala: "eb0b8b680c69907fcb0cceb1e9d0f18fe6686f243a476c8754575a52617492e3",
  bola: "8b1a0da6e4ee46c93e860bbfca62301525d4833abc3377d500a63312cefcdffd",
  zumba: "80b09809b3ddfa06c71dc7370c9483a2f44f8d579c68e9ec957a458bdfac8d04",
  instrutor: "98a0345921d73e0afc2d4360e46749d461ab546fc362368a587d51f8081230ed"
};
var pic = /* @__PURE__ */ __name((id, alt, w, h, sizes, full = 1200) => html`<img src="${mediaUrl(id)}&w=640" srcset="${mediaUrl(id)}&w=640 640w, ${mediaUrl(id)} ${full}w" sizes="${sizes}" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async">`, "pic");
var ptPic = /* @__PURE__ */ __name((alt) => html`<picture><source type="image/avif" srcset="/img/promo/pt-acao.avif"><img src="/img/promo/pt-acao.webp" alt="${alt}" width="540" height="640" loading="lazy" decoding="async"></picture>`, "ptPic");
var ART = {
  pt: '<path d="M22 32h20M16 20v24M10 25v14M48 20v24M54 25v14M22 24v16M42 24v16"/>',
  one: '<circle cx="32" cy="17" r="8"/><path d="M16 54V44a12 12 0 0 1 12-12h8a12 12 0 0 1 12 12v10"/>',
  duo: '<circle cx="21" cy="19" r="7"/><circle cx="44" cy="19" r="7"/><path d="M7 53v-8a11 11 0 0 1 11-11h6a11 11 0 0 1 9 5 11 11 0 0 1 9-5h4a11 11 0 0 1 11 11v8M32 53v-8"/>',
  shirt: '<path d="M23 10 8 18l5 13 7-3v26h24V28l7 3 5-13-15-8c-1.500 5-5 7-9 7s-7.500-2-9-7Z"/>',
  bag: '<path d="M8 27h48v22a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5V27Z"/><path d="M21 34v-12a11 11 0 0 1 22 0v12M8 40h48M28 37h8v6h-8z"/>',
  app: '<rect x="18" y="7" width="28" height="50" rx="6"/><path d="M28 13h8M25 41c0-9 5-15 15-16-1 11-6 16-15 16Zm0 6 8-12"/>'
};
var art = /* @__PURE__ */ __name((n) => raw(`<svg class="p-art" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[n]}</svg>`), "art");
var signupUrl = /* @__PURE__ */ __name((ctx) => /^https:\/\/[^\s"<>]+$/.test(ctx.site.settings.regybox_signup_url || "") ? ctx.site.settings.regybox_signup_url : PROMO.regybox, "signupUrl");
var beforeStart = /* @__PURE__ */ __name((ctx) => clock(ctx) < Date.parse(`${PROMO.startDay}T00:00:00Z`), "beforeStart");
var join = /* @__PURE__ */ __name((ctx, label, cls = "") => beforeStart(ctx) ? html`<a class="p-btn ${cls}" href="#contacto">Quero ser avisado</a>` : html`<a class="p-btn ${cls}" href="${signupUrl(ctx)}" rel="noopener" data-join>${label}</a>`, "join");
var talk = /* @__PURE__ */ __name((ctx, label, cls = "") => html`<a class="p-btn p-btn-wa ${cls}" href="${waLink(ctx.site.settings.whatsapp, PROMO.wa)}"${ext2} data-wa="campanha">${waIcon()}${label}</a>`, "talk");
function countdown2(ctx) {
  const s = Math.max(0, Math.floor((Date.parse(DEADLINE) - clock(ctx)) / 1e3));
  const p = /* @__PURE__ */ __name((n) => String(n).padStart(2, "0"), "p");
  return html`<div class="p-count" data-countdown="${DEADLINE}" role="timer" aria-label="Tempo que falta até ao fim da promoção">
  <div><b data-cd="d">${Math.floor(s / 86400)}</b><span>dias</span></div><div><b data-cd="h">${p(Math.floor(s / 3600) % 24)}</b><span>horas</span></div><div><b data-cd="m">${p(Math.floor(s / 60) % 60)}</b><span>minutos</span></div><div><b data-cd="s">${p(s % 60)}</b><span>segundos</span></div>
</div>`;
}
__name(countdown2, "countdown");
var list = /* @__PURE__ */ __name((xs) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`, "list");
var faq2 = /* @__PURE__ */ __name((names, plans2, december) => [
  ["Quanto custa a inscri\xE7\xE3o?", "25\u20AC no total: 10\u20AC de seguro anual e 15\u20AC de taxa de inscri\xE7\xE3o, paga uma \xFAnica vez. O pagamento \xE9 feito por MB WAY."],
  ["O que inclui a promo\xE7\xE3o?", "Janeiro e fevereiro sem mensalidade, mar\xE7o com 50% de desconto, duas sess\xF5es de treino personalizado, acesso \xE0 FitGroupStudio Nutrition, T-shirt e saco FitGroupStudio."],
  ["Quando \xE9 v\xE1lida a campanha?", "De 27 de dezembro de 2026 a 30 de janeiro de 2027, para novas inscri\xE7\xF5es."],
  ...december ? [["Posso inscrever-me j\xE1 em dezembro?", "Sim, a partir de 27 de dezembro. Pagas s\xF3 os 25\u20AC da inscri\xE7\xE3o e do seguro e ficas logo com toda a campanha: janeiro e fevereiro sem mensalidade e mar\xE7o com 50% de desconto."]] : [],
  ["Quando come\xE7o a pagar mensalidade?", "Em mar\xE7o, com 50% de desconto. As mensalidades s\xE3o cobradas por d\xE9bito direto entre os dias 1 e 3 de cada m\xEAs."],
  ["A partir de abril, quanto vou pagar?", `A mensalidade do plano que escolheres.${plans2 ? ` Para quem se inscreve at\xE9 30 de janeiro: ${plans2}.` : ""} N\xE3o h\xE1 fideliza\xE7\xE3o.`],
  ["Preciso de experi\xEAncia para come\xE7ar?", "N\xE3o. Podes come\xE7ar sem experi\xEAncia e sem estar em forma. A equipa acompanha-te desde o in\xEDcio."],
  ["As aulas s\xE3o acompanhadas?", "Sim. Todas as aulas de grupo s\xE3o acompanhadas por instrutor."],
  ["Que modalidades existem?", `${list(names)}.`],
  ["Como funcionam as duas sess\xF5es de PT gratuitas?", "S\xE3o duas sess\xF5es de treino personalizado inclu\xEDdas na campanha, para come\xE7ares com orienta\xE7\xE3o individual de um instrutor."],
  ["Como funciona a FitGroupStudio Nutrition?", "Fazes uma avalia\xE7\xE3o f\xEDsica com um instrutor. Com o teu consentimento, a app recebe esses dados e ajusta o teu planeamento alimentar."],
  ["Posso visitar o est\xFAdio?", "Sim. Fala connosco pelo WhatsApp para combinar uma visita."],
  ["Onde fica o FitGroupStudio?", "No Pavilh\xE3o Multiusos de Rio Maior, Sala 31, com estacionamento \xE0 porta."],
  ["Os pre\xE7os v\xE3o aumentar em fevereiro?", "Sim. As mensalidades para novas inscri\xE7\xF5es aumentam a partir de 1 de fevereiro de 2027."],
  ["Os atuais s\xF3cios tamb\xE9m recebem esta promo\xE7\xE3o?", "N\xE3o. A campanha \xE9 exclusiva para novas inscri\xE7\xF5es. Os atuais s\xF3cios mant\xEAm os valores e as condi\xE7\xF5es atuais."]
], "faq");
var _a3;
function shell(ctx, o) {
  const s = ctx.site.settings;
  const canonical = `${ctx.base}${PROMO.path}`;
  const wa2 = waLink(s.whatsapp, o.open ? PROMO.wa : s.whatsapp_default_msg);
  const t = tracking(ctx);
  const nav = [["#oferta", "A oferta"], ["#estudio", "O est\xFAdio"], ["#modalidades", "As aulas"], ["#whatsapp", "D\xFAvidas"]];
  const logo2 = !s.logo_id ? html`<b>FitGroupStudio</b>` : html`<img src="${mediaUrl(s.logo_id)}&w=640" alt="FitGroupStudio" width="121" height="46">`;
  return html(_a3 || (_a3 = __template(['<!doctype html>\n<html lang="pt-PT">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<title>', '</title>\n<meta name="description" content="', '">\n<link rel="canonical" href="', '">\n', '\n<meta property="og:type" content="website"><meta property="og:locale" content="pt_PT"><meta property="og:site_name" content="FitGroupStudio">\n<meta property="og:title" content="', '"><meta property="og:description" content="', '"><meta property="og:url" content="', '">\n<meta property="og:image" content="', "/img/promo/og.jpg?v=", '"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Campanha de janeiro de 2027 do FitGroupStudio, em Rio Maior">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="theme-color" content="#070707">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" sizes="64x64"><link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>\n', '\n<link rel="stylesheet" href="/css/promo.css?v=', '">\n<script type="application/ld+json">', "<\/script>\n</head>\n<body", '>\n<a class="p-skip" href="#conteudo">Saltar para o conte\xFAdo</a>\n<header class="p-header"><div class="p-wrap">\n  <a class="p-logo" href="', '/" aria-label="FitGroupStudio, p\xE1gina inicial">', "</a>\n  ", '\n</div></header>\n<main id="conteudo">', '</main>\n<footer class="p-footer"><div class="p-wrap">\n  <div class="p-foot-top">', '<ul><li><a href="', '/">fitgroupstudio.pt</a></li>', "", "", '</ul></div>\n  <ul class="p-legal"><li>\xA9 ', ' FitGroupStudio, Rio Maior</li><li><a href="/privacidade">Privacidade</a></li><li><a href="/cookies">Cookies</a></li><li><a href="/tratamento-de-dados">Tratamento de dados</a></li><li><a href="/termos">Termos</a></li><li><a href="https://www.livroreclamacoes.pt"', ">Livro de Reclama\xE7\xF5es</a></li>", '</ul>\n</div></footer>\n<aside aria-label="Contacto r\xE1pido"><a class="p-wa" href="', '"', ' data-wa="campanha" aria-label="Falar connosco pelo WhatsApp">', "</a></aside>\n", "\n", "\n", "\n", '\n<script src="/js/promo.js?v=', '" defer><\/script>\n</body>\n</html>'])), o.title, o.desc, canonical, o.noindex ? raw('<meta name="robots" content="noindex">') : raw('<meta name="robots" content="index,follow,max-image-preview:large">'), o.title, o.desc, canonical, ctx.url.origin, V, o.open ? raw('<link rel="preload" as="image" type="image/avif" media="(min-width: 1000px)" href="/img/promo/hero-d.avif" fetchpriority="high"><link rel="preload" as="image" type="image/avif" media="(max-width: 999px)" href="/img/promo/hero-m.avif" fetchpriority="high">') : "", V, raw(JSON.stringify([gymJsonLd(ctx), ...o.jsonLd || []]).replace(/</g, "\\u003c")), t.any ? html` data-pixel="${t.pixel}" data-ga="${t.ga}"` : "", ctx.base, logo2, o.open ? html`<nav aria-label="Secções da página"><details class="p-menu"><summary aria-label="Menu"><i></i><i></i></summary><ul>${nav.map(([h, l]) => html`<li><a href="${h}">${l}</a></li>`)}</ul></details></nav>
  ${join(ctx, "Inscrever-me", "p-btn-s")}` : "", o.body, logo2, ctx.base, s.instagram ? html`<li><a href="${s.instagram}"${ext2}>Instagram</a></li>` : "", s.facebook ? html`<li><a href="${s.facebook}"${ext2}>Facebook</a></li>` : "", s.mobile ? html`<li><a href="tel:+351${s.mobile.replace(/\D/g, "")}">${s.mobile}</a></li>` : "", lisbonParts().day.slice(0, 4), ext2, t.any ? html`<li><button type="button" data-consent-open>Preferências de cookies</button></li>` : "", wa2, ext2, waIcon(), o.open ? html`<aside class="p-bar" data-bar aria-label="Inscrição e contacto">${join(ctx, "Aproveitar promo\xE7\xE3o", "p-btn-s")}${talk(ctx, "WhatsApp", "p-btn-s")}</aside>` : "", t.any ? html`<section class="p-consent" data-consent hidden aria-label="Cookies"><p>Queremos usar cookies ${t.pixel && t.ga ? "da Meta e da Google" : t.pixel ? "da Meta" : "da Google"} para medir os resultados desta campanha. Só são ativados se aceitares. <a href="/cookies">Saber mais</a></p><div><button type="button" class="p-btn p-btn-s p-btn-line" data-consent-set="0">Recusar</button><button type="button" class="p-btn p-btn-s p-btn-line" data-consent-set="1">Aceitar</button></div></section>` : "", o.open ? html`<dialog class="p-zoom" id="zoom" aria-label="Horário das aulas ampliado"><button type="button" data-zoom-close aria-label="Fechar">${icon("x")}</button><div tabindex="0"></div></dialog>` : "", videoDialog(), V);
}
__name(shell, "shell");
function leadForm(ctx, f, e) {
  const v = /* @__PURE__ */ __name((k) => f?.get(k) || "", "v");
  const inv2 = /* @__PURE__ */ __name((k) => raw(` aria-describedby="e-${k}"${e[k] ? ' aria-invalid="true"' : ""}`), "inv");
  const err2 = /* @__PURE__ */ __name((k) => html`<p class="p-err" id="e-${k}">${e[k] || ""}</p>`, "err");
  return html`<form class="p-form" method="post" action="${PROMO.path}#contacto" novalidate data-lead>
  <p class="p-alert" role="alert" data-alert${Object.keys(e).length ? "" : raw(" hidden")}>${e._form || (Object.keys(e).length ? "Falta corrigir os campos assinalados." : "")}</p>
  <div class="p-field"><label for="name">Nome</label><input id="name" name="name" autocomplete="name" required maxlength="120" value="${v("name")}"${inv2("name")}>${err2("name")}</div>
  <div class="p-field"><label for="phone">Número de telemóvel</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" value="${v("phone")}"${inv2("phone")}>${err2("phone")}</div>
  <div class="p-field"><label for="email">Email <span>(opcional)</span></label><input id="email" name="email" type="email" inputmode="email" autocomplete="email" maxlength="200" value="${v("email")}"${inv2("email")}>${err2("email")}</div>
  <div class="p-field"><label for="goal">Qual é o teu principal objetivo?</label><select id="goal" name="goal" required${inv2("goal")}><option value="">Escolhe uma opção</option>${Object.entries(PROMO_GOALS).map(([k, [l]]) => html`<option value="${k}"${v("goal") === k ? raw(" selected") : ""}>${l}</option>`)}</select>${err2("goal")}</div>
  <div class="p-field p-wide"><label for="message">Mensagem <span>(opcional)</span></label><textarea id="message" name="message" rows="2" maxlength="1000" aria-describedby="h-message">${v("message")}</textarea><p class="p-hint" id="h-message">Não incluas informação de saúde.</p></div>
  <label class="p-check p-wide"><input type="checkbox" name="trial" value="1"${v("trial") === "1" ? raw(" checked") : ""}><span>Quero marcar uma aula experimental</span></label>
  <div class="p-wide">${consentBlock(ctx, f, e)}</div>
  ${attributionFields(ctx.url, PROMO.path)}
  <div class="p-wide">${turnstile(ctx)}</div>
  <button class="p-btn p-btn-dark p-wide" type="submit">${beforeStart(ctx) ? "Quero ser avisado" : "Quero ser contactado"}</button>
</form>`;
}
__name(leadForm, "leadForm");
var success = /* @__PURE__ */ __name(() => html`<div class="p-ok" tabindex="-1" data-ok>${icon("check", "p-ok-ic")}<h3>Obrigado pelo teu interesse!</h3><p>Recebemos os teus dados. A equipa FitGroupStudio entrará em contacto contigo para te ajudar a dar o primeiro passo.</p></div>`, "success");
async function promoPage(ctx, f = null, e = {}, status = 200) {
  if (!isOpen(ctx)) return closedPage(ctx);
  const s = ctx.site.settings;
  const [types, quotes, sched] = await Promise.all([
    all(ctx.env, `SELECT t.slug, t.name, t.summary, t.photo_id FROM class_types t WHERE t.active = 1 AND t.archived = 0
      AND EXISTS (SELECT 1 FROM class_schedules c WHERE c.class_type_id = t.id AND c.published = 1)
      ORDER BY (SELECT COUNT(*) FROM class_schedules c WHERE c.class_type_id = t.id AND c.published = 1) DESC, t.sort`),
    all(ctx.env, "SELECT * FROM testimonials WHERE active = 1 AND consent_confirmed = 1 ORDER BY sort LIMIT 6"),
    all(ctx.env, "SELECT s.weekday, s.start_time, t.name FROM class_schedules s JOIN class_types t ON t.id = s.class_type_id AND t.active = 1 AND t.archived = 0 WHERE s.published = 1 ORDER BY s.weekday, s.start_time")
  ]);
  const prices = ctx.site.plans.map((p) => ({ name: p.name, ...planPrice(p) })).filter((p) => p.future !== null);
  const geo = encodeURIComponent(`${s.lat},${s.lng}`);
  const sent = ctx.url.searchParams.get("enviado") === "1";
  const reviews = /^https:\/\/[^\s"<>]+$/.test(s.google_reviews_url || "") ? s.google_reviews_url : "";
  const questions = faq2(types.map((t) => t.name), prices.map((p) => `${p.name} ${euro(p.current)}`).join(", "), inDecember(ctx));
  const hero = HEROES[ctx.url.searchParams.get("titulo") === "B" ? "B" : HERO_ATIVO];
  const main = types.filter((t) => t.photo_id), more = types.filter((t) => !t.photo_id);
  const period2 = /* @__PURE__ */ __name((name, days, ok) => {
    const r = sched.filter(ok).map((x) => x.start_time).sort();
    return { name, days, n: r.length, from: r[0], to: r[r.length - 1] };
  }, "period");
  const week = /* @__PURE__ */ __name((x) => x.weekday <= 5, "week");
  const periods = [
    period2("Manh\xE3", "Segunda a sexta", (x) => week(x) && x.start_time < "12:00"),
    period2("Almo\xE7o", "Segunda a sexta", (x) => week(x) && x.start_time >= "12:00" && x.start_time < "17:00"),
    period2("Tarde", "Segunda a sexta", (x) => week(x) && x.start_time >= "17:00"),
    period2("Fins de semana e feriados", "S\xE1bado e domingo", (x) => !week(x))
  ].filter((p) => p.n);
  const ticks = /* @__PURE__ */ __name((xs, cls = "") => html`<ul class="p-ticks ${cls}">${xs.map((x) => html`<li>${icon("check")}${x}</li>`)}</ul>`, "ticks");
  const body = html`
<section class="p-hero" aria-labelledby="hero-t">
  <div class="p-hero-media">
    <picture><source media="(min-width: 1000px)" type="image/avif" srcset="/img/promo/hero-d.avif"><source media="(min-width: 1000px)" srcset="/img/promo/hero-d.webp"><source type="image/avif" srcset="/img/promo/hero-m.avif"><img src="/img/promo/hero-m.webp" alt="Aula real no FitGroupStudio, em Rio Maior" width="480" height="600" fetchpriority="high"></picture>
    <video muted loop playsinline preload="none" data-hero data-src="/video/montagem.mp4" data-src-m="/video/promo-hero-m.mp4" aria-hidden="true" tabindex="-1"></video>
  </div>
  <div class="p-wrap p-hero-in">
    <div class="p-hero-t"><p class="p-kick"><span>FitGroupStudio | Rio Maior</span>Campanha especial de janeiro 2027</p>
      <h1 id="hero-t">${hero.title}</h1>
      <p class="p-lead">Começa a treinar com acompanhamento profissional e aproveita uma oferta especial de adesão.</p>
      <button type="button" class="p-pause" data-hero-toggle hidden aria-label="Pausar vídeo">${icon("pause")}</button></div>
    <div class="p-offer">
      <p class="p-now"><b>25€</b><span>Inscrição + seguro</span></p>
      <ul class="p-months" aria-label="Mensalidades"><li><span>Janeiro</span><b>0€</b><small>mensalidade</small></li><li><span>Fevereiro</span><b>0€</b><small>mensalidade</small></li><li><span>Março</span><b>−50%</b><small>de desconto</small></li></ul>
      <ul class="p-plus" aria-label="Também incluído"><li>${art("pt")}<span><b>2 sessões de PT</b> grátis</span></li><li>${art("app")}<span>App <b>Nutrition</b></span></li><li>${art("shirt")}<span>T-shirt</span></li><li>${art("bag")}<span>Saco</span></li></ul>
    </div>
    <div class="p-hero-c"><div class="p-ctas">${join(ctx, "Quero aproveitar a promo\xE7\xE3o")}${talk(ctx, "Tenho d\xFAvidas. Falar pelo WhatsApp")}</div>
    <p class="p-fine">Exclusiva para novas inscrições, de 27/12/2026 a 30/01/2027.</p></div>
  </div>
</section>

<section class="p-sec p-paper" id="oferta" aria-labelledby="oferta-t" data-seen="promo_offer_view"><div class="p-wrap">
  <h2 id="oferta-t" class="p-title">Por apenas 25€, começas com muito mais.</h2>
  <div class="p-bento">
    <article class="c-25"><h3>Inscrição + seguro</h3><p>10€ de seguro anual e 15€ de inscrição, paga uma única vez.</p><b>25€</b></article>
    <article class="c-0"><h3>Janeiro</h3><p>Mensalidade gratuita</p><b>0€</b></article>
    <article class="c-0"><h3>Fevereiro</h3><p>Mensalidade gratuita</p><b>0€</b></article>
    <article class="c-half"><h3>Março</h3><p>Metade da mensalidade</p><b>−50%</b></article>
    <article class="c-gift">${art("pt")}<h3>2 sessões de PT gratuitas</h3></article>
    <article class="c-gift">${art("app")}<h3>Acesso à app Nutrition</h3></article>
    <article class="c-gift">${art("shirt")}<h3>T-shirt oficial</h3></article>
    <article class="c-gift">${art("bag")}<h3>Saco oficial</h3></article>
  </div>
  ${inDecember(ctx) ? html`<p class="p-after"><strong>Inscreve-te entre 27 e 31 de dezembro: pagas só a inscrição e o seguro e ficas logo com a campanha de janeiro.</strong></p>` : ""}
  <p class="p-after">A partir de abril aplica-se a mensalidade normal do plano escolhido. Sem fidelização.</p>
</div></section>

<section class="p-pt" id="beneficios" aria-labelledby="pt-t">
  <figure>${ptPic("S\xF3cia em treino personalizado no FitGroupStudio")}</figure>
  <div class="p-pt-t"><h2 id="pt-t">Não começas sozinho. Começas acompanhado!</h2>
    <p class="p-lead"><strong>Com a tua inscrição recebes duas sessões de treino personalizado gratuitas.</strong> É a oportunidade de conheceres melhor os teus objetivos, receberes orientação profissional e começares a treinar com acompanhamento.</p>
    ${ticks(["Duas sess\xF5es gratuitas", "Acompanhamento por instrutor", "Orienta\xE7\xE3o individual", "Apoio nos primeiros passos"])}
    ${join(ctx, "Quero as minhas duas sess\xF5es gr\xE1tis")}</div>
</section>

<section class="p-sec p-dark p-nut" id="app-nutrition" aria-labelledby="nut-t" data-seen="promo_nutrition_view"><div class="p-wrap">
  <div class="p-nut-t"><h2 id="nut-t">Treino e alimentação. Uma abordagem mais completa.</h2>
    <p class="p-lead">Com a tua inscrição tens acesso à FitGroupStudio Nutrition, a aplicação exclusiva de acompanhamento alimentar do FitGroupStudio.</p></div>
  <figure class="p-phones"><div class="p-phone"><img src="/img/promo/app-entrada.webp" width="484" height="984" loading="lazy" decoding="async" alt="Ecrã de entrada da FitGroupStudio Nutrition: o teu plano alimentar, incluído na tua inscrição"></div><img class="p-mock" src="/img/nutricao/plano.webp" width="640" height="1258" loading="lazy" decoding="async" alt="Imagem ilustrativa do plano do dia na aplicação, com as refeições organizadas"><figcaption>Ecrã de entrada real e imagem ilustrativa do plano, com dados de exemplo.</figcaption></figure>
  <ol class="p-flow">
    <li><h3>Marcas a tua avaliação</h3><p>Fazes uma avaliação física com um instrutor.</p></li>
    <li><h3>A avaliação fica disponível na app</h3><p>Com o teu consentimento, a app recebe os dados recolhidos no estúdio.</p></li>
    <li><h3>A app personaliza o planeamento</h3><p>Quando chega uma nova avaliação, a app ajusta o teu plano alimentar.</p></li>
  </ol>
  <div class="p-nut-e"><p class="p-shout">A nossa equipa avalia. A nossa app personaliza. Tu começas a evoluir.</p>
    ${join(ctx, "Quero acesso \xE0 Nutrition")}
    <p class="p-fine">A app é uma ferramenta de apoio. Não substitui aconselhamento médico ou nutricional individual, sobretudo em caso de doença, gravidez ou medicação.</p></div>
</div></section>

<section class="p-sec p-paper" id="estudio" aria-labelledby="why-t"><div class="p-wrap p-why">
  <div class="p-why-t"><h2 id="why-t">Um estúdio onde não és apenas mais um número.</h2>
    <p class="p-lead">Um espaço próximo, familiar e profissional, onde treinas acompanhado e descobres novas modalidades. <strong>Não precisas de experiência. Não precisas de estar em forma.</strong> A nossa equipa ajuda-te a dar o primeiro passo.</p></div>
  <div class="p-pics is-2"><figure>${pic(IMG.grupo, "S\xF3cios e instrutor do FitGroupStudio depois de uma aula", 1280, 1024, "(min-width: 1000px) 720px, 92vw", 1280)}</figure><figure>${pic(IMG.instrutor, "Instrutor a orientar uma aula de Step", 960, 720, "(min-width: 1000px) 500px, 92vw", 960)}</figure></div>
  <ul class="p-has">${[["users", "Aulas de grupo com instrutor"], ["target", "Treino personalizado"], ["chart", "Avalia\xE7\xF5es f\xEDsicas"], ["check", "Acompanhamento profissional"]].map(([i, t]) => html`<li>${icon(i)}${t}</li>`)}</ul>
</div></section>

<section class="p-sec p-dark" id="modalidades" aria-labelledby="mod-t">
  <div class="p-wrap p-mods-t"><h2 id="mod-t">Encontra o treino que te motiva.</h2>
    <div class="p-arrows" data-arrows hidden><button type="button" data-dir="-1" aria-label="Modalidades anteriores">${icon("arrow")}</button><button type="button" data-dir="1" aria-label="Mais modalidades">${icon("arrow")}</button></div></div>
  <ul class="p-mods" tabindex="0" aria-label="Modalidades" data-mods>${main.map((t) => html`<li class="m-${t.slug}">${pic(t.photo_id, "", 480, 640, "(min-width: 1000px) 270px, 52vw", 720)}<div><h3>${t.name}</h3><p>${t.summary}</p></div>${CLASS_VIDEOS[t.slug] ? html`<button type="button" data-video="${videoSrc(t.slug)}" data-poster="${posterSrc(t.slug)}" data-title="Aula de ${t.name}" aria-label="Ver vídeo da aula de ${t.name}">${icon("play")}</button>` : ""}</li>`)}</ul>
  <div class="p-wrap p-mods-e">${more.length ? html`<p class="p-also"><strong>E ainda</strong> ${list(more.map((t) => t.name))}. Todas as aulas de grupo são acompanhadas por instrutor.</p>` : ""}
    <a class="p-btn p-btn-line" href="#horario-completo" data-open-sched>Consultar horários</a></div>
</section>

<section class="p-sec" id="horario" aria-labelledby="hor-t"><div class="p-wrap">
  <h2 id="hor-t" class="p-title">Encontra o horário certo para ti.</h2>
  <ul class="p-periods">${periods.map((p) => html`<li><h3>${p.name}</h3><p class="p-hours">${p.from}<small> às </small>${p.to}</p><p>Início das aulas, ${p.days.toLowerCase()}. ${p.n} por semana.</p></li>`)}</ul>
  <details class="p-fold is-light" id="horario-completo" data-sched><summary><span>Ver o horário completo, a partir de 4 de janeiro de 2027</span><i aria-hidden="true"></i></summary><div>
    <a class="p-sched" href="/img/promo/horario-jan-2027.webp" target="_blank" data-zoom><picture><source type="image/avif" srcset="/img/promo/horario-jan-2027.avif"><img src="/img/promo/horario-jan-2027.webp" alt="Mapa semanal de aulas a partir de 4 de janeiro de 2027. O mesmo horário está em texto, por dia, a seguir à imagem." width="1254" height="1060" loading="lazy" decoding="async"></picture><span>Ampliar horário</span></a>
    <div class="p-days">${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<details><summary>${WEEKDAYS[d]}<i aria-hidden="true"></i></summary><ul>${sched.filter((x) => x.weekday === d).map((x) => html`<li><time>${x.start_time}</time>${x.name}</li>`)}</ul></details>`)}</div>
  </div></details>
</div></section>

<section class="p-sec p-paper" id="treino-personalizado" aria-labelledby="types-t"><div class="p-wrap">
  <h2 id="types-t" class="p-title">Acompanhamento à medida dos teus objetivos.</h2>
  <div class="p-types"><article>${art("one")}<div><h3>PT Individual</h3><p>Treino personalizado individual, com acompanhamento exclusivo de um instrutor.</p></div></article>
    <article>${art("duo")}<div><h3>PT Duo</h3><p>Treino personalizado para duas pessoas, acompanhado por um instrutor.</p></div></article></div>
  <p class="p-after">A campanha de janeiro inclui duas sessões gratuitas de treino personalizado.</p>
</div></section>

<section class="p-sec p-who" id="para-quem" aria-labelledby="quem-t"><div class="p-wrap">
  <figure>${pic(IMG.maos, "Grupo a juntar as m\xE3os depois do treino", 1086, 1318, "(min-width: 1000px) 520px, 92vw", 1086)}</figure>
  <div><h2 id="quem-t">Não importa onde estás. Importa onde queres chegar.</h2>
    <p class="p-lead">O FitGroupStudio é para pessoas que:</p>
    <ul>${["querem perder peso", "querem tonificar o corpo", "t\xEAm uma vida sedent\xE1ria", "querem melhorar a sa\xFAde", "nunca treinaram", "procuram motiva\xE7\xE3o", "querem melhorar a postura e a mobilidade"].map((x) => html`<li>${x}</li>`)}</ul>
    <p class="p-lead"><strong>Não precisas de ser atleta. Não precisas de estar em forma. Só precisas de começar.</strong></p></div>
</div></section>

<section class="p-sec p-paper" id="testemunhos" aria-labelledby="test-t"><div class="p-wrap">
  <h2 id="test-t" class="p-title">Pessoas reais. Experiências reais.</h2>
  ${quotes.length ? html`<div class="p-quotes">${quotes.map((q) => html`<figure>${q.photo_id ? pic(q.photo_id, q.author, 96, 96, "96px", 720) : ""}<blockquote>${q.quote}</blockquote><figcaption><strong>${q.author}</strong>${q.detail ? html`<span>${q.detail}</span>` : ""}</figcaption></figure>`)}</div>` : ""}
  <div class="p-pics"><figure>${pic(IMG.equipa, "S\xF3cias e instrutoras junto \xE0 bandeira do FitGroupStudio", 960, 1280, "(min-width: 1000px) 820px, 92vw", 960)}</figure><figure>${pic(IMG.bola, "Grupo de s\xF3cios com o instrutor depois do treino", 960, 1280, "(min-width: 1000px) 400px, 46vw", 960)}</figure><figure>${pic(IMG.zumba, "Aula de dan\xE7a no est\xFAdio com luzes coloridas", 720, 900, "(min-width: 1000px) 400px, 46vw", 720)}</figure></div>
  <p class="p-social">${reviews ? html`<a class="p-link" href="${reviews}"${ext2}>Ler avaliações no Google ${icon("arrow")}</a>` : ""}${s.instagram ? html`<a class="p-link" href="${s.instagram}"${ext2}>Ver o dia a dia no Instagram ${icon("arrow")}</a>` : ""}</p>
</div></section>

<section class="p-sec p-last" id="urgencia" aria-labelledby="last-t"><div class="p-wrap">
  <div><h2 id="last-t">Janeiro é o último mês para garantir os valores atuais!</h2>
    <p class="p-lead">A campanha é exclusiva para novas inscrições e decorre de 27 de dezembro de 2026 a 30 de janeiro de 2027. <strong>A partir de 1 de fevereiro, as mensalidades para novas inscrições vão aumentar.</strong> Os atuais sócios mantêm as condições atuais.</p></div>
  <div class="p-last-c">${countdown2(ctx)}
    <ul class="p-recap">${["25\u20AC inscri\xE7\xE3o + seguro", "Janeiro sem mensalidade", "Fevereiro sem mensalidade", "Mar\xE7o com 50% de desconto", "2 sess\xF5es de PT gr\xE1tis", "App Nutrition", "T-shirt", "Saco"].map((x) => html`<li>${icon("check")}${x}</li>`)}</ul>
    ${join(ctx, "Garantir a minha promo\xE7\xE3o", "p-btn-dark p-btn-l")}</div>
  ${prices.length ? html`<details class="p-fold is-light"><summary><span>Comparar os valores antes e depois de 1 de fevereiro</span><i aria-hidden="true"></i></summary><div class="p-prices"><table>
    <caption>Mensalidades para novas inscrições</caption>
    <thead><tr><th scope="col">Plano</th><th scope="col">Se te inscreveres até 31 de janeiro</th><th scope="col">A partir de 1 de fevereiro</th></tr></thead>
    <tbody>${prices.map((p) => html`<tr><th scope="row">${p.name}</th><td class="is-now" data-l="Até 31 jan.">${euro(p.current)}<small>/mês</small></td><td data-l="Desde 1 fev.">${euro(p.future)}<small>/mês</small></td></tr>`)}</tbody></table></div></details>` : ""}
</div></section>

<section class="p-sec p-step" id="inscricao" aria-labelledby="step-t"><div class="p-wrap">
  <div><h2 id="step-t">Estás a um passo de começar!</h2>
    <p class="p-lead">${beforeStart(ctx) ? "As inscri\xE7\xF5es da campanha abrem a 27 de dezembro, na plataforma Regybox. At\xE9 l\xE1, deixa o teu contacto e avisamos-te." : "A tua inscri\xE7\xE3o \xE9 feita na plataforma Regybox, que abre a partir desta p\xE1gina."}</p></div>
  <div class="p-prep"><h3>${beforeStart(ctx) ? "Prepara para o dia da inscri\xE7\xE3o" : "Prepara antes de abrir"}</h3>${ticks(["Os teus dados pessoais", "O teu telem\xF3vel e email", "O teu IBAN, para o d\xE9bito direto"])}
    ${join(ctx, "Continuar para a inscri\xE7\xE3o", "p-btn-l")}</div>
  <dl><div><dt>${beforeStart(ctx) ? "Na inscri\xE7\xE3o" : "Agora"}</dt><dd>25€ por MB WAY. O número está no formulário.</dd></div><div><dt>Março</dt><dd>Metade da mensalidade, por débito direto.</dd></div><div><dt>Desde abril</dt><dd>A mensalidade do teu plano, cobrada entre os dias 1 e 3 de cada mês.</dd></div><div><dt>Fidelização</dt><dd>Nenhuma. Não há período mínimo.</dd></div></dl>
</div></section>

<section class="p-sec p-paper" id="whatsapp" aria-labelledby="ask-t"><div class="p-wrap p-help">
  <div class="p-ask"><h2 id="ask-t">Tens dúvidas? Estamos aqui para te ajudar.</h2><p>Escolhe o assunto que pretendes esclarecer e fala diretamente com a nossa equipa.</p>
    <ul>${WA_QS.map(([k, ic, t, m]) => html`<li><a href="${waLink(s.whatsapp, m)}"${ext2} data-wa="${k}">${icon(ic)}<span>${t}</span>${icon("arrow", "ic p-go")}</a></li>`)}</ul>
    <a class="p-btn p-btn-wa" href="${waLink(s.whatsapp, WA_DIRECT)}"${ext2} data-wa="direto">${waIcon()}Prefiro falar diretamente</a></div>
  <div class="p-card" id="contacto" data-form-in>${sent ? success() : html`${beforeStart(ctx) ? html`<h2>As inscrições abrem a 27 de dezembro.</h2><p class="p-form-i">Deixa o teu contacto e a nossa equipa avisa-te.</p>` : html`<h2>Ainda não estás pronto para te inscrever?</h2><p class="p-form-i">Deixa o teu contacto e a nossa equipa ajuda-te.</p>`}${leadForm(ctx, f, e)}`}</div>
  ${sent ? "" : html`<template data-ok-tpl>${success()}</template>`}
</div></section>

<section class="p-sec" id="perguntas" aria-labelledby="faq-t"><div class="p-wrap"><h2 id="faq-t" class="p-title">Perguntas frequentes</h2>
  <div class="p-faq">${[questions.slice(0, 7), questions.slice(7)].map((col) => html`<div>${col.map(([q, a]) => html`<details name="faq"><summary>${q}<i aria-hidden="true"></i></summary><p>${a}</p></details>`)}</div>`)}</div></div></section>

<section class="p-sec p-paper" id="contactos" aria-labelledby="loc-t"><div class="p-wrap p-loc">
  <div><h2 id="loc-t">Estamos perto de ti!</h2>
    <address><strong>FitGroupStudio</strong><br>Pavilhão Multiusos de Rio Maior<br>Sala 31<br>Av. Dr. Mário Soares<br>${s.postal_code} ${s.city}</address>
    <p class="p-park">${icon("car")}Estacionamento à porta</p>
    <a class="p-btn p-btn-dark" href="https://www.google.com/maps/dir/?api=1&destination=${geo}"${ext2} data-map-go>${icon("pin")}Como chegar</a></div>
  <div class="p-map" data-map="https://www.google.com/maps?q=${geo}&z=16&output=embed">${pic(IMG.sala, "Sala de treino do FitGroupStudio", 960, 1280, "(min-width: 1000px) 700px, 100vw", 960)}<div><button type="button" class="p-btn p-btn-s" data-map-load>Mostrar mapa</button><p>O mapa é da Google e só carrega se o pedires.</p></div></div>
</div></section>`;
  return page(shell(ctx, {
    title: "Promo\xE7\xE3o Janeiro 2027 | FitGroupStudio Rio Maior",
    desc: "Come\xE7a a treinar no FitGroupStudio em Rio Maior. Inscri\xE7\xE3o e seguro por 25\u20AC, janeiro e fevereiro sem mensalidade, mar\xE7o com 50% de desconto e duas sess\xF5es de PT gr\xE1tis.",
    open: true,
    body,
    jsonLd: [
      { "@context": "https://schema.org", "@type": "Offer", "@id": `${ctx.base}${PROMO.path}#oferta`, name: "Campanha de janeiro de 2027 para novas inscri\xE7\xF5es", url: `${ctx.base}${PROMO.path}`, price: "25.00", priceCurrency: "EUR", validFrom: PROMO.startDay, priceValidUntil: "2027-01-30", availabilityEnds: DEADLINE, description: "Inscri\xE7\xE3o e seguro por 25\u20AC, com janeiro e fevereiro sem mensalidade e mar\xE7o com 50% de desconto.", eligibleCustomerType: "Novas inscri\xE7\xF5es", offeredBy: { "@id": `${ctx.base}/#estudio` } },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: questions.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }
    ]
  }), { status, csp: csp(ctx), headers: { "Cache-Control": status === 200 && !sent ? "public, max-age=60" : "no-store" } });
}
__name(promoPage, "promoPage");
function closedPage(ctx, status = 200) {
  const s = ctx.site.settings;
  const body = html`<section class="p-closed"><div class="p-wrap"><h1>A promoção de janeiro terminou.</h1><p class="p-lead">As inscrições continuam abertas. Consulta os planos em vigor ou marca uma aula experimental para conheceres o estúdio.</p>
  <div class="p-ctas"><a class="p-btn" href="/planos">Ver planos</a><a class="p-btn p-btn-line" href="/aula-experimental?from=${PROMO.path}">Marcar aula experimental</a><a class="p-btn p-btn-line" href="${waLink(s.whatsapp, s.whatsapp_default_msg)}"${ext2}>${waIcon()}Falar pelo WhatsApp</a></div></div></section>`;
  return page(shell(ctx, { title: "A promo\xE7\xE3o de janeiro terminou | FitGroupStudio", desc: "A campanha de janeiro de 2027 do FitGroupStudio terminou. Consulta os planos em vigor.", open: false, noindex: true, body }), { status, headers: { "Cache-Control": "no-store" } });
}
__name(closedPage, "closedPage");
async function submitPromo(ctx) {
  const ajax = ctx.req.headers.get("X-Requested-With") === "fetch";
  const fail = /* @__PURE__ */ __name((f2, e2, status) => ajax ? json({ ok: false, errors: e2 }, status) : promoPage(ctx, f2, e2, status), "fail");
  const origin = ctx.req.headers.get("Origin");
  if (origin && origin !== "null" && origin !== ctx.url.origin) throw new HttpError(403, "Pedido inv\xE1lido.");
  if (!isOpen(ctx)) return ajax ? json({ ok: false, closed: true, errors: { _form: "A promo\xE7\xE3o de janeiro j\xE1 terminou." } }, 410) : closedPage(ctx, 410);
  const f = await readForm(ctx.req);
  const e = {};
  const c = validateContact(f, e);
  const goal = PROMO_GOALS[str(f, "goal", 30)];
  if (!goal) e.goal = "Escolhe o teu principal objetivo.";
  if (Object.keys(e).length) return fail(f, e, 422);
  try {
    await guardPublicForm(ctx.req, ctx.env, f, "promo", 30);
  } catch (x) {
    if (!(x instanceof HttpError)) throw x;
    return fail(f, { _form: x.status === 429 ? "Recebemos v\xE1rios pedidos seguidos desta liga\xE7\xE3o. Tenta mais tarde ou fala connosco pelo WhatsApp." : "N\xE3o foi poss\xEDvel enviar. Espera uns segundos e tenta outra vez." }, x.status === 429 ? 429 : 422);
  }
  const done = /* @__PURE__ */ __name((created, trial2) => ajax ? json({ ok: true, created, trial: trial2 }) : redirect(`${PROMO.path}?enviado=1#contacto`), "done");
  const trial = f.get("trial") === "1";
  const own = str(f, "message", 1e3);
  const dup = await first(ctx.env, `SELECT l.id FROM leads l JOIN consent_records r ON r.subject_type = 'lead' AND r.subject_id = l.id
    WHERE l.phone = ? AND l.anonymized_at IS NULL AND r.source_page = ? AND r.created_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 minutes') LIMIT 1`, c.phone, PROMO.path);
  const newTrial = trial && !!dup && !await first(ctx.env, "SELECT 1 AS x FROM booking_requests WHERE lead_id = ? AND status IN ('pedido','agendada')", dup.id);
  if (dup && !own && !newTrial) return done(false, trial);
  await run(ctx.env, "INSERT OR IGNORE INTO campaigns (name, code, description, starts_on, ends_on, active) VALUES (?, ?, ?, '2026-12-27', '2027-01-30', 1)", PROMO.name, PROMO.code, "Pedidos da p\xE1gina /promocao-janeiro");
  const camp = await first(ctx.env, "SELECT id FROM campaigns WHERE code = ?", PROMO.code);
  const attr = await attribution(ctx, f);
  attr.source_page = PROMO.path;
  attr.campaign_id = camp?.id ?? attr.campaign_id;
  const message = [`[${PROMO.name}] Objetivo: ${goal[0]}.`, beforeStart(ctx) ? "Quer ser avisado da abertura das inscri\xE7\xF5es (27 de dezembro)." : "", trial ? "Quer marcar aula experimental." : "", own ? `Mensagem: ${own}` : ""].filter(Boolean).join(" ");
  const { id, stmts, reused } = await upsertLead(ctx, { ...c, goal: goal[1], message, form: trial ? "aula_experimental" : "adesao" }, attr, f, "promo\xE7\xE3o de janeiro");
  if (reused) {
    stmts.push(ctx.env.DB.prepare("UPDATE leads SET campaign_id = COALESCE(campaign_id, ?) WHERE id = ?").bind(attr.campaign_id, id));
    stmts.push(taskStmt(ctx.env, id, AUTO.novo, inHours(24)));
  }
  if (trial) stmts.push(ctx.env.DB.prepare("INSERT INTO booking_requests (lead_id) SELECT ?1 WHERE NOT EXISTS (SELECT 1 FROM booking_requests WHERE lead_id = ?1 AND status IN ('pedido','agendada'))").bind(id));
  if (!dup) stmts.push(ctx.env.DB.prepare("INSERT INTO events_daily (day, event, path, count) VALUES (?, 'promo_submit', ?, 1) ON CONFLICT(day, event, path) DO UPDATE SET count = count + 1").bind(lisbonParts().day, PROMO.path));
  if (trial && (!dup || newTrial)) stmts.push(ctx.env.DB.prepare("INSERT INTO events_daily (day, event, path, count) VALUES (?, 'promo_trial', ?, 1) ON CONFLICT(day, event, path) DO UPDATE SET count = count + 1").bind(lisbonParts().day, PROMO.path));
  await ctx.env.DB.batch(stmts);
  await notifyAdmin(ctx.env, ctx.base, "Novo pedido da promo\xE7\xE3o de janeiro.");
  await mailLead(ctx, `Novo pedido da promo\xE7\xE3o de janeiro${trial ? " (aula experimental)" : ""}`, c, [["Objetivo", goal[0]], ["Aula experimental", trial ? "Sim" : "N\xE3o"], ...beforeStart(ctx) ? [["Pedido", "Quer ser avisado da abertura das inscri\xE7\xF5es (27 de dezembro)"]] : [], ["Mensagem", own]], `/admin/leads/${id}`);
  return done(!dup, trial);
}
__name(submitPromo, "submitPromo");

// src/index.ts
async function sitemap(ctx) {
  const types = await ctx.env.DB.prepare("SELECT slug FROM class_types WHERE active = 1 AND archived = 0").all();
  const paths = [
    "/",
    "/aulas-de-grupo",
    "/horarios",
    "/treino-personalizado",
    "/nutricao",
    "/planos",
    "/sobre-nos",
    "/contactos",
    "/perguntas-frequentes",
    "/aula-experimental",
    ...lisbonParts().day <= "2027-01-30" ? [PROMO.path] : [],
    "/privacidade",
    "/cookies",
    "/tratamento-de-dados",
    "/termos",
    ...(types.results || []).map((t) => `/aulas-de-grupo/${t.slug}`)
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${ctx.base}${p}</loc></url>`).join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
__name(sitemap, "sitemap");
function robots(base) {
  return new Response(`User-agent: *
Allow: /
Disallow: /admin
Disallow: /obrigado
Disallow: /aderir
Disallow: /interesse

Sitemap: ${base}/sitemap.xml
`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
__name(robots, "robots");
async function hit(req, env, url) {
  try {
    const body = await req.json().catch(() => ({}));
    let ref = "";
    try {
      ref = body.r ? new URL(body.r).hostname.replace(/^www\./, "") : "";
    } catch {
      ref = "";
    }
    if (ref === url.hostname) return new Response(null, { status: 204 });
    const ch = detectChannel(String(body.u || "").slice(0, 60), ref);
    await run(env, "INSERT INTO visits_daily (day, channel, count) VALUES (?, ?, 1) ON CONFLICT(day, channel) DO UPDATE SET count = count + 1", lisbonParts().day, ch);
  } catch {
  }
  return new Response(null, { status: 204 });
}
__name(hit, "hit");
var EVENTS = /* @__PURE__ */ new Set(["click_whatsapp", "click_experimental_class", "form_start", "click_membership", "click_personal_training", "click_nutrition", "click_schedule", "click_phone", "click_email", "play_video", "promo_view", "promo_cta", "promo_regybox", "promo_trial", "promo_wa_promocao", "promo_wa_aulas", "promo_wa_pt", "promo_wa_app", "promo_wa_visita", "promo_wa_avaliacao", "promo_wa_direto", "promo_wa_campanha", "promo_offer_view", "promo_nutrition_view", "promo_rb_ig_ads", "promo_rb_fb_ads", "promo_rb_social", "promo_rb_whatsapp", "promo_rb_google", "promo_rb_direto", "promo_rb_outro"]);
async function ev(req, env, url) {
  try {
    const origin = req.headers.get("Origin");
    if (origin && origin !== url.origin) return new Response(null, { status: 204 });
    const body = await req.json().catch(() => ({}));
    const e = String(body.e || "");
    const path = String(body.p || "/").replace(/[^a-z0-9\/-]/gi, "").slice(0, 80) || "/";
    if (EVENTS.has(e)) await run(env, "INSERT INTO events_daily (day, event, path, count) VALUES (?, ?, ?, 1) ON CONFLICT(day, event, path) DO UPDATE SET count = count + 1", lisbonParts().day, e, path);
  } catch {
  }
  return new Response(null, { status: 204 });
}
__name(ev, "ev");
async function publicRoutes(ctx) {
  const { req, url } = ctx;
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : "/";
  const m = req.method;
  if (m === "POST") {
    if (path === "/aula-experimental") return submitTrial(ctx);
    if (path === "/aderir") return submitInterest(ctx, "adesao");
    if (path === "/interesse") return submitInterest(ctx, "servico");
    if (path === "/contactos") return submitContact(ctx);
    if (path === PROMO.path) return submitPromo(ctx);
    return null;
  }
  if (m !== "GET" && m !== "HEAD") return null;
  const cache = { headers: { "Cache-Control": "public, max-age=60" } };
  switch (path) {
    case "/":
      return page(await home(ctx), cache);
    case "/aulas-de-grupo":
      return page(await classes(ctx), cache);
    case "/horarios":
      return page(await schedule(ctx), cache);
    case "/treino-personalizado":
      return page(await personal(ctx), cache);
    case "/nutricao":
      return page(await nutrition(ctx), cache);
    case "/acompanhamento-alimentar":
      return redirect("/nutricao", 301);
    case "/planos":
      return page(await plans(ctx), cache);
    case "/sobre-nos":
      return page(await about(ctx), cache);
    case "/perguntas-frequentes":
      return page(await faq(ctx), cache);
    case PROMO.path:
      return promoPage(ctx);
    case "/contactos":
      return contactPage(ctx);
    case "/aula-experimental":
      return trialForm(ctx);
    case "/aderir":
      return interestForm(ctx, "adesao");
    case "/interesse":
      return interestForm(ctx, "servico");
    case "/obrigado":
      return thanks(ctx);
    case "/privacidade":
      return page(legal(ctx, "legal_privacy", "Pol\xEDtica de privacidade", path), cache);
    case "/cookies":
      return page(legal(ctx, "legal_cookies", "Pol\xEDtica de cookies", path), cache);
    case "/tratamento-de-dados":
      return page(legal(ctx, "legal_data", "Informa\xE7\xE3o sobre tratamento de dados", path), cache);
    case "/termos":
      return page(legal(ctx, "legal_terms", "Termos de utiliza\xE7\xE3o", path), cache);
    case "/sitemap.xml":
      return sitemap(ctx);
  }
  const OLD_SLUGS = { "booty-abs": "gluteo-abs", "core-arms": "abs-bracos", "full-booty": "gluteo", "upper-crush": "bracos" };
  const mm = path.match(/^\/aulas-de-grupo\/([a-z0-9-]{1,60})$/);
  if (mm && OLD_SLUGS[mm[1]]) return redirect(`/aulas-de-grupo/${OLD_SLUGS[mm[1]]}`, 301);
  if (mm) {
    const r = await classDetail(ctx, mm[1]);
    return r ? page(r, cache) : null;
  }
  return null;
}
__name(publicRoutes, "publicRoutes");
async function runDaily(env, base, today) {
  const r = await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('last_daily_run', ?1) ON CONFLICT(key) DO UPDATE SET value = ?1 WHERE value <> ?1").bind(today).run();
  if (!r.meta.changes) return;
  const promote = env.DB.prepare("UPDATE membership_plans SET price_cents = next_price_cents, next_price_cents = NULL, next_price_from = NULL WHERE next_price_cents IS NOT NULL AND next_price_from IS NOT NULL AND next_price_from <= ?").bind(today).run();
  await Promise.all([retentionJob(env), dailyAutomation(env, base), promote]);
}
__name(runDaily, "runDaily");
var index_default = {
  async fetch(req, env, exec) {
    const url = new URL(req.url);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (env.ASSETS && /^\/(css|js|fonts|img|video)\/|^\/(favicon\.svg|favicon\.ico|favicon\.png|apple-touch-icon\.png|icon-512\.png|og-default\.png|og-nutricao\.png)$/.test(url.pathname)) return env.ASSETS.fetch(req);
    if (!local && (req.method === "GET" || req.method === "HEAD")) {
      if (url.protocol === "http:" || url.hostname.startsWith("www.")) {
        return Response.redirect(`https://${url.hostname.replace(/^www\./, "")}${url.pathname}${url.search}`, 301);
      }
    }
    if (req.method === "GET" && !local && !/^\/(admin|api|media)(\/|$)/.test(url.pathname)) {
      return cachedPublic(req, env, exec, url, local);
    }
    return handle(req, env, exec, url, local);
  },
  async scheduled(_c2, env, exec) {
    exec.waitUntil(runDaily(env, (env.PUBLIC_BASE_URL || "").replace(/\/$/, ""), lisbonParts().day));
  }
};
var NO_EDGE_CACHE = /^\/(contactos|aula-experimental|aderir|interesse|obrigado|promocao-janeiro)\/?$/;
var FRESH_SECONDS = 300;
var STALE_SECONDS = 30 * 24 * 3600;
async function cachedPublic(req, env, exec, url, local) {
  const cache = globalThis.caches?.default;
  const freshKey = new Request(url.toString(), { method: "GET" });
  const staleKey = new Request(`${url.origin}/__reserva${url.pathname}${url.search}`, { method: "GET" });
  const edge = !NO_EDGE_CACHE.test(url.pathname);
  if (cache && edge) {
    const hitRes = await cache.match(freshKey).catch(() => void 0);
    if (hitRes) return hitRes;
  }
  let res = null;
  try {
    res = await handle(req, env, exec, url, local);
  } catch {
    res = null;
  }
  if (res && res.status < 500) {
    const ct = res.headers.get("Content-Type") || "";
    if (cache && res.status === 200 && /text\/html|xml|text\/plain/.test(ct)) {
      const body = await res.clone().arrayBuffer();
      const store = /* @__PURE__ */ __name((s) => {
        const h = new Headers(res.headers);
        h.set("Cache-Control", `public, max-age=${s}`);
        return new Response(body, { status: 200, headers: h });
      }, "store");
      if (edge) exec.waitUntil(cache.put(freshKey, store(FRESH_SECONDS)).catch(() => {
      }));
      exec.waitUntil(cache.put(staleKey, store(STALE_SECONDS)).catch(() => {
      }));
    }
    return res;
  }
  if (cache) {
    const old = await cache.match(staleKey).catch(() => void 0);
    if (old) {
      const h = new Headers(old.headers);
      h.set("Cache-Control", "public, max-age=60");
      h.set("X-FGS-Reserva", "cache");
      return new Response(old.body, { status: 200, headers: h });
    }
  }
  const snap = await snapshot(env, url);
  if (snap) return snap;
  return res || new Response("Ocorreu um erro inesperado. Tente novamente dentro de momentos.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
__name(cachedPublic, "cachedPublic");
async function snapshot(env, url) {
  if (!env.ASSETS) return null;
  const p = url.pathname.replace(/\/+$/, "") || "/";
  if (p === "/robots.txt") return robots((env.PUBLIC_BASE_URL || url.origin).replace(/\/$/, ""));
  const asset = p === "/" ? "/_snap/" : p === "/sitemap.xml" ? "/_snap/sitemap.xml" : `/_snap${p}`;
  if (!/^\/_snap(\/[a-z0-9-]+)*\/?(sitemap\.xml)?$/.test(asset)) return null;
  const a = await env.ASSETS.fetch(new Request(new URL(asset, url.origin))).catch(() => null);
  if (!a || !a.ok) return null;
  const xml = asset.endsWith(".xml");
  if (!xml && !(a.headers.get("Content-Type") || "").includes("text/html")) return null;
  if (xml) return new Response(a.body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300", "X-FGS-Reserva": "estatica" } });
  return page(await a.text(), { headers: { "Cache-Control": "public, max-age=60", "X-FGS-Reserva": "estatica" } });
}
__name(snapshot, "snapshot");
async function handle(req, env, exec, url, local) {
  try {
    if (url.pathname === "/api/hit" && req.method === "POST") return hit(req, env, url);
    if (url.pathname === "/api/ev" && req.method === "POST") return ev(req, env, url);
    if (url.pathname.startsWith("/media/")) return serveMedia(env, url.pathname.slice(7), req);
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return await handleAdmin(req, env, url, baseUrl(env, url));
    const site = await loadSite(env);
    const official = /^https:\/\/[a-z0-9.-]+$/i.test(site.settings.site_url || "") ? site.settings.site_url : "";
    const base = (official || env.PUBLIC_BASE_URL || url.origin).replace(/\/$/, "");
    const mainPagesHost = url.hostname.endsWith(".pages.dev") && url.hostname.split(".").length === 3;
    if (site.settings.redirect_to_official === "1" && official && url.origin !== official && mainPagesHost && !local && req.method === "GET") {
      return Response.redirect(official + url.pathname + url.search, 301);
    }
    if (url.pathname === "/robots.txt") return robots(base);
    const today = lisbonParts().day;
    if (site.settings.last_daily_run !== today) exec.waitUntil(runDaily(env, base, today));
    const ctx = { env, req, url, site, base, wait: /* @__PURE__ */ __name((p) => exec.waitUntil(p), "wait") };
    try {
      const r = await publicRoutes(ctx);
      if (r) return r;
      return page(notFound(ctx), { status: 404 });
    } catch (e) {
      if (e instanceof HttpError) return page(errorPage(ctx, e.status === 429 ? "Demasiados pedidos" : "N\xE3o foi poss\xEDvel concluir o pedido", e.message), { status: e.status });
      throw e;
    }
  } catch (e) {
    if (e instanceof HttpError) {
      return new Response(
        `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/css/admin.css"><main class="login-box"><h1>${e.status}</h1><p>${e.message.replace(/</g, "&lt;")}</p><p><a href="javascript:history.back()">Voltar</a> \xB7 <a href="/admin">Painel</a></p></main>`,
        { status: e.status, headers: { "Content-Type": "text/html; charset=utf-8", ...SECURITY_HEADERS, "X-Robots-Tag": "noindex" } }
      );
    }
    console.error(e);
    return new Response("Ocorreu um erro inesperado. Tente novamente dentro de momentos.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
__name(handle, "handle");
export {
  index_default as default
};
//# sourceMappingURL=index.js.map
