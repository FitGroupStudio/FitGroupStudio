// Painel principal, funil comercial e tarefas. Todos os indicadores são calculados a partir de dados reais.
import { all, first } from "../lib/db";
import { html, raw } from "../lib/html";
import { CHANNELS, fmtDate, lisbonLocalToIso, lisbonParts, nowIso, STATUS, STATUS_ORDER } from "../lib/util";
import { ACtx, adminPage, csrf } from "./layout";
import { statusPill } from "./leads";

const RANK_SQL = `(SELECT MAX(CASE h.to_status WHEN 'novo' THEN 0 WHEN 'contactado' THEN 1 WHEN 'aguarda_resposta' THEN 2 WHEN 'aula_agendada' THEN 3
  WHEN 'aula_realizada' THEN 4 WHEN 'negociacao' THEN 5 WHEN 'convertido' THEN 6 ELSE 0 END) FROM lead_status_history h WHERE h.lead_id = l.id)`;

const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(1).replace(".", ",")}%` : "—");

function period(url: URL) {
  const today = lisbonParts().day;
  const de = url.searchParams.get("de");
  const ate = url.searchParams.get("ate");
  const from = de && /^\d{4}-\d{2}-\d{2}$/.test(de) ? de : today.slice(0, 8) + "01";
  const to = ate && /^\d{4}-\d{2}-\d{2}$/.test(ate) ? ate : today;
  const fromIso = lisbonLocalToIso(from + "T00:00")!;
  const toIso = new Date(new Date(lisbonLocalToIso(to + "T00:00")!).getTime() + 864e5).toISOString();
  return { from, to, fromIso, toIso };
}

function periodForm(url: URL, action: string) {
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

async function funnel(ctx: ACtx, fromIso: string, toIso: string, fromDay: string, toDay: string) {
  const env = ctx.env;
  const [cohort, visits, conv, show, avg, byChannel, convByChannel] = await Promise.all([
    first<any>(env, `WITH c AS (SELECT l.id, ${RANK_SQL} AS mr, l.status FROM leads l WHERE l.created_at >= ? AND l.created_at < ?)
      SELECT COUNT(*) AS total, SUM(mr >= 1) AS contactados, SUM(mr >= 3) AS agendadas, SUM(mr >= 4) AS realizadas, SUM(mr >= 5) AS negociacao, SUM(mr >= 6) AS convertidos,
      SUM(status = 'nao_convertido') AS perdidos FROM c`, fromIso, toIso),
    first<any>(env, "SELECT COALESCE(SUM(count), 0) AS n FROM visits_daily WHERE day >= ? AND day <= ?", fromDay, toDay),
    first<any>(env, "SELECT COUNT(*) AS n FROM leads WHERE status = 'convertido' AND converted_at >= ? AND converted_at < ?", fromIso, toIso),
    first<any>(env, "SELECT SUM(status = 'realizada') AS r, SUM(status = 'faltou') AS f FROM booking_requests WHERE scheduled_at >= ? AND scheduled_at < ?", fromIso, toIso),
    first<any>(env, "SELECT AVG(julianday(converted_at) - julianday(created_at)) AS d FROM leads WHERE status = 'convertido' AND converted_at >= ? AND converted_at < ?", fromIso, toIso),
    all<any>(env, "SELECT channel, COUNT(*) AS n FROM leads WHERE created_at >= ? AND created_at < ? GROUP BY channel ORDER BY n DESC", fromIso, toIso),
    all<any>(env, "SELECT channel, COUNT(*) AS n FROM leads WHERE status = 'convertido' AND converted_at >= ? AND converted_at < ? GROUP BY channel ORDER BY n DESC", fromIso, toIso),
  ]);
  return { cohort: cohort || {}, visits: visits?.n || 0, newMembers: conv?.n || 0, show: show || {}, avgDays: avg?.d, byChannel, convByChannel };
}

function bars(rows: { label: string; a: number; b: number }[], la: string, lb: string) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.a, r.b)));
  const W = 720, H = 220, pad = 28, bw = (W - pad * 2) / rows.length;
  return raw(`<figure class="chart"><svg viewBox="0 0 ${W} ${H + 30}" role="img" aria-label="Leads e novos sócios por mês">
