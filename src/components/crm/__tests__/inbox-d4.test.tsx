/** @vitest-environment jsdom */
/**
 * Inbox na nova interface (D4): cartão da conversa, seletor de filas e
 * estados vazios da lista (protótipo d4.html `cvItem`/`state()` e d4-q1.js).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IconCopy, IconMessages } from "@tabler/icons-react";

vi.mock("@/lib/just-arrived", () => ({ useJustArrived: () => false }));

import { ConversationCardD4 } from "../conversation-card-d4";
import { InboxQueuePopoverD4, inboxQueueToneD4 } from "../inbox-queue-popover-d4";
import { D4State } from "../d4";
import type { Conversation } from "../conversation-card";
import type { TabItem } from "../tabs-glass";

afterEach(cleanup);

const base: Conversation = {
  id: "c1",
  name: "Mariana Kato",
  preview: "Vocês atendem empresa pequena?",
  time: "14:15",
  unreadCount: 2,
  channel: "instagram",
  avatarColor: "blue",
} as Conversation;

describe("ConversationCardD4", () => {
  it("abre a conversa por um botão com nome e não lidas; marca a atual", () => {
    const onClick = vi.fn();
    const { container } = render(<ConversationCardD4 conversation={base} active onClick={onClick} />);
    const open = screen.getByRole("button", { name: /Abrir conversa com Mariana Kato, 2 não lidas/ });
    expect(open.getAttribute("aria-current")).toBe("true");
    fireEvent.click(open);
    expect(onClick).toHaveBeenCalledTimes(1);
    const card = container.querySelector(".d4-cvi")!;
    expect(card.hasAttribute("data-current")).toBe(true);
    expect(card.hasAttribute("data-unread")).toBe(true);
    expect(card.textContent).toContain("Vocês atendem empresa pequena?");
  });

  it("já respondida: mostra a nossa última mensagem, apagada, e não \"Sem mensagens\"", () => {
    const { container } = render(
      <ConversationCardD4
        conversation={{ ...base, preview: "", answeredPreview: "Segue a proposta", answeredType: "text" } as Conversation}
        onClick={() => {}}
      />,
    );
    const last = container.querySelector(".d4-cvi-last")!;
    expect(last.textContent).toBe("Segue a proposta");
    expect(last.hasAttribute("data-ours")).toBe(true);
  });

  it("selos do protótipo: falha de envio, automação e ligação autorizada", () => {
    const { container } = render(
      <ConversationCardD4
        conversation={{ ...base, automationRunning: true, callAuthorized: true } as Conversation}
        onClick={() => {}}
      />,
    );
    const tones = [...container.querySelectorAll(".d4-cvi-bot .d4-badge")].map((b) => [
      b.getAttribute("data-d4-tone"),
      b.textContent,
    ]);
    expect(tones).toEqual([
      ["ai", "Automação"],
      ["success", "Ligação autorizada"],
    ]);
  });

  it("encerrada: só o selo Encerrada (sem automação/ligação)", () => {
    const { container } = render(
      <ConversationCardD4
        conversation={{ ...base, resolved: true, automationRunning: true, callAuthorized: true } as Conversation}
        onClick={() => {}}
      />,
    );
    const labels = [...container.querySelectorAll(".d4-cvi-bot .d4-badge")].map((b) => b.textContent);
    expect(labels).toEqual(["Encerrada"]);
  });

  it("sem mensagens: texto de vazio no lugar da prévia", () => {
    render(<ConversationCardD4 conversation={{ ...base, preview: "" }} onClick={() => {}} />);
    expect(screen.getByText("Sem mensagens")).toBeTruthy();
  });
});

const tabs: TabItem[] = [
  { id: "todos", label: "Todas as conversas", description: "Visão completa", count: 13 },
  { id: "entrada", label: "Entrada", group: "action", groupLabel: "Precisa de ação", count: 6 },
  { id: "esperando", label: "Cliente respondeu", group: "action", groupLabel: "Precisa de ação", count: 1 },
  { id: "erro", label: "Erro", group: "attention", groupLabel: "Atenção", count: 0 },
];

function renderPopover(
  selected: string[],
  onToggle: (t: TabItem, idx: number) => boolean = vi.fn(() => false),
  onClose = vi.fn(),
) {
  const anchor = createRef<HTMLButtonElement>();
  const utils = render(
    <>
      <button ref={anchor} type="button">
        gatilho
      </button>
      <InboxQueuePopoverD4
        anchorRef={anchor}
        tabs={tabs}
        isSelected={(t) => selected.includes(t.id ?? "")}
        iconFor={() => IconMessages}
        onToggle={onToggle}
        onClose={onClose}
      />
    </>,
  );
  return { ...utils, anchor, onToggle, onClose };
}

describe("InboxQueuePopoverD4", () => {
  it("diálogo com título, grupos com tom, caixas de marcar e contagem por fila", () => {
    renderPopover(["esperando"]);
    const dlg = screen.getByRole("dialog", { name: "Caixa de entrada" });
    expect(dlg.className).toBe("d4-ix-qpop");
    const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map((b) => b.checked)).toEqual([false, false, true, false]);
    // grupo "Precisa de ação" aparece uma vez, no tom do protótipo
    const groups = [...document.querySelectorAll(".d4-ix-qgroup")];
    expect(groups.map((g) => [g.textContent, g.getAttribute("data-d4-tone")])).toEqual([
      ["Precisa de ação", "warning"],
      ["Atenção", "danger"],
    ]);
    expect(screen.getByLabelText("6 conversas")).toBeTruthy();
    expect(screen.getByLabelText("1 conversa")).toBeTruthy();
    expect(document.querySelector(".d4-ix-qopt[data-on]")?.textContent).toContain("Cliente respondeu");
  });

  it("foco inicial na fila marcada; setas, Home e End andam entre as filas", () => {
    renderPopover(["esperando"]);
    const boxes = screen.getAllByRole("checkbox");
    expect(document.activeElement).toBe(boxes[2]);
    const list = screen.getByRole("group", { name: "Filas da caixa de entrada" });
    fireEvent.keyDown(list, { key: "ArrowDown" });
    expect(document.activeElement).toBe(boxes[3]);
    fireEvent.keyDown(list, { key: "ArrowDown" });
    expect(document.activeElement).toBe(boxes[0]);
    fireEvent.keyDown(list, { key: "End" });
    expect(document.activeElement).toBe(boxes[3]);
    fireEvent.keyDown(list, { key: "Home" });
    expect(document.activeElement).toBe(boxes[0]);
  });

  it("marcar fila chama onToggle; fecha só quando ele pede", () => {
    const onToggle = vi.fn((t: TabItem) => t.id === "todos");
    const { onClose } = renderPopover([], onToggle);
    fireEvent.click(screen.getAllByRole("checkbox")[1]!);
    expect(onToggle).toHaveBeenCalledWith(tabs[1], 1);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("checkbox")[0]!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Esc fecha e devolve o foco ao gatilho; clique fora fecha", () => {
    const { anchor, onClose } = renderPopover(["entrada"]);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(anchor.current);
    fireEvent.mouseDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("clique no gatilho não fecha pelo clique-fora (o gatilho alterna)", () => {
    const { anchor, onClose } = renderPopover([]);
    fireEvent.mouseDown(anchor.current!);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("fechar pelo X devolve o foco ao gatilho", () => {
    const { anchor, onClose } = renderPopover([]);
    fireEvent.click(screen.getByRole("button", { name: "Fechar filas" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(anchor.current);
  });

  it("tons das filas seguem o protótipo", () => {
    expect(["todos", "entrada", "esperando", "ligar", "agente_ia", "finalizados", "erro", "x"].map(inboxQueueToneD4)).toEqual([
      "neutral",
      "info",
      "warning",
      "success",
      "ai",
      "success",
      "danger",
      "neutral",
    ]);
  });
});

describe("D4State", () => {
  it("título, texto e ações; erro vira alerta", () => {
    const { rerender, container } = render(
      <D4State
        icon={IconCopy}
        title="Nenhuma fila marcada"
        text="Selecione ao menos uma fila para ver as conversas."
        actions={<button type="button">Ver todas as conversas</button>}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Nenhuma fila marcada" })).toBeTruthy();
    expect(container.querySelector(".d4-state")?.getAttribute("data-d4-kind")).toBe("empty");
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(<D4State kind="error" icon={IconCopy} title="Erro" />);
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
