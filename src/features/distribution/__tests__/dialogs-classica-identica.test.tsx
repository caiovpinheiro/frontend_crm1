/** @vitest-environment jsdom */
/**
 * Editar pessoa e Redistribuir fila com a D4 DESLIGADA: o HTML é o de antes de a D4 ganhar
 * ramo próprio (fotografia gravada com o código do commit 6876bc97), e os dois ramos
 * mandam o mesmo corpo. Não regravar a fotografia por causa de mudança na D4.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DistributionResponsibleDto } from "../types";

const h = vi.hoisted(() => ({ d4: false, update: vi.fn(), redis: vi.fn(), toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({
  useDepartments: () => ({ data: [{ id: "d1", name: "Comercial" }, { id: "d2", name: "Suporte" }] }),
}));
vi.mock("../hooks", () => ({
  useUpdateResponsible: () => ({ mutate: h.update, isPending: false }),
  useRedistributeResponsible: () => ({ mutate: h.redis, isPending: false }),
}));

import { EditResponsibleDialog } from "../edit-responsible-dialog";
import { RedistributeDialog } from "../redistribute-dialog";

const person = (over: Partial<DistributionResponsibleDto> = {}) =>
  ({
    userId: "u1", name: "Ana Souza", email: "ana@x.com", role: "MEMBER", participates: true, queueLimit: 10, volume: 2, type: "vendas",
    paused: false, preLunchStopMinutes: 30, lastExecutionAt: null, status: "ONLINE", hasSchedule: true,
    schedule: { startTime: "08:00", lunchStart: "12:00", lunchEnd: "13:00", endTime: "18:00", timezone: "America/Sao_Paulo", weekdays: [1, 2, 3], saturdayEnabled: true, saturdayStart: "08:00", saturdayEnd: "12:00" },
    queueCount: 4, eligible: true, blockedReasons: [], departments: [{ id: "d1", name: "Comercial", weight: 3 }], systemOnline: true,
    ...over,
  }) as DistributionResponsibleDto;
const people = [
  person({ userId: "u2", name: "Bruno Lima" }),
  person({ userId: "u3", name: "Carla Dias", eligible: false, blockedReasons: ["ON_PAUSE"], paused: true, status: "AWAY" }),
  person({ userId: "u4", name: null, eligible: false, status: "OFFLINE" }),
];

const submit = () => fireEvent.submit(document.querySelector("form")!);
const edit = (over: Partial<DistributionResponsibleDto> = {}) => render(<EditResponsibleDialog responsible={person(over)} onClose={() => {}} />);
const redis = (n = 4, candidates = people) => render(<RedistributeDialog source={person({ queueCount: n })} candidates={candidates} onClose={() => {}} />);
/** Página inteira, uma marca por linha para a diferença aparecer. */
const html = () => document.body.innerHTML.replace(/></g, ">\n<");
const pick = (re: RegExp) => fireEvent.click(screen.getByLabelText(re));

