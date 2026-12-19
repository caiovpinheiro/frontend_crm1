import { afterEach, describe, expect, it, vi } from "vitest";

import { NAV_RAIL_COMPACT_KEY, NAV_RAIL_EXPANDED_KEY } from "@/hooks/use-nav-rail-mode";

import {
  UI_D4_CLASS,
  UI_VARIANT_STORAGE_KEY,
  applyUiVariant,
  effectiveUiVariant,
  isUiD4ToggleEnabled,
  uiVariantBootScript,
} from "./ui-variant";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("isUiD4ToggleEnabled", () => {
  it("só liga com NEXT_PUBLIC_UI_D4_TOGGLE=1", () => {
    vi.stubEnv("NEXT_PUBLIC_UI_D4_TOGGLE", "1");
    expect(isUiD4ToggleEnabled()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_UI_D4_TOGGLE", "");
    expect(isUiD4ToggleEnabled()).toBe(false);
  });
});

describe("effectiveUiVariant", () => {
  it("d4 do servidor vale com a flag de build", () => {
    expect(effectiveUiVariant("d4", true)).toBe("d4");
  });

  it("sem a flag, d4 salvo não muda nada", () => {
    expect(effectiveUiVariant("d4", false)).toBe("classic");
  });

  it("classic, null, ausente ou valor estranho = interface atual", () => {
    for (const v of ["classic", null, undefined, "v9"]) {
      expect(effectiveUiVariant(v, true)).toBe("classic");
    }
  });
});

describe("uiVariantBootScript", () => {
  it("vazio sem a flag (imagem de produção)", () => {
    expect(uiVariantBootScript(false)).toBe("");
  });

  it("com a flag, lê o cache e liga a classe antes do paint", () => {
    const script = uiVariantBootScript(true);
    expect(script).toContain(`localStorage.getItem("${UI_VARIANT_STORAGE_KEY}")`);
    expect(script).toContain(`el.classList.add("${UI_D4_CLASS}")`);
  });

  function runBoot(saved: Record<string, string>, innerWidth = 1440) {
    const classes = new Set<string>();
    const el = { classList: { add: (c: string) => classes.add(c) }, dataset: {} as Record<string, string> };
    const storage = { getItem: (k: string) => saved[k] ?? null };
    new Function("el", "localStorage", "window", uiVariantBootScript(true))(el, storage, { innerWidth });
    return { classes, navMode: el.dataset.navMode };
  }
  const d4 = { [UI_VARIANT_STORAGE_KEY]: "d4" };

  it("o trecho funciona dentro do script do layout", () => {
    expect(runBoot(d4).classes.has(UI_D4_CLASS)).toBe(true);
  });

  it("a barra lateral já nasce no modo salvo, só na interface nova", () => {
    expect(runBoot(d4).navMode).toBe("hybrid");
    expect(runBoot({ ...d4, [NAV_RAIL_COMPACT_KEY]: "1" }).navMode).toBe("compact");
    expect(runBoot({ ...d4, [NAV_RAIL_EXPANDED_KEY]: "1" }).navMode).toBe("expanded");
    // Abaixo de 1100px a barra não expande: volta ao modo recolhido salvo.
    expect(runBoot({ ...d4, [NAV_RAIL_EXPANDED_KEY]: "1", [NAV_RAIL_COMPACT_KEY]: "1" }, 1099).navMode).toBe("compact");
    const classic = runBoot({ [NAV_RAIL_EXPANDED_KEY]: "1" });
    expect(classic.navMode).toBeUndefined();
    expect(classic.classes.size).toBe(0);
  });
});

describe("applyUiVariant", () => {
  function fakeDom() {
    const classes = new Set<string>();
    const store = new Map<string, string>();
    vi.stubGlobal("document", {
      documentElement: {
        classList: {
          toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)),
        },
      },
    });
    vi.stubGlobal("localStorage", {
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });
    return { classes, store };
  }

  it("d4 liga a classe e grava o cache", () => {
    const { classes, store } = fakeDom();
    applyUiVariant("d4");
    expect(classes.has(UI_D4_CLASS)).toBe(true);
    expect(store.get(UI_VARIANT_STORAGE_KEY)).toBe("d4");
  });

  it("classic tira a classe e limpa o cache", () => {
    const { classes, store } = fakeDom();
    applyUiVariant("d4");
    applyUiVariant("classic");
    expect(classes.has(UI_D4_CLASS)).toBe(false);
    expect(store.has(UI_VARIANT_STORAGE_KEY)).toBe(false);
  });
});
