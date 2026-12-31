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
        App: {
          addListener: (_e: string, cb: unknown) => {
            ((w.__app ??= []) as unknown[]).push(cb);
            return Promise.resolve({ remove() {} });
          },
        },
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

test("biometria: cobre também a janela aberta antes de bloquear e a que abre depois", async ({ page, ui }) => {
  test.skip(ui !== "d4", "Na clássica as janelas ainda ficam por cima do bloqueio, como na produção.");
  await page.addInitScript(() => ((window as unknown as Record<string, unknown>).__bioOk = true));
  await page.goto("/contacts");
  await expectUi(page, ui);
  const titulo = page.getByRole("heading", { name: "Bwipo bloqueado" });
  await page.getByRole("button", { name: "Desbloquear" }).click();
  await expect(titulo).toHaveCount(0);

  // Janela aberta ANTES de bloquear; o app sai e volta depois do prazo.
  await page.getByRole("button", { name: "Novo contato" }).first().click();
  await expect(page.getByRole("dialog", { name: /Novo contato/ })).toBeVisible();
  await page.evaluate(async () => {
    const w = window as unknown as { __app: ((s: { isActive: boolean }) => void)[]; __bioOk: boolean };
    w.__bioOk = false;
    w.__app.forEach((f) => f({ isActive: false }));
    await new Promise((r) => setTimeout(r, 2200));
    w.__app.forEach((f) => f({ isActive: true }));
  });
  await expect(titulo).toBeVisible();

  const fora = () =>
    page.evaluate(() => {
      const capa = document.querySelector("dialog.d4-lock")!;
      let furos = 0;
      for (let x = 2; x < innerWidth; x += 30)
        for (let y = 2; y < innerHeight; y += 30) if (!capa.contains(document.elementFromPoint(x, y))) furos++;
      return { furos, foco: capa.contains(document.activeElement), opaco: !/, 0(\.\d+)?\)$/.test(getComputedStyle(capa).backgroundColor) };
    });
  const coberto = { furos: 0, foco: true, opaco: true };
  expect(await fora()).toEqual(coberto);

  // Janela que abre DEPOIS, com o bloqueio de pé.
  await page.evaluate(() => {
    const d = document.createElement("dialog");
    d.id = "depois";
    d.innerHTML = "<button>Atrás</button>";
    document.body.append(d);
    d.showModal();
    d.querySelector("button")!.focus();
  });
  await expect.poll(fora).toEqual(coberto);

  // Nem Esc (várias vezes) nem Tab saem do bloqueio.
  for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
  await expect.poll(fora).toEqual(coberto);
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => {
      const a = document.activeElement;
      return a === document.body || !!a?.closest("dialog.d4-lock");
    })).toBe(true);
  }

  await page.evaluate(() => ((window as unknown as { __bioOk: boolean }).__bioOk = true));
  await page.getByRole("button", { name: "Desbloquear" }).click();
  await expect(titulo).toHaveCount(0);
  await expect(page.locator("#depois")).toBeVisible();
});
