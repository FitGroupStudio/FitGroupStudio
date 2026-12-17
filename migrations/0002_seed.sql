-- Dados iniciais. Gerado por scripts/gen_seed.py — não editar à mão.
PRAGMA foreign_keys = ON;
INSERT INTO settings (key, value) VALUES ('studio_name', 'FitGroupStudio');
INSERT INTO settings (key, value) VALUES ('studio_short', 'FGS');
INSERT INTO settings (key, value) VALUES ('tagline', 'Estúdio de treino em grupo e personalizado em Rio Maior');
INSERT INTO settings (key, value) VALUES ('phone', '914 185 269');
INSERT INTO settings (key, value) VALUES ('mobile', '937 114 805');
INSERT INTO settings (key, value) VALUES ('whatsapp', '351937114805');
INSERT INTO settings (key, value) VALUES ('email', 's.sucesslda@gmail.com');
INSERT INTO settings (key, value) VALUES ('address_line', 'Av. Dr. Mário Soares – Pavilhão Multiusos, Topo Norte, 1.º piso');
INSERT INTO settings (key, value) VALUES ('postal_code', '2040-413');
INSERT INTO settings (key, value) VALUES ('city', 'Rio Maior');
INSERT INTO settings (key, value) VALUES ('region', 'Santarém');
INSERT INTO settings (key, value) VALUES ('lat', '39.3403820645087');
INSERT INTO settings (key, value) VALUES ('lng', '-8.93138922564012');
INSERT INTO settings (key, value) VALUES ('instagram', 'https://www.instagram.com/fitgroupstudio/');
INSERT INTO settings (key, value) VALUES ('facebook', 'https://www.facebook.com/fitgroupstudio');
INSERT INTO settings (key, value) VALUES ('youtube', '');
INSERT INTO settings (key, value) VALUES ('regybox_url', '');
INSERT INTO settings (key, value) VALUES ('nutrition_app_url', '');
INSERT INTO settings (key, value) VALUES ('opening_hours', '[{"days": "Segunda a sexta", "periods": ["07:00–11:30", "12:45–17:00", "17:45–20:30"]}, {"days": "Sábado e domingo", "periods": ["10:00–11:15"]}]');
INSERT INTO settings (key, value) VALUES ('seo_title', 'FitGroupStudio | Aulas de grupo e treino personalizado em Rio Maior');
INSERT INTO settings (key, value) VALUES ('seo_description', 'Estúdio de treino em Rio Maior: mais de 15 modalidades de aulas de grupo, treino personalizado e acompanhamento alimentar. Marca a tua aula experimental.');
INSERT INTO settings (key, value) VALUES ('brand_color', '#ff5a1f');
INSERT INTO settings (key, value) VALUES ('logo_id', '');
INSERT INTO settings (key, value) VALUES ('og_image_id', '');
INSERT INTO settings (key, value) VALUES ('hero_image_id', '');
INSERT INTO settings (key, value) VALUES ('policy_version', '2026-12-v1');
INSERT INTO settings (key, value) VALUES ('retention_months_lost', '24');
INSERT INTO settings (key, value) VALUES ('retention_months_contact', '12');
INSERT INTO settings (key, value) VALUES ('show_instructors', '1');
INSERT INTO settings (key, value) VALUES ('whatsapp_default_msg', 'Olá! Gostava de saber mais sobre o FitGroupStudio.');
INSERT INTO settings (key, value) VALUES ('google_site_verification', '');
INSERT INTO instructors (id, name, role_title, sort, regybox_coach_id) VALUES (1, 'César Lopes', 'Instrutor', 1, 1);
INSERT INTO instructors (id, name, role_title, sort, regybox_coach_id) VALUES (2, 'Adelson Junior', 'Instrutor', 2, 535);
INSERT INTO instructors (id, name, role_title, sort, regybox_coach_id) VALUES (3, 'Lara Faustino', 'Instrutor', 3, 533);
INSERT INTO instructors (id, name, role_title, sort, regybox_coach_id) VALUES (4, 'Daniel Lopes', 'Instrutor', 4, 537);
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (1, 'bike', 'Bike', 'Ciclismo indoor ao ritmo da música.', 'Aula de ciclismo indoor em bicicleta estática, com subidas, sprints e ritmos variados. Cada pessoa ajusta a resistência ao seu nível.', 'Melhorar a condição cardiovascular
Queimar calorias
Fortalecer pernas', 'Baixo impacto nas articulações
Intensidade ajustável por cada participante
Treino eficaz em pouco tempo', 'perda_peso,cardio,resistencia,gluteos_pernas', 4, 30, 1, 1, '21,43');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (2, 'ride', 'Ride', 'Ciclismo indoor focado em ritmo e resistência.', 'Variante de ciclismo indoor com foco na resistência e no trabalho contínuo, guiada pela música e pelo instrutor.', 'Aumentar a resistência
Melhorar a condição cardiovascular', 'Baixo impacto
Motivação do grupo
Progressão visível', 'cardio,resistencia,perda_peso,gluteos_pernas', 4, 30, 1, 2, '20');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (3, 'hiit', 'HIIT', 'Intervalos curtos de alta intensidade.', 'Treino intervalado de alta intensidade: blocos curtos de esforço intenso alternados com pausas de recuperação.', 'Perder peso
Melhorar a condição física geral', 'Muito eficiente em pouco tempo
Aumenta o gasto energético', 'perda_peso,cardio,resistencia', 5, 30, 1, 3, '50');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (4, 'burn', 'Burn', 'Treino metabólico para gastar energia.', 'Aula dinâmica de treino metabólico que combina exercícios de força e cardio para elevar o gasto calórico.', 'Perder peso
Tonificar', 'Treino completo de corpo inteiro
Ritmo motivante', 'perda_peso,cardio,tonificacao', 4, 30, 1, 4, '22');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (5, 'gap', 'GAP', 'Glúteos, abdominais e pernas.', 'Trabalho localizado de glúteos, abdominais e pernas, com exercícios de tonificação e resistência muscular.', 'Tonificar glúteos e pernas
Fortalecer o abdómen', 'Foco nas zonas que mais queres trabalhar
Adequado a todos os níveis', 'gluteos_pernas,core,tonificacao', 3, 30, 1, 5, '23');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (6, 'pump', 'Pump', 'Treino com barra e discos ao ritmo da música.', 'Aula de tonificação e força com barra e discos, com muitas repetições e carga ajustada a cada participante.', 'Ganhar força
Tonificar o corpo todo', 'Carga adaptável
Melhora a resistência muscular', 'tonificacao,forca,resistencia', 3, 30, 1, 6, '17');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (7, 'treino-funcional', 'Treino Funcional', 'Movimentos do dia a dia, com mais força e controlo.', 'Exercícios funcionais com o peso do corpo e materiais variados para desenvolver força, equilíbrio e coordenação.', 'Ganhar força
Melhorar a condição física', 'Melhora os movimentos do dia a dia
Trabalha o corpo todo', 'forca,resistencia,tonificacao,mobilidade', 3, 30, 1, 7, '44');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (8, 'trx', 'TRX', 'Treino em suspensão com o peso do corpo.', 'Treino em suspensão com fitas TRX: o próprio peso do corpo serve de carga e o ângulo define a dificuldade.', 'Ganhar força
Fortalecer o core', 'Intensidade regulável em segundos
Grande trabalho de estabilidade', 'forca,core,tonificacao', 3, 30, 1, 8, '49');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (9, 'abs', 'ABS', 'Aula focada no abdómen e no core.', 'Aula curta dedicada ao abdómen e à zona lombar, para fortalecer o core e melhorar a postura.', 'Fortalecer o core
Melhorar a postura', 'Formato curto e fácil de encaixar no dia', 'core,tonificacao', 2, 15, 1, 9, '19,40');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (10, 'full-booty', 'Full Booty', 'Glúteos e pernas em foco total.', 'Aula dedicada a glúteos e membros inferiores, com exercícios de força e tonificação.', 'Tonificar glúteos e pernas', 'Trabalho localizado e progressivo', 'gluteos_pernas,tonificacao,forca', 3, 30, 1, 10, '5,42');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (11, 'core-arms', 'Core & Arms', 'Core e membros superiores.', 'Combinação de trabalho de core com exercícios para braços e ombros.', 'Fortalecer o core
Tonificar braços', 'Melhora a postura
Treino rápido e completo para a parte superior', 'core,tonificacao,forca', 3, 30, 1, 11, '51');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (12, 'booty-abs', 'Booty & ABS', 'Glúteos e abdominais na mesma aula.', 'Aula que junta o trabalho de glúteos e de abdominais numa sequência dinâmica.', 'Tonificar glúteos
Fortalecer o abdómen', 'Duas zonas-chave numa só aula', 'gluteos_pernas,core,tonificacao', 3, 30, 1, 12, '52');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (13, 'mobilidade', 'Mobilidade', 'Mais amplitude, menos rigidez.', 'Aula de mobilidade articular e alongamentos para ganhar amplitude de movimento e prevenir lesões.', 'Melhorar a mobilidade
Recuperar do treino', 'Baixa intensidade
Complemento ideal às outras aulas', 'mobilidade', 1, 30, 1, 13, '53');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (14, 'pilates', 'Pilates', 'Controlo, postura e core.', 'Exercícios de Pilates no solo, com foco no controlo do movimento, na respiração e no fortalecimento do core.', 'Fortalecer o core
Melhorar a postura e a flexibilidade', 'Baixo impacto
Adequado a todas as idades', 'core,mobilidade,tonificacao', 2, 30, 1, 14, '3');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (15, 'yoga', 'Yoga', 'Equilíbrio entre corpo e mente.', 'Sequências de posturas e respiração para ganhar flexibilidade, equilíbrio e bem-estar.', 'Melhorar a flexibilidade
Reduzir o stress', 'Baixa intensidade
Bem-estar físico e mental', 'mobilidade', 1, 45, 1, 15, '54');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (16, 'crosstraining', 'Crosstraining', 'Força, resistência e condição física num só treino.', 'Treino variado de alta intensidade com movimentos funcionais, força e condicionamento.', 'Ganhar força
Melhorar a resistência', 'Treino desafiante e variado
Espírito de equipa', 'forca,resistencia,cardio,perda_peso', 5, 30, 1, 16, '15');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (17, 'hibrido', 'Híbrido', 'Vários formatos de treino numa só aula.', 'Formato que combina componentes de diferentes tipos de treino na mesma aula.', 'Melhorar a condição física geral', 'Variedade em cada aula', 'resistencia,tonificacao,forca,cardio', 3, 30, 1, 17, '56');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (18, 'upper-crush', 'Upper Crush', 'Força para a parte superior do corpo.', 'Aula dedicada a peito, costas, ombros e braços.', 'Ganhar força
Tonificar a parte superior', 'Trabalho focado e eficiente', 'forca,tonificacao', 3, 30, 1, 18, '10,41');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (19, 'zumba', 'Zumba', 'Dança fitness com muita energia.', 'Aula de dança fitness com ritmos latinos e internacionais. Não é preciso saber dançar.', 'Melhorar a condição cardiovascular
Divertir-se a treinar', 'Treino divertido
Grande gasto energético', 'cardio,perda_peso,resistencia', 3, 45, 1, 19, '46');
INSERT INTO class_types (id, slug, name, summary, description, objectives, benefits, goals, intensity, duration_min, active, sort, regybox_type_ids) VALUES (20, 'step', 'Step', 'Coreografias em cima do step.', 'Aula aeróbica com coreografias sobre a plataforma de step.', 'Melhorar a condição cardiovascular
Tonificar pernas', 'Coordenação e ritmo
Treino aeróbico completo', 'cardio,gluteos_pernas,resistencia', 3, 30, 1, 20, '8');
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 2, 1, '07:00', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 2, 1, '07:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (14, 2, 1, '08:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (6, 2, 1, '08:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (4, 1, 1, '09:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (5, 1, 1, '10:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (17, 1, 1, '10:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 1, 1, '12:45', 15, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (7, 1, 1, '13:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 1, 1, '14:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 1, 1, '14:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, NULL, 1, '15:00', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 1, 1, '16:00', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 1, 1, '16:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (18, 2, 1, '17:45', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (3, 2, 1, '18:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (6, 2, 1, '18:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (2, 1, 1, '19:00', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (19, 4, 1, '19:30', 45, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (4, 2, 2, '07:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 2, 2, '07:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (17, 2, 2, '08:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (13, 2, 2, '08:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 1, 2, '09:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 1, 2, '09:30', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (4, 1, 2, '10:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (5, 1, 2, '10:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 1, 2, '11:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 1, 2, '12:45', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 1, 2, '13:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 1, 2, '14:00', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 1, 2, '14:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 1, 2, '15:00', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 1, 2, '16:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (17, 1, 2, '16:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (10, 2, 2, '17:45', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (5, 2, 2, '18:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 2, 2, '18:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (17, 3, 2, '19:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 3, 2, '19:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (13, 3, 2, '20:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (5, 2, 3, '07:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (4, 2, 3, '07:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (13, 2, 3, '08:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (18, 2, 3, '08:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 2, 3, '09:00', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (10, NULL, 3, '09:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 1, 3, '10:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 1, 3, '10:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (4, 1, 3, '11:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 1, 3, '12:45', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 1, 3, '13:00', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (17, 1, 3, '14:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 1, 3, '14:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 1, 3, '15:00', 15, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (7, 1, 3, '16:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 1, 3, '16:30', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (9, 2, 3, '17:45', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (2, 2, 3, '18:00', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 2, 3, '18:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (7, 3, 3, '19:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (4, 3, 3, '19:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (13, 3, 3, '20:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 2, 4, '07:00', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (3, 2, 4, '07:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (5, 2, 4, '08:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 2, 4, '08:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (13, 2, 4, '09:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (3, 2, 4, '09:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 1, 4, '10:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 1, 4, '12:45', 15, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 1, 4, '13:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 1, 4, '14:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (7, 1, 4, '14:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (4, 1, 4, '15:00', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (3, 1, 4, '16:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (18, 2, 4, '17:45', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (6, 2, 4, '18:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (17, 2, 4, '18:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (3, 3, 4, '19:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (12, 3, 4, '19:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (14, 3, 4, '20:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 2, 5, '07:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 2, 5, '07:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (14, 2, 5, '08:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (5, 2, 5, '08:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 2, 5, '09:30', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (7, 1, 5, '10:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 1, 5, '10:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (3, 1, 5, '11:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 1, 5, '12:45', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (17, 1, 5, '13:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (5, 1, 5, '14:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 1, 5, '14:30', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (3, 1, 5, '15:00', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 1, 5, '16:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (16, 1, 5, '16:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (10, 2, 5, '17:45', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (8, 2, 5, '18:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, 2, 5, '18:30', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (20, 4, 5, '19:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (19, 4, 5, '19:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (5, 2, 6, '10:00', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (7, 2, 6, '10:30', 30, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (11, 2, 6, '11:00', 15, NULL, 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (1, NULL, 7, '10:00', 30, '12 bicicletas', 1);
INSERT INTO class_schedules (class_type_id, instructor_id, weekday, start_time, duration_min, availability, published) VALUES (4, 1, 7, '10:30', 30, NULL, 1);
INSERT INTO membership_plans (slug, name, tagline, price_cents, period, hours_included, classes_included, conditions, commitment, benefits, highlight, sort, regybox_plan_id, active) VALUES ('livre-transito', 'Livre de Trânsito', 'Acesso total, ao teu ritmo.', 2599, 'mensal', 'Segunda a domingo, em todo o horário', 'Todas as aulas de grupo do horário — mais de 400 aulas por mês', 'Mensalidade. Condições completas apresentadas no momento da adesão.', 'Sem fidelização', 'Acompanhamento permanente por instrutores
Avaliação física inicial e reavaliações incluídas
Mais aulas, mais flexibilidade', 1, 1, 1, 1);
INSERT INTO membership_plans (slug, name, tagline, price_cents, period, hours_included, classes_included, conditions, commitment, benefits, highlight, sort, regybox_plan_id, active) VALUES ('manha', 'Manhã', 'Começa o dia a cuidar de ti.', 1299, 'mensal', 'Segunda a sexta, das 07:00 às 11:00', 'Todas as aulas de grupo nesse período', 'Mensalidade. Condições completas apresentadas no momento da adesão.', 'Sem fidelização', 'Acompanhamento permanente por instrutores
Avaliação física inicial e reavaliações incluídas', 0, 2, 55, 1);
INSERT INTO membership_plans (slug, name, tagline, price_cents, period, hours_included, classes_included, conditions, commitment, benefits, highlight, sort, regybox_plan_id, active) VALUES ('hora-do-almoco', 'Hora do Almoço', 'Aproveita a pausa do almoço ou a tarde.', 1299, 'mensal', 'Segunda a sexta, das 12:45 às 17:00', 'Todas as aulas de grupo nesse período', 'Mensalidade. Condições completas apresentadas no momento da adesão.', 'Sem fidelização', 'Acompanhamento permanente por instrutores
Avaliação física inicial e reavaliações incluídas', 0, 3, 49, 1);
INSERT INTO membership_plans (slug, name, tagline, price_cents, period, hours_included, classes_included, conditions, commitment, benefits, highlight, sort, regybox_plan_id, active) VALUES ('fins-de-semana-e-feriados', 'Fins de Semana e Feriados', 'Mesmo ao fim de semana há tempo para ti.', 1099, 'mensal', 'Sábados, domingos e feriados, das 10:00 às 11:00', 'Todas as aulas de grupo nesse período', 'Mensalidade. Condições completas apresentadas no momento da adesão.', 'Sem fidelização', 'Acompanhamento permanente por instrutores
Avaliação física inicial e reavaliações incluídas', 0, 4, 50, 1);
INSERT INTO membership_plans (slug, name, tagline, price_cents, period, hours_included, classes_included, conditions, commitment, benefits, highlight, sort, regybox_plan_id, active) VALUES ('bem-estar', 'Bem-Estar', 'Mobilidade e equilíbrio entre corpo e mente.', 1499, 'mensal', 'De acordo com os horários das aulas incluídas', 'Pilates, Mobilidade, Yoga e Zumba', 'Mensalidade. Condições completas apresentadas no momento da adesão.', 'Sem fidelização', 'Acompanhamento permanente por instrutores
Avaliação física inicial e reavaliações incluídas', 0, 5, 54, 0);
INSERT INTO services (slug, name, summary, description, features, benefits, conditions, price_from_cents, price_note, sort) VALUES ('pt-individual', 'PT Individual', 'Um plano de treino feito só para ti, com um treinador ao teu lado.', 'Treino totalmente adaptado às tuas necessidades e à tua condição física, com acompanhamento individual de um profissional que garante a execução correta e a evolução contínua.', 'Avaliação física
Definição de objetivos
Plano de treino individual
Acompanhamento da evolução', 'Seguro de treino incluído
Acesso a todas as aulas de grupo
Plano alimentar personalizado de oferta
Sem fidelização', 'Sessões de 30 minutos, 1 ou 2 vezes por semana. Dias e horários marcados de acordo com a tua disponibilidade.', 8000, '/mês · 1 sessão de 30 min por semana', 1);
INSERT INTO services (slug, name, summary, description, features, benefits, conditions, price_from_cents, price_note, sort) VALUES ('pt-duo', 'PT Duo', 'Treino personalizado a dois: mais motivação, o mesmo acompanhamento.', 'Treina com quem quiseres — amigo, parceiro ou familiar — com um treinador a acompanhar os dois e a respeitar os objetivos de cada um.', 'Treino personalizado para duas pessoas
Acompanhamento por treinador
Objetivos individuais', 'Motivação a dois
Custo partilhado', 'Condições sob consulta.', NULL, NULL, 2);
INSERT INTO services (slug, name, summary, description, features, benefits, conditions, price_from_cents, price_note, sort) VALUES ('small-group-training', 'Small Group Training', 'Treino orientado em pequenos grupos, com objetivos definidos.', 'Programação orientada em grupos reduzidos, com o acompanhamento próximo do treinador e a energia do grupo.', 'Treino em pequenos grupos
Programação orientada
Acompanhamento do treinador
Objetivos definidos', 'Motivação coletiva
Atenção individual num grupo reduzido', 'Condições sob consulta.', NULL, NULL, 3);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Primeira aula', 'Como funciona a primeira aula?', 'Pede a tua aula experimental neste site. A nossa equipa contacta-te para combinar o dia e a hora — o pedido só fica marcado depois dessa confirmação. Traz roupa confortável, uma garrafa de água e uma toalha, e chega uns minutos antes.', 1);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Experiência', 'Preciso de ter experiência?', 'Não. Os instrutores adaptam os exercícios ao teu nível, quer estejas a começar agora, quer já treines há algum tempo.', 2);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Modalidades', 'Que modalidades existem?', 'Temos mais de 15 modalidades de aulas de grupo, de Bike e HIIT a Pilates e Mobilidade. Na página Aulas de grupo podes filtrar por objetivo e ver os horários de cada uma.', 3);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Horários', 'Quais são os horários?', 'De segunda a sexta há aulas de manhã, à hora de almoço e ao fim do dia. Ao sábado e ao domingo há aulas de manhã. Consulta o horário completo na página Horários.', 4);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Mensalidades', 'Quanto custa treinar no FitGroupStudio?', 'Temos planos para diferentes rotinas: acesso total, só de manhã, à hora de almoço ou ao fim de semana. Os preços atualizados estão na página Planos.', 5);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Fidelização', 'Os planos têm fidelização?', 'Os planos de mensalidade atuais não têm fidelização — podes cancelar quando quiseres. As condições completas são apresentadas no momento da adesão.', 6);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Treino personalizado', 'Como funciona o treino personalizado?', 'Podes treinar sozinho (PT Individual), a dois (PT Duo) ou em pequeno grupo. Começamos por uma avaliação e pela definição dos teus objetivos. Os dias e horários são combinados contigo.', 7);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Acompanhamento alimentar', 'O que é o FitGroupStudio Nutrition?', 'É a nossa aplicação de acompanhamento alimentar. O acesso está disponível para sócios, de acordo com as condições em vigor.', 8);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Reservas', 'Como reservo as aulas?', 'Os sócios reservam as aulas através da aplicação Regybox. Se ainda não és sócio, começa por pedir uma aula experimental.', 9);
INSERT INTO faqs (category, question, answer, sort) VALUES ('Localização', 'Onde fica o estúdio?', 'No Pavilhão Multiusos de Rio Maior (Av. Dr. Mário Soares), topo norte, 1.º piso.', 10);
INSERT INTO content_blocks (key, value) VALUES ('hero_kicker', 'Rio Maior · Pavilhão Multiusos');
INSERT INTO content_blocks (key, value) VALUES ('hero_title', 'Treina em grupo. Evolui com acompanhamento.');
INSERT INTO content_blocks (key, value) VALUES ('hero_subtitle', 'Mais de 400 aulas por mês, instrutores sempre presentes e um plano para a tua rotina. Experimenta antes de decidir.');
INSERT INTO content_blocks (key, value) VALUES ('value_title', 'Não é um ginásio. É o teu grupo.');
INSERT INTO content_blocks (key, value) VALUES ('value_text', 'No FitGroupStudio não treinas sozinho no meio de máquinas. Cada aula é orientada por um instrutor, num grupo que puxa por ti, com treinos pensados para quem quer resultados sem complicações.');
INSERT INTO content_blocks (key, value) VALUES ('differentiators', 'Instrutor em todas as aulas|Ninguém fica perdido: há sempre alguém a corrigir, motivar e adaptar.
Mais de 15 modalidades|De Bike e HIIT a Pilates e Mobilidade — escolhes o que te faz bem.
Avaliação física incluída|Avaliação inicial e reavaliações para veres a tua evolução.
Sem fidelização|Planos mensais que podes cancelar quando quiseres.');
INSERT INTO content_blocks (key, value) VALUES ('groups_intro', 'Aulas de 15 a 45 minutos, de segunda a domingo. Escolhe pelo teu objetivo.');
INSERT INTO content_blocks (key, value) VALUES ('pt_intro', 'Um treinador dedicado aos teus objetivos — sozinho, a dois ou em pequeno grupo.');
INSERT INTO content_blocks (key, value) VALUES ('nutrition_intro', 'O treino é metade do caminho. A FitGroupStudio Nutrition ajuda-te com a outra metade.');
INSERT INTO content_blocks (key, value) VALUES ('nutrition_body', 'A FitGroupStudio Nutrition é a aplicação de acompanhamento alimentar do estúdio, pensada para complementar o teu treino com orientação adaptada a ti.');
INSERT INTO content_blocks (key, value) VALUES ('nutrition_features', '');
INSERT INTO content_blocks (key, value) VALUES ('nutrition_access', 'O acesso é feito através do estúdio. Fala connosco para saberes como começar.');
INSERT INTO content_blocks (key, value) VALUES ('nutrition_exclusive', 'Exclusivo para sócios, de acordo com as condições em vigor.');
INSERT INTO content_blocks (key, value) VALUES ('about_history', '');
INSERT INTO content_blocks (key, value) VALUES ('about_mission', '');
INSERT INTO content_blocks (key, value) VALUES ('about_vision', '');
INSERT INTO content_blocks (key, value) VALUES ('about_values', '');
INSERT INTO content_blocks (key, value) VALUES ('about_philosophy', 'Treino orientado, em grupo, adaptado a cada pessoa. Acreditamos que a constância vence a intensidade e que treinar acompanhado faz toda a diferença.');
INSERT INTO content_blocks (key, value) VALUES ('about_facilities', 'O estúdio fica no Pavilhão Multiusos de Rio Maior, topo norte, 1.º piso.');
INSERT INTO content_blocks (key, value) VALUES ('about_team', '');
INSERT INTO content_blocks (key, value) VALUES ('trial_success', 'Recebemos o teu pedido! A nossa equipa vai contactar-te para combinar a tua aula experimental. Atenção: o pedido ainda não é uma reserva confirmada.');
INSERT INTO content_blocks (key, value) VALUES ('legal_privacy', '> **Rascunho — a validar juridicamente antes da publicação.** Os campos entre [ ] têm de ser preenchidos.

## Quem é o responsável pelo tratamento

[Denominação social], NIF [NIF], com sede em [morada da sede], que explora o estúdio FitGroupStudio, Av. Dr. Mário Soares – Pavilhão Multiusos, Topo Norte, 1.º piso, 2040-413 Rio Maior. Contacto para assuntos de privacidade: s.sucesslda@gmail.com.

## Que dados recolhemos

- **Pedido de aula experimental, adesão ou treino personalizado:** nome, telemóvel, email (opcional), objetivo, experiência de treino, modalidade e horário preferidos e observações que decidas escrever.
- **Formulário de contacto:** nome, contacto, email, assunto e mensagem.
- **Dados de navegação:** contamos visitas de forma agregada (dia e origem, por exemplo "Instagram" ou "Google"), sem cookies, sem guardar o teu endereço IP e sem te identificar.

Não pedimos dados de saúde nos formulários. Por favor, não escrevas informação de saúde nas observações; se for relevante, fala connosco pessoalmente.

## Para que usamos os dados e com que fundamento

| Finalidade | Fundamento |
|---|---|
| Responder ao teu pedido e marcar a aula experimental | Diligências pré-contratuais a teu pedido (art. 6.º, n.º 1, al. b) do RGPD) |
| Acompanhamento comercial do teu pedido (contactos de seguimento) | Interesse legítimo, limitado ao pedido que fizeste |
| Enviar novidades, campanhas e promoções | Consentimento, que podes retirar a qualquer momento |
| Registo das provas de consentimento | Cumprimento de obrigação legal |

O consentimento para marketing é opcional e nunca é condição para pedires uma aula experimental.

## Durante quanto tempo guardamos os dados

- Pedidos que não resultaram em adesão: até [24] meses após o último contacto; depois são anonimizados.
- Pedidos de contacto: até [12] meses.
- Se te tornares sócio, os dados passam a ser tratados no âmbito do contrato, segundo as regras próprias.

## Com quem partilhamos

Os dados são guardados num serviço de alojamento e base de dados (Cloudflare, Inc.), que atua como subcontratante. [A VALIDAR: localização e garantias de transferência internacional — Cláusulas Contratuais-Tipo/EU-US Data Privacy Framework.] Não vendemos nem cedemos dados a terceiros para fins de marketing.

Se usares o botão de WhatsApp, a conversa passa a decorrer na plataforma WhatsApp (Meta), sujeita à política de privacidade dessa empresa. O mapa da Google só é carregado se clicares para o ver.

## Os teus direitos

Podes pedir acesso, retificação, apagamento, limitação, oposição e portabilidade dos teus dados, e retirar o consentimento a qualquer momento, através de s.sucesslda@gmail.com ou presencialmente no estúdio. Respondemos no prazo de um mês. Tens ainda o direito de apresentar reclamação à Comissão Nacional de Proteção de Dados (www.cnpd.pt).

## Segurança

O acesso aos dados é restrito a utilizadores autorizados do estúdio, com autenticação e registo de acessos. As ligações ao site são cifradas (HTTPS).

Última atualização: [data].
');
INSERT INTO content_blocks (key, value) VALUES ('legal_cookies', '> **Rascunho — a validar antes da publicação.**

## Este site não usa cookies de publicidade nem de análise

O site do FitGroupStudio foi construído para funcionar **sem cookies nos visitantes**. Não usamos Google Analytics, pixels de redes sociais nem publicidade.

## Que cookies existem

| Cookie | Onde | Finalidade | Duração |
|---|---|---|---|
| `fgs_s` | Apenas na área de administração | Manter a sessão iniciada da equipa do estúdio (estritamente necessário) | 12 horas |

## Conteúdos de terceiros

- **Mapa (Google Maps):** só é carregado se clicares em "Mostrar mapa". A partir desse momento, a Google pode instalar cookies próprios, de acordo com a política da Google.
- **WhatsApp:** o botão é uma ligação simples; nada é carregado até clicares.
- **Proteção anti-spam (Cloudflare Turnstile), se ativada:** verifica que o formulário é preenchido por uma pessoa, sem cookies de publicidade.

## Medição de audiência

Contamos visitas de forma agregada (número de visitas por dia e por origem), sem cookies, sem guardar endereços IP e sem identificar visitantes.

Última atualização: [data].
');
INSERT INTO content_blocks (key, value) VALUES ('legal_data', '> **Rascunho — a validar antes da publicação.**

## Informação sobre o tratamento de dados nos formulários

Quando preenches um formulário neste site:

1. **Os teus dados são usados apenas para responder ao teu pedido.** Uma pessoa da equipa FitGroupStudio vai contactar-te por telefone, WhatsApp ou email.
2. **Um pedido de aula experimental não é uma reserva confirmada.** A aula só fica marcada depois de combinarmos o dia e a hora contigo.
3. **O marketing é opcional.** Só te enviamos novidades e promoções se marcares a caixa própria. Podes retirar esse consentimento quando quiseres.
4. **Guardamos registo do teu consentimento** (data, texto apresentado e versão da política) para o podermos demonstrar.
5. **Não pedimos dados de saúde.** Se tiveres alguma condição que devamos conhecer, fala connosco pessoalmente.
6. **Podes exercer os teus direitos** (acesso, retificação, apagamento, oposição) através de s.sucesslda@gmail.com.

Mais detalhes na Política de Privacidade.
');
INSERT INTO content_blocks (key, value) VALUES ('legal_terms', '> **Rascunho — a validar juridicamente antes da publicação.**

## Termos de utilização do site

1. **Identificação.** Este site pertence a [Denominação social], NIF [NIF], que explora o estúdio FitGroupStudio em Rio Maior.
2. **Informação apresentada.** Os horários, modalidades, planos e preços são informativos e podem ser alterados. As condições aplicáveis a cada adesão são as apresentadas no momento da inscrição no estúdio.
3. **Pedidos através do site.** Os formulários servem para pedir informação, aulas experimentais ou adesões. Nenhum pedido feito no site constitui uma reserva, um contrato ou um pagamento. Este site não aceita pagamentos.
4. **Reservas.** As reservas de aulas dos sócios são feitas exclusivamente através da aplicação Regybox.
5. **Saúde.** A prática de exercício físico deve ser adequada à tua condição. Em caso de dúvida, consulta o teu médico antes de começar.
6. **Propriedade intelectual.** Textos, fotografias, logótipos e marcas pertencem ao FitGroupStudio ou aos respetivos titulares e não podem ser reutilizados sem autorização.
7. **Utilização correta.** Não é permitido usar o site para enviar spam, conteúdos ilícitos ou tentar aceder às áreas reservadas.
8. **Lei aplicável.** Estes termos regem-se pela lei portuguesa. [A VALIDAR: entidade de resolução alternativa de litígios de consumo e Livro de Reclamações Eletrónico — www.livroreclamacoes.pt.]

Última atualização: [data].
');
