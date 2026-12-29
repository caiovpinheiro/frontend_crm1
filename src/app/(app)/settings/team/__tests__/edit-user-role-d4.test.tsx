/** @vitest-environment jsdom */
/** Editar usuário: "Papel" na nova interface, "Função" na clássica, com a mesma chamada. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "a" } }, update: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../revoke-user-sessions-button", () => ({ RevokeUserSessionsButton: () => null }));
vi.mock("@/components/profile/avatar-crop-dialog", () => ({ AvatarCropDialog: () => null }));
vi.mock("@/components/crm/dropdown-glass", () => ({
  DropdownGlass: ({ options, onValueChange }: { options: { value: string; label: string }[]; onValueChange: (v: string) => void }) => (
    <>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onValueChange(o.value)}>
          {o.label}
        </button>
      ))}
    </>
  ),
}));

import { EditUserDialog } from "../edit-user-dialog";

let calls: { url: string; method?: string; body: unknown }[] = [];
beforeEach(() => {
  calls = [];
  h.d4 = true;
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    calls.push({ url: new URL(String(url), "http://x").pathname, method: init?.method, body: JSON.parse(String(init?.body)) });
    return new Response("{}", { status: 200 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EditUserDialog
        user={{ id: "u1", name: "Bia", email: "bia@exemplo.com" }}
        roleId="r1"
        roleOptions={[{ value: "r1", label: "Operador" }, { value: "r2", label: "Gestor" }]}
        onOpenChange={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

it.each([true, false])("nova interface %s: rótulo certo e troca pela mesma chamada", async (d4) => {
  h.d4 = d4;
  setup();
  expect(screen.queryByText("Papel") !== null).toBe(d4);
  expect(screen.queryByText("Função") !== null).toBe(!d4);
  fireEvent.click(screen.getByText("Gestor"));
  fireEvent.click(screen.getByRole("button", { name: /Salvar/, hidden: true }));
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls[0]).toEqual({ url: "/api/users/u1", method: "PUT", body: { name: "Bia", email: "bia@exemplo.com", phone: "", avatarUrl: "" } });
  expect(calls[1]).toEqual({ url: "/api/users/u1/primary-role", method: "PUT", body: { roleId: "r2" } });
});
