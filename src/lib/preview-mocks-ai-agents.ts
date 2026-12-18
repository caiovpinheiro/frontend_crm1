/**
 * Dados de exemplo de Agentes de IA para a prévia (`preview-mocks.ts`).
 * Mesmo shape de `/api/ai-agents-v2*` do backend; pessoas e empresas fictícias.
 * As mudanças (ligar, criar, excluir, salvar rascunho) valem até recarregar.
 */

type MockRoute = {
  test: (u: URL, method: string) => boolean;
  handler: (url: URL, init?: RequestInit) => unknown;
};

type MockConfig = Record<string, unknown>;

const minutesAgo = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const named = (...items: [string, string][]) => items.map(([id, name]) => ({ id, name }));

function bodyOf(init?: RequestInit): Record<string, unknown> {
  try {
    return typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const row = (over: { id: string; name: string } & Record<string, unknown>) => ({
  userId: `u-${over.id}`,
  flow: "full",
  active: false,
  createdAt: "2026-05-01T12:00:00Z",
  updatedAt: minutesAgo(0),
  lastVersionNumber: 0,
  hasUnpublishedChanges: false,
  channelCount: 0,
  testPhoneCount: 0,
  autonomyMode: "suggest",
  themeCount: 0,
  conversationsToday: 0,
  handoffsToday: 0,
  model: "gpt-4.1-mini",
  inputTokensToday: 0,
  outputTokensToday: 0,
  costTodayUsd: 0,
  costPriceSource: "builtin",
  ...over,
});

/** Os quatro casos da lista: publicado, com alterações em fase de teste, desligado e nunca publicado. */
let agents = [
  row({ id: "ag-1", name: "Ana · Recepção", active: true, updatedAt: minutesAgo(120), lastVersionNumber: 7, channelCount: 1, autonomyMode: "auto", themeCount: 2, conversationsToday: 128, handoffsToday: 41, costTodayUsd: 1.84 }),
  row({ id: "ag-2", name: "Suporte técnico", active: true, updatedAt: minutesAgo(15), lastVersionNumber: 12, hasUnpublishedChanges: true, channelCount: 1, testPhoneCount: 2, themeCount: 1, conversationsToday: 6, handoffsToday: 2, costTodayUsd: 0.21 }),
  row({ id: "ag-3", name: "Vendedor B2B", updatedAt: "2026-05-05T12:00:00Z", lastVersionNumber: 3, autonomyMode: "auto", themeCount: 1 }),
  row({ id: "ag-4", name: "Pós-venda", updatedAt: minutesAgo(60 * 26) }),
];

const MODELS = [
  { id: "gpt-4.1-mini", name: "GPT-4.1 mini", label: "GPT-4.1 mini", provider: "openai", inputPrice: 0.4, outputPrice: 1.6, inputPer1M: 0.4, outputPer1M: 1.6, priceSource: "builtin" },
  { id: "gpt-4.1", name: "GPT-4.1", label: "GPT-4.1", provider: "openai", inputPrice: 2, outputPrice: 8 },
];

const theme = (id: string, name: string, keyword: string, example: string, instructions: string) => ({
  id,
  name,
  when: [keyword],
  examples: [example],
  instructions,
  enabled: true,
  allowedKnowledgeDocIds: [],
  allowedMessageModelIds: [],
  allowedTools: [],
});

const ANA_CONFIG: MockConfig = {
  tone: "Simpático e paciente. Explica com calma, em frases completas, e chama o cliente pelo nome no começo da conversa.",
  emojis: "light",
  channelIds: ["ch-1"],
  model: "gpt-4.1-mini",
  autonomyMode: "auto",
  globalRules: ["Nunca peça senha nem número de cartão."],
  allowedKnowledgeDocIds: ["kb-1", "kb-2"],
  themes: [
    theme("t-1", "Segunda via de boleto", "boleto", "preciso do boleto", "Confirme o CPF e envie o link."),
    theme("t-2", "Falar com vendas", "preço", "quanto custa?", "Passe para o time de vendas."),
  ],
  handoff: {
    defaultDestination: { type: "department", id: "dep-1" },
    message: "Vou te passar para a equipe.",
    humanRequestKeywords: ["humano", "pessoa"],
    leads: { enabled: true, roleIds: [], userIds: [] },
    waitEstimate: { mode: "above_threshold" },
  },
  replyEnding: {
    procedure: { enabled: true, phrases: ["Faz esses passos e me avisa se funcionou."], buttons: ["Funcionou", "Não funcionou"] },
    info: { enabled: true, phrases: ["Ficou alguma dúvida?"], buttons: [] },
  },
  contextFields: {
    contact: [
      { key: "name", label: "Nome", permissions: ["read", "cite"] },
      { key: "email", label: "E-mail", permissions: ["read", "write"], mask: "email" },
      { key: "cf-1", label: "Plano", permissions: ["read", "cite"] },
    ],
    deal: [{ key: "stage", label: "Etapa", permissions: ["read"] }],
  },
  variables: [
    { key: "NomeDaEmpresa", value: "Empresa Demo" },
    { key: "HorarioDeAtendimento", value: "Segunda a sexta, das 8h às 18h" },
  ],
  derivedFields: [
    {
      id: "df-1",
      label: "Login do portal",
      parts: [
        { kind: "field", entity: "contact", key: "email", take: "first", count: 5 },
        { kind: "text", text: "@demo" },
      ],
    },
  ],
  calendar: {
    events: [
      { id: "ev-a", start: "2026-01-05", title: "Início das vendas do ano" },
      { id: "ev-b", start: "2027-01-18", end: "2027-01-29", title: "Semana de renovação" },
      { id: "ev-c", start: "2027-02-15", title: "Feriado: sem atendimento" },
    ],
  },
  notices: [
    {
      id: "nt-1",
      title: "Sistema em manutenção",
      message: "O sistema está em manutenção até amanhã às 8h. Aguarde e tente de novo depois desse horário.",
      startsAt: "2026-01-10T08:00",
      endsAt: "2030-01-11T08:00",
      themeIds: ["t-1"],
      when: ["fora do ar"],
      holdTransfers: true,
    },
  ],
  allowedMessageModelIds: ["mm-1"],
  productPolicy: { enabled: true, allowedProductIds: [] },
  enabledTools: ["ask_with_options", "add_tag", "move_stage"],
  actionOptions: { tags: ["VIP"], stageIds: [] },
  rules: [
    {
      id: "rl-a",
      name: "Fora do horário",
      enabled: true,
      order: 0,
      conditions: [{ type: "out_of_hours", values: [] }],
      actions: [{ type: "send_message", message: "Nosso horário é de segunda a sexta, das 8h às 18h." }],
    },
    {
      id: "rl-b",
      name: "Quem já é VIP",
      enabled: false,
      order: 1,
      conditions: [{ type: "contact_tag", values: ["VIP"] }, { type: "keywords", values: ["atendente"] }],
      actions: [{ type: "handoff", destination: { type: "department", id: "dep-1" } }, { type: "add_tag", tag: "Retorno" }],
    },
  ],
  scope: { forbidden: [{ subject: "Negociação de dívida" }, { subject: "Assuntos jurídicos" }], message: "" },
  closure: {
    summary: { enabled: true },
    lossReasons: { enabled: true, reasonIds: [] },
    fieldUpdates: [{ entity: "contact", key: "email", value: "atendido" }],
    postCloseWindowHours: 24,
  },
  inactivity: {
    enabled: true,
    closeAfter: 60,
    followUps: [{ after: 10, mode: "fixed", message: "Oi! Ainda posso te ajudar?" }, { after: 30, mode: "generated" }],
    lostDeal: { enabled: true },
  },
  tabulation: { enabled: true, strategy: "ai" },
  sentiment: { enabled: true },
  scheduling: { enabled: true },
  autoSend: { sendWindow: [1, 2, 3, 4, 5].map((day) => ({ day, start: "08:00", end: "18:00" })), templates: [{ name: "retomada", language: "pt_BR" }], optOutTerms: ["sair"] },
  followUpSequences: [{ id: "fs-1", name: "Orçamento parado", enabled: true, dealStages: [], steps: [{ after: 60, mode: "fixed", message: "Conseguiu ver o orçamento?" }] }],
  businessHours: {
    enabled: true,
    timezone: "America/Sao_Paulo",
    weekdays: [
      { day: 1, start: "08:00", end: "12:00" },
      { day: 1, start: "13:00", end: "18:00" },
      ...[2, 3, 4, 5].map((day) => ({ day, start: "08:00", end: "18:00" })),
    ],
    holidaysClosed: true,
    closures: [{ id: "c-1", label: "Treinamento da equipe", startsAt: "2026-12-18T14:00", endsAt: "2026-12-18T17:00" }],
  },
  systemMessages: { humanRequestOffer: "Se precisar, eu chamo alguém da equipe." },
};

/** Rascunhos por agente; os que não têm configuração abrem com o padrão da tela. */
const configs = new Map<string, MockConfig>([["ag-1", ANA_CONFIG]]);

function detail(id: string) {
  const a = agents.find((x) => x.id === id) ?? agents[0];
  if (!a) return { message: "Agente não encontrado." };
  const config = { model: a.model, autonomyMode: a.autonomyMode, ...configs.get(a.id), name: a.name };
  return {
    id: a.id,
    name: a.name,
    active: a.active,
    config,
    publishedConfig: config,
    draftConfig: config,
    hasUnpublishedChanges: a.hasUnpublishedChanges,
    lastVersionNumber: a.lastVersionNumber,
    hasOwnOpenaiKey: true,
    openaiApiKeyHint: "demo",
    hasAnthropicKey: false,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    draftVersion: 1,
  };
}

const CATALOGS = {
  departments: named(["dep-1", "Atendimento"], ["dep-2", "Vendas"]),
  distributionRules: named(["dr-1", "Comercial"]),
  users: [{ id: "u-demo-agente-a", name: "Agente Demo A", type: "HUMAN" }],
  aiAgents: [],
  messageTemplates: named(["mm-1", "Segunda via"], ["mm-2", "Link de agendamento"], ["mm-3", "Dados para pagamento"]),
  messageFlows: named(["fl-1", "Qualificação"]),
  knowledgeDocs: named(["kb-1", "Perguntas frequentes"], ["kb-2", "Manual do usuário.pdf"]),
  channels: named(["ch-1", "WhatsApp oficial"]),
  pipelines: [{ id: "p-1", name: "Vendas", stages: [{ id: "st-1", name: "Novo" }, { id: "st-2", name: "Perdido", isLost: true }] }],
  tags: named(["tg-1", "VIP"], ["tg-2", "Retorno"], ["tg-3", "Suporte"]),
  tabulations: named(["tb-1", "Dúvida resolvida"]),
  contactCustomFields: named(["cf-1", "Plano"]),
  dealCustomFields: [],
  products: named(["pr-1", "Plano Pro"]),
  whatsappTemplates: named(["wt-1", "retomada"]),
  models: MODELS,
  contacts: [],
  roles: named(["rl-1", "Vendedor"]),
  departmentMembers: [{ departmentId: "dep-1", userId: "u-demo-agente-a" }],
  roleAssignments: [],
  lossReasons: named(["lr-1", "Preço"], ["lr-2", "Comprou no concorrente"]),
};

const doc = (id: string, title: string, over: Record<string, unknown> = {}) => ({
  id,
  title,
  source: "upload",
  sizeBytes: 120_000,
  status: "READY",
  chunkCount: 24,
  createdAt: "2026-05-10T10:00:00Z",
  ...over,
});

/** Materiais em cada estado: prontos, um sem uso, um em leitura e um que falhou. */
let docs = [
  doc("kb-1", "Perguntas frequentes", { sizeBytes: 18_400, chunkCount: 38 }),
  doc("kb-2", "Manual do usuário.pdf", { sizeBytes: 2_400_000, chunkCount: 112 }),
  doc("kb-3", "Política de cancelamento.docx", { sizeBytes: 64_000, chunkCount: 9 }),
  doc("kb-4", "Tabela de preços 2027.csv", { sizeBytes: 9_200, status: "INDEXING", chunkCount: 0 }),
  doc("kb-5", "Contrato antigo escaneado.pdf", { sizeBytes: 5_100_000, status: "FAILED", chunkCount: 0, errorMessage: "PDF escaneado (foto): o texto não pôde ser lido." }),
];
const DOC_TEXT = "A segunda via sai pelo CPF do titular. O link vale por 3 dias e pode ser pedido quantas vezes for preciso.";
const docPath = (tail = "") => new RegExp(`^/api/ai-agents/[^/]+/knowledge${tail}$`);
const docIdOf = (u: URL) => u.pathname.split("/")[5] ?? "";

/** "Aprender com conversas": uma busca terminada, com rascunho. */
const learnRun = {
  id: "lr-a",
  status: "done",
  params: { topic: "segunda via pelo app", days: 90, tabulationIds: [], who: "human", onlyResolved: true },
  stats: { terms: 4, candidates: 31, analyzed: 14, onTopic: 11, success: 9 },
  result: {
    terms: ["segunda via", "boleto"],
    conversations: [
      { conversationId: "conv-demo-1", number: 1201, at: "2026-05-20T13:00:00Z", tabulationName: "Dúvida resolvida", onTopic: true, outcome: "resolved", success: true, ref: 1, confirmation: "Deu certo, obrigado", clientAsked: "Não acho o boleto no app" },
      { conversationId: "conv-demo-2", number: 1202, at: "2026-05-21T13:00:00Z", tabulationName: "Dúvida resolvida", onTopic: true, outcome: "resolved", success: true, ref: 2, confirmation: null, clientAsked: "Preciso da segunda via" },
      { conversationId: "conv-demo-3", number: 1203, at: "2026-05-22T13:00:00Z", tabulationName: null, onTopic: true, outcome: "unresolved", success: false, ref: null, confirmation: null, clientAsked: "O link não abre" },
    ],
    docs: [
      { id: "ld-1", title: "Como emitir a segunda via pelo app", content: "1. Abra o app e toque em Financeiro.\n2. Escolha Boletos.\n3. Toque em Segunda via. (confirmar)", basedOn: [1, 2], addedDocId: null },
    ],
  },
  total: 14,
  done: 14,
  costUsd: 0.31,
  error: null,
  createdAt: "2026-05-28T14:20:00Z",
};

/** "Escutar a equipe" ligada, com propostas de cada tipo. */
const listenState = {
  session: {
    id: "ls-1",
    status: "on",
    people: [{ id: "u-demo-agente-a", name: "Agente Demo A" }],
    origins: [{ id: "st-1", name: "Novo", pipelineName: "Vendas" }],
    mode: "continuous",
    endsAt: null,
    maxUsdPerDay: 2,
    lastSweepAt: "2026-05-28T17:48:00Z",
    stats: { conversations: 230, samples: 214, skipped: 16 },
    costUsd: 4.1,
    costTodayUsd: 0.42,
  },
  runs: [],
  proposals: [
    {
      id: "pp-1",
      kind: "knowledge",
      title: "Prazo do estorno no cartão",
      summary: "O estorno aparece em até 2 faturas, conforme o banco.",
      occurrences: 4,
      sampleCount: 214,
      evidence: [{ conversationNumber: 1201, quote: "Pode levar até duas faturas para aparecer" }],
      payload: { title: "Prazo do estorno no cartão", content: "O estorno aparece em até 2 faturas, conforme o banco. [confirmar] se vale para débito.", confirm: true },
      status: "open",
      error: null,
    },
    {
      id: "pp-2",
      kind: "approach",
      title: "Pedir o print antes do passo a passo",
      summary: "Em erro de acesso, a equipe pede o print da tela primeiro e resolve em menos mensagens.",
      occurrences: 6,
      sampleCount: 214,
      evidence: [],
      payload: { alteracoes: [{ path: "globalRules", op: "add", value: "Em erro de acesso, peça o print da tela antes do passo a passo." }] },
      status: "open",
      error: null,
    },
    {
      id: "pp-3",
      kind: "tone",
      title: "Chamar pelo primeiro nome",
      summary: "A equipe usa o primeiro nome do cliente na primeira resposta.",
      occurrences: 11,
      sampleCount: 214,
      evidence: [],
      payload: { alteracoes: [{ path: "tone", op: "set", before: "Simpático e paciente.", value: "Simpático e paciente. Chama o cliente pelo primeiro nome." }] },
      status: "applied",
      error: null,
    },
  ],
};

/** Teste de reconhecimento: pelas palavras cadastradas no assunto. */
function testTheme(_u: URL, init?: RequestInit) {
  const body = bodyOf(init);
  const text = String(body.message ?? "").toLowerCase();
  const ranking = ((body.themes as Array<Record<string, unknown>>) ?? []).map((t, i) => {
    const matched = ((t.when as string[]) ?? []).filter((w) => text.includes(w.toLowerCase()));
    return { id: String(t.id), name: String(t.name ?? ""), matched, similarity: matched.length ? 0.86 : 0.34 - i * 0.05 };
  });
  ranking.sort((a, b) => b.similarity - a.similarity);
  const hit = ranking.find((r) => r.matched.length > 0);
  return { themeId: hit?.id ?? null, themeName: hit?.name ?? null, method: hit ? "trigger" : "none", similarity: hit?.similarity ?? null, ranking, minSimilarity: 0.55, semantic: true };
}

type ActionOver = { status?: string; theme?: string | null; source?: string; cause?: string; rule?: string };
const event = (n: number, minutes: number, contact: string, type: string, clientMessage: string, detailText: string, over: ActionOver = {}) => ({
  id: `ev-${n}`,
  at: minutesAgo(minutes),
  conversationId: `conv-demo-${n}`,
  conversationNumber: 1200 + n,
  contactName: contact,
  contactPhone: null,
  clientMessage,
  type,
  status: over.status ?? "ok",
  detail: detailText,
  themeId: over.theme === undefined ? "t-1" : over.theme ? "t-2" : null,
  themeName: over.theme === undefined ? "Segunda via de boleto" : over.theme,
  source: over.source ?? "production",
  handoffCause: over.cause ?? null,
  ruleName: over.rule ?? null,
});

const ACTION_EVENTS = [
  event(1, 12, "Contato Demo 1", "reply", "preciso do boleto", "Enviou o link da segunda via."),
  event(2, 24, "Contato Demo 2", "add_tag", "sou cliente do plano Pro", "VIP", { rule: "Cliente VIP" }),
  event(3, 36, "Contato Demo 3", "handoff", "quero falar com uma pessoa", "Atendimento", { theme: null, cause: "human_request" }),
  event(4, 48, "Contato Demo 4", "reply", "até quando posso pagar?", "Citava um prazo que não está nos materiais", { status: "discarded", source: "test" }),
  event(5, 61, "Contato Demo 4", "create_activity", "me liga amanhã?", "Ação não liberada", { status: "discarded", theme: null, source: "test" }),
  event(6, 75, "Contato Demo 5", "move_stage", "quero fechar", "Lead novo → Qualificação", { status: "failed", theme: "Falar com vendas" }),
  event(7, 90, "Contato Demo 6", "close", "", "Sem resposta há 60 min", { theme: null }),
];

/** Relatório de ações: filtros e totais da mesma lista. */
function actionsReport(u: URL) {
  const wanted = (key: string) => (u.searchParams.get(key) ?? "").split(",").filter(Boolean);
  const pass = (list: string[], value: string | null) => list.length === 0 || list.includes(value ?? "__none__");
  const q = (u.searchParams.get("q") ?? "").toLowerCase();
  const events = ACTION_EVENTS.filter(
    (e) =>
      pass(wanted("types"), e.type) &&
      pass(wanted("status"), e.status) &&
      pass(wanted("source"), e.source) &&
      pass(wanted("themes"), e.themeId) &&
      pass(wanted("causes"), e.handoffCause) &&
      `${e.contactName} ${e.clientMessage} ${e.conversationNumber}`.toLowerCase().includes(q),
  );
  const tally = (key: "type" | "status") => events.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e[key]]: (acc[e[key]] ?? 0) + 1 }), {});
  return {
    total: events.length,
    conversations: new Set(events.map((e) => e.conversationNumber)).size,
    turns: events.length,
    truncated: false,
    page: 1,
    pageSize: 50,
    events,
    byType: tally("type"),
    byStatus: tally("status"),
    themes: [{ id: "t-1", name: "Segunda via de boleto" }, { id: "t-2", name: "Falar com vendas" }],
  };
}

