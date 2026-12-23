import { all, first } from "../lib/db";
import { html, lines, md, raw, Raw } from "../lib/html";
import { planPrice, priceCampaign, PriceCampaign } from "../lib/pricing";
import { CATEGORIES, euro, FILTER_GOALS, lisbonParts, WEEKDAYS } from "../lib/util";
import { MONTAGE, playButton, videoStrip } from "./media";
import { Ctx, icon, intensityBar, layout, mediaUrl, openingHours, pageHead, waIcon, waLink } from "./layout";

const B = (ctx: Ctx, k: string) => ctx.site.blocks[k] || "";
const wa = (ctx: Ctx, msg?: string) => waLink(ctx.site.settings.whatsapp, msg || ctx.site.settings.whatsapp_default_msg);
const ext = raw(' rel="noopener" target="_blank"');

// Imagens: versão de 640 px para ecrãs pequenos e cartões; a completa quando é precisa
const srcset = (id: string) => `${mediaUrl(id)}&w=640 640w, ${mediaUrl(id)} 1200w`;
function photo(id: string | null | undefined, alt: string, cls = "", sizes = "(min-width: 900px) 50vw, 100vw") {
  if (!id) return "";
  return html`<img src="${mediaUrl(id)}" srcset="${srcset(id)}" sizes="${sizes}" alt="${alt}" loading="lazy" decoding="async" class="${cls}">`;
}
// Imagem temporária: usada quando a modalidade ainda não tem fotografia real (marcada com data-placeholder para substituição).
function placeholder(name: string, cat: string) {
  return html`<div class="ph cat-${cat || "none"}" data-placeholder="sem-fotografia" aria-hidden="true"><span>${name}</span></div>`;
}
const catLabel = (c: string) => CATEGORIES[c] || "";

// ---------------- Dados partilhados ----------------
async function loadTypes(ctx: Ctx) {
  return all(ctx.env, `SELECT t.*, (SELECT COUNT(*) FROM class_schedules s WHERE s.class_type_id = t.id AND s.published = 1) AS weekly
    FROM class_types t WHERE t.active = 1 AND t.archived = 0 ORDER BY weekly DESC, t.sort`);
}
async function loadSchedule(ctx: Ctx) {
  return all(ctx.env, `SELECT s.weekday, s.start_time, s.duration_min, t.name, t.slug, t.category FROM class_schedules s
    JOIN class_types t ON t.id = s.class_type_id AND t.active = 1 AND t.archived = 0 WHERE s.published = 1 ORDER BY s.weekday, s.start_time`);
}
async function loadPlans(ctx: Ctx) {
  return all(ctx.env, "SELECT * FROM membership_plans WHERE active = 1 ORDER BY sort");
}
const monthly = (ctx: Ctx) => ctx.site.settings.monthly_classes || "300";

// ---------------- Componentes ----------------
function sectionHead(kicker: string, title: string, intro?: string, action?: Raw | string) {
  return html`<div class="section-head"><div><p class="kicker">${kicker}</p><h2 class="h-xl">${title}</h2>${intro ? html`<p class="intro">${intro}</p>` : ""}</div>${action || ""}</div>`;
}
const sectionHeadId = (id: string, ...a: Parameters<typeof sectionHead>) => {
  const r = sectionHead(...a) as any; const v = String(r.value ?? r).replace('<h2 class="h-xl">', `<h2 class="h-xl" id="${id}">`);
  return raw(v);
};
const arrowLink = (href: string, label: string, cls = "link-arrow") => html`<a class="${cls}" href="${href}">${label} ${icon("arrow")}</a>`;

function classCard(t: any, from: string) {
  const goals = (t.goals || "").split(",").filter(Boolean);
  return html`<article class="class-card" data-cat="${t.category || ""}" data-goals="${goals.join(" ")}" data-int="${t.intensity || ""}">
  <div class="class-card-img">${t.photo_id ? photo(t.photo_id, `Aula de ${t.name} no FitGroupStudio`, "", "(min-width: 1100px) 300px, (min-width: 640px) 45vw, 100vw") : placeholder(t.name, t.category)}<span class="cat-tag cat-${t.category}">${catLabel(t.category)}</span>${playButton(t.slug)}</div>
  <div class="class-card-body">
    <h3><a href="/aulas-de-grupo/${t.slug}">${t.name}</a></h3>
    <p>${t.summary}</p>
    <ul class="tags">${goals.slice(0, 3).map((g: string) => html`<li>${FILTER_GOALS[g] || g}</li>`)}</ul>
    <p class="meta">${t.intensity ? intensityBar(t.intensity) : ""}${t.duration_min ? html`<span>${t.duration_min} min</span>` : ""}${t.weekly ? html`<span>${t.weekly}× por semana</span>` : ""}</p>
  </div>
  <a class="card-link" href="/aula-experimental?modalidade=${t.slug}&from=${encodeURIComponent(from)}">Experimentar</a>
</article>`;
}

