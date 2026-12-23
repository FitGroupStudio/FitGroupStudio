import { Raw } from "./html";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  PUBLIC_BASE_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  ADMIN_BOOTSTRAP_EMAIL?: string;
  HASH_SALT?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET?: string;
  DEV_LOGIN?: string; // apenas desenvolvimento local (.dev.vars); ignorado fora de localhost
}

export const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Strict-Transport-Security": "max-age=31536000",
};

export function page(body: Raw | string, init: { status?: number; headers?: Record<string, string>; noindex?: boolean; csp?: string } = {}) {
  const h: Record<string, string> = {
    "Content-Type": "text/html; charset=utf-8",
    ...SECURITY_HEADERS,
    "Content-Security-Policy":
      init.csp ||
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' https://challenges.cloudflare.com; frame-src https://www.google.com https://challenges.cloudflare.com; connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'",
    "X-Frame-Options": "DENY",
    ...(init.headers || {}),
  };
  if (init.noindex) h["X-Robots-Tag"] = "noindex, nofollow";
  return new Response(typeof body === "string" ? body : body.value, { status: init.status || 200, headers: h });
}

export const redirect = (to: string, status = 303, headers: Record<string, string> = {}) =>
  new Response(null, { status, headers: { Location: to, ...headers } });

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...SECURITY_HEADERS } });

export const nowIso = () => new Date().toISOString();

// Data/hora em Lisboa
const LIS = "Europe/Lisbon";
export function lisbonParts(d: Date = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: LIS, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const wd = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday as string] || 1;
  return { day: `${p.year}-${p.month}-${p.day}`, month: `${p.year}-${p.month}`, time: `${p.hour === "24" ? "00" : p.hour}:${p.minute}`, weekday: wd };
}
export function fmtDate(iso: string | null | undefined, withTime = false) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-PT", { timeZone: LIS, day: "2-digit", month: "2-digit", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(d);
}
// Converte "AAAA-MM-DDTHH:MM" (hora de Lisboa, vindo de <input type=datetime-local>) em ISO UTC.
export function lisbonLocalToIso(v: string | null | undefined): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v)) return null;
  const [d, t = "09:00"] = v.split("T");
  const guess = new Date(`${d}T${t}:00Z`);
  // descobrir o desvio de Lisboa nesse instante
  const lp = lisbonParts(guess);
  const asLis = new Date(`${lp.day}T${lp.time}:00Z`);
  const offset = asLis.getTime() - guess.getTime();
  return new Date(guess.getTime() - offset).toISOString();
}
export function isoToLisbonLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = lisbonParts(d);
  return `${p.day}T${p.time}`;
}

export const euro = (cents: number | null | undefined) =>
  cents === null || cents === undefined ? "" : new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(cents / 100);

