/** @vitest-environment jsdom */
/** Filtros ativos da Inbox: na D4 a etiqueta diz o valor; a clássica continua com a contagem; remover grava o mesmo nas duas. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/hooks/use-media-query", () => ({ useIsDesktop: () => true, useIsMobile: () => false }));
vi.mock("@/hooks/use-contact-sources", () => ({ useContactSources: () => ({ data: [] }) }));
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: undefined }) }));
vi.mock("@/features/shared/queries/pipelines", () => ({ usePipelinesQuery: () => ({ data: [] }) }));
vi.mock("@/features/inbox-v2/hooks", () => ({ useTeamUsers: () => ({ data: [] }) }));
vi.mock("@/features/inbox-v2/api", () => ({
  listTags: async () => [],
  listInboxFilterChannels: async () => [],
  findCurrentInboxConversationForContact: async () => null,
}));

import type { InboxFilters } from "@/features/inbox-v2/api";
import { InboxSearchFilterBar } from "../filter-panel";

afterEach(cleanup);

const F = {
  withoutOwner: true,
  windowState: "open",
  lastMessageDirection: "in",
  sessionExpiresWithinHours: 2,
  tagIds: ["a", "b"],
  sortBy: "unreadCount",
  sortOrder: "desc",
} as unknown as InboxFilters;

function monta(d4: boolean, filters = F) {
  h.d4 = d4;
  const onChange = vi.fn<(f: InboxFilters) => void>();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InboxSearchFilterBar search="" onSearch={() => {}} filters={filters} onChangeFilters={onChange} variant={d4 ? "d4" : undefined} />
    </QueryClientProvider>,
  );
  return onChange;
}
const etiquetas = () =>
  screen.getAllByRole("button", { name: /^Remover filtro/ }).map((b) => b.getAttribute("aria-label")!.replace("Remover filtro ", ""));

describe("etiquetas de filtro da Inbox", () => {
  it("D4 diz o valor e mostra a ordem; a clássica fica com título e quantidade", () => {
    monta(true);
    expect(etiquetas()).toEqual([
      "Sem responsável",
      "Tags: 2",
      "Sessão expira: 2h",
      "Sessão da Meta: Aberta",
      "Última msg: Cliente",
      "Não lidas primeiro",
    ]);
    cleanup();
    monta(false);
    expect(etiquetas()).toEqual(["Sem responsável: 1", "Tags: 2", "Sessão expira: 1", "Sessão da Meta: 1", "Última msg: 1"]);
  });

  it("remover grava o mesmo valor nas duas", () => {
    const a = monta(true);
    fireEvent.click(screen.getByRole("button", { name: "Remover filtro Sessão da Meta: Aberta" }));
    cleanup();
    const b = monta(false);
    fireEvent.click(screen.getByRole("button", { name: "Remover filtro Sessão da Meta: 1" }));
    expect(a.mock.calls[0][0]).toEqual(b.mock.calls[0][0]);
    expect(a.mock.calls[0][0]).toEqual({ ...F, windowState: undefined });
  });

  it("a ordem volta para Mais recentes; Limpar tira tudo", () => {
    const c = monta(true);
    fireEvent.click(screen.getByRole("button", { name: "Remover filtro Não lidas primeiro" }));
    expect(c.mock.calls[0][0]).toEqual({ ...F, sortBy: "lastInboundAt", sortOrder: "desc" });
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(c.mock.calls[1][0]).toMatchObject({ windowState: undefined, tagIds: undefined, sortBy: "lastInboundAt", sortOrder: "desc" });
  });
});
