import { defineConfig, devices } from "@playwright/test";

/**
 * Testes de ponta a ponta (rede de segurança da migração para a nova
 * interface D4). Rodam contra o próprio app em MODO PREVIEW: sem backend, sem
 * login real e sem gravar nada em DEV ou produção — as chamadas `/api/*` são
 * respondidas pelos mocks de `src/lib/preview-mocks.ts`.
 *
 * Cada teste roda duas vezes: interface atual (`classic`) e nova (`d4`).
 *
 * Servidor: o build de produção (`npm run e2e:build` antes), com o modo preview
 * pela dupla chave. `next dev` compila cada tela na 1ª visita e deixava testes
 * presos em "Carregando". Detalhes e como rodar: e2e/README.md.
 */

const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://localhost:${PORT}`;

/** Segredo só para assinar a sessão fake do preview local; não é de nenhum ambiente. */
const E2E_AUTH_SECRET = "e2e-preview-only-not-a-real-secret";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: process.env.CI
    ? [["github"], ["html", { outputFolder: "playwright-report", open: "never" }]]
    : [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: BASE_URL,
    storageState: "./test-results/e2e/.auth/preview.json",
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Local: `E2E_CHANNEL=chrome` usa o Chrome instalado (sem baixar o Chromium).
    channel: process.env.E2E_CHANNEL || undefined,
  },
  projects: [
    {
      name: "classic",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
      metadata: { ui: "classic" },
    },
    {
      name: "d4",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
      metadata: { ui: "d4" },
    },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `${BASE_URL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      // As NEXT_PUBLIC_* valem do build (`e2e:build`); aqui só o que o servidor lê.
      NEXT_PUBLIC_PREVIEW_MODE: "true",
      NEXT_PUBLIC_PREVIEW_MODE_ALLOW_PRODUCTION_BUILD: "true",
      NEXT_PUBLIC_UI_D4_TOGGLE: "1",
      NEXT_PUBLIC_UI_D4_PIECES: "1",
      NEXT_PUBLIC_API_BASE_URL: "http://127.0.0.1:9",
      AUTH_SECRET: E2E_AUTH_SECRET,
      NEXTAUTH_URL: BASE_URL,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
