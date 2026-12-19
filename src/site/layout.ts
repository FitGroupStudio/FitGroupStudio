import type { SiteData } from "../lib/db";
import { esc, html, raw, Raw } from "../lib/html";
import type { Env } from "../lib/util";

export interface Ctx { env: Env; req: Request; url: URL; site: SiteData; base: string; }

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
  ["/aulas-de-grupo", "Aulas de grupo"],
  ["/treino-personalizado", "Treino personalizado"],
  ["/acompanhamento-alimentar", "Alimentação"],
  ["/horarios", "Horários"],
  ["/planos", "Planos"],
  ["/sobre-nos", "Sobre nós"],
  ["/contactos", "Contactos"],
];

export const waLink = (number: string, msg: string) => `https://wa.me/${(number || "").replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`;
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
  if (s.logo_id) return html`<img src="${mediaUrl(s.logo_id)}" alt="${s.studio_name} — FGS Fit Group Studio" class="logo-img" width="121" height="46">`;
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
  const current = (href: string) => (o.path === href || o.path.startsWith(href + "/") ? raw(' aria-current="page"') : "");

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
<link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css?v=3">
<style>:root{--accent:${raw(brand)}}</style>
<script type="application/ld+json">${raw(JSON.stringify(ld).replace(/</g, "\\u003c"))}</script>
</head>
<body class="${o.bodyClass || ""}">
<a class="skip" href="#conteudo">Saltar para o conteúdo</a>
${camp ? html`<div class="campaign-bar"><p>${camp.banner_text} <a href="/planos?utm_campaign=${encodeURIComponent(camp.code)}">Saber mais</a></p></div>` : ""}
<header class="site-header">
  <div class="wrap header-row">
    <a href="/" class="brand" aria-label="${s.studio_name} — página inicial">${logo(ctx)}</a>
    <nav class="main-nav" aria-label="Principal">
      <details class="nav-toggle">
        <summary aria-label="Abrir menu"><span></span><span></span><span></span></summary>
        <ul>
          ${NAV.map(([href, label]) => html`<li><a href="${href}"${current(href)}>${label}</a></li>`)}
          <li class="nav-cta-mobile"><a class="btn btn-accent" href="/aula-experimental">Marcar aula experimental</a></li>
        </ul>
      </details>
    </nav>
    <a class="btn btn-accent header-cta" href="/aula-experimental">Aula experimental</a>
  </div>
</header>
<main id="conteudo">
${o.body}
</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="footer-brand">${logo(ctx)}</p>
      <p>${s.tagline}</p>
      <p class="footer-social">
        ${s.instagram ? html`<a href="${s.instagram}" rel="noopener" target="_blank">Instagram</a>` : ""}
        ${s.facebook ? html`<a href="${s.facebook}" rel="noopener" target="_blank">Facebook</a>` : ""}
        ${s.youtube ? html`<a href="${s.youtube}" rel="noopener" target="_blank">YouTube</a>` : ""}
      </p>
    </div>
    <div>
      <h2 class="footer-h">Onde estamos</h2>
      <address>${s.address_line}<br>${s.postal_code} ${s.city}</address>
      <p><a href="/contactos#mapa">Ver no mapa</a></p>
    </div>
    <div>
      <h2 class="footer-h">Contactos</h2>
      <p>${s.mobile ? html`<a href="tel:+351${s.mobile.replace(/\D/g, "")}">${s.mobile}</a><br>` : ""}
      ${s.phone ? html`<a href="tel:+351${s.phone.replace(/\D/g, "")}">${s.phone}</a><br>` : ""}
      ${s.email ? html`<a href="mailto:${s.email}">${s.email}</a>` : ""}</p>
      <p><a href="${wa}" rel="noopener" target="_blank">Falar no WhatsApp</a></p>
    </div>
    <div>
      <h2 class="footer-h">Horário</h2>
      ${openingHours(ctx)}
    </div>
  </div>
  <div class="wrap footer-legal">
    <p>© ${new Date().getFullYear()} ${s.studio_name}</p>
    <ul>
      <li><a href="/perguntas-frequentes">Perguntas frequentes</a></li>
      <li><a href="/privacidade">Privacidade</a></li>
      <li><a href="/cookies">Cookies</a></li>
      <li><a href="/tratamento-de-dados">Tratamento de dados</a></li>
      <li><a href="/termos">Termos</a></li>
      <li><a href="https://www.livroreclamacoes.pt" rel="noopener" target="_blank">Livro de Reclamações</a></li>
    </ul>
  </div>
</footer>
<a class="wa-float" href="${wa}" rel="noopener" target="_blank" aria-label="Falar connosco no WhatsApp">
  <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3.2A12.7 12.7 0 0 0 5.1 22.3L3.3 28.8l6.7-1.8A12.8 12.8 0 1 0 16 3.2Zm0 23.3a10.5 10.5 0 0 1-5.4-1.5l-.4-.2-4 1 1.1-3.9-.3-.4A10.6 10.6 0 1 1 16 26.5Zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.6 8.6 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.4 14.4 0 0 0 5.5 4.9c2 .9 2.8.9 3.9.8a3.2 3.2 0 0 0 2.1-1.5 2.6 2.6 0 0 0 .2-1.5c-.1-.1-.3-.2-.6-.3Z"/></svg>
  <span>WhatsApp</span>
</a>
<script src="/js/site.js?v=2" defer></script>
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

export function pageHead(kicker: string, title: string, lead?: string) {
  return html`<section class="page-head"><div class="wrap"><p class="kicker">${kicker}</p><h1>${title}</h1>${lead ? html`<p class="lead">${lead}</p>` : ""}</div></section>`;
}

export const escAttr = esc;
