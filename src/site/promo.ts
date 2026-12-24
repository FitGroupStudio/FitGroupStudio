// Landing page da campanha de janeiro de 2027 (/promocao-janeiro).
// Página autónoma (cabeçalho, CSS e JS próprios), ligada aos mesmos dados do site: definições, modalidades,
// testemunhos, WhatsApp e CRM (tabela leads, recolhida pelo CRM central fgs-ai).
import { AUTO, inHours, taskStmt } from "../lib/automation";
import { all, first, run } from "../lib/db";
import { guardPublicForm, notifyAdmin } from "../lib/guard";
import { html, raw, Raw } from "../lib/html";
import { planPrice } from "../lib/pricing";
import { euro, Form, HttpError, json, lisbonLocalToIso, lisbonParts, page, readForm, redirect, str, WEEKDAYS } from "../lib/util";
import { attribution, consentBlock, mailLead, recordConsents, upsertLead, validateContact } from "./forms";
import { attributionFields, Ctx, gymJsonLd, icon, mediaUrl, turnstile, waIcon, waLink } from "./layout";
import { CLASS_VIDEOS, posterSrc, videoDialog, videoSrc } from "./media";

// ---------- Configuração da campanha ----------
export const PROMO = {
  path: "/promocao-janeiro",
  code: "promocao-janeiro-2027",
  name: "Promoção de janeiro 2027",
  startDay: "2026-12-27", // primeiro dia da campanha (quem se inscreve ainda em dezembro fica logo com a campanha de janeiro; dezembro não tem oferta própria)
  endLocal: "2027-01-31T00:00", // hora de Lisboa: termina no fim do dia 30 de janeiro
  wa: "Olá! Vi a campanha de janeiro do FitGroupStudio e gostaria de saber mais informações.",
  // Formulário oficial de inscrição na Regybox (o mesmo que a equipa envia por mensagem). Pode ser mudado em Painel > Configurações.
  regybox: "https://www.regyfit.com/admin2/modulos/crm/site_integrations/novo_registo.php?id_box=2025&id_int=2&acs=0bd8a456de2c02389801337d77857e89&lang=pt&site=nh",
};
// Perguntas rápidas do WhatsApp: [evento, ícone, texto do botão, mensagem]
const WA_QS: [string, string, string, string][] = [
  ["promocao", "calendar", "Como funciona a promoção de janeiro?", "Olá! Gostaria de saber mais sobre a promoção de janeiro do FitGroupStudio, incluindo o valor da inscrição, as mensalidades gratuitas e o desconto de março."],
  ["aulas", "users", "Que aulas têm disponíveis?", "Olá! Gostaria de conhecer as modalidades e os horários das aulas do FitGroupStudio."],
  ["pt", "target", "Como funcionam as duas sessões de PT grátis?", "Olá! Gostaria de saber como posso usufruir das duas sessões de treino personalizado gratuitas da promoção de janeiro."],
  ["app", "leaf", "Como funciona a app de acompanhamento alimentar?", "Olá! Gostaria de saber mais sobre a FitGroupStudio Nutrition e o acompanhamento alimentar incluído na promoção."],
  ["visita", "pin", "Posso visitar o estúdio?", "Olá! Gostaria de visitar o FitGroupStudio e conhecer o espaço. Como posso combinar uma visita?"],
];
const WA_DIRECT = "Olá! Gostaria de falar diretamente com a equipa do FitGroupStudio.";
// Título do topo. Preparado para um teste A/B futuro: mudar HERO_ATIVO. Ver a outra versão com ?titulo=B.
const HEROES = { A: { title: "2027 começa com uma decisão. A tua!" }, B: { title: "Começa a treinar por apenas 25€!" } };
const HERO_ATIVO: keyof typeof HEROES = "A";
const V = "7"; // versão do CSS/JS (mudar ao alterar os ficheiros)
const DEADLINE = lisbonLocalToIso(PROMO.endLocal)!;

/** Hora atual. Em localhost aceita ?agora=2027-01-31T00:00:00Z para testar o fim da campanha. */
function clock(ctx: Ctx) {
  const t = ["localhost", "127.0.0.1"].includes(ctx.url.hostname) ? Date.parse(ctx.url.searchParams.get("agora") || "") : NaN;
  return isNaN(t) ? Date.now() : t;
}
const isOpen = (ctx: Ctx) => clock(ctx) < Date.parse(DEADLINE);
/** Até ao fim de 31 de dezembro mostra-se que quem se inscreve em dezembro já tem a campanha (hora de Lisboa = UTC no inverno). */
const inDecember = (ctx: Ctx) => clock(ctx) < Date.parse("2027-01-01T00:00:00Z");

// Objetivos do formulário. O CRM não tem "Melhorar a saúde": fica em condição física e o texto escolhido segue na nota.
const PROMO_GOALS: Record<string, [string, string]> = {
  perder_peso: ["Perder peso", "perder_peso"],
  tonificar: ["Tonificar", "tonificar"],
  saude: ["Melhorar a saúde", "condicao_fisica"],
  comecar: ["Começar a treinar", "comecar"],
  mobilidade: ["Melhorar a postura e a mobilidade", "mobilidade"],
  conhecer: ["Conhecer as aulas", "outro"],
  outro: ["Outro", "outro"],
};

