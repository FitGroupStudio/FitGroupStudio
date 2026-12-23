// Landing page da campanha de janeiro de 2027 (/promocao-janeiro).
// Página autónoma (cabeçalho, CSS e JS próprios), ligada aos mesmos dados do site: definições, modalidades,
// testemunhos, WhatsApp e CRM (tabela leads, recolhida pelo CRM central fgs-ai).
import { AUTO, inHours, taskStmt } from "../lib/automation";
import { all, first, run } from "../lib/db";
import { guardPublicForm, notifyAdmin } from "../lib/guard";
import { html, raw, Raw } from "../lib/html";
import { planPrice } from "../lib/pricing";
import { euro, Form, HttpError, json, lisbonLocalToIso, lisbonParts, page, readForm, redirect, str, WEEKDAYS } from "../lib/util";
import { attribution, consentBlock, recordConsents, upsertLead, validateContact } from "./forms";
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
  ["promocao", "calendar", "Como funciona a promoção de janeiro?", "Olá! Gostaria de saber como funciona a promoção de janeiro. Podem explicar-me as condições de inscrição, os dois meses de oferta e o desconto de março?"],
  ["aulas", "users", "Que aulas têm disponíveis?", "Olá! Gostaria de conhecer as modalidades disponíveis no FitGroupStudio e saber quais as aulas que posso frequentar."],
  ["pt", "target", "Como posso aproveitar os treinos de PT?", "Olá! Gostaria de saber mais informações sobre as duas sessões de treino personalizado gratuitas incluídas na promoção e como posso usufruir delas."],
  ["app", "leaf", "Como funciona a app de planeamento alimentar?", "Olá! Gostaria de saber mais sobre a aplicação exclusiva FitGroupStudio Nutrition, como funciona a avaliação com o instrutor e como é personalizado o meu plano alimentar."],
  ["visita", "pin", "Posso visitar o estúdio pessoalmente?", "Olá! Gostaria de obter mais informações sobre o FitGroupStudio e saber se posso visitar o estúdio pessoalmente para conhecer as instalações e falar com a equipa."],
];
const WA_DIRECT = "Olá! Gostaria de falar com a equipa FitGroupStudio sobre a campanha de janeiro.";
const WA_ASSESS = "Olá! Gostaria de marcar uma avaliação com um instrutor para personalizar o meu planeamento alimentar na FitGroupStudio Nutrition.";
// Nomes das aulas tal como aparecem na Regybox, onde os sócios as reservam
const NAMES: Record<string, string> = { "abs-bracos": "Core & Arms", gluteo: "Full Booty", "gluteo-abs": "Booty & Abs", bracos: "Upper Crush" };
const V = "4"; // versão do CSS/JS (mudar ao alterar os ficheiros)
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
  bola: "8b1a0da6e4ee46c93e860bbfca62301525d4833abc3377d500a63312cefcdffd",
  step: "e1f324156fade8c0ffb8989a9f7f6fad5d36d251ede97daf8b8a4daf325b7f75",
  zumba: "80b09809b3ddfa06c71dc7370c9483a2f44f8d579c68e9ec957a458bdfac8d04",
  neon: "fc8a46fb4ad82c5aa3346921ed7ee32f2ef5aea11d659b4126dd5462222034fb",
  sala: "eb0b8b680c69907fcb0cceb1e9d0f18fe6686f243a476c8754575a52617492e3",
};
const pic = (id: string, alt: string, w: number, h: number, sizes: string, full = 1200) =>
  html`<img src="${mediaUrl(id)}&w=640" srcset="${mediaUrl(id)}&w=640 640w, ${mediaUrl(id)} ${full}w" sizes="${sizes}" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async">`;

// Fotografias do treino personalizado (ficheiros em /img/promo)
const PT_PICS = { sala: ["pt-sala", 960, 1280], treino: ["pt-treino", 723, 1280] } as const;
const ptPic = (k: keyof typeof PT_PICS, alt: string, sizes: string) => {
  const [n, w, h] = PT_PICS[k];
  const set = (e: string) => `/img/promo/${n}-640.${e} 640w, /img/promo/${n}.${e} ${w}w`;
  return html`<picture><source type="image/avif" srcset="${set("avif")}" sizes="${sizes}"><img src="/img/promo/${n}-640.webp" srcset="${set("webp")}" sizes="${sizes}" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async"></picture>`;
};

