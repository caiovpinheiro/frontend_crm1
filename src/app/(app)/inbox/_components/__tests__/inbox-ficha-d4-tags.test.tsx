/** @vitest-environment jsdom */
/**
 * Tags na ficha D4: chips do contato e da conversa numa linha só (sem repetir),
 * a origem na dica de cada chip, e um "+" só com o menu "Tags do contato" / "Tags da conversa",
 * que abre o popover de hoje de cada um.
 */
import * as React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const abriu = vi.hoisted(() => ({ contato: 0, conversa: 0 }));
type Pop = { openRef?: React.Ref<{ open: () => void }> };
vi.mock("@/features/inbox-v2/extras", () => ({
  TagsPopover: ({ openRef }: Pop) => {
    React.useImperativeHandle(openRef, () => ({ open: () => void abriu.conversa++ }), []);
    return null;
  },
}));
vi.mock("@/features/inbox-v2/extras/contact-tags-popover", () => ({
  ContactTagsPopover: ({ openRef }: Pop) => {
    React.useImperativeHandle(openRef, () => ({ open: () => void abriu.contato++ }), []);
    return null;
  },
}));

import { d4MergedTags, InboxTagsD4 } from "../inbox-ficha-d4";

const vip = { id: "t1", name: "VIP", color: "#f59e0b" };
const odonto = { id: "t2", name: "Odontologia", color: null };
const quente = { id: "t3", name: "Quente", color: "#ef4444" };

afterEach(() => cleanup());

describe("InboxTagsD4", () => {
  it("junta contato e conversa sem repetir; a dica diz de onde vem", () => {
    expect(d4MergedTags([vip, odonto], [vip, quente]).map((t) => t.title)).toEqual([
      "VIP · tag do contato e da conversa",
      "Odontologia · tag do contato",
      "Quente · tag da conversa",
    ]);
  });

  it("uma linha de chips e um '+' só; o menu abre o popover de cada destino", async () => {
    const { container } = render(
      <InboxTagsD4 contactId="ct1" contactTags={[vip]} conversationId="cv1" conversationTags={[quente]} />,
    );
    const row = container.querySelector(".d4-ficha-tags")!;
    expect([...row.querySelectorAll(".d4-tag")].map((c) => c.textContent)).toEqual(["VIP", "Quente"]);
    expect(row.querySelector(".d4-tag")?.getAttribute("title")).toBe("VIP · tag do contato");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tag" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Tags da conversa" }));
    await vi.waitFor(() => expect(abriu.conversa).toBe(1));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tag" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Tags do contato" }));
    await vi.waitFor(() => expect(abriu.contato).toBe(1));
    expect(screen.queryByText("Do contato")).toBeNull();
  });

  it("sem tags: 'Sem tags' e o '+'", () => {
    render(<InboxTagsD4 contactId="ct1" contactTags={[]} conversationId={null} conversationTags={[]} />);
    expect(screen.getByText("Sem tags")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Adicionar tag" })).toBeTruthy();
  });
});
