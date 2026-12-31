/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Node } from "@xyflow/react";

import { StepPickerModal } from "@/components/automations/step-picker-modal";
import { stepTypeLabel } from "@/lib/automation-workflow";
import { blankFlowNodeData, type FlowNodeData } from "@/lib/flow-data";

import { FlowSimulator } from "./flow-simulator";
import { WhatsAppCustomerPreview } from "./whatsapp-customer-preview";
import { continueFlowSimulation, startFlowSimulation } from "@/lib/flow-sim-engine";

const onOpenChange = vi.fn();
const onClose = vi.fn();
const onSelect = vi.fn();

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  onOpenChange.mockReset();
  onClose.mockReset();
  onSelect.mockReset();
  document.documentElement.classList.remove("ui-d4");
});

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

function SimulatorHarness() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const nodes: Node<FlowNodeData>[] = [
    {
      id: "n1",
      type: "flow",
      position: { x: 0, y: 0 },
      data: blankFlowNodeData("trigger", 1),
    },
  ];
  return (
    <QueryClientProvider client={client}>
      <FlowSimulator open onOpenChange={onOpenChange} nodes={nodes} edges={[]} />
    </QueryClientProvider>
  );
}

function PickerHarness() {
  return <StepPickerModal open onClose={onClose} onSelect={onSelect} />;
}

describe("FlowSimulator — variante D4", () => {
  it("renderiza o painel não modal com rodapé e fecha com Esc", () => {
    document.documentElement.classList.add("ui-d4");
    const { container } = render(<SimulatorHarness />);
    const panel = container.querySelector<HTMLElement>("section.d4-fx-simp");
    expect(panel).not.toBeNull();
    expect(panel!.getAttribute("role")).toBe("dialog");
    expect(panel!.getAttribute("aria-modal")).toBe("false");
    const skip = screen.getByRole("button", { name: "Simular sem resposta" });
    expect((skip as HTMLButtonElement).disabled).toBe(true);
    expect(skip.classList.contains("d4-fx-sim-skip")).toBe(true);
    const redo = screen.getByRole("button", { name: "Recomeçar" });
    expect(redo.classList.contains("d4-fx-sim-redo")).toBe(true);
    fireEvent.keyDown(panel!, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("sem ui-d4: Dialog clássico, sem painel D4", () => {
    const { container } = render(<SimulatorHarness />);
    expect(container.querySelector(".d4-fx-simp")).toBeNull();
    expect(document.querySelector(".d4-fx-simp")).toBeNull();
    expect(document.querySelector(".d4-fx-sim-redo")).toBeNull();
    expect(document.querySelector("dialog, [role='dialog']")).not.toBeNull();
  });
});

describe("StepPickerModal — variante D4", () => {
  it("cards com família, seções com cor e busca única", async () => {
    document.documentElement.classList.add("ui-d4");
    render(<PickerHarness />);
    // Janela da peça: abre no quadro seguinte, foco na busca, Esc fecha.
    const box = await screen.findByRole("dialog");
    expect(box.tagName).toBe("DIALOG");
    expect(box.querySelector(".d4-fxp[data-d4-part='dlg-panel']")).not.toBeNull();
    expect(document.activeElement).toBe(screen.getByPlaceholderText("Pesquisar passos..."));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    const brandTitles = Array.from(
      document.querySelectorAll(".d4-fxp-c[data-d4-fam='brand'] .d4-fxp-ct"),
    ).map((e) => e.textContent);
    expect(brandTitles).toContain(stepTypeLabel("transfer_automation"));
    expect(document.querySelector(".d4-fxp-c[data-d4-fam='message']")).not.toBeNull();

    const secoes = Array.from(document.querySelectorAll("section[data-d4-s]")).map((s) =>
      s.getAttribute("data-d4-s"),
    );
    expect(secoes).toEqual(expect.arrayContaining(["msg", "bot", "act", "logic", "int"]));

    expect(document.querySelectorAll(".d4-fxp-search")).toHaveLength(1);
    expect(document.querySelectorAll("input[placeholder='Pesquisar passos...']")).toHaveLength(1);
    expect(document.querySelector(".d4-fxp-q .d4-fxp-search")).not.toBeNull();
  });

  it("sem ui-d4: sem classes D4 e com os dois slots de busca", async () => {
    render(<PickerHarness />);
    await screen.findByRole("dialog");
    expect(document.querySelector("[class*='d4-fxp']")).toBeNull();
    expect(document.querySelector("[data-d4-fam]")).toBeNull();
    expect(document.querySelector("[data-d4-s]")).toBeNull();
    expect(document.querySelectorAll("input[placeholder='Pesquisar passos...']")).toHaveLength(2);
  });
});

describe("textos do simulador", () => {
  const node = (id: string, stepType: string, extra: Partial<FlowNodeData> = {}): Node<FlowNodeData> => ({
    id,
    type: "flow",
    position: { x: 0, y: 0 },
    data: { ...blankFlowNodeData("trigger", 1), stepType, outputs: [{ key: "next", label: "", kind: "navigation" }], ...extra },
  });
  const trigger = node("trigger", "trigger", { title: "Mensagem recebida", triggerType: "message_received" });
  const hours = node("h", "business_hours", { title: "Horário comercial", config: { timezone: "America/Sao_Paulo" } as never });
  const edges = [{ id: "e", source: "trigger", sourceHandle: "next", target: "h" }];
  const texts = (s: { events: { kind: string; text?: string }[] }) => s.events.map((e) => e.text);

  it("nova interface: mostra o gatilho e o nome do passo, sem fuso nem termo técnico", () => {
    const s = startFlowSimulation([trigger, hours], edges, true);
    expect(texts(s)).toEqual(["Gatilho · Mensagem recebida", "Horário comercial"]);
    expect(s.wait).toBe("branch");
  });

  it("clássica: textos e caminho iguais aos de antes", () => {
    const s = startFlowSimulation([trigger, hours], edges);
    expect(texts(s)[0]).toBe("Cliente iniciou a conversa");
    expect(texts(s)[1]).toContain("America/Sao_Paulo");
    expect(s.wait).toBe("branch");
    expect(texts(continueFlowSimulation(undefined, [], [], []))).toEqual(["Fim do fluxo"]);
  });
});

describe("Como o cliente recebe", () => {
  const preview = (d4: boolean) => {
    if (d4) document.documentElement.classList.add("ui-d4");
    return render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <WhatsAppCustomerPreview
          open
          onOpenChange={onOpenChange}
          stepType="send_whatsapp_interactive"
          config={{ body: "Olá {{nome}}", buttons: [{ id: "a", title: "Comprar" }] } as never}
          outputs={[]}
        />
      </QueryClientProvider>,
    );
  };

  it("nova interface: telefone comum, sem barra de digitação, variável pelo nome e resposta ao tocar", () => {
    preview(true);
    expect(document.querySelector(".d4-fxph")).not.toBeNull();
    expect(document.querySelector(".d4-fxph-in")).toBeNull();
    expect(screen.getByText("Olá [nome]")).toBeTruthy();
    fireEvent.click(screen.getByText("Comprar"));
    expect(document.querySelector('.d4-wa-bub[data-who="user"]')?.textContent).toBe("Comprar");
  });

  it("clássica: telefone de sempre", () => {
    preview(false);
    expect(document.querySelector(".d4-fxph")).toBeNull();
    expect(screen.getByText("Olá {{nome}}")).toBeTruthy();
    expect(screen.getByText("Mensagem")).toBeTruthy();
  });
});
