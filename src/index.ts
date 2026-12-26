// FitGroupStudio — ponto de entrada do Worker (Cloudflare Workers, plano gratuito).
// Os ficheiros de /public (CSS, JS, fontes) são servidos diretamente pela Cloudflare, sem invocar este código (gratuito e ilimitado).
import { handleAdmin } from "./admin/router";
import { retentionJob, serveMedia } from "./admin/other";
import { dailyAutomation } from "./lib/automation";
import { baseUrl } from "./lib/auth";
import { loadSite, run } from "./lib/db";
import { detectChannel, Env, HttpError, lisbonParts, page, redirect, SECURITY_HEADERS } from "./lib/util";
import { contactPage, interestForm, submitContact, submitInterest, submitTrial, thanks, trialForm } from "./site/forms";
import { Ctx } from "./site/layout";
import * as P from "./site/pages";
import { PROMO, promoPage, submitPromo } from "./site/promo";

async function sitemap(ctx: Ctx) {
  const types = await ctx.env.DB.prepare("SELECT slug FROM class_types WHERE active = 1 AND archived = 0").all<any>();
  const paths = ["/", "/aulas-de-grupo", "/horarios", "/treino-personalizado", "/nutricao", "/planos", "/sobre-nos", "/contactos", "/perguntas-frequentes", "/aula-experimental",
    ...(lisbonParts().day <= "2027-01-30" ? [PROMO.path] : []), "/privacidade", "/cookies", "/tratamento-de-dados", "/termos", ...(types.results || []).map((t) => `/aulas-de-grupo/${t.slug}`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${ctx.base}${p}</loc></url>`).join("\n")}\n</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

function robots(base: string) {
  return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /obrigado\nDisallow: /aderir\nDisallow: /interesse\n\nSitemap: ${base}/sitemap.xml\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

// Contador de visitas sem cookies: uma por entrada vinda de fora do site (dia + canal). Sem IP, sem identificadores.
async function hit(req: Request, env: Env, url: URL) {
  try {
    const body = (await req.json().catch(() => ({}))) as { r?: string; u?: string };
    let ref = "";
    try { ref = body.r ? new URL(body.r).hostname.replace(/^www\./, "") : ""; } catch { ref = ""; }
    if (ref === url.hostname) return new Response(null, { status: 204 });
    const ch = detectChannel(String(body.u || "").slice(0, 60), ref);
    await run(env, "INSERT INTO visits_daily (day, channel, count) VALUES (?, ?, 1) ON CONFLICT(day, channel) DO UPDATE SET count = count + 1", lisbonParts().day, ch);
  } catch { /* nunca falhar a navegação por causa da métrica */ }
  return new Response(null, { status: 204 });
}

// Eventos de conversão: só o nome do evento e a página (sem cookies, IP ou identificadores)
const EVENTS = new Set(["click_whatsapp", "click_experimental_class", "form_start", "click_membership", "click_personal_training", "click_nutrition", "click_schedule", "click_phone", "click_email", "play_video", "promo_view", "promo_cta", "promo_regybox", "promo_trial", "promo_wa_promocao", "promo_wa_aulas", "promo_wa_pt", "promo_wa_app", "promo_wa_visita", "promo_wa_avaliacao", "promo_wa_direto", "promo_wa_campanha", "promo_offer_view", "promo_nutrition_view", "promo_rb_ig_ads", "promo_rb_fb_ads", "promo_rb_social", "promo_rb_whatsapp", "promo_rb_google", "promo_rb_direto", "promo_rb_outro"]);
async function ev(req: Request, env: Env, url: URL) {
  try {
    const origin = req.headers.get("Origin");
    if (origin && origin !== url.origin) return new Response(null, { status: 204 });
    const body = (await req.json().catch(() => ({}))) as { e?: string; p?: string };
    const e = String(body.e || "");
    const path = String(body.p || "/").replace(/[^a-z0-9\/-]/gi, "").slice(0, 80) || "/";
    if (EVENTS.has(e)) await run(env, "INSERT INTO events_daily (day, event, path, count) VALUES (?, ?, ?, 1) ON CONFLICT(day, event, path) DO UPDATE SET count = count + 1", lisbonParts().day, e, path);
  } catch { /* a medição nunca interfere com a navegação */ }
  return new Response(null, { status: 204 });
}

async function publicRoutes(ctx: Ctx): Promise<Response | null> {
  const { req, url } = ctx;
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : "/";
  const m = req.method;
  if (m === "POST") {
    if (path === "/aula-experimental") return submitTrial(ctx);
    if (path === "/aderir") return submitInterest(ctx, "adesao");
    if (path === "/interesse") return submitInterest(ctx, "servico");
    if (path === "/contactos") return submitContact(ctx);
    if (path === PROMO.path) return submitPromo(ctx);
    return null;
  }
  if (m !== "GET" && m !== "HEAD") return null;
  const cache = { headers: { "Cache-Control": "public, max-age=60" } };
  switch (path) {
    case "/": return page(await P.home(ctx), cache);
    case "/aulas-de-grupo": return page(await P.classes(ctx), cache);
    case "/horarios": return page(await P.schedule(ctx), cache);
    case "/treino-personalizado": return page(await P.personal(ctx), cache);
    case "/nutricao": return page(await P.nutrition(ctx), cache);
    case "/acompanhamento-alimentar": return redirect("/nutricao", 301);
    case "/planos": return page(await P.plans(ctx), cache);
    case "/sobre-nos": return page(await P.about(ctx), cache);
    case "/perguntas-frequentes": return page(await P.faq(ctx), cache);
    case PROMO.path: return promoPage(ctx);
    case "/contactos": return contactPage(ctx);
    case "/aula-experimental": return trialForm(ctx);
    case "/aderir": return interestForm(ctx, "adesao");
    case "/interesse": return interestForm(ctx, "servico");
    case "/obrigado": return thanks(ctx);
    case "/privacidade": return page(P.legal(ctx, "legal_privacy", "Política de privacidade", path), cache);
    case "/cookies": return page(P.legal(ctx, "legal_cookies", "Política de cookies", path), cache);
    case "/tratamento-de-dados": return page(P.legal(ctx, "legal_data", "Informação sobre tratamento de dados", path), cache);
    case "/termos": return page(P.legal(ctx, "legal_terms", "Termos de utilização", path), cache);
    case "/sitemap.xml": return sitemap(ctx);
  }
  const OLD_SLUGS: Record<string, string> = { "booty-abs": "gluteo-abs", "core-arms": "abs-bracos", "full-booty": "gluteo", "upper-crush": "bracos" };
  const mm = path.match(/^\/aulas-de-grupo\/([a-z0-9-]{1,60})$/);
  if (mm && OLD_SLUGS[mm[1]]) return redirect(`/aulas-de-grupo/${OLD_SLUGS[mm[1]]}`, 301);
  if (mm) { const r = await P.classDetail(ctx, mm[1]); return r ? page(r, cache) : null; }
  return null;
}

async function runDaily(env: Env, base: string, today: string) {
  const r = await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('last_daily_run', ?1) ON CONFLICT(key) DO UPDATE SET value = ?1 WHERE value <> ?1").bind(today).run();
  if (!r.meta.changes) return; // outra visita já arrancou a tarefa de hoje
  // Preços agendados: quando chega a data, o próximo preço passa a ser o preço atual (o site já o mostra assim desde as 00:00)
  const promote = env.DB.prepare("UPDATE membership_plans SET price_cents = next_price_cents, next_price_cents = NULL, next_price_from = NULL WHERE next_price_cents IS NOT NULL AND next_price_from IS NOT NULL AND next_price_from <= ?").bind(today).run();
  await Promise.all([retentionJob(env), dailyAutomation(env, base), promote]);
}

export default {
  async fetch(req: Request, env: Env, exec: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    // Cloudflare Pages (modo avançado): ficheiros estáticos servidos pelo binding ASSETS
    if (env.ASSETS && /^\/(css|js|fonts|img|video)\/|^\/(favicon\.svg|favicon\.ico|favicon\.png|apple-touch-icon\.png|icon-512\.png|og-default\.png|og-nutricao\.png)$/.test(url.pathname)) return env.ASSETS.fetch(req);
    // HTTP → HTTPS e www → domínio principal (301), sem regras adicionais na Cloudflare
    if (!local && (req.method === "GET" || req.method === "HEAD")) {
      if (url.protocol === "http:" || url.hostname.startsWith("www.")) {
        return Response.redirect(`https://${url.hostname.replace(/^www\./, "")}${url.pathname}${url.search}`, 301);
      }
    }
    // Páginas públicas (GET): cache na rede da Cloudflare + cópia de reserva, para o site nunca depender da base de dados estar disponível
    if (req.method === "GET" && !local && !/^\/(admin|api|media)(\/|$)/.test(url.pathname)) {
      return cachedPublic(req, env, exec, url, local);
    }
    return handle(req, env, exec, url, local);
  },
  async scheduled(_c: ScheduledController, env: Env, exec: ExecutionContext) {
    exec.waitUntil(runDaily(env, (env.PUBLIC_BASE_URL || "").replace(/\/$/, ""), lisbonParts().day));
  },
} satisfies ExportedHandler<Env>;

