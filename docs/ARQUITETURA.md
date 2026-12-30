# FitGroupStudio — Arquitetura, ferramentas e plano (MVP)

Versão 1 · 17 de dezembro de 2026 · Orçamento: **0 € de implementação e 0 € de subscrições obrigatórias**

---

## 1. Decisões técnicas

| Decisão | Escolha | Porquê |
|---|---|---|
| Alojamento | **Cloudflare Pages (plano Free)** em modo avançado (`_worker.js`), subdomínio gratuito `fitgroupstudio.pages.dev`; código compatível com Workers | Uso comercial permitido; ficheiros estáticos gratuitos e ilimitados; ao atingir limites o serviço recusa pedidos — **não cobra** |
| Base de dados | **Cloudflare D1 (Free)** | SQLite gerida, sem pausa por inatividade, recuperação a 7 dias, limites que bloqueiam em vez de faturar |
| Código | TypeScript, sem framework, renderização no servidor | Respostas leves dentro do limite de 10 ms de CPU por pedido; o site funciona sem JavaScript |
| Login do painel | **Chaves de acesso (WebAuthn/passkeys)**, biblioteca open-source SimpleWebAuthn; convites de uso único; Google OAuth opcional | Sem palavras-passe nem segredos de terceiros; resistente a phishing; verificação de assinatura leve (cabe no limite de CPU) |
| Imagens | Guardadas em D1 (máx. 1,5 MB cada), redimensionadas no navegador | Evita o R2, que pode pedir um método de pagamento para ser ativado |
| Notificações | Painel (alertas) + **Telegram Bot opcional** (gratuito), sem dados pessoais na mensagem | Não há serviço de email gratuito fiável sem domínio próprio |
| Anti-spam | Honeypot, tempo mínimo, limite por IP (com hash) + **Turnstile opcional** (gratuito) | Proteção sem cookies nem custos |
| Métricas | Contador próprio de visitas, **sem cookies** | Permite calcular visitante → lead sem banner de cookies |
| Reservas | Ligação para o Regybox + horário informativo | Sem simulação de reservas nem vagas inventadas |
| WhatsApp | Click to Chat (`wa.me`) com mensagem por página | Sem API paga |

### Serviços excluídos (verificado)

| Serviço | Motivo da exclusão |
|---|---|
| Vercel (Hobby) | O plano gratuito só permite uso pessoal e não comercial; o site de um estúdio conta como comercial |
| Cloudflare Zero Trust / Access | O registo pede dados de pagamento, mesmo no plano Free |
| Cloudflare R2 | Pode pedir um método de pagamento antes de criar o primeiro bucket |
| Supabase (Free) | Pausa projetos com pouca atividade durante uma semana; sem backups no plano gratuito |
| Palavras-passe no Worker | O hashing seguro (PBKDF2 forte) excede os 10 ms de CPU do plano gratuito; enfraquecê-lo seria inseguro |

---

## 2. Tabela de ferramentas e limites gratuitos

