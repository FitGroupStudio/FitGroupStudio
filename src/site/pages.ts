import { all, first } from "../lib/db";
import { html, lines, md, raw, Raw } from "../lib/html";
import { euro, FILTER_GOALS, PERIODS, WEEKDAYS } from "../lib/util";
import { Ctx, intensityBar, layout, mediaUrl, openingHours, pageHead, waLink } from "./layout";

const B = (ctx: Ctx, k: string) => ctx.site.blocks[k] || "";

function photo(id: string | null | undefined, alt: string, cls = "", sizes = "") {
  if (!id) return "";
  return html`<img src="${mediaUrl(id)}" alt="${alt}" loading="lazy" decoding="async" class="${cls}"${sizes ? raw(` sizes="${sizes}"`) : ""}>`;
}

function classCard(t: any, from: string) {
  const goals = (t.goals || "").split(",").filter(Boolean);
  return html`<article class="class-card" data-goals="${goals.join(" ")}">
  ${t.photo_id ? html`<div class="class-card-img">${photo(t.photo_id, t.name)}</div>` : html`<div class="class-card-img placeholder" aria-hidden="true"><span>${t.name}</span></div>`}
  <div class="class-card-body">
    <h3><a href="/aulas-de-grupo/${t.slug}">${t.name}</a></h3>
    <p>${t.summary}</p>
    <p class="meta">${intensityBar(t.intensity)} <span>${t.duration_min} min</span></p>
    <ul class="tags">${goals.slice(0, 3).map((g: string) => html`<li>${FILTER_GOALS[g] || g}</li>`)}</ul>
  </div>
  <a class="card-link" href="/aula-experimental?modalidade=${t.slug}&from=${encodeURIComponent(from)}">Experimentar</a>
</article>`;
}

function planCard(p: any, ctx: Ctx) {
  return html`<article class="plan-card${p.highlight ? " is-highlight" : ""}">
  ${p.highlight ? html`<p class="plan-flag">O mais completo</p>` : ""}
  <h3>${p.name}</h3>
  <p class="plan-tag">${p.tagline}</p>
  <p class="price"><strong>${euro(p.price_cents)}</strong><span>/${PERIODS[p.period] || p.period}</span></p>
  <dl class="plan-facts">
    ${p.hours_included ? html`<dt>Horário</dt><dd>${p.hours_included}</dd>` : ""}
    ${p.classes_included ? html`<dt>Aulas</dt><dd>${p.classes_included}</dd>` : ""}
    ${p.commitment ? html`<dt>Fidelização</dt><dd>${p.commitment}</dd>` : ""}
  </dl>
  <ul class="checks">${lines(p.benefits).map((b) => html`<li>${b}</li>`)}</ul>
  ${p.conditions ? html`<p class="small">${p.conditions}</p>` : ""}
  <a class="btn ${p.highlight ? "btn-accent" : "btn-dark"}" href="/aderir?plano=${p.slug}">Quero aderir</a>
</article>`;
}