function planCard(p: any, ctx: Ctx, from = "/planos") {
  const pr = planPrice(p);
  return html`<article class="plan-card${p.highlight ? " is-highlight" : ""}">
  ${p.highlight ? html`<p class="plan-flag">A opção mais completa</p>` : ""}
  <h3>${p.name}</h3>
  <p class="plan-tag">${p.tagline}</p>
  <p class="price"><strong>${euro(pr.current)}</strong><span>/mês</span></p>
  ${pr.future !== null ? html`<p class="price-next">Preço em vigor até ${lisbonLast(pr.futureFrom!)}. A partir de ${shortDate(pr.futureFrom!)}: <b>${euro(pr.future)}/mês</b></p>` : html`<p class="price-next">Mensalidade</p>`}
  <p class="plan-hours">${icon("clock")} ${p.hours_included}</p>
  <ul class="checks">${lines(p.benefits).map((b) => html`<li>${b}</li>`)}</ul>
  <a class="btn ${p.highlight ? "btn-accent" : "btn-dark"} btn-block" href="/aderir?plano=${p.slug}&from=${encodeURIComponent(from)}">Quero aderir</a>
  <a class="plan-terms" href="/planos#condicoes">Condições completas</a>
</article>`;
}
const MONTHS_S = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
function shortDate(day: string) { const [y, m, d] = day.split("-").map(Number); return `${d} ${MONTHS_S[m - 1]} ${y}`; }
function lisbonLast(day: string) { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 1); return shortDate(d.toISOString().slice(0, 10)); }

function comparison(plans: any[], pc: PriceCampaign) {
  const rows = plans.map((p) => ({ p, pr: planPrice(p) })).filter((x) => x.pr.future !== null);
  return html`<div class="compare" id="comparacao">
  <table>
    <caption class="sr-only">Comparação das mensalidades antes e depois de ${pc.changeLabel}</caption>
    <thead><tr><th scope="col">Plano</th><th scope="col"><span class="now-tag">Até ${pc.lastDayLabel}</span></th><th scope="col">A partir de ${pc.changeLabel}</th><th scope="col">Diferença</th></tr></thead>
    <tbody>${rows.map(({ p, pr }) => html`<tr${p.highlight ? raw(' class="is-highlight"') : ""}><th scope="row">${p.name}</th><td class="now"><strong>${euro(pr.current)}</strong><span>/mês</span></td><td>${euro(pr.future)}<span>/mês</span></td><td class="diff">+${euro(pr.diff)}/mês</td></tr>`)}</tbody>
  </table>
</div>`;
}

function countdown(pc: PriceCampaign) {
  return html`<div class="countdown" data-countdown="${pc.deadlineIso}" role="timer" aria-label="Tempo até ao fim dos preços atuais">
  <div><b data-cd="d">–</b><span>dias</span></div><div><b data-cd="h">–</b><span>horas</span></div><div><b data-cd="m">–</b><span>minutos</span></div><div><b data-cd="s">–</b><span>segundos</span></div>
</div>`;
}

function campaignSection(plans: any[], pc: PriceCampaign, from: string) {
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
    ${comparison(plans, pc)}
  </div>
</section>`;
}

// Horário: grelha semanal (computador) e lista por dia (telemóvel) com os MESMOS dados.
const PERIOD_OF = (t: string) => (t < "12:00" ? "manha" : t < "17:30" ? "almoco" : "tarde");
const PERIOD_LABEL: Record<string, string> = { manha: "Manhã · 07:30–11:30", almoco: "Almoço · 12:45–17:00", tarde: "Tarde · 17:45–20:30" };
function slotLink(r: any) {
  return html`<a class="cls cat-${r.category}" href="/aulas-de-grupo/${r.slug}" data-cat="${r.category}" data-slug="${r.slug}">${r.name}${r.duration_min ? html`<span class="dur">${r.duration_min} min</span>` : ""}</a>`;
}
function scheduleFilters(types: any[]) {
  return html`<div class="sched-filters" data-sched-filters>
  <div class="chip-group" role="group" aria-label="Filtrar por objetivo">
    <button type="button" class="chip-btn is-on" data-cat-filter="">Todas</button>
    ${Object.entries(CATEGORIES).map(([k, v]) => html`<button type="button" class="chip-btn" data-cat-filter="${k}"><i class="dot cat-${k}"></i>${v}</button>`)}
  </div>
  <label class="sel"><span class="sr-only">Filtrar por modalidade</span><select data-slug-filter><option value="">Todas as modalidades</option>${types.map((t: any) => html`<option value="${t.slug}">${t.name}</option>`)}</select></label>
  <p class="small filter-note">Os filtros apenas destacam as aulas: o horário completo continua visível.</p>
</div>`;
}
function scheduleGrid(rows: any[]) {
  const times = [...new Set(rows.map((r) => r.start_time))].sort();
  const at: Record<string, any> = {};
  for (const r of rows) at[`${r.weekday}-${r.start_time}`] = r;
  let lastP = "";
  const body: Raw[] = [];
  for (const t of times) {
    const p = PERIOD_OF(t);
    if (p !== lastP) { body.push(html`<tr class="period"><th colspan="8" scope="colgroup">${PERIOD_LABEL[p]}</th></tr>`); lastP = p; }
    body.push(html`<tr><th scope="row"><time>${t}</time></th>${[1, 2, 3, 4, 5, 6, 7].map((d) => { const r = at[`${d}-${t}`]; return html`<td>${r ? slotLink(r) : ""}</td>`; })}</tr>`);
  }
  return html`<div class="sched-grid"><table>
  <caption class="sr-only">Horário semanal das aulas de grupo</caption>
  <thead><tr><th scope="col"><span class="sr-only">Hora</span></th>${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<th scope="col" data-day-col="${d}">${WEEKDAYS[d]}</th>`)}</tr></thead>
  <tbody>${body}</tbody></table></div>`;
}
function scheduleDays(rows: any[], id: string, extraCls = "") {
  const byDay: Record<number, any[]> = {};
  for (const r of rows) (byDay[r.weekday] ||= []).push(r);
  return html`<div class="sched-days ${extraCls}" data-tabs>
  <div class="day-tabs" role="tablist" aria-label="Dias da semana">
    ${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<button type="button" role="tab" id="${id}-tab-${d}" aria-controls="${id}-${d}" aria-selected="${d === 1 ? "true" : "false"}" data-day="${d}"><span class="d-long">${WEEKDAYS[d]}</span><span class="d-short">${WEEKDAYS[d].slice(0, 3)}</span></button>`)}
  </div>
  ${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<section class="day-panel" role="tabpanel" id="${id}-${d}" aria-labelledby="${id}-tab-${d}" data-panel="${d}">
    <h3 class="day-title">${WEEKDAYS[d]}</h3>
    <ol class="day-list">${(byDay[d] || []).map((r) => html`<li data-cat="${r.category}" data-slug="${r.slug}" data-period="${PERIOD_OF(r.start_time)}"><time>${r.start_time}</time>${slotLink(r)}<span class="cat-name">${catLabel(r.category)}${r.duration_min ? ` · ${r.duration_min} min` : ""}</span></li>`)}</ol>
  </section>`)}
</div>`;
}

