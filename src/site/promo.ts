// Landing page da campanha de janeiro de 2027 (/promocao-janeiro).
// Página autónoma (cabeçalho, CSS e JS próprios), ligada aos mesmos dados do site: definições, modalidades,
// testemunhos, WhatsApp e CRM (tabela leads, recolhida pelo CRM central fgs-ai).
import { AUTO, inHours, taskStmt } from "../lib/automation";
import { all, first, run } from "../lib/db";
import { guardPublicForm, notifyAdmin } from "../lib/guard";
import { html, raw, Raw } from "../lib/html";
import { Form, HttpError, json, lisbonLocalToIso, lisbonParts, page, readForm, redirect, str } from "../lib/util";
import { attribution, consentBlock, recordConsents, upsertLead, validateContact } from "./forms";
import { attributionFields, Ctx, gymJsonLd, icon, mediaUrl, turnstile, waIcon, waLink } from "./layout";
import { CLASS_VIDEOS, MONTAGE, posterSrc, videoDialog, videoSrc } from "./media";

// ---------- Configuração da campanha ----------
export const PROMO = {
  path: "/promocao-janeiro",
  code: "promocao-janeiro-2027",
  name: "Promoção de janeiro 2027",
  endLocal: "2027-02-01T00:00", // hora de Lisboa: termina no fim do dia 31 de janeiro
  wa: "Olá! Vi a promoção de janeiro do FitGroupStudio e gostaria de saber mais informações sobre a inscrição e as condições da campanha.",
};
const V = "1"; // versão do CSS/JS (mudar ao alterar os ficheiros)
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
  pt: "e07d27921ac06e3a7f63a42478a85ce2c220056ad9e8b233e7685bbc65f857ba",
  step: "e1f324156fade8c0ffb8989a9f7f6fad5d36d251ede97daf8b8a4daf325b7f75",
  zumba: "80b09809b3ddfa06c71dc7370c9483a2f44f8d579c68e9ec957a458bdfac8d04",
  remo: "bac62d70c47f050dda3f428adea9ce3184321f9c7f2cb527fd775fa6774af88a",
  neon: "fc8a46fb4ad82c5aa3346921ed7ee32f2ef5aea11d659b4126dd5462222034fb",
  sala: "eb0b8b680c69907fcb0cceb1e9d0f18fe6686f243a476c8754575a52617492e3",
};
const pic = (id: string, alt: string, w: number, h: number, sizes: string, full = 1200) =>
  html`<img src="${mediaUrl(id)}&w=640" srcset="${mediaUrl(id)}&w=640 640w, ${mediaUrl(id)} ${full}w" sizes="${sizes}" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async">`;

const ART: Record<string, string> = {
  shirt: '<path d="M23 10 8 18l5 13 7-3v26h24V28l7 3 5-13-15-8c-1.500 5-5 7-9 7s-7.500-2-9-7Z"/>',
  bag: '<path d="M8 27h48v22a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5V27Z"/><path d="M21 34v-12a11 11 0 0 1 22 0v12M8 40h48M28 37h8v6h-8z"/>',
  dumbbell: '<path d="M22 32h20M16 20v24M10 25v14M48 20v24M54 25v14M22 24v16M42 24v16"/>',
  gift: '<path d="M9 24h46v10H9zM13 34h38v20H13zM32 24v30M32 24c-5 0-13-2-13-8 0-7 11-6 13 8Zm0 0c5 0 13-2 13-8 0-7-11-6-13 8Z"/>',
  half: '<circle cx="32" cy="32" r="22"/><path d="M32 10a22 22 0 0 1 0 44Z" fill="currentColor"/>',
  app: '<rect x="18" y="7" width="28" height="50" rx="6"/><path d="M28 13h8M25 41c0-9 5-15 15-16-1 11-6 16-15 16Zm0 6 8-12"/>',
};
const art = (n: string) => raw(`<svg class="p-art" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[n]}</svg>`);