const ART: Record<string, string> = {
  shirt: '<path d="M23 10 8 18l5 13 7-3v26h24V28l7 3 5-13-15-8c-1.500 5-5 7-9 7s-7.500-2-9-7Z"/>',
  bag: '<path d="M8 27h48v22a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5V27Z"/><path d="M21 34v-12a11 11 0 0 1 22 0v12M8 40h48M28 37h8v6h-8z"/>',
  dumbbell: '<path d="M22 32h20M16 20v24M10 25v14M48 20v24M54 25v14M22 24v16M42 24v16"/>',
  gift: '<path d="M9 24h46v10H9zM13 34h38v20H13zM32 24v30M32 24c-5 0-13-2-13-8 0-7 11-6 13 8Zm0 0c5 0 13-2 13-8 0-7-11-6-13 8Z"/>',
  half: '<circle cx="32" cy="32" r="22"/><path d="M32 10a22 22 0 0 1 0 44Z" fill="currentColor"/>',
  app: '<rect x="18" y="7" width="28" height="50" rx="6"/><path d="M28 13h8M25 41c0-9 5-15 15-16-1 11-6 16-15 16Zm0 6 8-12"/>',
};
const art = (n: string) => raw(`<svg class="p-art" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[n]}</svg>`);

const signupUrl = (ctx: Ctx) => (/^https:\/\/[^\s"<>]+$/.test(ctx.site.settings.regybox_signup_url || "") ? ctx.site.settings.regybox_signup_url : PROMO.regybox);
/** Inscrição: vai sempre direto ao formulário da Regybox. */
const join = (ctx: Ctx, label: string, cls = "") => html`<a class="p-btn ${cls}" href="${signupUrl(ctx)}" rel="noopener" data-join>${label}</a>`;
/** WhatsApp: abre o menu de perguntas; sem JavaScript abre logo a conversa. */
const talk = (ctx: Ctx, label = "Falar pelo WhatsApp", cls = "") => html`<a class="p-btn p-btn-wa ${cls}" href="${waLink(ctx.site.settings.whatsapp, PROMO.wa)}"${ext} data-wa-open>${waIcon()}${label}</a>`;
/** WhatsApp direto, com a mensagem de uma pergunta. */
const ask = (ctx: Ctx, q: string, label: string, cls = "") => html`<a class="p-btn p-btn-wa ${cls}" href="${waLink(ctx.site.settings.whatsapp, WA_QS.find((x) => x[0] === q)?.[3] || WA_ASSESS)}"${ext} data-wa="${q}">${waIcon()}${label}</a>`;
const pair = (ctx: Ctx, label = "Aproveitar promoção", wa = "Falar pelo WhatsApp") => html`<div class="p-ctas">${join(ctx, label)}${talk(ctx, wa)}</div>`;

const waMenu = (ctx: Ctx, id: string) => html`<div class="p-ask"><h2 id="${id}">Como te podemos ajudar?</h2><p>Escolhe uma das opções e fala diretamente connosco.</p>
  <ul>${WA_QS.map(([k, ic, t, m]) => html`<li><a href="${waLink(ctx.site.settings.whatsapp, m)}"${ext} data-wa="${k}">${icon(ic)}<span>${t}</span>${icon("arrow", "ic p-go")}</a></li>`)}</ul>
  <a class="p-btn p-btn-wa" href="${waLink(ctx.site.settings.whatsapp, WA_DIRECT)}"${ext} data-wa="direto">${waIcon()}Prefiro falar diretamente</a></div>`;

/** Assinatura visual: os 25€ e, logo ao lado, o que se paga em cada mês. Março está literalmente meio cheio. */
const line = (cls = "") => html`<div class="p-line ${cls}">
  <p class="l-25"><b>25€</b><span>Inscrição + seguro</span></p>
  <ul aria-label="Mensalidades"><li><span>Janeiro<small>sem mensalidade</small></span><b>0€</b></li><li><span>Fevereiro<small>sem mensalidade</small></span><b>0€</b></li><li class="is-half"><span>Março<small>metade do valor</small></span><b>−50%</b></li></ul>
</div>`;
const gifts = () => html`<ul class="p-gifts"><li>${art("dumbbell")}<b>2 sessões de PT grátis</b></li><li>${art("app")}<b>App exclusiva</b></li><li>${art("shirt")}<b>T-shirt</b></li><li>${art("bag")}<b>Saco de treino</b></li></ul>`;
const phone = (cls = "") => html`<div class="p-phone ${cls}"><img src="/img/promo/app-entrada.webp" width="484" height="984" loading="lazy" decoding="async" alt="Ecrã de entrada da aplicação FitGroupStudio Nutrition: o teu plano alimentar, incluído na tua inscrição"></div>`;

function countdown(ctx: Ctx) {
  const s = Math.max(0, Math.floor((Date.parse(DEADLINE) - clock(ctx)) / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return html`<div class="p-count" data-countdown="${DEADLINE}" role="timer" aria-label="Tempo que falta até ao fim da promoção">
  <div><b data-cd="d">${Math.floor(s / 86400)}</b><span>dias</span></div><div><b data-cd="h">${p(Math.floor(s / 3600) % 24)}</b><span>horas</span></div><div><b data-cd="m">${p(Math.floor(s / 60) % 60)}</b><span>minutos</span></div><div><b data-cd="s">${p(s % 60)}</b><span>segundos</span></div>
</div>`;
}

const faq = (names: string[]): [string, string][] => [
  ["Quanto custa a inscrição?", "A inscrição e o seguro custam 25€."],
  ["O que inclui a promoção?", "Janeiro e fevereiro sem mensalidade, março com 50% de desconto, duas sessões de treino personalizado grátis, acesso à FitGroupStudio Nutrition, T-shirt e saco FitGroupStudio."],
  ["Preciso de experiência para começar?", "Não. Podes começar sem experiência e terás acompanhamento dos nossos instrutores."],
  ["As aulas são acompanhadas?", "Sim. As aulas de grupo são acompanhadas por instrutores."],
  ["Que modalidades existem?", `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}.`],
  ["Como funcionam as duas sessões de PT gratuitas?", "São duas sessões de treino personalizado incluídas na campanha, para começares com orientação profissional."],
  ["Como funciona a FitGroupStudio Nutrition?", "Marcas uma avaliação com um instrutor, os dados ficam disponíveis na app e a aplicação ajusta o planeamento alimentar com base nessa avaliação."],
  ["Posso visitar o estúdio?", "Sim. Podes contactar a nossa equipa para combinar uma visita."],
  ["Onde fica o FitGroupStudio?", "Pavilhão Multiusos de Rio Maior, Sala 31, com estacionamento à porta."],
  ["Os preços vão aumentar em fevereiro?", "Sim, os preços das mensalidades para novas inscrições serão atualizados a partir de fevereiro de 2027. Os atuais sócios mantêm as condições atuais."],
];

// ---------- Estrutura da página ----------
function shell(ctx: Ctx, o: { title: string; desc: string; body: Raw; open: boolean; jsonLd?: object[]; noindex?: boolean }) {
  const s = ctx.site.settings;
  const canonical = `${ctx.base}${PROMO.path}`;
  const wa = waLink(s.whatsapp, o.open ? PROMO.wa : s.whatsapp_default_msg);
  const t = tracking(ctx);
  const nav: [string, string][] = [["#oferta", "A oferta"], ["#sessoes-pt", "PT grátis"], ["#app-nutrition", "App Nutrition"], ["#modalidades", "Aulas"], ["#horario", "Horário"], ["#perguntas", "Perguntas"], ["#contactos", "Localização"]];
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
<meta property="og:image" content="${ctx.base}/img/promo/og.jpg?v=${V}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Campanha de janeiro de 2027 do FitGroupStudio, em Rio Maior">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#070707">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" sizes="64x64"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>
${o.open ? raw('<link rel="preload" as="image" type="image/avif" media="(min-width: 800px)" href="/img/promo/hero.avif" fetchpriority="high"><link rel="preload" as="image" type="image/avif" media="(max-width: 799px)" href="/img/promo/hero-m.avif" fetchpriority="high">') : ""}
<link rel="stylesheet" href="/css/promo.css?v=${V}">
<script type="application/ld+json">${raw(JSON.stringify([gymJsonLd(ctx), ...(o.jsonLd || [])]).replace(/</g, "\\u003c"))}</script>
</head>
<body${t.any ? html` data-pixel="${t.pixel}" data-ga="${t.ga}"` : ""}>
<a class="p-skip" href="#conteudo">Saltar para o conteúdo</a>
<header class="p-header"><div class="p-wrap">
  <a class="p-logo" href="/" aria-label="FitGroupStudio, página inicial">${logo}</a>
  ${o.open ? html`<nav aria-label="Secções da página"><details class="p-menu"><summary aria-label="Menu"><i></i><i></i></summary><ul>${nav.map(([h, l]) => html`<li><a href="${h}">${l}</a></li>`)}</ul></details></nav>
  ${join(ctx, "Aproveitar promoção", "p-btn-s")}` : ""}
</div></header>
<main id="conteudo">${o.body}</main>
<footer class="p-footer"><div class="p-wrap">
  <div class="p-foot-top">${logo}<ul><li><a href="/">fitgroupstudio.pt</a></li>${s.instagram ? html`<li><a href="${s.instagram}"${ext}>Instagram</a></li>` : ""}${s.facebook ? html`<li><a href="${s.facebook}"${ext}>Facebook</a></li>` : ""}${s.mobile ? html`<li><a href="tel:+351${s.mobile.replace(/\D/g, "")}">${s.mobile}</a></li>` : ""}</ul></div>
  <ul class="p-legal"><li>© ${lisbonParts().day.slice(0, 4)} FitGroupStudio, Rio Maior</li><li><a href="/privacidade">Privacidade</a></li><li><a href="/cookies">Cookies</a></li><li><a href="/tratamento-de-dados">Tratamento de dados</a></li><li><a href="/termos">Termos</a></li><li><a href="https://www.livroreclamacoes.pt"${ext}>Livro de Reclamações</a></li>${t.any ? html`<li><button type="button" data-consent-open>Preferências de cookies</button></li>` : ""}</ul>
</div></footer>
<aside aria-label="Contacto rápido"><a class="p-wa" href="${wa}"${ext}${o.open ? raw(" data-wa-open") : ""} aria-label="Falar connosco pelo WhatsApp">${waIcon()}</a></aside>
${o.open ? html`<aside class="p-bar" data-bar aria-label="Inscrição e contacto">${join(ctx, "Aproveitar promoção", "p-btn-s")}${talk(ctx, "WhatsApp", "p-btn-s")}</aside>
<dialog class="p-dlg" id="wa-menu" aria-labelledby="wa-menu-t"><button type="button" data-wa-close aria-label="Fechar">${icon("x")}</button>${waMenu(ctx, "wa-menu-t")}</dialog>` : ""}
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
  // Nos cartões usa-se o nome da Regybox; quando o mapa de aulas usa outro, aparecem os dois
  for (const t of types) if (NAMES[t.slug]) { t.map = t.name; t.name = NAMES[t.slug]; }
  const questions = faq(types.map((t) => (t.map ? `${t.name} (${t.map})` : t.name)));
  const ticks = (xs: string[], cls = "") => html`<ul class="p-ticks ${cls}">${xs.map((x) => html`<li>${icon("check")}${x}</li>`)}</ul>`;

  const body = html`
<section class="p-hero" aria-labelledby="hero-t">
  <div class="p-hero-media">
    <picture><source media="(min-width: 800px)" type="image/avif" srcset="/img/promo/hero.avif"><source media="(min-width: 800px)" srcset="/img/promo/hero.webp"><source type="image/avif" srcset="/img/promo/hero-m.avif"><img src="/img/promo/hero-m.webp" alt="Aulas reais no FitGroupStudio, em Rio Maior" width="480" height="600" fetchpriority="high"></picture>
    <video muted loop playsinline preload="none" data-hero data-src="/video/promo-hero.mp4?v=${V}" data-src-m="/video/promo-hero-m.mp4?v=${V}" aria-hidden="true" tabindex="-1"></video>
    <button type="button" class="p-pause" data-hero-toggle hidden aria-label="Pausar vídeo">${icon("pause")}</button>
  </div>
  <div class="p-wrap p-hero-in">
    <div class="p-hero-t"><h1 id="hero-t">2027 começa com uma decisão. A tua!</h1>
    <p class="p-lead">Este ano, coloca a tua saúde em primeiro lugar. Treina acompanhado, encontra a tua motivação e começa a alcançar os teus objetivos.</p></div>
    <div class="p-offer">${line()}${gifts()}</div>
    ${pair(ctx, "Quero aproveitar a promoção")}
    <p class="p-fine">Campanha para novas inscrições até 31 de janeiro de 2027.</p>
  </div>
</section>

<section class="p-sec p-paper" id="oferta" aria-labelledby="oferta-t"><div class="p-wrap">
  <h2 id="oferta-t" class="p-title">25€ para começares. Muito mais para ganhares.</h2>
  <div class="p-line is-wide">
    <article class="l-25"><div><h3>Inscrição + seguro</h3><p>25€ é tudo o que pagas para começar.</p></div><b aria-hidden="true">25€</b></article>
    <article class="l-free"><div><h3>Janeiro + fevereiro</h3><p>Sem mensalidade nos dois primeiros meses.</p></div><b aria-hidden="true">0€</b></article>
    <article class="l-half"><div><h3>Março</h3><p>50% de desconto: pagas metade da mensalidade.</p></div><b aria-hidden="true">−50%</b></article>
  </div>
  <div class="p-prem">
    <article class="b-pt">${ptPic("sala", "Sala de treino personalizado do FitGroupStudio", "(min-width: 1000px) 600px, 92vw")}<div>
      <h3>2 sessões de PT totalmente grátis!</h3>
      <p><strong>Não vais começar sozinho!</strong> Com a tua inscrição recebes duas sessões de treino personalizado totalmente gratuitas para conheceres melhor o teu corpo, os teus objetivos e a forma como podemos ajudar-te a evoluir.</p>
      ${ticks(["Duas sessões incluídas", "Acompanhamento por um instrutor", "Orientação individual", "Apoio no início do percurso"], "is-2")}
      <div class="p-ctas">${join(ctx, "Quero as minhas 2 sessões grátis")}<a class="p-more" href="${waLink(s.whatsapp, WA_QS[2][3])}"${ext} data-wa="pt">Tenho dúvidas sobre as sessões</a></div></div></article>
    <article class="b-app"><div>
      <h3>A tua alimentação também conta!</h3>
      <p>Porque os teus objetivos não dependem apenas do treino, os novos sócios têm também acesso à <strong>FitGroupStudio Nutrition</strong>, a nossa aplicação exclusiva de planeamento alimentar.</p>
      ${ticks(["Exclusiva para sócios", "Planeamento alimentar personalizado", "Avaliação feita com um instrutor", "Dados da avaliação na aplicação", "Ajuste automático do plano", "Refeições organizadas", "Apoio a criar hábitos saudáveis"], "is-2")}
      <div class="p-ctas">${ask(ctx, "app", "Quero acesso à app exclusiva")}<a class="p-more" href="${signupUrl(ctx)}" rel="noopener" data-join>Aderir já à campanha</a></div></div>${phone()}</article>
  </div>
  <article class="p-extra"><span>${art("shirt")}${art("bag")}</span><div><h3>T-shirt + saco FitGroupStudio</h3><p>Os artigos oficiais da marca, para começares equipado.</p></div></article>
  ${pair(ctx, "Quero garantir a minha promoção")}
  <div class="p-how"><h3>Inscreves-te em três passos</h3><ol><li><b>Preenches o formulário</b><span>Abre na Regybox, a plataforma do estúdio. Tem o teu IBAN à mão.</span></li><li><b>Pagas os 25€</b><span>Por MB Way, para a inscrição e o seguro.</span></li><li><b>Começas a treinar</b><span>A equipa ajuda-te a escolher as primeiras aulas.</span></li></ol></div>
</div></section>

<section class="p-last" aria-labelledby="last-t"><div class="p-wrap">
  <h2 id="last-t">Janeiro é a tua última oportunidade para garantir os preços atuais!</h2>
  <div class="p-last-t"><p><strong>Se estás a pensar começar a treinar, este é o momento certo.</strong></p><p>Janeiro será o último mês em que poderás inscrever-te com os valores atuais das mensalidades. <strong>A partir de 1 de fevereiro de 2027, os preços para as novas inscrições vão aumentar.</strong></p><p>Aproveita a campanha de janeiro, garante as condições atuais e começa o ano a cuidar de ti.</p></div>
  <div class="p-last-c">${countdown(ctx)}<p class="p-stamp">Inscrições com os valores atuais até 31 de janeiro de 2027.</p></div>
  ${prices.length ? html`<div class="p-prices"><table>
    <caption>Mensalidades para novas inscrições</caption>
    <thead><tr><th scope="col">Plano</th><th scope="col">Se te inscreveres até 31 de janeiro</th><th scope="col">A partir de 1 de fevereiro</th><th scope="col">Aumento</th></tr></thead>
    <tbody>${prices.map((p) => html`<tr><th scope="row">${p.name}</th><td class="is-now" data-l="Até 31 jan.">${euro(p.current)}<small>/mês</small></td><td data-l="Desde 1 fev.">${euro(p.future)}<small>/mês</small></td><td data-l="Aumento">+${euro(p.diff)}<small>/mês</small></td></tr>`)}</tbody></table>
    ${pair(ctx, "Quero garantir o preço atual")}</div>` : ""}
  <p class="p-members">${icon("heart")}<span>Campanha exclusiva para novas inscrições. <strong>Os atuais sócios mantêm as suas mensalidades e condições atuais.</strong></span></p>
</div></section>

<section class="p-sec" id="sessoes-pt" aria-labelledby="pt-t"><div class="p-wrap p-split">
  <figure class="p-photo">${ptPic("treino", "Treino personalizado no FitGroupStudio", "(min-width: 1000px) 560px, 92vw")}<figcaption><b>2</b> sessões grátis com a tua inscrição</figcaption></figure>
  <div><h2 id="pt-t">Não começas sozinho. Começas acompanhado!</h2>
    <p class="p-lead">Com a tua inscrição recebes duas sessões de treino personalizado gratuitas.</p>
    ${ticks(["Conheces melhor os teus objetivos", "Recebes orientação profissional", "Inicias o treino com acompanhamento", "Tens ajuda para começar de forma adequada"], "is-big")}
    <div class="p-ctas">${join(ctx, "Quero aproveitar as minhas sessões")}${ask(ctx, "pt", "Falar com um instrutor")}</div></div>
</div></section>

<section class="p-sec p-dark p-nut" id="app-nutrition" aria-labelledby="nut-t"><div class="p-wrap">
  <h2 id="nut-t" class="p-title">Treino e alimentação. Uma abordagem mais completa.</h2>
  <div class="p-nut-grid">
    ${phone("is-lg")}
    <div><p class="p-tag">FitGroupStudio Nutrition: acesso exclusivo para sócios</p>
    <ol class="p-flow">
      <li><h3>Marca a tua avaliação</h3><p>Marca uma avaliação com um dos nossos instrutores para recolher os dados necessários à personalização do teu planeamento alimentar.</p>${ask(ctx, "avaliacao", "Quero marcar a minha avaliação", "p-btn-s")}</li>
      <li><h3>A tua avaliação fica disponível na app</h3><p>Depois da avaliação, os dados ficam disponíveis na FitGroupStudio Nutrition e servem de base para personalizar o teu planeamento alimentar.</p></li>
      <li><h3>A app ajusta o teu plano</h3><p>Com base nos dados da avaliação, a aplicação ajusta automaticamente o plano alimentar às tuas características e objetivos.</p></li>
    </ol></div>
  </div>
  <p class="p-shout">A nossa equipa avalia. A nossa app personaliza. Tu começas a evoluir.</p>
  ${ticks(["Planeamento alimentar personalizado", "Ajuste automático com base na avaliação", "Organização das refeições", "Apoio aos objetivos", "Hábitos alimentares saudáveis"], "is-row")}
  ${pair(ctx)}
  <p class="p-fine">Os dados de saúde só são usados com o teu consentimento. A aplicação é uma ferramenta de apoio e não substitui a consulta com um médico ou nutricionista.</p>
</div></section>

<section class="p-sec p-paper" id="conceito" aria-labelledby="conceito-t"><div class="p-wrap">
  <div class="p-concept"><h2 id="conceito-t">Esquece os ginásios tradicionais. Treina de forma diferente.</h2>
    <div class="p-copy"><p>No FitGroupStudio encontras um conceito diferente. Um estúdio onde treinas acompanhado, com aulas dinâmicas, instrutores presentes e um ambiente onde todos são bem-vindos.</p><p>Não precisas de experiência nem de estar em forma para começar.</p><p>A nossa equipa ajuda-te a dar os primeiros passos e a construir uma rotina de exercício adequada aos teus objetivos.</p></div></div>
  <figure class="p-wide-photo">${pic(IMG.grupo, "Sócios e instrutores do FitGroupStudio depois de uma aula", 1280, 1024, "(min-width: 1000px) 1240px, 100vw", 1280)}</figure>
  <ul class="p-has">${[["users", "Aulas de grupo"], ["target", "Treino personalizado"], ["check", "Acompanhamento profissional"], ["chart", "Avaliações físicas"], ["leaf", "Acompanhamento alimentar"], ["heart", "Ambiente familiar"]].map(([i, t]) => html`<li>${icon(i)}${t}</li>`)}</ul>
</div></section>

<section class="p-sec p-dark" id="modalidades" aria-labelledby="mod-t"><div class="p-wrap"><h2 id="mod-t" class="p-title">Encontra o treino que te motiva.</h2></div>
<ul class="p-mods" tabindex="0" aria-label="Modalidades do FitGroupStudio">${types.map((t) => html`<li class="m-${t.slug}${t.photo_id ? "" : " is-type"}">${t.photo_id ? pic(t.photo_id, "", 480, 640, "(min-width: 1000px) 200px, 45vw", 720) : ""}<div><h3>${t.name}</h3>${t.map ? html`<p class="p-map-name">No mapa: ${t.map}</p>` : ""}<p>${t.summary}</p></div>${CLASS_VIDEOS[t.slug] ? html`<button type="button" data-video="${videoSrc(t.slug)}" data-poster="${posterSrc(t.slug)}" data-title="Aula de ${t.name}" aria-label="Ver vídeo da aula de ${t.name}">${icon("play")}</button>` : ""}</li>`)}</ul>
<div class="p-wrap"><div class="p-ctas">${join(ctx, "Aproveitar promoção")}${ask(ctx, "aulas", "Quero conhecer as aulas")}</div></div></section>

<section class="p-sec p-paper" id="horario" aria-labelledby="hor-t"><div class="p-wrap">
  <h2 id="hor-t" class="p-title">O nosso horário a partir de 4 de janeiro de 2027.</h2>
  <a class="p-sched" href="/img/promo/horario-jan-2027.webp" target="_blank" data-zoom><picture><source type="image/avif" srcset="/img/promo/horario-jan-2027.avif"><img src="/img/promo/horario-jan-2027.webp" alt="Mapa semanal de aulas do FitGroupStudio a partir de 4 de janeiro de 2027. O mesmo horário está em texto, por dia, a seguir à imagem." width="1254" height="1060" loading="lazy" decoding="async"></picture><span>Ampliar horário</span></a>
  <div class="p-days">${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<details><summary>${WEEKDAYS[d]}<i aria-hidden="true"></i></summary><ul>${sched.filter((x) => x.weekday === d).map((x) => html`<li><time>${x.start_time}</time>${x.name}</li>`)}</ul></details>`)}</div>
  ${pair(ctx)}
</div></section>

<section class="p-sec" id="treino-personalizado" aria-labelledby="types-t"><div class="p-wrap">
  <h2 id="types-t" class="p-title">Acompanhamento à medida dos teus objetivos.</h2>
  <div class="p-types">
    <article>${ptPic("treino", "Treino personalizado no FitGroupStudio", "(min-width: 800px) 600px, 92vw")}<div><h3>PT Individual</h3><p>Treino individual, com acompanhamento exclusivo de um instrutor.</p></div></article>
    <article>${ptPic("sala", "Sala de treino personalizado do FitGroupStudio", "(min-width: 800px) 600px, 92vw")}<div><h3>PT Duo</h3><p>Treino personalizado para duas pessoas, acompanhado por um instrutor.</p></div></article>
  </div>
  <p class="p-note"><strong>Na campanha de janeiro tens 2 sessões de treino personalizado grátis.</strong> ${join(ctx, "Aproveitar promoção", "p-btn-dark p-btn-s")}</p>
</div></section>

<section class="p-sec p-paper" id="para-quem" aria-labelledby="quem-t"><div class="p-wrap p-split is-flip">
  <figure class="p-photo">${pic(IMG.step, "Sócia a sorrir durante uma aula de Step", 720, 900, "(min-width: 1000px) 560px, 92vw", 720)}</figure>
  <div><h2 id="quem-t">Não importa onde estás. Importa onde queres chegar.</h2>
  <p class="p-lead">O FitGroupStudio é para pessoas que:</p>
  <ul class="p-who">${["querem perder peso", "querem tonificar o corpo", "têm uma vida sedentária", "querem melhorar a saúde", "nunca treinaram", "procuram motivação", "querem melhorar a postura e a mobilidade"].map((x) => html`<li>${x}</li>`)}</ul>
  <p class="p-who-end">Não precisas de ser atleta. Não precisas de estar em forma. Só precisas de começar.</p></div>
</div></section>

<section class="p-sec" id="testemunhos" aria-labelledby="test-t"><div class="p-wrap">
  <h2 id="test-t" class="p-title">Pessoas reais. Experiências reais.</h2>
  ${quotes.length ? html`<div class="p-quotes">${quotes.map((q) => html`<figure>${q.photo_id ? pic(q.photo_id, q.author, 96, 96, "96px", 720) : ""}<blockquote>${q.quote}</blockquote><figcaption><strong>${q.author}</strong>${q.detail ? html`<span>${q.detail}</span>` : ""}</figcaption></figure>`)}</div>` : ""}
  <div class="p-people"><figure>${pic(IMG.equipa, "Grupo de sócias e instrutoras junto à bandeira do FitGroupStudio", 960, 1280, "(min-width: 800px) 500px, 92vw", 960)}</figure><figure>${pic(IMG.zumba, "Aula de dança no estúdio com luzes coloridas", 720, 900, "(min-width: 800px) 360px, 46vw", 720)}</figure><figure>${pic(IMG.bola, "Grupo de sócios com bolas depois do treino", 960, 1280, "(min-width: 800px) 360px, 46vw", 960)}</figure></div>
  <p class="p-social">${reviews ? html`<a class="p-link" href="${reviews}"${ext}>Ler avaliações no Google ${icon("arrow")}</a>` : ""}${s.instagram ? html`<a class="p-link" href="${s.instagram}"${ext}>Ver o dia a dia no Instagram ${icon("arrow")}</a>` : ""}</p>
  ${pair(ctx)}
</div></section>

<section class="p-urg" id="urgencia" aria-labelledby="urg-t">${pic(IMG.neon, "", 725, 1280, "100vw", 725)}<div class="p-wrap">
  <h2 id="urg-t">Não deixes passar a oportunidade de janeiro!</h2>
  ${countdown(ctx)}
  <ul class="p-recap"><li><b>25€</b>inscrição e seguro</li><li><b>0€</b>em janeiro e fevereiro</li><li><b>−50%</b>em março</li><li><b>Último mês</b>com os preços atuais</li></ul>
  ${pair(ctx, "Quero aproveitar antes do aumento")}
</div></section>

<section class="p-sec p-paper" id="whatsapp" aria-labelledby="ask-t"><div class="p-wrap p-help">
  ${waMenu(ctx, "ask-t")}
  <div id="contacto" class="p-card" data-form-box>${sent ? success() : html`<h2>Preferes que te liguemos?</h2><p class="p-form-i">Deixa o teu contacto e a nossa equipa fala contigo. Também podes pedir uma aula experimental.</p>${leadForm(ctx, f, e)}`}</div>
  ${sent ? "" : html`<template data-ok-tpl>${success()}</template>`}
</div></section>

<section class="p-sec" id="perguntas" aria-labelledby="faq-t"><div class="p-wrap p-faq"><h2 id="faq-t">Perguntas frequentes</h2><div>${questions.map(([q, a]) => html`<details name="faq"><summary>${q}<i aria-hidden="true"></i></summary><p>${a}</p></details>`)}</div></div></section>

<section class="p-sec p-paper" id="contactos" aria-labelledby="loc-t"><div class="p-wrap p-loc">
  <div><h2 id="loc-t">Estamos perto de ti!</h2>
    <address><strong>FitGroupStudio</strong><br>Pavilhão Multiusos de Rio Maior<br>Sala 31<br><span>${s.address_line}<br>${s.postal_code} ${s.city}</span></address>
    <p class="p-park">${icon("car")}Estacionamento à porta</p>
    <a class="p-btn p-btn-dark" href="https://www.google.com/maps/dir/?api=1&destination=${geo}"${ext}>${icon("pin")}Abrir direções</a></div>
  <div class="p-map" data-map="https://www.google.com/maps?q=${geo}&z=16&output=embed">${pic(IMG.sala, "Sala de treino do FitGroupStudio", 960, 1280, "(min-width: 1000px) 700px, 100vw", 960)}<div><button type="button" class="p-btn" data-map-load>Mostrar mapa</button><p>O mapa é da Google e só carrega se o pedires.</p></div></div>
</div></section>

<section class="p-end" aria-labelledby="end-t"><div class="p-wrap">
  <div><h2 id="end-t">Começa 2027 a cuidar de ti!</h2><p class="p-lead">Mais saúde, mais energia, mais motivação e acompanhamento profissional. Aproveita a nossa campanha especial e começa o ano a investir em ti.</p></div>
  <div class="p-offer">${line()}${gifts()}</div>
  <p>E lembra-te: janeiro é o último mês para novas inscrições com os valores atuais das mensalidades. <strong>Não deixes para amanhã a mudança que podes começar hoje!</strong></p>
  ${pair(ctx)}
</div></section>`;

  return page(shell(ctx, {
    title: "Promoção de janeiro 2027 | Estúdio de treino em Rio Maior | FitGroupStudio",
    desc: "Aulas de grupo e treino personalizado em Rio Maior. Inscrição e seguro por 25€, janeiro e fevereiro sem mensalidade, março a 50%, 2 sessões de PT e app exclusiva.",
    open: true, body,
    jsonLd: [
      { "@context": "https://schema.org", "@type": "Offer", "@id": `${ctx.base}${PROMO.path}#oferta`, name: "Campanha de janeiro de 2027 para novas inscrições", url: `${ctx.base}${PROMO.path}`, price: "25.00", priceCurrency: "EUR", priceValidUntil: "2027-01-31", availabilityEnds: DEADLINE, description: "Inscrição e seguro por 25€, com janeiro e fevereiro sem mensalidade e março com 50% de desconto.", eligibleCustomerType: "Novas inscrições", offeredBy: { "@id": `${ctx.base}/#estudio` } },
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
  return done(!dup, trial);
}