export function finalCta(ctx: Ctx, from: string, msg?: string) {
  return html`<section class="final-cta"><div class="wrap">
  <h2 class="display-sm">O teu próximo passo começa aqui.</h2>
  <p class="intro">Experimenta uma aula, conhece a equipa e descobre uma forma diferente de treinar.</p>
  <div class="cta-row"><a class="btn btn-accent btn-lg" href="/aula-experimental?from=${encodeURIComponent(from)}">Marcar aula experimental</a>
  <a class="btn btn-ghost btn-lg" href="${wa(ctx, msg)}"${ext}>${waIcon()} Falar pelo WhatsApp</a></div>
</div></section>`;
}

function mapBlock(ctx: Ctx) {
  const s = ctx.site.settings;
  const q = `${s.lat},${s.lng}`;
  return html`<div class="map" data-map="https://www.google.com/maps?q=${encodeURIComponent(q)}&z=16&output=embed">
    <p>${icon("pin")} O mapa da Google só é carregado se o pedires (a Google pode recolher dados da tua visita).</p>
    <button type="button" class="btn btn-dark" data-map-load>Mostrar mapa</button>
  </div>`;
}
const directionsUrl = (ctx: Ctx) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${ctx.site.settings.lat},${ctx.site.settings.lng}`)}`;

