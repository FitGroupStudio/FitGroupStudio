// Fonte única dos preços dos planos e da campanha de mudança de preço.
// Cada plano tem o preço atual (price_cents) e, opcionalmente, o próximo preço (next_price_cents)
// com a data em que entra em vigor (next_price_from, hora de Lisboa). Tudo o que o site mostra
// sobre preços, datas e urgência é calculado aqui, a partir desses campos.
import { lisbonLocalToIso, lisbonParts } from "./util";

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function longDate(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
}
function dayBefore(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export interface PlanPrice {
  current: number;            // preço em vigor hoje (cêntimos)
  future: number | null;      // preço que vai entrar em vigor (null se não houver mudança agendada)
  futureFrom: string | null;  // AAAA-MM-DD
  diff: number | null;        // future - current
}

export function planPrice(p: any, today = lisbonParts().day): PlanPrice {
  const scheduled = p.next_price_cents !== null && p.next_price_cents !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(p.next_price_from || "");
  if (scheduled && today >= p.next_price_from) return { current: p.next_price_cents, future: null, futureFrom: null, diff: null };
  if (scheduled) return { current: p.price_cents, future: p.next_price_cents, futureFrom: p.next_price_from, diff: p.next_price_cents - p.price_cents };
  return { current: p.price_cents, future: null, futureFrom: null, diff: null };
}

export interface PriceCampaign {
  changeFrom: string;     // dia em que os novos preços entram em vigor
  lastDay: string;        // último dia com os preços atuais
  changeLabel: string;    // "1 de fevereiro de 2027"
  lastDayLabel: string;   // "31 de janeiro de 2027"
  deadlineIso: string;    // instante exato (UTC) em que termina: 00:00 de Lisboa do dia da mudança
}

// Campanha ativa enquanto houver pelo menos um plano com mudança de preço agendada e ainda não em vigor.
export function priceCampaign(plans: any[], settings: Record<string, string>, today = lisbonParts().day): PriceCampaign | null {
  if (settings.price_campaign === "0") return null;
  const dates = plans.map((p) => planPrice(p, today)).filter((x) => x.future !== null && x.futureFrom).map((x) => x.futureFrom as string).sort();
  if (!dates.length) return null;
  const changeFrom = dates[0];
  const lastDay = dayBefore(changeFrom);
  return { changeFrom, lastDay, changeLabel: longDate(changeFrom), lastDayLabel: longDate(lastDay), deadlineIso: lisbonLocalToIso(`${changeFrom}T00:00`) || `${changeFrom}T00:00:00Z` };
}
