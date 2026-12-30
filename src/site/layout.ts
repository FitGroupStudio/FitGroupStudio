import { videoDialog } from "./media";
import type { SiteData } from "../lib/db";
import { esc, html, raw, Raw } from "../lib/html";
import { lisbonParts, type Env } from "../lib/util";
import { priceCampaign } from "../lib/pricing";

export interface Ctx { env: Env; req: Request; url: URL; site: SiteData; base: string; /** Trabalho que continua depois da resposta (não atrasa o visitante). */ wait?: (p: Promise<unknown>) => void; }

export interface PageOpts {
  title: string;
  description?: string;
  path: string;
  body: Raw;
  waMsg?: string;
  jsonLd?: object[];
  ogImage?: string | null;
  noindex?: boolean;
  bodyClass?: string;
}

const NAV: [string, string][] = [
  ["/", "Início"],
  ["/aulas-de-grupo", "Aulas de Grupo"],
  ["/treino-personalizado", "Treino Personalizado"],
  ["/nutricao", "Nutrição"],
  ["/horarios", "Horários"],
  ["/planos", "Planos"],
  ["/sobre-nos", "Sobre Nós"],
  ["/contactos", "Contactos"],
];

// Ícones de traço (mesma espessura e grelha de 24 px em todo o site)
const ICONS: Record<string, string> = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.8 2.8 2.5 3 5.2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  check: '<path d="M4.5 12.5l4.5 4.5L19.5 7"/>',
  pulse: '<path d="M3 12h4l2.5-6 5 12 2.5-6H21"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  unlock: '<rect x="4" y="10.5" width="16" height="10" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 7.6-1.7"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  car: '<path d="M5 16.5V12l2-5h10l2 5v4.5M3.5 16.5h17M7 19.5v-3M17 19.5v-3"/><circle cx="8" cy="13.5" r=".6"/><circle cx="16" cy="13.5" r=".6"/>',
  phone: '<path d="M6.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16.5 16.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  leaf: '<path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15"/><path d="M5 19l7-7"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/>',
};
export const icon = (name: string, cls = "ic") =>
  raw(`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`);
const WA_PATH = '<path fill="currentColor" d="M16 3.2A12.7 12.7 0 0 0 5.1 22.3L3.3 28.8l6.7-1.8A12.8 12.8 0 1 0 16 3.2Zm0 23.3a10.5 10.5 0 0 1-5.4-1.5l-.4-.2-4 1 1.1-3.9-.3-.4A10.6 10.6 0 1 1 16 26.5Zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.6 8.6 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.4 14.4 0 0 0 5.5 4.9c2 .9 2.8.9 3.9.8a3.2 3.2 0 0 0 2.1-1.5 2.6 2.6 0 0 0 .2-1.5c-.1-.1-.3-.2-.6-.3Z"/>';
export const waIcon = (cls = "ic") => raw(`<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true">${WA_PATH}</svg>`);