// ---------------- Página inicial ----------------
export async function home(ctx: Ctx) {
  const env = ctx.env;
  const [types, plans, services, testimonials, faqs, rows] = await Promise.all([
    loadTypes(ctx), loadPlans(ctx),
    // A página inicial mostra só PT Individual e Duo; o Small Group Training continua na página de treino personalizado
    all(env, "SELECT * FROM services WHERE active = 1 AND slug <> 'small-group-training' ORDER BY sort"),
    all(env, "SELECT * FROM testimonials WHERE active = 1 AND consent_confirmed = 1 ORDER BY sort LIMIT 6"),
    all(env, "SELECT * FROM faqs WHERE active = 1 AND answer NOT LIKE '%Small Group%' ORDER BY sort LIMIT 6"),
    loadSchedule(ctx),
  ]);
  const s = ctx.site.settings;
  const pc = priceCampaign(plans, s);
  const diffs = lines(B(ctx, "differentiators")).map((l) => l.split("|"));
  const gallery = lines(B(ctx, "about_photos"));
  const whyPhoto = lines(B(ctx, "home_photos"))[0] || gallery[1];
  const DIFF_ICONS = ["users", "grid", "chart", "heart", "unlock", "calendar"];
  const goalCount = (g: string) => types.filter((t: any) => (t.goals || "").split(",").includes(g)).length;
  const HOME_GOALS: [string, string][] = [["perda_peso", "Perder peso"], ["tonificacao", "Tonificar"], ["forca", "Ganhar força"], ["resistencia", "Melhorar a resistência"], ["gluteos_pernas", "Glúteos e pernas"], ["mobilidade", "Melhorar a mobilidade"], ["cardio", "Melhorar a condição física"]];
  const ptPhoto = services.find((x: any) => x.photo_id)?.photo_id;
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
    <p><strong>${types.filter((t: any) => t.weekly).length}</strong><span>modalidades diferentes</span></p>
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
      ${whyPhoto ? html`<figure class="why-photo">${photo(whyPhoto, "Sócios e instrutores do FitGroupStudio no estúdio")}</figure>` : ""}
    </div>
    <ol class="why-list">
      ${diffs.map(([t, d], i) => html`<li>${icon(DIFF_ICONS[i] || "check", "ic ic-lg")}<div><h3>${t}</h3><p>${d || ""}</p></div></li>`)}
    </ol>
  </div>
</section>

${pc ? campaignSection(plans, pc, "/") : ""}

<section class="section section-paper" aria-labelledby="obj-t">
  <div class="wrap">
    ${sectionHeadId("obj-t", "Objetivos", "Qual é o teu objetivo?", "Escolhe o que queres trabalhar e mostramos-te as aulas indicadas. Cada pessoa evolui ao seu ritmo.")}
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
    <div class="class-grid home-classes" data-home-grid>${types.map((t: any, i: number) => html`<div class="cell${i >= 8 ? " is-extra" : ""}">${classCard(t, "/")}</div>`)}</div>
    <p class="center mt">${arrowLink("/aulas-de-grupo", "Ver todas as modalidades", "btn btn-light")}</p>
  </div>
</section>

<section class="section" aria-labelledby="pt-t">
  <div class="wrap">
    ${sectionHeadId("pt-t", "Treino personalizado", "O teu objetivo. O nosso acompanhamento.", B(ctx, "pt_intro").replace(/^Três formas/, "Duas formas"), arrowLink("/treino-personalizado", "Conhecer o treino personalizado", "btn btn-dark"))}
    <div class="pt-grid">
      ${ptPhoto ? html`<figure class="pt-photo">${photo(ptPhoto, "Espaço de treino personalizado do FitGroupStudio")}</figure>` : ""}
      <div class="pt-list">${services.map((sv: any) => html`<article class="pt-item${sv.slug === "small-group-training" ? " is-featured" : ""}">
        <p class="pt-name">${sv.name}${sv.slug === "small-group-training" ? html` <span class="pt-flag">Em destaque</span>` : ""}</p>
        <h3>${sv.headline || sv.name}</h3>
        <p>${sv.summary}</p>
        ${sv.audience ? html`<p class="pt-for"><strong>Indicado para:</strong> ${sv.audience}</p>` : ""}
        <ul class="tags">${lines(sv.benefits).slice(0, 3).map((b) => html`<li>${b}</li>`)}</ul>
        <a class="btn btn-wa" href="${wa(ctx, sv.whatsapp_message || `Olá! Tenho interesse no ${sv.name} do FitGroupStudio.`)}"${ext}>${waIcon()} Quero saber mais sobre ${sv.name === "Small Group Training" ? "Small Group" : sv.name}</a>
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
    ${testimonials.length ? html`<div class="quotes">${testimonials.map((t: any) => html`<figure class="quote">${t.photo_id ? photo(t.photo_id, t.author, "quote-photo") : ""}<blockquote>“${t.quote}”</blockquote><figcaption><strong>${t.author}</strong>${t.detail ? html` · ${t.detail}` : ""}</figcaption></figure>`)}</div>` : ""}
  </div>
</section>

<section class="section section-paper" aria-labelledby="planos-t">
  <div class="wrap">
    ${sectionHeadId("planos-t", "Planos", "Um plano para a tua rotina.", "Quatro mensalidades, todas sem fidelização, com avaliação física inicial e reavaliações incluídas.", arrowLink("/planos", "Comparar planos", "btn btn-dark"))}
    <div class="plan-grid">${plans.map((p) => planCard(p, ctx, "/"))}</div>
  </div>
</section>

<section class="section" aria-labelledby="hor-t">
  <div class="wrap">
    ${sectionHeadId("hor-t", "Horários", "Há sempre uma aula à tua hora.", "De segunda a domingo, de manhã, à hora de almoço e ao fim do dia. Escolhe o dia para ver as aulas.", arrowLink("/horarios", "Consultar horário completo", "btn btn-dark"))}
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
      ${gallery[0] ? html`<figure class="loc-photo">${photo(gallery[0], "Estúdio do FitGroupStudio no Pavilhão Multiusos")}</figure>` : ""}
      ${mapBlock(ctx)}
    </div>
  </div>
</section>

<section class="section" aria-labelledby="faq-t">
  <div class="wrap faq-wrap">
    <div><p class="kicker">Perguntas frequentes</p><h2 class="h-xl" id="faq-t">Antes de começares.</h2>${arrowLink("/perguntas-frequentes", "Ver todas as perguntas")}</div>
    <div class="faq-list">${faqs.map((f: any) => html`<details><summary>${f.question}</summary>${md(f.answer)}</details>`)}</div>
  </div>
</section>

${finalCta(ctx, "/")}`;
  return layout(ctx, { title: s.seo_title, path: "/", body,
    jsonLd: [{ "@context": "https://schema.org", "@type": "WebSite", name: s.studio_name, url: `${ctx.base}/`, inLanguage: "pt-PT", publisher: { "@id": `${ctx.base}/#estudio` } }] });
}

// ---------------- Aulas de grupo ----------------
export async function classes(ctx: Ctx) {
  const goal = ctx.url.searchParams.get("objetivo") || "";
  const cat = ctx.url.searchParams.get("categoria") || "";
  const types = await loadTypes(ctx);
  const matches = (t: any) => (!goal || !FILTER_GOALS[goal] || (t.goals || "").split(",").includes(goal)) && (!cat || !CATEGORIES[cat] || t.category === cat);
  const shown = types.filter(matches);
  const radio = (name: string, value: string, label: Raw | string, checked: boolean) => html`<label class="chip"><input type="radio" name="${name}" value="${value}"${checked ? raw(" checked") : ""}><span>${label}</span></label>`;
  const body = html`${pageHead("Aulas de grupo", "Encontra o treino que combina contigo.", B(ctx, "groups_intro"), lines(B(ctx, "about_photos"))[3])}
<section class="section section-tight"><div class="wrap">
  <form class="filters" method="get" action="/aulas-de-grupo" data-filter>
    <fieldset><legend>Objetivo</legend><div class="chip-group">${radio("objetivo", "", "Todos", !goal)}${Object.entries(FILTER_GOALS).map(([k, v]) => radio("objetivo", k, v, goal === k))}</div></fieldset>
    <fieldset><legend>Modalidade</legend><div class="chip-group">${radio("categoria", "", "Todas", !cat)}${Object.entries(CATEGORIES).map(([k, v]) => radio("categoria", k, html`<i class="dot cat-${k}"></i>${v}`, cat === k))}</div></fieldset>
    <fieldset><legend>Intensidade</legend><div class="chip-group">${radio("intensidade", "", "Todas", true)}${radio("intensidade", "baixa", "Baixa", false)}${radio("intensidade", "media", "Média", false)}${radio("intensidade", "alta", "Alta", false)}</div></fieldset>
    <noscript><button class="btn btn-dark" type="submit">Filtrar</button></noscript>
  </form>
  <h2 class="sr-only">Modalidades</h2>
  <p class="result-count" aria-live="polite"><span data-count>${shown.length}</span> modalidades</p>
  <div class="class-grid" data-grid>${types.map((t: any) => html`<div class="cell" data-wrap${matches(t) ? "" : raw(" hidden")}>${classCard(t, "/aulas-de-grupo")}</div>`)}</div>
  <p class="empty" data-empty hidden>Nenhuma modalidade corresponde a estes filtros. <button type="button" class="link-btn" data-reset>Limpar filtros</button></p>
</div></section>
${finalCta(ctx, "/aulas-de-grupo")}`;
  return layout(ctx, { title: "Aulas de grupo", description: "Bike, HIIT, Pilates, TRX, Pump, Glúteo & ABS e muito mais. Filtra as aulas de grupo do FitGroupStudio pelo teu objetivo e marca uma aula experimental.", path: "/aulas-de-grupo", body });
}

export async function classDetail(ctx: Ctx, slug: string) {
  const t = await first<any>(ctx.env, "SELECT * FROM class_types WHERE slug = ? AND active = 1 AND archived = 0", slug);
  if (!t) return null;
  const sched = await all(ctx.env, "SELECT weekday, start_time FROM class_schedules WHERE class_type_id = ? AND published = 1 ORDER BY weekday, start_time", t.id);
  const goals = (t.goals || "").split(",").filter(Boolean);
  const path = `/aulas-de-grupo/${t.slug}`;
  const byDay: Record<number, string[]> = {};
  for (const x of sched) (byDay[x.weekday] ||= []).push(x.start_time);
  const msg = `Olá! Gostava de experimentar a aula de ${t.name}.`;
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
  <div><h2 class="h-md">Como é a aula</h2><p>${t.description}</p><ul class="tags">${goals.map((g: string) => html`<li><a href="/aulas-de-grupo?objetivo=${g}">${FILTER_GOALS[g] || g}</a></li>`)}</ul></div>
  <div><h2 class="h-md">Objetivos</h2><ul class="checks">${lines(t.objectives).map((x) => html`<li>${x}</li>`)}</ul></div>
  <div><h2 class="h-md">Benefícios</h2><ul class="checks">${lines(t.benefits).map((x) => html`<li>${x}</li>`)}</ul></div>
</div></section>
<section class="section section-paper"><div class="wrap">
  <h2 class="h-lg">Quando há ${t.name}</h2>
  ${sched.length ? html`<ul class="slot-days">${Object.keys(byDay).map((d) => html`<li><strong>${WEEKDAYS[Number(d)]}</strong><span>${byDay[Number(d)].join(" · ")}</span></li>`)}</ul>
  <p class="small">Os sócios reservam as aulas na aplicação Regybox. ${arrowLink("/horarios", "Ver o horário completo")}</p>`
    : html`<p>De momento esta modalidade não tem aulas no horário semanal. Fala connosco para saberes mais.</p>`}
</div></section>
${finalCta(ctx, path, msg)}`;
  return layout(ctx, {
    title: `${t.name} — aula de grupo`, description: `${t.summary} Aulas de ${t.name} no FitGroupStudio, em Rio Maior. Marca uma aula experimental.`.slice(0, 160),
    path, body, waMsg: msg, ogImage: t.photo_id ? `${ctx.base}/media/${t.photo_id}` : null,
    jsonLd: [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Aulas de grupo", item: `${ctx.base}/aulas-de-grupo` },
      { "@type": "ListItem", position: 2, name: t.name, item: `${ctx.base}${path}` }] }],
  });
}

// ---------------- Horários ----------------
export async function schedule(ctx: Ctx) {
  const [rows, types] = await Promise.all([loadSchedule(ctx), loadTypes(ctx)]);
  const s = ctx.site.settings;
  const scheduled = types.filter((t: any) => t.weekly).sort((a: any, b: any) => a.name.localeCompare(b.name, "pt"));
  const body = html`${pageHead("Horários", "Horário semanal das aulas", "Horário em vigor a partir de janeiro de 2027. As reservas dos sócios e a disponibilidade de vagas são geridas na aplicação Regybox.")}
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
  return layout(ctx, { title: "Horários das aulas", description: "Horário semanal das aulas de grupo do FitGroupStudio em Rio Maior: manhã (07:30–11:30), almoço (12:45–17:00), tarde (17:45–20:30) e fins de semana.", path: "/horarios", body });
}

// ---------------- Treino personalizado (sem preços) ----------------
export async function personal(ctx: Ctx) {
  const services = await all(ctx.env, "SELECT * FROM services WHERE active = 1 ORDER BY sort");
  const body = html`${pageHead("Treino personalizado", "O acompanhamento certo muda tudo.", B(ctx, "pt_intro"), services.find((x: any) => x.photo_id)?.photo_id)}
<nav class="wrap pt-jump" aria-label="Serviços de treino personalizado">${services.map((sv: any) => html`<a href="#${sv.slug}">${sv.name}</a>`)}</nav>
<section class="section section-tight"><div class="wrap service-stack">
  ${services.map((sv: any, i: number) => html`<article class="service${i % 2 ? " is-alt" : ""}" id="${sv.slug}">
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
      <a class="btn btn-wa btn-block" href="${wa(ctx, sv.whatsapp_message || `Olá! Tenho interesse no ${sv.name} do FitGroupStudio.`)}"${ext}>${waIcon()} Quero saber mais sobre ${sv.name === "Small Group Training" ? "Small Group" : sv.name}</a>
      <a class="btn btn-ghost-dark btn-block" href="/interesse?servico=${sv.slug}">Prefiro que me contactem</a>
      <p class="small">Condições e horários disponíveis explicados pela nossa equipa.</p>
    </aside>
  </article>`)}
</div></section>
${finalCta(ctx, "/treino-personalizado", "Olá! Gostava de saber mais sobre o treino personalizado do FitGroupStudio.")}`;
  return layout(ctx, { title: "Treino personalizado", description: "PT Individual, PT Duo e Small Group Training em Rio Maior: avaliação física, planeamento de treino e acompanhamento próximo.", path: "/treino-personalizado", body, waMsg: "Olá! Gostava de saber mais sobre o treino personalizado do FitGroupStudio.",
    jsonLd: services.map((sv: any) => ({ "@context": "https://schema.org", "@type": "Service", name: sv.name, serviceType: "Treino personalizado", description: sv.summary, provider: { "@id": `${ctx.base}/#estudio` }, areaServed: { "@type": "City", name: "Rio Maior" }, url: `${ctx.base}/treino-personalizado#${sv.slug}` })) });
}

// ---------------- Nutrição (FitGroupStudio Nutrition) ----------------
// Funcionalidades confirmadas na própria plataforma (página de privacidade da app, versão 1.2 de 17/12/2026).
const nutUrl = (ctx: Ctx) => ctx.site.settings.nutrition_app_url || "";
function nutFeatures(ctx: Ctx) {
  return lines(B(ctx, "nutrition_features")).map((l) => { const [t, d] = l.split("|"); return { t: t.trim(), d: (d || "").trim() }; });
}
function nutAccess(ctx: Ctx, cls = "") {
  const url = nutUrl(ctx);
  if (!url) return "";
  return html`<div class="nut-access ${cls}">
    <a class="btn btn-accent btn-lg" href="${url}"${ext}>Aceder à minha plataforma ${icon("arrow")}</a>
    <p class="nut-excl">${icon("unlock")} Serviço exclusivo para sócios FitGroupStudio.</p>
  </div>`;
}
const NUT_EQ = ["Treino", "Alimentação", "Acompanhamento"];
function nutEquation() {
  return html`<div class="nut-eq" aria-label="Treino mais alimentação mais acompanhamento é igual a evolução">
    ${NUT_EQ.map((w, i) => html`<span class="t">${w}</span>${i < NUT_EQ.length - 1 ? html`<span class="op" aria-hidden="true">+</span>` : ""}`)}
    <span class="op eq" aria-hidden="true">=</span><span class="t res">Evolução</span>
  </div>`;
}
function nutritionSection(ctx: Ctx, from: string) {
  const homeFeats = lines(B(ctx, "nutrition_home_features"));
  return html`<section class="section nut-section" aria-labelledby="nut-t">
  <div class="wrap">
    <div class="nut-grid">
      <div>
        <p class="kicker kicker-accent">FitGroupStudio Nutrition</p>
        <h2 class="display-sm" id="nut-t">${B(ctx, "nutrition_home_title") || "Treino e alimentação. Tudo a trabalhar em conjunto."}</h2>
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

export async function nutrition(ctx: Ctx) {
  const feats = nutFeatures(ctx);
  const msg = "Olá! Gostava de saber mais sobre a FitGroupStudio Nutrition.";
  const NUT_SHOTS: [string, string, string, string][] = [
  ["plano", "O teu plano de hoje", "Ecrã ilustrativo da plataforma com o plano alimentar do dia, as calorias aproximadas e as cinco refeições", "As refeições do dia, com calorias e macronutrientes aproximados."],
  ["registo", "Diário", "Ecrã ilustrativo do diário com registo de água, refeições, treino e pesagem", "Água, refeições, treino, pesagens e como te sentiste."],
  ["codigo", "Código de barras", "Ecrã ilustrativo da leitura de um código de barras com a informação nutricional de um iogurte", "Lê o código de um produto e vê a informação nutricional."],
  ["assistente", "Assistente digital", "Ecrã ilustrativo de uma conversa com o assistente digital sobre o que comer antes do treino", "Tira dúvidas do dia a dia sobre alimentação."],
  ["evolucao", "Evolução", "Ecrã ilustrativo da evolução semanal com dias de plano cumprido, água e treinos", "Acompanha a tua semana e a tua regularidade."],
];
const FEAT_ICONS = ["target", "chart", "calendar", "pulse", "grid", "clock", "heart", "leaf"];
  const body = html`
<section class="nut-hero">
  <div class="wrap nut-hero-grid">
    <div>
      <p class="kicker kicker-accent">Nutrição · FitGroupStudio Nutrition</p>
      <h1 class="display">${B(ctx, "nutrition_title") || "A tua evolução não termina no treino."}</h1>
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
    ${sectionHeadId("func-t", "A plataforma", "O que encontras na FitGroupStudio Nutrition.", "Funcionalidades disponíveis hoje na plataforma dos sócios.")}
    <ul class="feat-grid">${feats.map((f, i) => html`<li>${icon(FEAT_ICONS[i] || "check", "ic ic-lg")}<h3>${f.t}</h3>${f.d ? html`<p>${f.d}</p>` : ""}</li>`)}</ul>
  </div>
</section>

<section class="section section-paper" aria-labelledby="dentro-t">
  <div class="wrap">
    ${sectionHeadId("dentro-t", "Por dentro", "Como é a plataforma no telemóvel.", "Imagens ilustrativas com dados de exemplo: o teu plano é criado a partir da tua própria avaliação.")}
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
    <ol class="steps steps-dark">${lines(B(ctx, "nutrition_access")).map((l) => { const [t, d] = l.split("|"); return html`<li><strong>${t}</strong>${d ? html`<span>${d}</span>` : ""}</li>`; })}</ol>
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
    title: "Nutrição e plano alimentar personalizado",
    description: "FitGroupStudio Nutrition: plano alimentar personalizado e acompanhamento alimentar digital, integrado com o teu treino. Exclusivo para sócios do FitGroupStudio em Rio Maior.",
    path: "/nutricao", body, waMsg: msg, ogImage: `${ctx.base}/og-nutricao.png`,
    jsonLd: [{ "@context": "https://schema.org", "@type": "Service", name: "FitGroupStudio Nutrition", serviceType: "Acompanhamento alimentar", provider: { "@id": `${ctx.base}/#estudio` }, areaServed: { "@type": "City", name: "Rio Maior" }, url: `${ctx.base}/nutricao`,
      description: "Plataforma digital de acompanhamento alimentar, exclusiva para sócios do FitGroupStudio." }],
  });
}

