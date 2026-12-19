import type { User } from "../lib/auth";
import { html, raw, Raw } from "../lib/html";
import { page } from "../lib/util";

export interface ACtx { env: import("../lib/util").Env; req: Request; url: URL; user: User; base: string; }

const NAV: { href: string; label: string; admin?: boolean; group?: string }[] = [
  { href: "/admin", label: "Painel", group: "Comercial" },
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/tarefas", label: "Tarefas e seguimento" },
  { href: "/admin/contactos", label: "Pedidos de contacto" },
  { href: "/admin/funil", label: "Funil e métricas" },
  { href: "/admin/modalidades", label: "Modalidades", admin: true, group: "Site" },
  { href: "/admin/horarios", label: "Horários", admin: true },
  { href: "/admin/instrutores", label: "Instrutores", admin: true },
  { href: "/admin/planos", label: "Planos", admin: true },
  { href: "/admin/servicos", label: "Treino personalizado", admin: true },
  { href: "/admin/campanhas", label: "Campanhas", admin: true },
  { href: "/admin/conteudos", label: "Textos e imagens", admin: true },
  { href: "/admin/testemunhos", label: "Testemunhos", admin: true },
  { href: "/admin/faq", label: "Perguntas frequentes", admin: true },
  { href: "/admin/configuracoes", label: "Configurações", admin: true, group: "Administração" },
  { href: "/admin/utilizadores", label: "Utilizadores", admin: true },
  { href: "/admin/rgpd", label: "RGPD", admin: true },
  { href: "/admin/auditoria", label: "Registo de atividade", admin: true },
];

export function adminPage(ctx: ACtx, title: string, body: Raw, opts: { status?: number; flash?: string | null } = {}) {
  const u = ctx.user;
  const path = ctx.url.pathname;
  const flash = opts.flash ?? ctx.url.searchParams.get("ok");
  const isCurrent = (h: string) => (h === "/admin" ? path === "/admin" : path === h || path.startsWith(h + "/"));
  const out = html`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Painel FGS</title><meta name="robots" content="noindex, nofollow"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/css/admin.css?v=2"></head>
<body data-csrf="${u.csrf}">
<div class="shell">
<aside class="side">
  <a class="side-brand" href="/admin">FGS <span>Painel</span></a>
  <details class="side-nav" open><summary>Menu</summary>
  <nav>${NAV.filter((n) => !n.admin || u.role === "admin").map((n) => html`${n.group ? html`<p class="nav-group">${n.group}</p>` : ""}<a href="${n.href}"${isCurrent(n.href) ? raw(' aria-current="page"') : ""}>${n.label}</a>`)}</nav>
  </details>
  <div class="side-user"><p><strong>${u.name || u.email}</strong><span>${u.role === "admin" ? "Administrador" : "Colaborador"}</span></p>
  <form method="post" action="/admin/logout"><input type="hidden" name="_csrf" value="${u.csrf}"><button class="link">Terminar sessão</button></form>
  <a href="/" target="_blank" rel="noopener">Ver site ↗</a></div>
</aside>
<main class="main">
  ${flash ? html`<p class="flash" role="status">${flash}</p>` : ""}
  ${body}
</main>
</div>
<script src="/js/admin.js?v=1" defer></script>
</body></html>`;
  return page(out, { status: opts.status, noindex: true, headers: { "Cache-Control": "no-store" },
    csp: "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'self' https://accounts.google.com; base-uri 'self'; frame-ancestors 'none'" });
}

export const csrf = (ctx: ACtx) => html`<input type="hidden" name="_csrf" value="${ctx.user.csrf}">`;

export function loginPage(msg: string | null, devLogin: boolean, googleReady: boolean) {
  return page(html`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Entrar · Painel FGS</title><meta name="robots" content="noindex, nofollow"><link rel="stylesheet" href="/css/admin.css?v=2"></head>
<body class="login"><main class="login-box">
<p class="side-brand">FGS <span>Painel</span></p>
<h1>Área reservada</h1>
<p>Acesso exclusivo à equipa FitGroupStudio.</p>
${msg ? html`<p class="flash error" role="alert">${msg}</p>` : ""}
<button type="button" class="btn btn-primary btn-block" data-passkey-login>Entrar com chave de acesso</button>
<p data-passkey-msg class="small">Use a impressão digital, o rosto ou o PIN do dispositivo onde registou a sua chave.</p>
${googleReady ? html`<a class="btn btn-block" href="/admin/auth/google">Entrar com Google</a>` : ""}
${devLogin ? html`<form method="post" action="/admin/auth/dev" class="dev"><p class="small">Modo de desenvolvimento local</p><input name="email" type="email" placeholder="email" required><button class="btn">Entrar (dev)</button></form>` : ""}
<p class="small">Sem palavras-passe: o site guarda apenas a parte pública da sua chave de acesso. Não tem acesso? Peça um convite a um administrador.</p>
</main><script src="/js/passkey.js?v=1" defer></script></body></html>`, { noindex: true, headers: { "Cache-Control": "no-store" } });
}

export function pager(url: URL, page: number, hasMore: boolean) {
  const mk = (p: number) => { const u = new URL(url); u.searchParams.set("p", String(p)); u.searchParams.delete("ok"); return u.pathname + u.search; };
  if (page <= 1 && !hasMore) return "";
  return html`<nav class="pager">${page > 1 ? html`<a href="${mk(page - 1)}">← Anterior</a>` : html`<span></span>`}<span>Página ${page}</span>${hasMore ? html`<a href="${mk(page + 1)}">Seguinte →</a>` : html`<span></span>`}</nav>`;
}

export function invitePage(info: any, token: string) {
  const ok = info && !info.used_at && info.active && info.expires_at > new Date().toISOString();
  return page(html`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Convite · Painel FGS</title><meta name="robots" content="noindex, nofollow"><link rel="stylesheet" href="/css/admin.css?v=2"></head>
<body class="login"><main class="login-box">
<p class="side-brand">FGS <span>Painel</span></p>
${ok ? html`<h1>Criar a sua chave de acesso</h1>
<p>Olá${info.name ? html` <strong>${info.name}</strong>` : ""}! Foi convidado para o painel do FitGroupStudio como <strong>${info.role === "admin" ? "administrador" : "colaborador"}</strong>.</p>
<p>Vai criar uma chave de acesso neste dispositivo: o telemóvel ou o computador pede a impressão digital, o rosto ou o PIN. Não há palavra-passe para decorar.</p>
<label for="lb" class="small">Nome do dispositivo (opcional)</label><input id="lb" data-passkey-label maxlength="60" placeholder="Ex.: iPhone da receção">
<button type="button" class="btn btn-primary btn-block" data-passkey-register data-token="${token}">Criar chave de acesso</button>
<p data-passkey-msg class="small">Este convite só pode ser usado uma vez.</p>`
  : html`<h1>Convite inválido</h1><p>Este convite já foi usado ou expirou. Peça um novo a um administrador do painel.</p><a class="btn btn-block" href="/admin/login">Ir para a entrada</a>`}
</main><script src="/js/passkey.js?v=1" defer></script></body></html>`, { noindex: true, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
