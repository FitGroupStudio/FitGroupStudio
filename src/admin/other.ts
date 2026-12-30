// Pedidos de contacto, textos, configurações, utilizadores, RGPD, auditoria e media.
import { checkCsrf, requireRole } from "../lib/auth";
import { all, audit, first, run } from "../lib/db";
import { html, raw } from "../lib/html";
import { WEBHOOK_RE } from "../lib/guard";
import { fmtDate, HttpError, intOrNull, isEmail, json, nowIso, readForm, redirect, sha256, str } from "../lib/util";
import { imageField } from "./crud";
import { ACtx, adminPage, csrf, pager } from "./layout";
import { anonymizeLead } from "./leads";
import { createInvite } from "../lib/passkey";

// ---------- Pedidos de contacto ----------
export async function contactsList(ctx: ACtx) {
  const st = ctx.url.searchParams.get("estado") || "novo";
  const p = Math.max(1, intOrNull(ctx.url.searchParams.get("p")) || 1);
  const rows = await all<any>(ctx.env, "SELECT * FROM contact_requests WHERE anonymized_at IS NULL AND status = ? ORDER BY created_at DESC LIMIT 51 OFFSET ?", st, (p - 1) * 50);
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

export async function contactAction(ctx: ACtx, id: number) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const r = await first<any>(ctx.env, "SELECT * FROM contact_requests WHERE id = ? AND anonymized_at IS NULL", id);
  if (!r) throw new HttpError(404, "Pedido não encontrado.");
  const a = f.get("action");
  if (a === "tratado" || a === "arquivado") {
    await run(ctx.env, "UPDATE contact_requests SET status = ?, handled_by = ? WHERE id = ?", a, ctx.user.id, id);
    return redirect(`/admin/contactos?ok=${encodeURIComponent("Pedido atualizado.")}`);
  }
  if (a === "lead") {
    const lid = crypto.randomUUID();
    const mkt = await first<any>(ctx.env, "SELECT granted FROM consent_records WHERE subject_type = 'contacto' AND subject_id = ? AND purpose = 'marketing' ORDER BY id DESC", String(id));
    await ctx.env.DB.batch([
      ctx.env.DB.prepare("INSERT INTO leads (id, name, phone, email, message, form, channel, source_page, owner_id, marketing_consent) VALUES (?, ?, ?, ?, ?, 'contacto', 'direto', ?, ?, ?)")
        .bind(lid, r.name, r.contact, r.email, `${r.subject}: ${r.message}`.slice(0, 1000), r.source_page, ctx.user.id, mkt?.granted ? 1 : 0),
      ctx.env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status, user_id) VALUES (?, NULL, 'novo', ?)").bind(lid, ctx.user.id),
      ctx.env.DB.prepare("UPDATE contact_requests SET lead_id = ?, status = 'tratado', handled_by = ? WHERE id = ?").bind(lid, ctx.user.id, id),
      ctx.env.DB.prepare(`INSERT INTO consent_records (subject_type, subject_id, purpose, granted, policy_version, text_shown, source_page, created_at)
        SELECT 'lead', ?, purpose, granted, policy_version, text_shown, source_page, created_at FROM consent_records WHERE subject_type = 'contacto' AND subject_id = ?`).bind(lid, String(id)),
    ]);
    await audit(ctx.env, ctx.user.id, "converter_contacto", "leads", lid);
    return redirect(`/admin/leads/${lid}?ok=${encodeURIComponent("Lead criado a partir do pedido de contacto.")}`);
  }
  throw new HttpError(400, "Ação inválida.");
}

