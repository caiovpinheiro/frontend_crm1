// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const h = vi.hoisted(() => ({ createDeal: vi.fn(), createContact: vi.fn() }));

vi.mock("@/features/pipeline-v2/hooks", () => ({
  useCreateDeal: () => ({ mutateAsync: h.createDeal, isPending: false }),
  useTeamUsers: () => ({ data: [] }),
}));
vi.mock("@/features/directory-v2/hooks", () => ({
  useContacts: () => ({ data: undefined, isFetching: false }),
  useCreateContact: () => ({ mutateAsync: h.createContact, isPending: false }),
}));

import { AddDealDialog } from "../add-deal-dialog";

function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AddDealDialog
        open
        onOpenChange={vi.fn()}
        stages={[{ id: "s1", name: "Novo" }]}
        defaultStageId="s1"
        pipelineId="p1"
      />
    </QueryClientProvider>,
  );
  return screen.getByPlaceholderText("0,00") as HTMLInputElement;
}

const submit = () => fireEvent.submit(document.getElementById("add-deal-form")!);

describe("AddDealDialog: valor em reais", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("[]", { status: 200 })));
    h.createDeal.mockResolvedValue({ deal: { id: "d1" } });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it.each([
    ["18.400", 18400],
    ["18.400,50", 18400.5],
    ["18400", 18400],
    ["18400,50", 18400.5],
    ["1.234.567", 1234567],
    ["0", 0],
    ["", undefined],
  ])("digitar %j cria o negócio com %s", async (text, expected) => {
    fireEvent.change(open(), { target: { value: text } });
    submit();
    await waitFor(() => expect(h.createDeal).toHaveBeenCalledTimes(1));
    expect(h.createDeal.mock.calls[0][0].value).toBe(expected);
  });

  it("mostra o valor entendido ao sair do campo, sem mudar o que é gravado", async () => {
    const input = open();
    fireEvent.change(input, { target: { value: "18.400" } });
    fireEvent.blur(input);
    expect(input.value).toBe("18.400,00");
    submit();
    await waitFor(() => expect(h.createDeal).toHaveBeenCalledTimes(1));
    expect(h.createDeal.mock.calls[0][0].value).toBe(18400);
  });

  it.each(["abc", "18,400.50", "-5"])("recusa %j sem criar nada", (text) => {
    const input = open();
    fireEvent.change(input, { target: { value: text } });
    fireEvent.blur(input);
    submit();
    expect(screen.getByText(/Valor inválido/)).toBeTruthy();
    expect(input.value).toBe(text);
    expect(h.createDeal).not.toHaveBeenCalled();
    expect(h.createContact).not.toHaveBeenCalled();
  });
});
