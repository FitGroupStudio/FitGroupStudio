-- FitGroupStudio — esquema inicial (Cloudflare D1 / SQLite)
-- Datas guardadas em ISO 8601 UTC (TEXT). Valores monetários em cêntimos (INTEGER).
PRAGMA foreign_keys = ON;

-- 1. Utilizadores do painel (login via Google; sem palavras-passe guardadas)
CREATE TABLE admin_users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT,
  role          TEXT NOT NULL DEFAULT 'colaborador' CHECK (role IN ('admin','colaborador')),
  active        INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_login_at TEXT
);

CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,               -- SHA-256 do token do cookie
  user_id     INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  csrf        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at  TEXT NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

CREATE TABLE oauth_states (
  state       TEXT PRIMARY KEY,
  nonce       TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- 2. Media (fotografias carregadas no painel; sem R2)
CREATE TABLE media (
  id          TEXT PRIMARY KEY,               -- hash SHA-256 do conteúdo (imutável)
  mime        TEXT NOT NULL CHECK (mime IN ('image/webp','image/jpeg','image/png','image/svg+xml')),
  bytes       BLOB NOT NULL,
  size        INTEGER NOT NULL CHECK (size <= 1572864),
  width       INTEGER,
  height      INTEGER,
  alt         TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- 3. Catálogo
CREATE TABLE instructors (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  role_title  TEXT,
  bio         TEXT,
  photo_id    TEXT REFERENCES media(id) ON DELETE SET NULL,
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  show_public INTEGER NOT NULL DEFAULT 1 CHECK (show_public IN (0,1)),
  sort        INTEGER NOT NULL DEFAULT 0,
  regybox_coach_id INTEGER
);

CREATE TABLE class_types (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  summary     TEXT,
  description TEXT,
  objectives  TEXT,                            -- uma por linha
  benefits    TEXT,                            -- um por linha
  goals       TEXT NOT NULL DEFAULT '',        -- etiquetas de filtro separadas por vírgula
  intensity   INTEGER NOT NULL DEFAULT 3 CHECK (intensity BETWEEN 1 AND 5),
  duration_min INTEGER NOT NULL DEFAULT 30 CHECK (duration_min BETWEEN 5 AND 180),
  photo_id    TEXT REFERENCES media(id) ON DELETE SET NULL,
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  archived    INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  sort        INTEGER NOT NULL DEFAULT 0,
  regybox_type_ids TEXT                        -- ids Regybox correspondentes (referência)
);

CREATE TABLE class_schedules (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  class_type_id INTEGER NOT NULL REFERENCES class_types(id) ON DELETE CASCADE,
  instructor_id INTEGER REFERENCES instructors(id) ON DELETE SET NULL,
  weekday       INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),   -- 1 = segunda
  start_time    TEXT NOT NULL CHECK (start_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  duration_min  INTEGER NOT NULL DEFAULT 30 CHECK (duration_min BETWEEN 5 AND 180),
  availability  TEXT,                         -- nota informativa (ex.: "12 bicicletas")
  published     INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0,1))
);
CREATE INDEX idx_sched_day ON class_schedules(weekday, start_time);
CREATE INDEX idx_sched_type ON class_schedules(class_type_id);