// ---------- Textos e imagens do site ----------
const BLOCKS: { group: string; items: [string, string, "text" | "textarea" | "images"][] }[] = [
  { group: "Página inicial", items: [["hero_kicker", "Sobretítulo", "text"], ["hero_title", "Título principal", "text"], ["hero_subtitle", "Subtítulo", "textarea"], ["hero_trust", "Frase de confiança (separar com ·)", "text"],
    ["value_title", "Proposta de valor — título", "text"], ["value_text", "Proposta de valor — texto", "textarea"], ["value_quote", "Frase de destaque", "text"], ["location_parking", "Estacionamento", "text"], ["location_access", "Indicações de acesso", "text"],
    ["differentiators", "Diferenciação (um por linha: Título|Descrição)", "textarea"], ["home_photos", "Fotografia da secção \"Porquê o FGS\" (usa a primeira)", "images"], ["groups_intro", "Introdução às aulas de grupo", "textarea"], ["pt_intro", "Introdução ao treino personalizado", "textarea"]] },
  { group: "Acompanhamento alimentar", items: [["nutrition_title", "Título", "text"], ["nutrition_home_title", "Título na página inicial", "text"], ["nutrition_home_text", "Texto na página inicial", "textarea"], ["nutrition_home_features", "Destaques na página inicial (um por linha)", "textarea"], ["nutrition_privacy", "Proteção de dados (texto)", "textarea"], ["nutrition_intro", "Subtítulo", "textarea"], ["nutrition_why", "Porque importa a alimentação", "textarea"], ["nutrition_disclaimer", "Aviso (não substitui nutricionista)", "textarea"], ["nutrition_body", "O que é", "textarea"], ["nutrition_features", "Funcionalidades (uma por linha: Título|Descrição)", "textarea"],
    ["nutrition_access", "Como aceder (um passo por linha: Título|Descrição)", "textarea"], ["nutrition_exclusive", "Condição de exclusividade", "text"], ["nutrition_screens", "Capturas de ecrã reais da aplicação", "images"]] },
  { group: "Sobre nós", items: [["about_history", "História", "textarea"], ["about_mission", "Missão", "textarea"], ["about_vision", "Visão", "textarea"], ["about_values", "Valores", "textarea"],
    ["about_philosophy", "Filosofia de treino", "textarea"], ["about_difference", "Diferença face a um ginásio", "textarea"], ["about_facilities", "Instalações", "textarea"], ["about_photos", "Fotografias das instalações", "images"], ["about_team", "Texto sobre a equipa", "textarea"]] },
  { group: "Mensagens", items: [["trial_success", "Mensagem após pedido de aula experimental", "textarea"]] },
  { group: "Páginas legais (validar juridicamente antes de publicar)", items: [["legal_privacy", "Política de privacidade", "textarea"], ["legal_cookies", "Política de cookies", "textarea"], ["legal_data", "Informação sobre tratamento de dados", "textarea"], ["legal_terms", "Termos de utilização", "textarea"]] },
];

export async function contentPage(ctx: ACtx) {
  requireRole(ctx.user, "admin");
  const rows = await all<any>(ctx.env, "SELECT key, value FROM content_blocks");
  const v: Record<string, string> = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return adminPage(ctx, "Textos e imagens", html`
<header class="page-title"><h1>Textos e imagens do site</h1></header>
<p class="intro">Nos textos longos pode usar: linhas começadas por "## " para títulos, "- " para listas, **negrito** e [texto](https://ligação). Deixe vazio para ocultar uma secção.</p>
<form method="post" action="/admin/conteudos" class="stack-list">${csrf(ctx)}
${BLOCKS.map((g) => html`<details class="card" ${g.group === "Página inicial" ? raw("open") : ""}><summary><h2>${g.group}</h2></summary><div class="form-grid">
  ${g.items.map(([k, label, type]) => type === "images" ? galleryField(k, label, v[k] || "") : type === "text"
    ? html`<div class="field wide"><label for="b-${k}">${label}</label><input id="b-${k}" name="${k}" value="${v[k] || ""}" maxlength="300"></div>`
    : html`<div class="field wide"><label for="b-${k}">${label}</label><textarea id="b-${k}" name="${k}" rows="${k.startsWith("legal_") ? 16 : 4}">${v[k] || ""}</textarea></div>`)}
</div></details>`)}
<div class="sticky-actions"><button class="btn btn-primary">Guardar textos</button></div>
</form>`);
}

function galleryField(name: string, label: string, value: string) {
  const ids = value.split("\n").filter((x) => /^[a-f0-9]{64}$/.test(x.trim()));
  return html`<div class="field wide gallery-field" data-gallery-field><p class="label">${label}</p>
  <div class="gallery-list">${ids.map((id) => html`<figure data-id="${id}"><img src="/media/${id}" alt=""><button type="button" class="btn btn-small btn-ghost" data-remove>Remover</button></figure>`)}</div>
  <textarea name="${name}" hidden>${ids.join("\n")}</textarea>
  <label class="btn btn-small">Adicionar imagens<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-gallery-upload></label></div>`;
}