// ---------- Medição de terceiros (só com IDs nas Configurações e com consentimento) ----------
function tracking(ctx: Ctx) {
  const s = ctx.site.settings;
  const pixel = /^\d{10,20}$/.test(s.meta_pixel_id || "") ? s.meta_pixel_id : "";
  const ga = /^G-[A-Z0-9]{6,14}$/.test(s.ga4_id || "") ? s.ga4_id : "";
  return { pixel, ga, any: !!(pixel || ga) };
}
function csp(ctx: Ctx) {
  const t = tracking(ctx);
  if (!t.any) return undefined; // política normal do site
  const fb = t.pixel ? " https://www.facebook.com" : "", ga = t.ga ? " https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com" : "";
  return `default-src 'self'; img-src 'self' data:${fb}${ga}; style-src 'self' 'unsafe-inline'; script-src 'self' https://challenges.cloudflare.com${t.pixel ? " https://connect.facebook.net" : ""}${t.ga ? " https://www.googletagmanager.com" : ""}; frame-src https://www.google.com https://challenges.cloudflare.com; connect-src 'self'${fb}${t.pixel ? " https://connect.facebook.net" : ""}${ga}; form-action 'self'${fb}; base-uri 'self'; frame-ancestors 'none'`;
}

// ---------- Componentes ----------
const ext = raw(' rel="noopener" target="_blank"');
const IMG = {
  grupo: "5cdce5bef803e52977b54f7b730df6d28bb9bc8af919caee4d215ce2a7b9a72c",
  equipa: "5ffc6d8603dd4b9cacae6dee7c75735339ca7369808799c393de82b7efcd179d",
  maos: "fda3ab812485720eb5d558b83a6a35105997a5bd4644e44e217891d0f82ead57",
  sala: "eb0b8b680c69907fcb0cceb1e9d0f18fe6686f243a476c8754575a52617492e3",
  bola: "8b1a0da6e4ee46c93e860bbfca62301525d4833abc3377d500a63312cefcdffd",
  zumba: "80b09809b3ddfa06c71dc7370c9483a2f44f8d579c68e9ec957a458bdfac8d04",
  instrutor: "98a0345921d73e0afc2d4360e46749d461ab546fc362368a587d51f8081230ed",
};
const pic = (id: string, alt: string, w: number, h: number, sizes: string, full = 1200) =>
  html`<img src="${mediaUrl(id)}&w=640" srcset="${mediaUrl(id)}&w=640 640w, ${mediaUrl(id)} ${full}w" sizes="${sizes}" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async">`;

// Fotografia do treino personalizado (recorte centrado na pessoa)
const ptPic = (alt: string) => html`<picture><source type="image/avif" srcset="/img/promo/pt-acao.avif"><img src="/img/promo/pt-acao.webp" alt="${alt}" width="540" height="640" loading="lazy" decoding="async"></picture>`;

const ART: Record<string, string> = {
  pt: '<path d="M22 32h20M16 20v24M10 25v14M48 20v24M54 25v14M22 24v16M42 24v16"/>',
  one: '<circle cx="32" cy="17" r="8"/><path d="M16 54V44a12 12 0 0 1 12-12h8a12 12 0 0 1 12 12v10"/>',
  duo: '<circle cx="21" cy="19" r="7"/><circle cx="44" cy="19" r="7"/><path d="M7 53v-8a11 11 0 0 1 11-11h6a11 11 0 0 1 9 5 11 11 0 0 1 9-5h4a11 11 0 0 1 11 11v8M32 53v-8"/>',
  shirt: '<path d="M23 10 8 18l5 13 7-3v26h24V28l7 3 5-13-15-8c-1.500 5-5 7-9 7s-7.500-2-9-7Z"/>',
  bag: '<path d="M8 27h48v22a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5V27Z"/><path d="M21 34v-12a11 11 0 0 1 22 0v12M8 40h48M28 37h8v6h-8z"/>',
  app: '<rect x="18" y="7" width="28" height="50" rx="6"/><path d="M28 13h8M25 41c0-9 5-15 15-16-1 11-6 16-15 16Zm0 6 8-12"/>',
};
const art = (n: string) => raw(`<svg class="p-art" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[n]}</svg>`);

