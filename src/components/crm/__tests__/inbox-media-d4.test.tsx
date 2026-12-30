/** @vitest-environment jsdom */
/**
 * Inbox parte C na nova interface (D4): player de áudio, cartões de
 * arquivo/mídia (`.bub-file`), reação (`.bub-react`) e o botão de reagir ao
 * lado da bolha. Fora da D4 os mesmos componentes seguem no visual atual.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MessageBubble } from "@/components/crm/message-bubble";
import { LazyChatDocument, LazyChatMediaPlaceholder } from "@/components/crm/lazy-chat-media";
import { AudioPlayer } from "@/components/crm/message-bubble/audio-player";
import { ReactionBadge } from "@/components/crm/message-bubble/bubble-parts";
import { MessageActionsMenu } from "@/components/crm/message-bubble/message-actions-menu";
import type { Message } from "@/components/crm/message-bubble/types";

function setD4(on: boolean) {
  document.documentElement.classList.toggle("ui-d4", on);
}

beforeEach(() => setD4(true));
afterEach(() => {
  cleanup();
  setD4(false);
  vi.unstubAllGlobals();
});

describe("AudioPlayer (D4)", () => {
  it("play, velocidade, baixar e Transcrever com rótulos", () => {
    render(<AudioPlayer url="blob:audio-1" isOutgoing={false} />);
    const root = document.querySelector(".d4-aud")!;
    expect(root.getAttribute("data-dir")).toBe("in");
    expect(screen.getByRole("button", { name: /Reproduzir áudio/ }).className).toBe("d4-aud-play");
    const rate = screen.getByRole("button", { name: "Velocidade de reprodução: 1x" });
    fireEvent.click(rate);
    expect(rate.getAttribute("aria-label")).toBe("Velocidade de reprodução: 1.5x");
    expect(screen.getByRole("button", { name: "Baixar áudio" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Transcrever/ }).className).toBe("d4-aud-tr");
  });

  it("linha do protótipo só com play, onda e duração; velocidade/baixar ficam na linha pequena embaixo", () => {
    render(<AudioPlayer url="blob:audio-1" isOutgoing={false} />);
    const row = document.querySelector(".d4-aud-row")!;
    expect([...row.children].map((c) => ["d4-aud-play", "d4-aud-wave", "d4-aud-t"].find((k) => c.classList.contains(k)))).toEqual(["d4-aud-play", "d4-aud-wave", "d4-aud-t"]);
    const more = document.querySelector(".d4-aud-x > .d4-aud-more")!;
    expect(more.hasAttribute("data-on")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Velocidade de reprodução: 1x" }));
    expect(more.hasAttribute("data-on")).toBe(true);
  });

  it("erro da transcrição aparece como alerta com a mensagem da API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ error: "Não foi possível acessar o áudio. Verifique se o arquivo existe." }), {
          status: 502,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    render(<AudioPlayer url="https://cdn.example/a.ogg" isOutgoing />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Transcrever/ }));
    });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Não foi possível acessar o áudio"));
    expect(document.querySelector(".d4-aud")?.getAttribute("data-dir")).toBe("out");
  });

  it("fora da D4 mantém o player atual", () => {
    setD4(false);
    render(<AudioPlayer url="blob:audio-1" isOutgoing={false} />);
    expect(document.querySelector(".d4-aud")).toBeNull();
  });
});

describe("Cartões de arquivo e mídia (D4 .bub-file)", () => {
  it("documento: link de download com ladrilho e o nome inteiro (o tamanho não vem na mensagem)", () => {
    render(<LazyChatDocument url="https://cdn.example/proposta.pdf" fileName="proposta.pdf" />);
    const a = document.querySelector("a.d4-bub-file")!;
    expect(a.getAttribute("href")).toBe("https://cdn.example/proposta.pdf");
    expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    expect(a.hasAttribute("download")).toBe(true);
    expect(a.querySelector(".d4-bub-tile")?.getAttribute("aria-hidden")).toBe("true");
    expect(a.querySelector("strong")?.textContent).toBe("proposta.pdf");
    expect(a.querySelector("strong")?.className).toBe("d4-bub-file-full");
    expect(a.querySelector(".d4-bub-file-tx > span")).toBeNull();
  });

  it("imagem ainda não carregada: botão Ver chama a ação", () => {
    const onAction = vi.fn();
    render(<LazyChatMediaPlaceholder kind="image" fileName="foto.jpg" onAction={onAction} />);
    const btn = document.querySelector("button.d4-bub-file") as HTMLButtonElement;
    expect(btn.querySelector(".d4-bub-file-act")?.textContent).toBe("Ver");
    fireEvent.click(btn);
    expect(onAction).toHaveBeenCalled();
  });

  it("vídeo mostra a duração no tipo", () => {
    render(<LazyChatMediaPlaceholder kind="video" fileName="demo.mp4" durationLabel="0:42" />);
    expect(document.querySelector(".d4-bub-file-tx > span")?.textContent).toBe("Vídeo · 0:42");
  });

  it("fora da D4 mantém o cartão atual", () => {
    setD4(false);
    render(<LazyChatDocument url="https://cdn.example/x.pdf" fileName="x.pdf" />);
    expect(document.querySelector(".d4-bub-file")).toBeNull();
  });
});

describe("Horário, legenda e mídia indisponível na bolha (D4)", () => {
  const base = { id: "m1", type: "incoming", time: "12:14", content: "" } as const;
  const show = (extra: Partial<Message>) => {
    render(<MessageBubble message={{ ...base, ...extra } as Message} />);
    return {
      meta: document.querySelector("[data-bub-meta]") as HTMLElement,
      title: document.querySelector(".d4-bub-file-tx > strong")?.textContent,
      sub: document.querySelector(".d4-bub-file-tx > span")?.textContent,
    };
  };
  const onOwnLine = (meta: HTMLElement) =>
    !meta.className.includes("absolute") && !meta.className.includes("bg-black");

  it.each([
    ["documento", { messageType: "document", mediaUrl: "https://cdn.example/a.xlsx", content: "📎 a.xlsx" }],
    ["imagem sem legenda", { messageType: "image", mediaUrl: "https://cdn.example/a.jpg", content: "[image]" }],
    ["vídeo sem legenda", { messageType: "video", mediaUrl: "https://cdn.example/a.mp4", content: "" }],
    ["áudio", { messageType: "audio", mediaUrl: "blob:a", content: "" }],
    ["imagem indisponível", { messageType: "image", mediaUrl: null, content: "[image]" }],
  ] as [string, Partial<Message>][])("%s: horário em linha própria, sem cobrir botão", (_n, extra) => {
    expect(onOwnLine(show(extra).meta)).toBe(true);
  });

  it("texto e legenda seguem com o horário na última linha", () => {
    expect(show({ messageType: "text", content: "Oi" }).meta.className).toContain("absolute");
    cleanup();
    const withCaption = show({ messageType: "image", mediaUrl: "https://cdn.example/a.jpg", content: "olha isso" });
    expect(withCaption.meta.className).toContain("absolute");
    expect(document.querySelector("[data-bub-reserve]")).toBeTruthy();
  });

  it("imagem: prévia direta (protótipo .bub-img), sem cartão 'Imagem · Ver', legenda uma vez", () => {
    show({ messageType: "image", mediaUrl: "https://cdn.example/a.jpg", content: "olha isso" });
    const img = document.querySelector(".d4-bub-img > img") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("https://cdn.example/a.jpg");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(screen.getByRole("button", { name: "Ampliar imagem" })).toBeTruthy();
    expect(screen.queryByText("Ver")).toBeNull();
    expect(screen.getAllByText("olha isso")).toHaveLength(1);
  });

  it("imagem que não carrega vira estado discreto no mesmo quadro", () => {
    show({ messageType: "image", mediaUrl: "https://cdn.example/a.jpg", content: "" });
    fireEvent.error(document.querySelector(".d4-bub-img > img") as HTMLImageElement);
    expect(document.querySelector(".d4-bub-img[data-err]")?.textContent).toContain("Imagem indisponível");
  });

  it("mídia indisponível: diz que não abriu e mantém a legenda ou o nome", () => {
    expect(show({ messageType: "image", mediaUrl: null, content: "minha foto" }).title).toBe("Imagem indisponível");
    expect(screen.getByText("minha foto")).toBeTruthy();
    cleanup();
    const doc = show({ messageType: "document", mediaUrl: null, content: "📎 boleto.pdf" });
    expect(doc.title).toBe("boleto.pdf");
    expect(doc.sub).toBe("Documento indisponível");
  });

  it("fora da D4 o horário continua por cima da mídia", () => {
    setD4(false);
    expect(show({ messageType: "image", mediaUrl: "https://cdn.example/a.jpg", content: "" }).meta.className).toContain("absolute");
  });
});

describe("Reações (D4 .bub-react)", () => {
  it("pílula com emoji, contagem e rótulo acessível quando clicável", () => {
    const onClick = vi.fn();
    render(
      <ReactionBadge
        d4
        anchor="right"
        onClick={onClick}
        reactions={[
          { emoji: "👍", from: "5511999990000" },
          { emoji: "👍", from: "me" },
        ]}
      />,
    );
    const pill = document.querySelector(".d4-bub-react") as HTMLElement;
    expect(pill.getAttribute("role")).toBe("button");
    expect(pill.getAttribute("aria-label")).toBe("Reações: 👍 (2)");
    expect(pill.querySelector(".d4-bub-react-n")?.textContent).toBe("2");
    fireEvent.keyDown(pill, { key: "Enter" });
    expect(onClick).toHaveBeenCalled();
  });

  it("botão de reagir ao lado da bolha abre o menu D4 com reações rápidas", () => {
    const onOpenChange = vi.fn();
    const message = { id: "m1", content: "Oi", isOutgoing: false } as unknown as Message;
    const { rerender } = render(
      <MessageActionsMenu message={message} isOutgoing={false} open={false} onOpenChange={onOpenChange} onReact={vi.fn()} />,
    );
    const trigger = screen.getByRole("button", { name: "Reagir à mensagem" });
    expect(trigger.className).toBe("d4-bub-react-btn");
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    rerender(
      <MessageActionsMenu message={message} isOutgoing={false} open onOpenChange={onOpenChange} onReact={vi.fn()} />,
    );
    const menu = screen.getByRole("menu", { name: "Ações da mensagem" });
    expect(menu.className).toContain("d4-msg-menu");
    expect(menu.querySelectorAll(".d4-msg-emo").length).toBeGreaterThan(0);
    expect(screen.getByRole("menuitem", { name: "Responder" }).className).toBe("d4-menu-item");
  });
});
