// CRUD genérico para as tabelas de conteúdo (modalidades, planos, serviços, instrutores, campanhas, testemunhos, FAQ, horários).
import { checkCsrf, requireRole } from "../lib/auth";
import { all, audit, first } from "../lib/db";
import { html, raw, Raw } from "../lib/html";
import { euro, HttpError, readForm, redirect, slugify, str } from "../lib/util";
import { ACtx, adminPage, csrf } from "./layout";

export interface Field {
  name: string; label: string;
  type: "text" | "textarea" | "number" | "money" | "checkbox" | "select" | "image" | "date" | "time" | "slug" | "tags" | "color";
  required?: boolean; help?: string; max?: number; min?: number; rows?: number;
  options?: [string, string][] | ((ctx: ACtx) => Promise<[string, string][]>);
}
export interface CrudDef {
  table: string; path: string; title: string; singular: string;
  list: [string, string, ((r: any) => unknown)?][];
  fields: Field[];
  order: string;
  remove: "delete" | "archive" | "none";
  listSql?: string;
  validate?: (data: Record<string, any>, ctx: ACtx, id: number | null) => Promise<string | null>;
  intro?: string;
  newDefaults?: Record<string, any>;
}

async function opts(f: Field, ctx: ACtx) { return typeof f.options === "function" ? await f.options(ctx) : f.options || []; }

export async function fieldInput(f: Field, value: any, ctx: ACtx): Promise<Raw> {
  const id = `f-${f.name}`;
  const req = f.required ? raw(" required") : "";
  const help = f.help ? html`<p class="hint">${f.help}</p>` : "";
  const v = value ?? "";
  switch (f.type) {
    case "textarea": return html`<div class="field"><label for="${id}">${f.label}</label><textarea id="${id}" name="${f.name}" rows="${f.rows || 4}"${req}>${v}</textarea>${help}</div>`;
    case "checkbox": return html`<div class="field"><label class="check"><input type="checkbox" name="${f.name}" value="1"${v == 1 ? raw(" checked") : ""}> ${f.label}</label>${help}</div>`;
    case "money": return html`<div class="field"><label for="${id}">${f.label} (€)</label><input id="${id}" name="${f.name}" inputmode="decimal" value="${v === "" || v === null ? "" : (Number(v) / 100).toFixed(2).replace(".", ",")}"${req}>${help}</div>`;
    case "number": return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" type="number" name="${f.name}" value="${v}"${f.min !== undefined ? raw(` min="${f.min}"`) : ""}${f.max !== undefined ? raw(` max="${f.max}"`) : ""}${req}>${help}</div>`;
    case "date": return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" type="date" name="${f.name}" value="${v}"${req}>${help}</div>`;
    case "time": return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" type="time" name="${f.name}" value="${v}"${req}>${help}</div>`;
    case "color": return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" type="color" name="${f.name}" value="${v || "#ff5a1f"}">${help}</div>`;
    case "select": {
      const o = await opts(f, ctx);
      return html`<div class="field"><label for="${id}">${f.label}</label><select id="${id}" name="${f.name}"${req}>${f.required ? "" : html`<option value="">—</option>`}${o.map(([k, l]) => html`<option value="${k}"${String(v) === k ? raw(" selected") : ""}>${l}</option>`)}</select>${help}</div>`;
    }
    case "tags": {
      const o = await opts(f, ctx);
      const set = new Set(String(v).split(",").filter(Boolean));
      return html`<fieldset class="field tags-field"><legend>${f.label}</legend>${o.map(([k, l]) => html`<label class="check"><input type="checkbox" name="${f.name}" value="${k}"${set.has(k) ? raw(" checked") : ""}> ${l}</label>`)}${help}</fieldset>`;
    }
    case "image": return imageField(f.name, f.label, v, f.help);
    default: return html`<div class="field"><label for="${id}">${f.label}</label><input id="${id}" name="${f.name}" value="${v}" maxlength="${f.max || 200}"${req}>${help}</div>`;
  }
}