| Ferramenta | Funcionalidade | Plano | Limites gratuitos | Restrições | Custo atual | Possíveis custos futuros |
|---|---|---|---|---|---|---|
| Cloudflare Workers | Alojamento do site e do painel | Workers Free | 100 000 pedidos dinâmicos/dia; ficheiros estáticos ilimitados; 10 ms CPU/pedido; 20 000 ficheiros estáticos | Acima do limite: erro 1027 até à meia-noite UTC (sem cobrança) | 0 € | Só se for ativado o Workers Paid (5 US$/mês) — **não ativar** |
| Cloudflare D1 | Base de dados e imagens | Workers Free | 5 M linhas lidas/dia; 100 000 linhas escritas/dia; 500 MB por base; 5 GB por conta; 7 dias de recuperação | Acima do limite: consultas falham até ao dia seguinte (sem cobrança) | 0 € | Idem |
| Tarefas diárias | Limpeza RGPD e automatizações | Código próprio | Correm na 1.ª visita de cada dia (o Pages não tem cron) | — | 0 € | Nenhum |
| Subdomínio `workers.dev` | Endereço público | Gratuito | — | Endereço do tipo `fitgroupstudio.<conta>.workers.dev` | 0 € | Domínio próprio, quando quiser (opcional) |
| Chaves de acesso (WebAuthn) | Login do painel | Padrão aberto + SimpleWebAuthn (MIT) | Sem limites | Requer navegador recente | 0 € | Nenhum |
| Google OAuth (opcional) | Login alternativo | Gratuito | — | Não exige faturação | 0 € | Nenhum |
| Telegram Bot API | Aviso de novos pedidos (opcional) | Gratuito | — | A mensagem não contém dados pessoais | 0 € | Nenhum |
| Cloudflare Turnstile | Anti-spam (opcional) | Gratuito | Até 20 widgets | — | 0 € | Nenhum |
| WhatsApp Click to Chat | Contacto | Gratuito | — | Sem automação | 0 € | WhatsApp Business API (fase futura, paga) — não usar |
| Regybox | Reservas dos sócios | Ligação externa | — | Sem integração no site nesta fase (ver §7) | 0 € | Depende das condições da Regybox |
| Google Search Console | SEO | Gratuito | — | Verificação por meta tag (campo no painel) | 0 € | Nenhum |
| Google Maps (incorporação) | Mapa nos contactos | Gratuito (embed) | — | Só carrega após clique | 0 € | Nenhum |
| Archivo e Manrope | Tipografia | Open-source (OFL) | — | Alojadas no próprio site | 0 € | Nenhum |
| Wrangler, TypeScript | Desenvolvimento e publicação | Open-source | — | — | 0 € | Nenhum |
| GitHub (opcional) | Guardar o código | Free | Repositórios privados ilimitados | — | 0 € | Nenhum |

**Custo total obrigatório: 0 € de implementação e 0 € de subscrições.** Não foi associado nenhum cartão nem ativado nenhum serviço pago.

---

## 3. Estrutura de páginas (URLs)

| Página | URL |
|---|---|
| Página inicial | `/` |
| Aulas de grupo (filtros por objetivo) | `/aulas-de-grupo`, `/aulas-de-grupo?objetivo=forca` |
| Ficha de modalidade | `/aulas-de-grupo/<modalidade>` |
| Horários | `/horarios` |
| Treino personalizado | `/treino-personalizado` |
| Acompanhamento alimentar | `/acompanhamento-alimentar` |
| Planos e mensalidades | `/planos` |
| Sobre nós | `/sobre-nos` |
| Contactos (com formulário) | `/contactos` |
| Perguntas frequentes | `/perguntas-frequentes` |
| Aula experimental | `/aula-experimental` |
| Pedido de adesão / interesse | `/aderir?plano=…`, `/interesse?servico=…` |
| Páginas legais | `/privacidade`, `/cookies`, `/tratamento-de-dados`, `/termos` |
| SEO | `/sitemap.xml`, `/robots.txt` |
| Painel | `/admin` |

SEO incluído: títulos e descrições por página, URLs legíveis, canonical, Open Graph, dados estruturados (`ExerciseGym` com morada, coordenadas e horário; `FAQPage`; `BreadcrumbList`), sitemap, robots, imagens com carregamento diferido e foco local em Rio Maior.

---

## 4. Modelo de dados (D1)

Ficheiro completo: `migrations/0001_schema.sql`.

| Entidade do briefing | Tabela | Notas |
|---|---|---|
| Admin users | `admin_users`, `sessions`, `oauth_states` | Perfis `admin` e `colaborador` (o campo permite mais perfis no futuro) |
| Leads | `leads`, `lead_status_history` | UUID; origem, página, campanha e UTM; histórico de estados para o funil |
| Lead interactions | `lead_interactions` | Tipo, resultado, notas, utilizador e data |
| Lead tasks | `lead_tasks` | Data, responsável e conclusão |
| Services | `services` | PT Individual, PT Duo (Small Group Training desativado em dezembro de 2026; reativável em Treino personalizado) |
| Class types | `class_types` | Intensidade, duração, objetivos, filtros, foto, ativo/arquivado |
| Class schedules | `class_schedules` | Dia, hora, duração, instrutor, publicado |
| Instructors | `instructors` | Visibilidade pública controlável |
| Membership plans | `membership_plans` | Preço em cêntimos, periodicidade, fidelização, ativo |
| Testimonials | `testimonials` | Só aparecem com autorização confirmada |
| Website settings | `settings`, `content_blocks`, `media` | Textos, contactos, SEO, imagens |
| Campaigns | `campaigns` | Associadas por `utm_campaign` |
| Contact requests | `contact_requests` | Não contam como leads nem como sócios |
| Consent records | `consent_records`, `data_subject_requests` | Versão da política, texto apresentado, data, retirada |
| Booking requests | `booking_requests` | Pedido → agendada → realizada/faltou; nunca é uma reserva Regybox |
| Suporte | `visits_daily`, `rate_limits`, `audit_log` | Métricas sem cookies, anti-spam, registo de atividade |