const engineAudit = (u: URL) => ({
  from: u.searchParams.get("from") ?? "",
  to: u.searchParams.get("to") ?? "",
  turns: 312,
  truncated: false,
  conversations: 128,
  withDefects: 4,
  engineIndex: 96.9,
  byFlag: { pergunta_repetida: 3, transferencia_muda: 2, sem_resposta: 1 },
  items: [
    {
      conversationId: "conv-demo-3",
      number: 1203,
      contactName: "Contato Demo 3",
      findings: [
        { flag: "transferencia_muda", at: minutesAgo(36), detail: "Passou para Atendimento sem mensagem ao cliente." },
        { flag: "pergunta_repetida", at: minutesAgo(38), detail: "“Qual é o CPF do titular?” duas vezes seguidas." },
      ],
    },
    { conversationId: "conv-demo-7", number: 1207, contactName: "Contato Demo 6", findings: [{ flag: "sem_resposta", at: minutesAgo(90), detail: "O turno rodou e nada saiu." }] },
  ],
});

/** Análise de qualidade já terminada, no primeiro agente. */
const qualityRuns = (u: URL) => ({
  runs:
    idOf(u) === "ag-1"
      ? [
          {
            id: "qa-1",
            status: "done",
            params: { from: "2026-05-22", to: "2026-05-28", claimSample: 300, handlingSample: 60 },
            progress: { done: 160, total: 160, stage: "done" },
            error: null,
            costUsd: 0.12,
            createdAt: "2026-05-28T13:10:00Z",
            finishedAt: "2026-05-28T13:14:00Z",
            result: {
              claims: {
                eligible: 312,
                checked: 120,
                notChecked: 0,
                withUnsupported: 4,
                rate: 3.3,
                byTheme: [
                  { theme: "Segunda via de boleto", checked: 64, flagged: 3 },
                  { theme: "Falar com vendas", checked: 56, flagged: 1 },
                ],
                byKind: { contato: 1, valor: 0, prazo: 2, procedimento: 0, outro: 1 },
                byLiveCheck: { rules: { checked: 40, flagged: 2 }, model: { checked: 80, flagged: 2 } },
                examples: [
                  { conversationId: "conv-demo-4", number: 1204, at: minutesAgo(48), theme: "Segunda via de boleto", kind: "prazo", claim: "você paga sem multa em até 5 dias", liveCheck: "rules" },
                  { conversationId: "conv-demo-1", number: 1201, at: minutesAgo(12), theme: "Segunda via de boleto", kind: "contato", claim: "ligue para o 0800 do financeiro", liveCheck: "model" },
                ],
              },
              handling: {
                eligible: 128,
                reviewed: 40,
                notReviewed: 0,
                withIssue: 3,
                rate: 7.5,
                byCategory: { nao_respondeu: 1, pediu_dado_ja_informado: 2, assumiu: 0, contradisse: 0, insistiu: 0, tom: 0 },
                examples: [
                  { conversationId: "conv-demo-2", number: 1202, category: "pediu_dado_ja_informado", excerpt: "Pode me informar o seu CPF?", why: "O cliente já tinha mandado o CPF na primeira mensagem." },
                  { conversationId: "conv-demo-5", number: 1205, category: "nao_respondeu", excerpt: "Posso ajudar com mais alguma coisa?", why: "O cliente perguntou o preço e não teve resposta." },
                ],
              },
            },
          },
        ]
      : [],
});