export function imageField(name: string, label: string, value: string, help?: string) {
  return html`<div class="field image-field" data-image-field>
  <p class="label">${label}</p>
  <div class="img-preview">${value ? html`<img src="/media/${value}" alt="">` : html`<span>Sem imagem</span>`}</div>
  <input type="hidden" name="${name}" value="${value || ""}">
  <div class="row"><label class="btn btn-small">Carregar imagem<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-upload></label>
  <button type="button" class="btn btn-small btn-ghost" data-clear>Remover</button></div>
  <p class="hint">${help || "A imagem é redimensionada automaticamente (máx. 1600 px) antes de ser guardada."}</p>
</div>`;
}

function parseValue(f: Field, form: Map<string, string>, all: Map<string, string[]>): any {
  const raw = form.get(f.name) ?? "";
  switch (f.type) {
    case "checkbox": return raw === "1" ? 1 : 0;
    case "number": { if (raw.trim() === "") return f.required ? NaN : null; const n = Number(raw); return Number.isFinite(n) ? Math.round(n) : NaN; }
    case "money": { if (raw.trim() === "") return f.required ? NaN : null; const n = Number(raw.replace(/\s|€/g, "").replace(",", ".")); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN; }
    case "tags": return (all.get(f.name) || []).join(",");
    case "slug": return slugify(raw || form.get("name") || "");
    case "time": return /^\d{2}:\d{2}$/.test(raw) ? raw : (f.required ? NaN : null);
    case "date": return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
    case "image": return /^[a-f0-9]{64}$/.test(raw) ? raw : null;
    case "color": return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : null;
    default: { const s = raw.trim().slice(0, f.type === "textarea" ? 8000 : f.max || 200); return s === "" ? null : s; }
  }
}

export async function crudList(ctx: ACtx, d: CrudDef) {
  requireRole(ctx.user, "admin");
  const rows = await all(ctx.env, d.listSql || `SELECT * FROM ${d.table} ORDER BY ${d.order}`);
  return adminPage(ctx, d.title, html`
<header class="page-title"><h1>${d.title}</h1><a class="btn btn-primary" href="${d.path}/novo">Adicionar ${d.singular}</a></header>
${d.intro ? html`<p class="intro">${d.intro}</p>` : ""}
<div class="table-wrap"><table class="table">
<thead><tr>${d.list.map(([, l]) => html`<th>${l}</th>`)}<th></th></tr></thead>
<tbody>${rows.map((r: any) => html`<tr${r.active === 0 || r.archived === 1 || r.published === 0 ? raw(' class="muted"') : ""}>${d.list.map(([k, , fmt]) => html`<td>${fmt ? fmt(r) : r[k]}</td>`)}<td class="actions"><a href="${d.path}/${r.id}">Editar</a></td></tr>`)}
${rows.length ? "" : html`<tr><td colspan="${d.list.length + 1}" class="empty">Ainda não há registos.</td></tr>`}</tbody></table></div>`);
}

export async function crudForm(ctx: ACtx, d: CrudDef, id: number | null, err?: string, values?: Record<string, any>) {
  requireRole(ctx.user, "admin");
  const row = values || (id ? await first<any>(ctx.env, `SELECT * FROM ${d.table} WHERE id = ?`, id) : { ...(d.newDefaults || {}) });
  if (id && !row) throw new HttpError(404, "Registo não encontrado.");
  const inputs = [];
  for (const f of d.fields) inputs.push(await fieldInput(f, row?.[f.name], ctx));
  return adminPage(ctx, `${id ? "Editar" : "Novo"} ${d.singular}`, html`
<header class="page-title"><h1>${id ? `Editar ${d.singular}` : `Adicionar ${d.singular}`}</h1><a href="${d.path}">← Voltar à lista</a></header>
${err ? html`<p class="flash error" role="alert">${err}</p>` : ""}
<form method="post" action="${d.path}/${id || "novo"}" class="card form-grid">${csrf(ctx)}
${inputs}
<div class="form-actions"><button class="btn btn-primary">Guardar</button></div>
</form>
${id && d.remove !== "none" ? html`<form method="post" action="${d.path}/${id}/remover" class="danger-zone" data-confirm="${d.remove === "delete" ? "Eliminar definitivamente este registo?" : "Arquivar este registo? Deixa de aparecer no site."}">${csrf(ctx)}
<button class="btn btn-danger">${d.remove === "delete" ? "Eliminar" : "Arquivar"} ${d.singular}</button></form>` : ""}`, { status: err ? 422 : 200 });
}

