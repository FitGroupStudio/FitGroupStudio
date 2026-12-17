import { checkCsrf, currentUser, destroySession, finishGoogle, loginEmail, startGoogle } from "../lib/auth";
import { HttpError, readForm, redirect } from "../lib/util";
import type { Env } from "../lib/util";
import { crudForm, crudList, crudRemove, crudSave } from "./crud";
import { dashboard, funnelPage, tasksPage } from "./dashboard";
import { DEFS, slugTaken } from "./defs";
import { ACtx, invitePage, loginPage } from "./layout";
import { createInvite, inviteInfo, loginOptions, loginVerify, registerOptions, registerVerify } from "../lib/passkey";
import {
  bookingStatus, leadAnonymize, leadCreate, leadDetail, leadExportJson, leadFollowUp, leadInteraction, leadNewForm, leadsCsv, leadsList, leadStatus, leadTask,
  leadWithdrawMarketing, taskDone,
} from "./leads";
import {
  auditPage, userInvite, contactAction, contactsList, contentPage, contentSave, gdprClose, gdprCreate, gdprPage, mediaUpload, settingsPage, settingsSave, userCreate, usersPage, userUpdate,
} from "./other";

// Garantir slugs/códigos únicos nas definições CRUD
const origModalidades = DEFS.modalidades.validate!;
DEFS.modalidades.validate = async (d, ctx, id) => {
  const e = await origModalidades(d, ctx, id);
  if (e) return e;
  return (await slugTaken(ctx, "class_types", "slug", d.slug, id)) ? "Já existe uma modalidade com esse endereço." : null;
};
for (const [k, table] of [["planos", "membership_plans"], ["servicos", "services"]] as const) {
  DEFS[k].validate = async (d, ctx, id) => ((await slugTaken(ctx, table, "slug", d.slug, id)) ? "Já existe um registo com esse endereço." : null);
}
DEFS.campanhas.validate = async (d, ctx, id) => ((await slugTaken(ctx, "campaigns", "code", d.code, id)) ? "Já existe uma campanha com esse código." : null);

const isLocal = (url: URL) => url.hostname === "localhost" || url.hostname === "127.0.0.1";

