# Site FitGroupStudio — guia de publicação (0 €)

Site público, CRM e painel de administração em Cloudflare Workers + D1 (planos gratuitos). Arquitetura, limites e decisões: `docs/ARQUITETURA.md`.

> **Regra:** não ative o plano Workers Paid nem adicione um cartão. Nada aqui o exige.

## Publicação atual: Cloudflare Pages (gratuito)
- Base de dados `fitgroupstudio-db` (migrações 0001–0003 aplicadas) criada na conta Cloudflare do estúdio (Europa Ocidental), com o esquema e os dados iniciais.
- **O domínio fitgroupstudio.pt é publicado a partir do ramo `site-2026`** (os outros ramos, `main` incluído, só geram pré-visualizações).
- Projeto Pages **fitgroupstudio**, ligado a este repositório: https://fitgroupstudio.pages.dev
- O Pages lê o `wrangler.jsonc`: publica a pasta `pages/` (ficheiros estáticos + `pages/_worker.js`) e liga a base de dados D1 automaticamente.
- **Depois de alterar o código em `src/`**, corra `npm run build` para regenerar `pages/_worker.js`, faça commit e push. O Pages publica sozinho.
- **Entrada no painel: chaves de acesso (passkeys)** — impressão digital, rosto ou PIN do dispositivo. Não há palavras-passe nem segredos a configurar. Novos membros da equipa entram por um convite de uso único gerado em *Utilizadores*.
- Opcional: login Google (segredos `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` em Pages → Settings → Variables and Secrets; URI de retorno `https://fitgroupstudio.pages.dev/admin/auth/callback`).
- Se mudar para um domínio próprio, as chaves de acesso ficam associadas ao endereço antigo: depois da mudança, cada pessoa cria uma nova chave a partir de um convite.
- As tarefas diárias (RGPD e automatizações) correm na primeira visita de cada dia, porque o Pages não tem tarefas agendadas.
- Alternativa com Workers: `wrangler.workers.jsonc` (`npm run deploy:workers`), com tarefa agendada nativa. As secções seguintes descrevem esse caminho.

## 1. Pré-requisitos (gratuitos)
- Node.js 20 ou superior.
- Conta Cloudflare gratuita: https://dash.cloudflare.com/sign-up
- Conta Google para o login do painel.

## 2. Instalar e criar a base de dados
```bash
npm install
npx wrangler login
npx wrangler d1 create fitgroupstudio-db
```
Copie o `database_id` devolvido para o `wrangler.jsonc` (substitua os zeros). Depois:
```bash
npx wrangler d1 migrations apply fitgroupstudio-db --remote
```

## 3. Login Google do painel (gratuito, sem faturação)
1. Em https://console.cloud.google.com crie um projeto (não associe conta de faturação).
2. *APIs e serviços → Ecrã de consentimento OAuth:* tipo Externo, nome "Painel FGS"; âmbitos `openid`, `email`, `profile`.
3. *Credenciais → Criar ID de cliente OAuth → Aplicação Web.* URI de redirecionamento: `https://fitgroupstudio.<a-sua-conta>.workers.dev/admin/auth/callback`
4. Guarde os segredos:
```bash
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put ADMIN_BOOTSTRAP_EMAIL   # o seu email Google: fica administrador no 1.º login
npx wrangler secret put HASH_SALT               # um texto aleatório longo
```

## 4. Publicar
```bash
npx wrangler deploy
```
O site fica em `https://fitgroupstudio.<a-sua-conta>.workers.dev`. Entre em `/admin`, depois em **Configurações**: confirme o WhatsApp, o link do Regybox e o da app Nutrition. Em **Utilizadores**, adicione a equipa.

## 5. Opcionais (gratuitos)
- **Aviso no Telegram de novos pedidos:** crie um bot com o @BotFather e depois corra `npx wrangler secret put TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID`.
- **Anti-spam Turnstile:** no painel Cloudflare, abra Turnstile → Add widget e depois corra `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET` como segredos.
- **Google Search Console:** propriedade por prefixo de URL → método "etiqueta HTML". Cole o código em Configurações e depois submeta `/sitemap.xml`.

