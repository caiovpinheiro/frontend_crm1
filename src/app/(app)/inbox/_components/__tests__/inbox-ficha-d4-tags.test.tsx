/** @vitest-environment jsdom */
/**
 * Tags na ficha D4: chips do contato e da conversa numa linha só (sem repetir),
 * a origem na dica de cada chip, e um "+" por destino (os mesmos popovers de hoje).
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/inbox-v2/extras", () => ({
  TagsPopover: () => <button type="button" aria-label="Editar tags da conversa" />,
}));
vi.mock("@/features/inbox-v2/extras/contact-tags-popover", () => ({
  ContactTagsPopover: () => <button type="button" aria-label="Editar tags do contato" />,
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

  it("uma linha de chips e os dois '+' no fim, sem as linhas 'Do contato' / 'Da conversa'", () => {
    const { container } = render(
      <InboxTagsD4 contactId="ct1" contactTags={[vip]} conversationId="cv1" conversationTags={[quente]} />,
    );
    const row = container.querySelector(".d4-ficha-tags")!;
    expect([...row.querySelectorAll(".d4-tag")].map((c) => c.textContent)).toEqual(["VIP", "Quente"]);
    expect(row.querySelector(".d4-tag")?.getAttribute("title")).toBe("VIP · tag do contato");
    expect(screen.getByRole("button", { name: "Editar tags do contato" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Editar tags da conversa" })).toBeTruthy();
    expect(screen.queryByText("Do contato")).toBeNull();
    expect(screen.queryByText("Da conversa")).toBeNull();
  });

  it("sem tags: 'Sem tags' e o '+'", () => {
    render(<InboxTagsD4 contactId="ct1" contactTags={[]} conversationId={null} conversationTags={[]} />);
    expect(screen.getByText("Sem tags")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Editar tags da conversa" })).toBeNull();
  });
});