// ---------------- Página inicial ----------------
export async function home(ctx: Ctx) {
  const env = ctx.env;
  const [types, plans, services, testimonials, faqs, counts] = await Promise.all([
    all(env, "SELECT * FROM class_types WHERE active = 1 AND archived = 0 ORDER BY sort LIMIT 8"),
    all(env, "SELECT * FROM membership_plans WHERE active = 1 ORDER BY sort"),
    all(env, "SELECT * FROM services WHERE active = 1 ORDER BY sort"),
    all(env, "SELECT * FROM testimonials WHERE active = 1 AND consent_confirmed = 1 ORDER BY sort LIMIT 6"),
    all(env, "SELECT * FROM faqs WHERE active = 1 ORDER BY sort LIMIT 5"),
    first(env, "SELECT (SELECT COUNT(*) FROM class_types WHERE active = 1 AND archived = 0) AS types, (SELECT COUNT(*) FROM class_schedules s JOIN class_types t ON t.id = s.class_type_id WHERE s.published = 1 AND t.active = 1) AS weekly"),
  ]);
  const s = ctx.site.settings;
  const hero = s.hero_image_id;
  const monthly = Math.floor(((counts?.weekly || 0) * 52) / 12 / 10) * 10;
  const diffs = lines(B(ctx, "differentiators")).map((l) => l.split("|"));
  const minPrice = plans.length ? Math.min(...plans.map((p: any) => p.price_cents)) : null;

  const body = html`
<section class="hero${hero ? " has-img" : ""}">
  ${hero ? html`<img class="hero-img" src="${mediaUrl(hero)}" alt="" fetchpriority="high">` : ""}
  <div class="wrap hero-inner">
    <p class="kicker">${B(ctx, "hero_kicker")}</p>
    <h1 class="display">${B(ctx, "hero_title")}</h1>
    <p class="lead">${B(ctx, "hero_subtitle")}</p>
    <div class="cta-row">
      <a class="btn btn-accent btn-lg" href="/aula-experimental?from=/">Marcar aula experimental</a>
      <a class="btn btn-ghost btn-lg" href="${waLink(s.whatsapp, s.whatsapp_default_msg)}" rel="noopener" target="_blank">Falar no WhatsApp</a>
    </div>
  </div>
  <div class="stat-strip">
    <div class="wrap stats">
      ${monthly ? html`<p><strong>${monthly}+</strong><span>aulas por mês</span></p>` : ""}
      <p><strong>${counts?.types || 0}</strong><span>modalidades</span></p>
      <p><strong>7</strong><span>dias por semana</span></p>
      ${minPrice !== null ? html`<p><strong>${euro(minPrice)}</strong><span>planos a partir de, por mês</span></p>` : ""}
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap split">
    <div>
      <p class="kicker">Porquê o FGS</p>
      <h2 class="h-xl">${B(ctx, "value_title")}</h2>
      <p class="lead">${B(ctx, "value_text")}</p>
      ${lines(B(ctx, "home_photos"))[0] ? html`<figure class="photo-feature">${photo(lines(B(ctx, "home_photos"))[0], "A comunidade FitGroupStudio no estúdio")}</figure>` : ""}
    </div>
    <ol class="diffs">
      ${diffs.map(([t, d], i) => html`<li><span class="num">${String(i + 1).padStart(2, "0")}</span><div><h3>${t}</h3><p>${d || ""}</p></div></li>`)}
    </ol>
  </div>
</section>

<section class="section section-ink">
  <div class="wrap">
    <div class="section-head">
      <div><p class="kicker">Aulas de grupo</p><h2 class="h-xl">Escolhe pelo teu objetivo</h2><p>${B(ctx, "groups_intro")}</p></div>
      <a class="btn btn-light" href="/aulas-de-grupo">Ver todas as modalidades</a>
    </div>
    <div class="goal-chips">${Object.entries(FILTER_GOALS).map(([k, v]) => html`<a href="/aulas-de-grupo?objetivo=${k}">${v}</a>`)}</div>
    <div class="class-grid">${types.map((t) => classCard(t, "/"))}</div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head"><div><p class="kicker">Treino personalizado</p><h2 class="h-xl">Um treinador só para os teus objetivos</h2><p>${B(ctx, "pt_intro")}</p></div>
    <a class="btn btn-dark" href="/treino-personalizado">Conhecer o treino personalizado</a></div>
    <div class="service-row">
      ${services.map((sv: any) => html`<article class="service-mini">
        <h3>${sv.name}</h3><p>${sv.summary}</p>
        ${sv.price_from_cents ? html`<p class="from">Desde <strong>${euro(sv.price_from_cents)}</strong>${sv.price_note || ""}</p>` : html`<p class="from">Condições sob consulta</p>`}
        <a href="/treino-personalizado#${sv.slug}">Saber mais →</a></article>`)}
    </div>
  </div>
</section>

<section class="section section-accent">
  <div class="wrap split">
    <div><p class="kicker">Acompanhamento alimentar</p><h2 class="h-xl">FitGroupStudio Nutrition</h2><p class="lead">${B(ctx, "nutrition_intro")}</p></div>
    <div class="center-v"><a class="btn btn-dark btn-lg" href="/acompanhamento-alimentar">Conhecer o acompanhamento alimentar</a></div>
  </div>
</section>

${testimonials.length ? html`<section class="section"><div class="wrap"><p class="kicker">Testemunhos</p><h2 class="h-xl">Quem treina connosco</h2>
  <div class="quotes">${testimonials.map((t: any) => html`<figure class="quote">${t.photo_id ? photo(t.photo_id, t.author, "quote-photo") : ""}<blockquote>“${t.quote}”</blockquote><figcaption><strong>${t.author}</strong>${t.detail ? html` · ${t.detail}` : ""}</figcaption></figure>`)}</div></div></section>` : ""}

<section class="section section-paper">
  <div class="wrap">
    <div class="section-head"><div><p class="kicker">Planos</p><h2 class="h-xl">Um plano para a tua rotina</h2></div><a class="btn btn-dark" href="/planos">Comparar planos</a></div>
    <div class="plan-grid">${plans.map((p) => planCard(p, ctx))}</div>
  </div>
</section>

<section class="section">
  <div class="wrap split">
    <div>
      <p class="kicker">Horários e localização</p>
      <h2 class="h-xl">Em Rio Maior, no Pavilhão Multiusos</h2>
      <address class="lead">${s.address_line}<br>${s.postal_code} ${s.city}</address>
      ${openingHours(ctx)}
      <div class="cta-row"><a class="btn btn-dark" href="/horarios">Ver horário das aulas</a><a class="btn btn-ghost-dark" href="/contactos#mapa">Como chegar</a></div>
    </div>
    <div>
      <p class="kicker">Perguntas frequentes</p>
      <div class="faq-list">${faqs.map((f: any) => html`<details><summary>${f.question}</summary><p>${f.answer}</p></details>`)}</div>
      <p><a href="/perguntas-frequentes">Ver todas as perguntas →</a></p>
    </div>
  </div>
</section>

${finalCta(ctx, "/")}`;
  return layout(ctx, { title: s.seo_title, path: "/", body });
}

