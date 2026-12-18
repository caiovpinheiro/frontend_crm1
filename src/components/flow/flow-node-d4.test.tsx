/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactFlowProvider, type NodeProps } from "@xyflow/react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { blankFlowNodeData, type NodeKind } from "@/lib/flow-data";

import { FlowNode } from "./flow-node";

beforeEach(() => {
  document.documentElement.classList.remove("ui-d4");
});

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

type Props = { kind: NodeKind; stepType?: string; selected?: boolean };

function Harness({ kind, stepType, selected = false }: Props) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const data = blankFlowNodeData(kind, 1, { stepType });
  const props = {
    id: "n1",
    data,
    selected,
    type: "flow",
    dragging: false,
    draggable: true,
    selectable: true,
    deletable: true,
    zIndex: 0,
    isConnectable: true,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
  } as unknown as NodeProps;
  return (
    <QueryClientProvider client={client}>
      <ReactFlowProvider>
        <FlowNode {...props} />
      </ReactFlowProvider>
    </QueryClientProvider>
  );
}

function renderCard(p: Props, d4: boolean) {
  if (d4) document.documentElement.classList.add("ui-d4");
  const view = render(<Harness {...p} />);
  const card = view.container.querySelector<HTMLElement>(".flow-card");
  if (!card) throw new Error("cartão .flow-card não renderizou");
  return { card, view };
}

describe("FlowNode — variante D4", () => {
  it("passo comum: família message, sem preenchimento", () => {
    const { card } = renderCard({ kind: "message", stepType: "send_whatsapp_message" }, true);
    expect(card.classList.contains("d4-fxc")).toBe(true);
    expect(card.getAttribute("data-d4-fam")).toBe("message");
    expect(card.hasAttribute("data-d4-fill")).toBe(false);
    expect(card.hasAttribute("data-d4-sel")).toBe(false);
  });

  it("gatilho: família brand, preenchido e alça de entrada escondida", () => {
    const { card } = renderCard({ kind: "trigger" }, true);
    expect(card.getAttribute("data-d4-fam")).toBe("brand");
    expect(card.hasAttribute("data-d4-fill")).toBe(true);
    // A alça continua montada (aresta salva apontando para o gatilho ainda
    // renderiza), mas escondida como no protótipo, que não tem entrada.
    expect(card.querySelector(".d4-fxc-tgt.d4-fxc-tgt-off")).not.toBeNull();
  });

  it("passo comum mantém a alça de entrada visível", () => {
    const { card } = renderCard({ kind: "message", stepType: "send_whatsapp_message" }, true);
    const tgt = card.querySelector(".d4-fxc-tgt");
    expect(tgt).not.toBeNull();
    expect(tgt!.classList.contains("d4-fxc-tgt-off")).toBe(false);
  });

  it("transferir automação: família brand e preenchido, como no protótipo", () => {
    const { card } = renderCard({ kind: "action", stepType: "transfer_automation" }, true);
    expect(card.getAttribute("data-d4-fam")).toBe("brand");
    expect(card.hasAttribute("data-d4-fill")).toBe(true);
  });

  it("condição é preenchida; horário comercial não", () => {
    const cond = renderCard({ kind: "condition" }, true);
    expect(cond.card.hasAttribute("data-d4-fill")).toBe(true);
    cleanup();
    const bh = renderCard({ kind: "message", stepType: "business_hours" }, true);
    expect(bh.card.hasAttribute("data-d4-fill")).toBe(false);
  });

  it.each([
    ["passo comum", { kind: "message" as NodeKind, stepType: "send_whatsapp_message" }],
    ["gatilho", { kind: "trigger" as NodeKind }],
  ])("selecionado (%s): data-d4-sel e painel depois das saídas", (_nome, p) => {
    const { card } = renderCard({ ...p, selected: true }, true);
    expect(card.hasAttribute("data-d4-sel")).toBe(true);
    const painel = card.querySelector('[aria-label="Configuração do passo"]');
    expect(painel).not.toBeNull();
    expect(painel?.classList.contains("d4-fxc-cfg")).toBe(true);
    const outs = card.querySelector(".d4-fxc-outs");
    expect(outs).not.toBeNull();
    expect(
      Boolean(outs!.compareDocumentPosition(painel!) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
  });

  it("sem ui-d4: classes clássicas intactas", () => {
    const { card } = renderCard({ kind: "trigger", selected: true }, false);
    expect(card.classList.contains("flow-card")).toBe(true);
    expect(card.classList.contains("d4-fxc")).toBe(false);
    expect(card.style.width).toBe("320px");
    expect(card.hasAttribute("data-d4-fam")).toBe(false);
    expect(card.hasAttribute("data-d4-fill")).toBe(false);
    expect(card.hasAttribute("data-d4-sel")).toBe(false);
    expect(card.querySelector('[class*="d4-fxc"]')).toBeNull();
    // Na clássica o painel não leva role/aria-label (entram só no D4).
    expect(card.querySelector('[aria-label="Configuração do passo"]')).toBeNull();
  });
});