${rows.map((r, i) => {
  const x = pad + i * bw; const ha = (r.a / max) * H; const hb = (r.b / max) * H;
  return `<g><rect x="${x + bw * 0.12}" y="${H - ha}" width="${bw * 0.36}" height="${ha}" rx="3" class="ba"><title>${r.label}: ${r.a} ${la}</title></rect>
<rect x="${x + bw * 0.52}" y="${H - hb}" width="${bw * 0.36}" height="${hb}" rx="3" class="bb"><title>${r.label}: ${r.b} ${lb}</title></rect>
${r.a ? `<text x="${x + bw * 0.3}" y="${H - ha - 4}" text-anchor="middle" class="v">${r.a}</text>` : ""}${r.b ? `<text x="${x + bw * 0.7}" y="${H - hb - 4}" text-anchor="middle" class="v">${r.b}</text>` : ""}
<text x="${x + bw / 2}" y="${H + 18}" text-anchor="middle" class="l">${r.label}</text></g>`;
}).join("")}
<line x1="${pad}" x2="${W - pad}" y1="${H}" y2="${H}" class="axis"/></svg>
<figcaption><span class="key ka"></span>${la} <span class="key kb"></span>${lb}</figcaption></figure>`);
}

export async function dashboard(ctx: ACtx) {
  const env = ctx.env;
  const p = period(ctx.url);
  const now = nowIso();
  const months: string[] = [];
  const t = lisbonParts();
  for (let i = 11; i >= 0; i--) { const d = new Date(Date.UTC(Number(t.day.slice(0, 4)), Number(t.day.slice(5, 7)) - 1 - i, 1)); months.push(d.toISOString().slice(0, 7)); }
  const [f, pipeline, monthlyLeads, monthlyConv, overdue, upcoming, newCount, contacts] = await Promise.all([
    funnel(ctx, p.fromIso, p.toIso, p.from, p.to),
    all<any>(env, "SELECT status, COUNT(*) AS n FROM leads WHERE anonymized_at IS NULL GROUP BY status"),
    all<any>(env, "SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM leads WHERE created_at >= ? GROUP BY m", months[0] + "-01"),
    all<any>(env, "SELECT substr(converted_at, 1, 7) AS m, COUNT(*) AS n FROM leads WHERE status = 'convertido' AND converted_at >= ? GROUP BY m", months[0] + "-01"),
    first<any>(env, "SELECT COUNT(*) AS n FROM leads WHERE anonymized_at IS NULL AND status NOT IN ('convertido','nao_convertido') AND next_contact_at < ?", now),
    all<any>(env, `SELECT b.scheduled_at, l.id, l.name, t.name AS tname FROM booking_requests b JOIN leads l ON l.id = b.lead_id LEFT JOIN class_types t ON t.id = b.class_type_id
      WHERE b.status = 'agendada' AND b.scheduled_at >= ? ORDER BY b.scheduled_at LIMIT 6`, new Date(Date.now() - 3 * 3600e3).toISOString()),
    first<any>(env, "SELECT COUNT(*) AS n FROM leads WHERE status = 'novo' AND anonymized_at IS NULL"),
    first<any>(env, "SELECT COUNT(*) AS n FROM contact_requests WHERE status = 'novo'"),
  ]);
  const pc: Record<string, number> = Object.fromEntries(pipeline.map((r) => [r.status, r.n]));
  const total = pipeline.reduce((a, r) => a + r.n, 0);
  const ml: Record<string, number> = Object.fromEntries(monthlyLeads.map((r) => [r.m, r.n]));
  const mc: Record<string, number> = Object.fromEntries(monthlyConv.map((r) => [r.m, r.n]));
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
  <ul class="pipeline">${STATUS_ORDER.map((s) => html`<li><a href="/admin/leads?status=${s}">${statusPill(s)}<strong>${pc[s] || 0}</strong></a><span class="bar" style="width:${total ? Math.round(((pc[s] || 0) / total) * 100) : 0}%"></span></li>`)}</ul>
</section>
<section class="card"><h2>Origem dos contactos (período)</h2>
  ${f.byChannel.length ? html`<table class="table compact"><thead><tr><th>Origem</th><th>Leads</th><th>Sócios</th></tr></thead><tbody>${f.byChannel.map((r) => html`<tr><td>${CHANNELS[r.channel] || r.channel}</td><td>${r.n}</td><td>${f.convByChannel.find((x) => x.channel === r.channel)?.n || 0}</td></tr>`)}</tbody></table>` : html`<p class="empty">Ainda sem leads neste período.</p>`}
</section>
</div>
<section class="card"><h2>Evolução mensal (últimos 12 meses)</h2>
  ${bars(months.map((m) => ({ label: `${MON[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`, a: ml[m] || 0, b: mc[m] || 0 })), "leads", "novos sócios")}
</section>
<section class="card"><h2>Próximas aulas experimentais</h2>
  ${upcoming.length ? html`<ul class="tasks">${upcoming.map((u) => html`<li><span><a href="/admin/leads/${u.id}"><strong>${u.name}</strong></a><br><span class="small">${u.tname || "—"}</span></span><time>${fmtDate(u.scheduled_at, true)}</time></li>`)}</ul>` : html`<p class="empty">Sem aulas experimentais agendadas.</p>`}
</section>`);
}

