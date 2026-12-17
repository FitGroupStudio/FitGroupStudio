-- Chaves de acesso (passkeys / WebAuthn) para o painel: sem palavras-passe e sem segredos de terceiros.
CREATE TABLE admin_passkeys (
  id          TEXT PRIMARY KEY,                -- credential ID (base64url)
  user_id     INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  public_key  BLOB NOT NULL,
  counter     INTEGER NOT NULL DEFAULT 0,
  transports  TEXT,
  label       TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_used_at TEXT
);
CREATE INDEX idx_passkeys_user ON admin_passkeys(user_id);

-- Convites de uso único para registar uma chave de acesso (guardados apenas como hash)
CREATE TABLE admin_invites (
  token_hash  TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  created_by  INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
  expires_at  TEXT NOT NULL,
  used_at     TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE webauthn_challenges (
  id          TEXT PRIMARY KEY,
  challenge   TEXT NOT NULL,
  purpose     TEXT NOT NULL CHECK (purpose IN ('registo','login')),
  ref         TEXT,                             -- hash do convite ou id do utilizador
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