Chaves primárias e estrangeiras com `ON DELETE` adequado, verificações (`CHECK`) nos estados e valores, e índices para estado, datas, telefone, nome, responsável e próximo contacto.

**Políticas de acesso:** a base de dados não é exposta ao navegador. Todo o acesso passa pelo servidor, que verifica sessão, perfil e token CSRF em cada pedido. Os visitantes só podem submeter formulários e ler conteúdo público.

---

## 5. Permissões

| Ação | Administrador | Colaborador |
|---|---|---|
| Painel, funil, leads, tarefas, pedidos de contacto | ✓ | ✓ |
| Alterar estados, registar interações, notas e tarefas, criar leads | ✓ | ✓ |
| Exportar CSV, exportar dados de um titular, anonimizar | ✓ | ✗ |
| Modalidades, horários, instrutores, planos, serviços, campanhas, textos, testemunhos, FAQ | ✓ | ✗ |
| Configurações, utilizadores, RGPD, registo de atividade | ✓ | ✗ |

Testado: o colaborador recebe "403" nas áreas reservadas; pedidos sem token CSRF ou de outra origem são recusados; contas Google não registadas não entram.

---

## 6. Fluxos

**Visitante → lead.** Página → "Experimentar" (modalidade pré-selecionada) → formulário validado no servidor → lead + pedido de aula + 2 registos de consentimento + histórico "Novo contacto" → página de agradecimento com WhatsApp (avisa que não é uma reserva) → alerta no painel e Telegram opcional. Se o mesmo telemóvel já tiver um lead em aberto, o pedido é acrescentado a esse lead em vez de criar um duplicado.

**Atribuição sem cookies.** O site acrescenta `utm_*`, a origem (`o`) e a página de entrada (`lp`) às ligações internas da visita; o formulário envia-os. Canal deduzido: Instagram, Facebook, Google, TikTok, WhatsApp, campanha, direto…

**CRM.** Novo contacto → Contactado → A aguardar resposta → Aula agendada (com data) → Aula realizada → Em negociação → Convertido (data e plano) / Não convertido (motivo). Cada mudança fica registada com utilizador e data. Interações, tarefas, próxima data de contacto, filtros, pesquisa por nome e telefone, e ligação direta ao WhatsApp com mensagem preparada.

**Funil e métricas.** Coorte de leads do período e a etapa máxima que atingiram (mesmo que tenham saltado etapas): visitante→lead, lead→aula marcada, comparência, aula→sócio, conversão global, origem dos sócios e tempo médio até à conversão. Pedidos de contacto nunca contam como sócios.

**RGPD.** Consentimento de tratamento obrigatório e marketing separado e opcional. Sem campos de saúde, com aviso nos campos livres. Os pedidos dos titulares ficam registados com prazo de 30 dias. Há exportação em JSON, anonimização e registo da retirada de consentimento. Uma tarefa diária anonimiza os leads não convertidos sem atividade há 24 meses e os pedidos de contacto com mais de 12 meses; os dois prazos são configuráveis.

---

## 7. Integrações

| Integração | Estado no MVP | Nota |
|---|---|---|
| Regybox | Botão de reservas + horário informativo | A conta FGS tem acesso por chave de API (só leitura), que usei para importar as modalidades, os planos, a morada e um horário semanal real. Integrar vagas em tempo real no site exige confirmar com a Regybox que esse uso é **autorizado e gratuito** — fase "Prioridade alta". |
| WhatsApp | Click to Chat com mensagens por página | Número configurável no painel |
| Google Maps | Incorporação com clique prévio | Privacidade |
| Search Console | Campo para o código de verificação | Gratuito |
| Telegram | Aviso opcional sem dados pessoais | Configurar `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID` |

---

## 8. Dados importados do Regybox (reais, a confirmar)

