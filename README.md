# Classroom Score Site

App escolar em `Next.js` para professor e aluno, com:

- login de professor e aluno
- login de aluno por `RA + Digito RA + senha`
- normalizacao de `RA_final` ignorando zeros a esquerda
- importacao SED por CSV
- grupos e historico auditavel
- pontuacao por 5 categorias
- banco de questoes e estudo em casa
- sorteio probabilistico
- estrutura pronta para `Supabase Postgres`

## Rodar localmente

1. Instale as dependencias:

```powershell
npm install
```

2. Crie um `.env.local` a partir de `.env.example`.

3. Rode:

```powershell
npm run dev
```

4. Abra:

```text
http://localhost:3000
```

## Modo atual

Sem `DATABASE_URL`, o app usa `data/offline-store.json` como base persistente local.

Ja estao carregadas:

- `1ª Série A`
- `2ª Série A`
- `3ª Série A`

## Pontuacao

O modelo atual separa a pontuacao em 5 categorias de ate `200` pontos:

- `Comportamento`
- `Caderno`
- `Provas`
- `Desafios individuais`
- `Desafios em grupo`

Regras padrao ja configuradas:

- `Falar durante a explicacao`
- `Caderno incompleto`
- `Caderno completo`
- `Acerto em questao`
- `Prova interna`
- `Prova externa`
- `Desafio individual concluido`
- `Desafio em grupo concluido`

As regras de comportamento e caderno suportam:

- base por tamanho do grupo
- multiplicador por reincidencia `1x / 2x / 4x / 8x`
- reducao gradual da reincidencia ao avancar aulas

## Supabase

Migrations:

- [supabase/migrations/20260712173000_initial_school_app.sql](supabase/migrations/20260712173000_initial_school_app.sql)
- [supabase/migrations/20260715101500_score_categories_and_progression.sql](supabase/migrations/20260715101500_score_categories_and_progression.sql)

Para `Next.js` na `Vercel`, o runtime deve usar o pooler transacional do Supabase em `6543`.
O `postgres` client ja esta com `prepare: false`, que e o comportamento esperado para esse tipo de conexao.

Projeto atualmente escolhido para reuso:

- `Craft Albion`
- `ref`: `mwqbuoacqsxekfxxfeop`
- `regiao`: `sa-east-1`

Status verificado em `19/07/2026`:

- `INACTIVE`
- enquanto esse projeto estiver pausado, consultas e migrations podem retornar `connection timeout`

Variaveis principais:

- `DATABASE_URL`
- `SUPABASE_DIRECT_URL`
- `APP_SESSION_SECRET`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Template local pronto:

- [.env.local.example](D:/Desenvolvimento/Craft_Albion_python/.env.local.example)

## Login inicial

Professor:

- usuario: `7763`
- senha: `62825422`

Aluno:

- use `RA` + `Digito RA`
- o app monta `RA_final = RA sem zeros a esquerda + "-" + digito`
- a senha inicial segue o padrao `Nnnddmmaa`
