/**
 * Ações de escrita de Automações por permissão: perfil só de leitura não
 * ganha nada, permissão total ganha tudo, e enquanto carrega nada aparece.
 */
import { describe, expect, it } from "vitest";

import { automationActions } from "./permissions";

describe("automationActions", () => {
  it("perfil só de leitura: nenhuma ação de escrita", () => {
    expect(automationActions(["automation:view"], false, true)).toEqual({
      ready: true,
      create: false,
      edit: false,
      delete: false,
    });
  });

  it("permissão total pelas chaves exatas", () => {
    const acts = automationActions(
      ["automation:view", "automation:create", "automation:edit", "automation:delete"],
      false,
      true,
    );
    expect(acts).toEqual({ ready: true, create: true, edit: true, delete: true });
  });

  it("curingas: * e automation:* liberam tudo", () => {
    for (const perms of [["*"], ["automation:*"]]) {
      expect(automationActions(perms, false, true)).toEqual({
        ready: true,
        create: true,
        edit: true,
        delete: true,
      });
    }
  });

  it("ADMIN/MANAGER não espera o carregamento das permissões", () => {
    expect(automationActions(undefined, true, false)).toEqual({
      ready: true,
      create: true,
      edit: true,
      delete: true,
    });
  });

  it("carregando (e não gestor): nada aparece ainda", () => {
    expect(automationActions(undefined, false, false)).toEqual({
      ready: false,
      create: false,
      edit: false,
      delete: false,
    });
  });

  it("permissão parcial: só o que a chave dá", () => {
    const acts = automationActions(["automation:view", "automation:edit"], false, true);
    expect(acts).toEqual({ ready: true, create: false, edit: true, delete: false });
  });
});
