/**
 * Bolhas e eventos da Inbox D4 fiéis ao protótipo (`d4.html` .th-sys,
 * .bub-by/.bub-tplh/.bub-btns, .bub-fail, .bub-del, .th-note) e o rascunho
 * do agente IA no padrão das bolhas irmãs.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { ChatArea } from "../chat-area";
import { EventRow, NoteRow } from "../chat-timeline";
import { makeMessage, renderStatic } from "./chat-test-utils";

const contact = { name: "Fernando Castro", contactId: "c1", channel: "whatsapp" };

describe("eventos D4", () => {
  it("uma linha só: texto · hora, sem repetir o ator já citado no texto", () => {
    const html = renderStatic(
      <EventRow action="tag" text="Tag Inadimplente adicionada por Larissa Fontes" actor="Larissa Fontes" time="13:40" />,
    );
    expect(html).toContain('data-ev="tag"');
    expect(html).toContain("Tag Inadimplente adicionada por Larissa Fontes · <time>13:40</time>");
    expect(html.match(/Larissa Fontes/g)).toHaveLength(1);
  });

  it("ator diferente do texto entra com 'por'; 'Sistema' não aparece", () => {
    const rem = renderStatic(
      <EventRow action="saida" text="Joseph Montgomery saiu da conversa" actor="Pinha Dev" time="17:08" />,
    );
    expect(rem).toContain("removida da conversa por Pinha Dev · <time>17:08</time>");
    const open = renderStatic(<EventRow action="entrada" text="Conversa #3 aberta pelo WhatsApp" actor="Sistema" time="13:08" />);
    expect(open).not.toContain("Sistema");
    expect(open).toContain("tabler-icon-arrow-right");
  });
});

describe("bolhas D4", () => {
  const html = renderStatic(
    <ChatArea
      contact={contact}
      conversationId="conv-1"
      d4={{}}
      messages={[
        makeMessage({ id: "m1", content: "Vou ver com a contadora hoje." }),
        makeMessage({
          id: "t1",
          type: "outgoing",
          isBot: true,
          isAutomationRun: true,
          automationAgentName: "Larissa Fontes",
          senderName: "Régua de cobrança",
          messageType: "template",
          templateMeta: { name: "lembrete_boleto", category: "UTILITY" },
          content: "Fernando, a segunda via está no botão abaixo.",
          buttons: ["Ver segunda via"],
          status: "read",
        }),
        makeMessage({ id: "f1", type: "outgoing", senderName: "Thiago", content: "Não foi", status: "failed" }),
        makeMessage({ id: "x1", messageType: "deleted", content: "" }),
        makeMessage({ id: "o2", type: "outgoing", senderName: "Thiago", content: "Última", status: "read" }),
        makeMessage({ id: "d1", type: "outgoing", kind: "draft", content: "*Pedagogia*", senderName: "Agente IA (rascunho)", time: "19:27" }),
      ]}
    />,
  );

  it("automação disparada por alguém, selo Utility com o nome do modelo e botão do protótipo", () => {
    expect(html).toContain("Automação · disparada por Larissa Fontes");
    expect(html).toContain('class="d4-bub-tpln">lembrete_boleto<');
    expect(html).toContain('class="d4-bub-body"');
    expect(html).toContain('class="d4-bub-btn"');
  });

  it("falha: 'Não enviada' + 'Tentar de novo' fora da bolha; apagada com ícone", () => {
    expect(html).toContain('class="d4-bub-fail"');
    expect(html).toContain("Não enviada");
    expect(html).toContain('class="d4-bub-del"');
    expect(html).toContain("Mensagem apagada");
  });

  it("status por extenso só na última enviada", () => {
    expect(html).toContain('class="d4-bub-st">Lida<');
    expect(html.match(/class="d4-bub-st"/g)).toHaveLength(1);
  });

  it("rascunho do agente IA: bolha D4 com as três ações e negrito do WhatsApp", () => {
    expect(html).toContain('class="d4-draft"');
    expect(html).toContain("Rascunho do agente IA");
    expect(html).not.toContain("Agente IA (rascunho)");
    expect(html).toContain(">Pedagogia</strong>");
    expect(html).toContain('data-kind="discard"');
    expect(html).toContain('data-kind="edit"');
    expect(html).toContain('data-kind="approve"');
  });
});

describe("nota interna D4: fixar / editar / excluir", () => {
  const noop = () => {};
  it("fixar sempre à vista; editar/excluir no grupo do hover; Fixada no cabeçalho", () => {
    const html = renderStatic(
      <NoteRow
        content="Cliente pediu boleto"
        logContent="Cliente pediu boleto"
        senderName="Larissa Fontes"
        time="10:12"
        noteId="n1"
        isPinned
        onPinNote={noop}
        onEditNote={noop}
        onDeleteNote={noop}
      />,
    );
    expect(html).toContain('aria-label="Desafixar nota"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('data-d4-tone="warning"');
    expect(html).toContain(">Fixada</span>");
    expect(html).toMatch(/d4-note-more.*aria-label="Editar nota".*aria-label="Excluir nota"/);
    expect(html.indexOf("d4-note-more")).toBeLessThan(html.indexOf("Desafixar nota"));
  });

  it("sem callbacks (clássica/sem rota) não mostra ações", () => {
    const html = renderStatic(<NoteRow content="x" time="10:12" />);
    expect(html).not.toContain("d4-note-acts");
  });

  it("faixa da nota fixada no topo: autor · hora, Ver na conversa e desafixar", () => {
    const html = renderStatic(
      <ChatArea
        contact={contact}
        conversationId="conv-1"
        d4={{}}
        messages={[makeMessage({ id: "n1", content: "Cliente pediu boleto" })]}
        pinnedNote={{ id: "n1", content: "Cliente pediu boleto", senderName: "Larissa Fontes", time: "10:12" }}
        onPinNote={noop}
      />,
    );
    expect(html).toContain('class="d4-ix-npin" aria-label="Nota fixada"');
    expect(html).toContain("Larissa Fontes · ");
    expect(html).toContain("Ver na conversa");
    expect(html).toContain('aria-label="Desafixar nota" title="Desafixar"');
  });
});
