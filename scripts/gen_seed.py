#!/usr/bin/env python3
"""Gera migrations/0002_seed.sql com os dados reais lidos do Regybox (dezembro 2026)
e textos iniciais editáveis no painel. Executar: python3 scripts/gen_seed.py"""
import json, os

def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"

out = ["-- Dados iniciais. Gerado por scripts/gen_seed.py — não editar à mão.", "PRAGMA foreign_keys = ON;"]

def ins(table, row):
    cols = ", ".join(row.keys())
    vals = ", ".join(q(v) for v in row.values())
    out.append(f"INSERT INTO {table} ({cols}) VALUES ({vals});")

# ---------- Configurações (Regybox: catálogo "locations") ----------
settings = {
    "studio_name": "FitGroupStudio",
    "studio_short": "FGS",
    "tagline": "Estúdio de treino em grupo e personalizado em Rio Maior",
    "phone": "914 185 269",
    "mobile": "937 114 805",
    "whatsapp": "351937114805",          # A VALIDAR: número de WhatsApp oficial
    "email": "s.sucesslda@gmail.com",
    "address_line": "Av. Dr. Mário Soares – Pavilhão Multiusos, Topo Norte, 1.º piso",
    "postal_code": "2040-413",
    "city": "Rio Maior",
    "region": "Santarém",
    "lat": "39.3403820645087",
    "lng": "-8.93138922564012",
    "instagram": "https://www.instagram.com/fitgroupstudio/",
    "facebook": "https://www.facebook.com/fitgroupstudio",
    "youtube": "",
    "regybox_url": "",                   # A VALIDAR: link oficial de reservas Regybox
    "nutrition_app_url": "",             # A VALIDAR: link da app FitGroupStudio Nutrition
    "opening_hours": json.dumps([
        {"days": "Segunda a sexta", "periods": ["07:00–11:30", "12:45–17:00", "17:45–20:30"]},
        {"days": "Sábado e domingo", "periods": ["10:00–11:15"]},
    ], ensure_ascii=False),
    "seo_title": "FitGroupStudio | Aulas de grupo e treino personalizado em Rio Maior",
    "seo_description": "Estúdio de treino em Rio Maior: mais de 15 modalidades de aulas de grupo, treino personalizado e acompanhamento alimentar. Marca a tua aula experimental.",
    "brand_color": "#ff5a1f",
    "logo_id": "",
    "og_image_id": "",
    "hero_image_id": "",
    "policy_version": "2026-12-v1",
    "retention_months_lost": "24",
    "retention_months_contact": "12",
    "show_instructors": "1",
    "whatsapp_default_msg": "Olá! Gostava de saber mais sobre o FitGroupStudio.",
    "google_site_verification": "",
}
for k, v in settings.items():
    ins("settings", {"key": k, "value": v})

# ---------- Instrutores (Regybox: coaches do horário) ----------
instructors = [
    ("César Lopes", 1), ("Adelson Junior", 535), ("Lara Faustino", 533), ("Daniel Lopes", 537),
]
for i, (n, rid) in enumerate(instructors, 1):
    ins("instructors", {"id": i, "name": n, "role_title": "Instrutor", "sort": i, "regybox_coach_id": rid})
INS = {"C": 1, "A": 2, "L": 3, "D": 4, "-": None}

