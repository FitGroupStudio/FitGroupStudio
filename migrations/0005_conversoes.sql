-- Medição de conversões sem cookies nem dados pessoais: contagens diárias por evento e página.
CREATE TABLE IF NOT EXISTS events_daily (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, path)
);
-- "Para quem é indicado" em cada serviço de treino personalizado
ALTER TABLE services ADD COLUMN audience TEXT;