// Páginas com formulário não ficam em cache (o carimbo anti-spam tem de ser recente), mas têm cópia de reserva.
const NO_EDGE_CACHE = /^\/(contactos|aula-experimental|aderir|interesse|obrigado|promocao-janeiro)\/?$/;
const FRESH_SECONDS = 300;            // 5 minutos: alterações no painel aparecem no site em até 5 min
const STALE_SECONDS = 30 * 24 * 3600; // cópia de reserva guardada 30 dias

async function cachedPublic(req: Request, env: Env, exec: ExecutionContext, url: URL, local: boolean): Promise<Response> {
  const cache = (globalThis as any).caches?.default as Cache | undefined;
  const freshKey = new Request(url.toString(), { method: "GET" });
  const staleKey = new Request(`${url.origin}/__reserva${url.pathname}${url.search}`, { method: "GET" });
  const edge = !NO_EDGE_CACHE.test(url.pathname);
  if (cache && edge) {
    const hitRes = await cache.match(freshKey).catch(() => undefined);
    if (hitRes) return hitRes;
  }
  let res: Response | null = null;
  try { res = await handle(req, env, exec, url, local); } catch { res = null; }
  if (res && res.status < 500) {
    const ct = res.headers.get("Content-Type") || "";
    if (cache && res.status === 200 && /text\/html|xml|text\/plain/.test(ct)) {
      const body = await res.clone().arrayBuffer();
      const store = (s: number) => { const h = new Headers(res!.headers); h.set("Cache-Control", `public, max-age=${s}`); return new Response(body, { status: 200, headers: h }); };
      if (edge) exec.waitUntil(cache.put(freshKey, store(FRESH_SECONDS)).catch(() => {}));
      exec.waitUntil(cache.put(staleKey, store(STALE_SECONDS)).catch(() => {}));
    }
    return res;
  }
  // A base de dados falhou (ex.: limite diário do plano gratuito): serve a última versão boa da página
  if (cache) {
    const old = await cache.match(staleKey).catch(() => undefined);
    if (old) { const h = new Headers(old.headers); h.set("Cache-Control", "public, max-age=60"); h.set("X-FGS-Reserva", "cache"); return new Response(old.body, { status: 200, headers: h }); }
  }
  const snap = await snapshot(env, url);
  if (snap) return snap;
  return res || new Response("Ocorreu um erro inesperado. Tente novamente dentro de momentos.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

// Cópia estática das páginas (gerada na publicação, pasta public/_snap) — último recurso se a D1 estiver indisponível
async function snapshot(env: Env, url: URL): Promise<Response | null> {
  if (!env.ASSETS) return null;
  const p = url.pathname.replace(/\/+$/, "") || "/";
  if (p === "/robots.txt") return robots((env.PUBLIC_BASE_URL || url.origin).replace(/\/$/, ""));
  const asset = p === "/" ? "/_snap/" : p === "/sitemap.xml" ? "/_snap/sitemap.xml" : `/_snap${p}`;
  if (!/^\/_snap(\/[a-z0-9-]+)*\/?(sitemap\.xml)?$/.test(asset)) return null;
  const a = await env.ASSETS.fetch(new Request(new URL(asset, url.origin))).catch(() => null);
  if (!a || !a.ok) return null;
  const xml = asset.endsWith(".xml");
  if (!xml && !(a.headers.get("Content-Type") || "").includes("text/html")) return null;
  if (xml) return new Response(a.body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300", "X-FGS-Reserva": "estatica" } });
  return page(await a.text(), { headers: { "Cache-Control": "public, max-age=60", "X-FGS-Reserva": "estatica" } });
}

async function handle(req: Request, env: Env, exec: ExecutionContext, url: URL, local: boolean): Promise<Response> {
    try {
      if (url.pathname === "/api/hit" && req.method === "POST") return hit(req, env, url);
      if (url.pathname === "/api/ev" && req.method === "POST") return ev(req, env, url);
      if (url.pathname.startsWith("/media/")) return serveMedia(env, url.pathname.slice(7), req);
      if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return await handleAdmin(req, env, url, baseUrl(env, url));
      const site = await loadSite(env);
      // Domínio oficial (canónico): definição "site_url" na base de dados; muda sem novo deploy.
      // Os outros endereços (ex.: fitgroupstudio.pages.dev) continuam a funcionar e apontam o canónico para o oficial.
      const official = /^https:\/\/[a-z0-9.-]+$/i.test(site.settings.site_url || "") ? site.settings.site_url : "";
      const base = (official || env.PUBLIC_BASE_URL || url.origin).replace(/\/$/, "");
      // Só o endereço principal do Pages (fitgroupstudio.pages.dev) é redirecionado; as pré-visualizações (xxx.fitgroupstudio.pages.dev) continuam acessíveis para testes.
      const mainPagesHost = url.hostname.endsWith(".pages.dev") && url.hostname.split(".").length === 3;
      if (site.settings.redirect_to_official === "1" && official && url.origin !== official && mainPagesHost && !local && req.method === "GET") {
        return Response.redirect(official + url.pathname + url.search, 301);
      }
      if (url.pathname === "/robots.txt") return robots(base);
      // Tarefas diárias (RGPD + automatizações): no Pages não há cron, por isso correm na 1.ª visita de cada dia
      const today = lisbonParts().day;
      if (site.settings.last_daily_run !== today) exec.waitUntil(runDaily(env, base, today));
      const ctx: Ctx = { env, req, url, site, base, wait: (p) => exec.waitUntil(p) };
      try {
        const r = await publicRoutes(ctx);
        if (r) return r;
        return page(P.notFound(ctx), { status: 404 });
      } catch (e) {
        if (e instanceof HttpError) return page(P.errorPage(ctx, e.status === 429 ? "Demasiados pedidos" : "Não foi possível concluir o pedido", e.message), { status: e.status });
        throw e;
      }
    } catch (e) {
      if (e instanceof HttpError) {
        return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/css/admin.css"><main class="login-box"><h1>${e.status}</h1><p>${e.message.replace(/</g, "&lt;")}</p><p><a href="javascript:history.back()">Voltar</a> · <a href="/admin">Painel</a></p></main>`,
          { status: e.status, headers: { "Content-Type": "text/html; charset=utf-8", ...SECURITY_HEADERS, "X-Robots-Tag": "noindex" } });
      }
      console.error(e);
      return new Response("Ocorreu um erro inesperado. Tente novamente dentro de momentos.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
}