- **Morada:** Av. Dr. Mário Soares – Pavilhão Multiusos, Topo Norte, 1.º piso, 2040-413 Rio Maior; telefone 914 185 269, telemóvel 937 114 805, email s.sucesslda@gmail.com, Instagram e Facebook.
- **Planos publicados no Regybox:** Livre-Trânsito 25,99 €, Manhãs 12,99 €, Hora de almoço 12,99 €, Fim de Semana 10,99 € (todos mensais e sem fidelização). O Bem-Estar (14,99 €) foi importado **desativado** porque não consta do briefing.
- **PT Individual:** desde 80 €/mês (1 sessão de 30 min por semana), segundo o plano publicado. PT Duo fica "sob consulta", porque os preços do Regybox não estão no canal público.
- **Horário:** 107 aulas por semana (semana de 7 a 13 de dezembro; a terça-feira vem de 22 de dezembro, porque 8 de dezembro foi feriado). Instrutores: César Lopes, Adelson Junior, Lara Faustino e Daniel Lopes.
- **Modalidades:** as 16 do briefing e mais 4 que estão no horário real (Híbrido, Upper Crush, Zumba e Step).

---

## 9. Itens a validar antes de publicar

1. **Horário de funcionamento:** o briefing indica 07:30–11:00, mas no Regybox as aulas começam às 07:00 e há aulas até às 11:30. Confirmado pelo estúdio em 30/12/2026: 07:30–11:00, 12:45–17:00 e 17:45–20:30; fins de semana 10:00–11:15.
2. **Número de WhatsApp** (configurado provisoriamente com 937 114 805).
3. **Link de reservas Regybox** e **link da app FitGroupStudio Nutrition** (vazios; o botão aparece quando forem preenchidos).
4. **Textos legais:** denominação social, NIF, sede e prazos de retenção — validar juridicamente.
5. **Descrições das modalidades,** sobretudo Híbrido e Ride, e as intensidades.
6. **Funcionalidades e capturas de ecrã** da app Nutrition (a página só mostra o que for preenchido).
7. **Fotografias reais,** testemunhos com autorização e textos "Sobre nós" (história, missão, visão, valores).
8. Se o seguro anual (10 €) se aplica às mensalidades.

---

## 10. Plano de implementação

| Fase | Conteúdo | Estado |
|---|---|---|
| MVP | Site completo e responsivo, modalidades com filtros, planos, formulários, base de dados, CRM, painel, WhatsApp, gestão de conteúdos, SEO técnico, RGPD | **Concluído e testado localmente** |
| Publicação | Base de dados criada e preenchida; projeto Pages `fitgroupstudio.pages.dev` ligado ao GitHub; painel com chaves de acesso e convite do 1.º administrador | **Concluído** |
| Prioridade alta | Funil avançado ✓, horários ✓, instrutores ✓, campanhas ✓, relatórios de conversão ✓, analytics sem cookies ✓; **pendente:** integração Regybox (após autorização) | Quase concluída |
| Futura — automatizações comerciais | Tarefas automáticas: contactar novo lead em 24 h; confirmar presença na véspera da aula; seguimento no dia seguinte à aula; remarcar se faltou; recontactar leads parados há 5 dias; fechar proposta em negociação. Resumo diário opcional no Telegram, sem dados pessoais | **Concluído** |
| Futura — integrações de marketing | Mensagens de WhatsApp prontas por fase no CRM (Click to Chat); ligações de campanha com UTM prontas a copiar | **Concluído** |
| Futura — WhatsApp Business API | A API oficial cobra por conversa: incompatível com os 0 €. Mantém-se o Click to Chat | Não aplicável a 0 € |
| Futura — reservas no site, sincronização Regybox, área de sócios | Dependem de uma integração Regybox autorizada (os dados dos sócios e as vagas estão no Regybox). Sem ela, seria preciso simular reservas, o que o briefing proíbe | Bloqueado: falta autorização da Regybox |
| Futura — integração Nutrition | Falta a informação técnica da app (existe o repositório privado `FitGroupStudio/nutri-o`, ainda por analisar) | Por analisar |

## 11. Domínio oficial (futuro)

