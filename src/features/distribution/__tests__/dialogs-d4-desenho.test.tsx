/** @vitest-environment jsdom */
/** Editar e Redistribuir na D4: desenho do protótipo, e o MESMO envio da interface clássica. */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DistributionResponsibleDto } from "../types";

const h = vi.hoisted(() => ({ d4: true, update: vi.fn(), redis: vi.fn(), toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));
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
    userId: "u1",
    name: "Ana Souza",
    email: "ana@x.com",
    role: "MEMBER",
    participates: true,
    queueLimit: 10,
    volume: 2,
    type: "vendas",
    paused: false,
    preLunchStopMinutes: 30,
    lastExecutionAt: null,
    status: "ONLINE",
    hasSchedule: true,
    schedule: { startTime: "08:00", lunchStart: "12:00", lunchEnd: "13:00", endTime: "18:00", timezone: "America/Sao_Paulo", weekdays: [1, 2, 3], saturdayEnabled: true, saturdayStart: "08:00", saturdayEnd: "12:00" },
    queueCount: 4,
    eligible: true,
    blockedReasons: [],
    departments: [{ id: "d1", name: "Comercial", weight: 3 }],
    systemOnline: true,
    ...over,
  }) as DistributionResponsibleDto;

const submit = () => fireEvent.submit(document.querySelector("form")!);

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  // A janela abre no quadro seguinte: aqui, na hora.
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => (cb(0), 0));
  h.d4 = true;
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Editar pessoa", () => {
  it("mostra a pessoa e a situação; sem permissão nem valor, tudo é leitura e sem selo", () => {
    render(<EditResponsibleDialog responsible={person()} onClose={() => {}} />);
    const dlg = screen.getByRole("dialog", { name: "Distribuição de Ana" });
    expect(within(dlg).getByText("Ana Souza")).toBeTruthy();
    expect(within(dlg).getByText("Elegível")).toBeTruthy();
    expect(within(dlg).getByText("Está com o CRM aberto agora.")).toBeTruthy();
    expect(within(dlg).queryByText("Dado pendente")).toBeNull();
    expect(within(dlg).getByLabelText(/^Presença/).textContent).toContain("Online");
    expect(within(dlg).getByLabelText(/^Cotas por leads/).textContent).toContain("—");
    expect(within(dlg).queryByRole("switch", { name: "Aparece na lista de cobertura" })).toBeNull();
    expect(within(dlg).queryByRole("button", { name: /^Alterar em Equipe/ })).toBeNull();
    expect((within(dlg).getByLabelText(/^Presença/) as HTMLButtonElement).disabled).toBe(true);
    expect((within(dlg).getByLabelText(/^Cotas por leads/) as HTMLButtonElement).disabled).toBe(true);
    expect((within(dlg).getByLabelText("Seg") as HTMLInputElement).disabled).toBe(true);
    expect((within(dlg).getByLabelText("Qui") as HTMLInputElement).checked).toBe(false);
    expect(dlg.textContent).not.toMatch(/Default|round-robin|\(s\)|\(es\)/);
  });

  it("grava o mesmo corpo da interface clássica", () => {
    const classic = () => {
      h.d4 = false;
      render(<EditResponsibleDialog responsible={person()} onClose={() => {}} />);
      submit();
      const body = h.update.mock.calls[0]![0];
      cleanup();
      h.update.mockClear();
      return body;
    };
    const body = classic();
    h.d4 = true;
    render(<EditResponsibleDialog responsible={person()} onClose={() => {}} />);
    submit();
    expect(h.update.mock.calls[0]![0]).toEqual(body);
  });

  it("cada campo da janela vai para o envio", () => {
    render(<EditResponsibleDialog responsible={person()} onClose={() => {}} />);
    const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fireEvent.click(screen.getByRole("switch", { name: "Participa da distribuição" }));
    fireEvent.click(screen.getByRole("switch", { name: "Em pausa" }));
    type("Limite de fila", "7");
    type("Perfil (opcional)", "suporte");
    type("Peso no rodízio", "5");
    type("Início", "09:00");
    type("Almoço começa", "11:00");
    type("Almoço termina", "12:00");
    type("Fim", "17:00");
    type("Sábado, início", "10:00");
    type("Sábado, fim", "11:00");
    type("Parar de receber antes do almoço e do fim (minutos)", "15");
    fireEvent.click(screen.getByLabelText("Suporte"));
    type("Peso em Suporte", "4");
    submit();
    expect(h.update.mock.calls[0]![0]).toEqual({
      userId: "u1",
      input: {
        participates: false,
        paused: true,
        queueLimit: 7,
        volume: 5,
        type: "suporte",
        departmentIds: ["d1", "d2"],
        departmentWeights: { d1: 3, d2: 4 },
        preLunchStopMinutes: 15,
        schedule: { startTime: "09:00", lunchStart: "11:00", lunchEnd: "12:00", endTime: "17:00", timezone: "America/Sao_Paulo", weekdays: [1, 2, 3], saturdayEnabled: true, saturdayStart: "10:00", saturdayEnd: "11:00" },
      },
    });
  });
});