# ---------- Modalidades ----------
# goals: perda_peso, tonificacao, forca, resistencia, cardio, gluteos_pernas, core, mobilidade
types = [
 ("bike","Bike","Ciclismo indoor ao ritmo da música.","Aula de ciclismo indoor em bicicleta estática, com subidas, sprints e ritmos variados. Cada pessoa ajusta a resistência ao seu nível.","Melhorar a condição cardiovascular\nQueimar calorias\nFortalecer pernas","Baixo impacto nas articulações\nIntensidade ajustável por cada participante\nTreino eficaz em pouco tempo","perda_peso,cardio,resistencia,gluteos_pernas",4,30,"21,43"),
 ("ride","Ride","Ciclismo indoor focado em ritmo e resistência.","Variante de ciclismo indoor com foco na resistência e no trabalho contínuo, guiada pela música e pelo instrutor.","Aumentar a resistência\nMelhorar a condição cardiovascular","Baixo impacto\nMotivação do grupo\nProgressão visível","cardio,resistencia,perda_peso,gluteos_pernas",4,30,"20"),
 ("hiit","HIIT","Intervalos curtos de alta intensidade.","Treino intervalado de alta intensidade: blocos curtos de esforço intenso alternados com pausas de recuperação.","Perder peso\nMelhorar a condição física geral","Muito eficiente em pouco tempo\nAumenta o gasto energético","perda_peso,cardio,resistencia",5,30,"50"),
 ("burn","Burn","Treino metabólico para gastar energia.","Aula dinâmica de treino metabólico que combina exercícios de força e cardio para elevar o gasto calórico.","Perder peso\nTonificar","Treino completo de corpo inteiro\nRitmo motivante","perda_peso,cardio,tonificacao",4,30,"22"),
 ("gap","GAP","Glúteos, abdominais e pernas.","Trabalho localizado de glúteos, abdominais e pernas, com exercícios de tonificação e resistência muscular.","Tonificar glúteos e pernas\nFortalecer o abdómen","Foco nas zonas que mais queres trabalhar\nAdequado a todos os níveis","gluteos_pernas,core,tonificacao",3,30,"23"),
 ("pump","Pump","Treino com barra e discos ao ritmo da música.","Aula de tonificação e força com barra e discos, com muitas repetições e carga ajustada a cada participante.","Ganhar força\nTonificar o corpo todo","Carga adaptável\nMelhora a resistência muscular","tonificacao,forca,resistencia",3,30,"17"),
 ("treino-funcional","Treino Funcional","Movimentos do dia a dia, com mais força e controlo.","Exercícios funcionais com o peso do corpo e materiais variados para desenvolver força, equilíbrio e coordenação.","Ganhar força\nMelhorar a condição física","Melhora os movimentos do dia a dia\nTrabalha o corpo todo","forca,resistencia,tonificacao,mobilidade",3,30,"44"),
 ("trx","TRX","Treino em suspensão com o peso do corpo.","Treino em suspensão com fitas TRX: o próprio peso do corpo serve de carga e o ângulo define a dificuldade.","Ganhar força\nFortalecer o core","Intensidade regulável em segundos\nGrande trabalho de estabilidade","forca,core,tonificacao",3,30,"49"),
 ("abs","ABS","Aula focada no abdómen e no core.","Aula curta dedicada ao abdómen e à zona lombar, para fortalecer o core e melhorar a postura.","Fortalecer o core\nMelhorar a postura","Formato curto e fácil de encaixar no dia","core,tonificacao",2,15,"19,40"),
 ("full-booty","Full Booty","Glúteos e pernas em foco total.","Aula dedicada a glúteos e membros inferiores, com exercícios de força e tonificação.","Tonificar glúteos e pernas","Trabalho localizado e progressivo","gluteos_pernas,tonificacao,forca",3,30,"5,42"),
 ("core-arms","Core & Arms","Core e membros superiores.","Combinação de trabalho de core com exercícios para braços e ombros.","Fortalecer o core\nTonificar braços","Melhora a postura\nTreino rápido e completo para a parte superior","core,tonificacao,forca",3,30,"51"),
 ("booty-abs","Booty & ABS","Glúteos e abdominais na mesma aula.","Aula que junta o trabalho de glúteos e de abdominais numa sequência dinâmica.","Tonificar glúteos\nFortalecer o abdómen","Duas zonas-chave numa só aula","gluteos_pernas,core,tonificacao",3,30,"52"),
 ("mobilidade","Mobilidade","Mais amplitude, menos rigidez.","Aula de mobilidade articular e alongamentos para ganhar amplitude de movimento e prevenir lesões.","Melhorar a mobilidade\nRecuperar do treino","Baixa intensidade\nComplemento ideal às outras aulas","mobilidade",1,30,"53"),
 ("pilates","Pilates","Controlo, postura e core.","Exercícios de Pilates no solo, com foco no controlo do movimento, na respiração e no fortalecimento do core.","Fortalecer o core\nMelhorar a postura e a flexibilidade","Baixo impacto\nAdequado a todas as idades","core,mobilidade,tonificacao",2,30,"3"),
 ("yoga","Yoga","Equilíbrio entre corpo e mente.","Sequências de posturas e respiração para ganhar flexibilidade, equilíbrio e bem-estar.","Melhorar a flexibilidade\nReduzir o stress","Baixa intensidade\nBem-estar físico e mental","mobilidade",1,45,"54"),
 ("crosstraining","Crosstraining","Força, resistência e condição física num só treino.","Treino variado de alta intensidade com movimentos funcionais, força e condicionamento.","Ganhar força\nMelhorar a resistência","Treino desafiante e variado\nEspírito de equipa","forca,resistencia,cardio,perda_peso",5,30,"15"),
 ("hibrido","Híbrido","Vários formatos de treino numa só aula.","Formato que combina componentes de diferentes tipos de treino na mesma aula.","Melhorar a condição física geral","Variedade em cada aula","resistencia,tonificacao,forca,cardio",3,30,"56"),
 ("upper-crush","Upper Crush","Força para a parte superior do corpo.","Aula dedicada a peito, costas, ombros e braços.","Ganhar força\nTonificar a parte superior","Trabalho focado e eficiente","forca,tonificacao",3,30,"10,41"),
 ("zumba","Zumba","Dança fitness com muita energia.","Aula de dança fitness com ritmos latinos e internacionais. Não é preciso saber dançar.","Melhorar a condição cardiovascular\nDivertir-se a treinar","Treino divertido\nGrande gasto energético","cardio,perda_peso,resistencia",3,45,"46"),
 ("step","Step","Coreografias em cima do step.","Aula aeróbica com coreografias sobre a plataforma de step.","Melhorar a condição cardiovascular\nTonificar pernas","Coordenação e ritmo\nTreino aeróbico completo","cardio,gluteos_pernas,resistencia",3,30,"8"),
]
TID = {}
for i, t in enumerate(types, 1):
    slug = t[0]; TID[slug] = i
    ins("class_types", {"id": i, "slug": slug, "name": t[1], "summary": t[2], "description": t[3], "objectives": t[4],
        "benefits": t[5], "goals": t[6], "intensity": t[7], "duration_min": t[8], "active": 1, "sort": i, "regybox_type_ids": t[9]})