export function finalCta(ctx: Ctx, from: string, msg?: string) {
  const s = ctx.site.settings;
  return html`<section class="final-cta"><div class="wrap">
  <h2 class="display">A primeira aula é para experimentar.</h2>
  <p class="lead">Diz-nos o teu objetivo e o horário que te dá jeito. Nós tratamos do resto.</p>
  <div class="cta-row"><a class="btn btn-accent btn-lg" href="/aula-experimental?from=${encodeURIComponent(from)}">Marcar aula experimental</a>
  <a class="btn btn-ghost btn-lg" href="${waLink(s.whatsapp, msg || s.whatsapp_default_msg)}" rel="noopener" target="_blank">Falar no WhatsApp</a></div>
</div></section>`;
}

// ---------------- Aulas de grupo ----------------
export async function classes(ctx: Ctx) {
  const goal = ctx.url.searchParams.get("objetivo") || "";
  const types = await all(ctx.env, "SELECT * FROM class_types WHERE active = 1 AND archived = 0 ORDER BY sort");
  const shown = goal && FILTER_GOALS[goal] ? types.filter((t: any) => (t.goals || "").split(",").includes(goal)) : types;
  const body = html`${pageHead("Aulas de grupo", "Encontra a modalidade certa para ti", B(ctx, "groups_intro"))}
<section class="section section-tight"><div class="wrap">
  <form class="filters" method="get" action="/aulas-de-grupo" data-filter>
    <p class="filters-label" id="flabel">Filtrar por objetivo</p>
    <div class="chip-group" role="group" aria-labelledby="flabel">
      <label class="chip"><input type="radio" name="objetivo" value="" ${!goal ? raw("checked") : ""}><span>Todas</span></label>
      ${Object.entries(FILTER_GOALS).map(([k, v]) => html`<label class="chip"><input type="radio" name="objetivo" value="${k}" ${goal === k ? raw("checked") : ""}><span>${v}</span></label>`)}
    </div>
    <noscript><button class="btn btn-dark" type="submit">Filtrar</button></noscript>
  </form>
  <p class="result-count" aria-live="polite"><span data-count>${shown.length}</span> modalidades</p>
  <div class="class-grid" data-grid>${types.map((t: any) => {
    const hidden = goal && FILTER_GOALS[goal] && !(t.goals || "").split(",").includes(goal);
    return hidden ? html`<div hidden data-wrap>${classCard(t, "/aulas-de-grupo")}</div>` : html`<div data-wrap>${classCard(t, "/aulas-de-grupo")}</div>`;
  })}</div>
</div></section>
${finalCta(ctx, "/aulas-de-grupo")}`;
  return layout(ctx, { title: "Aulas de grupo", description: "Bike, HIIT, Pilates, TRX, Mobilidade e muito mais. Filtra as aulas de grupo do FitGroupStudio pelo teu objetivo e marca uma aula experimental.", path: "/aulas-de-grupo", body });
}

