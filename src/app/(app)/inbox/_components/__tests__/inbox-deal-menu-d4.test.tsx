/** @vitest-environment jsdom */
/** ⋯ do cartão do negócio na Inbox D4: itens do protótipo, com as chamadas e as permissões que a tela já usa. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  mutate: vi.fn(),
  loss: { data: { lossReasonRequired: true } as { lossReasonRequired: boolean } | undefined, isLoading: false },
  enabled: [] as (boolean | undefined)[],
}));
vi.mock("@/features/pipeline-v2/hooks", () => ({
  useSetDealStatus: () => ({ mutate: h.mutate, isPending: false }),
  usePipelineLossReasons: (_id: string, opts?: { enabled?: boolean }) => {
    h.enabled.push(opts?.enabled);
    return h.loss;
  },
}));
vi.mock("@/components/pipeline/loss-reason-dialog", () => ({
  LossReasonDialog: ({ open, onConfirm }: { open: boolean; onConfirm: (r: string) => void }) =>
    open ? <button onClick={() => onConfirm("Preço")}>motivo</button> : null,
}));

import { InboxDealMenuD4, type InboxDealMenuD4Props } from "../inbox-deal-menu-d4";

beforeEach(() => {
  h.mutate.mockReset();
  h.enabled = [];
  h.loss = { data: { lossReasonRequired: true }, isLoading: false };
});
afterEach(cleanup);

const move = vi.fn();
const owner = vi.fn();
function abre(props: Partial<InboxDealMenuD4Props> = {}) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InboxDealMenuD4
        deal={{ id: "d1", title: "Acme", status: "OPEN" }}
        pipelineId="p1"
        onOpenPage={vi.fn()}
        onMoveStage={move}
        onChangeOwner={owner}
        {...props}
      />
    </QueryClientProvider>,
  );
  expect(h.enabled.at(-1)).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de Acme" }));
}
const nomes = () => screen.getAllByRole("menuitem").map((i) => i.textContent);
const item = (name: string | RegExp) => screen.getByRole("menuitem", { name });

it("negócio aberto: ordem do protótipo; motivos só são buscados com o menu aberto; sem Duplicar nem Excluir", () => {
  abre();
  expect(h.enabled.at(-1)).toBe(true);
  expect(nomes()).toEqual([
    "Abrir página do negócio",
    "Mover de etapaEscolher outra etapa do funil",
    "Trocar responsável",
    "Marcar como ganho",
    "Marcar como perdido",
  ]);
});

it("sem permissão, Mover e Responsável não aparecem", () => {
  abre({ onMoveStage: undefined, onChangeOwner: undefined });
  expect(nomes()).toEqual(["Abrir página do negócio", "Marcar como ganho", "Marcar como perdido"]);
});

it("Mover de etapa e Trocar responsável pedem ao cartão", async () => {
  abre();
  fireEvent.click(item(/^Mover de etapa/));
  await waitFor(() => expect(move).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de Acme" }));
  fireEvent.click(item("Trocar responsável"));
  await waitFor(() => expect(owner).toHaveBeenCalledTimes(1));
});

it("Ganho grava direto; Perdido pede o motivo quando o funil exige", async () => {
  abre();
  fireEvent.click(item("Marcar como ganho"));
  await waitFor(() => expect(h.mutate.mock.calls[0][0]).toEqual({ dealId: "d1", status: "WON", lostReason: undefined }));
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de Acme" }));
  fireEvent.click(item("Marcar como perdido"));
  fireEvent.click(await screen.findByText("motivo"));
  expect(h.mutate).toHaveBeenCalledTimes(2);
  expect(h.mutate.mock.calls[1][0]).toEqual({ dealId: "d1", status: "LOST", lostReason: "Preço" });
});

it("funil sem motivo obrigatório: Perdido grava direto; carregando, fica desligado", async () => {
  h.loss = { data: undefined, isLoading: true };
  abre();
  expect((item("Marcar como perdido") as HTMLButtonElement).disabled).toBe(true);
  cleanup();
  h.loss = { data: { lossReasonRequired: false }, isLoading: false };
  abre();
  fireEvent.click(item("Marcar como perdido"));
  await waitFor(() => expect(h.mutate.mock.calls[0][0]).toEqual({ dealId: "d1", status: "LOST", lostReason: undefined }));
});

it("negócio fechado: Reabrir no lugar de ganho e perdido", async () => {
  abre({ deal: { id: "d1", title: "Acme", status: "WON" } });
  expect(nomes().slice(-1)).toEqual(["Reabrir negócio"]);
  expect(screen.queryByRole("menuitem", { name: "Marcar como ganho" })).toBeNull();
  fireEvent.click(item("Reabrir negócio"));
  await waitFor(() => expect(h.mutate.mock.calls[0][0]).toMatchObject({ dealId: "d1", status: "OPEN" }));
});