## 6. Desenvolvimento local
```bash
printf 'DEV_LOGIN=1\nADMIN_BOOTSTRAP_EMAIL=admin@fgs.test\nHASH_SALT=dev\n' > .dev.vars
npx wrangler d1 migrations apply fitgroupstudio-db --local
npm run dev
```
Em http://localhost:8787/admin/login entre com `admin@fgs.test` (o login de desenvolvimento só funciona em localhost).

## 7. Cópias de segurança
O D1 guarda 7 dias de histórico (Time Travel). Para uma cópia mensal:
```bash
npx wrangler d1 export fitgroupstudio-db --remote --output backup-AAAA-MM.sql
```

## Estrutura
```
src/index.ts          rotas, sitemap, robots, contador de visitas, cron RGPD
src/site/             páginas públicas e formulários
src/admin/            painel: CRM, funil, conteúdos, configurações, RGPD
src/lib/              HTML seguro, autenticação, base de dados, anti-spam
migrations/           esquema e dados iniciais (gerados de scripts/gen_seed.py)
public/               CSS, JS, fontes, ícones (servidos gratuitamente)
docs/ARQUITETURA.md   decisões, ferramentas, limites, plano
```

## Página da campanha de janeiro 2027
- Endereço: `/promocao-janeiro`. Código: `src/site/promo.ts`, `public/css/promo.css`, `public/js/promo.js`. Ao mudar o CSS ou o JS, aumentar `V` em `promo.ts`.
- Termina sozinha às 00:00 de 31/01/2027 (hora de Lisboa): passa a mostrar que a promoção acabou, recusa pedidos e sai do sitemap. Teste local: `?agora=2027-01-31T00:00:00Z`.
- Inscrição: todos os botões de inscrição do site (promoção, planos e página inicial) abrem a página de planos da Regybox (`REGYBOX_SIGNUP` em `src/site/layout.ts`, ou *Configurações > Formulário de inscrição na Regybox*). O texto desse formulário edita-se na Regybox.
- WhatsApp: menu com 5 perguntas rápidas (`WA_QS`). Cada pergunta é contada em separado no Funil.
- Os pedidos de contacto entram na tabela `leads` (campanha `promocao-janeiro-2027`) e são recolhidos pelo CRM central (`fgs-ai`).
- Métricas próprias em Painel > Funil: visitas, cliques para a Regybox, WhatsApp por pergunta, contactos enviados e pedidos de aula experimental.
- Meta Pixel, GA4 e ligação às avaliações Google: Painel > Configurações. Com um ID preenchido, a página pede consentimento antes de carregar o Pixel ou o GA4. **Atualizar antes a política de cookies**, que hoje diz que o site não os usa.
- Testemunhos: Painel > Testemunhos (com consentimento confirmado). Aparecem sozinhos na página.
- Horário: imagem em `public/img/promo/horario-jan-2027.*` (cortada em baixo, sem o selo antigo "Oferta da 1.ª mensalidade"). A lista por dia e a tabela de preços leem a base de dados.
- Secções recolhidas (`<details>`): horários completos, tabela de preços e pedido de contacto. Os testemunhos só aparecem se existirem no painel, ativos e com consentimento.

- **Email de cada pedido:** `docs/aviso-email.gs` corre na conta Google do estúdio (Apps Script, aplicação Web). O endereço fica na definição `lead_webhook_url`. O email leva os dados do pedido e é enviado sem atrasar o visitante; se falhar, o pedido continua no painel.
- **Teste A/B do título (preparado, desligado):** `HEROES` e `HERO_ATIVO` em `promo.ts`; `?titulo=B` mostra a outra versão. **Nomes das aulas:** só os do horário publicado. **Origem dos cliques de inscrição:** eventos `promo_rb_*` no painel.