export async function classDetail(ctx: Ctx, slug: string) {
  const t = await first<any>(ctx.env, "SELECT * FROM class_types WHERE slug = ? AND active = 1 AND archived = 0", slug);
  if (!t) return null;
  const sched = await all(ctx.env,
    `SELECT s.weekday, s.start_time, s.duration_min, s.availability, i.name AS instructor, i.show_public FROM class_schedules s
     LEFT JOIN instructors i ON i.id = s.instructor_id WHERE s.class_type_id = ? AND s.published = 1 ORDER BY s.weekday, s.start_time`, t.id);
  const showI = ctx.site.settings.show_instructors === "1";
  const goals = (t.goals || "").split(",").filter(Boolean);
  const path = `/aulas-de-grupo/${t.slug}`;
  const body = html`
<section class="page-head class-head"><div class="wrap split">
  <div>
    <p class="kicker"><a href="/aulas-de-grupo">Aulas de grupo</a> / ${t.name}</p>
    <h1 class="display">${t.name}</h1>
    <p class="lead">${t.summary}</p>
    <p class="meta big">${intensityBar(t.intensity)} <span>Intensidade ${t.intensity}/5</span> <span>· ${t.duration_min} min (duração habitual)</span></p>
    <div class="cta-row"><a class="btn btn-accent btn-lg" href="/aula-experimental?modalidade=${t.slug}&from=${encodeURIComponent(path)}">Experimentar ${t.name}</a></div>
  </div>
  <div>${t.photo_id ? photo(t.photo_id, `Aula de ${t.name} no FitGroupStudio`, "rounded") : ""}</div>
</div></section>
<section class="section"><div class="wrap grid-3">
  <div><h2 class="h-md">Como é a aula</h2><p>${t.description}</p><ul class="tags">${goals.map((g: string) => html`<li><a href="/aulas-de-grupo?objetivo=${g}">${FILTER_GOALS[g] || g}</a></li>`)}</ul></div>
  <div><h2 class="h-md">Objetivos</h2><ul class="checks">${lines(t.objectives).map((x) => html`<li>${x}</li>`)}</ul></div>
  <div><h2 class="h-md">Benefícios</h2><ul class="checks">${lines(t.benefits).map((x) => html`<li>${x}</li>`)}</ul></div>
</div></section>
<section class="section section-paper"><div class="wrap">
  <h2 class="h-lg">Quando há ${t.name}</h2>
  ${sched.length ? html`<ul class="slot-list">${sched.map((x: any) => html`<li><strong>${WEEKDAYS[x.weekday]}</strong><span>${x.start_time} · ${x.duration_min} min</span>${showI && x.instructor && x.show_public ? html`<span>${x.instructor}</span>` : ""}${x.availability ? html`<span class="small">${x.availability}</span>` : ""}</li>`)}</ul>
  <p class="small">Horário informativo. Os sócios reservam as aulas na aplicação Regybox.</p>`
    : html`<p>De momento esta modalidade não tem aulas no horário semanal. Fala connosco para saberes quando voltam.</p>`}
</div></section>
${finalCta(ctx, path, `Olá! Gostava de experimentar a aula de ${t.name}.`)}`;
  return layout(ctx, {
    title: `${t.name} — aula de grupo`, description: `${t.summary} Aulas de ${t.name} no FitGroupStudio, em Rio Maior. Marca uma aula experimental.`.slice(0, 160),
    path, body, waMsg: `Olá! Gostava de experimentar a aula de ${t.name}.`, ogImage: t.photo_id ? `${ctx.base}/media/${t.photo_id}` : null,
    jsonLd: [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Aulas de grupo", item: `${ctx.base}/aulas-de-grupo` },
      { "@type": "ListItem", position: 2, name: t.name, item: `${ctx.base}${path}` }] }],
  });
}