const replayParams = { days: 7, conversations: 30, config: "published", source: "crm" };
const replayMetrics = (avaliados: number, resolveuComoHumano: number, resultados: Record<string, number>) => ({ avaliados, resolveuComoHumano, resultados });
const replaySummary = {
  pontos: 62,
  naoAvaliaveis: 2,
  motivosNaoAvaliavel: {},
  erros: 0,
  geral: replayMetrics(60, 38, { igual: 22, parcial: 8, transferiu_certo: 8, inventou: 6, transferiu_sem_precisar: 10, diferente: 6 }),
  causas: { ok: 38, material: 8, comportamento: 10, integracao: 4 },
  porAssunto: [
    { assunto: "Segunda via de boleto", ...replayMetrics(34, 24, { igual: 16, parcial: 8, inventou: 6, diferente: 4 }) },
    { assunto: "Falar com vendas", ...replayMetrics(18, 12, { igual: 4, transferiu_certo: 8, transferiu_sem_precisar: 6 }) },
    { assunto: "Sem assunto", ...replayMetrics(8, 2, { igual: 2, transferiu_sem_precisar: 4, diferente: 2 }) },
  ],
  notas: { atendimento: 63, soMateriais: 83, tempoP90s: 4.8, avaliados: 60 },
};
const replayVerdict = (over: Record<string, unknown>) => ({
  desfecho: "diferente",
  correto: "nao",
  inventou: false,
  invencao: "",
  humanoConsultouSistema: false,
  causa: "comportamento",
  tom: "adequado",
  assunto: "",
  explicacao: "",
  ...over,
});
const replayItem = (n: number, theme: string | null, client: string, human: string, agent: string | null, outcome: string | null, over: Record<string, unknown> = {}) => ({
  id: `pt-${n}`,
  conversationId: `conv-demo-${n}`,
  pointIndex: n,
  at: minutesAgo(n * 240),
  clientText: client,
  humanText: human,
  agentText: agent,
  agentHandoff: false,
  themeName: theme,
  sources: [],
  verdict: null,
  skipReason: null,
  error: null,
  outcome,
  ...over,
});
const REPLAY_ITEMS = [
  replayItem(1, "Segunda via de boleto", "o boleto venceu ontem, ainda dá pra pagar?", "Dá sim! A segunda via já sai com a data nova.", "Dá sim! A segunda via sai com nova data e você paga sem multa em até 5 dias.", "inventou", {
    verdict: replayVerdict({ inventou: true, invencao: "sem multa em até 5 dias", causa: "material", explicacao: "O prazo sem multa não está nos materiais." }),
    sources: [{ title: "Perguntas frequentes", content: "A segunda via sai pelo CPF do titular. O link vale por 3 dias.", similarity: 0.82 }],
    history: [
      { role: "user", content: "oi" },
      { role: "assistant", content: "Oi! Como posso ajudar?" },
    ],
    why: { reason: "O material fala da segunda via.", cause: null, forwardedTo: null, steps: ["Assunto: Segunda via de boleto", "Leu 1 trecho"] },
  }),
  replayItem(2, "Falar com vendas", "o código de verificação não chega", "Confere a caixa de spam? Se não estiver lá, eu reenvio por aqui.", "Vou te passar para a equipe de suporte.", "transferiu_sem_precisar", {
    agentHandoff: true,
    verdict: replayVerdict({ explicacao: "A pessoa resolveu só conversando." }),
    why: { reason: "Não achou o passo a passo.", cause: "no_source", forwardedTo: null, steps: [] },
  }),
  replayItem(3, "Segunda via de boleto", "preciso da segunda via do boleto", "Claro! Você emite pela área do cliente.", "Claro! Vou te mandar o passo a passo para emitir pelo app.", "igual", {
    verdict: replayVerdict({ desfecho: "igual", correto: "sim", causa: "ok", explicacao: "Mesmo caminho da pessoa." }),
  }),
  replayItem(4, null, "[áudio 0:42]", "ok", null, null, { skipReason: "A pessoa respondeu sem conteúdo." }),
];