export async function funnelPage(ctx: ACtx) {
  const p = period(ctx.url);
  const f = await funnel(ctx, p.fromIso, p.toIso, p.from, p.to);
  const [evs, evPages] = await Promise.all([
    all(ctx.env, "SELECT event, SUM(count) AS n FROM events_daily WHERE day >= ? AND day <= ? GROUP BY event", p.from, p.to),
    all(ctx.env, "SELECT event, path, SUM(count) AS n FROM events_daily WHERE day >= ? AND day <= ? AND event IN ('click_whatsapp','click_experimental_class','form_submit','promo_view','promo_regybox','promo_submit') GROUP BY event, path ORDER BY n DESC LIMIT 12", p.from, p.to),
  ]);
  const EV: [string, string][] = [["click_experimental_class", "Cliques em «Marcar aula experimental»"], ["form_start", "Formulários começados"], ["form_submit", "Pedidos de aula experimental enviados"],
    ["promo_view", "Promoção de janeiro: visitas à página"], ["promo_regybox", "Promoção: cliques para a inscrição na Regybox"], ["promo_submit", "Promoção: contactos enviados"], ["promo_trial", "Promoção: pedidos de aula experimental"],
    ["promo_wa_promocao", "WhatsApp: como funciona a promoção"], ["promo_wa_aulas", "WhatsApp: que aulas têm"], ["promo_wa_pt", "WhatsApp: treinos de PT"], ["promo_wa_app", "WhatsApp: app alimentar"], ["promo_wa_visita", "WhatsApp: visitar o estúdio"], ["promo_wa_avaliacao", "WhatsApp: marcar avaliação"], ["promo_wa_direto", "WhatsApp: falar diretamente"], ["promo_wa_campanha", "WhatsApp: botão geral da campanha"], ["promo_offer_view", "Promoção: viram a oferta"], ["promo_nutrition_view", "Promoção: viram a Nutrition"], ["promo_rb_ig_ads", "Cliques para a inscrição: anúncios Instagram"], ["promo_rb_fb_ads", "Cliques para a inscrição: anúncios Facebook"], ["promo_rb_social", "Cliques para a inscrição: redes sociais, sem anúncio"], ["promo_rb_whatsapp", "Cliques para a inscrição: WhatsApp"], ["promo_rb_google", "Cliques para a inscrição: Google"], ["promo_rb_direto", "Cliques para a inscrição: acesso direto"], ["promo_rb_outro", "Cliques para a inscrição: outra origem"],
    ["click_whatsapp", "Cliques no WhatsApp"], ["click_phone", "Cliques para telefonar"], ["click_email", "Cliques no email"], ["play_video", "Vídeos das aulas vistos"], ["click_membership", "Cliques em planos / adesão"],
    ["click_schedule", "Cliques nos horários"], ["click_personal_training", "Cliques no treino personalizado"], ["click_nutrition", "Cliques na Nutrition"]];
  const evN = (k: string) => Number(evs.find((r: any) => r.event === k)?.n || 0);
  const c = f.cohort;
  const steps: [string, number, number | null][] = [
    ["Visitantes (visitas ao site)", f.visits, null],
    ["Leads", c.total || 0, f.visits],
    ["Aulas marcadas", c.agendadas || 0, c.total || 0],
    ["Aulas realizadas", c.realizadas || 0, c.agendadas || 0],
    ["Negociação", c.negociacao || 0, c.realizadas || 0],
    ["Novos sócios", c.convertidos || 0, c.negociacao || 0],
  ];
  const max = Math.max(1, ...steps.map((s) => s[1]));
  return adminPage(ctx, "Funil e métricas", html`
<header class="page-title"><h1>Funil comercial</h1>${periodForm(ctx.url, "/admin/funil")}</header>
<p class="intro">Coorte: leads que entraram entre ${fmtDate(p.fromIso)} e ${fmtDate(new Date(new Date(p.toIso).getTime() - 1).toISOString())}, e até onde chegaram no funil (mesmo que tenham saltado etapas). Pedidos de informação geral não contam como sócios.</p>
<section class="card"><ol class="funnel">${steps.map(([l, n, prev]) => html`<li><span class="fl">${l}</span><span class="fb"><i style="width:${Math.max(2, Math.round((n / max) * 100))}%"></i></span><strong>${n}</strong><span class="small">${prev !== null ? pct(n, prev) : ""}</span></li>`)}</ol></section>
<section class="kpis">
  <div class="kpi"><p>Visitante → lead</p><strong>${pct(c.total || 0, f.visits)}</strong></div>
  <div class="kpi"><p>Lead → aula marcada</p><strong>${pct(c.agendadas || 0, c.total || 0)}</strong></div>
  <div class="kpi"><p>Taxa de comparência</p><strong>${pct(f.show.r || 0, (f.show.r || 0) + (f.show.f || 0))}</strong><span>aulas com data no período: ${f.show.r || 0} realizadas, ${f.show.f || 0} faltas</span></div>
  <div class="kpi"><p>Aula → sócio</p><strong>${pct(c.convertidos || 0, c.realizadas || 0)}</strong></div>
  <div class="kpi hero"><p>Conversão global</p><strong>${pct(c.convertidos || 0, c.total || 0)}</strong><span>lead → sócio</span></div>
  <div class="kpi"><p>Tempo médio até conversão</p><strong>${f.avgDays !== null && f.avgDays !== undefined ? `${Math.round(f.avgDays)} dias` : "—"}</strong><span>sócios convertidos no período</span></div>
</section>
<section class="card"><h2>Origem dos novos sócios (convertidos no período)</h2>
${f.convByChannel.length ? html`<table class="table compact"><thead><tr><th>Origem</th><th>Novos sócios</th></tr></thead><tbody>${f.convByChannel.map((r) => html`<tr><td>${CHANNELS[r.channel] || r.channel}</td><td>${r.n}</td></tr>`)}</tbody></table>` : html`<p class="empty">Sem conversões neste período.</p>`}
</section>
<section class="card"><h2>Interações no site</h2>
<table class="table compact"><thead><tr><th>Interação</th><th>Total no período</th></tr></thead><tbody>${EV.map(([k, l]) => html`<tr><td>${l}</td><td>${evN(k)}</td></tr>`)}</tbody></table>
${evPages.length ? html`<h3>Páginas que geram mais contactos</h3><table class="table compact"><thead><tr><th>Página</th><th>Interação</th><th>Total</th></tr></thead><tbody>${evPages.map((r: any) => html`<tr><td>${r.path}</td><td>${(EV.find(([k]) => k === r.event) || ["", r.event])[1]}</td><td>${r.n}</td></tr>`)}</tbody></table>` : ""}
</section>
<p class="small">As visitas e interações são contadas sem cookies nem dados pessoais (só o tipo de interação e a página). (uma por entrada no site vinda de fora). Leitores com bloqueadores ou sem JavaScript não são contados, por isso a taxa visitante → lead é aproximada.</p>`);
}