// ---------------- Horários ----------------
export async function schedule(ctx: Ctx) {
  const rows = await all(ctx.env,
    `SELECT s.weekday, s.start_time, s.duration_min, s.availability, t.name, t.slug, t.intensity, i.name AS instructor, i.show_public FROM class_schedules s
     JOIN class_types t ON t.id = s.class_type_id AND t.active = 1 AND t.archived = 0
     LEFT JOIN instructors i ON i.id = s.instructor_id WHERE s.published = 1 ORDER BY s.weekday, s.start_time`);
  const showI = ctx.site.settings.show_instructors === "1";
  const s = ctx.site.settings;
  const byDay: Record<number, any[]> = {};
  for (const r of rows) (byDay[r.weekday] ||= []).push(r);
  const end = (start: string, mins: number) => { const [h, m] = start.split(":").map(Number); const t = h * 60 + m + mins; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
  const body = html`${pageHead("Horários", "Horário semanal das aulas", "Horário informativo. A disponibilidade de vagas e as reservas são geridas na aplicação Regybox.")}
<section class="section section-tight"><div class="wrap">
  <div class="sched-actions">
    ${s.regybox_url ? html`<a class="btn btn-dark" href="${s.regybox_url}" rel="noopener" target="_blank">Já és sócio? Reservar no Regybox</a>` : html`<p class="small">Já és sócio? Reserva as tuas aulas na aplicação Regybox.</p>`}
    <a class="btn btn-accent" href="/aula-experimental?from=/horarios">Ainda não és sócio? Pede uma aula experimental</a>
  </div>
  <div class="day-tabs" role="tablist" aria-label="Dias da semana">
    ${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<a href="#dia-${d}" role="tab" data-day="${d}">${WEEKDAYS[d].slice(0, 3)}</a>`)}
  </div>
  <div class="week">
    ${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<section class="day" id="dia-${d}" aria-labelledby="h-dia-${d}">
      <h2 id="h-dia-${d}">${WEEKDAYS[d]}</h2>
      ${(byDay[d] || []).length ? html`<ol>${(byDay[d] || []).map((r) => html`<li class="slot i${r.intensity}">
        <time>${r.start_time}–${end(r.start_time, r.duration_min)}</time>
        <a href="/aulas-de-grupo/${r.slug}">${r.name}</a>
        ${showI && r.instructor && r.show_public ? html`<span class="who">${r.instructor}</span>` : ""}
      </li>`)}</ol>` : html`<p class="small">Sem aulas.</p>`}
    </section>`)}
  </div>
  <h2 class="h-md">Períodos de funcionamento</h2>
  ${openingHours(ctx)}
  <p class="small">Feriados: consulta a aplicação Regybox ou fala connosco. Os horários podem ser ajustados.</p>
</div></section>
${finalCta(ctx, "/horarios")}`;
  return layout(ctx, { title: "Horários das aulas", description: "Horário semanal das aulas de grupo do FitGroupStudio em Rio Maior: manhã, hora de almoço, final do dia e fins de semana.", path: "/horarios", body });
}

