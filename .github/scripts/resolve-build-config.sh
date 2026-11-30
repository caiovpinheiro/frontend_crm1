#!/usr/bin/env bash
# Configuração de build por VARIANTE (não por branch).
#
# O Next.js embute as NEXT_PUBLIC_* no `next build`: a mesma imagem não serve
# para DEV e PROD. Por isso cada push no main gera DUAS imagens do mesmo commit:
#   dev   -> :dev-<sha>, :main, :dev   (vai para o DEV agora)
#   prod  -> :prod-<sha>               (candidata; só vai para PROD quando o
#                                       dono roda o promote-production.yml)
# O `:prod-<sha>` NUNCA é publicado com a tag `:latest` aqui.
#
# Entrada: VARIANT (dev|prod), IMG (registry/nome), SHA, V_API_BASE_DEV,
# V_NEXTAUTH_URL_DEV. Saída ($GITHUB_OUTPUT): API_BASE, NEXTAUTH_URL,
# TENANT_BASE, APP_URL, MOBILE_RELEASE_URL, TAGS (multilinha).
# Sem segredos: o NEXTAUTH_SECRET é escolhido no próprio step de build.
set -euo pipefail

OUT=${GITHUB_OUTPUT:-/dev/stdout}
case "${VARIANT:-}" in
  prod)
    # Produção DigitalOcean: NÃO usar API_BASE_PROD / NEXTAUTH_URL_PROD se
    # ainda apontarem para *.easypanel.host (Hostinger). NEXT_PUBLIC_* é
    # inlined no `next build`; env do EasyPanel no container não troca.
    API_BASE="https://api.bwipo.com"
    NEXTAUTH_URL="https://bwipo.com"
    TENANT_BASE="bwipo.com"
    APP_URL="https://bwipo.com"
    MOBILE_RELEASE_URL="https://crm-mobile.7w7dai.easypanel.host/mobile-release.json"
    TAGS="$IMG:prod-$SHA"
    ;;
  dev)
    API_BASE="${V_API_BASE_DEV:-}"
    NEXTAUTH_URL="${V_NEXTAUTH_URL_DEV:-}"
    TENANT_BASE=""
    # Mantido apontando para o host de dev: com APP_URL vazio o app mobile
    # compilado em dev cairia no default `bwipo.com` do
    # `getTenantBaseDomain()` — ou seja, logaria em produção.
    APP_URL="${V_NEXTAUTH_URL_DEV:-}"
    MOBILE_RELEASE_URL="https://crm-apk-dev.ca31ey.easypanel.host/mobile-release.json"
    TAGS="$IMG:dev-$SHA"$'\n'"$IMG:main"$'\n'"$IMG:dev"
    ;;
  *)
    echo "::error::VARIANT inválida: '${VARIANT:-}' (use dev ou prod)"
    exit 1
    ;;
esac

clean() { printf '%s' "$1" | tr -d '\r\n'; }
{
  echo "API_BASE=$(clean "$API_BASE")"
  echo "NEXTAUTH_URL=$(clean "$NEXTAUTH_URL")"
  echo "TENANT_BASE=$(clean "$TENANT_BASE")"
  echo "APP_URL=$(clean "$APP_URL")"
  echo "MOBILE_RELEASE_URL=$(clean "$MOBILE_RELEASE_URL")"
  echo "TAGS<<__EOF__"
  echo "$TAGS"
  echo "__EOF__"
} >> "$OUT"
echo "Variante $VARIANT: tags $(echo $TAGS | tr '\n' ' ')" >&2
