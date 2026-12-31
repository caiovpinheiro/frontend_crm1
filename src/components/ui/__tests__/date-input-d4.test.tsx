/** @vitest-environment jsdom */
/** Campo de data e hora da nova interface: a metade já escolhida não passa de um registro para outro. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/features/email-v2/api/rules", () => ({ listEmailRules: vi.fn(async () => []) }));
const salvar = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("@/features/email-v2/api/accounts", () => ({ updateEmailAccountOoo: salvar }));

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DateInput } from "@/components/ui/date-input";
import { EmailRulesModal } from "@/features/email-v2/components/email-rules-modal";
import { escolherData } from "@/test-utils/escolher-data";

afterEach(cleanup);
const hora = (n = 0) => document.querySelectorAll<HTMLInputElement>('input[type="time"]')[n];

describe("DateInput: valor trocado por fora", () => {
  const enviado = vi.fn();
  function Campo({ inicial = "" }: { inicial?: string }) {
    const [v, setV] = React.useState(inicial);
    return (
      <>
        <DateInput type="datetime-local" aria-label="Quando" value={v} onChange={(e) => { enviado(e.target.value); setV(e.target.value); }} />
        <button type="button" onClick={() => setV("")}>Esvaziar</button>
        <button type="button" onClick={() => setV("2027-03-05T09:00")}>Outro</button>
      </>
    );
  }
  const quando = () => screen.getByLabelText("Quando");

  it.each(["", "2027-02-10T14:35"])("esvaziado por fora (começando em '%s'), dia e hora somem e a hora nova não ressuscita o dia", (inicial) => {
    render(<Campo inicial={inicial} />);
    if (!inicial) escolherData(quando(), "2027-02-10T14:35");
    else fireEvent.change(hora(), { target: { value: "15:00" } });
    fireEvent.click(screen.getByText("Outro"));
    expect(quando().textContent).toBe("05/03/2027");
    fireEvent.click(screen.getByText("Esvaziar"));
    expect([quando().textContent, hora().value]).toEqual(["Selecionar data", ""]);
    enviado.mockClear();
    fireEvent.change(hora(), { target: { value: "08:00" } });
    expect(enviado).not.toHaveBeenCalled();
  });

  it("apagar só a hora esvazia o valor, mas o dia fica na tela", () => {
    render(<Campo inicial="2027-02-10T14:35" />);
    fireEvent.change(hora(), { target: { value: "" } });
    expect(enviado).toHaveBeenLastCalledWith("");
    expect(quando().textContent).toBe("10/02/2027");
    fireEvent.change(hora(), { target: { value: "16:00" } });
    expect(enviado).toHaveBeenLastCalledWith("2027-02-10T16:00");
  });
});

describe("Digitar a data", () => {
  const enviado = vi.fn();
  function Dia({ min, max }: { min?: string; max?: string }) {
    const [v, setV] = React.useState("");
    return <DateInput type="date" aria-label="Nascimento" min={min} max={max} value={v} onChange={(e) => { enviado(e.target.value); setV(e.target.value); }} />;
  }
  const abrir = (limites = {}) => {
    enviado.mockClear();
    render(<Dia {...limites} />);
    fireEvent.click(screen.getByLabelText("Nascimento"));
    return screen.getByPlaceholderText("dd/mm/aaaa") as HTMLInputElement;
  };
  const digitar = (campo: HTMLInputElement, tudo: string) => {
    for (const n of tudo) fireEvent.change(campo, { target: { value: campo.value + n } });
  };

  it("17/03/1985 número a número grava uma vez, com o mesmo texto do campo nativo; Enter fecha", () => {
    const campo = abrir();
    digitar(campo, "17031985");
    expect(campo.value).toBe("17/03/1985");
    expect(enviado.mock.calls).toEqual([["1985-03-17"]]);
    expect(document.querySelector('[data-iso="1985-03-17"]')).toBeTruthy();
    fireEvent.keyDown(screen.getByPlaceholderText("dd/mm/aaaa"), { key: "Enter" });
    expect(screen.queryByPlaceholderText("dd/mm/aaaa")).toBeNull();
    expect(screen.getByLabelText("Nascimento").textContent).toBe("17/03/1985");
    expect(enviado).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["31022026", {}, /formato dia\/mês\/ano/],
    ["17031985", { min: "2026-01-01" }, /a partir de 01\/01\/2026/],
    ["1703", {}, /formato dia\/mês\/ano/],
  ])("%s não grava e diz o porquê", (texto, limites, aviso) => {
    const campo = abrir(limites);
    digitar(campo, texto);
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(enviado).not.toHaveBeenCalled();
    expect(screen.getByText(aviso)).toBeTruthy();
    expect(campo.value).toBe(texto.replace(/^(..)(..)(.*)$/, (_, d, m, a) => (a ? `${d}/${m}/${a}` : `${d}/${m}`)));
  });
});

it("E-mail, fora do escritório: trocar de conta não leva a data da outra", async () => {
  const conta = (id: string, ini: string | null) => ({ id, email: `${id}@a.com`, oooEnabled: true, oooMessage: "x", oooStartsAt: ini, oooEndsAt: null });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EmailRulesModal open onOpenChange={() => {}} customFolders={[]} accounts={[conta("ana", new Date(2027, 1, 10, 9).toISOString()), conta("bia", null)] as never} />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Fora do escritório", hidden: true }));
  const inicio = () => screen.getByLabelText(/^Início/);
  const fim = () => screen.getByLabelText(/^Fim/);
  expect(inicio().textContent).toBe("10/02/2027");
  fireEvent.change(hora(), { target: { value: "10:00" } });
  escolherData(fim(), "2027-02-12"); // só o dia: fica pela metade
  fireEvent.click(screen.getByLabelText("Conta"));
  fireEvent.click(screen.getByRole("option", { name: /bia@a.com/, hidden: true }));
  expect([inicio().textContent, hora().value, fim().textContent]).toEqual(["Selecionar data", "", "Selecionar data"]);
  fireEvent.change(hora(), { target: { value: "08:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar ausência", hidden: true }));
  await vi.waitFor(() => expect(salvar).toHaveBeenCalled());
  expect((salvar.mock.calls as unknown[][])[0]).toMatchObject(["bia", { oooStartsAt: null, oooEndsAt: null }]);
});
