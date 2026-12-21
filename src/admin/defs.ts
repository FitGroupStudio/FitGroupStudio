import { all, first } from "../lib/db";
import { html } from "../lib/html";
import { euro, FILTER_GOALS, PERIODS, CATEGORIES, WEEKDAYS } from "../lib/util";
import type { CrudDef } from "./crud";
import { money, yesNo } from "./crud";
import type { ACtx } from "./layout";

const classOptions = async (ctx: ACtx) => (await all(ctx.env, "SELECT id, name FROM class_types WHERE archived = 0 ORDER BY name")).map((r: any) => [String(r.id), r.name] as [string, string]);
const instructorOptions = async (ctx: ACtx) => (await all(ctx.env, "SELECT id, name FROM instructors WHERE active = 1 ORDER BY name")).map((r: any) => [String(r.id), r.name] as [string, string]);
const planOptions = async (ctx: ACtx) => (await all(ctx.env, "SELECT id, name FROM membership_plans ORDER BY sort")).map((r: any) => [String(r.id), r.name] as [string, string]);
const goalOpts = Object.entries(FILTER_GOALS) as [string, string][];

export const DEFS: Record<string, CrudDef> = {
  modalidades: {
    table: "class_types", path: "/admin/modalidades", title: "Modalidades", singular: "modalidade", order: "archived, sort, name", remove: "archive",
    listSql: "SELECT t.*, (SELECT COUNT(*) FROM class_schedules s WHERE s.class_type_id = t.id AND s.published = 1) AS n FROM class_types t ORDER BY archived, sort, name",
    intro: "As modalidades inativas ou arquivadas deixam de aparecer no site. Os filtros por objetivo usam as etiquetas escolhidas.",
    list: [["name", "Nome"], ["intensity", "Intensidade"], ["duration_min", "Duração", (r) => `${r.duration_min} min`], ["n", "Aulas/semana"], ["active", "Ativa", (r) => (r.archived ? "Arquivada" : yesNo(r.active))]],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true, max: 60 },
      { name: "slug", label: "Endereço (slug)", type: "slug", help: "Gerado a partir do nome se ficar vazio. Ex.: treino-funcional" },
      { name: "summary", label: "Resumo (uma frase)", type: "text", max: 160 },
      { name: "description", label: "Descrição", type: "textarea" },
      { name: "objectives", label: "Objetivos (um por linha)", type: "textarea" },
      { name: "benefits", label: "Benefícios (um por linha)", type: "textarea" },
      { name: "category", label: "Categoria (cor no horário)", type: "select", options: Object.entries(CATEGORIES) as [string, string][] },
      { name: "goals", label: "Filtros por objetivo", type: "tags", options: goalOpts },
      { name: "intensity", label: "Intensidade (1 a 5)", type: "number", min: 1, max: 5, required: true },
      { name: "duration_min", label: "Duração habitual (minutos)", type: "number", min: 5, max: 180, required: true },
      { name: "photo_id", label: "Fotografia", type: "image" },
      { name: "sort", label: "Ordem", type: "number" },
      { name: "active", label: "Ativa (visível no site)", type: "checkbox" },
    ],
    newDefaults: { intensity: 3, duration_min: 30, active: 1, sort: 50 },
    validate: async (d) => { d.archived = 0; if (d.intensity < 1 || d.intensity > 5) return "A intensidade tem de estar entre 1 e 5."; return null; },
  },
  horarios: {
    table: "class_schedules", path: "/admin/horarios", title: "Horários", singular: "aula", order: "weekday, start_time", remove: "delete",
    listSql: "SELECT s.*, t.name AS tname, i.name AS iname FROM class_schedules s JOIN class_types t ON t.id = s.class_type_id LEFT JOIN instructors i ON i.id = s.instructor_id ORDER BY s.weekday, s.start_time",
    intro: "Horário semanal informativo apresentado no site. As reservas e vagas continuam a ser geridas no Regybox.",
    list: [["weekday", "Dia", (r) => WEEKDAYS[r.weekday]], ["start_time", "Hora"], ["tname", "Modalidade"], ["iname", "Instrutor"], ["duration_min", "Duração", (r) => `${r.duration_min} min`], ["published", "Publicada", (r) => yesNo(r.published)]],
    fields: [
      { name: "weekday", label: "Dia da semana", type: "select", required: true, options: [1, 2, 3, 4, 5, 6, 7].map((d) => [String(d), WEEKDAYS[d]] as [string, string]) },
      { name: "start_time", label: "Hora de início", type: "time", required: true },
      { name: "class_type_id", label: "Modalidade", type: "select", required: true, options: classOptions },
      { name: "instructor_id", label: "Instrutor", type: "select", options: instructorOptions },
      { name: "duration_min", label: "Duração (minutos)", type: "number", min: 5, max: 180, required: true },
      { name: "availability", label: "Disponibilidade (nota informativa)", type: "text", help: "Ex.: 12 bicicletas. Não indique vagas em tempo real." },
      { name: "published", label: "Publicada no site", type: "checkbox" },
    ],
    newDefaults: { duration_min: 30, published: 1 },
  },
  instrutores: {
    table: "instructors", path: "/admin/instrutores", title: "Instrutores", singular: "instrutor", order: "sort, name", remove: "delete",
    list: [["name", "Nome"], ["role_title", "Função"], ["show_public", "Visível no site", (r) => yesNo(r.show_public)], ["active", "Ativo", (r) => yesNo(r.active)]],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true },
      { name: "role_title", label: "Função", type: "text" },
      { name: "bio", label: "Apresentação curta", type: "textarea", rows: 3 },
      { name: "photo_id", label: "Fotografia", type: "image", help: "Publique apenas com autorização do instrutor." },
      { name: "show_public", label: "Mostrar no site (equipa e horários)", type: "checkbox" },
      { name: "active", label: "Ativo", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" },
    ],
    newDefaults: { active: 1, show_public: 1, sort: 50 },
  },
  planos: {
    table: "membership_plans", path: "/admin/planos", title: "Planos e mensalidades", singular: "plano", order: "sort", remove: "none",
    intro: "Desative um plano para o retirar do site sem perder o histórico de conversões.",
    list: [["name", "Plano"], ["price_cents", "Preço", (r) => `${euro(r.price_cents)}/${PERIODS[r.period]}`], ["commitment", "Fidelização"], ["active", "Ativo", (r) => yesNo(r.active)]],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true },
      { name: "slug", label: "Endereço (slug)", type: "slug" },
      { name: "tagline", label: "Frase curta", type: "text" },
      { name: "price_cents", label: "Preço atual", type: "money", required: true },
      { name: "next_price_cents", label: "Próximo preço (opcional)", type: "money", help: "Preço que entra em vigor na data abaixo. Até lá o site mostra os dois preços e a campanha de mudança de preço." },
      { name: "next_price_from", label: "Data em que o próximo preço entra em vigor", type: "date", help: "A partir das 00:00 (hora de Lisboa) deste dia o próximo preço passa a ser o atual, automaticamente." },
      { name: "period", label: "Periodicidade", type: "select", required: true, options: Object.entries(PERIODS).map(([k, v]) => [k, v] as [string, string]) },
      { name: "hours_included", label: "Horários incluídos", type: "text" },
      { name: "classes_included", label: "Modalidades incluídas", type: "text" },
      { name: "commitment", label: "Fidelização", type: "text" },
      { name: "benefits", label: "Benefícios (um por linha)", type: "textarea" },
      { name: "conditions", label: "Condições", type: "textarea", rows: 3 },
      { name: "highlight", label: "Destacar este plano", type: "checkbox" },
      { name: "active", label: "Ativo (visível no site)", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" },
    ],
    newDefaults: { period: "mensal", active: 1, sort: 50 },
  },
  servicos: {
    table: "services", path: "/admin/servicos", title: "Treino personalizado", singular: "serviço", order: "sort", remove: "none",
    list: [["name", "Serviço"], ["price_from_cents", "Desde", (r) => (r.price_from_cents ? money(r.price_from_cents) : "Sob consulta")], ["active", "Ativo", (r) => yesNo(r.active)]],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true },
      { name: "slug", label: "Endereço (slug)", type: "slug" },
      { name: "summary", label: "Resumo", type: "text", max: 200 },
      { name: "description", label: "Descrição", type: "textarea" },
      { name: "features", label: "O que inclui (um por linha)", type: "textarea" },
      { name: "benefits", label: "Benefícios (um por linha)", type: "textarea" },
      { name: "headline", label: "Título da apresentação", type: "text", max: 120 },
      { name: "audience", label: "Indicado para", type: "textarea", rows: 2 },
      { name: "conditions", label: "Funcionamento (sem preços)", type: "textarea", rows: 3, help: "O site não mostra preços de treino personalizado." },
      { name: "whatsapp_message", label: "Mensagem de WhatsApp deste serviço", type: "textarea", rows: 3 },
      { name: "photo_id", label: "Fotografia", type: "image" },
      { name: "active", label: "Ativo", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" },
    ],
    newDefaults: { active: 1, sort: 50 },
  },
  campanhas: {
    table: "campaigns", path: "/admin/campanhas", title: "Campanhas", singular: "campanha", order: "active DESC, id DESC", remove: "delete",
    listSql: "SELECT c.*, (SELECT COUNT(*) FROM leads l WHERE l.campaign_id = c.id) AS leads, (SELECT COUNT(*) FROM leads l WHERE l.campaign_id = c.id AND l.status = 'convertido') AS conv FROM campaigns c ORDER BY active DESC, id DESC",
    intro: "Use o código da campanha como utm_campaign nas ligações (ex.: ?utm_source=instagram&utm_campaign=janeiro2027). Os leads ficam associados automaticamente.",
    list: [["name", "Campanha"], ["code", "Código (utm_campaign)"], ["leads", "Leads"], ["conv", "Sócios"], ["active", "Ativa", (r) => yesNo(r.active)],
      ["links", "Ligações para partilhar", (r) => html`<details><summary>Ver</summary><ul class="utm-links">${[["instagram", "social"], ["facebook", "social"], ["whatsapp", "mensagem"], ["cartaz", "offline"]].map(([src, med]) =>
        html`<li><span class="small">${src}</span><input readonly value="/aula-experimental?utm_source=${src}&utm_medium=${med}&utm_campaign=${r.code}" data-utm></li>`)}</ul></details>`]],
    fields: [
      { name: "name", label: "Nome", type: "text", required: true },
      { name: "code", label: "Código (utm_campaign)", type: "slug", required: true, help: "Só letras, números e hífenes." },
      { name: "description", label: "Descrição interna", type: "textarea", rows: 3 },
      { name: "plan_id", label: "Plano associado", type: "select", options: planOptions },
      { name: "banner_text", label: "Faixa no topo do site (opcional)", type: "text", max: 160 },
      { name: "starts_on", label: "Início", type: "date" },
      { name: "ends_on", label: "Fim", type: "date" },
      { name: "active", label: "Ativa", type: "checkbox" },
    ],
    newDefaults: { active: 1 },
  },
  testemunhos: {
    table: "testimonials", path: "/admin/testemunhos", title: "Testemunhos", singular: "testemunho", order: "sort", remove: "delete",
    intro: "Publique apenas testemunhos reais, com autorização escrita do autor. Sem autorização confirmada, o testemunho não aparece no site.",
    list: [["author", "Autor"], ["quote", "Testemunho", (r) => String(r.quote).slice(0, 80)], ["consent_confirmed", "Autorização", (r) => yesNo(r.consent_confirmed)], ["active", "Ativo", (r) => yesNo(r.active)]],
    fields: [
      { name: "author", label: "Nome do autor", type: "text", required: true },
      { name: "detail", label: "Detalhe (ex.: Sócia desde 2023)", type: "text" },
      { name: "quote", label: "Testemunho", type: "textarea", required: true },
      { name: "photo_id", label: "Fotografia (opcional)", type: "image" },
      { name: "consent_confirmed", label: "Confirmo que o autor autorizou a publicação", type: "checkbox" },
      { name: "active", label: "Ativo", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" },
    ],
    newDefaults: { active: 1, sort: 50 },
  },
  faq: {
    table: "faqs", path: "/admin/faq", title: "Perguntas frequentes", singular: "pergunta", order: "sort", remove: "delete",
    list: [["category", "Tema"], ["question", "Pergunta"], ["active", "Ativa", (r) => yesNo(r.active)]],
    fields: [
      { name: "category", label: "Tema", type: "text", required: true },
      { name: "question", label: "Pergunta", type: "text", required: true, max: 200 },
      { name: "answer", label: "Resposta", type: "textarea", required: true },
      { name: "active", label: "Ativa", type: "checkbox" },
      { name: "sort", label: "Ordem", type: "number" },
    ],
    newDefaults: { active: 1, sort: 50, category: "Geral" },
  },
};

export async function slugTaken(ctx: ACtx, table: string, col: string, val: string, id: number | null) {
  return !!(await first(ctx.env, `SELECT id FROM ${table} WHERE ${col} = ? AND id <> ?`, val, id || 0));
}
export { html };