Não é preciso reconstruir nada: adicionar o domínio na Cloudflare, ligá-lo ao Worker (Custom Domain) e definir `PUBLIC_BASE_URL` com o novo endereço. O site redireciona automaticamente para o domínio oficial, e o sitemap e os links canónicos passam a usá-lo. No Google OAuth, basta acrescentar o novo endereço de retorno.

## 12. Confirmação financeira

- Não foram contratados serviços, comprados domínios, templates, plugins, imagens ou créditos.
- Não foi associado nenhum cartão nem ativada faturação automática.
- Todos os serviços usados param ao atingir o limite gratuito, em vez de cobrar.
- Não há inteligência artificial em nenhuma funcionalidade do site.

## Redesign 2027 (dezembro de 2026)

- **Preços dos planos — fonte única.** Cada plano tem `price_cents` (preço atual) e, opcionalmente, `next_price_cents` + `next_price_from` (data, hora de Lisboa). Todo o site (cartões, comparação, barra promocional, contador, campanha de janeiro) é calculado em `src/lib/pricing.ts` a partir destes campos. A partir das 00:00 de `next_price_from` o site mostra só o novo preço e a campanha desaparece; a tarefa diária passa o próximo preço para `price_cents`. Para desligar a campanha sem mexer nos preços: definição `price_campaign = 0`.
- **Treino personalizado:** sem preços em nenhuma área do site; cada serviço tem a sua mensagem de WhatsApp (`services.whatsapp_message`).
- **Horário oficial de janeiro de 2027:** 75 aulas por semana; modalidades com categoria (`class_types.category`: cardio, forca, gluteos, funcional, mobilidade) para cores e filtros. Ride e Yoga ficaram arquivadas (não estão no horário). Ligações antigas (`booty-abs`, `core-arms`, `full-booty`, `upper-crush`) redirecionam para os novos nomes.
- **Aula experimental:** novo campo «dia preferencial» (`leads.preferred_day`, `booking_requests.preferred_day`); o mesmo contacto não cria dois pedidos em 30 minutos.
- **Custos:** continua tudo nos planos gratuitos da Cloudflare (0 €).
## Domínio próprio (fitgroupstudio.pt)

- O domínio oficial vem da definição `site_url` na base de dados (ex.: `https://fitgroupstudio.pt`). Enquanto não estiver definida usa-se `PUBLIC_BASE_URL` (pages.dev). Mudar o domínio oficial não precisa de novo deploy.
- `www.` e `http://` redirecionam sempre (301) para `https://` sem `www`, no próprio site — sem regras pagas nem adicionais na Cloudflare.
- fitgroupstudio.pages.dev continua a funcionar; as etiquetas canónicas, o sitemap e o Open Graph apontam para o domínio oficial. Para redirecionar também o pages.dev para o domínio oficial: definição `redirect_to_official = 1` (o painel /admin nunca é redirecionado).
- As chaves de acesso (passkeys) do painel estão ligadas ao endereço onde foram criadas: depois da mudança, criar uma chave nova no domínio oficial.

## FitGroupStudio Nutrition (plataforma dos sócios)