/** Assinatura visual da campanha: janeiro e fevereiro cheios (oferta), março meio cheio (50%). */
const months = (cls = "") => html`<ul class="p-months ${cls}" aria-label="Oferta das mensalidades">
  <li class="is-full"><span>Janeiro</span><b>Oferta</b></li>
  <li class="is-full"><span>Fevereiro</span><b>Oferta</b></li>
  <li class="is-half"><span>Março</span><b><span class="sr-only">50% de desconto</span><span aria-hidden="true">−50%</span></b></li>
</ul>`;
const cta = (label: string, cls = "p-btn", more = "") => html`<a class="${cls}" href="#inscricao" data-cta${raw(more)}>${label}</a>`;
const phone = (cls = "") => html`<div class="p-phone ${cls}"><img src="/img/promo/app-entrada.webp" width="484" height="984" loading="lazy" decoding="async" alt="Ecrã de entrada da aplicação FitGroupStudio Nutrition: o teu plano alimentar, incluído na tua inscrição"></div>`;

function countdown(ctx: Ctx) {
  const s = Math.max(0, Math.floor((Date.parse(DEADLINE) - clock(ctx)) / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return html`<div class="p-count" data-countdown="${DEADLINE}" role="timer" aria-label="Tempo que falta até ao fim da promoção">
  <div><b data-cd="d">${Math.floor(s / 86400)}</b><span>dias</span></div><div><b data-cd="h">${p(Math.floor(s / 3600) % 24)}</b><span>horas</span></div><div><b data-cd="m">${p(Math.floor(s / 60) % 60)}</b><span>minutos</span></div><div><b data-cd="s">${p(s % 60)}</b><span>segundos</span></div>
</div>`;
}

const FAQ: [string, string][] = [
  ["Preciso de experiência para começar a treinar?", "Não. No FitGroupStudio podes começar mesmo sem experiência. As aulas são acompanhadas por instrutores que te ajudam a adaptar o treino ao teu nível."],
  ["Tenho de estar em forma para frequentar as aulas?", "Não. O objetivo é precisamente ajudar-te a melhorar a tua condição física."],
  ["As aulas são acompanhadas por instrutores?", "Sim. As nossas aulas de grupo são acompanhadas por instrutores."],
  ["O que inclui a promoção de janeiro?", "Inclui janeiro e fevereiro sem mensalidade, março com 50% de desconto, duas sessões de treino personalizado gratuitas, acesso à aplicação exclusiva de planeamento alimentar, uma T-shirt e um saco FitGroupStudio."],
  ["Quanto custa a inscrição?", "A inscrição e o seguro têm o valor total de 25€."],
  ["Tenho de pagar mensalidade em janeiro e fevereiro?", "Não. A campanha oferece os dois meses de mensalidade."],
  ["Tenho desconto em março?", "Sim. Beneficias de 50% de desconto na mensalidade de março."],
  ["O que são as duas sessões de treino personalizado?", "São duas sessões gratuitas para conheceres o acompanhamento individual e iniciares o teu percurso com orientação profissional."],
  ["A aplicação de planeamento alimentar está incluída?", "Sim. A campanha inclui acesso à aplicação exclusiva FitGroupStudio Nutrition, destinada aos nossos sócios."],
  ["Posso escolher os horários das aulas?", "Existem diferentes períodos de treino e modalidades. A equipa pode ajudar-te a encontrar as opções adequadas à tua disponibilidade."],
  ["Os atuais sócios também beneficiam desta promoção?", "Não. Esta campanha é exclusiva para novas inscrições. Os atuais sócios mantêm as suas condições e mensalidades atuais."],
  ["Os preços vão aumentar em fevereiro?", "Sim. A partir de fevereiro de 2027, os valores das mensalidades para novas inscrições serão atualizados."],
  ["Onde fica o FitGroupStudio?", "Estamos no Pavilhão Multiusos de Rio Maior, Sala 31, com estacionamento à porta."],
];

// ---------- Estrutura da página ----------
function shell(ctx: Ctx, o: { title: string; desc: string; body: Raw; open: boolean; jsonLd?: object[]; noindex?: boolean }) {
  const s = ctx.site.settings;
  const canonical = `${ctx.base}${PROMO.path}`;
  const wa = waLink(s.whatsapp, o.open ? PROMO.wa : s.whatsapp_default_msg);
  const t = tracking(ctx);
  const nav: [string, string][] = [["#conceito", "Conceito"], ["#modalidades", "Modalidades"], ["#treino-personalizado", "Treino personalizado"], ["#app-nutrition", "App Nutrition"], ["#contactos", "Contactos"]];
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
${o.open ? raw('<link rel="preload" as="image" type="image/avif" imagesrcset="/img/promo/hero-480.avif 480w, /img/promo/hero.avif 720w" imagesizes="(min-width: 1000px) 44vw, 100vw" fetchpriority="high">') : ""}
<link rel="stylesheet" href="/css/promo.css?v=${V}">
<script type="application/ld+json">${raw(JSON.stringify([gymJsonLd(ctx), ...(o.jsonLd || [])]).replace(/</g, "\\u003c"))}</script>
</head>
<body${t.any ? html` data-pixel="${t.pixel}" data-ga="${t.ga}"` : ""}>
<a class="p-skip" href="#conteudo">Saltar para o conteúdo</a>
<header class="p-header"><div class="p-wrap">
  <a class="p-logo" href="/" aria-label="FitGroupStudio, página inicial">${logo}</a>
  ${o.open ? html`<nav aria-label="Secções da página"><details class="p-menu"><summary aria-label="Menu"><i></i><i></i></summary><ul>${nav.map(([h, l]) => html`<li><a href="${h}">${l}</a></li>`)}</ul></details></nav>
  ${cta("Aproveitar promoção", "p-btn p-btn-s")}` : ""}
</div></header>
<main id="conteudo">${o.body}</main>
<footer class="p-footer"><div class="p-wrap">
  <div class="p-foot-top">${logo}<ul><li><a href="/">fitgroupstudio.pt</a></li>${s.instagram ? html`<li><a href="${s.instagram}"${ext}>Instagram</a></li>` : ""}${s.facebook ? html`<li><a href="${s.facebook}"${ext}>Facebook</a></li>` : ""}${s.mobile ? html`<li><a href="tel:+351${s.mobile.replace(/\D/g, "")}">${s.mobile}</a></li>` : ""}</ul></div>
  <ul class="p-legal"><li>© ${lisbonParts().day.slice(0, 4)} FitGroupStudio, Rio Maior</li><li><a href="/privacidade">Privacidade</a></li><li><a href="/cookies">Cookies</a></li><li><a href="/tratamento-de-dados">Tratamento de dados</a></li><li><a href="/termos">Termos</a></li><li><a href="https://www.livroreclamacoes.pt"${ext}>Livro de Reclamações</a></li>${t.any ? html`<li><button type="button" data-consent-open>Preferências de cookies</button></li>` : ""}</ul>
</div></footer>
<aside aria-label="Contacto rápido"><a class="p-wa" href="${wa}"${ext} aria-label="Falar connosco pelo WhatsApp">${waIcon()}</a></aside>
${o.open ? html`<aside class="p-bar" data-bar hidden aria-label="Promoção de janeiro"><p>Promoção de janeiro</p>${cta("Quero inscrever-me", "p-btn p-btn-s")}<button type="button" data-bar-close aria-label="Fechar barra">${icon("x")}</button></aside>` : ""}
${t.any ? html`<section class="p-consent" data-consent hidden aria-label="Cookies"><p>Queremos usar cookies ${t.pixel && t.ga ? "da Meta e da Google" : t.pixel ? "da Meta" : "da Google"} para medir os resultados desta campanha. Só são ativados se aceitares. <a href="/cookies">Saber mais</a></p><div><button type="button" class="p-btn p-btn-s p-btn-line" data-consent-set="0">Recusar</button><button type="button" class="p-btn p-btn-s p-btn-line" data-consent-set="1">Aceitar</button></div></section>` : ""}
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
  return html`<form class="p-form" method="post" action="${PROMO.path}#inscricao" novalidate data-lead>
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
  <button class="p-btn p-btn-dark p-wide" type="submit">Quero garantir a minha promoção!</button>
</form>`;
}
const success = () => html`<div class="p-ok" tabindex="-1" data-ok>${icon("check", "p-ok-ic")}<h3>Obrigado pelo teu interesse!</h3><p>Recebemos os teus dados. A equipa FitGroupStudio entrará em contacto contigo para te ajudar a dar o primeiro passo.</p></div>`;

// ---------- Página ----------
export async function promoPage(ctx: Ctx, f: Form | null = null, e: Errors = {}, status = 200) {
  if (!isOpen(ctx)) return closedPage(ctx);
  const s = ctx.site.settings;
  const [types, quotes] = await Promise.all([
    all<any>(ctx.env, `SELECT t.slug, t.name, t.summary, t.photo_id FROM class_types t WHERE t.active = 1 AND t.archived = 0
      AND EXISTS (SELECT 1 FROM class_schedules c WHERE c.class_type_id = t.id AND c.published = 1)
      ORDER BY (SELECT COUNT(*) FROM class_schedules c WHERE c.class_type_id = t.id AND c.published = 1) DESC, t.sort`),
    all<any>(ctx.env, "SELECT * FROM testimonials WHERE active = 1 AND consent_confirmed = 1 ORDER BY sort LIMIT 6"),
  ]);
  const wa = waLink(s.whatsapp, PROMO.wa);
  const geo = encodeURIComponent(`${s.lat},${s.lng}`);
  const sent = ctx.url.searchParams.get("enviado") === "1";
  const reviews = /^https:\/\/[^\s"<>]+$/.test(s.google_reviews_url || "") ? s.google_reviews_url : "";
  const goalRow = (goal: string, q: string) => html`<li><a href="#inscricao" data-cta data-goal="${goal}">${q}${icon("arrow")}</a></li>`;

  const body = html`
<section class="p-hero" aria-labelledby="hero-t">
  <div class="p-hero-media">
    <picture><source type="image/avif" srcset="/img/promo/hero-480.avif 480w, /img/promo/hero.avif 720w" sizes="(min-width: 1000px) 44vw, 100vw"><img src="/img/promo/hero.webp" srcset="/img/promo/hero-480.webp 480w, /img/promo/hero.webp 720w" sizes="(min-width: 1000px) 44vw, 100vw" alt="Aula de Bike no FitGroupStudio, em Rio Maior" width="720" height="900" fetchpriority="high"></picture>
    <video muted loop playsinline preload="none" data-hero data-src="${MONTAGE.src}" data-src-m="/video/promo-hero-m.mp4?v=${V}" aria-hidden="true" tabindex="-1"></video>
    <button type="button" class="p-pause" data-hero-toggle hidden aria-label="Pausar vídeo">${icon("pause")}</button>
  </div>
  <div class="p-wrap p-hero-in">
    <h1 id="hero-t">2027 começa com uma decisão. A tua!</h1>
    <p class="p-lead">Este ano, coloca a tua saúde em primeiro lugar. Treina acompanhado, encontra a tua motivação e começa a alcançar os teus objetivos.</p>
    <div class="p-deal">
      ${months()}
      <ul class="p-extras"><li>${icon("check")}2 sessões de treino personalizado grátis</li><li>${icon("check")}Acesso à app exclusiva de planeamento alimentar</li></ul>
    </div>
    <div class="p-ctas">${cta("Quero aproveitar a promoção")}<a class="p-btn p-btn-line" href="${wa}"${ext}>${waIcon()}Falar pelo WhatsApp</a></div>
    <p class="p-fine">Promoção válida para novas inscrições até 31 de janeiro de 2027.</p>
  </div>
  <a class="p-down" href="#oferta" aria-label="Ver tudo o que inclui a promoção">${raw('<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>')}</a>
</section>

<section class="p-sec p-paper" id="oferta" aria-labelledby="oferta-t"><div class="p-wrap">
  <div class="p-head"><h2 id="oferta-t">Mais do que uma inscrição. Um novo começo.</h2><p>Preparamos uma campanha especial para começares 2027 com todas as condições para dar o primeiro passo.</p></div>
  <div class="p-bento">
    <article class="b-free">${art("gift")}<div><h3>Janeiro + fevereiro sem mensalidade</h3><p>Não pagas mensalidade durante os dois primeiros meses do ano.</p></div><p class="b-big" aria-hidden="true">2 meses</p></article>
    <article class="b-half">${art("half")}<div class="b-half-t"><h3>Março com 50% de desconto</h3><p>Pagas metade do valor da mensalidade.</p></div><p class="b-big" aria-hidden="true">50%</p></article>
    <article class="b-app"><div class="b-app-t">${art("app")}<h3>Acesso à app exclusiva de planeamento alimentar</h3><p>A FitGroupStudio Nutrition ajuda-te a organizar a alimentação com um plano criado para ti. Só para sócios, incluída na campanha.</p><a class="p-link" href="#app-nutrition">Conhecer a app ${icon("arrow")}</a></div>${phone()}</article>
    <article class="b-pt">${pic(IMG.pt, "Treino com bola medicinal no FitGroupStudio", 720, 540, "(min-width: 900px) 500px, 92vw", 720)}<div>${art("dumbbell")}<h3>2 sessões de PT grátis</h3><p>Conhece o acompanhamento individual e começa com orientação profissional.</p></div></article>
    <article class="b-gift">${art("shirt")}<h3>T-shirt FitGroupStudio</h3><p>A T-shirt oficial da marca, para estreares no treino.</p></article>
    <article class="b-gift">${art("bag")}<h3>Saco de treino FitGroupStudio</h3><p>O saco oficial da marca, para levares contigo para a aula.</p></article>
  </div>
  <div class="p-price"><p class="p-price-n"><b>25€</b><span>Inscrição e seguro</span></p><div><h3>Tudo isto por apenas 25€ de inscrição e seguro.</h3>${cta("Quero garantir a minha promoção")}</div></div>
</div></section>

<section class="p-last" aria-labelledby="last-t"><div class="p-wrap">
  <h2 id="last-t">Janeiro é a tua última oportunidade!</h2>
  <div class="p-last-t"><p><strong>Se estás a pensar começar a treinar, este é o momento certo.</strong></p><p>Janeiro será o último mês para te inscreveres com os valores atuais das mensalidades. A partir de fevereiro de 2027, os preços vão aumentar.</p><p>Aproveita a campanha de janeiro, garante as condições atuais e começa a cuidar de ti.</p></div>
  <p class="p-stamp">Inscrições com os preços atuais apenas até 31 de janeiro.</p>
</div></section>

<section class="p-sec" id="conceito" aria-labelledby="conceito-t"><div class="p-wrap">
  <div class="p-concept">
    <h2 id="conceito-t">Esquece os ginásios tradicionais. Treina de forma diferente.</h2>
    <div class="p-copy"><p>No FitGroupStudio encontras um conceito diferente.</p><p>Aqui treinas em grupo, com instrutores presentes, acompanhamento profissional e um ambiente onde todos são bem-vindos.</p><p>Não precisas de experiência. Não precisas de estar em forma. Não precisas de saber por onde começar.</p><p>A nossa equipa ajuda-te a dar os primeiros passos e a construir uma rotina de exercício adequada aos teus objetivos.</p></div>
  </div>
  <div class="p-diff">
    <figure>${pic(IMG.grupo, "Grupo de sócios e instrutores do FitGroupStudio depois de uma aula", 1280, 1024, "(min-width: 1000px) 740px, 100vw", 1280)}</figure>
    <ul>${["Todas as aulas são acompanhadas por instrutores", "Ambiente próximo e familiar", "Acompanhamento profissional", "Diferentes modalidades", "Treinos adaptados a diferentes níveis de condição física", "Avaliações físicas", "Acompanhamento personalizado"].map((x) => html`<li>${icon("check")}${x}</li>`)}</ul>
  </div>
</div></section>

<section class="p-sec p-dark" id="modalidades" aria-labelledby="mod-t"><div class="p-wrap">
  <div class="p-head"><h2 id="mod-t">Encontra o treino que te motiva.</h2><p>${String(types.length)} modalidades, de segunda a domingo, sempre com um instrutor presente.</p></div>
</div>
<ul class="p-mods" tabindex="0" aria-label="Modalidades do FitGroupStudio">${types.map((t) => html`<li class="${t.photo_id ? "" : "is-type"}">${t.photo_id ? pic(t.photo_id, "", 480, 640, "(min-width: 1000px) 200px, 45vw", 720) : ""}<div><h3>${t.name}</h3><p>${t.summary}</p></div>${CLASS_VIDEOS[t.slug] ? html`<button type="button" data-video="${videoSrc(t.slug)}" data-poster="${posterSrc(t.slug)}" data-title="Aula de ${t.name}" aria-label="Ver vídeo da aula de ${t.name}">${icon("play")}</button>` : ""}</li>`)}</ul>
<div class="p-wrap p-center">${cta("Quero experimentar uma aula", "p-btn", ' data-trial')}</div></section>

<section class="p-sec p-paper" id="treino-personalizado" aria-labelledby="pt-t"><div class="p-wrap p-pt">
  <figure>${pic(IMG.remo, "Treino em pequeno grupo no estúdio do FitGroupStudio", 720, 900, "(min-width: 1000px) 520px, 92vw", 720)}<figcaption><b>2</b> sessões de treino personalizado grátis na campanha de janeiro</figcaption></figure>
  <div>
    <h2 id="pt-t">O acompanhamento que te ajuda a ir mais longe.</h2>
    <p class="p-copy">Se procuras um acompanhamento mais individualizado, também temos soluções de treino personalizado.</p>
    <p class="p-copy">Trabalhamos contigo, tendo em conta os teus objetivos, necessidades e condição física.</p>
    <dl class="p-pt-list"><div><dt>Treino individual</dt><dd>Só tu e o instrutor.</dd></div><div><dt>Treino em dupla</dt><dd>Partilhas a sessão com outra pessoa.</dd></div><div><dt>Treino em pequenos grupos</dt><dd>Acompanhamento próximo, com a energia do grupo.</dd></div></dl>
    <ul class="p-ticks"><li>${icon("check")}Avaliação física inicial</li><li>${icon("check")}Reavaliações</li><li>${icon("check")}Orientação profissional</li></ul>
    ${cta("Quero as minhas 2 sessões grátis", "p-btn p-btn-dark")}
  </div>
</div></section>

<section class="p-sec p-dark p-nut" id="app-nutrition" aria-labelledby="nut-t"><div class="p-wrap">
  <div class="p-nut-top">
    <div>
      <p class="p-tag">Acesso exclusivo para sócios FitGroupStudio</p>
      <h2 id="nut-t">O teu treino não termina no estúdio!</h2>
      <p class="p-lead">Treino e alimentação trabalham juntos. Agora tens uma ferramenta exclusiva para te ajudar a organizar também a tua alimentação.</p>
      <p class="p-copy">A <strong>FitGroupStudio Nutrition</strong> é a nossa aplicação de planeamento e acompanhamento alimentar. Ajuda-te a criar hábitos mais saudáveis e a complementar o exercício físico. O acesso está incluído na campanha de janeiro.</p>
      ${cta("Quero acesso à app")}
    </div>
    ${phone("is-lg")}
  </div>
  <ul class="p-feats">
    <li>${icon("target")}<h3>Planeamento alimentar personalizado</h3><p>Um plano feito a partir do que respondes: objetivo, gostos, alergias, orçamento e tempo para cozinhar.</p></li>
    <li>${icon("calendar")}<h3>Organização das refeições</h3><p>Quatro opções por refeição, plano da semana e lista de compras.</p></li>
    <li>${icon("chart")}<h3>Objetivos alimentares definidos</h3><p>Perder gordura, manter o peso ou ganhar massa, com metas diárias de calorias e macronutrientes.</p></li>
    <li>${icon("pulse")}<h3>Acompanhamento nutricional</h3><p>Diário de refeições e água, leitura de códigos de barras e registo da evolução.</p></li>
    <li>${icon("clock")}<h3>Mais consistência</h3><p>Lembretes, desafios e resumo semanal para manteres o ritmo.</p></li>
    <li>${icon("users")}<h3>Ligada ao teu treino</h3><p>As avaliações físicas feitas no estúdio atualizam o teu histórico e o teu plano, com o teu consentimento.</p></li>
  </ul>
  <div class="p-steps"><h3>Como crias o teu plano</h3><ol><li><b>Sobre ti</b><span>Idade, altura, peso e nível de atividade.</span></li><li><b>Corpo e objetivo</b><span>O que queres alcançar e quanto tempo tens para cozinhar.</span></li><li><b>Gostos</b><span>O que preferes, o que evitas e as tuas alergias.</span></li><li><b>Metas opcionais</b><span>Se já tens valores definidos por um nutricionista.</span></li></ol></div>
  <p class="p-shout">Treina connosco. Organiza a tua alimentação. Evolui todos os dias.</p>
  <p class="p-fine">A aplicação é uma ferramenta de apoio, com valores aproximados. Não substitui a consulta com um médico ou nutricionista.</p>
</div></section>

<section class="p-sec" id="para-quem" aria-labelledby="quem-t"><div class="p-wrap p-who">
  <div class="p-who-side"><h2 id="quem-t">Não importa onde estás. Importa onde queres chegar.</h2><figure>${pic(IMG.step, "Aula de Step com participantes de diferentes níveis", 720, 900, "(min-width: 1000px) 460px, 92vw", 720)}</figure></div>
  <div><ul class="p-qs">${[["perder_peso", "Queres perder peso?"], ["tonificar", "Queres tonificar o corpo?"], ["saude", "Queres melhorar a tua saúde?"], ["saude", "Sentes falta de energia?"], ["comecar", "Tens dificuldade em manter a motivação?"], ["comecar", "Nunca treinaste e não sabes por onde começar?"], ["comecar", "Tens receio de frequentar um ginásio?"], ["mobilidade", "Queres melhorar a postura e a mobilidade?"], ["comecar", "Procuras uma atividade acompanhada?"]].map(([g, q]) => goalRow(g, q))}</ul>
  <p class="p-who-end">Não precisas de ser atleta. Não precisas de estar em forma. Só precisas de começar.</p></div>
</div></section>

<section class="p-sec p-paper" id="testemunhos" aria-labelledby="test-t"><div class="p-wrap">
  <div class="p-head"><h2 id="test-t">Pessoas reais. Experiências reais.</h2><p>Momentos reais das aulas e da comunidade do FitGroupStudio, sem modelos nem imagens de banco.</p></div>
  ${quotes.length ? html`<div class="p-quotes">${quotes.map((q) => html`<figure>${q.photo_id ? pic(q.photo_id, q.author, 96, 96, "96px", 720) : ""}<blockquote>${q.quote}</blockquote><figcaption><strong>${q.author}</strong>${q.detail ? html`<span>${q.detail}</span>` : ""}</figcaption></figure>`)}</div>` : ""}
  <div class="p-people"><figure>${pic(IMG.equipa, "Grupo de sócias e instrutoras junto à bandeira do FitGroupStudio", 960, 1280, "(min-width: 800px) 400px, 92vw", 960)}</figure><figure>${pic(IMG.zumba, "Aula de dança no estúdio com luzes coloridas", 720, 900, "(min-width: 800px) 400px, 46vw", 720)}</figure><figure>${pic(IMG.bola, "Grupo de sócios com bolas e kettlebells depois do treino", 960, 1280, "(min-width: 800px) 400px, 46vw", 960)}</figure></div>
  <p class="p-social">${reviews ? html`<a class="p-link" href="${reviews}"${ext}>Ler avaliações no Google ${icon("arrow")}</a>` : ""}${s.instagram ? html`<a class="p-link" href="${s.instagram}"${ext}>Ver o dia a dia no Instagram ${icon("arrow")}</a>` : ""}</p>
</div></section>

<section class="p-urg" id="urgencia" aria-labelledby="urg-t">${pic(IMG.neon, "", 725, 1280, "100vw", 725)}<div class="p-wrap">
  <h2 id="urg-t">Não adies mais. Janeiro é o teu momento!</h2>
  <div class="p-urg-grid"><div>${countdown(ctx)}<p class="p-valid">Promoção válida até 31 de janeiro de 2027.</p></div>
  <div><p>Janeiro é o último mês em que podes inscrever-te no FitGroupStudio com os valores atuais das mensalidades.</p><p>A partir de 1 de fevereiro de 2027, os preços vão aumentar.</p><p>Aproveita a campanha, garante as condições atuais e começa 2027 a cuidar de ti.</p>${cta("Quero aproveitar a promoção")}</div></div>
  <p class="p-members">${icon("heart")}<span><strong>Já és sócio?</strong> Nada muda para ti: os atuais sócios mantêm os seus valores e condições atuais.</span></p>
</div></section>

<section class="p-sec p-yellow" id="inscricao" aria-labelledby="form-t"><div class="p-wrap p-signup">
  <div>
    <h2 id="form-t">O primeiro passo começa aqui!</h2>
    <p class="p-lead">Preenche os teus dados e a nossa equipa entrará em contacto contigo para te explicar como podes aproveitar a promoção de janeiro.</p>
    <ul class="p-ticks">${["Janeiro e fevereiro sem mensalidade", "Março com 50% de desconto", "2 sessões de treino personalizado", "App FitGroupStudio Nutrition", "T-shirt e saco FitGroupStudio", "25€ de inscrição e seguro"].map((x) => html`<li>${icon("check")}${x}</li>`)}</ul>
    <div class="p-talk"><p>Preferes falar já?</p><a class="p-btn p-btn-dark" href="${wa}"${ext}>${waIcon()}Falar com a nossa equipa</a></div>
  </div>
  <div class="p-card" data-form-box>${sent ? success() : leadForm(ctx, f, e)}</div>
  ${sent ? "" : html`<template data-ok-tpl>${success()}</template>`}
</div></section>

<section class="p-sec" id="contactos" aria-labelledby="loc-t"><div class="p-wrap p-loc">
  <div>
    <h2 id="loc-t">O teu novo estúdio fica perto de ti!</h2>
    <address><strong>FitGroupStudio</strong><br>Pavilhão Multiusos de Rio Maior<br>Sala 31<br><span>${s.address_line}<br>${s.postal_code} ${s.city}</span></address>
    <p class="p-park">${icon("car")}Estacionamento à porta</p>
    <div class="p-ctas"><a class="p-btn p-btn-dark" href="https://www.google.com/maps/dir/?api=1&destination=${geo}"${ext}>${icon("pin")}Abrir direções</a></div>
    <p class="p-social"><a class="p-link" href="/">Website</a>${s.instagram ? html`<a class="p-link" href="${s.instagram}"${ext}>Instagram</a>` : ""}${s.facebook ? html`<a class="p-link" href="${s.facebook}"${ext}>Facebook</a>` : ""}</p>
  </div>
  <div class="p-map" data-map="https://www.google.com/maps?q=${geo}&z=16&output=embed">${pic(IMG.sala, "Sala de treino do FitGroupStudio", 960, 1280, "(min-width: 1000px) 700px, 100vw", 960)}<div><button type="button" class="p-btn" data-map-load>Mostrar mapa</button><p>O mapa é da Google e só carrega se o pedires.</p></div></div>
</div></section>

<section class="p-sec p-paper" id="perguntas" aria-labelledby="faq-t"><div class="p-wrap p-faq"><h2 id="faq-t">Perguntas frequentes</h2><div>${FAQ.map(([q, a]) => html`<details name="faq"><summary>${q}<i aria-hidden="true"></i></summary><p>${a}</p></details>`)}</div></div></section>

<section class="p-end" aria-labelledby="end-t"><div class="p-wrap">
  <h2 id="end-t">Começa 2027 a cuidar de ti!</h2>
  ${months("is-wide")}
  <p>Mais duas sessões de treino personalizado grátis, acesso à nossa aplicação exclusiva de planeamento alimentar, T-shirt e saco FitGroupStudio. Tudo isto por apenas 25€ de inscrição e seguro.</p>
  <p><strong>Não deixes para amanhã a mudança que podes começar hoje!</strong></p>
  ${cta("Quero aproveitar a promoção")}
</div></section>`;

  return page(shell(ctx, {
    title: "Promoção de janeiro 2027 | Estúdio de treino em Rio Maior | FitGroupStudio",
    desc: "Aulas de grupo e treino personalizado em Rio Maior: janeiro e fevereiro sem mensalidade, março a 50%, 2 sessões de PT e app de nutrição. Inscrição e seguro: 25€.",
    open: true, body,
    jsonLd: [
      { "@context": "https://schema.org", "@type": "Offer", "@id": `${ctx.base}${PROMO.path}#oferta`, name: "Campanha de janeiro de 2027 para novas inscrições", url: `${ctx.base}${PROMO.path}`, price: "25.00", priceCurrency: "EUR", priceValidUntil: "2027-01-31", availabilityEnds: DEADLINE, description: "Inscrição e seguro por 25€, com janeiro e fevereiro sem mensalidade e março com 50% de desconto.", eligibleCustomerType: "Novas inscrições", offeredBy: { "@id": `${ctx.base}/#estudio` } },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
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

  const done = (created: boolean, trial: boolean) => (ajax ? json({ ok: true, created, trial }) : redirect(`${PROMO.path}?enviado=1#inscricao`));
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
  await ctx.env.DB.batch(stmts); // se falhar, lança erro: nunca é mostrada uma mensagem de sucesso sem dados guardados
  await notifyAdmin(ctx.env, ctx.base, "Novo pedido da promoção de janeiro.");
  return done(!dup, trial);
}