export const waLink = (number: string, msg: string) => `https://wa.me/${(number || "").replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`;
/** Inscrição online na Regybox (escolha do plano): destino de todos os botões de inscrição do site. Pode ser mudado em Painel > Configurações. */
export const REGYBOX_SIGNUP = "https://www.regyfit.com/php8/admin/modulos/crm/site_integrations/comprar_plano.php?id_box=2025&id_int=9&acs=a93fbd59193f3b3790c5841a17fc6fd2b732f6560f11a1e82690550062c8a538&lang=pt&site=n";
export const signupUrl = (ctx: Ctx) => (/^https:\/\/[^\s"<>]+$/.test(ctx.site.settings.regybox_signup_url || "") ? ctx.site.settings.regybox_signup_url : REGYBOX_SIGNUP);
export const mediaUrl = (id: string | null | undefined) => (id ? `/media/${id}?v=2` : "");

export function gymJsonLd(ctx: Ctx) {
  const s = ctx.site.settings;
  let hours: any[] = [];
  try {
    const oh = JSON.parse(s.opening_hours || "[]");
    for (const g of oh) {
      const days = /segunda a sexta/i.test(g.days) ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] : /s[áa]bado/i.test(g.days) ? ["Saturday", "Sunday"] : [];
      for (const p of g.periods || []) {
        const [o, c] = String(p).split(/[–-]/).map((x: string) => x.trim());
        if (days.length && o && c) hours.push({ "@type": "OpeningHoursSpecification", dayOfWeek: days, opens: o, closes: c });
      }
    }
  } catch { hours = []; }
  return {
    "@context": "https://schema.org",
    "@type": "ExerciseGym",
    "@id": `${ctx.base}/#estudio`,
    name: s.studio_name,
    description: s.seo_description,
    url: `${ctx.base}/`,
    telephone: s.phone ? `+351${s.phone.replace(/\D/g, "")}` : undefined,
    email: s.email || undefined,
    image: s.og_image_id ? `${ctx.base}/media/${s.og_image_id}` : undefined,
    address: { "@type": "PostalAddress", streetAddress: s.address_line, postalCode: s.postal_code, addressLocality: s.city, addressRegion: s.region, addressCountry: "PT" },
    geo: s.lat ? { "@type": "GeoCoordinates", latitude: Number(s.lat), longitude: Number(s.lng) } : undefined,
    openingHoursSpecification: hours,
    sameAs: [s.instagram, s.facebook, s.youtube].filter(Boolean),
    areaServed: { "@type": "City", name: "Rio Maior" },
  };
}

function logo(ctx: Ctx) {
  const s = ctx.site.settings;
  if (s.logo_id) return html`<img src="${mediaUrl(s.logo_id)}&w=640" alt="${s.studio_name} — FGS Fit Group Studio" class="logo-img" width="121" height="46">`;
  return html`<span class="wordmark"><b>Fit</b>Group<i>Studio</i></span>`;
}

export function layout(ctx: Ctx, o: PageOpts) {
  const s = ctx.site.settings;
  const title = o.title === s.seo_title ? o.title : `${o.title} | ${s.studio_name} Rio Maior`;
  const desc = o.description || s.seo_description;
  const canonical = `${ctx.base}${o.path}`;
  const og = o.ogImage || (s.og_image_id ? `${ctx.base}/media/${s.og_image_id}` : `${ctx.base}/og-default.png`);
  const wa = waLink(s.whatsapp, o.waMsg || s.whatsapp_default_msg);
  const camp = ctx.site.activeCampaign;
  const brand = /^#[0-9a-f]{6}$/i.test(s.brand_color || "") ? s.brand_color : "#faca19";
  const ld = [gymJsonLd(ctx), ...(o.jsonLd || [])];
  const current = (href: string) => (o.path === href || (href !== "/" && o.path.startsWith(href + "/")) ? raw(' aria-current="page"') : "");
  const pc = priceCampaign(ctx.site.plans, s);
  // Campanha de janeiro: faixa no topo até ao fim de 31/01/2027 (hora de Lisboa); depois volta o aviso habitual
  const promo = lisbonParts().day <= "2027-01-31"
    ? html`<aside class="promo-bar" aria-label="Promoção de janeiro"><p><span class="dot" aria-hidden="true"></span>Promoção de janeiro${lisbonParts().day < "2026-12-27" ? ", a partir de 27 de dezembro" : ""}: inscrição e seguro por 25€, janeiro e fevereiro sem mensalidade. <a href="/promocao-janeiro">Ver a promoção</a></p></aside>`
    : pc
    ? html`<aside class="promo-bar" aria-label="Aviso sobre preços"><p><span class="dot" aria-hidden="true"></span>Os preços mudam a ${pc.changeLabel}. Inscreve-te até ${pc.lastDayLabel} e garante o valor atual. <a href="/planos#comparacao">Ver planos</a></p></aside>`
    : camp ? html`<aside class="promo-bar" aria-label="Campanha"><p><span class="dot" aria-hidden="true"></span>${camp.banner_text} <a href="/planos?utm_campaign=${encodeURIComponent(camp.code)}">Saber mais</a></p></aside>` : "";

  return html`<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${canonical}">
${o.noindex ? raw('<meta name="robots" content="noindex">') : ""}
${s.google_site_verification ? html`<meta name="google-site-verification" content="${s.google_site_verification}">` : ""}
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_PT">
<meta property="og:site_name" content="${s.studio_name}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b0b0b">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" sizes="64x64"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css?v=7">
<style>:root{--accent:${raw(brand)}}</style>
<script type="application/ld+json">${raw(JSON.stringify(ld).replace(/</g, "\\u003c"))}</script>
</head>
<body class="${o.bodyClass || ""}${pc ? " has-promo" : ""}">
<a class="skip" href="#conteudo">Saltar para o conteúdo</a>
${promo}
<header class="site-header">
  <div class="wrap header-row">
    <a href="/" class="brand" aria-label="${s.studio_name} — página inicial">${logo(ctx)}</a>
    <nav class="main-nav" aria-label="Principal">
      <details class="nav-toggle">
        <summary aria-label="Abrir menu"><span></span><span></span><span></span></summary>
        <ul>
          ${NAV.map(([href, label]) => html`<li><a href="${href}"${current(href)}>${label}</a></li>`)}
          <li class="nav-cta-mobile"><a class="btn btn-accent btn-block" href="/aula-experimental">Marcar aula experimental</a></li>
          ${s.nutrition_app_url ? html`<li class="nav-member"><a href="${s.nutrition_app_url}" rel="noopener" target="_blank">Plataforma Nutrition · sócios ↗</a></li>` : ""}
          <li class="nav-cta-mobile"><a class="btn btn-ghost btn-block" href="${wa}" rel="noopener" target="_blank">${waIcon()} Falar no WhatsApp</a></li>
        </ul>
      </details>
    </nav>
    ${s.nutrition_app_url ? html`<a class="header-member" href="${s.nutrition_app_url}" rel="noopener" target="_blank">Área de sócios</a>` : ""}
    <a class="btn btn-accent header-cta" href="/aula-experimental"><span class="long">Marcar aula experimental</span><span class="short">Aula experimental</span></a>
  </div>
</header>
<main id="conteudo">
${o.body}
</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-col-brand">
      <p class="footer-brand">${logo(ctx)}</p>
      <p class="footer-tag">Treina acompanhado. Evolui ao teu ritmo.</p>
      <p class="footer-about">Estúdio de aulas de grupo, treino personalizado e acompanhamento nutricional no Pavilhão Multiusos de Rio Maior. Não é um ginásio tradicional: aqui ninguém treina sozinho.</p>
      <p class="footer-social">
        ${s.instagram ? html`<a href="${s.instagram}" rel="noopener" target="_blank">Instagram</a>` : ""}
        ${s.facebook ? html`<a href="${s.facebook}" rel="noopener" target="_blank">Facebook</a>` : ""}
        ${s.youtube ? html`<a href="${s.youtube}" rel="noopener" target="_blank">YouTube</a>` : ""}
      </p>
    </div>
    <div>
      <h2 class="footer-h">Explorar</h2>
      <ul class="footer-links">${NAV.slice(1).map(([href, label]) => html`<li><a href="${href}">${label}</a></li>`)}<li><a href="/perguntas-frequentes">Perguntas frequentes</a></li></ul>
    </div>
    <div>
      <h2 class="footer-h">Contactos</h2>
      <ul class="footer-links">
        ${s.mobile ? html`<li><a href="tel:+351${s.mobile.replace(/\D/g, "")}">${s.mobile}</a></li>` : ""}
        ${s.phone ? html`<li><a href="tel:+351${s.phone.replace(/\D/g, "")}">${s.phone}</a></li>` : ""}
        ${s.email ? html`<li><a href="mailto:${s.email}">${s.email}</a></li>` : ""}
        <li><a href="${wa}" rel="noopener" target="_blank">WhatsApp</a></li>
      </ul>
      <h2 class="footer-h">Onde estamos</h2>
      <address>${s.address_line}<br>${s.postal_code} ${s.city}</address>
      <p><a href="/contactos#mapa">Ver no mapa</a></p>
    </div>
    <div>
      <h2 class="footer-h">Horário</h2>
      ${openingHours(ctx)}
      <h2 class="footer-h">Sócios</h2>
      <ul class="footer-links">
        ${s.nutrition_app_url ? html`<li><a href="${s.nutrition_app_url}" rel="noopener" target="_blank">FitGroupStudio Nutrition ↗</a></li>` : ""}
        <li>${s.regybox_url ? html`<a href="${s.regybox_url}" rel="noopener" target="_blank">Reservar aulas na Regybox ↗</a>` : html`<span>Reservas de aulas na app Regybox</span>`}</li>
      </ul>
      <a class="btn btn-accent" href="/aula-experimental">Marcar aula experimental</a>
    </div>
  </div>
  <div class="wrap footer-legal">
    <p>© ${new Date().getFullYear()} ${s.studio_name} · Rio Maior</p>
    <ul>
      <li><a href="/privacidade">Privacidade</a></li>
      <li><a href="/cookies">Cookies</a></li>
      <li><a href="/tratamento-de-dados">Tratamento de dados</a></li>
      <li><a href="/termos">Termos</a></li>
      <li><a href="https://www.livroreclamacoes.pt" rel="noopener" target="_blank">Livro de Reclamações</a></li>
    </ul>
  </div>
</footer>
<aside aria-label="Contacto rápido"><a class="wa-float" href="${wa}" rel="noopener" target="_blank" aria-label="Falar connosco no WhatsApp">${waIcon()}</a></aside>
${videoDialog()}
<script src="/js/site.js?v=7" defer></script>
</body>
</html>`;
}

export function openingHours(ctx: Ctx) {
  let oh: any[] = [];
  try { oh = JSON.parse(ctx.site.settings.opening_hours || "[]"); } catch { oh = []; }
  return html`<dl class="hours">${oh.map((g) => html`<dt>${g.days}</dt><dd>${(g.periods || []).join(" · ")}</dd>`)}</dl>`;
}

// Campos ocultos de atribuição (propagados pelo site.js sem cookies)
export function attributionFields(url: URL, sourcePage: string) {
  const g = (k: string) => (url.searchParams.get(k) || "").slice(0, 120);
  return html`<input type="hidden" name="utm_source" value="${g("utm_source")}">
<input type="hidden" name="utm_medium" value="${g("utm_medium")}">
<input type="hidden" name="utm_campaign" value="${g("utm_campaign")}">
<input type="hidden" name="o" value="${g("o")}">
<input type="hidden" name="lp" value="${g("lp")}">
<input type="hidden" name="source_page" value="${(g("from") || sourcePage).slice(0, 200)}">
<input type="hidden" name="_t" value="${Date.now()}">
<div class="hp" aria-hidden="true"><label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>`;
}

export function turnstile(ctx: Ctx) {
  if (!ctx.env.TURNSTILE_SITE_KEY) return "";
  return html`<div class="cf-turnstile" data-sitekey="${ctx.env.TURNSTILE_SITE_KEY}" data-language="pt-PT"></div><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`;
}

export const intensityBar = (n: number) =>
  html`<span class="intensity" role="img" aria-label="Intensidade ${n} de 5">${[1, 2, 3, 4, 5].map((i) => html`<i class="${i <= n ? "on" : ""}"></i>`)}</span>`;

export function pageHead(kicker: string, title: string, lead?: string, photoId?: string | null) {
  return html`<section class="page-head${photoId ? " has-img" : ""}">${photoId ? html`<img class="page-head-img" src="${mediaUrl(photoId)}" alt="" fetchpriority="high">` : ""}<div class="wrap"><p class="kicker">${kicker}</p><h1>${title}</h1>${lead ? html`<p class="lead">${lead}</p>` : ""}</div></section>`;
}

export const escAttr = esc;