beforeEach(() => {
  h.d4 = false;
  vi.clearAllMocks();
  // Só a D4 usa `<dialog>` (abre no quadro seguinte: aqui, na hora).
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => (cb(0), 0));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("clássica: mesmo HTML do código original", () => {
  it("Editar: pessoa completa", () => {
    edit();
    expect(html()).toMatchSnapshot();
  });
  it("Editar: fora da distribuição, em pausa, sem horário, sem departamento e sem nome", () => {
    edit({ participates: false, paused: true, hasSchedule: false, schedule: null, departments: [], type: null, name: null });
    expect(html()).toMatchSnapshot();
  });
  it("Editar: depois de mexer nas chaves e nos departamentos", () => {
    edit();
    for (const s of screen.getAllByRole("switch")) fireEvent.click(s);
    fireEvent.click(screen.getByRole("button", { name: "Suporte" }));
    expect(html()).toMatchSnapshot();
  });
  it("Redistribuir: ao abrir", () => {
    redis();
    expect(html()).toMatchSnapshot();
  });
  it("Redistribuir: ninguém online e fila vazia", () => {
    redis(0, people.slice(1));
    expect(html()).toMatchSnapshot();
  });
  it("Redistribuir: escolhendo pessoas", () => {
    redis();
    pick(/^Escolher consultor/);
    pick(/Bruno Lima/);
    expect(html()).toMatchSnapshot();
    fireEvent.change(screen.getByPlaceholderText("Buscar consultor…"), { target: { value: "zzz" } });
    expect(html()).toMatchSnapshot();
  });
  it("Redistribuir: avisos depois do envio", () => {
    redis();
    submit();
    const { onSuccess } = h.redis.mock.calls[0]![1];
    for (const result of [
      { moved: 0, skipped: 0, total: 0, recipients: [] },
      { moved: 0, skipped: 2, total: 2, recipients: [] },
      { moved: 3, skipped: 0, total: 3, recipients: [{ userId: "u2", name: "Bruno Lima", received: 3 }] },
    ])
      onSuccess({ result });
    expect({ message: h.toast.message.mock.calls, success: h.toast.success.mock.calls }).toMatchSnapshot();
  });
});

describe("os dois ramos mandam o mesmo corpo", () => {
  const both = (spy: typeof h.update, run: (d4: boolean) => void) => {
    const [classic, d4] = [false, true].map((on) => {
      h.d4 = on;
      run(on);
      submit();
      expect(spy).toHaveBeenCalledTimes(1);
      const body = spy.mock.calls[0]![0];
      cleanup();
      spy.mockClear();
      return body;
    });
    expect(d4).toEqual(classic);
    return classic;
  };

  it("Editar: sem mexer, sem horário, e com todos os campos trocados", () => {
    both(h.update, () => edit());
    both(h.update, () => edit({ hasSchedule: false, schedule: null, departments: [], type: null }));
    const LABELS = ["Início", "Fim", "Almoço começa", "Almoço termina", "Parar de receber antes do almoço e do fim (minutos)", "Sábado, início", "Sábado, fim", "Limite de fila", "Peso no rodízio", "Perfil (opcional)"];
    const VALUES = ["09:00", "17:00", "11:00", "12:30", "15", "10:00", "11:00", "7", "5", "suporte"];
    const body = both(h.update, (d4) => {
      edit();
      // Na clássica os campos não têm todos rótulo próprio: vale a ordem na janela.
      const inputs = d4 ? LABELS.map((l) => screen.getByLabelText(l)) : [...document.querySelectorAll("form input")].slice(0, 10);
      inputs.forEach((el, i) => fireEvent.change(el, { target: { value: VALUES[i] } }));
      fireEvent.click(screen.getAllByRole("switch")[0]!);
      fireEvent.click(screen.getAllByRole("switch")[1]!);
      fireEvent.click(d4 ? screen.getByLabelText("Suporte") : screen.getByRole("button", { name: "Suporte" }));
      fireEvent.change(screen.getByLabelText("Peso em Suporte"), { target: { value: "4" } });
    });
    expect(body).toMatchObject({ userId: "u1", input: { participates: false, paused: true, queueLimit: 7, volume: 5, type: "suporte", preLunchStopMinutes: 15, departmentWeights: { d1: 3, d2: 4 } } });
    expect(body.input.schedule).toMatchObject({ startTime: "09:00", lunchStart: "11:00", lunchEnd: "12:30", endTime: "17:00", saturdayStart: "10:00", saturdayEnd: "11:00" });
  });

  it("Redistribuir: os três destinos e as três filas", () => {
    const SCOPE = { all: [/^Fila completa/, null], entrada: [/^Entrada/, /ainda não foram respondidas/], aguardando: [/^Aguardando/, /^Só as que aguardam resposta/] } as const;
    const MODE = { equal: [/^Distribuir por igual/, null], specific: [/^Escolher consultor/, /^Para pessoas que eu escolher/], to_pending: [/^Enviar para Fila/, /^Devolver para a fila de espera/] } as const;
    for (const s of Object.keys(SCOPE) as (keyof typeof SCOPE)[])
      for (const m of Object.keys(MODE) as (keyof typeof MODE)[]) {
        const body = both(h.redis, (d4) => {
          redis();
          for (const [classic, neu] of [SCOPE[s], MODE[m]]) {
            const re = d4 ? neu : classic;
            if (re) pick(re);
          }
          if (m === "specific") pick(/Bruno Lima/);
        });
        expect(body).toEqual({ userId: "u1", input: { mode: m, queueScope: s, ...(m === "specific" ? { recipientUserIds: ["u2"] } : {}) } });
      }
  });
});
