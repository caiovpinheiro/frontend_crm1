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

describe("buildPublishDiff — dono por destino", () => {
  const cat = {
    departments: [{ id: "d1", name: "Suporte" }],
    users: [{ id: "u1", name: "Ana" }],
    aiAgents: [{ id: "a1", name: "Outro" }],
  };
  const dest = { type: "department", id: "d1" };

  it("destino padrão: mostra cada valor com o rótulo, e take_over é destacado", () => {
    const rows = [
      ["follow_department", "Departamento: Suporte · dono: seguir o departamento"],
      ["conversation_only", "Departamento: Suporte · dono: só atender"],
      ["take_over", "Departamento: Suporte · dono: assumir tudo (pode trocar um dono humano)"],
      ["take_over_unless_human", "Departamento: Suporte · dono: assumir só se não houver dono humano"],
    ] as const;
    for (const [mode, text] of rows) {
      const out = buildPublishDiff({ handoff: { defaultDestination: dest } }, { handoff: { defaultDestination: { ...dest, ownership: mode } } }, cat);
      const line = out.find((s) => s.section === "Quando chama a equipe")!.lines[0];
      expect(line).toMatchObject({ label: "Destino padrão", from: "Departamento: Suporte", to: text });
      expect(!!line.warn).toBe(mode === "take_over");
    }
  });

  it("ausente nos dois lados não aparece, e voltar ao padrão aparece como mudança", () => {
    expect(buildPublishDiff({ handoff: { defaultDestination: dest } }, { handoff: { defaultDestination: { ...dest } } }, cat)).toEqual([]);
    const out = buildPublishDiff({ handoff: { defaultDestination: { ...dest, ownership: "take_over" } } }, { handoff: { defaultDestination: dest } }, cat);
    const line = out[0].lines[0];
    expect(line.to).toBe("Departamento: Suporte");
    expect(line.warn).toBeUndefined();
  });

  it("assunto e atalho: aparece o dono, com destaque no take_over (inclusive item novo)", () => {
    const t = { id: "t1", name: "Cobrança" };
    const out = buildPublishDiff(
      { themes: [t], rules: [] },
      {
        themes: [{ ...t, handoffDestination: { type: "user", id: "u1", ownership: "take_over" } }],
        rules: [{ id: "r1", name: "Atalho", actions: [{ type: "handoff", destination: { type: "ai_agent", id: "a1", ownership: "take_over" } }] }],
      },
      cat,
    );
    const cuida = out.find((s) => s.section === "Do que ele cuida")!;
    const themes = cuida.groups.find((g) => g.label === "Assuntos")!;
    expect(themes.changed[0].lines[0]).toMatchObject({ label: "Se transferir", to: "Uma pessoa: Ana · dono: assumir tudo (pode trocar um dono humano)", warn: true });
    const rules = cuida.groups.find((g) => g.label === "Atalhos automáticos")!;
    expect(rules.warnAdded).toEqual(["Atalho"]);
  });

  it("ação de atalho alterada mostra o dono no item da lista", () => {
    const before = { id: "r1", name: "Atalho", actions: [{ type: "handoff", destination: dest }] };
    const after = { id: "r1", name: "Atalho", actions: [{ type: "handoff", destination: { ...dest, ownership: "conversation_only" } }] };
    const out = buildPublishDiff({ rules: [before] }, { rules: [after] }, cat);
    const line = out[0].groups[0].changed[0].lines[0];
    expect(line.added).toEqual(["passar para a equipe (Departamento: Suporte · dono: só atender)"]);
  });
});

describe("buildPublishDiff — previsão de espera", () => {
  it("modo, ação e tabulação aparecem com os rótulos da tela", () => {
    const before = { handoff: { defaultDestination: { type: "department", id: "d1" } } };
    const after = {
      handoff: {
        defaultDestination: { type: "department", id: "d1" },
        waitEstimate: { mode: "above_threshold", thresholdMinutes: 15, laterAction: "close", laterTabulationId: "t1", waitLabel: "Aguardo" },
      },
    };
    const out = buildPublishDiff(before, after, { ...catalogs, tabulations: [{ id: "t1", name: "Sem retorno" }] });
    const transf = out.find((s) => s.section === "Quando chama a equipe")!;
    expect(transf.lines).toContainEqual({ label: "Previsão de espera", from: "(não definido)", to: "Só acima do limite" });
    expect(transf.lines).toContainEqual({ label: "Previsão: avisar acima de (min)", from: "(não definido)", to: "15" });
    expect(transf.lines).toContainEqual({ label: "Previsão: ao escolher chamar depois", from: "(não definido)", to: "Encerrar o atendimento" });
    expect(transf.lines).toContainEqual({ label: "Previsão: tabulação ao encerrar", from: "(não definido)", to: "Sem retorno" });
    expect(transf.lines).toContainEqual({ label: "Previsão: botão de aguardar", from: "(não definido)", to: "“Aguardo”" });
  });

  it("desligar (mode off) mostra a mudança de valor; sem mudança, nada", () => {
    const wait = (mode: string) => ({ handoff: { defaultDestination: { type: "department", id: "d1" }, waitEstimate: { mode } } });
    const out = buildPublishDiff(wait("always"), wait("off"), catalogs);
    expect(out.find((s) => s.section === "Quando chama a equipe")!.lines).toContainEqual({ label: "Previsão de espera", from: "Sempre", to: "Desligada" });
    expect(buildPublishDiff(wait("off"), wait("off"), catalogs)).toEqual([]);
  });
});