export async function contentSave(ctx: ACtx) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req, 512 * 1024, 20000);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const keys = BLOCKS.flatMap((g) => g.items.map(([k]) => k));
  const stmts = keys.filter((k) => f.has(k)).map((k) =>
    ctx.env.DB.prepare("INSERT INTO content_blocks (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(k, (f.get(k) || "").slice(0, 20000), nowIso()));
  if (stmts.length) await ctx.env.DB.batch(stmts);
  await audit(ctx.env, ctx.user.id, "editar", "content_blocks");
  return redirect(`/admin/conteudos?ok=${encodeURIComponent("Textos guardados.")}`);
}

// ---------- Configurações ----------
const SETTINGS: [string, string, "text" | "image" | "textarea" | "color" | "check"][] = [
  ["studio_name", "Nome do estúdio", "text"], ["tagline", "Frase de apresentação", "text"], ["logo_id", "Logótipo", "image"],
  ["phone", "Telefone", "text"], ["mobile", "Telemóvel", "text"], ["whatsapp", "Número de WhatsApp (com indicativo, ex.: 351912345678)", "text"],
  ["whatsapp_default_msg", "Mensagem pré-preenchida do WhatsApp (geral)", "text"], ["email", "Email", "text"],
  ["address_line", "Morada", "text"], ["postal_code", "Código postal", "text"], ["city", "Localidade", "text"], ["lat", "Latitude (mapa)", "text"], ["lng", "Longitude (mapa)", "text"],
  ["opening_hours", "Horário de funcionamento (JSON)", "textarea"],
  ["instagram", "Instagram (URL)", "text"], ["facebook", "Facebook (URL)", "text"], ["youtube", "YouTube (URL)", "text"],
  ["regybox_url", "Link de reservas Regybox", "text"], ["nutrition_app_url", "Link da app FitGroupStudio Nutrition", "text"],
  ["show_instructors", "Mostrar instrutores nos horários", "check"],
  ["seo_title", "SEO — título da página inicial", "text"], ["seo_description", "SEO — descrição", "textarea"], ["og_image_id", "Imagem para partilhas (1200×630)", "image"],
  ["hero_image_id", "Imagem de fundo da página inicial", "image"], ["brand_color", "Cor de destaque", "color"],
  ["google_site_verification", "Google Search Console — código de verificação (meta tag)", "text"],
  ["meta_pixel_id", "Meta Pixel: ID (só na página da promoção, com consentimento)", "text"], ["ga4_id", "Google Analytics 4: ID, ex.: G-XXXXXXX (só na página da promoção, com consentimento)", "text"],
  ["regybox_signup_url", "Formulário de inscrição na Regybox (todos os botões de inscrição; vazio = ligação atual)", "text"],
  ["google_reviews_url", "Ligação para as avaliações no Google (página da promoção)", "text"],
  ["lead_webhook_url", "Email automático dos pedidos: endereço do Google Apps Script (ver docs/aviso-email.gs)", "text"],
  ["policy_version", "Versão da política de privacidade em vigor", "text"],
  ["retention_months_lost", "Retenção de leads não convertidos (meses sem atividade)", "text"], ["retention_months_contact", "Retenção de pedidos de contacto (meses)", "text"],
];

export async function settingsPage(ctx: ACtx, err?: string) {
  requireRole(ctx.user, "admin");
  const rows = await all<any>(ctx.env, "SELECT key, value FROM settings");
  const v: Record<string, string> = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return adminPage(ctx, "Configurações", html`
<header class="page-title"><h1>Configurações gerais</h1></header>
${err ? html`<p class="flash error">${err}</p>` : ""}
<form method="post" action="/admin/configuracoes" class="card form-grid">${csrf(ctx)}
${SETTINGS.map(([k, label, t]) => t === "image" ? imageField(k, label, v[k] || "") : t === "textarea"
  ? html`<div class="field wide"><label for="s-${k}">${label}</label><textarea id="s-${k}" name="${k}" rows="${k === "opening_hours" ? 6 : 3}">${v[k] || ""}</textarea>${k === "opening_hours" ? html`<p class="hint">Formato: [{"days":"Segunda a sexta","periods":["07:00–11:30","12:45–17:00"]}]</p>` : ""}</div>`
  : t === "color" ? html`<div class="field"><label for="s-${k}">${label}</label><input type="color" id="s-${k}" name="${k}" value="${v[k] || "#ff5a1f"}"></div>`
  : t === "check" ? html`<div class="field"><input type="hidden" name="${k}" value="0"><label class="check"><input type="checkbox" name="${k}" value="1"${v[k] === "1" ? raw(" checked") : ""}> ${label}</label></div>`
  : html`<div class="field"><label for="s-${k}">${label}</label><input id="s-${k}" name="${k}" value="${v[k] || ""}" maxlength="300"></div>`)}
<div class="form-actions"><button class="btn btn-primary">Guardar configurações</button></div>
</form>`, { status: err ? 422 : 200 });
}

export async function settingsSave(ctx: ACtx) {
  requireRole(ctx.user, "admin");
  const fd = await ctx.req.formData();
  const f = new Map<string, string>();
  for (const [k, val] of fd.entries()) if (typeof val === "string") f.set(k, val); // o último valor ganha (checkbox depois do hidden)
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const val = (k: string) => (f.get(k) || "").trim().slice(0, 2000);
  try { JSON.parse(val("opening_hours") || "[]"); } catch { return settingsPage(ctx, "O horário de funcionamento não está num formato válido."); }
  for (const k of ["instagram", "facebook", "youtube", "regybox_url", "nutrition_app_url", "google_reviews_url", "regybox_signup_url"]) if (val(k) && !/^https:\/\/[^\s"<>]+$/.test(val(k))) return settingsPage(ctx, `O endereço em "${k}" tem de começar por https://`);
  if (val("meta_pixel_id") && !/^\d{10,20}$/.test(val("meta_pixel_id"))) return settingsPage(ctx, "O ID do Meta Pixel só tem algarismos.");
  if (val("ga4_id") && !/^G-[A-Z0-9]{6,14}$/.test(val("ga4_id"))) return settingsPage(ctx, "O ID do Google Analytics 4 tem o formato G-XXXXXXX.");
  if (val("lead_webhook_url") && !WEBHOOK_RE.test(val("lead_webhook_url"))) return settingsPage(ctx, "O endereço do Google Apps Script começa por https://script.google.com/macros/s/ e acaba em /exec.");
  if (val("email") && !isEmail(val("email"))) return settingsPage(ctx, "Email inválido.");
  if (val("whatsapp") && !/^\d{9,15}$/.test(val("whatsapp").replace(/\D/g, ""))) return settingsPage(ctx, "Número de WhatsApp inválido.");
  for (const k of ["logo_id", "og_image_id", "hero_image_id"]) if (val(k) && !/^[a-f0-9]{64}$/.test(val(k))) f.set(k, "");
  const stmts = SETTINGS.filter(([k]) => f.has(k)).map(([k]) => ctx.env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, k === "whatsapp" ? val(k).replace(/\D/g, "") : val(k)));
  await ctx.env.DB.batch(stmts);
  await audit(ctx.env, ctx.user.id, "editar", "settings");
  return redirect(`/admin/configuracoes?ok=${encodeURIComponent("Configurações guardadas.")}`);
}

