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
  { id: "gpt-4.1-mini", name: "GPT-4.1 mini", label: "GPT-4.1 mini", provider: "openai", inputPrice: 0.4, outputPrice: 1.6 },
  { id: "gpt-4.1", name: "GPT-4.1", label: "GPT-4.1", provider: "openai", inputPrice: 2, outputPrice: 8 },
];

const theme = (id: string, name: string, keyword: string, example: string, instructions: string) => ({
  id,
  name,
  keywords: [keyword],
  examples: [example],
  instructions,
  enabled: true,
  knowledgeDocIds: [],
  messageModelIds: [],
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
  contextFields: { contact: [{ key: "email", label: "E-mail", permissions: ["read", "write"] }], deal: [] },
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
  messageTemplates: named(["mm-1", "Segunda via"]),
  messageFlows: named(["fl-1", "Qualificação"]),
  knowledgeDocs: named(["kb-1", "Perguntas frequentes"], ["kb-2", "Manual do usuário.pdf"]),
  channels: named(["ch-1", "WhatsApp oficial"]),
  pipelines: [{ id: "p-1", name: "Vendas", stages: [{ id: "st-1", name: "Novo" }, { id: "st-2", name: "Perdido", isLost: true }] }],
  tags: named(["tg-1", "VIP"]),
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

const doc = (id: string, title: string) => ({
  id,
  title,
  source: "upload",
  sizeBytes: 120_000,
  status: "READY",
  chunkCount: 24,
  createdAt: "2026-05-10T10:00:00Z",
});

const event = (n: number, type: string, clientMessage: string, detailText: string) => ({
  id: `ev-${n}`,
  at: minutesAgo(n * 12),
  conversationId: `conv-demo-${n}`,
  conversationNumber: 1200 + n,
  contactName: `Contato Demo ${n}`,
  contactPhone: null,
  clientMessage,
  type,
  status: "ok",
  detail: detailText,
  themeId: "t-1",
  themeName: "Segunda via de boleto",
  source: "production",
  handoffCause: null,
  ruleName: null,
});

/** Relatório de ações: três ações de hoje, com os totais da mesma lista. */
function actionsReport() {
  const events = [
    event(1, "reply", "preciso do boleto", "Enviou o link da segunda via."),
    event(2, "add_tag", "sou cliente do plano Pro", "VIP"),
    event(3, "handoff", "quero falar com uma pessoa", "Atendimento"),
  ];
  return {
    total: events.length,
    conversations: 3,
    turns: 3,
    truncated: false,
    page: 1,
    pageSize: 50,
    events,
    byType: { reply: 1, add_tag: 1, handoff: 1 },
    byStatus: { ok: 3 },
    themes: [{ id: "t-1", name: "Segunda via de boleto" }],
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
  byFlag: { pergunta_repetida: 4 },
  items: [],
});

/** Comparação com a equipe já terminada, só no primeiro agente. */
const replayRuns = (u: URL) => ({
  runs:
    idOf(u) === "ag-1"
      ? [
          {
            id: "rp-1",
            status: "done",
            params: { days: 7, conversations: 30, config: "published", source: "crm" },
            total: 60,
            done: 60,
            error: null,
            createdAt: minutesAgo(60 * 30),
            summary: {
              pontos: 60,
              naoAvaliaveis: 0,
              motivosNaoAvaliavel: {},
              erros: 0,
              geral: { avaliados: 60, resolveuComoHumano: 38, resultados: { igual: 30, transferiu_certo: 8, parcial: 12, incorreto: 10 } },
              causas: { ok: 38, material: 12, comportamento: 10 },
              porAssunto: [],
            },
          },
        ]
      : [],
});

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
  {
    test: (u, method) => method === "GET" && /^\/api\/ai-agents\/[^/]+\/knowledge$/.test(u.pathname),
    handler: () => ({ items: [doc("kb-1", "Perguntas frequentes"), doc("kb-2", "Manual do usuário.pdf")], total: 2 }),
  },
  {
    test: onAgent("/versions", "GET"),
    handler: (u) => {
      const n = agents.find((a) => a.id === idOf(u))?.lastVersionNumber ?? 0;
      return {
        versions: n ? [{ versionNumber: n, createdAt: "2026-05-28T18:02:00Z", comment: null, createdByName: "Agente Demo A" }] : [],
      };
    },
  },
  { test: onAgent("/actions-report", "GET"), handler: actionsReport },
  { test: onAgent("/audit", "GET"), handler: engineAudit },
  { test: onAgent("/audit/quality", "GET"), handler: () => ({ runs: [] }) },
  {
    test: onAgent("/audit/quality/estimate", "GET"),
    handler: () => ({ turns: 312, conversations: 128, claimItems: 100, handlingItems: 30, cached: 0, costUsd: 0.12 }),
  },
  { test: onAgent("/replay", "GET"), handler: replayRuns },
  { test: onAgent("/feedback", "GET"), handler: () => ({ reports: [] }) },
  { test: onAgent("/listen", "GET"), handler: () => ({ session: null, runs: [], proposals: [] }) },
  { test: onAgent("/review", "GET"), handler: () => ({ runs: [], currentConfigHash: null }) },
  { test: onAgent("/test", "POST"), handler: testReply },
  { test: onAgent("/validate", "GET", "POST"), handler: () => ({ findings: [], blocking: 0, warnings: 0 }) },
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
