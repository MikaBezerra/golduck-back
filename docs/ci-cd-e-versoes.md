# CI/CD e versões

## Workflows (`.github/workflows/`)

| Workflow | Quando roda | O que faz |
| --- | --- | --- |
| `ci.yml` | PR para `develop`/`main` e push nessas branches | lint, valores sensíveis dos `.env` criptografados, tipos (testes inclusive), testes com cobertura mínima e build; migrações aplicadas do zero num Postgres 18 (no schema `develop`, como nos ambientes publicados) e checagem de que o `schema.prisma` não mudou sem migração |
| `pr-title.yml` | abertura e edição de PR | exige título no padrão Conventional Commits (`feat: ...`, `fix: ...`), usado no squash merge |
| `release.yml` | push na `main` | [release-please](https://github.com/googleapis/release-please): PR de release com `CHANGELOG.md` e versão; ao fazer merge, cria a tag `vX.Y.Z` |
| `deploy.yml` | push na `develop` (develop) e na `main` (produção) | job **Migrações**: aplica as migrações no banco do ambiente (sempre roda). Job **Deploy na Vercel**: só depois das migrações e **desligado** até a variável `DEPLOY_ENABLED` ser `true` |

`npm run verify` roda localmente o mesmo que o `ci.yml` (precisa do Postgres no ar para o `db:check`).

## Fluxo e versões

Branch da feature → PR (squash) para `develop` → `develop` levada para a `main` → release-please.
`feat` sobe a versão minor, `fix` sobe a patch e `feat!`/`BREAKING CHANGE` sobe a major.

- **Levar a develop para a produção:** `git push origin develop:main`, um avanço direto (fast-forward) da
  `main`, sem PR. O repositório só aceita squash, e um squash da `develop` na `main` faria as duas
  histórias divergirem (e o próximo envio daria conflito). O push na `main` dispara as migrações e o deploy
  de produção.
- O release-please roda a cada push na `main`, mas abre o PR de release na `develop`, a branch padrão do
  repositório. O merge dele (versão e `CHANGELOG.md`) vai para a produção no próximo `git push origin develop:main`.
- Nunca faça commit direto na `main`: o próximo envio deixaria de ser um avanço direto e seria recusado.
  Um PR de `develop` para `main` com squash também cria um commit novo na `main` (aconteceu no #9). Se
  acontecer, alinhe trazendo a `main` para a `develop` (`git switch develop && git merge origin/main && git push`)
  e siga com o `git push origin develop:main`.
- A `main` passou a ser a `develop` em 04/12/2026 (o commit inicial que o GitHub criou foi descartado).

## Configuração no GitHub

- **Environments** `develop` e `production`, com os secrets `DOTENV_PRIVATE_KEY_DEVELOP` e
  `DOTENV_PRIVATE_KEY_PRODUCTION`; cada um aceita deploy só da sua branch. Se a chave de um `.env`
  mudar (no `.env.keys`), atualize o secret, senão o job de migrações não consegue ler o arquivo.
- **Secret** `VERCEL_TOKEN` e **variables** `VERCEL_ORG_ID` e `DEPLOY_ENABLED=true` (quando o deploy
  estiver pronto) no repositório; **variable** `VERCEL_PROJECT_ID` em cada environment, com o ID do
  projeto da Vercel daquele ambiente.
- **Ruleset** na `develop`: PR obrigatório, só squash e os checks de lint/testes/build, migrações e título
  do PR. O administrador do repositório pode passar por cima (por exemplo, para um force push).
- Na Vercel, o deploy automático por Git fica desligado (`git.deploymentEnabled: false` no
  `vercel.json`): quem publica é o `deploy.yml`, depois das migrações.

## Vercel

| Ambiente | Projeto | Branch | Endereço da API | Front | Banco |
| --- | --- | --- | --- | --- | --- |
| develop | `golduck-back-develop` | `develop` | `https://golduck-back-develop.vercel.app` | `https://golduck-front-develop.vercel.app` | Neon, schema `develop` |
| produção | `golduck-back` | `main` | `https://golduck-back.vercel.app` | `https://golduck-financas.vercel.app` | Neon, schema `production` |

- Um projeto por ambiente, sempre publicado com `--prod`: cada um tem URL fixa
  (`<projeto>.vercel.app`) e escapa da proteção que o plano Hobby põe nos deploys de preview.
- O `deploy.yml` publica com o `.git` fora da pasta, para a CLI não mandar o autor do commit: no plano Hobby a
  Vercel deixa o deploy `BLOCKED` (e a CLI esperando até estourar o tempo) quando o autor é uma conta do
  GitHub fora do time, como nos commits feitos pelo site do GitHub (e-mail `noreply`). Por isso a Vercel não
  mostra o commit; ele aparece em `GET /api/version`.
- O `vercel.json` usa o preset NestJS (entrada `src/server.ts`), roda `npm ci` e `npm run build` e
  publica a função em São Paulo (`gru1`), perto do banco.
- `SWAGGER_ENABLE=0` nos dois projetos: com o Swagger ligado a API não sobe na Vercel
  ([ambiente-e-configuracao.md](ambiente-e-configuracao.md#variáveis)). O front gera os tipos pela API local.
- O `engines` do `package.json` (`22.x`) manda na versão do Node da Vercel; sem ele, ela escolhe a mais nova.
- As variáveis da API ficam no painel de cada projeto (*Settings > Environment Variables*, ambiente
  *Production*), não no `.env.develop`/`.env.production`: a Vercel não roda o `dotenvx`. Esses
  arquivos continuam valendo para as migrações e o `admin:create:*`. Mudou um valor usado pelos dois
  lados (como a `DATABASE_URL`)? Atualize nos dois. `DATABASE_DIRECT_URL` não vai para a Vercel. O envio do resumo
  por e-mail (`MAIL_*`) só existe no painel da Vercel ([envio-de-resumos.md](envio-de-resumos.md)).
- **Rotina diária**: o `crons` do `vercel.json` chama `GET /api/card-sync/cron` todo dia às 17h UTC
  (14h em Brasília), para sincronizar os cartões com o Meu Pluggy. A Vercel manda o `CRON_SECRET` do
  projeto no header `Authorization`; sem ele no painel, a rota responde 401. Rotinas só rodam nos deploys
  de produção (por isso cada ambiente tem o seu projeto publicado com `--prod`) e, no plano Hobby, no
  máximo 1 vez por dia. `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET` e `CRON_SECRET` ficam no painel
  ([sincronizacao-de-cartoes.md](sincronizacao-de-cartoes.md)).
- O front chama a API pelo próprio domínio (rewrite de `/api` no projeto do front), então o cookie de
  sessão é do mesmo site; a `API_CORS_ORIGINS` da API leva o endereço do front, porque o rewrite repassa
  o `Origin` dele ([autenticacao-e-seguranca.md](autenticacao-e-seguranca.md)).

## Dependências

O Dependabot (`.github/dependabot.yml`) abre PRs semanais (segundas) para a `develop`; eles passam pelo
mesmo CI. As atualizações pequenas (minor e patch) vêm juntas num PR; cada versão grande (major) vem num PR
próprio, e as actions do GitHub vêm uma por PR.

Versões ignoradas, que ainda não servem (reveja quando o motivo mudar):

| Pacote | Ignorado | Por quê |
| --- | --- | --- |
| `typescript` | major | o `@nestjs/swagger` (até o 6), o `ts-jest` (até o 6) e o `typescript-eslint` (até o 6.0) limitam a faixa |
| `eslint` | major | o ESLint 9+ exige a configuração nova (`eslint.config.js`); a do projeto ainda é o `.eslintrc.cjs` |
| `@types/node` | major | os tipos acompanham o Node da execução (22) |
| `@fastify/static` | major | o `@nestjs/platform-fastify` e o `@nestjs/swagger` aceitam só até o 10 |
| `@nestjs/common`, `core`, `platform-fastify` e `testing` | 12.6 em diante | o `@nestjs/platform-fastify` 12.6 traz o `@fastify/middie` 9.3.9, que usa o `path-to-regexp` 9, só ESM. O Node 22 carrega (a API funciona), mas o Jest só carrega ESM pelo `require` no Node 24.9+, e os testes quebram. Libere quando o projeto passar para o Node 24 |

PR do Dependabot com CI verde pode ir para a `develop` (squash). CI vermelho: leia as notas de versão no PR
antes de decidir; se a atualização precisar de mudança no código, faça a mudança na branch do PR ou feche o PR
e atualize numa branch própria. Uma versão que não serve entra na tabela acima e no `ignore` do
`dependabot.yml`.
