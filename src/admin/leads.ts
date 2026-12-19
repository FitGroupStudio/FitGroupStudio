// CRM: lista, ficha, estados, interações, tarefas, conversão, exportação e RGPD por lead.
import { checkCsrf, requireRole } from "../lib/auth";
import { all, audit, first, run } from "../lib/db";
import { AUTO, inHours, taskStmt } from "../lib/automation";
import { html, raw } from "../lib/html";
import {
  CHANNELS, EXPERIENCE, fmtDate, FORMS, GOALS, HttpError, INTERACTION, intOrNull, isEmail, isoToLisbonLocal, lisbonLocalToIso, lisbonParts, normalizePhone,
  nowIso, PREFERRED_DAY, PREFERRED_TIME, readForm, redirect, STATUS, STATUS_ORDER, str,
} from "../lib/util";
import { ACtx, adminPage, csrf, pager } from "./layout";

const PAGE = 50;
const sel = (a: unknown, b: string) => (String(a ?? "") === b ? raw(" selected") : "");
export const statusPill = (s: string) => html`<span class="pill st-${s}">${STATUS[s] || s}</span>`;
const waPhone = (p: string | null) => (p || "").replace(/\D/g, "");

async function owners(ctx: ACtx) { return all<any>(ctx.env, "SELECT id, COALESCE(name, email) AS name FROM admin_users WHERE active = 1 ORDER BY name"); }

function buildFilter(url: URL) {
  const w: string[] = ["l.anonymized_at IS NULL"];
  const b: unknown[] = [];
  const q = url.searchParams;
  const st = q.get("status"); if (st && STATUS[st]) { w.push("l.status = ?"); b.push(st); }
  else if (q.get("status") === "abertos") w.push("l.status NOT IN ('convertido','nao_convertido')");
  const from = q.get("de"); if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) { w.push("l.created_at >= ?"); b.push(lisbonLocalToIso(from + "T00:00")); }
  const to = q.get("ate"); if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) { w.push("l.created_at < ?"); b.push(new Date(new Date(lisbonLocalToIso(to + "T00:00")!).getTime() + 864e5).toISOString()); }
  const ct = intOrNull(q.get("modalidade")); if (ct) { w.push("l.class_type_id = ?"); b.push(ct); }
  const g = q.get("objetivo"); if (g && GOALS[g]) { w.push("l.goal = ?"); b.push(g); }
  const ch = q.get("origem"); if (ch && CHANNELS[ch]) { w.push("l.channel = ?"); b.push(ch); }
  const ow = q.get("responsavel"); if (ow === "nenhum") w.push("l.owner_id IS NULL"); else if (intOrNull(ow)) { w.push("l.owner_id = ?"); b.push(intOrNull(ow)); }
  const camp = intOrNull(q.get("campanha")); if (camp) { w.push("l.campaign_id = ?"); b.push(camp); }
  const nx = q.get("proximo");
  const now = nowIso();
  if (nx === "atrasado") { w.push("l.next_contact_at IS NOT NULL AND l.next_contact_at < ?"); b.push(now); }
  if (nx === "hoje") { const d0 = lisbonLocalToIso(lisbonParts().day + "T00:00")!; w.push("l.next_contact_at >= ? AND l.next_contact_at < ?"); b.push(d0, new Date(new Date(d0).getTime() + 864e5).toISOString()); }
  if (nx === "semana") { w.push("l.next_contact_at >= ? AND l.next_contact_at < ?"); b.push(now, new Date(Date.now() + 7 * 864e5).toISOString()); }
  if (nx === "sem") w.push("l.next_contact_at IS NULL AND l.status NOT IN ('convertido','nao_convertido')");
  const s = (q.get("q") || "").trim().slice(0, 60);
  if (s) {
    const digits = s.replace(/\D/g, "");
    if (digits.length >= 3) { w.push("(l.phone LIKE ? OR l.name LIKE ?)"); b.push(`%${digits}%`, `%${s}%`); }
    else { w.push("l.name LIKE ?"); b.push(`%${s}%`); }
  }
  return { where: w.join(" AND "), binds: b };
}

