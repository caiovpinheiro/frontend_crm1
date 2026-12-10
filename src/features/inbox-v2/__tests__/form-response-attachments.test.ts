import { describe, expect, it } from "vitest";

import type { InboxMessageDto } from "../api";
import { toMessageBubble } from "../adapters";

const formMessage = (content: string) =>
  toMessageBubble(
    {
      id: "m1",
      content,
      direction: "in",
      messageType: "text",
      createdAt: "2026-12-09T12:00:00.000Z",
    } as InboxMessageDto,
    "Maria",
  );

describe("card FORMULÁRIO — anexos", () => {
  it("mantém um anexo por linha no valor do campo", () => {
    const msg = formMessage(
      [
        "📋 *Resposta do formulário* — _inscricao vestibular v2_",
        "",
        "*Rg Anexo*",
        "↳ 📎 RG FRENTE.PDF",
        "📎 rg-verso.jpg",
        "",
        "*Nome*",
        "↳ Maria",
      ].join("\n"),
    );
    expect(msg.formFields).toEqual([
      { label: "Rg Anexo", value: "📎 RG FRENTE.PDF\n📎 rg-verso.jpg" },
      { label: "Nome", value: "Maria" },
    ]);
  });
});
