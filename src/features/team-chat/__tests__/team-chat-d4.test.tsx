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
    // Chamadas internas não existem no CRM.
    expect(screen.queryByRole("button", { name: /Ligar|vídeo/i })).toBeNull();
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

  describe("caixa de escrever: a barra da Inbox", () => {
    const abre = (over: Partial<Parameters<typeof Composer>[0]> = {}) =>
      render(<Composer variant="d4" roomId="r-com" placeholder="Mensagem" label="Mensagem para #comercial" onSend={onSend} {...over} />);
    const campo = () => screen.getByRole("textbox", { name: "Mensagem para #comercial" }) as HTMLTextAreaElement;
    const enviar = () => screen.getByRole("button", { name: "Enviar mensagem" }) as HTMLButtonElement;

    it("em repouso é uma linha: ferramentas dentro do campo, à direita do texto, e enviar ao lado", () => {
      const { container } = abre();
      const row = container.querySelector(".d4-cp.d4-chat-cp > .d4-cp-row")!;
      expect(container.querySelector(".d4-chat-cp")!.querySelectorAll(":scope > :not(input)")).toHaveLength(1);
      expect([...row.children].map((e) => e.className)).toEqual(["d4-cp-field", "d4-cp-send"]);
      const field = row.firstElementChild!;
      expect([...field.querySelectorAll("textarea, button")].map((e) => e.getAttribute("aria-label") ?? "texto")).toEqual([
        "texto",
        "Inserir emoji",
        "Anexar arquivo",
        "Mais opções",
      ]);
      expect(campo().hasAttribute("data-d4-cp-text")).toBe(true);
      expect(campo().style.height).toBe("44px");
      expect(enviar().disabled).toBe(true);
    });

    it("cresce com o texto até 140 px e volta a uma linha ao enviar", async () => {
      abre();
      Object.defineProperty(campo(), "scrollHeight", { configurable: true, value: 88 });
      fireEvent.change(campo(), { target: { value: "a\nb\nc" } });
      expect(campo().style.height).toBe("88px");
      Object.defineProperty(campo(), "scrollHeight", { configurable: true, value: 500 });
      fireEvent.change(campo(), { target: { value: "a\nb\nc\nd\ne\nf\ng\nh" } });
      expect(campo().style.height).toBe("140px");
      await act(async () => {
        fireEvent.click(enviar());
        await new Promise((r) => requestAnimationFrame(() => r(null)));
      });
      expect(onSend).toHaveBeenCalledTimes(1);
      expect(campo().value).toBe("");
      expect(campo().style.height).toBe("44px");
    });

    it("o + guarda as ações de sempre", () => {
      const onCreateWorkItem = vi.fn();
      abre({ onCreateWorkItem });
      const abreMais = () => fireEvent.click(screen.getByRole("button", { name: "Mais opções" }));
      abreMais();
      expect(screen.getAllByRole("menuitem").map((e) => e.textContent?.replace(/⌘.$/, ""))).toEqual([
        "Enviar imagem",
        "Arquivos desta conversa",
        "Figurinha",
        "Gravar áudio",
        "Negrito",
        "Itálico",
        "Destacar texto",
        "Checklist",
        "Reunião",
      ]);
      fireEvent.click(screen.getByRole("menuitem", { name: "Checklist" }));
      expect(onCreateWorkItem).toHaveBeenCalledWith("checklist");
      abreMais();
      fireEvent.click(screen.getByRole("menuitem", { name: "Figurinha" }));
      expect(screen.getByRole("dialog", { name: "Figurinhas" })).toBeTruthy();
    });

    it("menção: escolher completa o texto; resposta: aparece, cancela e vai junto no envio", async () => {
      const onClearQuote = vi.fn();
      abre({ mentionPeople: [rafael], quote: { author: "Beatriz", text: "Fechou?" }, onClearQuote });
      expect(screen.getByText("Respondendo a Beatriz")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Cancelar resposta" }));
      expect(onClearQuote).toHaveBeenCalledTimes(1);
      fireEvent.change(campo(), { target: { value: "Oi @raf" } });
      fireEvent.click(within(screen.getByRole("listbox", { name: "Menções" })).getByRole("option", { name: "@Rafael Costa" }));
      expect(campo().value).toBe("Oi @Rafael Costa ");
      await act(async () => {
        fireEvent.keyDown(campo(), { key: "Enter" });
      });
      expect(onSend).toHaveBeenCalledWith({ content: "> Beatriz: Fechou?\n\nOi @Rafael Costa", attachments: [] });
    });

    it("imagem colada entra como anexo, liga o Enviar e pode ser removida", () => {
      URL.createObjectURL = vi.fn(() => "blob:foto");
      URL.revokeObjectURL = vi.fn();
      abre();
      fireEvent.paste(campo(), { clipboardData: { files: [new File(["x"], "print.png", { type: "image/png" })], items: [] } });
      expect(within(screen.getByRole("list", { name: "Anexos desta mensagem" })).getByText("print.png")).toBeTruthy();
      expect(enviar().disabled).toBe(false);
      fireEvent.click(screen.getByRole("button", { name: "Remover print.png" }));
      expect(screen.queryByRole("list", { name: "Anexos desta mensagem" })).toBeNull();
      expect(enviar().disabled).toBe(true);
    });

    it("gravar áudio: fica dentro do campo, sem Enviar; descartar devolve o rascunho", async () => {
      const track = { stop: vi.fn() };
      vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track] }) } }));
      class Rec {
        static isTypeSupported = () => true;
        ondataavailable = null;
        onstop: (() => void) | null = null;
        start() {}
        stop() {
          this.onstop?.();
        }
      }
      vi.stubGlobal("MediaRecorder", Rec);
      const { container } = abre();
      fireEvent.change(campo(), { target: { value: "rascunho" } });
      fireEvent.click(screen.getByRole("button", { name: "Mais opções" }));
      await act(async () => {
        fireEvent.click(screen.getByRole("menuitem", { name: "Gravar áudio" }));
      });
      expect(container.querySelector(".d4-cp-row > .d4-cp-field.d4-chat-rec")?.textContent).toContain("Gravando…");
      expect(screen.getByRole("button", { name: "Parar gravação" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Enviar mensagem" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Descartar gravação" }));
      expect(track.stop).toHaveBeenCalled();
      expect(campo().value).toBe("rascunho");
      vi.unstubAllGlobals();
    });
  });

  it("arquivo da conversa: tipo, tamanho e quando", () => {
    const d = new Date();
    d.setHours(9, 15, 0, 0);
    expect(
      conversationFileMeta({ url: "/f", name: "Proposta.pdf", mimeType: "application/pdf", size: 412 * 1024, kind: "file", createdAt: d.toISOString(), key: "k" }),
    ).toBe("PDF · 412 KB · hoje, 09:15");
  });
});
