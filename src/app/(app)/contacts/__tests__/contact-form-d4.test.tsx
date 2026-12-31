/** @vitest-environment jsdom */
/**
 * Novo/Editar contato na nova interface: como na produção (9d527c29, contacts/client-page.tsx:1903-1947),
 * só o nome é exigido; nome de uma letra e telefone curto passam, e o servidor é quem decide.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/contacts",
  useSearchParams: () => new URLSearchParams(),
}));

import type { ContactListItemDto } from "@/features/directory-v2/api";
import { ContactFormDialog } from "../client-page";

const fetchMock = vi.fn();
const writes = () =>
  fetchMock.mock.calls
    .filter(([, i]) => (i as RequestInit | undefined)?.method && (i as RequestInit).method !== "GET")
    .map(([u, i]) => ({ path: new URL(String(u), "http://x").pathname, method: (i as RequestInit).method, body: JSON.parse(String((i as RequestInit).body)) }));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (_u: unknown, init?: RequestInit) =>
    new Response(JSON.stringify(init?.method && init.method !== "GET" ? { id: "c9", contact: { id: "c9" } } : []), { headers: { "content-type": "application/json" } }),
  );
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const show = (contact: ContactListItemDto | null) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ContactFormDialog open contact={contact} availableTags={[]} onOpenChange={vi.fn()} />
    </QueryClientProvider>,
  );
const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
const button = (name: string) => screen.getByRole("button", { name, hidden: true }) as HTMLButtonElement;

describe("Novo/Editar contato (D4)", () => {
  it("criar: sem nome o botão fica desligado; nome de uma letra e telefone curto são enviados", async () => {
    show(null);
    // Só o nome é obrigatório; em 9d527c29 (client-page.tsx:1963-1964) o Telefone não tem dica.
    expect(screen.queryByText(/um dos dois basta/)).toBeNull();
    // O CRM não guarda cargo nem canal preferido.
    expect(screen.queryByText(/Cargo|Canal preferido|Dado pendente/)).toBeNull();
    expect(button("Criar contato").disabled).toBe(true);
    fireEvent.change(field(/^Nome completo/), { target: { value: " J " } });
    fireEvent.change(field(/^Telefone/), { target: { value: "190" } });
    expect(button("Criar contato").disabled).toBe(false);
    fireEvent.click(button("Criar contato"));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ path: "/api/contacts", method: "POST", body: { name: "J", email: null, phone: "190", companyId: null } });
  });

  it("editar: contato antigo com telefone curto salva sem barrar", async () => {
    show({ id: "c1", name: "Ana", email: null, phone: "4002", tags: [], company: null, assignedTo: null } as unknown as ContactListItemDto);
    fireEvent.change(field(/^Nome completo/), { target: { value: "Ana B" } });
    fireEvent.click(button("Salvar"));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ path: "/api/contacts/c1", method: "PUT", body: { name: "Ana B", phone: "4002" } });
  });
});