# ---------- Horário semanal típico (Regybox: semana 7–13 dez 2026; terça de 22 dez, porque 8 dez foi feriado) ----------
# (dia, hora, minutos, modalidade, instrutor)
S = """
1 07:00 30 bike A|1 07:30 30 trx A|1 08:00 30 pilates A|1 08:30 30 pump A|1 09:30 30 burn C|1 10:00 30 gap C|1 10:30 30 hibrido C
1 12:45 15 bike C|1 13:00 30 treino-funcional C|1 14:00 30 trx C|1 14:30 30 core-arms C|1 15:00 15 booty-abs -|1 16:00 30 bike C|1 16:30 30 core-arms C
1 17:45 15 upper-crush A|1 18:00 30 hiit A|1 18:30 30 pump A|1 19:00 30 ride C|1 19:30 45 zumba D
2 07:00 30 burn A|2 07:30 30 core-arms A|2 08:00 30 hibrido A|2 08:30 30 mobilidade A|2 09:00 30 booty-abs C|2 09:30 30 bike C|2 10:00 30 burn C|2 10:30 30 gap C|2 11:00 30 trx C
2 12:45 15 trx C|2 13:00 30 booty-abs C|2 14:00 30 bike C|2 14:30 30 booty-abs C|2 15:00 15 trx C|2 16:00 30 booty-abs C|2 16:30 30 hibrido C
2 17:45 15 full-booty A|2 18:00 30 gap A|2 18:30 30 trx A|2 19:00 30 hibrido L|2 19:30 30 booty-abs L|2 20:00 30 mobilidade L
3 07:00 30 gap A|3 07:30 30 burn A|3 08:00 30 mobilidade A|3 08:30 30 upper-crush A|3 09:00 30 bike A|3 09:30 30 full-booty -|3 10:00 30 trx C|3 10:30 30 booty-abs C|3 11:00 30 burn C
3 12:45 15 booty-abs C|3 13:00 30 bike C|3 14:00 30 hibrido C|3 14:30 30 core-arms C|3 15:00 15 bike C|3 16:00 30 treino-funcional C|3 16:30 30 bike C
3 17:45 15 abs A|3 18:00 30 ride A|3 18:30 30 core-arms A|3 19:00 30 treino-funcional L|3 19:30 30 burn L|3 20:00 30 mobilidade L
4 07:00 30 bike A|4 07:30 30 hiit A|4 08:00 30 gap A|4 08:30 30 core-arms A|4 09:00 30 mobilidade A|4 09:30 30 hiit A|4 10:00 30 booty-abs C
4 12:45 15 bike C|4 13:00 30 core-arms C|4 14:00 30 booty-abs C|4 14:30 30 treino-funcional C|4 15:00 15 burn C|4 16:00 30 hiit C
4 17:45 15 upper-crush A|4 18:00 30 pump A|4 18:30 30 hibrido A|4 19:00 30 hiit L|4 19:30 30 booty-abs L|4 20:00 30 pilates L
5 07:00 30 trx A|5 07:30 30 core-arms A|5 08:00 30 pilates A|5 08:30 30 gap A|5 09:30 30 bike A|5 10:00 30 treino-funcional C|5 10:30 30 trx C|5 11:00 30 hiit C
5 12:45 15 core-arms C|5 13:00 30 hibrido C|5 14:00 30 gap C|5 14:30 30 bike C|5 15:00 15 hiit C|5 16:00 30 trx C|5 16:30 30 crosstraining C
5 17:45 15 full-booty A|5 18:00 30 trx A|5 18:30 30 bike A|5 19:00 30 step D|5 19:30 30 zumba D
6 10:00 30 gap A|6 10:30 30 treino-funcional A|6 11:00 15 core-arms A
7 10:00 30 bike -|7 10:30 30 burn C
"""
bike_slots = {"bike", "ride"}
for line in S.strip().splitlines():
    for item in line.split("|"):
        d, h, m, slug, who = item.split()
        ins("class_schedules", {"class_type_id": TID[slug], "instructor_id": INS[who], "weekday": int(d), "start_time": h,
            "duration_min": int(m), "availability": "12 bicicletas" if slug in bike_slots else None, "published": 1})

