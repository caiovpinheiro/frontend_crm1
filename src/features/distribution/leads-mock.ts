/*
 * Dados de exemplo da Distribuição por Leads (modo DEV/mock — mesmo padrão
 * de `mock.ts` do modo smart). Nunca usados em produção.
 */

import type {
  LeadsDepartmentSummaryDto,
  LeadsHistoryResponse,
  LeadsParticipantsResponse,
  LeadsSettingsResponse,
  LeadsStatsResponse,
} from "./leads-types";

/** Kill switch de exemplo — MUTÁVEL: o toggle da página grava aqui em mock. */
export const MOCK_LEADS_SETTINGS: LeadsSettingsResponse = {
  enabled: true,
  departmentRulesEnabled: false,
};

function ago(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function slotsFor(weight: number, lastAssignedAt: string | null) {
  return Array.from({ length: 5 }, (_, slotIndex) => ({
    slotIndex,
    active: slotIndex < weight,
    lastAssignedAt: slotIndex === 0 ? lastAssignedAt : null,
  }));
}

/** Dados da interface atual (iguais aos de sempre). */
export const MOCK_LEADS_PARTICIPANTS: LeadsParticipantsResponse = {
  participants: [
    {
      userId: "u-mock-1",
      name: "Ana Souza",
      email: "ana@example.com",
      avatarUrl: null,
      status: "ACTIVE",
      weight: 3,
      note: "Fecha bem no período da manhã.",
      slots: slotsFor(3, ago(8)),
      totalReceived: 42,
      departments: [{ id: "d-com", name: "Comercial" }],
      createdAt: ago(60 * 24 * 7),
      updatedAt: ago(60),
    },
    {
      userId: "u-mock-2",
      name: "Bruno Lima",
      email: "bruno@example.com",
      avatarUrl: null,
      status: "ACTIVE",
      weight: 1,
      note: "",
      slots: slotsFor(1, ago(32)),
      totalReceived: 14,
      departments: [{ id: "d-fin", name: "Financeiro" }],
      createdAt: ago(60 * 24 * 7),
      updatedAt: ago(90),
    },
    {
      userId: "u-mock-3",
      name: "Carla Mendes",
      email: "carla@example.com",
      avatarUrl: null,
      status: "INACTIVE",
      weight: 0,
      note: "Afastada até o fim do mês.",
      slots: slotsFor(0, null),
      totalReceived: 27,
      departments: [],
      createdAt: ago(60 * 24 * 6),
      updatedAt: ago(200),
    },
  ],
};

/** Dados fictícios só da D4 (departamentos e elegibilidade ilustrativos). */
export const MOCK_LEADS_PARTICIPANTS_D4: LeadsParticipantsResponse = {
  participants: [
    {
      userId: "u-mock-1",
      name: "Ana Souza",
      email: "ana@example.com",
      avatarUrl: null,
      status: "ACTIVE",
      weight: 3,
      note: "Fecha bem no período da manhã.",
      slots: slotsFor(3, ago(8)),
      totalReceived: 42,
      eligibility: { eligibleNow: true, reason: "RULES_OFF", override: null },
      departments: [{ id: "d-com", name: "Comercial" }],
      createdAt: ago(60 * 24 * 7),
      updatedAt: ago(60),
    },
    {
      userId: "u-mock-2",
      name: "Bruno Lima",
      email: "bruno@example.com",
      avatarUrl: null,
      status: "ACTIVE",
      weight: 1,
      note: "",
      slots: slotsFor(1, ago(32)),
      totalReceived: 14,
      eligibility: { eligibleNow: false, reason: "OVERRIDE_INELIGIBLE", override: { eligible: false, startsAt: ago(20), endsAt: new Date(Date.now() + 100 * 60_000).toISOString() } },
      departments: [{ id: "d-pre", name: "Pré-vendas" }],
      createdAt: ago(60 * 24 * 7),
      updatedAt: ago(90),
    },
    {
      userId: "u-mock-3",
      name: "Carla Mendes",
      email: "carla@example.com",
      avatarUrl: null,
      status: "INACTIVE",
      weight: 0,
      note: "Afastada até o fim do mês.",
      slots: slotsFor(0, null),
      totalReceived: 27,
      eligibility: { eligibleNow: false, reason: "INACTIVE", override: null },
      departments: [],
      createdAt: ago(60 * 24 * 6),
      updatedAt: ago(200),
    },
    {
      userId: "u-mock-12",
      name: "Tiago Moreira",
      email: "tiago@example.com",
      avatarUrl: null,
      status: "ACTIVE",
      weight: 5,
      note: "",
      slots: slotsFor(5, ago(15)),
      totalReceived: 19,
      eligibility: { eligibleNow: true, reason: "RULES_OFF", override: null },
      departments: [{ id: "d-pre", name: "Pré-vendas" }, { id: "d-com", name: "Comercial" }],
      createdAt: ago(60 * 24 * 5),
      updatedAt: ago(30),
    },
    {
      userId: "u-mock-4",
      name: "Diego Rocha",
      email: "diego@example.com",
      avatarUrl: null,
      status: "ACTIVE",
      weight: 0,
      note: "",
      slots: slotsFor(0, null),
      totalReceived: 3,
      eligibility: { eligibleNow: false, reason: "WEIGHT_ZERO", override: null },
      departments: [{ id: "d-sup", name: "Suporte" }],
      createdAt: ago(60 * 24 * 4),
      updatedAt: ago(500),
    },
  ],
};

/** Resumo por departamento das regras de horário (preview: mesmos departamentos da Distribuição). */
export const MOCK_LEADS_DEPARTMENT_SUMMARY: LeadsDepartmentSummaryDto[] = [
  { departmentId: "d-com", name: "Comercial", color: "#2563EB", icon: "briefcase", totalMembers: 5, activeMembers: 4, inactiveMembers: 1, eligibleMembers: 3, hasEnabledRule: true, availableNow: true, nextChangeAt: new Date(Date.now() + 3 * 3_600_000).toISOString(), nextChangeKind: "deactivates", rules: [{ id: "r-1", departmentId: "d-com", departmentName: "Comercial", startMinute: 480, endMinute: 1200, weekdays: [1, 2, 3, 4, 5], enabled: true, createdAt: ago(9000), updatedAt: ago(9000) }] },
  { departmentId: "d-pre", name: "Pré-vendas", color: "#C026D3", icon: "phone", totalMembers: 4, activeMembers: 3, inactiveMembers: 1, eligibleMembers: 2, hasEnabledRule: true, availableNow: false, nextChangeAt: new Date(Date.now() + 14 * 3_600_000).toISOString(), nextChangeKind: "activates", rules: [{ id: "r-2", departmentId: "d-pre", departmentName: "Pré-vendas", startMinute: 480, endMinute: 1080, weekdays: [1, 2, 3, 4, 5], enabled: true, createdAt: ago(9000), updatedAt: ago(9000) }] },
  { departmentId: "d-sup", name: "Suporte", color: "#0EA5E9", icon: "headset", totalMembers: 3, activeMembers: 3, inactiveMembers: 0, eligibleMembers: 0, hasEnabledRule: false, availableNow: false, nextChangeAt: null, nextChangeKind: null, rules: [] },
];

/** Dados da interface atual (iguais aos de sempre). */
export const MOCK_LEADS_STATS: LeadsStatsResponse = {
  total: 83,
  byUser: [
    { userId: "u-mock-1", name: "Ana Souza", count: 42 },
    { userId: "u-mock-2", name: "Bruno Lima", count: 14 },
    { userId: "u-mock-3", name: "Carla Mendes", count: 27 },
  ],
  ranking: [
    { userId: "u-mock-1", name: "Ana Souza", count: 42 },
    { userId: "u-mock-3", name: "Carla Mendes", count: 27 },
    { userId: "u-mock-2", name: "Bruno Lima", count: 14 },
  ],
};

/** Dados fictícios só da D4. */
export const MOCK_LEADS_STATS_D4: LeadsStatsResponse = {
  total: 105,
  byUser: [
    { userId: "u-mock-1", name: "Ana Souza", count: 42 },
    { userId: "u-mock-2", name: "Bruno Lima", count: 14 },
    { userId: "u-mock-3", name: "Carla Mendes", count: 27 },
  ],
  ranking: [
    { userId: "u-mock-1", name: "Ana Souza", count: 42 },
    { userId: "u-mock-3", name: "Carla Mendes", count: 27 },
    { userId: "u-mock-2", name: "Bruno Lima", count: 14 },
  ],
};

const MOCK_LEADS_HISTORY_SEED = [
  { phone: "+5511999990038", userId: "u-mock-1", name: "Ana Souza", minutes: 8 },
  { phone: "+5511999990039", userId: "u-mock-2", name: "Bruno Lima", minutes: 26 },
  { phone: "+5511999990040", userId: "u-mock-1", name: "Ana Souza", minutes: 41 },
  { phone: "+5511999990041", userId: "u-mock-1", name: "Ana Souza", minutes: 55 },
  { phone: "+5511999990042", userId: "u-mock-3", name: "Carla Mendes", minutes: 73 },
  { phone: "+5511999990043", userId: "u-mock-1", name: "Ana Souza", minutes: 90 },
  { phone: "+5511999990044", userId: "u-mock-2", name: "Bruno Lima", minutes: 112 },
  { phone: "+5511999990045", userId: "u-mock-1", name: "Ana Souza", minutes: 140 },
];

export const MOCK_LEADS_HISTORY: LeadsHistoryResponse = {
  total: MOCK_LEADS_HISTORY_SEED.length,
  nextCursor: null,
  items: MOCK_LEADS_HISTORY_SEED.map((s, i) => ({
    id: `mock-leads-${i + 1}`,
    createdAt: ago(s.minutes),
    userId: s.userId,
    userName: s.name,
    slotIndex: i % 3,
    targetKey: `contact:mock-ct-${i + 1}`,
    contactId: `mock-ct-${i + 1}`,
    dealId: null,
    conversationId: `mock-cv-${i + 1}`,
    leadLabel: s.phone,
    triggerSource: "AUTOMATION",
  })),
};