// ---------------- Treino personalizado ----------------
// Condições: linhas "30 min|80|140|200" formam a tabela de preços (1x, 2x, 3x por semana); as restantes são notas.
const condRows = (c: string | null) => lines(c).filter((l) => l.includes("|")).map((l) => l.split("|").map((x) => x.trim()));
const condNotes = (c: string | null) => lines(c).filter((l) => !l.includes("|"));
const fmtEuro = (v: string) => (/^\d+([.,]\d+)?$/.test(v) ? euro(Math.round(parseFloat(v.replace(",", ".")) * 100)) : v);
function priceTable(sv: any) {
  const rows = condRows(sv.conditions);
  if (!rows.length) return "";
  const cols = Math.max(...rows.map((r) => r.length)) - 1;
  return html`<div class="price-table-wrap"><table class="price-table">
    <caption>Preços ${sv.name} · por pessoa, por mês</caption>
    <thead><tr><th scope="col">Duração</th>${Array.from({ length: cols }, (_, i) => html`<th scope="col">${i + 1}x por semana</th>`)}</tr></thead>
    <tbody>${rows.map((r) => html`<tr><th scope="row">${r[0]}</th>${r.slice(1).map((v) => html`<td>${fmtEuro(v)}</td>`)}</tr>`)}</tbody>
  </table></div>`;
}
export async function personal(ctx: Ctx) {
  const services = await all(ctx.env, "SELECT * FROM services WHERE active = 1 ORDER BY sort");
  const body = html`${pageHead("Treino personalizado", "Treino feito à tua medida", B(ctx, "pt_intro"))}
<section class="section section-tight"><div class="wrap service-stack">
  ${services.map((sv: any, i: number) => html`<article class="service" id="${sv.slug}">
    <div class="service-num">${String(i + 1).padStart(2, "0")}</div>
    <div class="service-main">
      <h2 class="h-xl">${sv.name}</h2>
      <p class="lead">${sv.summary}</p>
      <p>${sv.description}</p>
      <div class="grid-2">
        <div><h3 class="h-sm">O que inclui</h3><ul class="checks">${lines(sv.features).map((x) => html`<li>${x}</li>`)}</ul></div>
        <div><h3 class="h-sm">Benefícios</h3><ul class="checks">${lines(sv.benefits).map((x) => html`<li>${x}</li>`)}</ul></div>
      </div>
      ${priceTable(sv)}
    </div>
    <aside class="service-side">
      ${sv.photo_id ? photo(sv.photo_id, sv.name, "rounded") : ""}
      ${sv.price_from_cents ? html`<p class="price"><span class="small">Desde</span> <strong>${euro(sv.price_from_cents)}</strong><span>${sv.price_note || ""}</span></p>` : ""}
      ${condNotes(sv.conditions).length ? html`<p class="small">${condNotes(sv.conditions).join(" ")}</p>` : ""}
      <a class="btn btn-accent" href="/interesse?servico=${sv.slug}">Tenho interesse</a>
      <a class="btn btn-ghost-dark" href="${waLink(ctx.site.settings.whatsapp, `Olá! Gostava de saber mais sobre ${sv.name}.`)}" rel="noopener" target="_blank">Perguntar no WhatsApp</a>
    </aside>
  </article>`)}
</div></section>
${finalCta(ctx, "/treino-personalizado", "Olá! Gostava de saber mais sobre o treino personalizado.")}`;
  return layout(ctx, { title: "Treino personalizado", description: "PT Individual, PT Duo e Small Group Training em Rio Maior: avaliação física, objetivos definidos e acompanhamento da evolução.", path: "/treino-personalizado", body, waMsg: "Olá! Gostava de saber mais sobre o treino personalizado." });
}