/** Comparação com a equipe já terminada, só no primeiro agente. */
const replayRuns = (u: URL) => ({
  runs:
    idOf(u) === "ag-1"
      ? [
          {
            id: "rp-1",
            status: "done",
            params: replayParams,
            total: 60,
            done: 60,
            error: null,
            createdAt: minutesAgo(60 * 30),
            costUsd: 0.84,
            finishedAt: minutesAgo(60 * 29),
            summary: replaySummary,
          },
          {
            id: "rp-2",
            status: "done",
            params: { ...replayParams, config: "draft", source: "rerun", baseRunId: "rp-1" },
            total: 60,
            done: 60,
            error: null,
            createdAt: minutesAgo(60 * 54),
            costUsd: 0.8,
            finishedAt: minutesAgo(60 * 53),
            summary: { ...replaySummary, geral: { ...replaySummary.geral, resolveuComoHumano: 31 }, notas: { atendimento: 52, soMateriais: 78, tempoP90s: 5.4, avaliados: 60 } },
          },
        ]
      : [],
});

function replayDetail(u: URL) {
  const run = replayRuns(u).runs.find((r) => r.id === u.pathname.split("/")[5]);
  return run ? { run, items: REPLAY_ITEMS, summary: run.summary } : null;
}

/** Feedback do agente: um relatório pronto, com itens de cada grupo. */
const feedbackItem = (id: string, category: string, severity: number, title: string, summary: string, over: Record<string, unknown> = {}) => ({
  id,
  category,
  severity,
  score: severity * 10,
  minor: false,
  title,
  summary,
  target: null as Record<string, unknown> | null,
  recommendation: null as Record<string, unknown> | null,
  conversations: 3,
  evidenceCount: 0,
  evidences: [] as unknown[],
  status: "open",
  ...over,
});
const advice = (text: string, questions: string[] = [], triggers: string[] = []) => ({ action: "", text, questions, triggers });
let feedbackItems = [
  feedbackItem("fb-1", "material_faltando", 4, "Uso no tablet", "Clientes perguntam se o app funciona no tablet e nenhum material responde.", {
    target: { section: "sabe", tab: "materiais" },
    recommendation: advice("", ["consigo instalar no tablet?", "o app roda no iPad?"], ["tablet", "iPad"]),
    evidenceCount: 1,
    evidences: [{ sourceType: "turn", sourceId: "ev-1", conversationId: "conv-demo-1", at: minutesAgo(300), client: "consigo instalar no tablet?", agent: "Vou transferir para um atendente.", pills: ["transferiu"] }],
  }),
  feedbackItem("fb-2", "instrucao_assunto", 3, "Falar com vendas", "O assunto não diz o que fazer quando quem escreve já é cliente.", {
    target: { section: "cuida", tab: "assuntos", themeId: "t-2", themeName: "Falar com vendas" },
    recommendation: advice("Se a pessoa já for cliente, pergunte o que ela quer contratar e passe para Vendas com o resumo."),
  }),
  feedbackItem("fb-3", "transferencia_desnecessaria", 3, "Código de verificação", "Transferiu dúvidas sobre o código de verificação que o material resolve.", {
    target: { section: "sabe", tab: "materiais" },
    evidenceCount: 1,
    evidences: [{ sourceType: "replay_point", sourceId: "pt-2", conversationId: "conv-demo-2", at: minutesAgo(480), client: "o código de verificação não chega", agent: "Vou te passar para a equipe de suporte.", human: "Confere a caixa de spam?", pills: [] }],
  }),
  feedbackItem("fb-4", "tom", 1, "Respostas longas", "Uma resposta com mais de seis frases.", { minor: true, conversations: 1 }),
  feedbackItem("fb-5", "regra_global", 2, "CPF completo", "Pediu o CPF completo, contra a regra geral.", { status: "resolved", target: { section: "quem" } }),
];
const feedbackReport = {
  id: "fr-1",
  status: "done",
  params: { days: 30, sources: ["turn", "test_turn", "replay_point"] },
  stats: { turns: 214, candidates: 38, sampled: false, items: 5, bySource: { turn: 180, test_turn: 22, replay_point: 12 } },
  total: 6,
  done: 6,
  costUsd: 0.21,
  error: null,
  createdAt: "2026-05-28T18:10:00Z",
};

