// Automatizações comerciais gratuitas (código próprio, sem serviços pagos).
// Criam tarefas de seguimento no CRM; nunca contactam clientes automaticamente.
import { all } from "./db";
import type { Env } from "./util";

const H = 3600e3;
export const inHours = (h: number, from = Date.now()) => new Date(from + h * H).toISOString();

export function taskStmt(env: Env, leadId: string, title: string, dueIso: string, assignee: number | null = null) {
  return env.DB.prepare(
    "INSERT INTO lead_tasks (lead_id, title, due_at, assignee_id) SELECT ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM lead_tasks WHERE lead_id = ? AND title = ? AND done_at IS NULL)"
  ).bind(leadId, title, dueIso, assignee, leadId, title);
}

export const AUTO = {
  novo: "Contactar novo lead (até 24 h)",
  confirmar: "Confirmar presença na aula experimental",
  posAula: "Seguimento pós-aula experimental",
  faltou: "Remarcar aula experimental (faltou)",
  semResposta: "Voltar a contactar (sem resposta há 5 dias)",
  negociacao: "Fechar proposta de adesão",
};

// Corre no cron diário: cria tarefas para leads parados e envia resumo opcional (sem dados pessoais).
export async function dailyAutomation(env: Env, base: string) {
  const fiveDays = new Date(Date.now() - 5 * 24 * H).toISOString();
  const stale = await all<any>(env,
    `SELECT id, owner_id, status FROM leads WHERE anonymized_at IS NULL AND status IN ('aguarda_resposta','contactado','negociacao') AND updated_at < ?
     AND NOT EXISTS (SELECT 1 FROM lead_tasks t WHERE t.lead_id = leads.id AND t.done_at IS NULL) LIMIT 200`, fiveDays);
  const stmts = stale.map((l) => taskStmt(env, l.id, l.status === "negociacao" ? AUTO.negociacao : AUTO.semResposta, inHours(6), l.owner_id));
  if (stmts.length) await env.DB.batch(stmts);

  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    const [n] = await all<any>(env, `SELECT
      (SELECT COUNT(*) FROM leads WHERE status = 'novo' AND anonymized_at IS NULL) AS novos,
      (SELECT COUNT(*) FROM lead_tasks WHERE done_at IS NULL AND due_at < ?) AS atrasadas,
      (SELECT COUNT(*) FROM booking_requests WHERE status = 'agendada' AND scheduled_at >= ? AND scheduled_at < ?) AS aulas_hoje`,
      new Date().toISOString(), new Date().toISOString(), inHours(24));
    if (n && (n.novos || n.atrasadas || n.aulas_hoje)) {
      const text = `Resumo FGS: ${n.novos} lead(s) novo(s), ${n.atrasadas} tarefa(s) em atraso, ${n.aulas_hoje} aula(s) experimental(is) nas próximas 24 h.\n${base}/admin/tarefas`;
      try {
        await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
        });
      } catch { /* opcional */ }
    }
  }
  return stale.length;
}
