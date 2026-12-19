-- Redesign 2027: preço futuro dos planos (fonte única), categorias das modalidades,
-- mensagens de WhatsApp por serviço e dia preferencial nos pedidos de aula experimental.
ALTER TABLE membership_plans ADD COLUMN next_price_cents INTEGER CHECK (next_price_cents IS NULL OR next_price_cents >= 0);
ALTER TABLE membership_plans ADD COLUMN next_price_from TEXT;            -- AAAA-MM-DD, hora de Lisboa
ALTER TABLE class_types ADD COLUMN category TEXT;                        -- cardio | forca | gluteos | funcional | mobilidade
ALTER TABLE services ADD COLUMN headline TEXT;
ALTER TABLE services ADD COLUMN whatsapp_message TEXT;
ALTER TABLE leads ADD COLUMN preferred_day TEXT;
ALTER TABLE booking_requests ADD COLUMN preferred_day TEXT;