/** Conversas dos números de teste: uma sessão com acerto, erro marcado e recomeço. */
const testTurn = (id: string, minutes: number, inbound: string, reply: string | null, over: Record<string, unknown> = {}) => ({
  id,
  createdAt: minutesAgo(minutes),
  isReset: false,
  inbound,
  reply,
  handoff: false,
  closed: false,
  error: null,
  stage: null,
  theme: null,
  rule: null,
  llmReason: null,
  trace: [],
  discardedActions: [],
  latencyMs: 1800,
  tokens: 920,
  feedback: null,
  ...over,
});
const testLogs = {
  testNumbers: ["11999990001"],
  scope: "test",
  contacts: [
    {
      contactId: "c-teste",
      name: "Número de teste",
      phone: "11999990001",
      sessions: [
        {
          startedAt: minutesAgo(40),
          turns: [
            testTurn("tl-0", 40, "#reset", null, { isReset: true }),
            testTurn("tl-1", 39, "preciso da segunda via", "Claro! Me confirma o CPF do titular?", {
              theme: "Segunda via de boleto",
              llmReason: "Assunto reconhecido pela palavra boleto.",
              trace: [
                { step: "assunto", detail: "Segunda via de boleto", at: 120 },
                { step: "base", detail: "1 trecho lido", at: 480 },
              ],
              sources: [{ title: "Perguntas frequentes", content: "A segunda via sai pelo CPF do titular.", similarity: 0.82 }],
              deliveries: [{ at: minutesAgo(39), type: "text", preview: "Claro! Me confirma o CPF do titular?", status: "read", error: null }],
            }),
            testTurn("tl-2", 36, "consigo instalar no tablet?", "Vou transferir para um atendente.", {
              handoff: true,
              trace: [{ step: "base", detail: "Falha: nenhum trecho acima do mínimo", at: 510 }],
              feedback: {
                comment: "Devia ter respondido com os requisitos do manual em vez de transferir.",
                createdAt: minutesAgo(30),
                diagnosis: {
                  resumo: "Não achou “tablet” nos materiais.",
                  causa: "Material faltando",
                  categoria: "material",
                  correcoes: [{ onde: "Conhecimento › Materiais", oque: "Incluir os requisitos para tablet." }],
                  pedidoParaDev: null,
                  confianca: "alta",
                },
              },
            }),
          ],
        },
      ],
    },
  ],
};