CREATE TABLE services (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  summary     TEXT,
  description TEXT,
  features    TEXT,                            -- um por linha
  benefits    TEXT,
  conditions  TEXT,                            -- condições comerciais configuráveis
  price_from_cents INTEGER,
  price_note  TEXT,
  photo_id    TEXT REFERENCES media(id) ON DELETE SET NULL,
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  sort        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE membership_plans (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  tagline     TEXT,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  period      TEXT NOT NULL DEFAULT 'mensal' CHECK (period IN ('mensal','trimestral','semestral','anual','unico')),
  hours_included TEXT,
  classes_included TEXT,
  conditions  TEXT,
  commitment  TEXT,                            -- fidelização
  benefits    TEXT,                            -- um por linha
  highlight   INTEGER NOT NULL DEFAULT 0 CHECK (highlight IN (0,1)),
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  sort        INTEGER NOT NULL DEFAULT 0,
  regybox_plan_id INTEGER
);

CREATE TABLE campaigns (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  code        TEXT NOT NULL UNIQUE COLLATE NOCASE,   -- corresponde a utm_campaign
  description TEXT,
  plan_id     INTEGER REFERENCES membership_plans(id) ON DELETE SET NULL,
  banner_text TEXT,                                  -- faixa pública opcional
  starts_on   TEXT,
  ends_on     TEXT,
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE testimonials (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  author      TEXT NOT NULL,
  detail      TEXT,                            -- ex.: "Sócia desde 2023"
  quote       TEXT NOT NULL,
  photo_id    TEXT REFERENCES media(id) ON DELETE SET NULL,
  consent_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (consent_confirmed IN (0,1)),
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  sort        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE faqs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  category    TEXT NOT NULL DEFAULT 'Geral',
  question    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  sort        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE content_blocks (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL DEFAULT '',
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL DEFAULT ''
);

-- 4. Comercial (CRM)
CREATE TABLE leads (
  id              TEXT PRIMARY KEY,            -- UUID
  name            TEXT NOT NULL,
  phone           TEXT,
  email           TEXT COLLATE NOCASE,
  goal            TEXT,
  experience      TEXT,
  class_type_id   INTEGER REFERENCES class_types(id) ON DELETE SET NULL,
  preferred_time  TEXT,
  message         TEXT,                        -- observações do visitante
  form            TEXT NOT NULL CHECK (form IN ('aula_experimental','adesao','servico','contacto','manual')),
  plan_id         INTEGER REFERENCES membership_plans(id) ON DELETE SET NULL,
  service_id      INTEGER REFERENCES services(id) ON DELETE SET NULL,
  channel         TEXT NOT NULL DEFAULT 'direto',  -- google, instagram, facebook, whatsapp, direto, presencial, outro…
  landing_page    TEXT,
  source_page     TEXT,
  referrer_host   TEXT,
  utm_source      TEXT,
  utm_medium      TEXT,
  utm_campaign    TEXT,
  campaign_id     INTEGER REFERENCES campaigns(id) ON DELETE SET NULL,
  status          TEXT NOT NULL DEFAULT 'novo' CHECK (status IN
                    ('novo','contactado','aguarda_resposta','aula_agendada','aula_realizada','negociacao','convertido','nao_convertido')),
  owner_id        INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
  next_contact_at TEXT,
  internal_notes  TEXT,
  lost_reason     TEXT,
  converted_at    TEXT,
  converted_plan_id INTEGER REFERENCES membership_plans(id) ON DELETE SET NULL,
  marketing_consent INTEGER NOT NULL DEFAULT 0 CHECK (marketing_consent IN (0,1)),
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  anonymized_at   TEXT
);
CREATE INDEX idx_leads_status   ON leads(status, created_at);
CREATE INDEX idx_leads_created  ON leads(created_at);
CREATE INDEX idx_leads_next     ON leads(next_contact_at);
CREATE INDEX idx_leads_owner    ON leads(owner_id);
CREATE INDEX idx_leads_channel  ON leads(channel);
CREATE INDEX idx_leads_phone    ON leads(phone);
CREATE INDEX idx_leads_name     ON leads(name COLLATE NOCASE);
CREATE INDEX idx_leads_class    ON leads(class_type_id);

CREATE TABLE lead_status_history (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id     TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status   TEXT NOT NULL,
  user_id     INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_lsh_lead ON lead_status_history(lead_id, created_at);
CREATE INDEX idx_lsh_to   ON lead_status_history(to_status, created_at);

CREATE TABLE lead_interactions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id     TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('chamada','whatsapp','email','presencial','nota')),
  outcome     TEXT,
  notes       TEXT,
  user_id     INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_li_lead ON lead_interactions(lead_id, created_at);

CREATE TABLE lead_tasks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id     TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  due_at      TEXT NOT NULL,
  assignee_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
  created_by  INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
  done_at     TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_tasks_due ON lead_tasks(done_at, due_at);
CREATE INDEX idx_tasks_lead ON lead_tasks(lead_id);

-- Pedidos / marcações de aula experimental (nunca é uma reserva Regybox)
CREATE TABLE booking_requests (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id       TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  class_type_id INTEGER REFERENCES class_types(id) ON DELETE SET NULL,
  preferred_time TEXT,
  status        TEXT NOT NULL DEFAULT 'pedido' CHECK (status IN ('pedido','agendada','realizada','faltou','cancelada')),
  scheduled_at  TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_br_lead ON booking_requests(lead_id);
CREATE INDEX idx_br_sched ON booking_requests(status, scheduled_at);

CREATE TABLE contact_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  contact     TEXT,
  email       TEXT,
  subject     TEXT,
  message     TEXT NOT NULL,
  source_page TEXT,
  status      TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','tratado','arquivado')),
  handled_by  INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
  lead_id     TEXT REFERENCES leads(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  anonymized_at TEXT
);
CREATE INDEX idx_cr_status ON contact_requests(status, created_at);

-- 5. RGPD
CREATE TABLE consent_records (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_type  TEXT NOT NULL CHECK (subject_type IN ('lead','contacto')),
  subject_id    TEXT NOT NULL,
  purpose       TEXT NOT NULL CHECK (purpose IN ('tratamento_pedido','marketing')),
  granted       INTEGER NOT NULL CHECK (granted IN (0,1)),
  policy_version TEXT NOT NULL,
  text_shown    TEXT NOT NULL,
  source_page   TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  withdrawn_at  TEXT
);
CREATE INDEX idx_consent_subject ON consent_records(subject_type, subject_id);

CREATE TABLE data_subject_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  requester   TEXT NOT NULL,
  contact     TEXT,
  type        TEXT NOT NULL CHECK (type IN ('acesso','retificacao','eliminacao','oposicao','limitacao','portabilidade')),
  lead_id     TEXT REFERENCES leads(id) ON DELETE SET NULL,
  status      TEXT NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','concluido','recusado')),
  notes       TEXT,
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  due_at      TEXT,
  closed_at   TEXT,
  handled_by  INTEGER REFERENCES admin_users(id) ON DELETE SET NULL
);

-- 6. Métricas e auditoria
CREATE TABLE visits_daily (
  day     TEXT NOT NULL,          -- AAAA-MM-DD (Lisboa)
  channel TEXT NOT NULL,
  count   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, channel)
);

CREATE TABLE rate_limits (
  key        TEXT PRIMARY KEY,     -- hash(IP + janela)
  count      INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL
);

CREATE TABLE audit_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,
  entity     TEXT,
  entity_id  TEXT,
  details    TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_audit_created ON audit_log(created_at);
