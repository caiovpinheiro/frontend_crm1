/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  role: "MEMBER",
  update: vi.fn(async (..._: unknown[]) => {}),
  remove: vi.fn(async (..._: unknown[]) => {}),
}));
const filtro = (id: string, name: string, userId: string, isShared: boolean) => ({
  id, name, userId, isShared, isDefault: false, filterConfig: {}, user: { name: "Bia Lima" },
});
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: h.role }) }));
vi.mock("@/components/ui/confirm-dialog", () => ({ useConfirm: () => ({ confirm: async () => true, dialog: null }) }));
vi.mock("@/components/pipeline/kanban-filters/api", async (original) => ({
  ...(await original<object>()),
  fetchSavedFilters: async () => [filtro("f1", "Meu", "eu", true), filtro("f2", "Da Bia", "bia", true)],
  updateSavedFilter: h.update,
  deleteSavedFilter: h.remove,
}));

import { SavedFiltersButtonD4, savedFilterRights } from "../pipeline-bar-tools-d4";

/** Regra de 9d527c29, pipeline-bar-tools-d4.tsx: `mine` (:286), padrão sem condição (:316), compartilhar (:328) e excluir (:356) só com `mine`. */
describe("Filtros salvos (D4): quem pode, como em 9d527c29", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("só o dono compartilha e exclui", () => {
    expect(savedFilterRights({ userId: "eu" }, "eu")).toMatchObject({ mine: true, share: true, del: true });
    expect(savedFilterRights({ userId: "bia" }, "eu")).toMatchObject({ mine: false, share: false, del: false });
  });

  it.each(["MEMBER", "MANAGER", "ADMIN"])("%s: exclui o próprio, não o compartilhado de outra pessoa", async (role) => {
    h.role = role;
    render(<SavedFiltersButtonD4 filters={{}} onApply={() => {}} currentUserId="eu" />);
    fireEvent.click(screen.getByRole("button", { name: "Filtros salvos" }));

    const alheio = await screen.findByRole("button", { name: /^Excluir: Da Bia/ });
    expect(alheio.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(alheio);
    expect(screen.getByRole("button", { name: /^Deixar de compartilhar: Da Bia/ }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Marcar como padrão: Da Bia" }));
    await waitFor(() => expect(h.update).toHaveBeenCalledWith("f2", { isDefault: true }));

    fireEvent.click(await screen.findByRole("button", { name: "Excluir: Meu" }));
    await waitFor(() => expect(h.remove).toHaveBeenCalledTimes(1));
    expect(h.remove).toHaveBeenCalledWith("f1");
  });
});