describe("Editar pessoa: dias e lista de cobertura", () => {
  const sent = () => h.update.mock.calls.at(-1)![0].input;
  const open = (over: Partial<DistributionResponsibleDto> = {}, props = {}) =>
    render(<EditResponsibleDialog responsible={person({ visibleInCoverage: true, ...over })} onClose={() => {}} canEditCoverage {...props} />);
  const base = {
    participates: true,
    paused: false,
    queueLimit: 10,
    volume: 2,
    type: "vendas",
    departmentIds: ["d1"],
    departmentWeights: { d1: 3 },
    preLunchStopMinutes: 30,
    schedule: { startTime: "08:00", lunchStart: "12:00", lunchEnd: "13:00", endTime: "18:00", timezone: "America/Sao_Paulo", weekdays: [1, 2, 3], saturdayEnabled: true, saturdayStart: "08:00", saturdayEnd: "12:00" },
  };
  const coverage = () => screen.queryByRole("switch", { name: "Aparece na lista de cobertura" });
  const day = (n: string) => screen.getByLabelText(n) as HTMLInputElement;

  it("salvar sem mexer em nada envia exatamente o corpo de sempre", () => {
    open();
    submit();
    expect(sent()).toStrictEqual(base);
  });

  it("mudar só um dia muda só weekdays", () => {
    open();
    fireEvent.click(day("Sex"));
    submit();
    expect(sent()).toStrictEqual({ ...base, schedule: { ...base.schedule, weekdays: [1, 2, 3, 5] } });
  });

  it("mudar só a chave muda só visibleInCoverage; voltar atrás não envia nada a mais", () => {
    open();
    fireEvent.click(coverage()!);
    submit();
    expect(sent()).toStrictEqual({ ...base, visibleInCoverage: false });
    fireEvent.click(coverage()!);
    submit();
    expect(sent()).toStrictEqual(base);
  });

  it("sem o valor atual, somente leitura", () => {
    open({ visibleInCoverage: undefined, schedule: null });
    expect(coverage()).toBeNull();
    expect(day("Seg").disabled).toBe(true);
    fireEvent.click(day("Seg"));
    submit();
    expect("visibleInCoverage" in sent()).toBe(false);
    expect(sent().schedule.weekdays).toEqual([1, 2, 3, 4, 5]);
  });

  it("sem a permissão da janela do Expediente, somente leitura com o valor à vista", () => {
    open({ visibleInCoverage: false }, { canEditCoverage: false });
    expect(coverage()).toBeNull();
    expect(screen.getByText("Não")).toBeTruthy();
    expect(day("Seg").disabled).toBe(true);
  });

  it("o último dia marcado não sai, e domingo cadastrado aparece e é preservado", () => {
    open({ schedule: { ...base.schedule, weekdays: [0, 1] } });
    expect(day("Dom").checked).toBe(true);
    fireEvent.click(day("Seg"));
    expect(day("Dom").disabled).toBe(true);
    submit();
    expect(sent().schedule.weekdays).toEqual([0]);
  });

  it("sábado cadastrado: na lista é só leitura e acompanha a chave; salvar sem mexer envia o corpo de sempre", () => {
    const schedule = { ...base.schedule, weekdays: [1, 2, 6], saturdayEnabled: false };
    open({ schedule });
    const key = screen.getByRole("switch", { name: "Trabalha no sábado" });
    expect([day("Sáb").checked, day("Sáb").disabled]).toEqual([false, true]);
    submit();
    expect(sent()).toStrictEqual({ ...base, schedule });
    fireEvent.click(day("Sáb"));
    expect(key.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(key);
    expect([day("Sáb").checked, day("Sáb").disabled]).toEqual([true, true]);
    submit();
    expect(sent()).toStrictEqual({ ...base, schedule: { ...schedule, saturdayEnabled: true } });
    // "Sáb" não conta como o dia que sobra: o último dos outros fica preso.
    fireEvent.click(day("Seg"));
    expect(day("Ter").disabled).toBe(true);
  });

  it("sem mudança, os atalhos vão direto e não gravam", () => {
    const onGo = vi.fn();
    open({}, { onGo });
    fireEvent.click(screen.getByRole("button", { name: "Alterar em Equipe: presença" }));
    fireEvent.click(screen.getByRole("button", { name: "Alterar em Equipe: cotas por leads" }));
    fireEvent.click(screen.getByRole("button", { name: "Cobertura › Editar expediente" }));
    expect(onGo.mock.calls).toEqual([["smart"], ["leads"], ["cobertura"]]);
    expect(screen.queryByText("Descartar alterações?")).toBeNull();
    expect(h.update).not.toHaveBeenCalled();
  });

  it("com mudança não salva, o atalho pergunta; continuar mantém a janela e o que foi mexido", async () => {
    const onGo = vi.fn();
    const onClose = vi.fn();
    open({}, { onGo, onClose });
    fireEvent.click(day("Sex"));
    fireEvent.click(screen.getByRole("button", { name: "Cobertura › Editar expediente" }));
    expect(await screen.findByText("Descartar alterações?")).toBeTruthy();
    expect(onGo).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continuar editando", hidden: true }));
    await waitFor(() => expect(screen.queryByText("Descartar alterações?")).toBeNull());
    expect(onGo).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(day("Sex").checked).toBe(true);
    // Voltar ao valor de antes deixa de ser mudança.
    fireEvent.click(day("Sex"));
    fireEvent.click(screen.getByRole("button", { name: "Alterar em Equipe: presença" }));
    expect(onGo.mock.calls).toEqual([["smart"]]);
  });

  it("com mudança não salva, descartar segue o atalho sem gravar nem passar pelo fechar", async () => {
    const onGo = vi.fn();
    const onClose = vi.fn();
    open({}, { onGo, onClose });
    fireEvent.click(coverage()!);
    fireEvent.click(screen.getByRole("button", { name: "Alterar em Equipe: cotas por leads" }));
    fireEvent.click(await screen.findByRole("button", { name: "Descartar", hidden: true }));
    await waitFor(() => expect(onGo.mock.calls).toEqual([["leads"]]));
    expect(onClose).not.toHaveBeenCalled();
    expect(h.update).not.toHaveBeenCalled();
  });

  it("Cancelar não pergunta, mesmo com mudança (como na produção)", () => {
    const onClose = vi.fn();
    open({}, { onClose });
    fireEvent.click(day("Sex"));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Descartar alterações?")).toBeNull();
  });

  it("sem o atalho, a linha do fim de semana é só texto", () => {
    open();
    expect(screen.getByText(/^Sábado: use a opção abaixo/).textContent).toBe("Sábado: use a opção abaixo. Domingo: altere em Cobertura › Editar expediente");
    expect(screen.queryByRole("button", { name: /Cobertura/ })).toBeNull();
  });
});

describe("Redistribuir a fila", () => {
  const people = [person({ userId: "u2", name: "Bruno Lima" }), person({ userId: "u3", name: "Carla Dias", eligible: false, blockedReasons: ["ON_PAUSE"], paused: true })];
  const open = (n = 4) => render(<RedistributeDialog source={person({ queueCount: n })} candidates={people} onClose={() => {}} />);

  it("textos no plural certo, sem termo técnico", () => {
    open(1);
    const dlg = screen.getByRole("dialog", { name: "Redistribuir a fila de Ana" });
    expect(within(dlg).getByText("1 conversa está na fila de Ana Souza.")).toBeTruthy();
    expect(within(dlg).getByText("Só entre quem está online: 1 consultor agora.")).toBeTruthy();
    expect(dlg.textContent).not.toMatch(/round-robin|\(s\)|\(es\)|\(is\)/);
    cleanup();
    open(4);
    expect(screen.getByText("4 conversas estão na fila de Ana Souza.")).toBeTruthy();
  });

  it("abre dividindo a fila toda, como a clássica", () => {
    open();
    submit();
    expect(h.redis.mock.calls[0]![0]).toEqual({ userId: "u1", input: { mode: "equal", queueScope: "all" } });
  });

  it("escolher pessoas: só envia com alguém marcado, e envia os escolhidos", () => {
    open();
    fireEvent.click(screen.getByLabelText(/^Para pessoas que eu escolher/));
    fireEvent.click(screen.getByLabelText(/^Só as que aguardam resposta/));
    const go = screen.getByRole("button", { name: "Redistribuir" }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    submit();
    expect(h.redis).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText(/Bruno Lima/));
    expect(screen.getByText("1 pessoa escolhida")).toBeTruthy();
    submit();
    expect(h.redis.mock.calls[0]![0]).toEqual({ userId: "u1", input: { mode: "specific", queueScope: "aguardando", recipientUserIds: ["u2"] } });
  });

  it("fila de espera: mesmo envio e aviso no singular", () => {
    open();
    fireEvent.click(screen.getByLabelText(/^Devolver para a fila de espera/));
    fireEvent.click(screen.getByLabelText(/ainda não foram respondidas/));
    submit();
    const [body, opts] = h.redis.mock.calls[0]!;
    expect(body).toEqual({ userId: "u1", input: { mode: "to_pending", queueScope: "entrada" } });
    opts.onSuccess({ result: { moved: 1, skipped: 0, total: 1, recipients: [] } });
    expect(h.toast.success.mock.calls[0]![0]).toBe("1 conversa voltou para a fila de espera.");
  });
});