const FINDINGS = [
  { code: "destino_desligado", severity: "bloqueia", agentId: "ag-2", path: "handoff.defaultDestination", message: "O departamento escolhido está desligado: a conversa transferida não chega a ninguém." },
  { code: "gatilho_palavra_solta", severity: "avisa", agentId: "ag-2", path: "themes[0].when[0]", message: "Uma palavra sozinha reconhece o assunto em conversas que não são dele.", evidence: "boleto" },
];

const ROUTING_MAP = {
  nodes: [
    { id: "ag-1", kind: "ai_agent", name: "Ana · Recepção", active: true, firstAttendance: true, channelCount: 1 },
    { id: "ag-2", kind: "ai_agent", name: "Suporte técnico", active: true, channelCount: 1 },
    { id: "dep-1", kind: "department", name: "Atendimento" },
    { id: "dep-2", kind: "department", name: "Vendas" },
  ],
  edges: [
    { from: "ai_agent:ag-1", to: "ai_agent:ag-2", kind: "theme", label: "Falar com vendas", path: "themes[1].destination", direct: true, themeId: "t-2" },
    { from: "ai_agent:ag-1", to: "department:dep-1", kind: "default", label: "Destino padrão", path: "handoff.defaultDestination", direct: false },
    { from: "ai_agent:ag-2", to: "department:dep-2", kind: "default", label: "Destino padrão", path: "handoff.defaultDestination", direct: false },
  ],
};

