// Formulários públicos: aula experimental, adesão/interesse, contacto.
import { all, first, run } from "../lib/db";
import { AUTO, inHours, taskStmt } from "../lib/automation";
import { emailLead, guardPublicForm, notifyAdmin } from "../lib/guard";
import { html, raw, Raw } from "../lib/html";
import {
  detectChannel, EXPERIENCE, lisbonParts, Form, GOALS, HttpError, isEmail, normalizePhone, page, PREFERRED_DAY, PREFERRED_TIME, readForm, redirect, str,
} from "../lib/util";
import { attributionFields, Ctx, layout, pageHead, turnstile, waLink } from "./layout";

type Errors = Record<string, string>;
const err = (e: Errors, k: string) => (e[k] ? html`<p class="field-error" id="e-${k}">${e[k]}</p>` : "");
const inv = (e: Errors, k: string) => (e[k] ? raw(` aria-invalid="true" aria-describedby="e-${k}"`) : "");
const sel = (a: string, b: string) => (a === b ? raw(" selected") : "");

export function consentBlock(ctx: Ctx, f: Form | null, e: Errors) {
  return html`<fieldset class="consent">
  <legend class="sr-only">Proteção de dados</legend>
  <label class="check"><input type="checkbox" name="consent_info" value="1" required ${f?.get("consent_info") ? raw("checked") : ""}${inv(e, "consent_info")}>
    <span>Li a <a href="/tratamento-de-dados" target="_blank">informação sobre o tratamento dos meus dados</a> e aceito ser contactado para responder a este pedido. *</span></label>
  ${err(e, "consent_info")}
  <label class="check"><input type="checkbox" name="consent_marketing" value="1" ${f?.get("consent_marketing") ? raw("checked") : ""}>
    <span>Quero receber novidades e campanhas do FitGroupStudio (opcional — podes retirar o consentimento quando quiseres).</span></label>
</fieldset>`;
}
const CONSENT_INFO_TEXT = "Li a informação sobre o tratamento dos meus dados e aceito ser contactado para responder a este pedido.";
const CONSENT_MKT_TEXT = "Quero receber novidades e campanhas do FitGroupStudio (opcional).";

function contactFields(f: Form | null, e: Errors, emailOptional = true) {
  const v = (k: string) => f?.get(k) || "";
  return html`
<div class="field"><label for="name">Nome completo *</label><input id="name" name="name" autocomplete="name" required maxlength="120" value="${v("name")}"${inv(e, "name")}>${err(e, "name")}</div>
<div class="field-row">
  <div class="field"><label for="phone">Telemóvel *</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" placeholder="9xx xxx xxx" value="${v("phone")}"${inv(e, "phone")}>${err(e, "phone")}</div>
  <div class="field"><label for="email">Email${emailOptional ? html` <span class="opt">(opcional)</span>` : " *"}</label><input id="email" name="email" type="email" autocomplete="email" maxlength="200" value="${v("email")}"${emailOptional ? "" : raw(" required")}${inv(e, "email")}>${err(e, "email")}</div>
</div>`;
}