export async function crudSave(ctx: ACtx, d: CrudDef, id: number | null) {
  requireRole(ctx.user, "admin");
  const fd = await ctx.req.formData();
  const form = new Map<string, string>();
  const multi = new Map<string, string[]>();
  for (const [k, v] of fd.entries()) if (typeof v === "string") { form.set(k, v); multi.set(k, [...(multi.get(k) || []), v]); }
  checkCsrf(ctx.req, ctx.url, ctx.user, form);
  const data: Record<string, any> = {};
  for (const f of d.fields) {
    const v = parseValue(f, form, multi);
    if (Number.isNaN(v) || (f.required && (v === null || v === ""))) return crudForm(ctx, d, id, `Verifique o campo "${f.label}".`, { ...Object.fromEntries(form), id });
    if (f.type === "select" && v !== null) {
      const o = await opts(f, ctx);
      if (!o.some(([k]) => k === String(v))) return crudForm(ctx, d, id, `Valor inválido em "${f.label}".`, { ...Object.fromEntries(form), id });
    }
    data[f.name] = v;
  }
  const verr = d.validate ? await d.validate(data, ctx, id) : null;
  if (verr) return crudForm(ctx, d, id, verr, { ...data, id });
  const cols = Object.keys(data);
  try {
    if (id) {
      await ctx.env.DB.prepare(`UPDATE ${d.table} SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`).bind(...cols.map((c) => data[c]), id).run();
    } else {
      const r = await ctx.env.DB.prepare(`INSERT INTO ${d.table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")}) RETURNING id`).bind(...cols.map((c) => data[c])).first<any>();
      id = r.id;
    }
  } catch (e: any) {
    const msg = String(e?.message || e);
    return crudForm(ctx, d, id, msg.includes("UNIQUE") ? "Já existe um registo com o mesmo identificador (slug/código/email)." : "Não foi possível guardar. Verifique os dados.", { ...data, id });
  }
  await audit(ctx.env, ctx.user.id, id ? "editar" : "criar", d.table, id!);
  return redirect(`${d.path}?ok=${encodeURIComponent("Alterações guardadas.")}`);
}

export async function crudRemove(ctx: ACtx, d: CrudDef, id: number) {
  requireRole(ctx.user, "admin");
  const form = await readForm(ctx.req);
  checkCsrf(ctx.req, ctx.url, ctx.user, form);
  if (d.remove === "delete") await ctx.env.DB.prepare(`DELETE FROM ${d.table} WHERE id = ?`).bind(id).run();
  else if (d.remove === "archive") await ctx.env.DB.prepare(`UPDATE ${d.table} SET archived = 1, active = 0 WHERE id = ?`).bind(id).run();
  await audit(ctx.env, ctx.user.id, d.remove === "delete" ? "eliminar" : "arquivar", d.table, id);
  return redirect(`${d.path}?ok=${encodeURIComponent(d.remove === "delete" ? "Registo eliminado." : "Registo arquivado.")}`);
}

export const yesNo = (v: any) => (v ? "Sim" : "Não");
export const money = (v: any) => euro(v);
export { str };
