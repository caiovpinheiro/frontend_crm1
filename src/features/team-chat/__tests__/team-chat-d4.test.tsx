/** @vitest-environment jsdom */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { conversationFileMeta } from "../attach-dialog-d4";
import { Composer } from "../composer";
import { MessageList } from "../message-list";
import { ChatHeadD4, TeamChatD4, type TeamChatD4Props, unreadSubtitle } from "../team-chat-d4";
import type { TeamChatMessage, TeamChatPerson, TeamChatRoom } from "../types";

const rafael: TeamChatPerson = { id: "u-rc", name: "Rafael Costa", avatarUrl: null, systemOnline: true };
const beatriz: TeamChatPerson = { id: "u-bn", name: "Beatriz Nogueira", avatarUrl: null, systemOnline: false, lastSeenAt: null };

const channel = (over: Partial<TeamChatRoom> = {}): TeamChatRoom => ({
  id: "r-com",
  kind: "GROUP",
  name: "comercial",
  topic: null,
  avatarUrl: null,
  lastMessageAt: "2026-12-26T13:51:00Z",
  lastPreview: "Ok",
  createdAt: "2026-12-01T10:00:00Z",
  unread: 3,
  muted: false,
  peer: null,
  members: [rafael, beatriz],
  memberCount: 6,
  ...over,
});

const dm: TeamChatRoom = {
  ...channel(),
  id: "r-dm",
  kind: "DM",
  name: "Rafael Costa",
  unread: 0,
  peer: rafael,
  members: [rafael],
  memberCount: 2,
};

const onSelectRoom = vi.fn();
const onSelectPerson = vi.fn();
const onToggleReaction = vi.fn();
const onSend = vi.fn();

function props(over: Partial<TeamChatD4Props> = {}): TeamChatD4Props {
  return {
    meId: "me",
    loading: false,
    error: null,
    onRetry: vi.fn(),
    directs: [
      { person: rafael, room: dm },
      { person: beatriz, room: null },
    ],
    groups: [channel()],
    activeId: null,
    favorites: [],
    archived: [],
    typing: {},
    onToggleFavorite: vi.fn(),
    onToggleArchived: vi.fn(),
    onToggleMute: vi.fn(),
    onSelectRoom,
    onSelectPerson,
    onNew: vi.fn(),
    onNewGroup: vi.fn(),
    open: false,
    conv: null,
    aside: null,
    ...over,
  };
}

