import type { Env } from "./util";

export type Settings = Record<string, string>;
export interface SiteData { settings: Settings; blocks: Record<string, string>; activeCampaign: any | null; plans: any[]; }

// Dados gerais do site guardados em memória por 60 s (poupa leituras D1); se a D1 falhar, usa a última cópia.
let siteMemo: { at: number; data: SiteData } | null = null;
export async function loadSite(env: Env): Promise<SiteData> {
  if (siteMemo && Date.now() - siteMemo.at < 60_000) return siteMemo.data;
  try {
    const data = await loadSiteFresh(env);
    siteMemo = { at: Date.now(), data };
    return data;
  } catch (e) {
    if (siteMemo) return siteMemo.data;
    throw e;
  }
}
export function forgetSite() { siteMemo = null; }

async function loadSiteFresh(env: Env): Promise<SiteData> {
  const today = new Date().toISOString().slice(0, 10);
  const [s, b, c, pl] = await env.DB.batch([
    env.DB.prepare("SELECT key, value FROM settings"),
    env.DB.prepare("SELECT key, value FROM content_blocks"),
    env.DB.prepare(
      "SELECT id, name, code, banner_text FROM campaigns WHERE active = 1 AND banner_text IS NOT NULL AND banner_text <> '' AND (starts_on IS NULL OR starts_on = '' OR starts_on <= ?1) AND (ends_on IS NULL OR ends_on = '' OR ends_on >= ?1) ORDER BY id DESC LIMIT 1"
    ).bind(today),
    env.DB.prepare("SELECT id, slug, name, price_cents, next_price_cents, next_price_from, highlight FROM membership_plans WHERE active = 1 ORDER BY sort"),
  ]);
  const settings: Settings = {};
  for (const r of (s.results as any[]) || []) settings[r.key] = r.value;
  const blocks: Record<string, string> = {};
  for (const r of (b.results as any[]) || []) blocks[r.key] = r.value;
  return { settings, blocks, activeCampaign: ((c.results as any[]) || [])[0] || null, plans: (pl.results as any[]) || [] };
}

export async function all<T = any>(env: Env, sql: string, ...binds: unknown[]): Promise<T[]> {
  const r = await env.DB.prepare(sql).bind(...binds).all<T>();
  return (r.results || []) as T[];
}
export async function first<T = any>(env: Env, sql: string, ...binds: unknown[]): Promise<T | null> {
  return (await env.DB.prepare(sql).bind(...binds).first<T>()) ?? null;
}
export async function run(env: Env, sql: string, ...binds: unknown[]) {
  return env.DB.prepare(sql).bind(...binds).run();
}

export async function audit(env: Env, userId: number | null, action: string, entity?: string, entityId?: string | number, details?: string) {
  await run(env, "INSERT INTO audit_log (user_id, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?)", userId, action, entity ?? null, entityId != null ? String(entityId) : null, details ?? null);
}