// ---------------- Alimentação ----------------
export async function nutrition(ctx: Ctx) {
  const shots = lines(B(ctx, "nutrition_screens"));
  const feats = lines(B(ctx, "nutrition_features"));
  const appUrl = ctx.site.settings.nutrition_app_url;
  const body = html`${pageHead("Acompanhamento alimentar", "FitGroupStudio Nutrition", B(ctx, "nutrition_intro"))}
<section class="section section-tight"><div class="wrap split">
  <div>
    <h2 class="h-lg">O que é</h2>
    ${md(B(ctx, "nutrition_body"))}
    ${feats.length ? html`<h2 class="h-lg">Funcionalidades</h2><ul class="checks">${feats.map((f) => html`<li>${f}</li>`)}</ul>` : ""}
    <h2 class="h-lg">Como aceder</h2>
    ${md(B(ctx, "nutrition_access"))}
    <p class="badge-note">${B(ctx, "nutrition_exclusive")}</p>
    <div class="cta-row">
      <a class="btn btn-accent" href="/interesse?servico=acompanhamento-alimentar">Conhecer o acompanhamento alimentar</a>
      ${appUrl ? html`<a class="btn btn-ghost-dark" href="${appUrl}" rel="noopener" target="_blank">Abrir a aplicação</a>` : ""}
    </div>
  </div>
  <div class="phone-shots">${shots.length ? shots.map((id) => photo(id, "Captura de ecrã da aplicação FitGroupStudio Nutrition", "shot")) : ""}</div>
</div></section>
${finalCta(ctx, "/acompanhamento-alimentar", "Olá! Gostava de saber mais sobre o acompanhamento alimentar.")}`;
  return layout(ctx, { title: "Acompanhamento alimentar — FitGroupStudio Nutrition", description: "FitGroupStudio Nutrition: acompanhamento alimentar para complementar o teu treino. Exclusivo para sócios do FitGroupStudio em Rio Maior.", path: "/acompanhamento-alimentar", body, waMsg: "Olá! Gostava de saber mais sobre o acompanhamento alimentar." });
}

// ---------------- Planos ----------------
export async function plans(ctx: Ctx) {
  const plans = await all(ctx.env, "SELECT * FROM membership_plans WHERE active = 1 ORDER BY sort");
  const body = html`${pageHead("Planos e mensalidades", "Escolhe o plano que encaixa na tua rotina", "Sem pagamentos online: escolhe o plano, envia o pedido e a nossa equipa trata da adesão contigo.")}
<section class="section section-tight"><div class="wrap">
  <div class="plan-grid">${plans.map((p) => planCard(p, ctx))}</div>
  <p class="small center">Preços com as condições em vigor. A adesão é concluída no estúdio.</p>
</div></section>
${finalCta(ctx, "/planos", "Olá! Gostava de saber mais sobre os planos.")}`;
  return layout(ctx, { title: "Planos e mensalidades", description: "Planos Livre de Trânsito, Manhã, Hora do Almoço e Fins de Semana no FitGroupStudio em Rio Maior. Sem fidelização.", path: "/planos", body, waMsg: "Olá! Gostava de saber mais sobre os planos." });
}