export async function leadsList(ctx: ACtx) {
  const env = ctx.env;
  const q = ctx.url.searchParams;
  const p = Math.max(1, intOrNull(q.get("p")) || 1);
  const { where, binds } = buildFilter(ctx.url);
  const [rows, types, own, camps, counts] = await Promise.all([
    all<any>(env, `SELECT l.id, l.name, l.phone, l.status, l.channel, l.created_at, l.next_contact_at, l.form, t.name AS tname, COALESCE(u.name, u.email) AS owner
      FROM leads l LEFT JOIN class_types t ON t.id = l.class_type_id LEFT JOIN admin_users u ON u.id = l.owner_id
      WHERE ${where} ORDER BY l.created_at DESC LIMIT ? OFFSET ?`, ...binds, PAGE + 1, (p - 1) * PAGE),
    all<any>(env, "SELECT id, name FROM class_types ORDER BY name"),
    owners(ctx),
    all<any>(env, "SELECT id, name FROM campaigns ORDER BY id DESC"),
    all<any>(env, "SELECT status, COUNT(*) AS n FROM leads WHERE anonymized_at IS NULL GROUP BY status"),
  ]);
  const cnt: Record<string, number> = Object.fromEntries(counts.map((c) => [c.status, c.n]));
  const more = rows.length > PAGE;
  const list = rows.slice(0, PAGE);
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
<tbody>${list.map((l) => html`<tr>
  <td><a href="/admin/leads/${l.id}"><strong>${l.name}</strong></a><br><span class="small">${l.phone || ""} · ${FORMS[l.form] || l.form}</span></td>
  <td>${statusPill(l.status)}</td><td>${l.tname || "—"}</td><td>${CHANNELS[l.channel] || l.channel}</td>
  <td>${fmtDate(l.created_at, true)}</td>
  <td class="${l.next_contact_at && l.next_contact_at < now ? "late" : ""}">${fmtDate(l.next_contact_at, true) || "—"}</td>
  <td>${l.owner || "—"}</td>
  <td class="actions">${l.phone ? html`<a href="https://wa.me/${waPhone(l.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</td></tr>`)}
${list.length ? "" : html`<tr><td colspan="8" class="empty">Nenhum lead encontrado com estes filtros.</td></tr>`}</tbody></table></div>
${pager(ctx.url, p, more)}`);
}

export async function leadNewForm(ctx: ACtx, err?: string) {
  const types = await all<any>(ctx.env, "SELECT id, name FROM class_types WHERE archived = 0 ORDER BY name");
  return adminPage(ctx, "Registar lead", html`
<header class="page-title"><h1>Registar lead</h1><a href="/admin/leads">← Leads</a></header>
${err ? html`<p class="flash error">${err}</p>` : ""}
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

export async function leadCreate(ctx: ACtx) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const name = str(f, "name", 120);
  const phone = normalizePhone(str(f, "phone", 30));
  const email = str(f, "email", 200).toLowerCase() || null;
  if (name.length < 2 || !phone || (email && !isEmail(email))) return leadNewForm(ctx, "Verifique o nome, o telemóvel e o email.");
  const dup = await first<any>(ctx.env, "SELECT id FROM leads WHERE phone = ? AND anonymized_at IS NULL AND status NOT IN ('convertido','nao_convertido')", phone);
  if (dup) return redirect(`/admin/leads/${dup.id}?ok=${encodeURIComponent("Já existia um lead em aberto com este telemóvel.")}`);
  const ch = str(f, "channel", 30);
  const id = crypto.randomUUID();
  const goal = GOALS[str(f, "goal", 30)] ? str(f, "goal", 30) : null;
  const exp = EXPERIENCE[str(f, "experience", 30)] ? str(f, "experience", 30) : null;
  const pt = PREFERRED_TIME[str(f, "preferred_time", 30)] ? str(f, "preferred_time", 30) : null;
  await ctx.env.DB.batch([
    ctx.env.DB.prepare(`INSERT INTO leads (id, name, phone, email, goal, experience, class_type_id, preferred_time, form, channel, internal_notes, owner_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?)`).bind(id, name, phone, email, goal, exp, intOrNull(f.get("class_type_id")), pt, CHANNELS[ch] ? ch : "outro", str(f, "internal_notes", 4000) || null, ctx.user.id),
    ctx.env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status, user_id) VALUES (?, NULL, 'novo', ?)").bind(id, ctx.user.id),
  ]);
  await audit(ctx.env, ctx.user.id, "criar", "leads", id);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Lead registado.")}`);
}

export async function leadDetail(ctx: ACtx, id: string) {
  const env = ctx.env;
  const l = await first<any>(env, `SELECT l.*, t.name AS tname, p.name AS pname, s.name AS sname, cp.name AS cpname, c.name AS campname
    FROM leads l LEFT JOIN class_types t ON t.id = l.class_type_id LEFT JOIN membership_plans p ON p.id = l.plan_id LEFT JOIN services s ON s.id = l.service_id
    LEFT JOIN membership_plans cp ON cp.id = l.converted_plan_id LEFT JOIN campaigns c ON c.id = l.campaign_id WHERE l.id = ?`, id);
  if (!l) throw new HttpError(404, "Lead não encontrado.");
  const [inter, tasks, hist, bookings, own, plans, types, consents] = await Promise.all([
    all<any>(env, "SELECT i.*, COALESCE(u.name, u.email) AS uname FROM lead_interactions i LEFT JOIN admin_users u ON u.id = i.user_id WHERE lead_id = ? ORDER BY created_at DESC", id),
    all<any>(env, "SELECT t.*, COALESCE(u.name, u.email) AS aname FROM lead_tasks t LEFT JOIN admin_users u ON u.id = t.assignee_id WHERE lead_id = ? ORDER BY done_at IS NOT NULL, due_at", id),
    all<any>(env, "SELECT h.*, COALESCE(u.name, u.email) AS uname FROM lead_status_history h LEFT JOIN admin_users u ON u.id = h.user_id WHERE lead_id = ? ORDER BY created_at DESC", id),
    all<any>(env, "SELECT b.*, t.name AS tname FROM booking_requests b LEFT JOIN class_types t ON t.id = b.class_type_id WHERE lead_id = ? ORDER BY created_at DESC", id),
    owners(ctx),
    all<any>(env, "SELECT id, name FROM membership_plans ORDER BY sort"),
    all<any>(env, "SELECT id, name FROM class_types WHERE archived = 0 ORDER BY name"),
    all<any>(env, "SELECT * FROM consent_records WHERE subject_type = 'lead' AND subject_id = ? ORDER BY created_at DESC", id),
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
    <div class="cond" data-when="convertido"><label for="cp">Plano escolhido</label><select id="cp" name="converted_plan_id"><option value="">Ainda não sei</option>${plans.map((p) => html`<option value="${p.id}"${sel(l.converted_plan_id ?? l.plan_id, String(p.id))}>${p.name}</option>`)}</select>
      <label for="cd">Data de conversão</label><input id="cd" type="date" name="converted_on" value="${(l.converted_at || nowIso()).slice(0, 10)}">
      <p class="hint">A inscrição no Regybox continua a ser feita no Regybox.</p></div>
    <div class="cond" data-when="nao_convertido"><label for="lr">Motivo</label><input id="lr" name="lost_reason" maxlength="200" value="${l.lost_reason || ""}" placeholder="Ex.: preço, horário, sem resposta"></div>
    <button class="btn btn-primary">Guardar estado</button>
  </form>
</section>

<section class="card">
  <h2>Dados do pedido</h2>
  <dl class="facts">
    <dt>Telemóvel</dt><dd>${l.phone || "—"}</dd><dt>Email</dt><dd>${l.email || "—"}</dd>
    <dt>Objetivo</dt><dd>${GOALS[l.goal] || "—"}</dd><dt>Experiência</dt><dd>${EXPERIENCE[l.experience] || "—"}</dd>
    <dt>Modalidade</dt><dd>${l.tname || "—"}</dd><dt>Período preferido</dt><dd>${PREFERRED_TIME[l.preferred_time] || "—"}</dd><dt>Dia preferido</dt><dd>${PREFERRED_DAY[l.preferred_day] || "—"}</dd>
    ${l.pname ? html`<dt>Plano de interesse</dt><dd>${l.pname}</dd>` : ""}${l.sname ? html`<dt>Serviço</dt><dd>${l.sname}</dd>` : ""}
    <dt>Página de origem</dt><dd>${l.source_page || "—"}${l.landing_page && l.landing_page !== l.source_page ? html` <span class="small">(entrada: ${l.landing_page})</span>` : ""}</dd>
    <dt>Campanha</dt><dd>${l.campname || l.utm_campaign || "—"}${l.utm_source ? html` <span class="small">${l.utm_source}/${l.utm_medium || ""}</span>` : ""}</dd>
    <dt>Marketing</dt><dd>${mkt?.granted ? "Consentiu" : "Não consentiu"}</dd>
    ${l.converted_at ? html`<dt>Convertido em</dt><dd>${fmtDate(l.converted_at)}${l.cpname ? ` · ${l.cpname}` : ""}</dd>` : ""}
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
    <label for="io">Resultado</label><select id="io" name="outcome"><option value="">—</option>${["Atendeu", "Não atendeu", "Pediu para ligar mais tarde", "Aula marcada", "Interessado", "Sem interesse", "Sem resposta", "Adesão concluída"].map((o) => html`<option>${o}</option>`)}</select>
    <label for="inn">Notas</label><textarea id="inn" name="notes" rows="3"></textarea>
    <label for="ind">Próximo contacto (opcional)</label><input id="ind" type="datetime-local" name="next_contact_at">
    <button class="btn btn-primary">Registar</button>
  </form>
</section>

<section class="card">
  <h2>Tarefas e lembretes</h2>
  <ul class="tasks">${tasks.map((t) => html`<li class="${t.done_at ? "done" : t.due_at < nowIso() ? "late" : ""}"><span><strong>${t.title}</strong><br><span class="small">${fmtDate(t.due_at, true)}${t.aname ? ` · ${t.aname}` : ""}</span></span>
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
  <ul class="tasks">${bookings.map((b) => html`<li><span><strong>${b.tname || "Modalidade por definir"}</strong><br><span class="small">${b.scheduled_at ? fmtDate(b.scheduled_at, true) : `Pedido: ${PREFERRED_TIME[b.preferred_time] || "—"}`}</span></span>
    <form method="post" action="/admin/aulas/${b.id}" class="row">${csrf(ctx)}<select name="status" aria-label="Estado da aula">${["pedido", "agendada", "realizada", "faltou", "cancelada"].map((s) => html`<option value="${s}"${sel(b.status, s)}>${s[0].toUpperCase() + s.slice(1)}</option>`)}</select><button class="btn btn-small">OK</button></form></li>`)}
  ${bookings.length ? "" : html`<li class="empty">Sem pedidos de aula experimental.</li>`}</ul>
  <p class="hint">Registo interno. Não cria reservas no Regybox.</p>
</section>

<section class="card wide">
  <h2>Histórico</h2>
  <ol class="timeline">
    ${[...inter.map((i) => ({ at: i.created_at, html: html`<strong>${INTERACTION[i.type]}</strong>${i.outcome ? html` — ${i.outcome}` : ""}${i.notes ? html`<br>${i.notes}` : ""}<br><span class="small">${i.uname || "Site"}</span>` })),
      ...hist.map((h) => ({ at: h.created_at, html: html`Estado: ${h.from_status ? html`${STATUS[h.from_status]} → ` : ""}<strong>${STATUS[h.to_status]}</strong><br><span class="small">${h.uname || "Site"}</span>` }))]
      .sort((a, b) => (a.at < b.at ? 1 : -1)).map((e) => html`<li><time>${fmtDate(e.at, true)}</time><div>${e.html}</div></li>`)}
  </ol>
</section>

${ctx.user.role === "admin" ? html`<section class="card wide danger-zone"><h2>Proteção de dados</h2>
  <p>Pedidos dos titulares: exporte os dados deste lead (direito de acesso/portabilidade) ou anonimize-o (direito ao apagamento). A anonimização é irreversível e mantém apenas dados estatísticos.</p>
  <div class="row"><a class="btn" href="/admin/leads/${l.id}/dados.json">Exportar dados (JSON)</a>
  ${mkt?.granted ? html`<form method="post" action="/admin/leads/${l.id}/retirar-marketing">${csrf(ctx)}<button class="btn">Registar retirada do consentimento de marketing</button></form>` : ""}
  <form method="post" action="/admin/leads/${l.id}/anonimizar" data-confirm="Anonimizar este lead? Esta ação não pode ser desfeita.">${csrf(ctx)}<button class="btn btn-danger">Anonimizar lead</button></form></div>
  <details><summary>Registos de consentimento (${consents.length})</summary><ul>${consents.map((c) => html`<li>${fmtDate(c.created_at, true)} · ${c.purpose} · ${c.granted ? "concedido" : "não concedido"} · versão ${c.policy_version}${c.withdrawn_at ? html` · retirado em ${fmtDate(c.withdrawn_at)}` : ""}</li>`)}</ul></details>
</section>` : ""}
</div>`);
}

// Mensagens de WhatsApp preparadas por fase (Click to Chat, gratuito; enviadas sempre por uma pessoa)
function waTemplates(l: any): [string, string][] {
  const n = (l.name || "").split(" ")[0];
  const aula = l.tname ? ` de ${l.tname}` : "";
  return [
    ["1.º contacto", `Olá ${n}! Fala o FitGroupStudio 👋 Recebemos o teu pedido${aula ? ` para experimentar a aula${aula}` : ""}. Que dia e hora te dão mais jeito para vires treinar connosco?`],
    ["Confirmar aula experimental", `Olá ${n}! Só para confirmar a tua aula experimental${aula} no FitGroupStudio. Traz roupa confortável, água e toalha. Estamos no Pavilhão Multiusos de Rio Maior (topo norte, 1.º piso). Até já!`],
    ["Depois da aula", `Olá ${n}! Obrigado por teres experimentado o FitGroupStudio. Como te sentiste na aula? Se quiseres, explico-te os planos que encaixam melhor na tua rotina.`],
    ["Faltou à aula", `Olá ${n}! Sentimos a tua falta na aula experimental. Queres marcar outro dia? Diz-nos o horário que te dá mais jeito.`],
    ["Sem resposta", `Olá ${n}! Ainda tens interesse em experimentar o FitGroupStudio? Se preferires, podemos falar noutra altura.`],
  ];
}

async function getLead(ctx: ACtx, id: string) {
  const l = await first<any>(ctx.env, "SELECT * FROM leads WHERE id = ? AND anonymized_at IS NULL", id);
  if (!l) throw new HttpError(404, "Lead não encontrado.");
  return l;
}

export async function leadStatus(ctx: ACtx, id: string) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const l = await getLead(ctx, id);
  const to = str(f, "status", 30);
  if (!STATUS[to]) throw new HttpError(400, "Estado inválido.");
  const env = ctx.env;
  const stmts: D1PreparedStatement[] = [];
  const sets: string[] = ["status = ?", "updated_at = ?"];
  const binds: unknown[] = [to, nowIso()];
  if (to === "convertido") {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(f.get("converted_on") || "") ? lisbonLocalToIso(`${f.get("converted_on")}T12:00`) : nowIso();
    sets.push("converted_at = ?", "converted_plan_id = ?"); binds.push(d, intOrNull(f.get("converted_plan_id")));
  } else if (l.status === "convertido") { sets.push("converted_at = NULL", "converted_plan_id = NULL"); }
  if (to === "nao_convertido") { sets.push("lost_reason = ?"); binds.push(str(f, "lost_reason", 200) || null); }
  stmts.push(env.DB.prepare(`UPDATE leads SET ${sets.join(", ")} WHERE id = ?`).bind(...binds, id));
  if (to !== l.status) stmts.push(env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status, user_id) VALUES (?, ?, ?, ?)").bind(id, l.status, to, ctx.user.id));
  // Aula experimental
  const open = await first<any>(env, "SELECT id FROM booking_requests WHERE lead_id = ? AND status IN ('pedido','agendada') ORDER BY created_at DESC LIMIT 1", id);
  if (to === "aula_agendada") {
    const when = lisbonLocalToIso(f.get("scheduled_at"));
    const ct = intOrNull(f.get("class_type_id"));
    if (open) stmts.push(env.DB.prepare("UPDATE booking_requests SET status = 'agendada', scheduled_at = COALESCE(?, scheduled_at), class_type_id = COALESCE(?, class_type_id), updated_at = ? WHERE id = ?").bind(when, ct, nowIso(), open.id));
    else stmts.push(env.DB.prepare("INSERT INTO booking_requests (lead_id, class_type_id, status, scheduled_at) VALUES (?, ?, 'agendada', ?)").bind(id, ct ?? l.class_type_id, when));
  }
  if (to === "aula_realizada") {
    const last = open || (await first<any>(env, "SELECT id FROM booking_requests WHERE lead_id = ? ORDER BY created_at DESC LIMIT 1", id));
    if (last) stmts.push(env.DB.prepare("UPDATE booking_requests SET status = 'realizada', updated_at = ? WHERE id = ?").bind(nowIso(), last.id));
    else stmts.push(env.DB.prepare("INSERT INTO booking_requests (lead_id, class_type_id, status, scheduled_at) VALUES (?, ?, 'realizada', ?)").bind(id, l.class_type_id, nowIso()));
  }
  // Automatizações: tarefas de seguimento conforme o novo estado
  const owner = l.owner_id ?? ctx.user.id;
  if (to !== l.status) {
    stmts.push(env.DB.prepare("UPDATE lead_tasks SET done_at = ? WHERE lead_id = ? AND done_at IS NULL AND title IN (?, ?)").bind(nowIso(), id, AUTO.novo, AUTO.semResposta));
    if (to === "aula_agendada") {
      const when = lisbonLocalToIso(f.get("scheduled_at"));
      if (when) stmts.push(taskStmt(env, id, AUTO.confirmar, new Date(Math.max(Date.now() + 3600e3, new Date(when).getTime() - 20 * 3600e3)).toISOString(), owner));
    }
    if (to === "aula_realizada") stmts.push(taskStmt(env, id, AUTO.posAula, inHours(24), owner));
    if (to === "negociacao") stmts.push(taskStmt(env, id, AUTO.negociacao, inHours(72), owner));
    if (to === "convertido" || to === "nao_convertido") stmts.push(env.DB.prepare("UPDATE lead_tasks SET done_at = ? WHERE lead_id = ? AND done_at IS NULL").bind(nowIso(), id));
  }
  await env.DB.batch(stmts);
  await audit(env, ctx.user.id, "estado", "leads", id, `${l.status} → ${to}`);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent(`Estado alterado para "${STATUS[to]}".`)}`);
}

export async function leadFollowUp(ctx: ACtx, id: string) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await getLead(ctx, id);
  await run(ctx.env, "UPDATE leads SET owner_id = ?, next_contact_at = ?, internal_notes = ?, updated_at = ? WHERE id = ?",
    intOrNull(f.get("owner_id")), lisbonLocalToIso(f.get("next_contact_at")), str(f, "internal_notes", 4000) || null, nowIso(), id);
  await audit(ctx.env, ctx.user.id, "seguimento", "leads", id);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Seguimento guardado.")}`);
}

export async function leadInteraction(ctx: ACtx, id: string) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await getLead(ctx, id);
  const type = str(f, "type", 20);
  if (!INTERACTION[type]) throw new HttpError(400, "Tipo inválido.");
  const stmts = [ctx.env.DB.prepare("INSERT INTO lead_interactions (lead_id, type, outcome, notes, user_id) VALUES (?, ?, ?, ?, ?)").bind(id, type, str(f, "outcome", 80) || null, str(f, "notes", 2000) || null, ctx.user.id)];
  const next = lisbonLocalToIso(f.get("next_contact_at"));
  stmts.push(ctx.env.DB.prepare(`UPDATE leads SET updated_at = ?${next ? ", next_contact_at = ?" : ""} WHERE id = ?`).bind(...(next ? [nowIso(), next, id] : [nowIso(), id])));
  await ctx.env.DB.batch(stmts);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Interação registada.")}`);
}

