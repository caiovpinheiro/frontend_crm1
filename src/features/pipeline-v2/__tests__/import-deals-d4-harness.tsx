import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";

import { ImportDealsDialogD4 } from "../deals-import-export-d4";
import { ImportPanel } from "../import-export";

// jsdom não tem showModal/close.
HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };

export function stubFetch(answer: () => Response, customFields: unknown[] = []) {
  const mock = vi.fn(async (url: string, init?: RequestInit) =>
    init?.method === "POST" ? answer() : new Response(JSON.stringify(String(url).includes("custom-fields") ? customFields : []), { status: 200 }),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

export const queued = () => new Response(JSON.stringify({ operationId: "op1", total: 2 }), { status: 202 });

export function chooseFile(csv: string, name = "negocios.csv") {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([csv], name);
  Object.defineProperty(file, "text", { value: async () => csv });
  fireEvent.change(input, { target: { files: [file] } });
}

export const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

export function pick(field: RegExp, option: string) {
  fireEvent.click(screen.getByRole("combobox", { name: field }));
  fireEvent.click(screen.getByRole("option", { name: option }));
}

function wrap(node: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{node}</QueryClientProvider>);
}

export const renderD4 = (props: Partial<React.ComponentProps<typeof ImportDealsDialogD4>> = {}) =>
  wrap(<ImportDealsDialogD4 onClose={() => {}} onDone={() => {}} {...props} />);

/** O painel da clássica: o envio (`submit`) é o mesmo de 9d527c29. */
export const renderClassic = () => wrap(<ImportPanel fixedEntity="deals" onDone={() => {}} />);

/** URL, método e corpo do envio; a planilha vai como texto. */
export async function sentRequest(mock: ReturnType<typeof stubFetch>) {
  await waitFor(() => expect(mock.mock.calls.some((c) => c[1]?.method === "POST")).toBe(true));
  const [url, init] = mock.mock.calls.find((c) => c[1]?.method === "POST")!;
  const body: Record<string, string> = {};
  for (const [k, v] of (init!.body as FormData).entries()) body[k] = typeof v === "string" ? v : await readBlob(v);
  return { url: new URL(String(url), "http://x").pathname, method: init!.method, body };
}

function readBlob(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(blob);
  });
}

/** Com a planilha lida, o "Continuar" liga. */
export const fileRead = () =>
  waitFor(() => expect((screen.getByRole("button", { name: "Continuar" }) as HTMLButtonElement).disabled).toBe(false));

/** Leva a janela da D4 do arquivo escolhido até antes do "Importar". */
export async function toLastStepD4() {
  if (!screen.queryByRole("button", { name: "Importar" })) await fileRead();
  for (let i = 0; i < 3 && !screen.queryByRole("button", { name: "Importar" }); i++) click("Continuar");
}