# ---------- Planos (Regybox: planos com canal de venda "integrations") ----------
common = "Acompanhamento permanente por instrutores\nAvaliação física inicial e reavaliações incluídas"
plans = [
 dict(slug="livre-transito", name="Livre de Trânsito", tagline="Acesso total, ao teu ritmo.", price_cents=2599, period="mensal",
      hours_included="Segunda a domingo, em todo o horário", classes_included="Todas as aulas de grupo do horário — mais de 400 aulas por mês",
      conditions="Mensalidade. Condições completas apresentadas no momento da adesão.", commitment="Sem fidelização",
      benefits=common + "\nMais aulas, mais flexibilidade", highlight=1, sort=1, regybox_plan_id=1),
 dict(slug="manha", name="Manhã", tagline="Começa o dia a cuidar de ti.", price_cents=1299, period="mensal",
      hours_included="Segunda a sexta, das 07:00 às 11:00", classes_included="Todas as aulas de grupo nesse período",
      conditions="Mensalidade. Condições completas apresentadas no momento da adesão.", commitment="Sem fidelização",
      benefits=common, highlight=0, sort=2, regybox_plan_id=55),
 dict(slug="hora-do-almoco", name="Hora do Almoço", tagline="Aproveita a pausa do almoço ou a tarde.", price_cents=1299, period="mensal",
      hours_included="Segunda a sexta, das 12:45 às 17:00", classes_included="Todas as aulas de grupo nesse período",
      conditions="Mensalidade. Condições completas apresentadas no momento da adesão.", commitment="Sem fidelização",
      benefits=common, highlight=0, sort=3, regybox_plan_id=49),
 dict(slug="fins-de-semana-e-feriados", name="Fins de Semana e Feriados", tagline="Mesmo ao fim de semana há tempo para ti.", price_cents=1099, period="mensal",
      hours_included="Sábados, domingos e feriados, das 10:00 às 11:00", classes_included="Todas as aulas de grupo nesse período",
      conditions="Mensalidade. Condições completas apresentadas no momento da adesão.", commitment="Sem fidelização",
      benefits=common, highlight=0, sort=4, regybox_plan_id=50),
 dict(slug="bem-estar", name="Bem-Estar", tagline="Mobilidade e equilíbrio entre corpo e mente.", price_cents=1499, period="mensal",
      hours_included="De acordo com os horários das aulas incluídas", classes_included="Pilates, Mobilidade, Yoga e Zumba",
      conditions="Mensalidade. Condições completas apresentadas no momento da adesão.", commitment="Sem fidelização",
      benefits=common, highlight=0, sort=5, regybox_plan_id=54, active=0),
]
for p in plans:
    p.setdefault("active", 1)
    ins("membership_plans", p)

