/** @vitest-environment jsdom */
import { onlineManager, useMutation, useQuery } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { Providers } from "./providers";

vi.mock("next-auth/react", () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const load = vi.fn();
const send = vi.fn();

function Screen() {
  const q = useQuery({ queryKey: ["x"], queryFn: () => load() as Promise<unknown>, retry: false });
  const m = useMutation({ mutationFn: () => send() as Promise<unknown> });
  return (
    <>
      <p>{q.isError ? "erro" : q.data ? String(q.data) : "carregando"}</p>
      <button onClick={() => m.mutate()}>enviar</button>
    </>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  act(() => onlineManager.setOnline(true));
});

it("navegador avisou offline e não avisou a volta: a tela busca e envia mesmo assim", async () => {
  load.mockResolvedValue("mensagens");
  send.mockResolvedValue(true);
  onlineManager.setOnline(false);
  render(<Providers session={null}><Screen /></Providers>);
  await screen.findByText("mensagens");
  await act(async () => screen.getByText("enviar").click());
  expect(send).toHaveBeenCalledTimes(1);
});

it("sem rede de verdade: mostra erro e busca sozinha quando a rede volta", async () => {
  load.mockRejectedValueOnce(new Error("rede")).mockResolvedValue("mensagens");
  onlineManager.setOnline(false);
  render(<Providers session={null}><Screen /></Providers>);
  await screen.findByText("erro");
  act(() => onlineManager.setOnline(true));
  await screen.findByText("mensagens");
});