export async function handleAdmin(req: Request, env: Env, url: URL, base: string): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, "") || "/admin";
  const m = req.method;
  const devLogin = env.DEV_LOGIN === "1" && isLocal(url);

  // Rotas sem sessão
  if (path === "/admin/login") return loginPage(url.searchParams.get("erro"), devLogin, !!env.GOOGLE_CLIENT_ID);
  if (path === "/admin/auth/google") return startGoogle(env, url);
  if (path === "/admin/auth/callback") {
    try { return await finishGoogle(req, env, url); }
    catch (e) { if (e instanceof HttpError) return redirect(`/admin/login?erro=${encodeURIComponent(e.message)}`); throw e; }
  }
  if (path === "/admin/auth/dev" && m === "POST") {
    if (!devLogin) return new Response("Not found", { status: 404 });
    const f = await readForm(req);
    try { return await loginEmail(env, url, (f.get("email") || "").toLowerCase().trim(), null); }
    catch (e) { if (e instanceof HttpError) return redirect(`/admin/login?erro=${encodeURIComponent(e.message)}`); throw e; }
  }

  // Chaves de acesso (passkeys)
  let pm: RegExpMatchArray | null;
  if ((pm = path.match(/^\/admin\/convite\/([A-Za-z0-9_-]{20,64})$/)) && m === "GET") return invitePage(await inviteInfo(env, pm[1]), pm[1]);
  if (path.startsWith("/admin/passkey/") && m === "POST") {
    try {
      if (path === "/admin/passkey/register/options") return await registerOptions(req, env, url);
      if (path === "/admin/passkey/register/verify") return await registerVerify(req, env, url);
      if (path === "/admin/passkey/login/options") return await loginOptions(req, env, url);
      if (path === "/admin/passkey/login/verify") return await loginVerify(req, env, url);
    } catch (e) {
      if (e instanceof HttpError) return new Response(JSON.stringify({ error: e.message }), { status: e.status, headers: { "Content-Type": "application/json" } });
      throw e;
    }
  }

  const user = await currentUser(req, env);
  if (!user) return m === "GET" ? redirect("/admin/login", 302) : new Response("Sessão expirada", { status: 401 });
  const ctx: ACtx = { env, req, url, user, base };

  if (path === "/admin/logout" && m === "POST") {
    const f = await readForm(req);
    checkCsrf(req, url, user, f);
    return redirect("/admin/login", 303, { "Set-Cookie": await destroySession(req, env, url) });
  }

  // Comercial (administradores e colaboradores)
  if (path === "/admin" && m === "GET") return dashboard(ctx);
  if (path === "/admin/funil") return funnelPage(ctx);
  if (path === "/admin/tarefas") return tasksPage(ctx);
  if (path === "/admin/leads") return leadsList(ctx);
  if (path === "/admin/leads.csv") return leadsCsv(ctx);
  if (path === "/admin/leads/novo") return m === "POST" ? leadCreate(ctx) : leadNewForm(ctx);
  let r: RegExpMatchArray | null;
  if ((r = path.match(/^\/admin\/leads\/([0-9a-f-]{36})(?:\/([a-z.-]+))?$/))) {
    const [, id, action] = r;
    if (!action && m === "GET") return leadDetail(ctx, id);
    if (m === "POST") {
      if (action === "estado") return leadStatus(ctx, id);
      if (action === "seguimento") return leadFollowUp(ctx, id);
      if (action === "interacao") return leadInteraction(ctx, id);
      if (action === "tarefa") return leadTask(ctx, id);
      if (action === "anonimizar") return leadAnonymize(ctx, id);
      if (action === "retirar-marketing") return leadWithdrawMarketing(ctx, id);
    }
    if (action === "dados.json" && m === "GET") return leadExportJson(ctx, id);
  }
  if ((r = path.match(/^\/admin\/tarefas\/(\d+)\/concluir$/)) && m === "POST") return taskDone(ctx, Number(r[1]));
  if ((r = path.match(/^\/admin\/aulas\/(\d+)$/)) && m === "POST") return bookingStatus(ctx, Number(r[1]));
  if (path === "/admin/contactos") return contactsList(ctx);
  if ((r = path.match(/^\/admin\/contactos\/(\d+)$/)) && m === "POST") return contactAction(ctx, Number(r[1]));

  // Administração (só administradores — verificado em cada função)
  if (path === "/admin/media" && m === "POST") return mediaUpload(ctx);
  if (path === "/admin/conteudos") return m === "POST" ? contentSave(ctx) : contentPage(ctx);
  if (path === "/admin/configuracoes") return m === "POST" ? settingsSave(ctx) : settingsPage(ctx);
  if (path === "/admin/utilizadores") return usersPage(ctx);
  if (path === "/admin/novo-dispositivo" && m === "POST") {
    const f = await readForm(req);
    checkCsrf(req, url, user, f);
    return redirect(`/admin/convite/${await createInvite(env, user.id, user.id, 1)}`);
  }
  if (path === "/admin/utilizadores/novo" && m === "POST") return userCreate(ctx);
  if ((r = path.match(/^\/admin\/utilizadores\/(\d+)$/)) && m === "POST") return userUpdate(ctx, Number(r[1]));
  if ((r = path.match(/^\/admin\/utilizadores\/(\d+)\/convite$/)) && m === "POST") return userInvite(ctx, Number(r[1]));
  if (path === "/admin/rgpd") return gdprPage(ctx);
  if (path === "/admin/rgpd/novo" && m === "POST") return gdprCreate(ctx);
  if ((r = path.match(/^\/admin\/rgpd\/(\d+)$/)) && m === "POST") return gdprClose(ctx, Number(r[1]));
  if (path === "/admin/auditoria") return auditPage(ctx);

  // CRUD genérico
  if ((r = path.match(/^\/admin\/([a-z]+)(?:\/(novo|\d+))?(?:\/(remover))?$/)) && DEFS[r[1]]) {
    const d = DEFS[r[1]];
    const id = r[2] && r[2] !== "novo" ? Number(r[2]) : null;
    if (!r[2]) return crudList(ctx, d);
    if (r[3] === "remover" && id && m === "POST") return crudRemove(ctx, d, id);
    if (m === "POST") return crudSave(ctx, d, id);
    return crudForm(ctx, d, id);
  }
  throw new HttpError(404, "Página não encontrada.");
}