# ---------- Serviços de treino personalizado ----------
services = [
 dict(slug="pt-individual", name="PT Individual", summary="Um plano de treino feito só para ti, com um treinador ao teu lado.",
      description="Treino totalmente adaptado às tuas necessidades e à tua condição física, com acompanhamento individual de um profissional que garante a execução correta e a evolução contínua.",
      features="Avaliação física\nDefinição de objetivos\nPlano de treino individual\nAcompanhamento da evolução",
      benefits="Seguro de treino incluído\nAcesso a todas as aulas de grupo\nPlano alimentar personalizado de oferta\nSem fidelização",
      conditions="Sessões de 30 minutos, 1 ou 2 vezes por semana. Dias e horários marcados de acordo com a tua disponibilidade.",
      price_from_cents=8000, price_note="/mês · 1 sessão de 30 min por semana", sort=1),
 dict(slug="pt-duo", name="PT Duo", summary="Treino personalizado a dois: mais motivação, o mesmo acompanhamento.",
      description="Treina com quem quiseres — amigo, parceiro ou familiar — com um treinador a acompanhar os dois e a respeitar os objetivos de cada um.",
      features="Treino personalizado para duas pessoas\nAcompanhamento por treinador\nObjetivos individuais",
      benefits="Motivação a dois\nCusto partilhado", conditions="Condições sob consulta.", price_from_cents=None, price_note=None, sort=2),
 dict(slug="small-group-training", name="Small Group Training", summary="Treino orientado em pequenos grupos, com objetivos definidos.",
      description="Programação orientada em grupos reduzidos, com o acompanhamento próximo do treinador e a energia do grupo.",
      features="Treino em pequenos grupos\nProgramação orientada\nAcompanhamento do treinador\nObjetivos definidos",
      benefits="Motivação coletiva\nAtenção individual num grupo reduzido", conditions="Condições sob consulta.", price_from_cents=None, price_note=None, sort=3),
]
for s in services:
    ins("services", s)

# ---------- FAQ ----------
faqs = [
 ("Primeira aula","Como funciona a primeira aula?","Pede a tua aula experimental neste site. A nossa equipa contacta-te para combinar o dia e a hora — o pedido só fica marcado depois dessa confirmação. Traz roupa confortável, uma garrafa de água e uma toalha, e chega uns minutos antes."),
 ("Experiência","Preciso de ter experiência?","Não. Os instrutores adaptam os exercícios ao teu nível, quer estejas a começar agora, quer já treines há algum tempo."),
 ("Modalidades","Que modalidades existem?","Temos mais de 15 modalidades de aulas de grupo, de Bike e HIIT a Pilates e Mobilidade. Na página Aulas de grupo podes filtrar por objetivo e ver os horários de cada uma."),
 ("Horários","Quais são os horários?","De segunda a sexta há aulas de manhã, à hora de almoço e ao fim do dia. Ao sábado e ao domingo há aulas de manhã. Consulta o horário completo na página Horários."),
 ("Mensalidades","Quanto custa treinar no FitGroupStudio?","Temos planos para diferentes rotinas: acesso total, só de manhã, à hora de almoço ou ao fim de semana. Os preços atualizados estão na página Planos."),
 ("Fidelização","Os planos têm fidelização?","Os planos de mensalidade atuais não têm fidelização — podes cancelar quando quiseres. As condições completas são apresentadas no momento da adesão."),
 ("Treino personalizado","Como funciona o treino personalizado?","Podes treinar sozinho (PT Individual), a dois (PT Duo) ou em pequeno grupo. Começamos por uma avaliação e pela definição dos teus objetivos. Os dias e horários são combinados contigo."),
 ("Acompanhamento alimentar","O que é o FitGroupStudio Nutrition?","É a nossa aplicação de acompanhamento alimentar. O acesso está disponível para sócios, de acordo com as condições em vigor."),
 ("Reservas","Como reservo as aulas?","Os sócios reservam as aulas através da aplicação Regybox. Se ainda não és sócio, começa por pedir uma aula experimental."),
 ("Localização","Onde fica o estúdio?","No Pavilhão Multiusos de Rio Maior (Av. Dr. Mário Soares), topo norte, 1.º piso."),
]
for i, (c, qq, a) in enumerate(faqs, 1):
    ins("faqs", {"category": c, "question": qq, "answer": a, "sort": i})