// ---------------- Planos ----------------
export async function plans(ctx: Ctx) {
  const plans = await loadPlans(ctx);
  const pc = priceCampaign(plans, ctx.site.settings);
  const body = html`${pageHead("Planos e mensalidades", "Um plano para a tua rotina.", "Escolhe o plano, envia o pedido e a nossa equipa trata da adesão contigo. Não há pagamentos no site.")}
${pc ? html`<section class="section section-tight campaign-inline"><div class="wrap campaign-grid">
  <div>
    <p class="kicker kicker-accent">Os preços vão aumentar</p>
    <h2 class="h-lg">Garante a tua mensalidade ao valor atual.</h2>
    <p>Em ${pc.changeLabel.replace(/^1 de /, "")} entram em vigor os novos valores das mensalidades FitGroupStudio. Inscreve-te até ${pc.lastDayLabel} e aproveita os preços atuais.</p>
    ${countdown(pc)}
    <p class="fine">Preços atuais válidos para adesões até ${pc.lastDayLabel}. As condições aplicáveis às mensalidades seguintes são confirmadas no momento da adesão.</p>
  </div>
  ${comparison(plans, pc)}
</div></section>` : ""}
<section class="section section-tight"><div class="wrap">
  <div class="plan-grid">${plans.map((p) => planCard(p, ctx))}</div>
</div></section>
${nutUrl(ctx) ? html`<section class="section section-tight"><div class="wrap"><div class="nut-band">
  <div><p class="kicker kicker-accent">Incluído na tua inscrição</p><h2 class="h-lg">FitGroupStudio Nutrition</h2><p>Todos os sócios com a inscrição ativa têm acesso à plataforma de acompanhamento alimentar: plano alimentar personalizado, diário e evolução.</p></div>
  <div class="nut-band-cta"><a class="btn btn-light" href="/nutricao">Conhecer a plataforma ${icon("arrow")}</a></div>
</div></div></section>` : ""}
<section class="section section-paper" id="condicoes"><div class="wrap grid-2">
  <div><h2 class="h-lg">Condições de todos os planos</h2><ul class="checks"><li>Sem fidelização</li><li>Avaliação física inicial incluída</li><li>Reavaliações incluídas</li><li>Acesso às aulas de acordo com o plano contratado</li>${nutUrl(ctx) ? html`<li>Acesso à plataforma FitGroupStudio Nutrition</li>` : ""}<li>Adesão tratada pela nossa equipa: envias o pedido e contactamos-te. Não há pagamentos no site.</li></ul></div>
  <div><h2 class="h-lg">Períodos de cada plano</h2><dl class="plan-periods">${plans.map((p: any) => html`<dt>${p.name}</dt><dd>${p.hours_included}</dd>`)}</dl></div>
</div></section>
${finalCta(ctx, "/planos", "Olá! Gostava de saber mais sobre os planos do FitGroupStudio.")}`;
  return layout(ctx, { title: "Planos e mensalidades", description: "Planos Livre de Trânsito, Manhãs, Almoço e Fins de semana e feriados no FitGroupStudio em Rio Maior. Sem fidelização, com avaliação física incluída.", path: "/planos", body, waMsg: "Olá! Gostava de saber mais sobre os planos do FitGroupStudio." });
}