// ---------- Aula experimental ----------
export async function trialForm(ctx: Ctx, f: Form | null = null, e: Errors = {}, status = 200) {
  const types = await all(ctx.env, "SELECT id, slug, name FROM class_types WHERE active = 1 AND archived = 0 ORDER BY name");
  const pre = f?.get("modalidade") ?? ctx.url.searchParams.get("modalidade") ?? "";
  const v = (k: string) => f?.get(k) || "";
  const s = ctx.site.settings;
  const body = html`${pageHead("Aula experimental", "O primeiro passo é mais simples do que pensas.", "Diz-nos o teu objetivo e quando te dá jeito treinar. A nossa equipa confirma contigo a disponibilidade e combina a aula.")}
<section class="section section-tight"><div class="wrap form-layout">
  <form class="form card" method="post" action="/aula-experimental" novalidate>
    ${Object.keys(e).length ? html`<div class="form-alert" role="alert"><strong>${e._form || "Falta corrigir alguns campos."}</strong>${e._form ? "" : " Revê os campos assinalados."}</div>` : ""}
    ${contactFields(f, e)}
    <div class="field-row">
      <div class="field"><label for="modalidade">Modalidade pretendida *</label><select id="modalidade" name="modalidade" required${inv(e, "modalidade")}><option value="">Escolher…</option><option value="nao-sei"${sel(pre, "nao-sei")}>Ainda não sei — quero uma sugestão</option>${types.map((t: any) => html`<option value="${t.slug}"${sel(pre, t.slug)}>${t.name}</option>`)}</select>${err(e, "modalidade")}</div>
      <div class="field"><label for="goal">Objetivo *</label><select id="goal" name="goal" required${inv(e, "goal")}><option value="">Escolher…</option>${Object.entries(GOALS).map(([k, l]) => html`<option value="${k}"${sel(v("goal"), k)}>${l}</option>`)}</select>${err(e, "goal")}</div>
    </div>
    <div class="field-row">
      <div class="field"><label for="preferred_day">Dia preferencial *</label><select id="preferred_day" name="preferred_day" required${inv(e, "preferred_day")}><option value="">Escolher…</option>${Object.entries(PREFERRED_DAY).map(([k, l]) => html`<option value="${k}"${sel(v("preferred_day"), k)}>${l}</option>`)}</select>${err(e, "preferred_day")}</div>
      <div class="field"><label for="preferred_time">Período preferencial *</label><select id="preferred_time" name="preferred_time" required${inv(e, "preferred_time")}><option value="">Escolher…</option>${Object.entries(PREFERRED_TIME).map(([k, l]) => html`<option value="${k}"${sel(v("preferred_time"), k)}>${l}</option>`)}</select>${err(e, "preferred_time")}</div>
    </div>
    <div class="field"><label for="experience">Experiência de treino <span class="opt">(opcional)</span></label><select id="experience" name="experience"><option value="">Prefiro não dizer</option>${Object.entries(EXPERIENCE).map(([k, l]) => html`<option value="${k}"${sel(v("experience"), k)}>${l}</option>`)}</select></div>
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
    <a class="btn btn-ghost-dark" href="${waLink(s.whatsapp, "Olá! Gostava de marcar uma aula experimental.")}" rel="noopener" target="_blank">Marcar pelo WhatsApp</a>
  </aside>
</div></section>`;
  const res = layout(ctx, { title: "Marcar aula experimental", description: "Pede a tua aula experimental no FitGroupStudio, em Rio Maior. Escolhe a modalidade e o horário que preferes.", path: "/aula-experimental", body, waMsg: "Olá! Gostava de marcar uma aula experimental." });
  return page(res, { status });
}

interface Attribution { channel: string; landing_page: string | null; source_page: string | null; referrer_host: string | null; utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; campaign_id: number | null; }
export async function attribution(ctx: Ctx, f: Form): Promise<Attribution> {
  const utm_source = str(f, "utm_source", 100) || null;
  const utm_medium = str(f, "utm_medium", 100) || null;
  const utm_campaign = str(f, "utm_campaign", 100) || null;
  let ref = str(f, "o", 120).toLowerCase().replace(/^www\./, "");
  if (ref === ctx.url.hostname) ref = "";
  const campaign = utm_campaign ? await first<any>(ctx.env, "SELECT id FROM campaigns WHERE code = ?", utm_campaign) : null;
  const clean = (p: string) => (p.startsWith("/") ? p.split("?")[0].slice(0, 200) : null);
  return {
    channel: detectChannel(utm_source || "", ref), landing_page: clean(str(f, "lp", 200)), source_page: clean(str(f, "source_page", 200)),
    referrer_host: ref || null, utm_source, utm_medium, utm_campaign, campaign_id: campaign?.id ?? null,
  };
}

export function validateContact(f: Form, e: Errors, emailRequired = false) {
  const name = str(f, "name", 120);
  if (name.length < 2) e.name = "Indica o teu nome.";
  const phone = normalizePhone(str(f, "phone", 30));
  if (!phone) e.phone = "Indica um número de telemóvel válido (ex.: 912 345 678).";
  const email = str(f, "email", 200).toLowerCase();
  if (email && !isEmail(email)) e.email = "O email não parece válido.";
  if (emailRequired && !email) e.email = "Indica o teu email.";
  if (f.get("consent_info") !== "1") e.consent_info = "Precisamos da tua confirmação para podermos responder ao pedido.";
  return { name, phone, email: email || null };
}