# ---------- Blocos de conteúdo (editáveis no painel) ----------
blocks = {
 "hero_kicker": "Rio Maior · Pavilhão Multiusos",
 "hero_title": "Treina em grupo. Evolui com acompanhamento.",
 "hero_subtitle": "Mais de 400 aulas por mês, instrutores sempre presentes e um plano para a tua rotina. Experimenta antes de decidir.",
 "value_title": "Não é um ginásio. É o teu grupo.",
 "value_text": "No FitGroupStudio não treinas sozinho no meio de máquinas. Cada aula é orientada por um instrutor, num grupo que puxa por ti, com treinos pensados para quem quer resultados sem complicações.",
 "differentiators": "Instrutor em todas as aulas|Ninguém fica perdido: há sempre alguém a corrigir, motivar e adaptar.\nMais de 15 modalidades|De Bike e HIIT a Pilates e Mobilidade — escolhes o que te faz bem.\nAvaliação física incluída|Avaliação inicial e reavaliações para veres a tua evolução.\nSem fidelização|Planos mensais que podes cancelar quando quiseres.",
 "groups_intro": "Aulas de 15 a 45 minutos, de segunda a domingo. Escolhe pelo teu objetivo.",
 "pt_intro": "Um treinador dedicado aos teus objetivos — sozinho, a dois ou em pequeno grupo.",
 "nutrition_intro": "O treino é metade do caminho. A FitGroupStudio Nutrition ajuda-te com a outra metade.",
 "nutrition_body": "A FitGroupStudio Nutrition é a aplicação de acompanhamento alimentar do estúdio, pensada para complementar o teu treino com orientação adaptada a ti.",
 "nutrition_features": "",
 "nutrition_access": "O acesso é feito através do estúdio. Fala connosco para saberes como começar.",
 "nutrition_exclusive": "Exclusivo para sócios, de acordo com as condições em vigor.",
 "about_history": "",
 "about_mission": "",
 "about_vision": "",
 "about_values": "",
 "about_philosophy": "Treino orientado, em grupo, adaptado a cada pessoa. Acreditamos que a constância vence a intensidade e que treinar acompanhado faz toda a diferença.",
 "about_facilities": "O estúdio fica no Pavilhão Multiusos de Rio Maior, topo norte, 1.º piso.",
 "about_team": "",
 "trial_success": "Recebemos o teu pedido! A nossa equipa vai contactar-te para combinar a tua aula experimental. Atenção: o pedido ainda não é uma reserva confirmada.",
 "legal_privacy": open(os.path.join(os.path.dirname(__file__), "legal_privacy.md"), encoding="utf-8").read(),
 "legal_cookies": open(os.path.join(os.path.dirname(__file__), "legal_cookies.md"), encoding="utf-8").read(),
 "legal_data": open(os.path.join(os.path.dirname(__file__), "legal_data.md"), encoding="utf-8").read(),
 "legal_terms": open(os.path.join(os.path.dirname(__file__), "legal_terms.md"), encoding="utf-8").read(),
}
for k, v in blocks.items():
    ins("content_blocks", {"key": k, "value": v})

path = os.path.join(os.path.dirname(__file__), "..", "migrations", "0002_seed.sql")
open(path, "w", encoding="utf-8").write("\n".join(out) + "\n")
print("ok", len(out), "linhas")
