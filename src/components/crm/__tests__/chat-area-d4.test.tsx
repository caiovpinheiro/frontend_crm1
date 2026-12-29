/**
 * Conversa da Inbox na nova interface (protótipo `d4.html`: `.ix-head`,
 * `.tabs`, `.thread`, `.bub`, `.th-sys`, `.note`): o ChatArea só entra no
 * ramo D4 quando o host passa `d4` e a interface está ativa.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));
const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { ChatArea } from "../chat-area";
import { D4ChannelChip } from "../d4";
import { EventRow } from "../chat-timeline";
import { SystemEventRow } from "@/features/inbox-v2/extras/chat-event-rows";
import { countOf, makeMessage, renderStatic } from "./chat-test-utils";

const contact = { name: "Maria Silva", contactId: "c1", phone: "5511999999999", channel: "whatsapp" };

const messages = [
  makeMessage({ id: "m1", content: "Bom dia" }),
  makeMessage({ id: "m2", content: "Oi, Maria", type: "outgoing", senderName: "Ana Souza" }),
  makeMessage({ id: "m3", content: "Segue a proposta", type: "outgoing", senderName: "Ana Souza" }),
  makeMessage({ id: "m4", content: "Mensagem automática", type: "outgoing", isBot: true, senderName: "Boas-vindas" }),
  makeMessage({ id: "n1", content: "Ligar às 10h", type: "outgoing", kind: "note", isNote: true, senderName: "Ana" }),
];

describe("ChatArea D4", () => {
  it("cabeçalho com voltar, avatar, nome, subtítulo, busca e ações do host", () => {
    const html = renderStatic(
      <ChatArea
        contact={contact}
        messages={messages}
        conversationId="conv-1"
        d4={{ sub: <span data-testid="sub">WhatsApp</span>, onBack: () => {} }}
        headerActionsSlot={<button type="button">Encerrar</button>}
      />,
    );
    expect(html).toContain('class="d4-ix-conv');
    expect(html).toContain('class="d4-ix-head"');
    expect(html).toContain('aria-label="Voltar para a lista"');
    expect(html).toContain('<h2 title="Maria Silva">Maria Silva</h2>');
    expect(html).toContain('data-testid="sub"');
    expect(html).toContain('aria-label="Buscar na conversa"');
    expect(html).toContain(">Encerrar</button>");
    // fio com papel de log e padding do protótipo
    expect(html).toContain('role="log"');
    expect(html).toContain("d4-ix-thread");
    // rodapé sem a faixa de vidro da interface atual
    expect(html).toContain("d4-ix-foot");
  });

  it("abas viram tablist D4 com os rótulos do protótipo", () => {
    const html = renderStatic(
      <ChatArea
        contact={contact}
        messages={messages}
        conversationId="conv-1"
        d4={{}}
        notesSlot={<div />}
        timelineSlot={<div />}
      />,
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Seções da conversa"');
    expect(countOf(html, 'class="d4-ix-tab"')).toBeGreaterThanOrEqual(3);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain(">Conversa<");
    expect(html).toContain(">Linha do tempo<");
  });

  it("bolhas D4: direção, origem e linha de remetente só na troca de autor", () => {
    const html = renderStatic(
      <ChatArea contact={contact} messages={messages} conversationId="conv-1" d4={{}} />,
    );
    expect(html).toContain('class="d4-bub"');
    expect(html).toContain('data-dir="in"');
    expect(html).toContain('data-src="agent"');
    expect(html).toContain('data-src="bot"');
    // "Ana Souza" mandou duas seguidas: uma linha de remetente só
    expect(countOf(html, "Enviada por </span><span>Ana Souza</span>")).toBe(1);
    // nota interna no cartão amarelo do protótipo
    expect(html).toContain('class="d4-note"');
    expect(html).toContain(">Nota interna<");
  });

  it("sem `d4` do host continua na interface atual", () => {
    const html = renderStatic(
      <ChatArea contact={contact} messages={messages} conversationId="conv-1" />,
    );
    expect(html).not.toContain("d4-ix-head");
    expect(html).not.toContain("d4-ix-thread");
    expect(html).not.toContain("d4-ix-foot");
  });
});

describe("D4ChannelChip", () => {
  it("ícone + rótulo visível do canal", () => {
    const html = renderStatic(<D4ChannelChip channel="whatsapp" />);
    expect(html).toContain('class="d4-channel-chip"');
    expect(html).toContain('data-d4-channel="whatsapp"');
    expect(html).toContain("WhatsApp");
  });
});

describe("linhas de evento D4 (`.th-sys`)", () => {
  it("evento vira pílula neutra com ícone da cor do tipo", () => {
    const html = renderStatic(<EventRow action="transferencia" text="Conversa transferida" actor="" time="10:00" />);
    expect(html).toContain('class="d4-th-row"');
    expect(html).toContain('data-ev="transferencia"');
    expect(html).toContain("Conversa transferida");
    expect(html).toContain("<time>10:00</time>");
  });

  it("aviso de sistema vira pílula neutra com ícone de alerta", () => {
    const html = renderStatic(<SystemEventRow body="Conversa atribuída a Ana" time="06:30" />);
    expect(html).toContain('role="status"');
    expect(html).toContain('data-d4-tone="warning"');
    expect(html).toContain("Conversa atribuída a Ana");
  });
});
