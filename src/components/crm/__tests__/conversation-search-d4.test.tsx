/** @vitest-environment jsdom */
/** Buscar na conversa na nova interface: cursor no campo, X fora dele e as mesmas teclas. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ConversationSearchBar, type ConversationSearchState } from "@/components/crm/conversation-search";

afterEach(cleanup);

it("Todas as datas: só quando a Inbox pede, desligado e com o selo", () => {
  const search = { total: 0, position: 0, goOlder: vi.fn(), goNewer: vi.fn() } as unknown as ConversationSearchState;
  const bar = (pending: boolean) => <ConversationSearchBar variant="d4" query="" onQueryChange={vi.fn()} search={search} onClose={vi.fn()} datesPending={pending} />;
  const { rerender } = render(bar(true));
  const date = screen.getByRole("combobox", { name: "Data" }) as HTMLButtonElement;
  expect(date.textContent).toContain("Todas as datas");
  expect(date.disabled).toBe(true);
  expect(screen.getByText("Dado pendente")).toBeTruthy();
  rerender(bar(false));
  expect(screen.queryByRole("combobox", { name: "Data" })).toBeNull();
});

it("abre com o cursor no campo; setas, Enter e Esc como antes", () => {
  const search = { total: 3, position: 2, goOlder: vi.fn(), goNewer: vi.fn() } as unknown as ConversationSearchState;
  const onClose = vi.fn();
  render(<ConversationSearchBar variant="d4" query="oi" onQueryChange={vi.fn()} search={search} onClose={onClose} />);
  const input = screen.getByRole("textbox", { name: "Buscar na conversa" });
  expect(document.activeElement).toBe(input);
  expect(screen.getByText("2/3")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Resultado anterior" }));
  fireEvent.keyDown(input, { key: "Enter" });
  expect(search.goOlder).toHaveBeenCalledTimes(2);
  fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
  expect(search.goNewer).toHaveBeenCalledTimes(1);
  const close = screen.getByRole("button", { name: "Fechar busca" });
  expect(close.closest("label")).toBeNull();
  fireEvent.click(close);
  fireEvent.keyDown(input, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(2);
});