const signupUrl = (ctx: Ctx) => (/^https:\/\/[^\s"<>]+$/.test(ctx.site.settings.regybox_signup_url || "") ? ctx.site.settings.regybox_signup_url : PROMO.regybox);
/** Antes do primeiro dia da campanha, os botões de inscrição levam ao formulário de contacto (hora de Lisboa = UTC no inverno). */
const beforeStart = (ctx: Ctx) => clock(ctx) < Date.parse(`${PROMO.startDay}T00:00:00Z`);
/** Inscrição: vai direto ao formulário da Regybox (a partir do primeiro dia da campanha). */
const join = (ctx: Ctx, label: string, cls = "") => beforeStart(ctx) ? html`<a class="p-btn ${cls}" href="#contacto">Quero ser avisado</a>` : html`<a class="p-btn ${cls}" href="${signupUrl(ctx)}" rel="noopener" data-join>${label}</a>`;
/** WhatsApp: abre a conversa com o número oficial e a mensagem da campanha. */
const talk = (ctx: Ctx, label: string, cls = "") => html`<a class="p-btn p-btn-wa ${cls}" href="${waLink(ctx.site.settings.whatsapp, PROMO.wa)}"${ext} data-wa="campanha">${waIcon()}${label}</a>`;

function countdown(ctx: Ctx) {
  const s = Math.max(0, Math.floor((Date.parse(DEADLINE) - clock(ctx)) / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return html`<div class="p-count" data-countdown="${DEADLINE}" role="timer" aria-label="Tempo que falta até ao fim da promoção">
  <div><b data-cd="d">${Math.floor(s / 86400)}</b><span>dias</span></div><div><b data-cd="h">${p(Math.floor(s / 3600) % 24)}</b><span>horas</span></div><div><b data-cd="m">${p(Math.floor(s / 60) % 60)}</b><span>minutos</span></div><div><b data-cd="s">${p(s % 60)}</b><span>segundos</span></div>
</div>`;
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);
const faq = (names: string[], plans: string, december: boolean): [string, string][] => [
  ["Quanto custa a inscrição?", "25€ no total: 10€ de seguro anual e 15€ de taxa de inscrição, paga uma única vez. O pagamento é feito por MB WAY."],
  ["O que inclui a promoção?", "Janeiro e fevereiro sem mensalidade, março com 50% de desconto, duas sessões de treino personalizado, acesso à FitGroupStudio Nutrition, T-shirt e saco FitGroupStudio."],
  ["Quando é válida a campanha?", "De 27 de dezembro de 2026 a 30 de janeiro de 2027, para novas inscrições."],
  ...(december ? [["Posso inscrever-me já em dezembro?", "Sim, a partir de 27 de dezembro. Pagas só os 25€ da inscrição e do seguro e ficas logo com toda a campanha: janeiro e fevereiro sem mensalidade e março com 50% de desconto."] as [string, string]] : []),
  ["Quando começo a pagar mensalidade?", "Em março, com 50% de desconto. As mensalidades são cobradas por débito direto entre os dias 1 e 3 de cada mês."],
  ["A partir de abril, quanto vou pagar?", `A mensalidade do plano que escolheres.${plans ? ` Para quem se inscreve até 30 de janeiro: ${plans}.` : ""} Não há fidelização.`],
  ["Preciso de experiência para começar?", "Não. Podes começar sem experiência e sem estar em forma. A equipa acompanha-te desde o início."],
  ["As aulas são acompanhadas?", "Sim. Todas as aulas de grupo são acompanhadas por instrutor."],
  ["Que modalidades existem?", `${list(names)}.`],
  ["Como funcionam as duas sessões de PT gratuitas?", "São duas sessões de treino personalizado incluídas na campanha, para começares com orientação individual de um instrutor."],
  ["Como funciona a FitGroupStudio Nutrition?", "Fazes uma avaliação física com um instrutor. Com o teu consentimento, a app recebe esses dados e ajusta o teu planeamento alimentar."],
  ["Posso visitar o estúdio?", "Sim. Fala connosco pelo WhatsApp para combinar uma visita."],
  ["Onde fica o FitGroupStudio?", "No Pavilhão Multiusos de Rio Maior, Sala 31, com estacionamento à porta."],
  ["Os preços vão aumentar em fevereiro?", "Sim. As mensalidades para novas inscrições aumentam a partir de 1 de fevereiro de 2027."],
  ["Os atuais sócios também recebem esta promoção?", "Não. A campanha é exclusiva para novas inscrições. Os atuais sócios mantêm os valores e as condições atuais."],
];

// ---------- Estrutura da página ----------
function shell(ctx: Ctx, o: { title: string; desc: string; body: Raw; open: boolean; jsonLd?: object[]; noindex?: boolean }) {
  const s = ctx.site.settings;
  // Endereço oficial: o do site. A imagem de partilha usa o domínio onde a página está a ser servida.
  const canonical = `${ctx.base}${PROMO.path}`;
  const wa = waLink(s.whatsapp, o.open ? PROMO.wa : s.whatsapp_default_msg);
  const t = tracking(ctx);
  const nav: [string, string][] = [["#oferta", "A oferta"], ["#estudio", "O estúdio"], ["#modalidades", "As aulas"], ["#whatsapp", "Dúvidas"]];
  const logo = !s.logo_id ? html`<b>FitGroupStudio</b>` : html`<img src="${mediaUrl(s.logo_id)}&w=640" alt="FitGroupStudio" width="121" height="46">`;
  return html`<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${o.title}</title>
<meta name="description" content="${o.desc}">
<link rel="canonical" href="${canonical}">
${o.noindex ? raw('<meta name="robots" content="noindex">') : raw('<meta name="robots" content="index,follow,max-image-preview:large">')}
<meta property="og:type" content="website"><meta property="og:locale" content="pt_PT"><meta property="og:site_name" content="FitGroupStudio">
<meta property="og:title" content="${o.title}"><meta property="og:description" content="${o.desc}"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ctx.url.origin}/img/promo/og.jpg?v=${V}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Campanha de janeiro de 2027 do FitGroupStudio, em Rio Maior">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#070707">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" sizes="64x64"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>
${o.open ? raw('<link rel="preload" as="image" type="image/avif" media="(min-width: 1000px)" href="/img/promo/hero-d.avif" fetchpriority="high"><link rel="preload" as="image" type="image/avif" media="(max-width: 999px)" href="/img/promo/hero-m.avif" fetchpriority="high">') : ""}
<link rel="stylesheet" href="/css/promo.css?v=${V}">
<script type="application/ld+json">${raw(JSON.stringify([gymJsonLd(ctx), ...(o.jsonLd || [])]).replace(/</g, "\\u003c"))}</script>
</head>
<body${t.any ? html` data-pixel="${t.pixel}" data-ga="${t.ga}"` : ""}>
<a class="p-skip" href="#conteudo">Saltar para o conteúdo</a>
<header class="p-header"><div class="p-wrap">
  <a class="p-logo" href="${ctx.base}/" aria-label="FitGroupStudio, página inicial">${logo}</a>
  ${o.open ? html`<nav aria-label="Secções da página"><details class="p-menu"><summary aria-label="Menu"><i></i><i></i></summary><ul>${nav.map(([h, l]) => html`<li><a href="${h}">${l}</a></li>`)}</ul></details></nav>
  ${join(ctx, "Inscrever-me", "p-btn-s")}` : ""}
</div></header>
<main id="conteudo">${o.body}</main>
<footer class="p-footer"><div class="p-wrap">
  <div class="p-foot-top">${logo}<ul><li><a href="${ctx.base}/">fitgroupstudio.pt</a></li>${s.instagram ? html`<li><a href="${s.instagram}"${ext}>Instagram</a></li>` : ""}${s.facebook ? html`<li><a href="${s.facebook}"${ext}>Facebook</a></li>` : ""}${s.mobile ? html`<li><a href="tel:+351${s.mobile.replace(/\D/g, "")}">${s.mobile}</a></li>` : ""}</ul></div>
  <ul class="p-legal"><li>© ${lisbonParts().day.slice(0, 4)} FitGroupStudio, Rio Maior</li><li><a href="/privacidade">Privacidade</a></li><li><a href="/cookies">Cookies</a></li><li><a href="/tratamento-de-dados">Tratamento de dados</a></li><li><a href="/termos">Termos</a></li><li><a href="https://www.livroreclamacoes.pt"${ext}>Livro de Reclamações</a></li>${t.any ? html`<li><button type="button" data-consent-open>Preferências de cookies</button></li>` : ""}</ul>
</div></footer>
<aside aria-label="Contacto rápido"><a class="p-wa" href="${wa}"${ext} data-wa="campanha" aria-label="Falar connosco pelo WhatsApp">${waIcon()}</a></aside>
${o.open ? html`<aside class="p-bar" data-bar aria-label="Inscrição e contacto">${join(ctx, "Aproveitar promoção", "p-btn-s")}${talk(ctx, "WhatsApp", "p-btn-s")}</aside>` : ""}
${t.any ? html`<section class="p-consent" data-consent hidden aria-label="Cookies"><p>Queremos usar cookies ${t.pixel && t.ga ? "da Meta e da Google" : t.pixel ? "da Meta" : "da Google"} para medir os resultados desta campanha. Só são ativados se aceitares. <a href="/cookies">Saber mais</a></p><div><button type="button" class="p-btn p-btn-s p-btn-line" data-consent-set="0">Recusar</button><button type="button" class="p-btn p-btn-s p-btn-line" data-consent-set="1">Aceitar</button></div></section>` : ""}
${o.open ? html`<dialog class="p-zoom" id="zoom" aria-label="Horário das aulas ampliado"><button type="button" data-zoom-close aria-label="Fechar">${icon("x")}</button><div tabindex="0"></div></dialog>` : ""}
${videoDialog()}
<script src="/js/promo.js?v=${V}" defer></script>
</body>
</html>`;
}

// ---------- Formulário ----------
type Errors = Record<string, string>;
function leadForm(ctx: Ctx, f: Form | null, e: Errors) {
  const v = (k: string) => f?.get(k) || "";
  const inv = (k: string) => raw(` aria-describedby="e-${k}"${e[k] ? ' aria-invalid="true"' : ""}`);
  const err = (k: string) => html`<p class="p-err" id="e-${k}">${e[k] || ""}</p>`;
  return html`<form class="p-form" method="post" action="${PROMO.path}#contacto" novalidate data-lead>
  <p class="p-alert" role="alert" data-alert${Object.keys(e).length ? "" : raw(" hidden")}>${e._form || (Object.keys(e).length ? "Falta corrigir os campos assinalados." : "")}</p>
  <div class="p-field"><label for="name">Nome</label><input id="name" name="name" autocomplete="name" required maxlength="120" value="${v("name")}"${inv("name")}>${err("name")}</div>
  <div class="p-field"><label for="phone">Número de telemóvel</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" value="${v("phone")}"${inv("phone")}>${err("phone")}</div>
  <div class="p-field"><label for="email">Email <span>(opcional)</span></label><input id="email" name="email" type="email" inputmode="email" autocomplete="email" maxlength="200" value="${v("email")}"${inv("email")}>${err("email")}</div>
  <div class="p-field"><label for="goal">Qual é o teu principal objetivo?</label><select id="goal" name="goal" required${inv("goal")}><option value="">Escolhe uma opção</option>${Object.entries(PROMO_GOALS).map(([k, [l]]) => html`<option value="${k}"${v("goal") === k ? raw(" selected") : ""}>${l}</option>`)}</select>${err("goal")}</div>
  <div class="p-field p-wide"><label for="message">Mensagem <span>(opcional)</span></label><textarea id="message" name="message" rows="2" maxlength="1000" aria-describedby="h-message">${v("message")}</textarea><p class="p-hint" id="h-message">Não incluas informação de saúde.</p></div>
  <label class="p-check p-wide"><input type="checkbox" name="trial" value="1"${v("trial") === "1" ? raw(" checked") : ""}><span>Quero marcar uma aula experimental</span></label>
  <div class="p-wide">${consentBlock(ctx, f, e)}</div>
  ${attributionFields(ctx.url, PROMO.path)}
  <div class="p-wide">${turnstile(ctx)}</div>
  <button class="p-btn p-btn-dark p-wide" type="submit">${beforeStart(ctx) ? "Quero ser avisado" : "Quero ser contactado"}</button>
</form>`;
}
const success = () => html`<div class="p-ok" tabindex="-1" data-ok>${icon("check", "p-ok-ic")}<h3>Obrigado pelo teu interesse!</h3><p>Recebemos os teus dados. A equipa FitGroupStudio entrará em contacto contigo para te ajudar a dar o primeiro passo.</p></div>`;

// ---------- Página ----------
export async function promoPage(ctx: Ctx, f: Form | null = null, e: Errors = {}, status = 200) {
  if (!isOpen(ctx)) return closedPage(ctx);
  const s = ctx.site.settings;
  const [types, quotes, sched] = await Promise.all([
    all<any>(ctx.env, `SELECT t.slug, t.name, t.summary, t.photo_id FROM class_types t WHERE t.active = 1 AND t.archived = 0
      AND EXISTS (SELECT 1 FROM class_schedules c WHERE c.class_type_id = t.id AND c.published = 1)
      ORDER BY (SELECT COUNT(*) FROM class_schedules c WHERE c.class_type_id = t.id AND c.published = 1) DESC, t.sort`),
    all<any>(ctx.env, "SELECT * FROM testimonials WHERE active = 1 AND consent_confirmed = 1 ORDER BY sort LIMIT 6"),
    all<any>(ctx.env, "SELECT s.weekday, s.start_time, t.name FROM class_schedules s JOIN class_types t ON t.id = s.class_type_id AND t.active = 1 AND t.archived = 0 WHERE s.published = 1 ORDER BY s.weekday, s.start_time"),
  ]);
  // Preços: os mesmos da página de planos (atual e a partir de 1 de fevereiro), sempre lidos da base de dados
  const prices = ctx.site.plans.map((p) => ({ name: p.name, ...planPrice(p) })).filter((p) => p.future !== null);
  const geo = encodeURIComponent(`${s.lat},${s.lng}`);
  const sent = ctx.url.searchParams.get("enviado") === "1";
  const reviews = /^https:\/\/[^\s"<>]+$/.test(s.google_reviews_url || "") ? s.google_reviews_url : "";
  // Nomes das aulas: exatamente os do horário publicado
  const questions = faq(types.map((t) => t.name), prices.map((p) => `${p.name} ${euro(p.current)}`).join(", "), inDecember(ctx));
  const hero = HEROES[ctx.url.searchParams.get("titulo") === "B" ? "B" : HERO_ATIVO];
  // Cartões para todas as modalidades com fotografia; as restantes ficam numa linha de texto
  const main = types.filter((t) => t.photo_id), more = types.filter((t) => !t.photo_id);
  // Períodos calculados a partir do horário (hora de início da primeira e da última aula)
  const period = (name: string, days: string, ok: (x: any) => boolean) => { const r = sched.filter(ok).map((x) => x.start_time as string).sort(); return { name, days, n: r.length, from: r[0], to: r[r.length - 1] }; };
  const week = (x: any) => x.weekday <= 5;
  const periods = [
    period("Manhã", "Segunda a sexta", (x) => week(x) && x.start_time < "12:00"),
    period("Almoço", "Segunda a sexta", (x) => week(x) && x.start_time >= "12:00" && x.start_time < "17:00"),
    period("Tarde", "Segunda a sexta", (x) => week(x) && x.start_time >= "17:00"),
    period("Fins de semana e feriados", "Sábado e domingo", (x) => !week(x)),
  ].filter((p) => p.n);
  const ticks = (xs: string[], cls = "") => html`<ul class="p-ticks ${cls}">${xs.map((x) => html`<li>${icon("check")}${x}</li>`)}</ul>`;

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
    <div class="p-hero-c"><div class="p-ctas">${join(ctx, "Quero aproveitar a promoção")}${talk(ctx, "Tenho dúvidas. Falar pelo WhatsApp")}</div>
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
  <figure>${ptPic("Sócia em treino personalizado no FitGroupStudio")}</figure>
  <div class="p-pt-t"><h2 id="pt-t">Não começas sozinho. Começas acompanhado!</h2>
    <p class="p-lead"><strong>Com a tua inscrição recebes duas sessões de treino personalizado gratuitas.</strong> É a oportunidade de conheceres melhor os teus objetivos, receberes orientação profissional e começares a treinar com acompanhamento.</p>
    ${ticks(["Duas sessões gratuitas", "Acompanhamento por instrutor", "Orientação individual", "Apoio nos primeiros passos"])}
    ${join(ctx, "Quero as minhas duas sessões grátis")}</div>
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
    ${join(ctx, "Quero acesso à Nutrition")}
    <p class="p-fine">A app é uma ferramenta de apoio. Não substitui aconselhamento médico ou nutricional individual, sobretudo em caso de doença, gravidez ou medicação.</p></div>
</div></section>

<section class="p-sec p-paper" id="estudio" aria-labelledby="why-t"><div class="p-wrap p-why">
  <div class="p-why-t"><h2 id="why-t">Um estúdio onde não és apenas mais um número.</h2>
    <p class="p-lead">Um espaço próximo, familiar e profissional, onde treinas acompanhado e descobres novas modalidades. <strong>Não precisas de experiência. Não precisas de estar em forma.</strong> A nossa equipa ajuda-te a dar o primeiro passo.</p></div>
  <div class="p-pics is-2"><figure>${pic(IMG.grupo, "Sócios e instrutor do FitGroupStudio depois de uma aula", 1280, 1024, "(min-width: 1000px) 720px, 92vw", 1280)}</figure><figure>${pic(IMG.instrutor, "Instrutor a orientar uma aula de Step", 960, 720, "(min-width: 1000px) 500px, 92vw", 960)}</figure></div>
  <ul class="p-has">${[["users", "Aulas de grupo com instrutor"], ["target", "Treino personalizado"], ["chart", "Avaliações físicas"], ["check", "Acompanhamento profissional"]].map(([i, t]) => html`<li>${icon(i)}${t}</li>`)}</ul>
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
  <figure>${pic(IMG.maos, "Grupo a juntar as mãos depois do treino", 1086, 1318, "(min-width: 1000px) 520px, 92vw", 1086)}</figure>
  <div><h2 id="quem-t">Não importa onde estás. Importa onde queres chegar.</h2>
    <p class="p-lead">O FitGroupStudio é para pessoas que:</p>
    <ul>${["querem perder peso", "querem tonificar o corpo", "têm uma vida sedentária", "querem melhorar a saúde", "nunca treinaram", "procuram motivação", "querem melhorar a postura e a mobilidade"].map((x) => html`<li>${x}</li>`)}</ul>
    <p class="p-lead"><strong>Não precisas de ser atleta. Não precisas de estar em forma. Só precisas de começar.</strong></p></div>
</div></section>

<section class="p-sec p-paper" id="testemunhos" aria-labelledby="test-t"><div class="p-wrap">
  <h2 id="test-t" class="p-title">Pessoas reais. Experiências reais.</h2>
  ${quotes.length ? html`<div class="p-quotes">${quotes.map((q) => html`<figure>${q.photo_id ? pic(q.photo_id, q.author, 96, 96, "96px", 720) : ""}<blockquote>${q.quote}</blockquote><figcaption><strong>${q.author}</strong>${q.detail ? html`<span>${q.detail}</span>` : ""}</figcaption></figure>`)}</div>` : ""}
  <div class="p-pics"><figure>${pic(IMG.equipa, "Sócias e instrutoras junto à bandeira do FitGroupStudio", 960, 1280, "(min-width: 1000px) 820px, 92vw", 960)}</figure><figure>${pic(IMG.bola, "Grupo de sócios com o instrutor depois do treino", 960, 1280, "(min-width: 1000px) 400px, 46vw", 960)}</figure><figure>${pic(IMG.zumba, "Aula de dança no estúdio com luzes coloridas", 720, 900, "(min-width: 1000px) 400px, 46vw", 720)}</figure></div>
  <p class="p-social">${reviews ? html`<a class="p-link" href="${reviews}"${ext}>Ler avaliações no Google ${icon("arrow")}</a>` : ""}${s.instagram ? html`<a class="p-link" href="${s.instagram}"${ext}>Ver o dia a dia no Instagram ${icon("arrow")}</a>` : ""}</p>
</div></section>

<section class="p-sec p-last" id="urgencia" aria-labelledby="last-t"><div class="p-wrap">
  <div><h2 id="last-t">Janeiro é o último mês para garantir os valores atuais!</h2>
    <p class="p-lead">A campanha é exclusiva para novas inscrições e decorre de 27 de dezembro de 2026 a 30 de janeiro de 2027. <strong>A partir de 1 de fevereiro, as mensalidades para novas inscrições vão aumentar.</strong> Os atuais sócios mantêm as condições atuais.</p></div>
  <div class="p-last-c">${countdown(ctx)}
    <ul class="p-recap">${["25€ inscrição + seguro", "Janeiro sem mensalidade", "Fevereiro sem mensalidade", "Março com 50% de desconto", "2 sessões de PT grátis", "App Nutrition", "T-shirt", "Saco"].map((x) => html`<li>${icon("check")}${x}</li>`)}</ul>
    ${join(ctx, "Garantir a minha promoção", "p-btn-dark p-btn-l")}</div>
  ${prices.length ? html`<details class="p-fold is-light"><summary><span>Comparar os valores antes e depois de 1 de fevereiro</span><i aria-hidden="true"></i></summary><div class="p-prices"><table>
    <caption>Mensalidades para novas inscrições</caption>
    <thead><tr><th scope="col">Plano</th><th scope="col">Se te inscreveres até 31 de janeiro</th><th scope="col">A partir de 1 de fevereiro</th></tr></thead>
    <tbody>${prices.map((p) => html`<tr><th scope="row">${p.name}</th><td class="is-now" data-l="Até 31 jan.">${euro(p.current)}<small>/mês</small></td><td data-l="Desde 1 fev.">${euro(p.future)}<small>/mês</small></td></tr>`)}</tbody></table></div></details>` : ""}
</div></section>

<section class="p-sec p-step" id="inscricao" aria-labelledby="step-t"><div class="p-wrap">
  <div><h2 id="step-t">Estás a um passo de começar!</h2>
    <p class="p-lead">${beforeStart(ctx) ? "As inscrições da campanha abrem a 27 de dezembro, na plataforma Regybox. Até lá, deixa o teu contacto e avisamos-te." : "A tua inscrição é feita na plataforma Regybox, que abre a partir desta página."}</p></div>
  <div class="p-prep"><h3>${beforeStart(ctx) ? "Prepara para o dia da inscrição" : "Prepara antes de abrir"}</h3>${ticks(["Os teus dados pessoais", "O teu telemóvel e email", "O teu IBAN, para o débito direto"])}
    ${join(ctx, "Continuar para a inscrição", "p-btn-l")}</div>
  <dl><div><dt>${beforeStart(ctx) ? "Na inscrição" : "Agora"}</dt><dd>25€ por MB WAY. O número está no formulário.</dd></div><div><dt>Março</dt><dd>Metade da mensalidade, por débito direto.</dd></div><div><dt>Desde abril</dt><dd>A mensalidade do teu plano, cobrada entre os dias 1 e 3 de cada mês.</dd></div><div><dt>Fidelização</dt><dd>Nenhuma. Não há período mínimo.</dd></div></dl>
</div></section>

<section class="p-sec p-paper" id="whatsapp" aria-labelledby="ask-t"><div class="p-wrap p-help">
  <div class="p-ask"><h2 id="ask-t">Tens dúvidas? Estamos aqui para te ajudar.</h2><p>Escolhe o assunto que pretendes esclarecer e fala diretamente com a nossa equipa.</p>
    <ul>${WA_QS.map(([k, ic, t, m]) => html`<li><a href="${waLink(s.whatsapp, m)}"${ext} data-wa="${k}">${icon(ic)}<span>${t}</span>${icon("arrow", "ic p-go")}</a></li>`)}</ul>
    <a class="p-btn p-btn-wa" href="${waLink(s.whatsapp, WA_DIRECT)}"${ext} data-wa="direto">${waIcon()}Prefiro falar diretamente</a></div>
  <div class="p-card" id="contacto" data-form-in>${sent ? success() : html`${beforeStart(ctx) ? html`<h2>As inscrições abrem a 27 de dezembro.</h2><p class="p-form-i">Deixa o teu contacto e a nossa equipa avisa-te.</p>` : html`<h2>Ainda não estás pronto para te inscrever?</h2><p class="p-form-i">Deixa o teu contacto e a nossa equipa ajuda-te.</p>`}${leadForm(ctx, f, e)}`}</div>
  ${sent ? "" : html`<template data-ok-tpl>${success()}</template>`}
</div></section>

<section class="p-sec" id="perguntas" aria-labelledby="faq-t"><div class="p-wrap"><h2 id="faq-t" class="p-title">Perguntas frequentes</h2>
  <div class="p-faq">${[questions.slice(0, 7), questions.slice(7)].map((col) => html`<div>${col.map(([q, a]) => html`<details name="faq"><summary>${q}<i aria-hidden="true"></i></summary><p>${a}</p></details>`)}</div>`)}</div></div></section>

<section class="p-sec p-paper" id="contactos" aria-labelledby="loc-t"><div class="p-wrap p-loc">
  <div><h2 id="loc-t">Estamos perto de ti!</h2>
    <address><strong>FitGroupStudio</strong><br>Pavilhão Multiusos de Rio Maior<br>Sala 31<br>Av. Dr. Mário Soares<br>${s.postal_code} ${s.city}</address>
    <p class="p-park">${icon("car")}Estacionamento à porta</p>
    <a class="p-btn p-btn-dark" href="https://www.google.com/maps/dir/?api=1&destination=${geo}"${ext} data-map-go>${icon("pin")}Como chegar</a></div>
  <div class="p-map" data-map="https://www.google.com/maps?q=${geo}&z=16&output=embed">${pic(IMG.sala, "Sala de treino do FitGroupStudio", 960, 1280, "(min-width: 1000px) 700px, 100vw", 960)}<div><button type="button" class="p-btn p-btn-s" data-map-load>Mostrar mapa</button><p>O mapa é da Google e só carrega se o pedires.</p></div></div>
</div></section>`;

  return page(shell(ctx, {
    title: "Promoção Janeiro 2027 | FitGroupStudio Rio Maior",
    desc: "Começa a treinar no FitGroupStudio em Rio Maior. Inscrição e seguro por 25€, janeiro e fevereiro sem mensalidade, março com 50% de desconto e duas sessões de PT grátis.",
    open: true, body,
    jsonLd: [
      { "@context": "https://schema.org", "@type": "Offer", "@id": `${ctx.base}${PROMO.path}#oferta`, name: "Campanha de janeiro de 2027 para novas inscrições", url: `${ctx.base}${PROMO.path}`, price: "25.00", priceCurrency: "EUR", validFrom: PROMO.startDay, priceValidUntil: "2027-01-30", availabilityEnds: DEADLINE, description: "Inscrição e seguro por 25€, com janeiro e fevereiro sem mensalidade e março com 50% de desconto.", eligibleCustomerType: "Novas inscrições", offeredBy: { "@id": `${ctx.base}/#estudio` } },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: questions.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  }), { status, csp: csp(ctx), headers: { "Cache-Control": status === 200 && !sent ? "public, max-age=60" : "no-store" } });
}

function closedPage(ctx: Ctx, status = 200) {
  const s = ctx.site.settings;
  const body = html`<section class="p-closed"><div class="p-wrap"><h1>A promoção de janeiro terminou.</h1><p class="p-lead">As inscrições continuam abertas. Consulta os planos em vigor ou marca uma aula experimental para conheceres o estúdio.</p>
  <div class="p-ctas"><a class="p-btn" href="/planos">Ver planos</a><a class="p-btn p-btn-line" href="/aula-experimental?from=${PROMO.path}">Marcar aula experimental</a><a class="p-btn p-btn-line" href="${waLink(s.whatsapp, s.whatsapp_default_msg)}"${ext}>${waIcon()}Falar pelo WhatsApp</a></div></div></section>`;
  return page(shell(ctx, { title: "A promoção de janeiro terminou | FitGroupStudio", desc: "A campanha de janeiro de 2027 do FitGroupStudio terminou. Consulta os planos em vigor.", open: false, noindex: true, body }), { status, headers: { "Cache-Control": "no-store" } });
}

// ---------- Submissão ----------
export async function submitPromo(ctx: Ctx) {
  const ajax = ctx.req.headers.get("X-Requested-With") === "fetch";
  const fail = (f: Form | null, e: Errors, status: number) => (ajax ? json({ ok: false, errors: e }, status) : promoPage(ctx, f, e, status));
  const origin = ctx.req.headers.get("Origin");
  if (origin && origin !== "null" && origin !== ctx.url.origin) throw new HttpError(403, "Pedido inválido.");
  if (!isOpen(ctx)) return ajax ? json({ ok: false, closed: true, errors: { _form: "A promoção de janeiro já terminou." } }, 410) : closedPage(ctx, 410);

  const f = await readForm(ctx.req);
  // 30 por hora: nas redes móveis (tráfego dos anúncios) muitas pessoas partilham o mesmo IP
  // Validação antes do limite por IP: um engano num campo não gasta tentativas
  const e: Errors = {};
  const c = validateContact(f, e);
  const goal = PROMO_GOALS[str(f, "goal", 30)];
  if (!goal) e.goal = "Escolhe o teu principal objetivo.";
  if (Object.keys(e).length) return fail(f, e, 422);
  try { await guardPublicForm(ctx.req, ctx.env, f, "promo", 30); }
  catch (x) {
    if (!(x instanceof HttpError)) throw x;
    return fail(f, { _form: x.status === 429 ? "Recebemos vários pedidos seguidos desta ligação. Tenta mais tarde ou fala connosco pelo WhatsApp." : "Não foi possível enviar. Espera uns segundos e tenta outra vez." }, x.status === 429 ? 429 : 422);
  }

  const done = (created: boolean, trial: boolean) => (ajax ? json({ ok: true, created, trial }) : redirect(`${PROMO.path}?enviado=1#contacto`));
  const trial = f.get("trial") === "1";
  const own = str(f, "message", 1000);
  // Duplicados: o mesmo telemóvel nesta página, nos últimos 30 minutos, já está guardado.
  // Se a repetição trouxer algo novo (mensagem ou aula experimental), isso é acrescentado ao mesmo contacto.
  const dup = await first<any>(ctx.env, `SELECT l.id FROM leads l JOIN consent_records r ON r.subject_type = 'lead' AND r.subject_id = l.id
    WHERE l.phone = ? AND l.anonymized_at IS NULL AND r.source_page = ? AND r.created_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 minutes') LIMIT 1`, c.phone, PROMO.path);
  const newTrial = trial && !!dup && !(await first<any>(ctx.env, "SELECT 1 AS x FROM booking_requests WHERE lead_id = ? AND status IN ('pedido','agendada')", dup.id));
  if (dup && !own && !newTrial) return done(false, trial);

  // A campanha aparece no painel (Campanhas) a partir do primeiro pedido, sem faixa pública
  await run(ctx.env, "INSERT OR IGNORE INTO campaigns (name, code, description, starts_on, ends_on, active) VALUES (?, ?, ?, '2026-12-27', '2027-01-30', 1)", PROMO.name, PROMO.code, "Pedidos da página /promocao-janeiro");
  const camp = await first<any>(ctx.env, "SELECT id FROM campaigns WHERE code = ?", PROMO.code);
  const attr = await attribution(ctx, f);
  attr.source_page = PROMO.path;
  attr.campaign_id = camp?.id ?? attr.campaign_id;

  const message = [`[${PROMO.name}] Objetivo: ${goal[0]}.`, beforeStart(ctx) ? "Quer ser avisado da abertura das inscrições (27 de dezembro)." : "", trial ? "Quer marcar aula experimental." : "", own ? `Mensagem: ${own}` : ""].filter(Boolean).join(" ");
  const { id, stmts, reused } = await upsertLead(ctx, { ...c, goal: goal[1], message, form: trial ? "aula_experimental" : "adesao" }, attr, f, "promoção de janeiro");
  if (reused) {
    stmts.push(ctx.env.DB.prepare("UPDATE leads SET campaign_id = COALESCE(campaign_id, ?) WHERE id = ?").bind(attr.campaign_id, id));
    stmts.push(taskStmt(ctx.env, id, AUTO.novo, inHours(24)));
  }
  if (trial) stmts.push(ctx.env.DB.prepare("INSERT INTO booking_requests (lead_id) SELECT ?1 WHERE NOT EXISTS (SELECT 1 FROM booking_requests WHERE lead_id = ?1 AND status IN ('pedido','agendada'))").bind(id));
  if (!dup) stmts.push(ctx.env.DB.prepare("INSERT INTO events_daily (day, event, path, count) VALUES (?, 'promo_submit', ?, 1) ON CONFLICT(day, event, path) DO UPDATE SET count = count + 1").bind(lisbonParts().day, PROMO.path));
  if (trial && (!dup || newTrial)) stmts.push(ctx.env.DB.prepare("INSERT INTO events_daily (day, event, path, count) VALUES (?, 'promo_trial', ?, 1) ON CONFLICT(day, event, path) DO UPDATE SET count = count + 1").bind(lisbonParts().day, PROMO.path));
  await ctx.env.DB.batch(stmts); // se falhar, lança erro: nunca é mostrada uma mensagem de sucesso sem dados guardados
  await notifyAdmin(ctx.env, ctx.base, "Novo pedido da promoção de janeiro.");
  await mailLead(ctx, `Novo pedido da promoção de janeiro${trial ? " (aula experimental)" : ""}`, c, [["Objetivo", goal[0]], ["Aula experimental", trial ? "Sim" : "Não"], ...(beforeStart(ctx) ? [["Pedido", "Quer ser avisado da abertura das inscrições (27 de dezembro)"] as [string, string]] : []), ["Mensagem", own]], `/admin/leads/${id}`);
  return done(!dup, trial);
}