- A plataforma é um projeto separado (https://nutri-socios.pages.dev/, repositório `nutri-o`). O site principal só a apresenta e liga para ela (nova janela): não tem login próprio, não guarda credenciais e não acede aos dados da plataforma.
- Endereço da plataforma: definição `nutrition_app_url`. Textos: blocos `nutrition_*` (funcionalidades e passos no formato `Título|Descrição`).
- Página `/nutricao` (o antigo `/acompanhamento-alimentar` redireciona 301). Acesso também no menu (telemóvel), no rodapé, na página inicial e na página de planos.
- As funcionalidades descritas no site foram confirmadas na página de privacidade da própria plataforma (versão 1.2, 17/12/2026).

## Auditoria comercial (21 dez 2026)

- Migração `0005_conversoes.sql`: tabela `events_daily` (dia, evento, página, contagem) e coluna `services.audience` ("Indicado para").
- `POST /api/ev`: contagem agregada de cliques (WhatsApp, aula experimental, planos, PT, Nutrition, horários, telefone, email) e de início/envio do formulário. Sem cookies, sem IP, sem dados pessoais, sem ferramentas de terceiros; só aceita pedidos da própria origem e eventos de uma lista fechada. Consulta no painel → Funil → "Interações no site".
- Imagens com variante `-640.webp` servidas por `/media/<id>?w=640` (srcset).
- Novos blocos de conteúdo editáveis: hero_trust, value_quote, location_access, about_difference, nutrition_home_*, nutrition_privacy.
- Rollback: reverter para o commit anterior em `site-2026` (90b3cce); a migração 0005 é só aditiva e pode ficar.

## Nutrição: ecrãs ilustrativos (21 dez 2026)
- `public/img/nutricao/*.webp`: cinco ecrãs desenhados no estilo da plataforma (plano do dia, diário, código de barras, assistente, evolução), com dados de exemplo e a indicação "Imagem ilustrativa". Não são capturas de contas reais.
- Fonte das imagens fora do repositório; para refazer, desenhar de novo e exportar a 640 px de largura (WebP com transparência).
- Corrigido: as secções com `aria-labelledby` apontavam para títulos sem `id`; `sectionHeadId()` passa a dar o `id` ao título.

## Vídeos e fotografias das aulas (21 dez 2026)
- Origem: 12 vídeos verticais do estúdio (autorização de imagem confirmada pelo FitGroupStudio). Os originais e masters ficam fora do site (não são públicos).
- Fotografias: um fotograma por modalidade escolhido por nitidez/luz/movimento (`media-src/score.py`), corrigido (ruído, equilíbrio de brancos, CLAHE, gama) e recortado 4:3; os vídeos de 352×640 e 464×848 foram ampliados ×2 com EDSR (OpenCV dnn_superres), sem alterar rostos. Publicadas como WebP + WebP 640 + AVIF em `public/img/<sha256>`; registo em `media` (size 0) e `class_types.photo_id`. O servidor entrega AVIF a quem o aceita (`Vary: Accept`).
- Vídeos: clips de 6 s sem som em `public/video/<modalidade>.mp4` + poster WebP; montagem 4:5 de 16 s (`montagem.mp4`). Configuração única em `src/site/media.ts`.
- Onde aparecem: botão "Ver vídeo" nos cartões e na página de cada modalidade (janela `<dialog>`), faixa "As aulas em vídeo" na Comunidade, montagem ao lado do título da página inicial (só ≥1024 px, pausa fora do ecrã, respeita "reduzir movimento", botão Pausar) e secção "O FitGroupStudio por dentro" em Sobre nós.
- Pump: o vídeo é demasiado escuro e tremido; mantém-se a fotografia anterior.

## Domínio oficial fitgroupstudio.pt (21 dez 2026)
- Zona fitgroupstudio.pt na Cloudflare (plano Free), servidores de nomes rory/zariyah.ns.cloudflare.com definidos na LusoAloja (entidade gestora).
- Domínios personalizados do projeto Pages: fitgroupstudio.pt e www.fitgroupstudio.pt (SSL ativo).
- Definições: `site_url = https://fitgroupstudio.pt`, `redirect_to_official = 1`; `PUBLIC_BASE_URL = https://fitgroupstudio.pt` (wrangler.jsonc).
- Redirecionamentos 301: http→https e www→sem www (código); fitgroupstudio.pages.dev → fitgroupstudio.pt (só o endereço principal; as pré-visualizações xxx.fitgroupstudio.pages.dev não redirecionam).
- Rollback do domínio: pôr `redirect_to_official = 0` (efeito imediato, sem deploy).

## Resiliência sem custos (26 dez 2026)
- O limite gratuito da D1 (5 milhões de leituras/dia) é da conta Cloudflare inteira, partilhado com os outros projetos (fgs-os, fgs-ai, gestão financeira). A 26/12 esgotou e o site deixou de abrir.
- Agora: páginas públicas em cache na rede da Cloudflare (5 min); dados gerais em memória (60 s); imagens servidas de /img sem consultar a D1.
- Se a D1 falhar: serve a última versão boa de cada página (cache de reserva, 30 dias) ou, em último caso, a cópia estática em public/_snap (gerar com `node scripts/snapshot.mjs http://127.0.0.1:8788` com a base local igual à de produção, antes de publicar).
- Os formulários precisam da D1: durante uma falha, os pedidos seguem por WhatsApp/telefone.
- Fotografias de 26/12: Glúteo (afundo na máquina), sala de treino personalizado (versão melhorada) e grupo com instrutor (topo de Sobre nós) — SQL em media-src/fotos_26dez.sql.