export async function sha256(s: string | ArrayBuffer) {
  const data = typeof s === "string" ? new TextEncoder().encode(s) : s;
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export function randomToken(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export type Form = Map<string, string>;
export async function readForm(req: Request, maxBytes = 64 * 1024, maxValue = 5000): Promise<Form> {
  const len = Number(req.headers.get("content-length") || "0");
  if (len > maxBytes) throw new HttpError(413, "Pedido demasiado grande.");
  const fd = await req.formData();
  const m = new Map<string, string>();
  for (const [k, v] of fd.entries()) if (typeof v === "string") m.set(k, v.slice(0, maxValue));
  return m;
}
export const str = (f: Form, k: string, max = 200) => (f.get(k) || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
export const intOrNull = (v: string | null | undefined) => (v && /^\d+$/.test(v) ? parseInt(v, 10) : null);

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// Telemóvel português (aceita +351 / 00351 e espaços)
export function normalizePhone(v: string): string | null {
  let d = v.replace(/[\s().-]/g, "");
  if (d.startsWith("00")) d = "+" + d.slice(2);
  if (/^\+351[29]\d{8}$/.test(d)) return d;
  if (/^[29]\d{8}$/.test(d)) return "+351" + d;
  if (/^\+\d{8,15}$/.test(d)) return d; // números estrangeiros
  return null;
}
export const isEmail = (v: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(v);

export function slugify(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " e ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";
}

// Canal de origem a partir de UTM / referer (sem cookies)
export function detectChannel(utmSource: string, referrerHost: string): string {
  const s = (utmSource || "").toLowerCase();
  const r = (referrerHost || "").toLowerCase();
  const hit = (x: string) => s.includes(x) || r.includes(x);
  if (hit("instagram") || s === "ig") return "instagram";
  if (hit("facebook") || s === "fb" || s === "meta" || r === "fb.com" || r.endsWith(".fb.com") || r === "l.facebook.com") return "facebook";
  if (hit("tiktok")) return "tiktok";
  if (hit("whatsapp")) return "whatsapp";
  if (hit("google")) return "google";
  if (hit("bing") || hit("duckduckgo") || hit("ecosia")) return "pesquisa";
  if (s) return "campanha";
  if (r) return "referencia";
  return "direto";
}

export const STATUS: Record<string, string> = {
  novo: "Novo contacto",
  contactado: "Contactado",
  aguarda_resposta: "A aguardar resposta",
  aula_agendada: "Aula experimental agendada",
  aula_realizada: "Aula experimental realizada",
  negociacao: "Em negociação",
  convertido: "Convertido em sócio",
  nao_convertido: "Não convertido",
};
export const STATUS_ORDER = Object.keys(STATUS);
export const GOALS: Record<string, string> = {
  perder_peso: "Perder peso",
  tonificar: "Tonificar",
  condicao_fisica: "Melhorar condição física",
  forca: "Ganhar força",
  resistencia: "Melhorar resistência",
  mobilidade: "Melhorar mobilidade",
  comecar: "Começar a praticar exercício",
  outro: "Outro",
};
export const EXPERIENCE: Record<string, string> = {
  nunca: "Nunca treinei",
  parado: "Estou parado há algum tempo",
  ocasional: "Treino ocasionalmente",
  regular: "Treino regularmente",
};
export const PREFERRED_TIME: Record<string, string> = {
  manha: "Manhã (07:30–11:30)",
  almoco: "Almoço (12:45–17:00)",
  final_dia: "Tarde (17:45–20:30)",
  fim_semana: "Fim de semana (manhã)",
  indiferente: "Indiferente",
};
export const FILTER_GOALS: Record<string, string> = {
  perda_peso: "Perda de peso",
  tonificacao: "Tonificação",
  forca: "Força",
  resistencia: "Resistência",
  cardio: "Condição cardiovascular",
  gluteos_pernas: "Glúteos e pernas",
  core: "Core e abdómen",
  mobilidade: "Mobilidade",
};
export const FORMS: Record<string, string> = {
  aula_experimental: "Aula experimental",
  adesao: "Pedido de adesão",
  servico: "Treino personalizado",
  contacto: "Contacto",
  manual: "Registo manual",
};
export const CHANNELS: Record<string, string> = {
  google: "Google",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
  pesquisa: "Outros motores de pesquisa",
  campanha: "Campanha (UTM)",
  referencia: "Outro site",
  direto: "Direto",
  presencial: "Presencial",
  telefone: "Telefone",
  recomendacao: "Recomendação",
  outro: "Outro",
};
export const INTERACTION: Record<string, string> = {
  chamada: "Chamada telefónica",
  whatsapp: "Conversa WhatsApp",
  email: "Email",
  presencial: "Contacto presencial",
  nota: "Observação",
};
// Categorias das modalidades (cores definidas no site.css: .cat-<chave>)
export const CATEGORIES: Record<string, string> = {
  cardio: "Cardio e resistência",
  forca: "Força e tonificação",
  gluteos: "Glúteos",
  funcional: "Funcional e performance",
  mobilidade: "Mobilidade e equilíbrio",
};
export const PREFERRED_DAY: Record<string, string> = {
  "1": "Segunda-feira", "2": "Terça-feira", "3": "Quarta-feira", "4": "Quinta-feira", "5": "Sexta-feira", "6": "Sábado", "7": "Domingo", qualquer: "Qualquer dia",
};
export const WEEKDAYS = ["", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
export const PERIODS: Record<string, string> = { mensal: "mês", trimestral: "trimestre", semestral: "semestre", anual: "ano", unico: "pagamento único" };
