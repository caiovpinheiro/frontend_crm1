import { describe, expect, it } from "vitest";

import { buildPublishDiff, focusTextChange } from "../publish-diff";

const catalogs = {
  messageTemplates: [
    { id: "m1", name: "Boas-vindas" },
    { id: "m2", name: "Segunda via" },
  ],
  departments: [{ id: "d1", name: "Suporte" }],
};

describe("buildPublishDiff", () => {
  it("mostra de → para com os rótulos da tela", () => {
    const before = {
      responseLength: "medium",
      emojis: "none",
      allowedMessageModelIds: ["m1"],
      media: { audio: { action: "handoff" }, image: { action: "handoff" } },
    };
    const after = {
      responseLength: "short",
      emojis: "light",
      allowedMessageModelIds: ["m2"],
      media: { audio: { action: "transcribe" }, image: { action: "handoff" } },
    };
    const out = buildPublishDiff(before, after, catalogs);
    const quem = out.find((s) => s.section === "Quem é o agente")!;
    expect(quem.lines).toContainEqual({ label: "Tamanho das respostas", from: "Médias", to: "Curtas" });
    expect(quem.lines).toContainEqual({ label: "Emojis", from: "Nenhum", to: "Poucos" });
    const sabe = out.find((s) => s.section === "O que ele sabe")!;
    expect(sabe.lines).toContainEqual({ label: "Mensagens prontas", added: ["Segunda via"], removed: ["Boas-vindas"] });
    const comeco = out.find((s) => s.section === "Começo e fim da conversa")!;
    expect(comeco.lines).toEqual([{ label: "Áudio", from: "Passar para a equipe", to: "Transcrever e continuar" }]);
  });

  it("assunto alterado mostra o que mudou dentro dele", () => {
    const t = { id: "t1", name: "Financeiro", when: ["fatura"], handoffDestination: undefined };
    const out = buildPublishDiff(
      { themes: [t] },
      { themes: [{ ...t, when: ["fatura", "pix"], handoffDestination: { type: "department", id: "d1" } }, { id: "t2", name: "Novo" }] },
      catalogs,
    );
    const g = out[0].groups[0];
    expect(g.added).toEqual(["Novo"]);
    expect(g.changed[0].name).toBe("Financeiro");
    expect(g.changed[0].lines).toContainEqual({ label: "Palavras de reconhecimento", added: ["pix"], removed: [] });
    expect(g.changed[0].lines).toContainEqual({ label: "Se transferir", from: "Destino padrão", to: "Departamento: Suporte" });
  });

  it("sem mudanças, sem linhas", () => {
    expect(buildPublishDiff({ a: 1, emojis: "none" }, { emojis: "none", a: 1 }, catalogs)).toEqual([]);
  });
});

describe("focusTextChange", () => {
  it("mostra só o trecho alterado de um texto longo", () => {
    const base = "Você é cordial e objetivo. ".repeat(10);
    const r = focusTextChange(`${base}Nunca prometa prazo.${base}`, `${base}Nunca prometa prazo nem valor.${base}`);
    expect(r.from).toContain("prazo.");
    expect(r.to).toContain("prazo nem valor.");
    expect(r.from.length).toBeLessThan(200);
  });
});

describe("buildPublishDiff — resumo do atendimento", () => {
  it("ligar o resumo e mudar o nível aparecem com os rótulos da tela", () => {
    const before = { closure: { summary: { enabled: false, verbosity: "standard", everyTurn: false } } };
    const after = { closure: { summary: { enabled: true, verbosity: "detailed", everyTurn: false } } };
    const out = buildPublishDiff(before, after, catalogs);
    const comeco = out.find((s) => s.section === "Começo e fim da conversa")!;
    expect(comeco.lines).toContainEqual({ label: "Resumir o atendimento", from: "Não", to: "Sim" });
    expect(comeco.lines).toContainEqual({ label: "Nível de detalhe do resumo", from: "Padrão", to: "Detalhado" });
  });
});

describe("buildPublishDiff — distribuição no departamento", () => {
  it("modo e 'o que transferir' aparecem com os rótulos da tela, e o campo ausente (padrão) aparece como não definido", () => {
    const before = { handoff: { defaultDestination: { type: "department", id: "d1" } } };
    const after = { handoff: { defaultDestination: { type: "department", id: "d1" }, departmentDistribution: "department", transferScope: "conversation_only" } };
    const out = buildPublishDiff(before, after, catalogs);
    const transf = out.find((s) => s.section === "Quando chama a equipe")!;
    expect(transf.lines).toContainEqual({ label: "Distribuição no departamento", from: "(não definido)", to: "Do departamento" });
    expect(transf.lines).toContainEqual({ label: "O que a transferência leva", from: "(não definido)", to: "Só a conversa" });
  });
});
