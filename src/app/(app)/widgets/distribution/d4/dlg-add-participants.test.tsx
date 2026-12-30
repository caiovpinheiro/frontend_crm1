/** @vitest-environment jsdom */
/** Adicionar consultores (Por Leads): fora do modo de exemplo, envia o mesmo POST da clássica. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() }, fetch: vi.fn() }));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/lib/page-mock-mode", () => ({ isPageMockMode: () => false }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import type { DistributionResponsibleDto } from "@/features/distribution/types";

import { AddParticipantsDialog } from "./dlg-add-participants";

const resp = (userId: string, name: string) => ({ userId, name, email: `${userId}@x.com`, role: "MEMBER" }) as unknown as DistributionResponsibleDto;

describe("AddParticipantsDialog", () => {
  beforeEach(() => {
    h.toast.success.mockReset();
    h.toast.error.mockReset();
    h.fetch.mockReset();
    h.fetch.mockResolvedValue(new Response(JSON.stringify({ added: 2, skipped: 0, participants: [] }), { status: 200 }));
    vi.stubGlobal("fetch", h.fetch);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("envia POST /api/distribution/leads/participants com userIds, ACTIVE e peso 1, avisa e fecha", async () => {
    const onClose = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
        <AddParticipantsDialog open onClose={onClose} options={[resp("u1", "Ana"), resp("u2", "Bruno"), resp("u3", "Carla")]} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /Ana/, hidden: true }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Carla/, hidden: true }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar (2)", hidden: true }));
    await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith("2 consultores adicionados ao rodízio."));
    const [url, init] = h.fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/distribution/leads/participants");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ status: "ACTIVE", weight: 1, userIds: ["u1", "u3"] });
    expect(onClose).toHaveBeenCalled();
  });

  it("o que não dá para escolher ao adicionar fica à vista, somente leitura, com a frase e sem selo", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AddParticipantsDialog open onClose={() => {}} options={[resp("u1", "Ana")]} departments={[{ id: "d1", name: "Comercial" }]} />
      </QueryClientProvider>,
    );
    const el = (role: string, name: RegExp) => screen.getByRole(role, { name, hidden: true }) as HTMLInputElement;
    expect(el("checkbox", /Comercial/).disabled).toBe(true);
    expect(el("radio", /^Ativo/).disabled).toBe(true);
    expect(el("radio", /^Ativo/).checked).toBe(true);
    expect(el("combobox", /Peso no rodízio/).disabled).toBe(true);
    expect(el("combobox", /Cotas por leads/).textContent).toContain("1 de 5");
    expect(screen.queryByText("Dado pendente")).toBeNull();
    expect(screen.getAllByText("Definido depois, em Equipe")).toHaveLength(4);
  });
});