beforeAll(() => {
  if (!("ResizeObserver" in globalThis)) {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
  if (!Element.prototype.scrollTo) Element.prototype.scrollTo = () => {};
  if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
});

beforeEach(() => {
  onSelectRoom.mockReset();
  onSelectPerson.mockReset();
  onToggleReaction.mockReset();
  onSend.mockReset();
  localStorage.clear();
});
afterEach(() => cleanup());

describe("Bwipo Chat D4 — lista", () => {
  it("cabeçalho: não lidas na pílula e Nova conversa como ação principal (fora do ⋯ da lista)", () => {
    const p = props();
    const { container } = render(<TeamChatD4 {...p} />);
    expect(container.querySelector(".d4-psum")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    expect(p.onNew).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Mais opções da lista" }));
    expect(screen.queryByRole("menuitem", { name: "Nova conversa" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: "Novo grupo" })).toBeTruthy();
  });

  it("subtítulo com o total de não lidas", () => {
    expect(unreadSubtitle(5)).toBe("Chat interno do time · 5 mensagens não lidas");
    expect(unreadSubtitle(1)).toBe("Chat interno do time · 1 mensagem não lida");
    expect(unreadSubtitle(0)).toBe("Chat interno do time · nenhuma mensagem não lida");
  });

  it("Canais e Mensagens diretas em linhas .ch-row, com membros, presença e não lidas", () => {
    render(<TeamChatD4 {...props()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Bwipo Chat" })).toBeTruthy();
    expect(screen.getByText("Chat interno do time · 3 mensagens não lidas")).toBeTruthy();
    expect(screen.getByText("Canais")).toBeTruthy();
    expect(screen.getByText("Mensagens diretas")).toBeTruthy();
    const com = screen.getByRole("button", { name: /^comercial/ });
    expect(com.textContent).toContain("6 membros");
    expect(com.querySelector(".d4-count")?.textContent).toBe("3");
    expect(com.textContent).toContain("3 não lidas");
    expect(screen.getByRole("button", { name: /^Rafael Costa/ }).textContent).toContain("Online");
    expect(screen.getByRole("button", { name: /^Beatriz Nogueira/ }).textContent).toContain("Offline");
  });

  // Produção (9d527c29, sidebar.tsx:178, 320 e 336): prévia da última mensagem na linha.
  it("cada linha mostra a última mensagem; sem mensagem, o convite da produção", () => {
    render(<TeamChatD4 {...props({ groups: [channel(), channel({ id: "r-novo", name: "novo", lastPreview: null })] })} />);
    const prev = (name: RegExp) => screen.getByRole("button", { name }).querySelector(".d4-ch-prev")?.textContent;
    expect(prev(/^comercial/)).toBe("Ok");
    expect(prev(/^novo/)).toBe("Comece a conversa");
    expect(prev(/^Beatriz Nogueira/)).toBe("Enviar mensagem");
  });

  it("abre sala existente ou cria a DM com quem ainda não tem conversa", () => {
    render(<TeamChatD4 {...props()} />);
    fireEvent.click(screen.getByRole("button", { name: /^comercial/ }));
    expect(onSelectRoom).toHaveBeenCalledWith("r-com");
    fireEvent.click(screen.getByRole("button", { name: /^Beatriz Nogueira/ }));
    expect(onSelectPerson).toHaveBeenCalledWith("u-bn");
  });

  it("linha ativa com aria-current e sem contador; fixadas e arquivadas em seções próprias", () => {
    render(<TeamChatD4 {...props({ activeId: "r-com", favorites: ["r-com"], archived: ["r-dm"] })} />);
    const com = screen.getByRole("button", { name: /^comercial/ });
    expect(com.getAttribute("aria-current")).toBe("true");
    expect(com.querySelector(".d4-count")).toBeNull();
    expect(screen.getByText("Fixadas")).toBeTruthy();
    const arch = screen.getByRole("button", { name: /Arquivadas/ });
    expect(screen.queryByRole("button", { name: /^Rafael Costa/ })).toBeNull();
    fireEvent.click(arch);
    expect(screen.getByRole("button", { name: /^Rafael Costa/ })).toBeTruthy();
  });

  it("busca filtra por nome", () => {
    render(<TeamChatD4 {...props()} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar conversas" }), { target: { value: "beatriz" } });
    expect(screen.queryByRole("button", { name: /^comercial/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Beatriz Nogueira/ })).toBeTruthy();
  });
});

describe("Bwipo Chat D4 — conversa", () => {
  it("cabeçalho: nome, membros e Buscar no canal abre o campo de busca", () => {
    const onSearchChange = vi.fn();
    render(
      <ChatHeadD4
        room={channel()}
        detailsOpen={false}
        detailsBadge={2}
        favorited={false}
        searchQuery=""
        onSearchChange={onSearchChange}
        onBack={vi.fn()}
        onToggleDetails={vi.fn()}
        onToggleFavorite={vi.fn()}
        onAddMembers={vi.fn()}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "comercial" })).toBeTruthy();
    expect(screen.getByText("6 membros")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Detalhes da conversa, 2 itens" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Buscar no canal" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar no canal" }), { target: { value: "ERP" } });
    expect(onSearchChange).toHaveBeenCalledWith("ERP");
  });

  it("mensagens no padrão .cm: dia, autor e hora, menção como texto e reações que alternam", () => {
    const messages: TeamChatMessage[] = [
      {
        id: "m1",
        roomId: "r-com",
        authorId: "u-rc",
        kind: "TEXT",
        content: "Fechamos <b>ERP</b> com @Thiago",
        pinned: false,
        reactions: [{ emoji: "🎉", count: 4, mine: false, userIds: ["a", "b", "c", "d"] }],
        createdAt: new Date().toISOString(),
        author: rafael,
      },
      {
        id: "m2",
        roomId: "r-com",
        authorId: "me",
        kind: "TEXT",
        content: "Ok",
        pinned: false,
        reactions: [],
        createdAt: new Date().toISOString(),
        author: { id: "me", name: "Eu", avatarUrl: null },
      },
    ];
    const { container } = render(
      <MessageList variant="d4" room={channel()} messages={messages} meId="me" onToggleReaction={onToggleReaction} onTogglePin={vi.fn()} />,
    );
    expect(screen.getByRole("log", { name: "Mensagens" })).toBeTruthy();
    expect(screen.getByRole("separator").textContent).toBe("Hoje");
    expect(container.querySelectorAll("article.d4-cm")).toHaveLength(2);
    expect(container.querySelector("article.d4-cm[data-me]")?.textContent).toContain("Você");
    // texto cru: nada de HTML interpretado
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText(/<b>ERP<\/b>/)).toBeTruthy();
    expect(container.querySelector(".d4-mention")?.textContent).toBe("@Thiago");
    const react = screen.getByRole("button", { name: "Reagir com 🎉, 4 reações" });
    expect(react.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(react);
    expect(onToggleReaction).toHaveBeenCalledWith("m1", "🎉");
    // "N respostas" só em mensagem com thread; a API não tem thread: nenhuma mostra
    expect(screen.queryByText(/respostas/i)).toBeNull();
    // mensagem sem reação não ganha rodapé vazio
    const mine = container.querySelector("article.d4-cm[data-me]");
    expect(mine?.querySelector(".d4-cm-foot")).toBeNull();
  });

  it("sem mensagens: estado vazio do protótipo", () => {
    render(<MessageList variant="d4" room={channel()} messages={[]} meId="me" onToggleReaction={vi.fn()} onTogglePin={vi.fn()} />);
    expect(screen.getByText("Nada novo em #comercial")).toBeTruthy();
  });

  it("composer: Enter envia, Shift+Enter não; emoji insere do popover de 8", async () => {
    render(<Composer variant="d4" roomId="r-com" placeholder="Mensagem para #comercial" label="Mensagem para #comercial" onSend={onSend} />);
    const box = screen.getByRole("textbox", { name: "Mensagem para #comercial" });
    fireEvent.click(screen.getByRole("button", { name: "Inserir emoji" }));
    const pop = screen.getByRole("dialog", { name: "Emojis" });
    expect(within(pop).getAllByRole("button", { name: /^Inserir / })).toHaveLength(8);
    fireEvent.click(within(pop).getByRole("button", { name: "Inserir 👍" }));
    expect((box as HTMLTextAreaElement).value).toBe("👍");
    fireEvent.change(box, { target: { value: "Boa!" } });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.keyDown(box, { key: "Enter" });
    });
    expect(onSend).toHaveBeenCalledWith({ content: "Boa!", attachments: [] });
    expect(screen.getByRole("button", { name: "Enviar mensagem" })).toBeTruthy();
  });

  // Produção (9d527c29, composer.tsx:881 e 917-926): o clipe abre direto a escolha do arquivo.
  it("o clipe abre a escolha do arquivo sem janela no meio e o arquivo entra na mensagem", () => {
    render(<Composer variant="d4" roomId="r-com" placeholder="Mensagem" onSend={onSend} />);
    const opened: HTMLInputElement[] = [];
    const click = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(function (this: HTMLInputElement) {
      opened.push(this);
    });
    fireEvent.click(screen.getByRole("button", { name: "Anexar arquivo" }));
    click.mockRestore();
    expect(opened).toHaveLength(1);
    expect([opened[0].type, opened[0].multiple, opened[0].accept]).toEqual(["file", true, ""]);
    expect(screen.queryByRole("heading", { name: "Anexar arquivo" })).toBeNull();
    fireEvent.change(opened[0], { target: { files: [new File(["x"], "Contrato.pdf", { type: "application/pdf" })] } });
    expect(within(screen.getByRole("list", { name: "Anexos desta mensagem" })).getByText(/Contrato\.pdf/)).toBeTruthy();
  });

  it("arquivo da conversa: tipo, tamanho e quando", () => {
    const d = new Date();
    d.setHours(9, 15, 0, 0);
    expect(
      conversationFileMeta({ url: "/f", name: "Proposta.pdf", mimeType: "application/pdf", size: 412 * 1024, kind: "file", createdAt: d.toISOString(), key: "k" }),
    ).toBe("PDF · 412 KB · hoje, 09:15");
  });
});
