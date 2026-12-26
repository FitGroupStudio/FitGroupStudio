-- Fotografias de 26/12/2026 (só as 3 que ainda não estavam no site)
INSERT OR IGNORE INTO media (id, mime, bytes, size, width, height, alt) VALUES ('cf138dc2c6de5646244597ee6277e86ec5d49d164024e2d4296b53f315aadbe9', 'image/webp', x'', 0, 941, 705, 'Treino de glúteos: sócia a fazer afundo na máquina');
INSERT OR IGNORE INTO media (id, mime, bytes, size, width, height, alt) VALUES ('fe572ae1a48c47e2413ab6c6ea3b21712bcc9182a8e37afd66214d35bdecc373', 'image/webp', x'', 0, 1000, 1333, 'Espaço de treino personalizado do FitGroupStudio');
INSERT OR IGNORE INTO media (id, mime, bytes, size, width, height, alt) VALUES ('44ba88fc2c543a332c80b67eb385c06234c9c5929a803c5c314dd3a59fe49b79', 'image/webp', x'', 0, 1200, 960, 'Sócias e instrutor do FitGroupStudio no estúdio, depois da aula');
UPDATE class_types SET photo_id = 'cf138dc2c6de5646244597ee6277e86ec5d49d164024e2d4296b53f315aadbe9' WHERE slug = 'gluteo';
UPDATE services SET photo_id = 'fe572ae1a48c47e2413ab6c6ea3b21712bcc9182a8e37afd66214d35bdecc373';
UPDATE content_blocks SET value = replace(value, 'f37bfd9c6b85ee591a5e0d4642760fb077466487f8066635664a53562301b97b', '44ba88fc2c543a332c80b67eb385c06234c9c5929a803c5c314dd3a59fe49b79') WHERE key = 'about_photos';
