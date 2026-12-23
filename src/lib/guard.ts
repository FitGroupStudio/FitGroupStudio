// Anti-spam dos formulários públicos (gratuito): honeypot, tempo mínimo, limite por IP pseudonimizado e Turnstile opcional.
import { first, run } from "./db";
import { Env, Form, HttpError, sha256 } from "./util";

export async function guardPublicForm(req: Request, env: Env, form: Form, kind: string, perHour = 6) {
  // 1. Honeypot: campo invisível que só os robôs preenchem
  if ((form.get("website") || "").trim() !== "") throw new HttpError(400, "Pedido inválido.");
  // 2. Tempo mínimo de preenchimento (3 s) com carimbo emitido pela página
  const t = Number(form.get("_t") || "0");
  if (!t || Date.now() - t < 3000 || Date.now() - t > 6 * 3600e3) throw new HttpError(400, "Por favor, volte a submeter o formulário.");
  // 3. Limite por hora e por IP (6 por omissão) (o IP é guardado apenas como hash com sal e expira)
  const ip = req.headers.get("cf-connecting-ip") || "local";
  const hour = new Date().toISOString().slice(0, 13);
  const salt = env.HASH_SALT || (await first<any>(env, "SELECT value FROM settings WHERE key = 'hash_salt'"))?.value || "fgs";
  const key = await sha256(`${salt}|${kind}|${ip}|${hour}`);
  const row = await first<any>(env, "SELECT count FROM rate_limits WHERE key = ?", key);
  if (row && row.count >= perHour) throw new HttpError(429, "Recebemos vários pedidos seguidos. Tente mais tarde ou fale connosco pelo WhatsApp.");
  await run(env, "INSERT INTO rate_limits (key, count, expires_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = count + 1", key, new Date(Date.now() + 3600e3).toISOString());
  // 4. Cloudflare Turnstile (opcional, gratuito)
  if (env.TURNSTILE_SECRET) {
    const token = form.get("cf-turnstile-response") || "";
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
    });
    const j = (await r.json()) as { success?: boolean };
    if (!j.success) throw new HttpError(400, "Não foi possível confirmar que é uma pessoa. Tente novamente.");
  }
}

// Aviso ao administrador sem dados pessoais (apenas o tipo de pedido e a ligação ao painel).
export async function notifyAdmin(env: Env, base: string, text: string) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: `${text}\n${base}/admin/leads?status=novo`, disable_web_page_preview: true }),
    });
  } catch { /* falha silenciosa: o painel continua a mostrar o pedido */ }
}

// Email imediato ao dono do estúdio com os dados do pedido. Sai pelo Gmail dele, através de um Google Apps Script
// (docs/aviso-email.gs) cujo endereço está na definição "lead_webhook_url". Sem endereço, não faz nada.
export const WEBHOOK_RE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/;
export async function emailLead(url: string | undefined, d: { subject: string; replyTo?: string | null; rows: [string, string | null | undefined][]; phone?: string | null; panel: string }) {
  if (!url || !WEBHOOK_RE.test(url)) return;
  const wa = (d.phone || "").replace(/\D/g, "");
  const body = [...d.rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), "", ...(wa ? [`Responder pelo WhatsApp: https://wa.me/${wa}`] : []), `Ver no painel: ${d.panel}`].join("\n");
  const payload = JSON.stringify({ subject: d.subject.replace(/\s+/g, " ").slice(0, 200), body, replyTo: d.replyTo || "" });
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload });
      if (r.ok && (await r.text()).trim() === "ok") return;
    } catch { /* tenta outra vez */ }
  }
  console.error("Aviso por email não enviado. O pedido está guardado no painel."); // sem dados pessoais no registo
}
