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
  endLocal: "2027-02-01T00:00", // hora de Lisboa: termina no fim do dia 31 de janeiro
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
const WA_DIRECT = "Olá! Gostaria de falar com a equipa FitGroupStudio sobre a campanha de janeiro.";
// Nomes das aulas tal como aparecem na Regybox, onde os sócios as reservam
const NAMES: Record<string, string> = { "abs-bracos": "Core & Arms", gluteo: "Full Booty", "gluteo-abs": "Booty & Abs", bracos: "Upper Crush" };
const V = "5"; // versão do CSS/JS (mudar ao alterar os ficheiros)
const DEADLINE = lisbonLocalToIso(PROMO.endLocal)!;

/** Hora atual. Em localhost aceita ?agora=2027-02-01T00:00:00Z para testar o fim da campanha. */
function clock(ctx: Ctx) {
  const t = ["localhost", "127.0.0.1"].includes(ctx.url.hostname) ? Date.parse(ctx.url.searchParams.get("agora") || "") : NaN;
  return isNaN(t) ? Date.now() : t;
}
const isOpen = (ctx: Ctx) => clock(ctx) < Date.parse(DEADLINE);

// Objetivos do formulário. O CRM não tem "Melhorar a saúde": fica em condição física e o texto escolhido segue na nota.
const PROMO_GOALS: Record<string, [string, string]> = {
  perder_peso: ["Perder peso", "perder_peso"],
  tonificar: ["Tonificar o corpo", "tonificar"],
  saude: ["Melhorar a saúde", "condicao_fisica"],
  condicao_fisica: ["Ganhar condição física", "condicao_fisica"],
  mobilidade: ["Melhorar a postura e mobilidade", "mobilidade"],
  comecar: ["Começar a praticar exercício", "comecar"],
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
  step: "e1f324156fade8c0ffb8989a9f7f6fad5d36d251ede97daf8b8a4daf325b7f75",
  sala: "eb0b8b680c69907fcb0cceb1e9d0f18fe6686f243a476c8754575a52617492e3",
};
const pic = (id: string, alt: string, w: number, h: number, sizes: string, full = 1200) =>
  html`<img src="${mediaUrl(id)}&w=640" srcset="${mediaUrl(id)}&w=640 640w, ${mediaUrl(id)} ${full}w" sizes="${sizes}" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async">`;

// Fotografia do treino personalizado (recorte centrado na pessoa)
const ptPic = (alt: string) => html`<picture><source type="image/avif" srcset="/img/promo/pt-acao.avif"><img src="/img/promo/pt-acao.webp" alt="${alt}" width="540" height="640" loading="lazy" decoding="async"></picture>`;

const ART: Record<string, string> = {
  shirt: '<path d="M23 10 8 18l5 13 7-3v26h24V28l7 3 5-13-15-8c-1.500 5-5 7-9 7s-7.500-2-9-7Z"/>',
  bag: '<path d="M8 27h48v22a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5V27Z"/><path d="M21 34v-12a11 11 0 0 1 22 0v12M8 40h48M28 37h8v6h-8z"/>',
  app: '<rect x="18" y="7" width="28" height="50" rx="6"/><path d="M28 13h8M25 41c0-9 5-15 15-16-1 11-6 16-15 16Zm0 6 8-12"/>',
};
const art = (n: string) => raw(`<svg class="p-art" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[n]}</svg>`);

