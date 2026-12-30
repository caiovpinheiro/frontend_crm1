/** @vitest-environment jsdom */
/**
 * ⋯ do negócio na Inbox D4 × o que já existia: ganho, perdido (com motivo) e reabrir fazem o mesmo
 * pedido do ⋯ do Pipeline (`DealActionsMenu`); Mover e Trocar responsável abrem os controles do cartão,
 * com a permissão de cada um.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  d4: true,
  can: new Set<string>(),
  stage: [] as number[],
  owner: [] as number[],
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/dynamic", async () => {
  const { InboxDealMenuD4 } = await import("../inbox-deal-menu-d4");
  return {
    default: (load: () => Promise<unknown>) => {
      const src = String(load);
      if (src.includes("InboxDealMenuD4")) return InboxDealMenuD4;
      if (src.includes("InboxDealStageD4")) {
        return function Stage({ openRequest }: { openRequest: number }) {
          h.stage.push(openRequest);
          return null;
        };
      }
      if (src.includes("ContactAside")) {
        return function Aside({ contact }: { contact: { deals: { id: string; menuSlot: ReactNode; stageDropdownSlot?: ReactNode; assigneeSlot?: ReactNode }[] } }) {
          return contact.deals.map((d) => (
            <div key={d.id}>
              {d.menuSlot}
              {d.stageDropdownSlot}
              {d.assigneeSlot}
            </div>
          ));
        };
      }
      return () => null;
    },
  };
});
vi.mock("../inbox-deal-slots", () => ({
  InboxDealStageSlot: () => null,
  InboxDealOwnerSlot: ({ openRequest }: { openRequest: number }) => {
    h.owner.push(openRequest);
    return null;
  },
}));
vi.mock("../inbox-tags", () => ({ ContactTagsTray: () => null, ConversationTagsTray: () => null, DealTagsTray: () => null }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/hooks/use-media-query", async (orig) => ({ ...(await orig<object>()), useViewportLayout: () => "desktop" }));
vi.mock("@/hooks/use-my-permissions", async (orig) => ({ ...(await orig<object>()), useCan: (p: string) => h.can.has(p) }));
vi.mock("@/components/pipeline/loss-reason-dialog", () => ({
  LossReasonDialog: ({ open, onConfirm }: { open: boolean; onConfirm: (r: string) => void }) =>
    open ? <button onClick={() => onConfirm("Preço")}>motivo</button> : null,
}));

import { DealActionsMenu } from "@/features/pipeline-v2/extras/actions-menu";
import { dealDetailKey } from "@/features/pipeline-v2/hooks/use-deal-detail";
import { InboxContactAside } from "../inbox-contact-aside";
import { InboxDealMenuD4 } from "../inbox-deal-menu-d4";

let writes: { url: string; method: string; body: unknown }[] = [];
let required = true;
/** Recusa do servidor à gravação da situação (status e mensagem). */
let refusal: { status: number; message: string } | null = null;
beforeEach(() => {
  writes = [];
  required = true;
  refusal = null;
  h.d4 = true;
  h.toast.success.mockReset();
  h.toast.error.mockReset();
  h.can = new Set();
  h.stage = [];
  h.owner = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (init?.method && init.method !== "GET") writes.push({ url, method: init.method, body: JSON.parse(String(init.body)) });
    if (refusal && url.endsWith("/status")) {
      return new Response(JSON.stringify({ message: refusal.message }), { status: refusal.status, headers: { "Content-Type": "application/json" } });
    }
    const body = url.includes("loss-reasons") ? { reasons: [], lossReasonRequired: required } : { deal: { id: "d1" } };
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const show = (el: ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{el}</QueryClientProvider>);

/** Abre o ⋯ de cada tela e escolhe o item; devolve o que foi gravado. */
async function run(where: "inbox" | "pipeline", status: string, item: RegExp) {
  writes = [];
  show(
    where === "inbox" ? (
      <InboxDealMenuD4 deal={{ id: "d1", title: "Acme", status }} pipelineId="p1" onOpenPage={vi.fn()} />
    ) : (
      <DealActionsMenu variant="d4" dealId="d1" currentStatus={status} pipelineId="p1" ariaLabel="Mais ações de Acme" trigger="⋯" />
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de Acme" }));
  await waitFor(() => expect((screen.getByRole("menuitem", { name: item }) as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByRole("menuitem", { name: item }));
  if (item.source.includes("perdido") && required) fireEvent.click(await screen.findByText("motivo"));
  await waitFor(() => expect(writes).toHaveLength(1));
  cleanup();
  return writes[0];
}

describe("mesmo pedido do ⋯ do Pipeline", () => {
  it.each([
    ["ganho", "OPEN", /ganho/i, true, { status: "WON" }],
    ["perdido com motivo", "OPEN", /perdido/i, true, { status: "LOST", lostReason: "Preço" }],
    ["perdido sem motivo obrigatório", "OPEN", /perdido/i, false, { status: "LOST" }],
    ["reabrir", "LOST", /reabrir/i, true, { status: "OPEN" }],
  ])("%s", async (_n, status, item, req, body) => {
    required = req;
    const inbox = await run("inbox", status, item);
    const pipeline = await run("pipeline", status, item);
    expect(inbox).toEqual(pipeline);
    expect(inbox).toMatchObject({ body });
    expect(inbox.url).toContain("/api/deals/d1/status");
  });
});

describe("o servidor recusa a perda", () => {
  const PLAIN = "O negócio não foi marcado como perdido: falta o motivo da perda.";

  it.each([
    ["sem motivo", "lostReason é obrigatório quando status é LOST.", PLAIN],
    ["funil exige motivo", "Motivo da perda é obrigatório neste funil.", PLAIN],
    ["outra recusa: a mensagem do servidor", "Você não pode alterar esta etapa.", "Você não pode alterar esta etapa."],
  ])("%s: avisa em português simples e o negócio continua aberto, com o item ligado", async (_n, message, notice) => {
    required = false;
    refusal = { status: 400, message };
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // O que a tela já tem do negócio (detalhe e ficha do contato).
    const detail = { id: "d1", status: "OPEN" };
    const sidebar = { deals: [{ id: "d1", status: "OPEN" }] };
    qc.setQueryData(dealDetailKey("d1"), detail);
    qc.setQueryData(["contact-sidebar", "ct1"], sidebar);
    render(
      <QueryClientProvider client={qc}>
        <InboxDealMenuD4 deal={{ id: "d1", title: "Acme", status: "OPEN" }} pipelineId="p1" onOpenPage={vi.fn()} />
      </QueryClientProvider>,
    );
    const trigger = () => screen.getByRole("button", { name: "Mais ações de Acme" });
    const lost = () => screen.getByRole("menuitem", { name: "Marcar como perdido" }) as HTMLButtonElement;
    fireEvent.click(trigger());
    await waitFor(() => expect(lost().disabled).toBe(false));
    fireEvent.click(lost());
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith(notice));
    expect(h.toast.error).toHaveBeenCalledTimes(1);
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(writes).toHaveLength(1);
    expect(qc.getQueryData(dealDetailKey("d1"))).toEqual(detail);
    expect(qc.getQueryData(["contact-sidebar", "ct1"])).toEqual(sidebar);
    fireEvent.click(trigger());
    await waitFor(() => expect(lost().disabled).toBe(false));
    expect(screen.queryByRole("menuitem", { name: "Reabrir negócio" })).toBeNull();
  });

  it("interface clássica: o aviso continua como veio do servidor", async () => {
    h.d4 = false;
    required = false;
    refusal = { status: 400, message: "lostReason é obrigatório quando status é LOST." };
    await run("pipeline", "OPEN", /perdido/i);
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith(refusal!.message));
  });
});

describe("Mover e Trocar responsável", () => {
  const aside = (owner: { id: string } | null = { id: "u1" }) =>
    show(
      <InboxContactAside
        {...({
          contactAsideView: { deals: [{ id: "d1", number: 1, title: "Acme", status: "OPEN" }] },
          firstDeal: {
            firstDealId: "d1", firstDealDetail: { owner }, firstDealPipelineId: "p1", firstDealPipelineName: "Vendas",
            boardStages: [{ id: "s1", name: "Novo" }], firstDealFunnelSegments: [], firstDealStageId: "s1", firstDealStageName: "Novo",
          },
          conversationId: "c1", conversationAssigneeId: null, confirmDialog: vi.fn(), conversationTags: [], contactId: "ct1",
          contactTags: [], collapsed: false, onToggleCollapse: vi.fn(),
        } as unknown as ComponentProps<typeof InboxContactAside>)}
      />,
    );
  const openMenu = () => fireEvent.click(screen.getByRole("button", { name: "Mais ações de Acme" }));
  const names = () => screen.getAllByRole("menuitem").map((i) => i.textContent ?? "");

  it("com permissão, abrem a etapa e o responsável do próprio cartão", async () => {
    h.can = new Set(["deal:change_stage", "deal:transfer_owner"]);
    aside();
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /^Mover de etapa/ }));
    await waitFor(() => expect(h.stage.at(-1)).toBe(1));
    expect(h.owner.at(-1)).toBe(0);
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Trocar responsável" }));
    await waitFor(() => expect(h.owner.at(-1)).toBe(1));
  });

  it("sem permissão, não aparecem; Duplicar e Excluir nunca", () => {
    aside();
    openMenu();
    expect(names().some((n) => /Mover|responsável|Duplicar|Excluir/.test(n))).toBe(false);
  });

  it("só com editar: Trocar responsável aparece quando o negócio está sem dono", () => {
    h.can = new Set(["deal:edit"]);
    aside();
    openMenu();
    expect(names()).not.toContain("Trocar responsável");
    cleanup();
    aside(null);
    openMenu();
    expect(names()).toContain("Trocar responsável");
  });
});