// ---------------- Sobre nós ----------------
export async function about(ctx: Ctx) {
  const team = await all(ctx.env, "SELECT * FROM instructors WHERE active = 1 AND show_public = 1 ORDER BY sort");
  const sec = (k: string, t: string) => (B(ctx, k).trim() ? html`<section class="about-block"><h2 class="h-lg">${t}</h2>${md(B(ctx, k))}</section>` : "");
  const gallery = lines(B(ctx, "about_photos"));
  const body = html`${pageHead("Sobre nós", "Mais do que treinar. É evoluir.", "Um espaço onde o treino é acompanhado, a motivação é partilhada e cada pessoa tem objetivos próprios.", gallery.length > 6 ? gallery[6] : gallery[1])}
<section class="section section-tight"><div class="wrap about-grid">
  <div class="about-lead"><p class="intro">O FitGroupStudio não é um ginásio tradicional. É um estúdio de aulas de grupo, treino personalizado e acompanhamento nutricional, onde qualquer pessoa pode começar — seja qual for a sua condição física.</p></div>
  <div>
    ${sec("about_history", "A nossa história")}
    ${sec("about_mission", "Missão")}
    ${sec("about_vision", "Visão")}
    ${sec("about_values", "Valores")}
    ${sec("about_philosophy", "Filosofia de treino")}
    ${sec("about_difference", "Diferente de um ginásio tradicional")}
    ${sec("about_facilities", "Instalações")}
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
${gallery.length ? html`<section class="section section-tight"><div class="wrap mosaic">${(gallery.length > 5 ? gallery.slice(1, 6) : gallery).map((id, i) => html`<figure class="m${i}">${photo(id, "O estúdio e as aulas do FitGroupStudio")}</figure>`)}</div></section>` : ""}
${team.length ? html`<section class="section section-paper"><div class="wrap"><p class="kicker">Equipa</p><h2 class="h-xl">Quem te acompanha.</h2>${md(B(ctx, "about_team"))}
  <div class="team">${team.map((p: any) => html`<figure>${p.photo_id ? photo(p.photo_id, p.name) : html`<div class="avatar" aria-hidden="true">${p.name.split(" ").map((x: string) => x[0]).slice(0, 2).join("")}</div>`}<figcaption><strong>${p.name}</strong><span>${p.role_title || ""}</span>${p.bio ? html`<p>${p.bio}</p>` : ""}</figcaption></figure>`)}</div></div></section>` : ""}
${finalCta(ctx, "/sobre-nos")}`;
  return layout(ctx, { title: "Sobre nós", description: "Conhece o FitGroupStudio: estúdio de aulas de grupo, treino personalizado e nutrição em Rio Maior. Treino acompanhado, para todos os níveis.", path: "/sobre-nos", body });
}