export async function leadTask(ctx: ACtx, id: string) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await getLead(ctx, id);
  const due = lisbonLocalToIso(f.get("due_at"));
  const title = str(f, "title", 160);
  if (!due || !title) throw new HttpError(400, "Indique o título e a data da tarefa.");
  await run(ctx.env, "INSERT INTO lead_tasks (lead_id, title, due_at, assignee_id, created_by) VALUES (?, ?, ?, ?, ?)", id, title, due, intOrNull(f.get("assignee_id")) ?? ctx.user.id, ctx.user.id);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Tarefa adicionada.")}`);
}

export async function taskDone(ctx: ACtx, tid: number) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const t = await first<any>(ctx.env, "SELECT lead_id FROM lead_tasks WHERE id = ?", tid);
  if (!t) throw new HttpError(404, "Tarefa não encontrada.");
  await run(ctx.env, "UPDATE lead_tasks SET done_at = ? WHERE id = ?", nowIso(), tid);
  const back = ctx.req.headers.get("referer") || "";
  return redirect(back.includes("/admin/tarefas") ? "/admin/tarefas?ok=Tarefa%20conclu%C3%ADda." : `/admin/leads/${t.lead_id}?ok=Tarefa%20conclu%C3%ADda.`);
}

export async function bookingStatus(ctx: ACtx, bid: number) {
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  const st = str(f, "status", 20);
  if (!["pedido", "agendada", "realizada", "faltou", "cancelada"].includes(st)) throw new HttpError(400, "Estado inválido.");
  const b = await first<any>(ctx.env, "SELECT b.lead_id, l.status FROM booking_requests b JOIN leads l ON l.id = b.lead_id WHERE b.id = ?", bid);
  if (!b) throw new HttpError(404, "Pedido não encontrado.");
  const stmts = [ctx.env.DB.prepare("UPDATE booking_requests SET status = ?, updated_at = ? WHERE id = ?").bind(st, nowIso(), bid)];
  if (st === "faltou") stmts.push(taskStmt(ctx.env, b.lead_id, AUTO.faltou, inHours(24), ctx.user.id));
  if (st === "realizada") stmts.push(taskStmt(ctx.env, b.lead_id, AUTO.posAula, inHours(24), ctx.user.id));
  // Manter o funil coerente: aula realizada avança o lead se ainda estiver numa fase anterior
  const rank = (s: string) => STATUS_ORDER.indexOf(s);
  if (st === "realizada" && rank(b.status) < rank("aula_realizada") && b.status !== "nao_convertido") {
    stmts.push(ctx.env.DB.prepare("UPDATE leads SET status = 'aula_realizada', updated_at = ? WHERE id = ?").bind(nowIso(), b.lead_id));
    stmts.push(ctx.env.DB.prepare("INSERT INTO lead_status_history (lead_id, from_status, to_status, user_id) VALUES (?, ?, 'aula_realizada', ?)").bind(b.lead_id, b.status, ctx.user.id));
  }
  await ctx.env.DB.batch(stmts);
  return redirect(`/admin/leads/${b.lead_id}?ok=${encodeURIComponent("Aula experimental atualizada.")}`);
}