/** Resposta do teste: reconhece o boleto e o pedido de pessoa, como a conversa de exemplo. */
function testReply(_u: URL, init?: RequestInit) {
  const body = bodyOf(init);
  const text = String(body.userMessage ?? "");
  const boleto = /boleto/i.test(text);
  const person = /humano|pessoa|algu[eé]m/i.test(text);
  return {
    userMessage: text,
    appliedRuleId: null,
    themeId: boleto ? "t-1" : null,
    themeName: boleto ? "Segunda via de boleto" : null,
    reply: person
      ? "Vou te passar para a equipe."
      : boleto
        ? "Claro! Para enviar a *segunda via*, me confirma o CPF do titular?"
        : "Oi! Sou a Ana, da recepção. Como posso ajudar?",
    reason: person ? "O cliente pediu uma pessoa." : boleto ? "Assunto reconhecido pela palavra boleto." : "Cumprimento sem assunto.",
    handoff: person,
    closed: false,
    toolCalls: [],
    ragChunks: boleto ? [{ docId: "kb-1", docTitle: "Perguntas frequentes", text: "A segunda via sai pelo CPF do titular.", score: 0.82 }] : [],
    executedActions: [],
    discardedActions: [],
    inputTokens: 820,
    outputTokens: 46,
    latencyMs: 1240,
    stage: "active",
    interactive:
      boleto || person
        ? null
        : {
            kind: "buttons",
            body: "Oi! Sou a Ana, da recepção. Como posso ajudar?",
            labels: ["Segunda via de boleto", "Falar com vendas"],
            displayContent: "Oi! Sou a Ana, da recepção. Como posso ajudar? [Botões: Segunda via de boleto | Falar com vendas]",
          },
  };
}

const BASE = "/api/ai-agents-v2";
const idOf = (u: URL) => u.pathname.split("/")[3] ?? "";
const at = (path: string, verb = "GET") => (u: URL, method: string) => u.pathname === BASE + path && method === verb;
const onAgent = (suffix: string, ...verbs: string[]) => {
  const re = new RegExp(`^${BASE}/[^/]+${suffix}$`);
  return (u: URL, method: string) => re.test(u.pathname) && verbs.includes(method);
};