// ---------------- FAQ ----------------
export async function faq(ctx: Ctx) {
  const faqs = await all(ctx.env, "SELECT * FROM faqs WHERE active = 1 ORDER BY sort");
  const body = html`${pageHead("Perguntas frequentes", "Tudo o que precisas de saber antes de começar.")}
<section class="section section-tight"><div class="wrap narrow faq-list">
  ${faqs.map((f: any) => html`<details><summary><span class="cat">${f.category}</span>${f.question}</summary>${md(f.answer)}</details>`)}
</div></section>${finalCta(ctx, "/perguntas-frequentes")}`;
  return layout(ctx, { title: "Perguntas frequentes", description: "Primeira aula, experiência, horários, mensalidades, fidelização, reservas e localização do FitGroupStudio em Rio Maior.", path: "/perguntas-frequentes", body,
    jsonLd: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f: any) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }] });
}

// ---------------- Legais e erros ----------------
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
  const body = html`${pageHead("Ups", title, msg)}<section class="section section-tight"><div class="wrap cta-row"><a class="btn btn-dark" href="/">Página inicial</a><a class="btn btn-accent" href="${wa(ctx)}">Falar no WhatsApp</a></div></section>`;
  return layout(ctx, { title, path: ctx.url.pathname, body, noindex: true });
}

export type { Raw };
