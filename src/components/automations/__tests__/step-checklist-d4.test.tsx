/** @vitest-environment jsdom */
/** Estágios e canais da automação na lista da D4: o valor gravado ao marcar, desmarcar, limpar e buscar. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { ActiveChannelMultiSelect } from "../step-channel-picker";
import { TriggerConfigFields } from "../trigger-config-fields";

const FUNIS = [{ id: "p1", name: "Vendas", stages: [
  { id: "s1", name: "Novo" }, { id: "s2", name: "Proposta" }, { id: "s3", name: "Ganho" }, { id: "s4", name: "Triagem" },
] }];
const CANAIS = ["c1", "c2", "c3"].map((id) => ({ id, name: `Canal ${id}`, provider: "META_CLOUD_API", status: "CONNECTED", type: "WHATSAPP" }));

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (u: RequestInfo | URL) =>
    new Response(JSON.stringify(/pipelines/.test(String(u)) ? FUNIS : /channels/.test(String(u)) ? { channels: CANAIS } : []), { status: 200 })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const mostrar = (ui: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

describe("Estágios do gatilho", () => {
  const gravado = vi.fn();
  function Gatilho() {
    const [value, setValue] = React.useState<Record<string, unknown>>({ toStageIds: ["s1", "s2", "s3"] });
    return <TriggerConfigFields triggerType="stage_changed" value={value} onChange={(v) => { gravado(v); setValue(v as Record<string, unknown>); }} />;
  }
  const abrir = async () => {
    gravado.mockClear();
    mostrar(<Gatilho />);
    fireEvent.click(await screen.findByText("3 estágios selecionados"));
  };
  const ultimo = () => gravado.mock.calls.at(-1)![0].toStageIds ?? [];

  it("Limpar com 3 estágios grava nenhum", async () => {
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(ultimo()).toEqual([]);
  });

  it("marcar, desmarcar e buscar", async () => {
    await abrir();
    fireEvent.click(screen.getByRole("option", { name: /Triagem/ }));
    expect(ultimo()).toEqual(["s1", "s2", "s3", "s4"]);
    fireEvent.click(screen.getByRole("option", { name: /Proposta/ }));
    expect(ultimo()).toEqual(["s1", "s3", "s4"]);
    fireEvent.change(screen.getByPlaceholderText("Buscar estágio…"), { target: { value: "tri" } });
    expect(screen.getAllByRole("option")).toHaveLength(1);
  });
});

describe("Canais do passo", () => {
  const abrir = async (scope: "all" | "selected", values: string[]) => {
    const onChange = vi.fn();
    mostrar(<ActiveChannelMultiSelect id="canais" scope={scope} values={values} onChange={onChange} />);
    fireEvent.click(await screen.findByRole("button", { name: /Canais: (?!Carregando)/ }));
    await screen.findByRole("option", { name: /Canal c3/ });
    return onChange;
  };

  it("Limpar com todos marcados grava nenhum canal", async () => {
    const onChange = await abrir("all", []);
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(onChange.mock.calls).toEqual([["selected", []]]);
  });

  it("tirar um de todos grava os outros; completar volta a ser todos", async () => {
    const tirar = await abrir("all", []);
    fireEvent.click(screen.getByRole("option", { name: /Canal c2/ }));
    expect(tirar.mock.calls).toEqual([["selected", ["c1", "c3"]]]);
    cleanup();
    const por = await abrir("selected", ["c1", "c3"]);
    fireEvent.click(screen.getByRole("option", { name: /Canal c2/ }));
    expect(por.mock.calls).toEqual([["all", []]]);
  });
});
