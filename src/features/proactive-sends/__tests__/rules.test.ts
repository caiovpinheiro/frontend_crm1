import { describe, expect, it } from "vitest";

import { filterSettingsNav } from "@/lib/nav-visibility";
import { UserRole } from "@/lib/prisma-enum-types";
import { SETTINGS_NAV } from "@/lib/settings-nav";

import {
  describeState,
  describeToggleError,
  KEEPS_WORKING,
  PROACTIVE_SENDS_PERMISSION,
  STOPPED_WHEN_ON,
  validateToggleDraft,
} from "../rules";

/** Kill switch de envio proativo (E0.1) — regras da tela. */
describe("validateToggleDraft", () => {
  it("exige motivo (mín. 5) e confirmação explícita", () => {
    expect(validateToggleDraft({ reason: "", confirmed: true })).toMatch(/motivo/);
    expect(validateToggleDraft({ reason: "   abc ", confirmed: true })).toMatch(/motivo/);
    expect(validateToggleDraft({ reason: "campanha errada", confirmed: false })).toMatch(/confirmação/);
    expect(validateToggleDraft({ reason: "x".repeat(501), confirmed: true })).toMatch(/500/);
    expect(validateToggleDraft({ reason: "campanha errada", confirmed: true })).toBeNull();
  });
});

describe("describeToggleError", () => {
  it("403: sem permissão, não recarrega", () => {
    expect(describeToggleError({ status: 403, message: "x" })).toEqual({ message: expect.stringMatching(/permissão/), refetch: false });
  });
  it("409: estado mudou, recarrega", () => {
    expect(describeToggleError({ status: 409, message: "x" })).toEqual({ message: expect.stringMatching(/mudou/), refetch: true });
  });
  it("503 (e 502/504): indisponível, nada alterado, recarrega", () => {
    for (const status of [503, 502, 504]) {
      expect(describeToggleError({ status, message: "x" })).toEqual({ message: expect.stringMatching(/Nada foi alterado/), refetch: true });
    }
  });
  it("outros: mensagem da API", () => {
    expect(describeToggleError({ status: 400, message: "Corpo inválido." })).toEqual({ message: "Corpo inválido.", refetch: false });
    expect(describeToggleError(null).message).toMatch(/Não foi possível/);
  });
});

describe("describeState", () => {
  it("parado, liberado e ilegível (falha fechada) são distintos", () => {
    expect(describeState({ stopped: true, readable: true })).toMatchObject({ tone: "danger", label: "Envios proativos parados" });
    expect(describeState({ stopped: false, readable: true })).toMatchObject({ tone: "success", label: "Envios proativos liberados" });
    expect(describeState({ stopped: true, readable: false })).toMatchObject({ tone: "warning", label: expect.stringMatching(/retidos/) });
  });
});

describe("texto do que para e do que continua", () => {
  it("separa proativo (para) de resposta e atendente (continua)", () => {
    expect(STOPPED_WHEN_ON.join(" ")).toMatch(/Campanhas/);
    expect(STOPPED_WHEN_ON.join(" ")).toMatch(/Mensagens agendadas/);
    expect(KEEPS_WORKING.join(" ")).toMatch(/Respostas do agente/);
    expect(KEEPS_WORKING.join(" ")).toMatch(/Atendentes/);
  });
});

describe("item do menu", () => {
  const visible = (viewer: Parameters<typeof filterSettingsNav>[1]) =>
    filterSettingsNav(SETTINGS_NAV, viewer).flatMap((g) => g.items).some((i) => i.id === "proactive-sends");

  it("aparece só com a permissão settings:proactive_sends (ou ADMIN/super-admin)", () => {
    expect(PROACTIVE_SENDS_PERMISSION).toBe("settings:proactive_sends");
    expect(visible({ role: UserRole.MEMBER, isSuperAdmin: false, permissions: ["settings:proactive_sends"] })).toBe(true);
    expect(visible({ role: UserRole.MANAGER, isSuperAdmin: false, permissions: ["settings:security", "settings:ai"] })).toBe(false);
    expect(visible({ role: UserRole.MEMBER, isSuperAdmin: false, permissions: [] })).toBe(false);
    expect(visible({ role: UserRole.ADMIN, isSuperAdmin: false, permissions: [] })).toBe(true);
    expect(visible({ role: UserRole.MEMBER, isSuperAdmin: true, permissions: [] })).toBe(true);
  });
});