// ---------------- Sobre nós ----------------
export async function about(ctx: Ctx) {
  const team = await all(ctx.env, "SELECT * FROM instructors WHERE active = 1 AND show_public = 1 ORDER BY sort");
  const sec = (k: string, t: string) => (B(ctx, k).trim() ? html`<section class="about-block"><h2 class="h-lg">${t}</h2>${md(B(ctx, k))}</section>` : "");
  const gallery = lines(B(ctx, "about_photos"));
  const body = html`${pageHead("Sobre nós", "O FitGroupStudio", ctx.site.settings.tagline)}
<section class="section section-tight"><div class="wrap narrow">
  ${sec("about_history", "A nossa história")}
  ${sec("about_mission", "Missão")}
  ${sec("about_vision", "Visão")}
  ${sec("about_values", "Valores")}
  ${sec("about_philosophy", "Filosofia de treino")}
  ${sec("about_facilities", "Instalações")}
</div></section>
${gallery.length ? html`<section class="section section-tight"><div class="wrap gallery">${gallery.map((id) => photo(id, "Instalações do FitGroupStudio"))}</div></section>` : ""}
${team.length ? html`<section class="section section-paper"><div class="wrap"><h2 class="h-xl">Equipa</h2>${md(B(ctx, "about_team"))}
  <div class="team">${team.map((p: any) => html`<figure>${p.photo_id ? photo(p.photo_id, p.name) : html`<div class="avatar" aria-hidden="true">${p.name.split(" ").map((x: string) => x[0]).slice(0, 2).join("")}</div>`}<figcaption><strong>${p.name}</strong><span>${p.role_title || ""}</span>${p.bio ? html`<p>${p.bio}</p>` : ""}</figcaption></figure>`)}</div></div></section>` : ""}
${finalCta(ctx, "/sobre-nos")}`;
  return layout(ctx, { title: "Sobre nós", description: "Conhece o FitGroupStudio: equipa, instalações e filosofia de treino em grupo e personalizado em Rio Maior.", path: "/sobre-nos", body });
}

// ---------------- FAQ ----------------
export async function faq(ctx: Ctx) {
  const faqs = await all(ctx.env, "SELECT * FROM faqs WHERE active = 1 ORDER BY sort");
  const body = html`${pageHead("Perguntas frequentes", "Tudo o que precisas de saber antes de começar")}
<section class="section section-tight"><div class="wrap narrow faq-list">
  ${faqs.map((f: any) => html`<details><summary><span class="cat">${f.category}</span>${f.question}</summary>${md(f.answer)}</details>`)}
</div></section>${finalCta(ctx, "/perguntas-frequentes")}`;
  return layout(ctx, { title: "Perguntas frequentes", description: "Primeira aula, experiência, horários, mensalidades, fidelização, reservas e localização do FitGroupStudio em Rio Maior.", path: "/perguntas-frequentes", body,
    jsonLd: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f: any) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }] });
}

// ---------------- Legais ----------------
export function legal(ctx: Ctx, key: string, title: string, path: string) {
  const body = html`${pageHead("Informação legal", title)}<section class="section section-tight"><div class="wrap narrow prose">${md(B(ctx, key))}</div></section>`;
  return layout(ctx, { title, path, body });
}

export function notFound(ctx: Ctx) {
  const body = html`${pageHead("Erro 404", "Página não encontrada", "A página que procuras não existe ou mudou de sítio.")}
<section class="section section-tight"><div class="wrap cta-row"><a class="btn btn-dark" href="/">Ir para a página inicial</a><a class="btn btn-accent" href="/aula-experimental">Marcar aula experimental</a></div></section>`;
  return layout(ctx, { title: "Página não encontrada", path: ctx.url.pathname, body, noindex: true });
}

export function errorPage(ctx: Ctx, title: string, msg: string) {
  const body = html`${pageHead("Ups", title, msg)}<section class="section section-tight"><div class="wrap cta-row"><a class="btn btn-dark" href="/">Página inicial</a><a class="btn btn-accent" href="${waLink(ctx.site.settings.whatsapp, ctx.site.settings.whatsapp_default_msg)}">Falar no WhatsApp</a></div></section>`;
  return layout(ctx, { title, path: ctx.url.pathname, body, noindex: true });
}

export type { Raw };