export async function recordConsents(ctx: Ctx, type: "lead" | "contacto", id: string, f: Form, sourcePage: string | null) {
  const v = ctx.site.settings.policy_version || "v1";
  const stmts = [
    ctx.env.DB.prepare("INSERT INTO consent_records (subject_type, subject_id, purpose, granted, policy_version, text_shown, source_page) VALUES (?, ?, 'tratamento_pedido', 1, ?, ?, ?)").bind(type, id, v, CONSENT_INFO_TEXT, sourcePage),
    ctx.env.DB.prepare("INSERT INTO consent_records (subject_type, subject_id, purpose, granted, policy_version, text_shown, source_page) VALUES (?, ?, 'marketing', ?, ?, ?, ?)").bind(type, id, f.get("consent_marketing") === "1" ? 1 : 0, v, CONSENT_MKT_TEXT, sourcePage),
  ];
  return stmts;
}

// Cria ou reaproveita um lead aberto com o mesmo telemóvel (evita duplicados no CRM).
export async function upsertLead(ctx: Ctx, data: Record<string, any>, attr: Attribution, f: Form, note: string) {
  const env = ctx.env;
  const existing = await first<any>(env,
    "SELECT id, status FROM leads WHERE phone = ? AND anonymized_at IS NULL AND status NOT IN ('convertido','nao_convertido') ORDER BY created_at DESC LIMIT 1", data.phone);
  const stmts: D1PreparedStatement[] = [];
  let id: string;
  if (existing) {
    id = existing.id;
    stmts.push(env.DB.prepare(
      `UPDATE leads SET email = COALESCE(?, email), goal = COALESCE(?, goal), experience = COALESCE(?, experience), class_type_id = COALESCE(?, class_type_id),
       preferred_time = COALESCE(?, preferred_time), preferred_day = COALESCE(?, preferred_day), plan_id = COALESCE(?, plan_id), service_id = COALESCE(?, service_id),
       marketing_consent = MAX(marketing_consent, ?), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
      .bind(data.email, data.goal ?? null, data.experience ?? null, data.class_type_id ?? null, data.preferred_time ?? null, data.preferred_day ?? null, data.plan_id ?? null, data.service_id ?? null, f.get("consent_marketing") === "1" ? 1 : 0, id));
    stmts.push(env.DB.prepare("INSERT INTO lead_interactions (lead_id, type, notes) VALUES (?, 'nota', ?)").bind(id, `Novo pedido pelo site — ${note}${data.message ? `: ${data.message}` : ""}`));
  } else {
    id = crypto.randomUUID();
    stmts.push(env.DB.prepare(
      `INSERT INTO leads (id, name, phone, email, goal, experience, class_type_id, preferred_time, preferred_day, message, form, plan_id, service_id, channel, landing_page, source_page,
        referrer_host, utm_source, utm_medium, utm_campaign, campaign_id, marketing_consent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, data.name, data.phone, data.email, data.goal ?? null, data.experience ?? null, data.class_type_id ?? null, data.preferred_time ?? null, data.preferred_day ?? null, data.message ?? null,
        data.form, data.plan_id ?? null, data.service_id ?? null, attr.channel, attr.landing_page, attr.source_page, attr.referrer_host, attr.utm_source, attr.utm_medium,
        attr.utm_campaign, attr.campaign_id, f.get("consent_marketing") === "1" ? 1 : 0));
    stmts.push(env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status) VALUES (?, NULL, 'novo')").bind(id));
  }
  stmts.push(...(await recordConsents(ctx, "lead", id, f, attr.source_page)));
  if (!existing) stmts.push(taskStmt(ctx.env, id, AUTO.novo, inHours(24)));
  return { id, stmts, reused: !!existing };
}

export async function submitTrial(ctx: Ctx) {
  const f = await readForm(ctx.req);
  try { await guardPublicForm(ctx.req, ctx.env, f, "trial"); }
  catch (x) { if (x instanceof HttpError && x.status === 400 && !f.get("website")) return trialForm(ctx, f, { _form: x.message }, 422); throw x; }
  const e: Errors = {};
  const c = validateContact(f, e);
  const goal = str(f, "goal", 30), experience = str(f, "experience", 30), pt = str(f, "preferred_time", 30), mod = str(f, "modalidade", 60);
  if (!GOALS[goal]) e.goal = "Escolhe o teu objetivo.";
  if (experience && !EXPERIENCE[experience]) e.experience = "Escolhe uma opção da lista.";
  if (!PREFERRED_TIME[pt]) e.preferred_time = "Escolhe o período preferencial.";
  const day = str(f, "preferred_day", 10);
  if (!PREFERRED_DAY[day]) e.preferred_day = "Escolhe o dia preferencial.";
  let classType: any = null;
  if (mod && mod !== "nao-sei") {
    classType = await first<any>(ctx.env, "SELECT id, name FROM class_types WHERE slug = ? AND active = 1 AND archived = 0", mod);
    if (!classType) e.modalidade = "Escolhe uma modalidade da lista.";
  } else if (!mod) e.modalidade = "Escolhe uma modalidade (ou \"Ainda não sei\").";
  if (Object.keys(e).length) return trialForm(ctx, f, e, 422);

  const attr = await attribution(ctx, f);
  const message = str(f, "message", 1000) || null;
  const dayNote = `dia preferencial: ${PREFERRED_DAY[day]}`;
  const { id, stmts, reused } = await upsertLead(ctx, { ...c, goal, experience: experience || null, preferred_time: pt, preferred_day: day, class_type_id: classType?.id ?? null, message: message ? `${message} (${dayNote})` : null, form: "aula_experimental" }, attr, f, `aula experimental, ${dayNote}`);
  // Proteção contra submissões duplicadas: o mesmo contacto não cria dois pedidos iguais em 30 minutos
  const dup = reused ? await first<any>(ctx.env, "SELECT id FROM booking_requests WHERE lead_id = ? AND status = 'pedido' AND created_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 minutes') LIMIT 1", id) : null;
  if (dup) return redirect("/obrigado?pedido=aula");
  stmts.push(ctx.env.DB.prepare("INSERT INTO booking_requests (lead_id, class_type_id, preferred_time, preferred_day) VALUES (?, ?, ?, ?)").bind(id, classType?.id ?? null, pt, day));
  // Conversão (contagem anónima): pedido de aula experimental guardado
  stmts.push(ctx.env.DB.prepare("INSERT INTO events_daily (day, event, path, count) VALUES (?, 'form_submit', ?, 1) ON CONFLICT(day, event, path) DO UPDATE SET count = count + 1").bind(lisbonParts().day, String(attr.source_page || "/aula-experimental").split("?")[0].replace(/[^a-z0-9\/-]/gi, "").slice(0, 80) || "/"));
  await ctx.env.DB.batch(stmts);
  await notifyAdmin(ctx.env, ctx.base, "Novo pedido de aula experimental no site.");
  await mailLead(ctx, "Novo pedido de aula experimental", c, [["Objetivo", GOALS[goal]], ["Modalidade", classType?.name ?? "Ainda não sabe"], ["Experiência", EXPERIENCE[experience]], ["Dia preferencial", PREFERRED_DAY[day]], ["Período", PREFERRED_TIME[pt]], ["Mensagem", message]], `/admin/leads/${id}`);
  return redirect("/obrigado?pedido=aula");
}

// ---------- Interesse: adesão a plano, treino personalizado, alimentação ----------
export async function interestForm(ctx: Ctx, kind: "adesao" | "servico", f: Form | null = null, e: Errors = {}, status = 200) {
  const env = ctx.env;
  const slug = f?.get("item") || ctx.url.searchParams.get(kind === "adesao" ? "plano" : "servico") || "";
  const plans = kind === "adesao" ? await all(env, "SELECT slug, name, price_cents FROM membership_plans WHERE active = 1 ORDER BY sort") : [];
  const services = kind === "servico" ? await all(env, "SELECT slug, name FROM services WHERE active = 1 ORDER BY sort") : [];
  const options = kind === "adesao" ? plans.map((p: any) => [p.slug, p.name]) : [...services.map((s: any) => [s.slug, s.name]), ["acompanhamento-alimentar", "Acompanhamento alimentar (FitGroupStudio Nutrition)"]];
  const chosen = options.find(([s]) => s === slug);
  const v = (k: string) => f?.get(k) || "";
  const path = kind === "adesao" ? "/aderir" : "/interesse";
  const title = kind === "adesao" ? "Pedido de adesão" : "Pedido de informação";
  const body = html`${pageHead(kind === "adesao" ? "Adesão" : "Tenho interesse", chosen ? `${title}: ${chosen[1]}` : title,
    kind === "adesao" ? "Sem pagamentos online. Envia o pedido e a nossa equipa contacta-te para concluir a adesão." : "Deixa o teu contacto e explicamos-te tudo, sem compromisso.")}
<section class="section section-tight"><div class="wrap form-layout">
  <form class="form card" method="post" action="${path}" novalidate>
    ${Object.keys(e).length ? html`<div class="form-alert" role="alert"><strong>${e._form || "Falta corrigir alguns campos."}</strong></div>` : ""}
    <div class="field"><label for="item">${kind === "adesao" ? "Plano" : "Serviço"} *</label><select id="item" name="item" required${inv(e, "item")}><option value="">Escolher…</option>${options.map(([s, n]) => html`<option value="${s}"${sel(slug, s)}>${n}</option>`)}</select>${err(e, "item")}</div>
    ${contactFields(f, e)}
    <div class="field"><label for="preferred_time">Melhor altura para te contactarmos <span class="opt">(opcional)</span></label><select id="preferred_time" name="preferred_time"><option value="">Indiferente</option>${Object.entries(PREFERRED_TIME).filter(([k]) => k !== "indiferente").map(([k, l]) => html`<option value="${k}"${sel(v("preferred_time"), k)}>${l}</option>`)}</select></div>
    <div class="field"><label for="message">Mensagem <span class="opt">(opcional)</span></label><textarea id="message" name="message" rows="3" maxlength="1000">${v("message")}</textarea><p class="hint">Não incluas informação de saúde.</p></div>
    ${consentBlock(ctx, f, e)}
    ${attributionFields(ctx.url, f?.get("source_page") || path)}
    ${turnstile(ctx)}
    <button class="btn btn-accent btn-lg btn-block" type="submit">Enviar pedido</button>
  </form>
  <aside class="form-aside"><h2 class="h-md">O que acontece a seguir</h2><p>Uma pessoa da equipa FitGroupStudio contacta-te por telefone ou WhatsApp. Não há pagamentos no site.</p>
  <a class="btn btn-ghost-dark" href="${waLink(ctx.site.settings.whatsapp, chosen ? `Olá! Tenho interesse em ${chosen[1]}.` : ctx.site.settings.whatsapp_default_msg)}" rel="noopener" target="_blank">Falar no WhatsApp</a></aside>
</div></section>`;
  return page(layout(ctx, { title, path, body, noindex: true }), { status });
}

export async function submitInterest(ctx: Ctx, kind: "adesao" | "servico") {
  const f = await readForm(ctx.req);
  try { await guardPublicForm(ctx.req, ctx.env, f, kind); }
  catch (x) { if (x instanceof HttpError && x.status === 400 && !f.get("website")) return interestForm(ctx, kind, f, { _form: x.message }, 422); throw x; }
  const e: Errors = {};
  const c = validateContact(f, e);
  const item = str(f, "item", 80);
  let plan: any = null, service: any = null, label = "";
  if (kind === "adesao") { plan = await first(ctx.env, "SELECT id, name FROM membership_plans WHERE slug = ? AND active = 1", item); if (!plan) e.item = "Escolhe um plano."; else label = `adesão ao plano ${plan.name}`; }
  else if (item === "acompanhamento-alimentar") label = "acompanhamento alimentar";
  else { service = await first(ctx.env, "SELECT id, name FROM services WHERE slug = ? AND active = 1", item); if (!service) e.item = "Escolhe um serviço."; else label = service.name; }
  const pt = str(f, "preferred_time", 30);
  if (Object.keys(e).length) return interestForm(ctx, kind, f, e, 422);
  const attr = await attribution(ctx, f);
  let message = str(f, "message", 1000) || null;
  if (item === "acompanhamento-alimentar") message = `[Acompanhamento alimentar] ${message || ""}`.trim();
  const { id, stmts } = await upsertLead(ctx, { ...c, preferred_time: PREFERRED_TIME[pt] ? pt : null, plan_id: plan?.id ?? null, service_id: service?.id ?? null, message, form: kind === "adesao" ? "adesao" : "servico" }, attr, f, label);
  await ctx.env.DB.batch(stmts);
  await notifyAdmin(ctx.env, ctx.base, kind === "adesao" ? "Novo pedido de adesão no site." : "Novo pedido de informação no site.");
  await mailLead(ctx, kind === "adesao" ? "Novo pedido de adesão" : "Novo pedido de informação", c, [["Interesse", label], ["Melhor altura para contactar", PREFERRED_TIME[pt]], ["Mensagem", message]], `/admin/leads/${id}`);
  return redirect(`/obrigado?pedido=${kind}`);
}

// ---------- Contactos ----------
export async function contactPage(ctx: Ctx, f: Form | null = null, e: Errors = {}, status = 200) {
  const s = ctx.site.settings;
  const v = (k: string) => f?.get(k) || "";
  const mapsQ = `${s.lat},${s.lng}`;
  const body = html`${pageHead("Contactos", "Fala connosco", "Estamos no Pavilhão Multiusos de Rio Maior. Escolhe a forma que te der mais jeito.")}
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
  return page(layout(ctx, { title: "Contactos", description: "Contactos do FitGroupStudio em Rio Maior: WhatsApp, telefone, email e morada no Pavilhão Multiusos.", path: "/contactos", body }), { status });
}

/** Envia o pedido para o email do estúdio, sem fazer o visitante esperar. */
export async function mailLead(ctx: Ctx, title: string, c: { name: string; phone: string | null; email: string | null }, rows: [string, string | null | undefined][], panel: string) {
  const job = emailLead(ctx.site.settings.lead_webhook_url, { subject: `${title}: ${c.name}`, replyTo: c.email, phone: c.phone, panel: `${ctx.base}${panel}`, rows: [["Nome", c.name], ["Telemóvel", c.phone], ["Email", c.email], ...rows, ["Recebido", new Date().toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })]] });
  if (ctx.wait) ctx.wait(job); else await job;
}

export async function submitContact(ctx: Ctx) {
  const f = await readForm(ctx.req);
  try { await guardPublicForm(ctx.req, ctx.env, f, "contact"); }
  catch (x) { if (x instanceof HttpError && x.status === 400 && !f.get("website")) return contactPage(ctx, f, { _form: x.message }, 422); throw x; }
  const e: Errors = {};
  const c = validateContact(f, e);
  const subject = str(f, "subject", 150), message = str(f, "message", 2000);
  if (subject.length < 2) e.subject = "Indica o assunto.";
  if (message.length < 5) e.message = "Escreve a tua mensagem.";
  if (Object.keys(e).length) return contactPage(ctx, f, e, 422);
  const r = await first<any>(ctx.env, "INSERT INTO contact_requests (name, contact, email, subject, message, source_page) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
    c.name, c.phone, c.email, subject, message, "/contactos");
  await ctx.env.DB.batch(await recordConsents(ctx, "contacto", String(r.id), f, "/contactos"));
  await notifyAdmin(ctx.env, ctx.base, "Nova mensagem de contacto no site.");
  await mailLead(ctx, "Nova mensagem de contacto", c, [["Assunto", subject], ["Mensagem", message]], "/admin");
  return redirect("/obrigado?pedido=contacto");
}

export function thanks(ctx: Ctx) {
  const kind = ctx.url.searchParams.get("pedido") || "";
  const s = ctx.site.settings;
  const msgs: Record<string, [string, string, string]> = {
    aula: ["Pedido enviado com sucesso!", "A nossa equipa vai entrar em contacto contigo para confirmar a disponibilidade, o dia e a hora da tua aula experimental. O envio do formulário não representa uma reserva confirmada.", "Olá! Acabei de pedir uma aula experimental no site do FitGroupStudio."],
    adesao: ["Pedido de adesão recebido!", "A nossa equipa vai contactar-te para concluir a adesão. Não é feito nenhum pagamento no site.", "Olá! Acabei de enviar um pedido de adesão no site."],
    servico: ["Pedido recebido!", "Vamos contactar-te em breve com toda a informação.", "Olá! Acabei de enviar um pedido de informação no site."],
    contacto: ["Mensagem enviada!", "Obrigado pelo contacto. Respondemos assim que possível.", "Olá! Acabei de enviar uma mensagem pelo site."],
  };
  const [t, m, wa] = msgs[kind] || msgs.contacto;
  const body = html`<section class="thanks"><div class="wrap narrow">
  <p class="kicker">Obrigado</p><h1 class="display">${t}</h1><p class="lead">${m}</p>
  ${kind === "aula" ? html`<ol class="steps"><li><strong>Recebemos o teu pedido</strong><span>Já está registado do nosso lado.</span></li><li><strong>Confirmamos a disponibilidade</strong><span>Contactamos-te para combinar o dia e a hora da aula.</span></li><li><strong>Vens experimentar</strong><span>Roupa confortável, água e toalha. O resto é connosco.</span></li></ol>` : ""}
  <div class="cta-row"><a class="btn btn-wa btn-lg" href="${waLink(s.whatsapp, wa)}" rel="noopener" target="_blank">Falar já no WhatsApp</a><a class="btn btn-ghost-dark btn-lg" href="/horarios">Ver horários</a></div>
</div></section>`;
  return page(layout(ctx, { title: t, path: "/obrigado", body, noindex: true, waMsg: wa }));
}

export type { Raw };
