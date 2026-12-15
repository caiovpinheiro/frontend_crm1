import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { chromium, type FullConfig } from "@playwright/test";

/**
 * Entra pelo login do modo preview (`/api/preview-login`, sessão fake do
 * "Preview User") uma vez e guarda o cookie para todos os testes.
 */
export default async function globalSetup(config: FullConfig) {
  const use = config.projects[0].use;
  const statePath = use.storageState as string;
  mkdirSync(dirname(statePath), { recursive: true });

  const browser = await chromium.launch({ channel: use.channel });
  const page = await browser.newPage({ baseURL: use.baseURL });
  const res = await page.goto("/api/preview-login?redirect=/settings/profile", {
    timeout: 180_000,
  });
  if (!res || res.status() >= 400) {
    throw new Error(`preview-login falhou: HTTP ${res?.status()}`);
  }
  await page.context().storageState({ path: statePath });
  await browser.close();
}
