/** @vitest-environment jsdom */
/** "Conversas do contato" na nova interface: nada de código cru nem "Invalid Date". */
import { readFileSync } from "node:fs";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { eventDescription, type FeedEvent } from "@/components/crm/feed/event-config";
import { ContactConversationMetaD4 } from "./contact-conversation-meta-d4";

afterEach(cleanup);
const linhas = (status?: string | null, updatedAt?: string | null) =>
  [...render(<ContactConversationMetaD4 status={status} updatedAt={updatedAt} />).container.children].map((e) => e.textContent!.trim());

describe("ContactConversationMetaD4", () => {
  it.each([["OPEN", "Aberta"], ["PENDING", "Pendente"], ["SNOOZED", "Adiada"], ["RESOLVED", "Encerrada"]])(
    "%s aparece como a Inbox mostra: %s",
    (status, nome) => {
      const iso = "2026-12-01T13:30:00.000Z";
      expect(linhas(status, iso)).toEqual([`· ${nome}`, new Date(iso).toLocaleString("pt-BR")]);
      const inbox = eventDescription({ type: "CONVERSATION_STATUS_CHANGED", meta: { from: status, to: status } } as unknown as FeedEvent);
      expect(inbox).toContain(nome);
    },
  );

  it.each([[""], [null], [undefined], ["ontem de tarde"]])("data %j vira —", (data) => {
    expect(linhas("OPEN", data)).toEqual(["· Aberta", "—"]);
  });

  it("situação ausente ou desconhecida não mostra o código", () => {
    expect(linhas("ARCHIVED_X", null)[0]).toBe("· —");
    cleanup();
    expect(linhas(null, null)[0]).toBe("· —");
  });

  it("a janela usa a peça só na nova interface; a clássica segue igual", () => {
    const view = readFileSync("src/components/pipeline/sales-hub-view.tsx", "utf8").replace(/\s+/g, " ");
    expect(view).toContain("{d4 ? ( <ContactConversationMetaD4 status={c.status} updatedAt={c.updatedAt} /> ) : (");
    expect(view).toContain('· {c.status} </span> <span className="mt-0.5 block text-xs text-[var(--text-muted)]"> {new Date(c.updatedAt).toLocaleString("pt-BR")} </span>');
  });
});
