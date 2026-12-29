/** @vitest-environment jsdom */
/** Janela de excluir várias empresas: pergunta uma vez, sem digitar a quantidade (9d527c29, companies/client-page.tsx:1218). */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/companies",
  useSearchParams: () => new URLSearchParams(),
}));

import { ConfirmDeleteDialog } from "../client-page";

// jsdom não implementa showModal()/close() do <dialog>.
const proto = HTMLDialogElement.prototype;
const original = { showModal: proto.showModal, close: proto.close };
beforeAll(() => {
  proto.showModal = function () { this.setAttribute("open", ""); };
  proto.close = function () { this.removeAttribute("open"); };
});
afterAll(() => { Object.assign(proto, original); });
afterEach(cleanup);

it("várias empresas: a janela continua, sem digitar a quantidade, e um clique confirma", async () => {
  const onConfirm = vi.fn();
  render(<ConfirmDeleteDialog open count={4} pending={false} onCancel={vi.fn()} onConfirm={onConfirm} />);
  const ok = await screen.findByRole("button", { name: "Excluir 4 empresas" });
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(document.querySelector("dialog")!.textContent).not.toMatch(/digite/i);
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.click(ok);
  expect(onConfirm).toHaveBeenCalledTimes(1);
});
