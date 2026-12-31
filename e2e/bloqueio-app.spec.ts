import { expect, expectUi, test } from "./fixtures";

/**
 * App Android, telas que bloqueiam (biometria e atualização obrigatória): com o bloqueio de pé, nada do que está
 * atrás recebe toque nem tecla de fechar. O aparelho é simulado por `window.Capacitor`; a biometria responde o que o
 * teste mandar em `__bioOk`.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("crm_biometric_lock_enabled", "1");
    const w = window as unknown as Record<string, unknown>;
    w.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        NativeBiometric: {
          isAvailable: async () => ({ isAvailable: true }),
          verifyIdentity: async () => {
            if (!w.__bioOk) throw new Error("recusado");
          },
        },
      },
    };
  });
});

test("biometria: a tela bloqueada cobre tudo e só abre com a identidade confirmada", async ({ page, ui }) => {
  await page.goto("/contacts");
  await expectUi(page, ui);
  const titulo = page.getByRole("heading", { name: "Bwipo bloqueado" });
  await expect(titulo).toBeVisible();

  const coberto = () =>
    page.evaluate(() => {
      const capa = [...document.querySelectorAll("h2")].find((h) => h.textContent === "Bwipo bloqueado")?.closest(".fixed");
      if (!capa) return "sem bloqueio";
      const furos: string[] = [];
      for (let x = 2; x < innerWidth; x += 40)
        for (let y = 2; y < innerHeight; y += 40) {
          const el = document.elementFromPoint(x, y);
          if (!el || !capa.contains(el)) furos.push(`${x},${y}`);
        }
      return furos.length ? `furos em ${furos.slice(0, 5).join(" ")}` : "coberto";
    });
  expect(await coberto()).toBe("coberto");

  const url = page.url();
  for (const [x, y] of [[30, 200], [30, 400], [700, 80], [900, 700]]) await page.mouse.click(x, y);
  await page.keyboard.press("Escape");
  expect(page.url()).toBe(url);
  expect(await coberto()).toBe("coberto");

  await page.getByRole("button", { name: "Desbloquear" }).click();
  await expect(page.getByText("Não foi possível verificar sua identidade. Tente novamente.")).toBeVisible();
  expect(await coberto()).toBe("coberto");

  await page.evaluate(() => ((window as unknown as Record<string, unknown>).__bioOk = true));
  await page.getByRole("button", { name: "Desbloquear" }).click();
  await expect(titulo).toHaveCount(0);
});
