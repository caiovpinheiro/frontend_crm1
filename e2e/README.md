# Testes de ponta a ponta (Playwright)

Rede de segurança da migração para a nova interface (D4): os fluxos críticos
precisam passar **com a chave "Nova interface" ligada e desligada**. Cada teste
roda duas vezes, nos projetos `classic` e `d4`.

## O que cobre

| Arquivo | O que confere |
| --- | --- |
| `navegacao.spec.ts` | Dashboard, Inbox, Pipeline, Contatos, Empresas, Tarefas, Automações e Perfil abrem, mostram o título e não têm erro de JavaScript. |
| `fluxos.spec.ts` | Inbox: abrir conversa e escrever (sem enviar). Pipeline: Kanban (na D4, o card novo e a pílula da etapa abrindo "Mover para", fechado com Esc; na atual, nenhum card D4), abrir negócio, trocar para Lista. Contatos: lista e busca. Empresas: abrir empresa. |
| `nova-interface.spec.ts` | A chave em Perfil troca a interface na hora, sem recarregar, e vale nas outras telas. Vitrine `/nova-interface/pecas`. |

Todo teste termina exigindo zero erro de JavaScript não tratado na página.

## Como funciona

- O app sobe em **modo preview**: entra sem login (`/api/preview-login`) e as
  chamadas `/api/*` são respondidas pelos mocks de `src/lib/preview-mocks.ts`.
  Nada vai para o DEV, a produção ou o backend; nenhuma senha é usada.
- O servidor é o **build de produção** feito por `npm run e2e:build` (modo
  preview pela dupla chave e a chave da D4). Esse build **nunca** é publicado.
- Nenhum teste envia mensagem: o fluxo da Inbox para antes do Enviar.
- O build aponta a API para `127.0.0.1:9`, onde nada escuta. Por isso o log
  do servidor mostra `fetch failed` / `ECONNREFUSED`: é esperado e não afeta
  as telas, que usam os mocks no navegador.

## Rodar na sua máquina (PowerShell)

Precisa de Node 22 ou 24, como o CI. Uma vez, para baixar o Chromium dos testes:

```powershell
npx playwright install chromium
```

Depois, a cada mudança:

```powershell
npm run e2e:build
```

```powershell
npm run e2e
```

Para usar o Chrome já instalado em vez de baixar o Chromium:

```powershell
$env:E2E_CHANNEL = "chrome"; npm run e2e
```

Só uma interface: `npm run e2e -- --project=d4`. Ver o passo a passo de uma
falha: `npx playwright show-trace test-results/e2e/<teste>/trace.zip`.

## No CI

`.github/workflows/e2e.yml` roda em push e PR para o `main`, à parte do
deploy (não o trava). Quando falha, o relatório fica no artefato
`playwright-report` do run.

## Ao portar uma tela para a D4

Rode a suíte; se a tela não tiver teste ainda, acrescente o fluxo principal
dela em `fluxos.spec.ts` antes de portar, para ele passar nas duas interfaces.