const signupUrl = (ctx: Ctx) => (/^https:\/\/[^\s"<>]+$/.test(ctx.site.settings.regybox_signup_url || "") ? ctx.site.settings.regybox_signup_url : PROMO.regybox);
/** Inscrição: vai sempre direto ao formulário da Regybox. */
const join = (ctx: Ctx, label: string, cls = "") => html`<a class="p-btn ${cls}" href="${signupUrl(ctx)}" rel="noopener" data-join>${label}</a>`;
/** WhatsApp: abre a conversa com o número oficial e a mensagem da campanha. */
const talk = (ctx: Ctx, label: string, cls = "") => html`<a class="p-btn p-btn-wa ${cls}" href="${waLink(ctx.site.settings.whatsapp, PROMO.wa)}"${ext} data-wa="campanha">${waIcon()}${label}</a>`;

function countdown(ctx: Ctx) {
  const s = Math.max(0, Math.floor((Date.parse(DEADLINE) - clock(ctx)) / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return html`<div class="p-count" data-countdown="${DEADLINE}" role="timer" aria-label="Tempo que falta até ao fim da promoção">
  <div><b data-cd="d">${Math.floor(s / 86400)}</b><span>dias</span></div><div><b data-cd="h">${p(Math.floor(s / 3600) % 24)}</b><span>horas</span></div><div><b data-cd="m">${p(Math.floor(s / 60) % 60)}</b><span>minutos</span></div><div><b data-cd="s">${p(s % 60)}</b><span>segundos</span></div>
</div>`;
}

const FAQ: [string, string][] = [
  ["O que inclui a promoção?", "Pagas 25€ pela inscrição e pelo seguro. Janeiro e fevereiro não têm mensalidade e março tem 50% de desconto. Recebes também duas sessões de treino personalizado, acesso à FitGroupStudio Nutrition, uma T-shirt e um saco FitGroupStudio."],
  ["Preciso de experiência para começar?", "Não. Podes começar sem experiência e terás acompanhamento dos nossos instrutores."],
  ["Como funcionam as duas sessões de PT gratuitas?", "São duas sessões de treino personalizado incluídas na campanha, para começares com orientação profissional."],
  ["Posso visitar o estúdio antes de me inscrever?", "Sim. Fala connosco pelo WhatsApp para combinar uma visita."],
  ["Os preços vão aumentar em fevereiro?", "Sim, as mensalidades para novas inscrições aumentam a partir de 1 de fevereiro de 2027. Os sócios atuais mantêm as condições atuais."],
];

// ---------- Estrutura da página ----------
function shell(ctx: Ctx, o: { title: string; desc: string; body: Raw; open: boolean; jsonLd?: object[]; noindex?: boolean }) {
  const s = ctx.site.settings;
  // A página vive num endereço próprio, separado do site: partilhas e endereço oficial usam o domínio onde está a ser servida
  const canonical = `${ctx.url.origin}${PROMO.path}`;
  const wa = waLink(s.whatsapp, o.open ? PROMO.wa : s.whatsapp_default_msg);
  const t = tracking(ctx);
  const nav: [string, string][] = [["#oferta", "Oferta"], ["#beneficios", "Benefícios"], ["#estudio", "Sobre o estúdio"], ["#contactos", "Contactos"]];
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
  ${join(ctx, "Aproveitar promoção", "p-btn-s")}` : ""}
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
  <button class="p-btn p-btn-dark p-wide" type="submit">Quero ser contactado</button>
</form>`;
}
const success = () => html`<div class="p-ok" tabindex="-1" data-ok>${icon("check", "p-ok-ic")}<h3>Obrigado pelo teu interesse!</h3><p>Recebemos os teus dados. A equipa FitGroupStudio entrará em contacto contigo para te ajudar a dar o primeiro passo.</p></div>`;

// ---------- Página ----------
export async function promoPage(ctx: Ctx, f: Form | null = null, e: Errors = {}, status = 200) {
  if (!isOpen(ctx)) return closedPage(ctx);
  const s = ctx.site.settings;
  const [types, quotes, sched] = await Promise.all([
    all<any>(ctx.env, `SELECT t.slug, t.name, t.photo_id FROM class_types t WHERE t.active = 1 AND t.archived = 0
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
  // Nos cartões usa-se o nome da Regybox; quando o mapa de aulas usa outro, aparecem os dois
  for (const t of types) if (NAMES[t.slug]) { t.map = t.name; t.name = NAMES[t.slug]; }
  const questions = FAQ;
  // Cartões só para as modalidades com fotografia e mais aulas por semana; as outras ficam numa linha de texto
  const main = types.filter((t) => t.photo_id).slice(0, 8), more = types.filter((t) => !main.includes(t));
  const ticks = (xs: string[], cls = "") => html`<ul class="p-ticks ${cls}">${xs.map((x) => html`<li>${icon("check")}${x}</li>`)}</ul>`;

  const body = html`
<section class="p-hero" aria-labelledby="hero-t">
  <div class="p-hero-media">
    <picture><source media="(min-width: 1000px)" type="image/avif" srcset="/img/promo/hero-d.avif"><source media="(min-width: 1000px)" srcset="/img/promo/hero-d.webp"><source type="image/avif" srcset="/img/promo/hero-m.avif"><img src="/img/promo/hero-m.webp" alt="Aula real no FitGroupStudio, em Rio Maior" width="480" height="600" fetchpriority="high"></picture>
    <video muted loop playsinline preload="none" data-hero data-src="/video/montagem.mp4" data-src-m="/video/promo-hero-m.mp4" aria-hidden="true" tabindex="-1"></video>
  </div>
  <div class="p-wrap p-hero-in">
    <div class="p-hero-t"><p class="p-kick">Pequenas decisões. Grandes mudanças.</p>
      <h1 id="hero-t">2027 começa com uma decisão. A tua!</h1>
      <p class="p-lead">Começa a treinar no FitGroupStudio, em Rio Maior, e aproveita uma campanha especial de adesão.</p>
      <button type="button" class="p-pause" data-hero-toggle hidden aria-label="Pausar vídeo">${icon("pause")}</button></div>
    <div class="p-offer">
      <ul class="p-four" aria-label="A oferta de janeiro">
        <li><b>25€</b><span>Inscrição + seguro</span></li>
        <li><b>0€</b><span>Janeiro e fevereiro sem mensalidade</span></li>
        <li><b>−50%</b><span>Metade da mensalidade em março</span></li>
        <li><b>2 PT</b><span>Duas sessões de PT grátis</span></li>
      </ul>
      <div class="p-plus"><p>E ainda recebes</p><ul><li>${art("app")}App Nutrition</li><li>${art("shirt")}T-shirt</li><li>${art("bag")}Saco</li></ul></div>
    </div>
    <div class="p-hero-c"><div class="p-ctas">${join(ctx, "Quero aproveitar a promoção")}${talk(ctx, "Tenho dúvidas? Falar pelo WhatsApp")}</div>
    <p class="p-fine">Só para novas inscrições, até 31 de janeiro de 2027.</p></div>
  </div>
</section>

<section class="p-sec p-paper" id="oferta" aria-labelledby="oferta-t"><div class="p-wrap">
  <h2 id="oferta-t" class="p-title">Começas com 25€. Recebes muito mais.</h2>
  <div class="p-bento">
    <article class="c-25"><h3>Inscrição + seguro</h3><b>25€</b></article>
    <article class="c-0"><h3>Janeiro + fevereiro</h3><p>Sem mensalidade</p><b>0€</b></article>
    <article class="c-half"><h3>Março</h3><p>Metade da mensalidade</p><b>−50%</b></article>
    <article class="c-pt"><b>2</b><div><h3>sessões de PT</h3><p>Treino personalizado, totalmente gratuito.</p></div></article>
  </div>
  <div class="p-gifts"><h3>E ainda recebes</h3><ul><li>${art("app")}<span>Acesso à app exclusiva FitGroupStudio Nutrition</span></li><li>${art("shirt")}<span>T-shirt FitGroupStudio</span></li><li>${art("bag")}<span>Saco FitGroupStudio</span></li></ul></div>
</div></section>

<section class="p-pt" id="beneficios" aria-labelledby="pt-t">
  <figure>${ptPic("Sócia em treino personalizado no FitGroupStudio")}</figure>
  <div class="p-pt-t"><h2 id="pt-t">Não começas sozinho. Começas acompanhado!</h2>
    <p class="p-lead"><strong>Com a tua inscrição recebes duas sessões de treino personalizado gratuitas.</strong> É a oportunidade de conheceres melhor os teus objetivos, receberes orientação profissional e começares a treinar com acompanhamento.</p>
    ${ticks(["Duas sessões gratuitas", "Acompanhamento por um instrutor", "Orientação individual", "Apoio nos primeiros passos"])}
    ${join(ctx, "Quero as minhas 2 sessões grátis")}</div>
</section>

<section class="p-sec p-dark p-nut" id="app-nutrition" aria-labelledby="nut-t"><div class="p-wrap">
  <div class="p-nut-t"><h2 id="nut-t">Treino e alimentação. Uma abordagem mais completa.</h2>
    <p class="p-lead">Com a tua inscrição tens acesso à FitGroupStudio Nutrition, a aplicação exclusiva de acompanhamento alimentar do FitGroupStudio.</p></div>
  <figure class="p-phones"><div class="p-phone"><img src="/img/promo/app-entrada.webp" width="484" height="984" loading="lazy" decoding="async" alt="Ecrã de entrada da FitGroupStudio Nutrition: o teu plano alimentar, incluído na tua inscrição"></div><img class="p-mock" src="/img/nutricao/plano.webp" width="640" height="1258" loading="lazy" decoding="async" alt="Imagem ilustrativa do plano do dia na aplicação, com as refeições organizadas"><figcaption>Ecrã de entrada real e imagem ilustrativa do plano, com dados de exemplo.</figcaption></figure>
  <ol class="p-flow">
    <li><h3>Marcas a tua avaliação</h3><p>Fazes uma avaliação com um instrutor da equipa.</p></li>
    <li><h3>A tua avaliação fica disponível na app</h3><p>Os dados recolhidos servem de base ao planeamento alimentar.</p></li>
    <li><h3>A app personaliza o teu plano</h3><p>O planeamento alimentar é ajustado com base nos dados da avaliação.</p></li>
  </ol>
  <div class="p-nut-e"><p class="p-shout">A nossa equipa avalia. A nossa app personaliza. Tu começas a evoluir.</p>
    ${join(ctx, "Quero ter acesso à app")}
    <p class="p-fine">Os dados de saúde só são usados com o teu consentimento. A app é uma ferramenta de apoio e não substitui a consulta com um médico ou nutricionista.</p></div>
</div></section>

<section class="p-sec p-how" id="inscricao" aria-labelledby="how-t"><div class="p-wrap">
  <h2 id="how-t" class="p-title">Inscreves-te em três passos.</h2>
  <ol><li><h3>Preenche o formulário</h3><p>Abre diretamente na Regybox. Tem o teu IBAN à mão.</p></li><li><h3>Efetua o pagamento</h3><p>25€ por MB WAY, para a inscrição e o seguro, de acordo com as instruções.</p></li><li><h3>Começa a treinar</h3><p>A nossa equipa ajuda-te a escolher as primeiras aulas e acompanha-te desde o início.</p></li></ol>
  ${join(ctx, "Fazer a minha inscrição", "p-btn-l")}
</div></section>

<section class="p-sec p-paper" id="estudio" aria-labelledby="why-t"><div class="p-wrap p-why">
  <div class="p-why-t"><h2 id="why-t">Um estúdio onde não és apenas mais um número.</h2>
    <p class="p-lead">Não precisas de experiência para começar. Não precisas de estar em forma. A nossa equipa ajuda-te a dar o primeiro passo.</p></div>
  <div class="p-pics"><figure>${pic(IMG.grupo, "Sócios e instrutor do FitGroupStudio depois de uma aula", 1280, 1024, "(min-width: 1000px) 820px, 92vw", 1280)}</figure><figure>${pic(IMG.equipa, "Sócias e instrutoras junto à bandeira do FitGroupStudio", 960, 1280, "(min-width: 1000px) 400px, 46vw", 960)}</figure><figure>${pic(IMG.step, "Sócia a sorrir durante uma aula de Step", 720, 900, "(min-width: 1000px) 400px, 46vw", 720)}</figure></div>
  <ul class="p-has">${[["users", "Aulas de grupo sempre acompanhadas por instrutor"], ["target", "Treino personalizado individual e duo"], ["check", "Acompanhamento profissional"], ["chart", "Avaliações físicas"], ["leaf", "Acompanhamento alimentar"], ["heart", "Ambiente próximo e familiar"]].map(([i, t]) => html`<li>${icon(i)}${t}</li>`)}</ul>
</div></section>
${quotes.length || reviews ? html`
<section class="p-sec" id="testemunhos" aria-labelledby="test-t"><div class="p-wrap">
  <h2 id="test-t" class="p-title">Quem treina connosco.</h2>
  ${quotes.length ? html`<div class="p-quotes">${quotes.map((q) => html`<figure>${q.photo_id ? pic(q.photo_id, q.author, 96, 96, "96px", 720) : ""}<blockquote>${q.quote}</blockquote><figcaption><strong>${q.author}</strong>${q.detail ? html`<span>${q.detail}</span>` : ""}</figcaption></figure>`)}</div>` : ""}
  ${reviews ? html`<a class="p-link" href="${reviews}"${ext}>Ler avaliações no Google ${icon("arrow")}</a>` : ""}
</div></section>` : ""}

<section class="p-sec p-dark" id="modalidades" aria-labelledby="mod-t">
  <div class="p-wrap p-mods-t"><h2 id="mod-t">Encontra o treino que te motiva.</h2><p class="p-lead">Todas as aulas de grupo são acompanhadas por instrutor.</p></div>
  <ul class="p-mods" tabindex="0" aria-label="Principais modalidades">${main.map((t) => html`<li class="m-${t.slug}">${pic(t.photo_id, "", 480, 640, "(min-width: 1000px) 300px, 45vw", 720)}<div><h3>${t.name}</h3>${t.map ? html`<p>No mapa: ${t.map}</p>` : ""}</div>${CLASS_VIDEOS[t.slug] ? html`<button type="button" data-video="${videoSrc(t.slug)}" data-poster="${posterSrc(t.slug)}" data-title="Aula de ${t.name}" aria-label="Ver vídeo da aula de ${t.name}">${icon("play")}</button>` : ""}</li>`)}</ul>
  <div class="p-wrap">
    ${more.length ? html`<p class="p-also"><strong>Também temos</strong> ${more.map((t) => (t.map ? `${t.name} (${t.map})` : t.name)).join(", ").replace(/, ([^,]*)$/, " e $1")}.</p>` : ""}
    <details class="p-fold" id="horario" data-sched><summary><span>Consultar horários completos</span><i aria-hidden="true"></i></summary><div>
      <h3>Horário a partir de 4 de janeiro de 2027</h3>
      <a class="p-sched" href="/img/promo/horario-jan-2027.webp" target="_blank" data-zoom><picture><source type="image/avif" srcset="/img/promo/horario-jan-2027.avif"><img src="/img/promo/horario-jan-2027.webp" alt="Mapa semanal de aulas a partir de 4 de janeiro de 2027. O mesmo horário está em texto, por dia, a seguir à imagem." width="1254" height="1060" loading="lazy" decoding="async"></picture><span>Ampliar horário</span></a>
      <div class="p-days">${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<details><summary>${WEEKDAYS[d]}<i aria-hidden="true"></i></summary><ul>${sched.filter((x) => x.weekday === d).map((x) => html`<li><time>${x.start_time}</time>${x.name}</li>`)}</ul></details>`)}</div>
    </div></details>
  </div>
</section>

<section class="p-sec p-last" id="urgencia" aria-labelledby="last-t"><div class="p-wrap">
  <div><h2 id="last-t">Janeiro é o último mês para garantir os valores atuais!</h2>
    <p class="p-lead">A campanha é válida para novas inscrições até 31 de janeiro de 2027. <strong>A partir de 1 de fevereiro de 2027, os valores das mensalidades para novas inscrições vão aumentar.</strong></p></div>
  <div class="p-last-c">${countdown(ctx)}${join(ctx, "Garantir a minha promoção", "p-btn-dark p-btn-l")}
    <p class="p-members">${icon("heart")}<span>Os sócios atuais mantêm as suas mensalidades e condições atuais.</span></p></div>
  ${prices.length ? html`<details class="p-fold is-light"><summary><span>Comparar os valores antes e depois de 1 de fevereiro</span><i aria-hidden="true"></i></summary><div class="p-prices"><table>
    <caption>Mensalidades para novas inscrições</caption>
    <thead><tr><th scope="col">Plano</th><th scope="col">Se te inscreveres até 31 de janeiro</th><th scope="col">A partir de 1 de fevereiro</th><th scope="col">Aumento</th></tr></thead>
    <tbody>${prices.map((p) => html`<tr><th scope="row">${p.name}</th><td class="is-now" data-l="Até 31 jan.">${euro(p.current)}<small>/mês</small></td><td data-l="Desde 1 fev.">${euro(p.future)}<small>/mês</small></td><td data-l="Aumento">+${euro(p.diff)}<small>/mês</small></td></tr>`)}</tbody></table></div></details>` : ""}
</div></section>

<section class="p-sec p-paper" id="whatsapp" aria-labelledby="ask-t"><div class="p-wrap p-help">
  <div class="p-ask"><h2 id="ask-t">Tens dúvidas? Estamos aqui para te ajudar.</h2><p>Escolhe o assunto que pretendes esclarecer e fala diretamente com a nossa equipa.</p>
    <ul>${WA_QS.map(([k, ic, t, m]) => html`<li><a href="${waLink(s.whatsapp, m)}"${ext} data-wa="${k}">${icon(ic)}<span>${t}</span>${icon("arrow", "ic p-go")}</a></li>`)}</ul>
    <a class="p-btn p-btn-wa" href="${waLink(s.whatsapp, WA_DIRECT)}"${ext} data-wa="direto">${waIcon()}Prefiro falar diretamente</a></div>
  <div class="p-help-r"><div class="p-faq" id="perguntas"><h3>Perguntas frequentes</h3>${questions.map(([q, a]) => html`<details name="faq"><summary>${q}<i aria-hidden="true"></i></summary><p>${a}</p></details>`)}</div>
    <details class="p-card" id="contacto" data-form-box${sent || f ? raw(" open") : ""}><summary><span><b>Preferes que te liguemos?</b>Deixa o teu contacto ou pede uma aula experimental.</span><i aria-hidden="true"></i></summary><div data-form-in>${sent ? success() : leadForm(ctx, f, e)}</div></details>
    ${sent ? "" : html`<template data-ok-tpl>${success()}</template>`}</div>
</div></section>

<section class="p-sec p-loc-s" id="contactos" aria-labelledby="loc-t"><div class="p-wrap p-loc">
  <div><h2 id="loc-t">FitGroupStudio, Rio Maior.</h2>
    <address>Pavilhão Multiusos de Rio Maior, Sala 31<br>${s.address_line}<br>${s.postal_code} ${s.city}</address>
    <p class="p-park">${icon("car")}Estacionamento à porta</p>
    <a class="p-btn p-btn-dark" href="https://www.google.com/maps/dir/?api=1&destination=${geo}"${ext}>${icon("pin")}Como chegar</a></div>
  <div class="p-map" data-map="https://www.google.com/maps?q=${geo}&z=16&output=embed">${pic(IMG.sala, "Sala de treino do FitGroupStudio", 960, 1280, "(min-width: 1000px) 700px, 100vw", 960)}<div><button type="button" class="p-btn p-btn-s" data-map-load>Mostrar mapa</button><p>O mapa é da Google e só carrega se o pedires.</p></div></div>
</div></section>`;

  return page(shell(ctx, {
    title: "Promoção de janeiro 2027 | Estúdio de treino em Rio Maior | FitGroupStudio",
    desc: "Aulas de grupo e treino personalizado em Rio Maior. Inscrição e seguro por 25€, janeiro e fevereiro sem mensalidade, março a 50%, 2 sessões de PT e app exclusiva.",
    open: true, body,
    jsonLd: [
      { "@context": "https://schema.org", "@type": "Offer", "@id": `${ctx.url.origin}${PROMO.path}#oferta`, name: "Campanha de janeiro de 2027 para novas inscrições", url: `${ctx.url.origin}${PROMO.path}`, price: "25.00", priceCurrency: "EUR", priceValidUntil: "2027-01-31", availabilityEnds: DEADLINE, description: "Inscrição e seguro por 25€, com janeiro e fevereiro sem mensalidade e março com 50% de desconto.", eligibleCustomerType: "Novas inscrições", offeredBy: { "@id": `${ctx.base}/#estudio` } },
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
  await run(ctx.env, "INSERT OR IGNORE INTO campaigns (name, code, description, starts_on, ends_on, active) VALUES (?, ?, ?, '2027-01-01', '2027-01-31', 1)", PROMO.name, PROMO.code, "Pedidos da página /promocao-janeiro");
  const camp = await first<any>(ctx.env, "SELECT id FROM campaigns WHERE code = ?", PROMO.code);
  const attr = await attribution(ctx, f);
  attr.source_page = PROMO.path;
  attr.campaign_id = camp?.id ?? attr.campaign_id;

  const message = [`[${PROMO.name}] Objetivo: ${goal[0]}.`, trial ? "Quer marcar aula experimental." : "", own ? `Mensagem: ${own}` : ""].filter(Boolean).join(" ");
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
  await mailLead(ctx, `Novo pedido da promoção de janeiro${trial ? " (aula experimental)" : ""}`, c, [["Objetivo", goal[0]], ["Aula experimental", trial ? "Sim" : "Não"], ["Mensagem", own]], `/admin/leads/${id}`);
  return done(!dup, trial);
}
