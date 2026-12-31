#!/usr/bin/env node
/**
 * Build para os testes de ponta a ponta (`npm run e2e:build`): o build de
 * produção com o modo preview (dupla chave) e a chave da nova interface (D4).
 *
 * NUNCA publique este build: o modo preview abre o CRM sem login. Ele só
 * existe na máquina de quem testa e no job de e2e do CI.
 */
import { spawnSync } from "node:child_process";

const env = {
  ...process.env,
  NEXT_PUBLIC_PREVIEW_MODE: "true",
  NEXT_PUBLIC_PREVIEW_MODE_ALLOW_PRODUCTION_BUILD: "true",
  NEXT_PUBLIC_UI_D4_TOGGLE: "1",
  NEXT_PUBLIC_UI_D4_PIECES: "1",
  NEXT_TELEMETRY_DISABLED: "1",
  // Backend inexistente de propósito (porta 9, "discard"): no navegador as
  // chamadas `/api/*` ficam no próprio host e caem nos mocks do preview; o
  // que o servidor tentar buscar falha na hora, sem sair da máquina.
  NEXT_PUBLIC_API_BASE_URL: "http://127.0.0.1:9",
};

const res = spawnSync("npx", ["next", "build"], { stdio: "inherit", env, shell: true });
process.exit(res.status ?? 1);