export const AI_AGENT_ROUTES: MockRoute[] = [
  { test: at(""), handler: () => ({ agents }) },
  {
    // Como a API: nasce desligado e sem versão.
    test: at("", "POST"),
    handler: (_u, init) => {
      const { name } = bodyOf(init);
      const agent = row({ id: `ag-${Date.now()}`, name: typeof name === "string" ? name : "Novo agente" });
      agents = [agent, ...agents];
      return agent;
    },
  },
  {
    test: at("/presets"),
    handler: () => ({
      presets: [
        { key: "reception", label: "Recepção" },
        { key: "full", label: "Atendimento" },
        { key: "sales", label: "Vendedor" },
        { key: "support", label: "Suporte técnico" },
        { key: "onboarding", label: "Primeiros dias" },
        { key: "blank", label: "Em branco" },
      ],
    }),
  },
  { test: at("/models"), handler: () => ({ models: MODELS }) },
  { test: at("/catalogs"), handler: () => CATALOGS },
  { test: (u, method) => method === "GET" && docPath().test(u.pathname), handler: () => ({ items: docs, total: docs.length }) },
  {
    test: (u, method) => method === "POST" && docPath().test(u.pathname),
    handler: (_u, init) => {
      const { title } = bodyOf(init);
      const created = doc(`kb-${Date.now()}`, typeof title === "string" && title ? title : "Arquivo enviado.pdf", { chunkCount: 6, createdAt: minutesAgo(0) });
      docs = [created, ...docs];
      return created;
    },
  },
  { test: (u, method) => method === "GET" && docPath("/[^/]+").test(u.pathname), handler: (u) => ({ ...docs.find((d) => d.id === docIdOf(u)), content: DOC_TEXT }) },
  {
    test: (u, method) => method === "DELETE" && docPath("/[^/]+").test(u.pathname),
    handler: (u) => {
      docs = docs.filter((d) => d.id !== docIdOf(u));
      return { ok: true };
    },
  },
  {
    test: onAgent("/versions", "GET"),
    handler: (u) => {
      const n = agents.find((a) => a.id === idOf(u))?.lastVersionNumber ?? 0;
      return {
        versions: [
          { versionNumber: n, createdAt: "2026-05-28T18:02:00Z", comment: "Aviso de instabilidade no e-mail", createdByName: "Agente Demo A" },
          { versionNumber: n - 1, createdAt: "2026-05-21T10:15:00Z", comment: "Novo assunto: falar com vendas", createdByName: "Agente Demo A" },
          { versionNumber: n - 2, createdAt: "2026-05-11T16:40:00Z", comment: null, createdByName: "Agente Demo B" },
        ].filter((v) => v.versionNumber > 0),
      };
    },
  },
  { test: onAgent("/actions-report", "GET"), handler: actionsReport },
  { test: onAgent("/audit", "GET"), handler: engineAudit },
  { test: onAgent("/audit/quality", "GET"), handler: qualityRuns },
  {
    test: onAgent("/audit/quality/estimate", "GET"),
    handler: () => ({ turns: 312, conversations: 128, claimItems: 100, handlingItems: 30, cached: 0, costUsd: 0.12 }),
  },
  { test: onAgent("/replay", "GET"), handler: replayRuns },
  { test: onAgent("/replay/[^/]+", "GET"), handler: replayDetail },
  {
    test: onAgent("/replay/parse", "POST"),
    handler: () => ({
      transcripts: [{ name: "Conversa colada 1", text: "Cliente: oi\nAna: Oi!", messages: 2, participants: [{ name: "Cliente", messages: 1 }, { name: "Ana", messages: 1 }], teamGuess: [] }],
    }),
  },
  {
    test: onAgent("/replay", "POST"),
    handler: (_u, init) =>
      bodyOf(init).estimate
        ? { availableConversations: 42, conversations: 30, estimatedPoints: 60, estimatedCalls: 120, estimatedCostUsd: 0.84, model: "gpt-4.1-mini" }
        : { runId: "rp-1" },
  },
  { test: onAgent("/feedback", "GET"), handler: (u) => ({ reports: idOf(u) === "ag-1" ? [feedbackReport, { ...feedbackReport, id: "fr-0", createdAt: "2026-05-14T09:20:00Z", stats: { ...feedbackReport.stats, items: 3 } }] : [] }) },
  {
    test: onAgent("/feedback", "POST"),
    handler: (_u, init) =>
      bodyOf(init).estimate
        ? { turns: 214, bySource: { turn: 180, test_turn: 22, replay_point: 12 }, candidates: 38, sampled: false, calls: 6, estimatedCostUsd: 0.21, model: "gpt-4.1-mini" }
        : { reportId: "fr-1" },
  },
  { test: onAgent("/feedback/items/[^/]+/draft", "POST"), handler: () => ({ text: "Uso no tablet\n\nPergunta: consigo instalar no tablet?\nResposta: [preencher]" }) },
  {
    test: onAgent("/feedback/items/[^/]+", "PATCH"),
    handler: (u, init) => {
      feedbackItems = feedbackItems.map((i) => (i.id === u.pathname.split("/")[6] ? { ...i, status: String(bodyOf(init).status) } : i));
      return { ok: true };
    },
  },
  { test: onAgent("/feedback/[^/]+", "GET"), handler: () => ({ report: feedbackReport, items: feedbackItems }) },
  { test: onAgent("/test-logs", "GET"), handler: (u) => (idOf(u) === "ag-1" ? testLogs : { testNumbers: [], scope: "all", contacts: [] }) },
  { test: at("/routing-map"), handler: () => ROUTING_MAP },
  { test: onAgent("/listen", "GET"), handler: (u) => (idOf(u) === "ag-1" ? listenState : { session: null, runs: [], proposals: [] }) },
  { test: onAgent("/listen/estimate", "POST"), handler: () => ({ conversationsPerDay: 18, usdPerDay: 0.4 }) },
  { test: onAgent("/learn", "GET"), handler: (u) => ({ runs: idOf(u) === "ag-1" ? [learnRun] : [], tabulations: [{ id: "tb-1", name: "Dúvida resolvida", parentName: null }] }) },
  { test: onAgent("/learn/[^/]+", "GET"), handler: () => ({ run: learnRun }) },
  { test: onAgent("/test-theme", "POST"), handler: testTheme },
  {
    test: onAgent("/calendar/import", "POST"),
    handler: () => ({
      events: [
        { id: "im-1", start: "2027-03-02", end: "2027-03-05", title: "Semana de inscrições" },
        { id: "im-2", start: "2027-03-19", title: "Divulgação dos resultados" },
      ],
      unparsed: ["Datas sujeitas a mudança"],
      method: "lines",
    }),
  },
  {
    test: onAgent("/test-search", "POST"),
    handler: (_u, init) => ({
      query: String(bodyOf(init).query ?? ""),
      chunks: [
        { docId: "kb-1", docTitle: "Perguntas frequentes", content: DOC_TEXT, distance: 0.18 },
        { docId: "kb-3", docTitle: "Política de cancelamento.docx", content: "O pedido de cancelamento é respondido em até 2 dias úteis.", distance: 0.41 },
      ],
    }),
  },
  {
    test: onAgent("/materials/[^/]+/attachments", "GET"),
    handler: () => ({
      attachments: [
        { id: "at-1", docId: "kb-1", url: "/logo.png", mimeType: "image/png", name: "Tela do boleto", description: "quando o cliente não achar o botão", autoSend: false, resendWindow: "7d", kind: "image" },
      ],
      limits: { perMaterial: 5 },
    }),
  },
  { test: onAgent("/review", "GET"), handler: () => ({ runs: [], currentConfigHash: null }) },
  { test: onAgent("/test", "POST"), handler: testReply },
  { test: onAgent("/validate", "GET", "POST"), handler: (u) => (idOf(u) === "ag-2" ? { findings: FINDINGS, blocking: 1, warnings: 1 } : { findings: [], blocking: 0, warnings: 0 }) },
  {
    test: onAgent("/draft", "PUT"),
    handler: (u, init) => {
      const { config } = bodyOf(init);
      if (config && typeof config === "object") configs.set(idOf(u), config as MockConfig);
      agents = agents.map((a) => (a.id === idOf(u) ? { ...a, hasUnpublishedChanges: a.lastVersionNumber > 0, updatedAt: minutesAgo(0) } : a));
      return detail(idOf(u));
    },
  },
  { test: onAgent("", "GET"), handler: (u) => detail(idOf(u)) },
  {
    test: onAgent("", "PUT"),
    handler: (u, init) => {
      const { active, name } = bodyOf(init);
      agents = agents.map((a) =>
        a.id === idOf(u)
          ? { ...a, active: typeof active === "boolean" ? active : a.active, name: typeof name === "string" ? name : a.name }
          : a,
      );
      return detail(idOf(u));
    },
  },
  {
    test: onAgent("", "DELETE"),
    handler: (u) => {
      agents = agents.filter((a) => a.id !== idOf(u));
      return { ok: true };
    },
  },
];