// ---------- RGPD por lead ----------
export async function leadExportJson(ctx: ACtx, id: string) {
  requireRole(ctx.user, "admin");
  const l = await first<any>(ctx.env, "SELECT * FROM leads WHERE id = ?", id);
  if (!l) throw new HttpError(404, "Lead não encontrado.");
  const [inter, consents, bookings] = await Promise.all([
    all(ctx.env, "SELECT type, outcome, notes, created_at FROM lead_interactions WHERE lead_id = ?", id),
    all(ctx.env, "SELECT purpose, granted, policy_version, text_shown, created_at, withdrawn_at FROM consent_records WHERE subject_type = 'lead' AND subject_id = ?", id),
    all(ctx.env, "SELECT class_type_id, preferred_time, status, scheduled_at, created_at FROM booking_requests WHERE lead_id = ?", id),
  ]);
  await audit(ctx.env, ctx.user.id, "exportar_titular", "leads", id);
  return new Response(JSON.stringify({ exportado_em: nowIso(), lead: l, interacoes: inter, consentimentos: consents, aulas_experimentais: bookings }, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="dados-lead-${id.slice(0, 8)}.json"`, "Cache-Control": "no-store" },
  });
}

export async function anonymizeLead(env: ACtx["env"], id: string) {
  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare(`UPDATE leads SET name = 'Anonimizado', phone = NULL, email = NULL, message = NULL, internal_notes = NULL, lost_reason = NULL,
      landing_page = NULL, source_page = NULL, referrer_host = NULL, next_contact_at = NULL, anonymized_at = ?, updated_at = ? WHERE id = ?`).bind(now, now, id),
    env.DB.prepare("UPDATE lead_interactions SET notes = NULL WHERE lead_id = ?").bind(id),
    env.DB.prepare("DELETE FROM lead_tasks WHERE lead_id = ?").bind(id),
    env.DB.prepare("UPDATE contact_requests SET lead_id = NULL WHERE lead_id = ?").bind(id),
  ]);
}

export async function leadAnonymize(ctx: ACtx, id: string) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await anonymizeLead(ctx.env, id);
  await audit(ctx.env, ctx.user.id, "anonimizar", "leads", id);
  return redirect(`/admin/leads?ok=${encodeURIComponent("Lead anonimizado.")}`);
}

export async function leadWithdrawMarketing(ctx: ACtx, id: string) {
  requireRole(ctx.user, "admin");
  const f = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, f);
  await ctx.env.DB.batch([
    ctx.env.DB.prepare("UPDATE consent_records SET withdrawn_at = ? WHERE subject_type = 'lead' AND subject_id = ? AND purpose = 'marketing' AND withdrawn_at IS NULL").bind(nowIso(), id),
    ctx.env.DB.prepare("UPDATE leads SET marketing_consent = 0, updated_at = ? WHERE id = ?").bind(nowIso(), id),
  ]);
  await audit(ctx.env, ctx.user.id, "retirar_marketing", "leads", id);
  return redirect(`/admin/leads/${id}?ok=${encodeURIComponent("Retirada do consentimento registada.")}`);
}

// ---------- Exportação CSV (apenas administradores; fica registada) ----------
export async function leadsCsv(ctx: ACtx) {
  requireRole(ctx.user, "admin");
  const { where, binds } = buildFilter(ctx.url);
  const rows = await all<any>(ctx.env, `SELECT l.*, t.name AS tname, p.name AS pname, cp.name AS cpname, COALESCE(u.name, u.email) AS owner FROM leads l
    LEFT JOIN class_types t ON t.id = l.class_type_id LEFT JOIN membership_plans p ON p.id = l.plan_id LEFT JOIN membership_plans cp ON cp.id = l.converted_plan_id
    LEFT JOIN admin_users u ON u.id = l.owner_id WHERE ${where} ORDER BY l.created_at DESC LIMIT 5000`, ...binds);
  const cols: [string, (r: any) => unknown][] = [
    ["id", (r) => r.id], ["nome", (r) => r.name], ["telemovel", (r) => r.phone], ["email", (r) => r.email], ["estado", (r) => STATUS[r.status]],
    ["objetivo", (r) => GOALS[r.goal] || ""], ["experiencia", (r) => EXPERIENCE[r.experience] || ""], ["modalidade", (r) => r.tname], ["horario_preferido", (r) => PREFERRED_TIME[r.preferred_time] || ""], ["dia_preferido", (r) => PREFERRED_DAY[r.preferred_day] || ""],
    ["formulario", (r) => FORMS[r.form]], ["origem", (r) => CHANNELS[r.channel] || r.channel], ["pagina_origem", (r) => r.source_page], ["campanha", (r) => r.utm_campaign],
    ["plano_interesse", (r) => r.pname], ["responsavel", (r) => r.owner], ["proximo_contacto", (r) => fmtDate(r.next_contact_at, true)], ["entrada", (r) => fmtDate(r.created_at, true)],
    ["convertido_em", (r) => fmtDate(r.converted_at)], ["plano_convertido", (r) => r.cpname], ["consentimento_marketing", (r) => (r.marketing_consent ? "sim" : "não")],
  ];
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita injeção de fórmulas
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = "\uFEFF" + [cols.map(([h]) => h).join(";"), ...rows.map((r) => cols.map(([, fn]) => cell(fn(r))).join(";"))].join("\r\n");
  await audit(ctx.env, ctx.user.id, "exportar_csv", "leads", undefined, `${rows.length} registos; filtros: ${ctx.url.search}`);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="leads-fgs-${nowIso().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