export async function tasksPage(ctx: ACtx) {
  const env = ctx.env;
  const now = nowIso();
  const mine = ctx.url.searchParams.get("minhas") === "1";
  const own = mine ? " AND t.assignee_id = ?" : "";
  const b = mine ? [ctx.user.id] : [];
  const [tasks, followups, stale, trials] = await Promise.all([
    all<any>(env, `SELECT t.*, l.name, l.id AS lid, COALESCE(u.name, u.email) AS aname FROM lead_tasks t JOIN leads l ON l.id = t.lead_id LEFT JOIN admin_users u ON u.id = t.assignee_id
      WHERE t.done_at IS NULL${own} ORDER BY t.due_at LIMIT 200`, ...b),
    all<any>(env, `SELECT l.id, l.name, l.status, l.next_contact_at FROM leads l WHERE l.anonymized_at IS NULL AND l.status NOT IN ('convertido','nao_convertido')
      AND l.next_contact_at IS NOT NULL AND l.next_contact_at < ?${mine ? " AND l.owner_id = ?" : ""} ORDER BY l.next_contact_at LIMIT 100`, new Date(Date.now() + 7 * 864e5).toISOString(), ...b),
    all<any>(env, `SELECT l.id, l.name, l.status, l.created_at, l.updated_at FROM leads l WHERE l.anonymized_at IS NULL AND l.status NOT IN ('convertido','nao_convertido')
      AND l.next_contact_at IS NULL AND NOT EXISTS (SELECT 1 FROM lead_tasks t WHERE t.lead_id = l.id AND t.done_at IS NULL)
      AND l.updated_at < ?${mine ? " AND l.owner_id = ?" : ""} ORDER BY l.updated_at LIMIT 100`, new Date(Date.now() - 2 * 864e5).toISOString(), ...b),
    all<any>(env, `SELECT b.id, b.scheduled_at, b.status, l.id AS lid, l.name, t.name AS tname FROM booking_requests b JOIN leads l ON l.id = b.lead_id LEFT JOIN class_types t ON t.id = b.class_type_id
      WHERE b.status = 'agendada' AND b.scheduled_at >= ? ORDER BY b.scheduled_at LIMIT 50`, new Date(Date.now() - 24 * 3600e3).toISOString()),
  ]);
  const newNoContact = await all<any>(env, "SELECT id, name, created_at FROM leads WHERE status = 'novo' AND anonymized_at IS NULL ORDER BY created_at LIMIT 50");
  return adminPage(ctx, "Tarefas e seguimento", html`
<header class="page-title"><h1>Tarefas e seguimento</h1><nav class="row"><a href="/admin/tarefas"${!mine ? raw(' aria-current="page"') : ""}>Todas</a><a href="/admin/tarefas?minhas=1"${mine ? raw(' aria-current="page"') : ""}>Só as minhas</a></nav></header>
<div class="grid-2">
<section class="card"><h2>Novos contactos por tratar (${newNoContact.length})</h2>
  ${newNoContact.length ? html`<ul class="tasks">${newNoContact.map((l) => html`<li><a href="/admin/leads/${l.id}"><strong>${l.name}</strong></a><span class="small">entrou ${fmtDate(l.created_at, true)}</span></li>`)}</ul>` : html`<p class="empty">Tudo tratado.</p>`}</section>
<section class="card"><h2>Aulas experimentais próximas</h2>
  ${trials.length ? html`<ul class="tasks">${trials.map((t) => html`<li><span><a href="/admin/leads/${t.lid}"><strong>${t.name}</strong></a><br><span class="small">${t.tname || "—"}</span></span><time class="${t.scheduled_at < now ? "late" : ""}">${fmtDate(t.scheduled_at, true)}</time></li>`)}</ul>` : html`<p class="empty">Sem aulas agendadas.</p>`}</section>
<section class="card"><h2>Tarefas pendentes</h2>
  ${tasks.length ? html`<ul class="tasks">${tasks.map((t) => html`<li class="${t.due_at < now ? "late" : ""}"><span><strong>${t.title}</strong><br><a href="/admin/leads/${t.lid}">${t.name}</a> <span class="small">· ${fmtDate(t.due_at, true)}${t.aname ? ` · ${t.aname}` : ""}</span></span>
    <form method="post" action="/admin/tarefas/${t.id}/concluir">${csrf(ctx)}<button class="btn btn-small">Concluir</button></form></li>`)}</ul>` : html`<p class="empty">Sem tarefas pendentes.</p>`}</section>
<section class="card"><h2>Contactos agendados (atrasados e próximos 7 dias)</h2>
  ${followups.length ? html`<ul class="tasks">${followups.map((l) => html`<li class="${l.next_contact_at < now ? "late" : ""}"><span><a href="/admin/leads/${l.id}"><strong>${l.name}</strong></a><br>${statusPill(l.status)}</span><time>${fmtDate(l.next_contact_at, true)}</time></li>`)}</ul>` : html`<p class="empty">Nada agendado.</p>`}</section>
<section class="card wide"><h2>Leads sem seguimento</h2><p class="small">Em aberto, sem próxima data de contacto nem tarefas, e sem alterações há mais de 2 dias.</p>
  ${stale.length ? html`<ul class="tasks">${stale.map((l) => html`<li><span><a href="/admin/leads/${l.id}"><strong>${l.name}</strong></a> ${statusPill(l.status)}</span><span class="small">última alteração ${fmtDate(l.updated_at)}</span></li>`)}</ul>` : html`<p class="empty">Todos os leads em aberto têm seguimento.</p>`}</section>
</div>`);
}

export { STATUS };
