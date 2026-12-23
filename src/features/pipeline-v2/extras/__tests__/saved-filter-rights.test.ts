import { describe, expect, it } from "vitest";

import { savedFilterRights } from "../pipeline-bar-tools-d4";

/** Espelha a regra do backend (services/saved-filters.ts) para os ícones da lista. */
describe("savedFilterRights (Filtros salvos D4)", () => {
  it("filtro meu: tudo liberado; compartilhar só para gestor", () => {
    const member = savedFilterRights({ userId: "u1", isShared: false }, "u1", false);
    expect([member.mine, member.pin, member.share, member.del]).toEqual([true, true, false, true]);
    const manager = savedFilterRights({ userId: "u1", isShared: false }, "u1", true);
    expect(manager.share).toBe(true);
  });

  it("filtro meu já compartilhado: membro pode deixar de compartilhar", () => {
    expect(savedFilterRights({ userId: "u1", isShared: true }, "u1", false).share).toBe(true);
  });

  it("filtro compartilhado de outra pessoa: membro só aplica e duplica; gestor edita e exclui", () => {
    const member = savedFilterRights({ userId: "u2", isShared: true }, "u1", false);
    expect([member.mine, member.pin, member.share, member.del]).toEqual([false, false, false, false]);
    const manager = savedFilterRights({ userId: "u2", isShared: true }, "u1", true);
    expect([manager.pin, manager.share, manager.del]).toEqual([true, true, true]);
  });
});
