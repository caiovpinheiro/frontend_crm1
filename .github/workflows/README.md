# CI/CD — GitHub Actions + GHCR + EasyPanel (pipeline simples)

Decisão do dono (30/11/2026): **merge no `main` vai só para o DEV**. A
produção só muda quando o dono manda ("sobe o #N") e ele mesmo dispara a
promoção.

```
PR -> checks.yml (lint + tsc + vitest)
        |
   merge no main
        |
        v
build-and-deploy.yml   checks -> 2 imagens do mesmo commit -> redeploy do DEV
                       dev:  :dev-<sha> + :main + :dev   (URLs do DEV embutidas)
                       prod: :prod-<sha>                 (URLs de PROD embutidas)
        |
   dono testa no DEV e manda "sobe o #N"
        |
        v
promote-production.yml (manual, só o dono)
        confere SHA no main + imagem :prod-<sha>
        -> :latest aponta para o MESMO digest (sem rebuild)
        -> webhook de produção (EASYPANEL_FRONT_DO)
```

## Por que duas imagens por commit

O Next.js embute as `NEXT_PUBLIC_*` (URL da API, domínio, URL do app) no
`next build`. A imagem do DEV não serve para PROD e vice-versa. Por isso cada
push no `main` gera as duas variantes em paralelo, e a promoção só reaponta a
variante `prod` que já foi construída — sem rebuild.

## Workflows

| Arquivo | Quando roda | O que faz |
|---|---|---|
| `checks.yml` | PR (e chamado pelo build) | lint, tsc, vitest. Não publica nada. |
| `build-and-deploy.yml` | push no `main` | checks, imagens `dev` e `prod`, redeploy **só do DEV**. |
| `promote-production.yml` | manual (`workflow_dispatch`, entrada `sha`) | promove um commit do `main` para produção. **Só o dono dispara.** |
| `workflow-lint.yml` | PR que mexe em `.github/` | actionlint + shellcheck nos workflows. |
| `mirror-base-image.yml` | semanal / manual | espelha a imagem base do Node no GHCR. |

## Tags da imagem `ghcr.io/caiovpinheiro/frontend_crm1`

| Tag | Quem escreve | Quem usa |
|---|---|---|
| `:dev-<sha>` | build do `main` (imutável, variante dev) | rollback do DEV |
| `:main`, `:dev` | build do `main` (variante dev) | frontend de DEV |
| `:prod-<sha>` | build do `main` (imutável, variante prod) | entrada da promoção |
| `:latest` | **só** `promote-production.yml` | frontend de PRODUÇÃO |
| `:<sha>` | não é mais publicada (era ambígua entre main e DEV_BRANCH) | — |

A `DEV_BRANCH` não faz mais deploy pelo arquivo do `main`. Atenção: um push
numa branch roda o workflow **daquela branch**; por isso a cópia do workflow
dentro da `DEV_BRANCH` precisa da mesma mudança.

## Como promover para produção (dono)

1. Confira no DEV que o PR aprovado está funcionando.
2. Abra o PR mergeado e copie o SHA do merge (aparece em "merged commit …").
3. GitHub → **Actions** → **Promote to Production** → **Run workflow**.
4. Branch: `main`. Campo `sha`: cole o SHA. **Run workflow**.
5. Ao terminar, leia o resumo do run: SHA, digest, digest anterior e se o
   webhook foi chamado.
6. Vermelho = algo não completou; o resumo diz o quê. "Re-run failed jobs"
   repete com segurança.

O promote recusa SHA sem **evidência de DEV**: precisa existir um run verde do
`build-and-deploy.yml` (push no `main`) para aquele SHA exato. O resumo mostra
o link desse run e se o DEV ainda roda aquele commit.

**Rollback de produção:** rode o mesmo workflow com o SHA anterior.

**Rollback do pipeline** (reverter o PR que criou este fluxo): **não
recomendado** — volta o deploy automático em produção a cada merge. A
contingência é corrigir para frente. Para commits
anteriores a este pipeline (sem `:prod-<sha>`), a volta é manual no painel:
imagem `ghcr.io/caiovpinheiro/frontend_crm1:<sha>` → Deploy.

## Deploy parcial não fica verde

Se o EasyPanel não aceitar o redeploy (depois de 6 rodadas de tentativa), o
job falha e o resumo diz que o serviço ficou com a imagem anterior.

## Secrets e variáveis

| Nome | Tipo | Uso |
|---|---|---|
| `API_BASE_DEV`, `NEXTAUTH_URL_DEV` | variable | build da variante dev |
| `NEXTAUTH_SECRET_DEV` | secret | build da variante dev |
| `NEXTAUTH_SECRET_PROD` | secret | build da variante prod |
| `EASYPANEL_WEBHOOK_DEV` | secret | redeploy do frontend de DEV |
| `EASYPANEL_FRONT_DO` | secret | redeploy do frontend de PRODUÇÃO (só no promote) |
| `EASYPANEL_WEBHOOK_PROD`, `API_BASE_PROD`, `NEXTAUTH_URL_PROD` | — | legado (Hostinger); não usados |

As URLs de produção da variante prod estão fixas em
`.github/scripts/resolve-build-config.sh`.

## Scripts (`.github/scripts/`)

- `resolve-build-config.sh`: configuração e tags de cada variante.
- `deploy-target.sh`: push no `main` → `dev`; qualquer outra coisa → `none`.
  Não existe saída "produção".
- `collect-webhooks.sh`, `easypanel-redeploy.sh`: lista de webhooks e chamada
  com retry; falha se o EasyPanel não receber.
- `verify-sha-on-main.sh`: valida o SHA da promoção.
- `verify-dev-run.sh`: exige run verde do build-and-deploy para o SHA.

## Testes de ponta a ponta (`e2e.yml`)

Playwright nos fluxos críticos, nas interfaces atual e nova (D4), com o app em
modo preview (dados fictícios, sem backend e sem secret). Roda em push e PR
para o `main`, à parte: **não trava o deploy do DEV**. Detalhes em
`e2e/README.md`.