// ---------- Utilizadores ----------
export async function usersPage(ctx: ACtx, err?: string, invite?: { name: string; link: string }) {
  requireRole(ctx.user, "admin");
  const users = await all<any>(ctx.env, "SELECT u.*, (SELECT COUNT(*) FROM admin_passkeys p WHERE p.user_id = u.id) AS keys FROM admin_users u ORDER BY active DESC, role, name");
  return adminPage(ctx, "Utilizadores", html`
<header class="page-title"><h1>Utilizadores do painel</h1></header>
<p class="intro">Cada pessoa entra com uma <strong>chave de acesso</strong> (impressão digital, rosto ou PIN do dispositivo). Ao adicionar alguém, o painel gera um convite de uso único, válido 7 dias: envie-o à pessoa por um canal privado. Colaboradores só acedem aos leads, tarefas e pedidos de contacto.</p>
${err ? html`<p class="flash error">${err}</p>` : ""}
${invite ? html`<div class="card"><h2>Convite para ${invite.name}</h2><p>Envie esta ligação à pessoa (só funciona uma vez e expira em 7 dias). Não volta a ser mostrada.</p><input readonly value="${invite.link}" data-utm><p class="small">Clique na caixa para copiar.</p></div>` : ""}
<div class="table-wrap"><table class="table"><thead><tr><th>Nome</th><th>Email</th><th>Perfil</th><th>Chaves</th><th>Último acesso</th><th>Estado</th><th></th></tr></thead><tbody>
${users.map((u) => html`<tr${!u.active ? raw(' class="muted"') : ""}><td>${u.name || "—"}</td><td>${u.email}</td><td>${u.role === "admin" ? "Administrador" : "Colaborador"}</td><td>${u.keys}</td><td>${fmtDate(u.last_login_at, true) || "Nunca"}</td><td>${u.active ? "Ativo" : "Desativado"}</td>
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
</form>`, { status: err ? 422 : 200 });
}

export async function userCreate(ctx: ACtx) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const email = str(f, "email", 200).toLowerCase();
  const role = f.get("role") === "admin" ? "admin" : "colaborador";
  if (!isEmail(email)) return usersPage(ctx, "Email inválido.");
  let id: number;
  try { id = (await ctx.env.DB.prepare("INSERT INTO admin_users (email, name, role) VALUES (?, ?, ?) RETURNING id").bind(email, str(f, "name", 80) || null, role).first<any>()).id; }
  catch { return usersPage(ctx, "Esse email já está registado."); }
  await audit(ctx.env, ctx.user.id, "criar_utilizador", "admin_users", email.replace(/(.{2}).*(@.*)/, "$1***$2"), role);
  const token = await createInvite(ctx.env, id, ctx.user.id);
  return usersPage(ctx, undefined, { name: str(f, "name", 80) || email, link: `${ctx.url.origin}/admin/convite/${token}` });
}

export async function userInvite(ctx: ACtx, id: number) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const u = await first<any>(ctx.env, "SELECT id, name, email, active FROM admin_users WHERE id = ?", id);
  if (!u || !u.active) throw new HttpError(404, "Utilizador não encontrado ou desativado.");
  const token = await createInvite(ctx.env, id, ctx.user.id);
  await audit(ctx.env, ctx.user.id, "gerar_convite", "admin_users", id);
  return usersPage(ctx, undefined, { name: u.name || u.email, link: `${ctx.url.origin}/admin/convite/${token}` });
}

export async function userUpdate(ctx: ACtx, id: number) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  if (id === ctx.user.id) throw new HttpError(400, "Não pode alterar o seu próprio perfil.");
  const role = f.get("role") === "admin" ? "admin" : "colaborador";
  const active = f.get("active") === "1" ? 1 : 0;
  await ctx.env.DB.batch([
    ctx.env.DB.prepare("UPDATE admin_users SET role = ?, active = ? WHERE id = ?").bind(role, active, id),
    ...(active ? [] : [ctx.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id)]),
  ]);
  await audit(ctx.env, ctx.user.id, "alterar_utilizador", "admin_users", id, `${role}/${active}`);
  return redirect(`/admin/utilizadores?ok=${encodeURIComponent("Utilizador atualizado.")}`);
}

// ---------- RGPD ----------
export async function gdprPage(ctx: ACtx, err?: string) {
  requireRole(ctx.user, "admin");
  const [reqs, stats, settings] = await Promise.all([
    all<any>(ctx.env, "SELECT * FROM data_subject_requests ORDER BY status = 'aberto' DESC, received_at DESC LIMIT 100"),
    first<any>(ctx.env, `SELECT (SELECT COUNT(*) FROM consent_records) AS consents, (SELECT COUNT(*) FROM consent_records WHERE purpose = 'marketing' AND granted = 1 AND withdrawn_at IS NULL) AS mkt,
      (SELECT COUNT(*) FROM leads WHERE anonymized_at IS NOT NULL) AS anon`),
    all<any>(ctx.env, "SELECT key, value FROM settings WHERE key IN ('retention_months_lost','retention_months_contact','policy_version')"),
  ]);
  const s: Record<string, string> = Object.fromEntries(settings.map((r) => [r.key, r.value]));
  return adminPage(ctx, "RGPD", html`
<header class="page-title"><h1>Proteção de dados (RGPD)</h1></header>
${err ? html`<p class="flash error">${err}</p>` : ""}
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
</form></section>`, { status: err ? 422 : 200 });
}

export async function gdprCreate(ctx: ACtx) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const type = str(f, "type", 20);
  if (!["acesso", "retificacao", "eliminacao", "oposicao", "limitacao", "portabilidade"].includes(type) || !str(f, "requester", 120)) return gdprPage(ctx, "Preencha o titular e o tipo.");
  const lid = str(f, "lead_id", 40);
  const lead = lid ? await first(ctx.env, "SELECT id FROM leads WHERE id = ?", lid) : null;
  await run(ctx.env, "INSERT INTO data_subject_requests (requester, contact, type, lead_id, due_at, handled_by) VALUES (?, ?, ?, ?, ?, ?)",
    str(f, "requester", 120), str(f, "contact", 120) || null, type, lead ? lid : null, new Date(Date.now() + 30 * 864e5).toISOString(), ctx.user.id);
  await audit(ctx.env, ctx.user.id, "pedido_titular", "data_subject_requests", undefined, type);
  return redirect(`/admin/rgpd?ok=${encodeURIComponent("Pedido registado.")}`);
}

export async function gdprClose(ctx: ACtx, id: number) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const st = f.get("status") === "recusado" ? "recusado" : "concluido";
  await run(ctx.env, "UPDATE data_subject_requests SET status = ?, notes = ?, closed_at = ?, handled_by = ? WHERE id = ?", st, str(f, "notes", 300) || null, nowIso(), ctx.user.id, id);
  return redirect(`/admin/rgpd?ok=${encodeURIComponent("Pedido atualizado.")}`);
}

// ---------- Auditoria ----------
export async function auditPage(ctx: ACtx) {
  requireRole(ctx.user, "admin");
  const p = Math.max(1, intOrNull(ctx.url.searchParams.get("p")) || 1);
  const rows = await all<any>(ctx.env, "SELECT a.*, COALESCE(u.name, u.email) AS uname FROM audit_log a LEFT JOIN admin_users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 101 OFFSET ?", (p - 1) * 100);
  return adminPage(ctx, "Registo de atividade", html`<header class="page-title"><h1>Registo de atividade</h1></header>
<div class="table-wrap"><table class="table compact"><thead><tr><th>Data</th><th>Utilizador</th><th>Ação</th><th>Entidade</th><th>Detalhe</th></tr></thead><tbody>
${rows.slice(0, 100).map((r) => html`<tr><td>${fmtDate(r.created_at, true)}</td><td>${r.uname || "Sistema"}</td><td>${r.action}</td><td>${r.entity || ""} ${r.entity_id ? html`<span class="small">${String(r.entity_id).slice(0, 12)}</span>` : ""}</td><td class="small">${r.details || ""}</td></tr>`)}
</tbody></table></div>${pager(ctx.url, p, rows.length > 100)}`);
}

// ---------- Media (upload de imagens; guardadas em D1, sem custos de armazenamento externo) ----------
const MAGIC: [string, (b: Uint8Array) => boolean][] = [
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["image/png", (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47],
  ["image/webp", (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50],
];

export async function mediaUpload(ctx: ACtx) {
  requireRole(ctx.user, "admin");
  const len = Number(ctx.req.headers.get("content-length") || "0");
  if (len > 1_700_000) return json({ error: "Imagem demasiado grande (máx. 1,5 MB depois de comprimida)." }, 413);
  const fd = await ctx.req.formData();
  const form = new Map<string, string>([["_csrf", String(fd.get("_csrf") || "")]]);
  checkCsrf(ctx.req, ctx.url, ctx.user, form);
  const file = fd.get("file");
  if (!file || typeof file === "string") return json({ error: "Ficheiro em falta." }, 400);
  const buf = await (file as File).arrayBuffer();
  if (buf.byteLength > 1_572_864) return json({ error: "Imagem demasiado grande (máx. 1,5 MB)." }, 413);
  const head = new Uint8Array(buf.slice(0, 12));
  const mime = MAGIC.find(([, t]) => t(head))?.[0];
  if (!mime) return json({ error: "Formato não suportado. Use JPEG, PNG ou WebP." }, 415);
  const id = await sha256(buf);
  const w = intOrNull(String(fd.get("width") || "")), h = intOrNull(String(fd.get("height") || ""));
  await run(ctx.env, "INSERT OR IGNORE INTO media (id, mime, bytes, size, width, height, alt) VALUES (?, ?, ?, ?, ?, ?, ?)", id, mime, buf, buf.byteLength, w, h, String(fd.get("alt") || "").slice(0, 200) || null);
  await audit(ctx.env, ctx.user.id, "upload", "media", id.slice(0, 12), `${Math.round(buf.byteLength / 1024)} KB`);
  return json({ id });
}

export async function serveMedia(env: ACtx["env"], id: string, req?: Request) {
  if (!/^[a-f0-9]{64}$/.test(id)) return new Response("Not found", { status: 404 });
  // Imagens publicadas com o site: servidas da pasta /img sem consultar a base de dados (poupa leituras D1)
  if (env.ASSETS && req) {
    const probe = await env.ASSETS.fetch(new Request(new URL(`/img/${id}.webp`, req.url), { method: "HEAD" }));
    if (probe.ok && (probe.headers.get("Content-Type") || "").includes("image")) return mediaFromAssets(env, id, req);
  }
  const r = await env.DB.prepare("SELECT mime, bytes, size FROM media WHERE id = ?").bind(id).first<any>();
  if (!r) return new Response("Not found", { status: 404 });
  // Imagens publicadas com o site (pasta /img): o registo em D1 é só uma referência (size = 0)
  if (r.size === 0 && env.ASSETS && req) return mediaFromAssets(env, id, req);
  return new Response(new Uint8Array(r.bytes as ArrayBuffer), {
    headers: { "Content-Type": r.mime, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}

async function mediaFromAssets(env: ACtx["env"], id: string, req: Request) {
  {
    // Versão de 640 px (para telemóvel e cartões), quando existe; senão a imagem completa
    let a: Response | null = null;
    if (new URL(req.url).searchParams.get("w") === "640") { a = await env.ASSETS.fetch(new Request(new URL(`/img/${id}-640.webp`, req.url))); if (!a.ok) a = null; }
    // AVIF (mais leve) para browsers que o aceitam, quando existe; WebP nos restantes casos
    let type = "image/webp";
    if (!a && /image\/avif/.test(req.headers.get("Accept") || "")) {
      const v = await env.ASSETS.fetch(new Request(new URL(`/img/${id}.avif`, req.url)));
      if (v.ok && (v.headers.get("Content-Type") || "").includes("avif")) { a = v; type = "image/avif"; }
    }
    if (!a) a = await env.ASSETS.fetch(new Request(new URL(`/img/${id}.webp`, req.url)));
    if (!a.ok) return new Response("Not found", { status: 404 });
    return new Response(a.body, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "Vary": "Accept", "X-Content-Type-Options": "nosniff" } });
  }
}

// ---------- Retenção automática (cron diário) ----------
export async function retentionJob(env: ACtx["env"]) {
  const s = Object.fromEntries((await all<any>(env, "SELECT key, value FROM settings WHERE key LIKE 'retention_%'")).map((r) => [r.key, Number(r.value)]));
  const lostCut = new Date(Date.now() - (s.retention_months_lost || 24) * 30.44 * 864e5).toISOString();
  const contactCut = new Date(Date.now() - (s.retention_months_contact || 12) * 30.44 * 864e5).toISOString();
  const old = await all<any>(env, "SELECT id FROM leads WHERE anonymized_at IS NULL AND status <> 'convertido' AND updated_at < ? LIMIT 200", lostCut);
  for (const l of old) await anonymizeLead(env, l.id);
  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare("UPDATE contact_requests SET name = 'Anonimizado', contact = NULL, email = NULL, message = '[anonimizado]', anonymized_at = ? WHERE anonymized_at IS NULL AND created_at < ?").bind(now, contactCut),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    env.DB.prepare("DELETE FROM rate_limits WHERE expires_at < ?").bind(now),
    env.DB.prepare("DELETE FROM oauth_states WHERE created_at < ?").bind(new Date(Date.now() - 3600e3).toISOString()),
  ]);
  if (old.length) await audit(env, null, "retencao_automatica", "leads", undefined, `${old.length} anonimizados`);
}
