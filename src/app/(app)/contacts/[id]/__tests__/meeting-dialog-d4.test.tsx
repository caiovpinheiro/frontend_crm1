/** @vitest-environment jsdom */
/** Agendar reunião grava a mesma tarefa que "Nova tarefa" com o tipo Reunião. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/contacts/1",
  useSearchParams: () => new URLSearchParams(),
}));

import { TaskDialog } from "@/features/inbox-v2/extras/task-dialog";

import { MeetingDialogD4 } from "../meeting-dialog-d4";

const proto = HTMLDialogElement.prototype;
const original = { showModal: proto.showModal, close: proto.close };
beforeAll(() => {
  proto.showModal = function () { this.setAttribute("open", ""); };
  proto.close = function () { this.removeAttribute("open"); };
});
afterAll(() => { Object.assign(proto, original); vi.unstubAllGlobals(); });
afterEach(cleanup);

let posts: { url: string; body: Record<string, unknown> }[] = [];
beforeEach(() => {
  posts = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "POST") posts.push({ url: String(input), body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify(init?.method === "POST" ? { id: "a1" } : []), { headers: { "Content-Type": "application/json" } });
  }));
});
const show = (ui: ReactElement) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

describe("Agendar reunião", () => {
  it("mesma chamada e mesmo corpo da tarefa do tipo Reunião", async () => {
    show(<TaskDialog open onClose={vi.fn()} contactId="ct-1" contactName="Ana" deals={[]} presetKind="reuniao" />);
    fireEvent.change(await screen.findByLabelText(/O que precisa ser feito/), { target: { value: "Conversa" } });
    fireEvent.click(await screen.findByRole("button", { name: "Criar tarefa" }));
    await waitFor(() => expect(posts).toHaveLength(1));
    cleanup();

    const onClose = vi.fn();
    show(<MeetingDialogD4 open onClose={onClose} contactId="ct-1" contactName="Ana" companyName={null} deals={[]} />);
    expect(((await screen.findByLabelText(/Assunto/)) as HTMLInputElement).value).toBe("Reunião — Ana");
    fireEvent.change(screen.getByLabelText(/Assunto/), { target: { value: "Conversa" } });
    fireEvent.click(await screen.findByRole("button", { name: "Agendar reunião" }));
    await waitFor(() => expect(posts).toHaveLength(2));

    const [today, now] = posts;
    expect(now.url).toBe(today.url);
    expect(today.body.type).toBe("MEETING");
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(10, 30, 0, 0);
    expect(now.body).toEqual({ ...today.body, scheduledAt: d.toISOString() });
    expect(onClose).toHaveBeenCalled();
  });

  it("ordem do protótipo e, no fim, o que só o CRM tem", async () => {
    show(<MeetingDialogD4 open onClose={vi.fn()} contactId="ct-1" contactName="Ana" deals={[{ id: "d1", title: "Venda" }]} />);
    await screen.findByLabelText(/Assunto/);
    const text = document.getElementById("meeting-form")!.textContent ?? "";
    const at = ["Assunto", "Data", "Hora", "Duração", "Participantes", "Onde", "Lembrete", "Enviar confirmação", "Negócio", "Notas"].map((l) => text.indexOf(l));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect((await screen.findByRole("button", { name: "Ana (cliente)" })).getAttribute("aria-pressed")).toBe("true");
  });

  it("sem assunto não grava; o que não é guardado fica desligado", async () => {
    show(<MeetingDialogD4 open onClose={vi.fn()} contactId="ct-1" contactName="Ana" deals={[]} />);
    fireEvent.change(await screen.findByLabelText(/Assunto/), { target: { value: " " } });
    fireEvent.click(await screen.findByRole("button", { name: "Agendar reunião" }));
    expect(await screen.findByText("Informe o assunto.")).toBeTruthy();
    expect(posts).toHaveLength(0);
    for (const name of ["30 min", "Google Meet", "Presencial", "Ana (cliente)"]) {
      expect((screen.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(true);
    }
  });
});
