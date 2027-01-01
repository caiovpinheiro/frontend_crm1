/**
 * PREVIEW MOCKS — catálogo de respostas fake para sandbox do v0.dev.
 *
 * Usado pelo `PreviewMocksInstaller` que faz monkey patch em `window.fetch`
 * quando `NEXT_PUBLIC_PREVIEW_MODE=true`. Cada handler retorna o shape
 * exato esperado pelos `features/*-v2/api/*`.
 *
 * Cobertura completa:
 *  - /api/auth/session, /api/users/me, /api/users, /api/organizations
 *  - /api/conversations  (lista + counts + mensagens c/ todos os messageType)
 *  - /api/contacts, /api/companies, /api/activities
 *  - /api/pipelines, /api/stages, /api/deals, /api/board
 *  - /api/automations, /api/automations/:id
 *  - /api/analytics/deals-overview
 *  - /api/tags, /api/channels, /api/quick-replies, /api/whatsapp-template-configs
 *  - /api/inbox/agent-capacity, /api/inbox/daily-stats
 *  - /api/settings/self-assign, /api/settings/permissions, /api/settings/departments
 *  - /api/demands/boards, /api/demands/items (inclui DELETE)
 *  - /api/agents/:id/status
 *  - Fallback GET → { items: [], total: 0 }; Fallback mutation → { ok: true }
 */

import { AI_AGENT_ROUTES } from "@/lib/preview-mocks-ai-agents";
import { isUiD4Now } from "@/lib/ui-variant";

type MockHandler = (url: URL, init?: RequestInit) => unknown;

/* ═══════════════════════════════════════════════════════════════════
   FIXTURES COMPARTILHADOS
══════════════════════════════════════════════════════════════════ */

const USER = {
  id: "u-demo-gestor",
  name: "Gestor Demo",
  email: "gestor.demo@example.com",
  image: null,
  role: "OWNER" as const,
  organizationId: "preview-org",
  isSuperAdmin: false,
};

const AGENTS = [
  { id: "u-demo-gestor",  name: "Gestor Demo",  email: "gestor.demo@example.com",  avatarUrl: null, role: "OWNER",  status: "ONLINE" },
  { id: "u-demo-agente-a",  name: "Agente Demo A",   email: "agente.a@example.com",  avatarUrl: null, role: "AGENT",  status: "ONLINE" },
  { id: "u-demo-agente-b",   name: "Agente Demo B",  email: "agente.b@example.com",   avatarUrl: null, role: "AGENT",  status: "AWAY"   },
  { id: "u-demo-agente-c",   name: "Agente Demo C",    email: "agente.c@example.com",   avatarUrl: null, role: "AGENT",  status: "OFFLINE" },
];

const TEAM_CHAT_PEOPLE = [
  { id: "u-demo-agente-a", name: "Agente Demo A", avatarUrl: null, systemOnline: true, role: "AGENT" },
  { id: "u-demo-agente-b", name: "Agente Demo B", avatarUrl: null, systemOnline: false, lastSeenAt: "2026-06-01T11:40:00Z", role: "AGENT" },
  { id: "u-demo-agente-c", name: "Agente Demo C", avatarUrl: null, systemOnline: true, role: "AGENT" },
];
const TEAM_CHAT_ROOMS = [
  { id: "tc-1", kind: "DM", name: "Agente Demo A", topic: null, avatarUrl: null, lastMessageAt: "2026-06-01T12:05:00Z", lastPreview: "Fechei a proposta da Acme, pode revisar?", createdAt: "2026-05-01T10:00:00Z", unread: 2, peer: TEAM_CHAT_PEOPLE[0], members: [TEAM_CHAT_PEOPLE[0]], memberCount: 2 },
  { id: "tc-2", kind: "GROUP", name: "Time comercial", topic: "Metas e passagens de bastão", avatarUrl: null, lastMessageAt: "2026-06-01T11:30:00Z", lastPreview: "Reunião às 15h confirmada", createdAt: "2026-04-10T10:00:00Z", unread: 0, peer: null, members: TEAM_CHAT_PEOPLE, memberCount: 4 },
  { id: "tc-3", kind: "DM", name: "Agente Demo B", topic: null, avatarUrl: null, lastMessageAt: "2026-05-31T18:20:00Z", lastPreview: "Obrigado!", createdAt: "2026-05-02T10:00:00Z", unread: 0, peer: TEAM_CHAT_PEOPLE[1], members: [TEAM_CHAT_PEOPLE[1]], memberCount: 2 },
];
const TEAM_CHAT_ME = { id: "preview-user", name: "Gestor Demo", avatarUrl: null, systemOnline: true, role: "OWNER" };
const TEAM_CHAT_MESSAGES = [
  { id: "tm-1", roomId: "tc-1", authorId: "u-demo-agente-a", kind: "TEXT", content: "Oi! Fechei a proposta da Acme com desconto anual.", pinned: false, reactions: [], createdAt: "2026-06-01T12:00:00Z", author: TEAM_CHAT_PEOPLE[0] },
  { id: "tm-2", roomId: "tc-1", authorId: "preview-user", kind: "TEXT", content: "Boa! Me manda o link que eu reviso agora.", pinned: false, reactions: [{ emoji: "👍", count: 1, mine: false }], createdAt: "2026-06-01T12:02:00Z", author: TEAM_CHAT_ME },
  { id: "tm-3", roomId: "tc-1", authorId: "u-demo-agente-a", kind: "TEXT", content: "Fechei a proposta da Acme, pode revisar?", pinned: false, reactions: [], createdAt: "2026-06-01T12:05:00Z", author: TEAM_CHAT_PEOPLE[0] },
  { id: "tm-4", roomId: "tc-2", authorId: "u-demo-agente-c", kind: "TEXT", content: "Reunião às 15h confirmada", pinned: false, reactions: [], createdAt: "2026-06-01T11:30:00Z", author: TEAM_CHAT_PEOPLE[2] },
];

const EMAIL_ACCOUNT = {
  id: "ea-1", email: "vendas@example.com", imapHost: "imap.example.com", imapPort: 993, imapEncryption: "SSL_TLS",
  smtpHost: "smtp.example.com", smtpPort: 465, smtpEncryption: "SSL_TLS", visibility: "SHARED", groupInThreads: true,
  createContactsForReplies: true, ownerUserId: null, unreadCount: 2, folderUnread: { inbox: 2, sent: 0, trash: 0 },
  createdAt: "2026-04-01T10:00:00Z", lastSyncedAt: "2026-06-01T12:00:00Z",
};
const EMAIL_ITEMS = [
  { id: "em-1", accountId: "ea-1", folder: "INBOX", customFolderId: null, threadId: "th-1", fromAddress: "ana@example.com", fromName: "Ana Souza", toAddress: "vendas@example.com", subject: "Proposta do plano anual", bodyText: "Olá! Recebi a proposta e queria tirar duas dúvidas sobre o desconto anual.", isRead: false, receivedAt: "2026-06-01T11:40:00Z", contact: { id: "ct-1", name: "Ana Souza", avatarUrl: null } },
  { id: "em-2", accountId: "ea-1", folder: "INBOX", customFolderId: null, threadId: "th-2", fromAddress: "bruno@example.com", fromName: "Bruno Lima", toAddress: "vendas@example.com", subject: "Reunião de terça", bodyText: "Confirmado para terça às 10h com o time de TI.", isRead: false, receivedAt: "2026-06-01T09:15:00Z", contact: { id: "ct-2", name: "Bruno Lima", avatarUrl: null } },
  { id: "em-3", accountId: "ea-1", folder: "INBOX", customFolderId: null, threadId: "th-3", fromAddress: "financeiro@example.com", fromName: "Financeiro Acme", toAddress: "vendas@example.com", subject: "Nota fiscal de maio", bodyText: "Segue a nota fiscal referente a maio.", isRead: true, receivedAt: "2026-05-31T16:20:00Z", contact: null },
  { id: "em-4", accountId: "ea-1", folder: "SENT", customFolderId: null, threadId: "th-1", fromAddress: "vendas@example.com", fromName: "Vendas", toAddress: "ana@example.com", subject: "Proposta do plano anual", bodyText: "Oi, Ana! Segue a proposta com o desconto anual.", isRead: true, receivedAt: "2026-05-30T14:00:00Z", contact: { id: "ct-1", name: "Ana Souza", avatarUrl: null } },
];
const WA_GROUPS = [
  { id: "wg-1", jid: "120363000001@g.us", name: "Clientes VIP", customName: null, description: "Avisos e novidades para clientes VIP", ownerJid: null, participantCount: 18, syncedAt: "2026-06-01T12:00:00Z", lastMessageAt: "2026-06-01T11:55:00Z", lastMessagePreview: "Obrigado pelo retorno rápido!", lastMessageAuthor: "Carla Mendes", lastMessageFromMe: false, unreadCount: 3 },
  { id: "wg-2", jid: "120363000002@g.us", name: "Parceiros Sul", customName: "Parceiros — Região Sul", description: null, ownerJid: null, participantCount: 7, syncedAt: "2026-06-01T12:00:00Z", lastMessageAt: "2026-05-31T17:10:00Z", lastMessagePreview: "Reunião confirmada", lastMessageAuthor: null, lastMessageFromMe: true, unreadCount: 0 },
];
const WA_GROUP_MEMBERS = [
  { id: "gm-1", jid: "5511988880001@s.whatsapp.net", phone: "+5511988880001", name: "Carla Mendes", isAdmin: true, isSuperAdmin: false },
  { id: "gm-2", jid: "5511988880002@s.whatsapp.net", phone: "+5511988880002", name: "Diego Rocha", isAdmin: false, isSuperAdmin: false },
];
const WA_GROUP_MESSAGES = [
  { groupId: "wg-1", id: "gmsg-1", fromJid: "5511988880002@s.whatsapp.net", fromName: "Diego Rocha", fromPhone: "+5511988880002", fromMe: false, text: "Bom dia! A condição especial ainda vale essa semana?", messageType: "text", mediaUrl: null, mimeType: null, fileName: null, reactions: [], replyTo: null, canReact: true, createdAt: "2026-06-01T11:40:00Z" },
  { groupId: "wg-1", id: "gmsg-2", fromJid: "me", fromName: null, fromPhone: null, fromMe: true, text: "Vale sim, Diego! Até sexta.", messageType: "text", mediaUrl: null, mimeType: null, fileName: null, reactions: [{ emoji: "👍", from: "5511988880002@s.whatsapp.net", name: "Diego Rocha" }], replyTo: null, canReact: true, createdAt: "2026-06-01T11:50:00Z" },
  { groupId: "wg-1", id: "gmsg-3", fromJid: "5511988880001@s.whatsapp.net", fromName: "Carla Mendes", fromPhone: "+5511988880001", fromMe: false, text: "Obrigado pelo retorno rápido!", messageType: "text", mediaUrl: null, mimeType: null, fileName: null, reactions: [], replyTo: null, canReact: true, createdAt: "2026-06-01T11:55:00Z" },
];

const ORG = {
  id: "preview-org",
  name: "Bwipo",
  slug: "demo",
  plan: "PRO",
  logoUrl: null,
};

/* ── Tags ── */
const TAGS = [
  { id: "tag-1", name: "Quente",     color: "#ef4444" },
  { id: "tag-2", name: "VIP",        color: "#a855f7" },
  { id: "tag-3", name: "Novo lead",  color: "#3b82f6" },
  { id: "tag-4", name: "Reativar",   color: "#f59e0b" },
  { id: "tag-5", name: "Suporte",    color: "#06b6d4" },
  { id: "tag-6", name: "Parceiro",   color: "#10b981" },
];

/* ── Empresas ── */
const COMPANIES = [
  { id: "co-1", name: "Acme Tech",           domain: "acme.com",          industry: "Software",     size: "51-200",  phone: "+5511999990001", email: "contato@example.com",          address: "Av. Paulista, 1000 — São Paulo, SP",         cnpj: "12.345.678/0001-90", website: "https://acme.com",          createdAt: "2026-04-12T10:00:00Z", _count: { contacts: 14 } },
  { id: "co-2", name: "Globex Logistics",    domain: "globex.com.br",     industry: "Logística",    size: "201-500", phone: "+5511999990002", email: "comercial@example.com",   address: "Rod. Anhanguera, km 23 — Campinas, SP",     cnpj: "98.765.432/0001-10", website: "https://globex.com.br",     createdAt: "2026-03-28T10:00:00Z", _count: { contacts: 8  } },
  { id: "co-3", name: "Initech Consultoria", domain: "initech.com",       industry: "Consultoria",  size: "11-50",   phone: "+5511999990003", email: "hello@example.com",         address: "R. Augusta, 500 — São Paulo, SP",           cnpj: "11.222.333/0001-44", website: "https://initech.com",       createdAt: "2026-05-05T10:00:00Z", _count: { contacts: 5  } },
  { id: "co-4", name: "Umbrella Saúde",      domain: "umbrella.health",   industry: "Saúde",        size: "1000+",   phone: "+5511999990004", email: "parceiros@example.com", address: "Av. Atlântica, 200 — Rio de Janeiro, RJ",   cnpj: "55.666.777/0001-88", website: "https://umbrella.health",   createdAt: "2026-02-14T10:00:00Z", _count: { contacts: 22 } },
  { id: "co-5", name: "Pied Piper",          domain: "piedpiper.com",     industry: "Software",     size: "1-10",    phone: "+5511999990005", email: "hi@example.com",          address: "R. da Consolação, 1500 — São Paulo, SP",   cnpj: "22.333.444/0001-55", website: "https://piedpiper.com",     createdAt: "2026-05-20T10:00:00Z", _count: { contacts: 3  } },
  { id: "co-6", name: "Stellar Educação",    domain: "stellar.edu.br",    industry: "Educação",     size: "51-200",  phone: "+5511999990006", email: "contato@example.com",    address: "R. dos Inconfidentes, 800 — Belo Horizonte, MG", cnpj: "33.444.555/0001-66", website: "https://stellar.edu.br",   createdAt: "2026-01-10T10:00:00Z", _count: { contacts: 17 } },
];

/* ── Contatos ── */
const CONTACTS = [
  {
    id: "ct-1", name: "Ana Beatriz Costa",  email: "ana@example.com",          phone: "+5511999990007", avatarUrl: null,
    leadScore: 87, lifecycleStage: "QUALIFIED", cpf: "123.456.789-00", rg: "12.345.678-9", cep: "01310-100", addressNumber: "1000",
    birthDate: "1991-03-15", notes: "Tomadora de decisão. Quer demo técnica com o time de TI antes de fechar.",
    createdAt: "2026-05-25T14:00:00Z",
    company: { id: "co-1", name: "Acme Tech", domain: "acme.com" },
    tags: [TAGS[0], TAGS[1]],
    deals: [{ id: "dl-1", title: "Implantação CRM Acme", value: 48000, stageId: "st-3", stageName: "Proposta", productName: "CRM Pro" }],
    activities: [{ id: "atv-1", type: "CALL", title: "Follow-up Acme", scheduledAt: "2026-06-02T15:00:00Z", completedAt: null }],
  },
  {
    id: "ct-2", name: "Bruno Lima",         email: "bruno@example.com",   phone: "+5511999990008", avatarUrl: null,
    leadScore: 65, lifecycleStage: "LEAD", cpf: "234.567.890-11", rg: null, cep: "13010-050", addressNumber: "23",
    birthDate: "1986-07-22", notes: "Responsável por compras. Quer reduzir custo de frete.",
    createdAt: "2026-05-22T11:30:00Z",
    company: { id: "co-2", name: "Globex Logistics", domain: "globex.com.br" },
    tags: [TAGS[2]],
    deals: [{ id: "dl-2", title: "Renovação anual Globex", value: 120000, stageId: "st-4", stageName: "Negociação", productName: "ERP Lite" }],
    activities: [{ id: "atv-2", type: "MEETING", title: "Reunião kickoff Globex", scheduledAt: "2026-06-03T10:00:00Z", completedAt: null }],
  },
  {
    id: "ct-3", name: "Camila Rodrigues",   email: "camila.rodrigues@example.com",    phone: "+5511999990009", avatarUrl: null,
    leadScore: 42, lifecycleStage: "LEAD", cpf: null, rg: null, cep: "01305-000", addressNumber: "500",
    birthDate: "1994-11-30", notes: null,
    createdAt: "2026-05-18T09:15:00Z",
    company: { id: "co-3", name: "Initech Consultoria", domain: "initech.com" },
    tags: [TAGS[3]],
    deals: [{ id: "dl-3", title: "Consultoria Initech Q3", value: 32000, stageId: "st-2", stageName: "Qualificado", productName: "Consultoria" }],
    activities: [{ id: "atv-3", type: "TASK", title: "Preparar proposta Initech", scheduledAt: "2026-06-01T18:00:00Z", completedAt: null }],
  },
  {
    id: "ct-4", name: "Diego Almeida",      email: "diego@example.com", phone: "+5511999990010", avatarUrl: null,
    leadScore: 91, lifecycleStage: "CUSTOMER", cpf: "456.789.012-33", rg: "34.567.890-1", cep: "22010-000", addressNumber: "200",
    birthDate: "1980-02-10", notes: "Cliente desde 2024. Alto potencial de upsell para plano Enterprise.",
    createdAt: "2026-04-30T16:45:00Z",
    company: { id: "co-4", name: "Umbrella Saúde", domain: "umbrella.health" },
    tags: [TAGS[1]],
    deals: [{ id: "dl-4", title: "Upsell Umbrella Premium", value: 95000, stageId: "st-4", stageName: "Negociação", productName: "Enterprise" }],
    activities: [{ id: "atv-4", type: "EMAIL", title: "Enviar contrato Umbrella", scheduledAt: "2026-05-30T14:00:00Z", completedAt: "2026-05-30T14:30:00Z" }],
  },
  {
    id: "ct-5", name: "Eduarda Silva",      email: "eduarda@example.com", phone: "+5511999990011", avatarUrl: null,
    leadScore: 73, lifecycleStage: "QUALIFIED", cpf: null, rg: null, cep: "01308-200", addressNumber: "1500",
    birthDate: "1998-05-05", notes: "Startup em estágio inicial. Interesse em plano de entrada.",
    createdAt: "2026-05-28T08:00:00Z",
    company: { id: "co-5", name: "Pied Piper", domain: "piedpiper.com" },
    tags: [TAGS[0]],
    deals: [{ id: "dl-5", title: "Trial Pied Piper", value: 12000, stageId: "st-1", stageName: "Novo lead", productName: "Starter" }],
    activities: [],
  },
  {
    id: "ct-6", name: "Felipe Martins",     email: "felipe@example.com",       phone: "+5511999990012", avatarUrl: null,
    leadScore: 58, lifecycleStage: "LEAD", cpf: null, rg: null, cep: "01310-100", addressNumber: "1000",
    birthDate: "1992-09-18", notes: null,
    createdAt: "2026-05-15T13:20:00Z",
    company: { id: "co-1", name: "Acme Tech", domain: "acme.com" },
    tags: [],
    deals: [{ id: "dl-6", title: "Acme — módulo extra", value: 18500, stageId: "st-5", stageName: "Ganho", productName: "Add-on" }],
    activities: [],
  },
  {
    id: "ct-7", name: "Gabriela Sousa",     email: "gabi@example.com",    phone: "+5511999990013", avatarUrl: null,
    leadScore: 80, lifecycleStage: "CUSTOMER", cpf: "678.901.234-55", rg: null, cep: "13015-000", addressNumber: "89",
    birthDate: "1989-12-03", notes: "Renovou o contrato no mês passado. Satisfação alta.",
    createdAt: "2026-04-10T10:00:00Z",
    company: { id: "co-2", name: "Globex Logistics", domain: "globex.com.br" },
    tags: [TAGS[1], TAGS[3]],
    deals: [{ id: "dl-7", title: "Renovação Globex 2026", value: 85000, stageId: "st-5", stageName: "Ganho", productName: "ERP Lite" }],
    activities: [],
  },
  {
    id: "ct-8", name: "Henrique Pereira",   email: null,                    phone: "+5511999990014", avatarUrl: null,
    leadScore: null, lifecycleStage: null, cpf: null, rg: null, cep: null, addressNumber: null,
    birthDate: null, notes: null,
    createdAt: "2026-05-30T17:00:00Z",
    company: null,
    tags: [],
    deals: [],
    activities: [],
  },
  {
    id: "ct-9", name: "Isabela Ferreira",   email: "isabela@example.com", phone: "+5511999990015", avatarUrl: null,
    leadScore: 68, lifecycleStage: "QUALIFIED", cpf: "789.012.345-66", rg: null, cep: "30140-010", addressNumber: "800",
    birthDate: "1995-04-20", notes: "Responsável pela área pedagógica. Interesse em módulo de LMS.",
    createdAt: "2026-05-10T08:30:00Z",
    company: { id: "co-6", name: "Stellar Educação", domain: "stellar.edu.br" },
    tags: [TAGS[2], TAGS[5]],
    deals: [{ id: "dl-8", title: "LMS Stellar Educação", value: 67000, stageId: "st-3", stageName: "Proposta", productName: "LMS Pro" }],
    activities: [{ id: "atv-5", type: "MEETING", title: "Demo LMS Stellar", scheduledAt: "2026-06-04T14:00:00Z", completedAt: null }],
  },
  {
    id: "ct-10", name: "João Victor Nunes",  email: "joao@example.com",          phone: "+5511999990016", avatarUrl: null,
    leadScore: 52, lifecycleStage: "LEAD", cpf: null, rg: null, cep: "01310-100", addressNumber: "1000",
    birthDate: "1997-08-12", notes: null,
    createdAt: "2026-05-31T10:00:00Z",
    company: { id: "co-1", name: "Acme Tech", domain: "acme.com" },
    tags: [TAGS[3]],
    deals: [],
    activities: [],
  },
];

/* ── Canais ── */
const CHANNELS = [
  { id: "ch-1", name: "WhatsApp Vendas",    provider: "WHATSAPP_META", kind: "whatsapp",  isActive: true,  phone: "+5511999990017" },
  { id: "ch-2", name: "WhatsApp Suporte",   provider: "WHATSAPP_META", kind: "whatsapp",  isActive: true,  phone: "+5511999990018" },
  { id: "ch-3", name: "Instagram DMs",      provider: "INSTAGRAM",     kind: "instagram", isActive: true,  phone: null             },
  { id: "ch-4", name: "Chat do Site",       provider: "WEBCHAT",       kind: "webchat",   isActive: false, phone: null             },
];

/* ── Campanhas (lista /campaigns) — datas fixas, estado mutável em memória ── */
type MockCampaign = {
  id: string; number: number; name: string; status: string; type: "TEMPLATE" | "TEXT" | "AUTOMATION";
  channelId: string; segmentId: string | null; templateName: string | null; templateLanguage: string | null;
  textContent: string | null; sendRate: number; automationId: string | null;
  scheduledAt: string | null; startedAt: string | null; completedAt: string | null;
  totalRecipients: number; sentCount: number; deliveredCount: number; failedCount: number;
  readCount: number; repliedCount: number; createdAt: string; updatedAt: string;
  channel: { id: string; name: string; provider: string };
  segment: { id: string; name: string } | null;
  createdBy: { id: string; name: string };
};
const CAMP_CH = { id: "ch-1", name: "WhatsApp Vendas", provider: "WHATSAPP_META" };
const CAMP_CH2 = { id: "ch-2", name: "WhatsApp Suporte", provider: "WHATSAPP_META" };
const CAMP_BY = { id: "u-1", name: "Ana Souza" };
const CAMP_SEG = {
  clientes: { id: "seg-1", name: "Clientes ativos" },
  inativos: { id: "seg-2", name: "Inativos 90 dias" },
  leads: { id: "seg-3", name: "Leads do mês" },
};
function mkCampaign(o: Partial<MockCampaign> & Pick<MockCampaign, "id" | "number" | "name" | "status" | "type" | "createdAt">): MockCampaign {
  const channel = o.channel ?? CAMP_CH;
  return {
    channelId: channel.id, segmentId: o.segment?.id ?? null,
    templateName: null, templateLanguage: null, textContent: null, sendRate: 30, automationId: null,
    scheduledAt: null, startedAt: null, completedAt: null,
    totalRecipients: 0, sentCount: 0, deliveredCount: 0, failedCount: 0, readCount: 0, repliedCount: 0,
    updatedAt: o.createdAt, channel, segment: null, createdBy: CAMP_BY, ...o,
  };
}
let MOCK_CAMPAIGN_LIST: MockCampaign[] = [
  mkCampaign({ id: "camp-1", number: 1, name: "Rascunho — Oferta de aniversário", status: "DRAFT", type: "TEXT",
    textContent: "Olá {{nome}}, temos uma oferta especial de aniversário para você!", segment: CAMP_SEG.clientes,
    totalRecipients: 480, createdAt: "2026-12-14T13:20:00.000Z" }),
  mkCampaign({ id: "camp-2", number: 2, name: "Lançamento Verão 2027", status: "SCHEDULED", type: "TEMPLATE",
    templateName: "lancamento_verao", templateLanguage: "pt_BR", segment: CAMP_SEG.leads, sendRate: 40,
    scheduledAt: "2026-12-22T12:00:00.000Z", totalRecipients: 1320, createdAt: "2026-12-12T15:05:00.000Z", updatedAt: "2026-12-13T09:10:00.000Z" }),
  mkCampaign({ id: "camp-3", number: 3, name: "Reativação de inativos", status: "PROCESSING", type: "TEMPLATE",
    templateName: "reativacao_90d", templateLanguage: "pt_BR", segment: CAMP_SEG.inativos,
    startedAt: "2026-12-18T11:58:00.000Z", totalRecipients: 860, sentCount: 0, createdAt: "2026-12-18T11:50:00.000Z", updatedAt: "2026-12-18T11:58:00.000Z" }),
  mkCampaign({ id: "camp-4", number: 4, name: "Black Friday — últimas horas", status: "SENDING", type: "TEMPLATE",
    templateName: "black_friday_ultimas", templateLanguage: "pt_BR", segment: CAMP_SEG.clientes, sendRate: 60,
    startedAt: "2026-12-18T10:30:00.000Z", totalRecipients: 2400, sentCount: 1510, deliveredCount: 1432, failedCount: 38, readCount: 902, repliedCount: 117,
    createdAt: "2026-12-18T10:15:00.000Z", updatedAt: "2026-12-18T11:55:00.000Z" }),
  mkCampaign({ id: "camp-5", number: 5, name: "Pesquisa de satisfação", status: "PAUSED", type: "AUTOMATION",
    automationId: "auto-1", segment: CAMP_SEG.clientes, channel: CAMP_CH2,
    startedAt: "2026-12-17T14:00:00.000Z", totalRecipients: 700, sentCount: 310, deliveredCount: 296, failedCount: 9, readCount: 188, repliedCount: 64,
    createdAt: "2026-12-17T13:40:00.000Z", updatedAt: "2026-12-17T16:20:00.000Z" }),
  mkCampaign({ id: "camp-6", number: 6, name: "Aviso de manutenção", status: "COMPLETED", type: "TEXT",
    textContent: "Nosso sistema ficará indisponível amanhã das 2h às 4h para manutenção.", sendRate: 50,
    startedAt: "2026-12-10T09:00:00.000Z", completedAt: "2026-12-10T09:22:00.000Z", segment: CAMP_SEG.clientes, channel: CAMP_CH2,
    totalRecipients: 1100, sentCount: 1100, deliveredCount: 1071, failedCount: 29, readCount: 868, repliedCount: 52,
    createdAt: "2026-12-10T08:40:00.000Z", updatedAt: "2026-12-10T09:22:00.000Z" }),
  mkCampaign({ id: "camp-7", number: 7, name: "Convite webinar de dezembro", status: "CANCELLED", type: "TEMPLATE",
    templateName: "convite_webinar", templateLanguage: "pt_BR", segment: CAMP_SEG.leads,
    startedAt: "2026-12-05T13:00:00.000Z", completedAt: "2026-12-05T13:06:00.000Z",
    totalRecipients: 950, sentCount: 120, deliveredCount: 113, failedCount: 2, readCount: 61, repliedCount: 4,
    createdAt: "2026-12-05T12:30:00.000Z", updatedAt: "2026-12-05T13:06:00.000Z" }),
  mkCampaign({ id: "camp-8", number: 8, name: "Cobrança — faturas em aberto", status: "FAILED", type: "TEMPLATE",
    templateName: "fatura_em_aberto", templateLanguage: "pt_BR", segment: null, sendRate: 20,
    startedAt: "2026-12-03T15:00:00.000Z", completedAt: "2026-12-03T15:40:00.000Z",
    totalRecipients: 640, sentCount: 640, deliveredCount: 214, failedCount: 398, readCount: 140, repliedCount: 11,
    createdAt: "2026-12-03T14:30:00.000Z", updatedAt: "2026-12-03T15:40:00.000Z" }),
];
const CAMPAIGN_DELETABLE = ["DRAFT", "COMPLETED", "CANCELLED", "FAILED"];
function campaignErr(status: number, error: string) {
  return { __mockStatus: status, body: { error, message: error } };
}
function campaignId(u: URL) {
  return u.pathname.split("/")[3] ?? "";
}

/* ── Campanhas: assistente "Nova campanha" (/campaigns/new) ── */
// Formato que a tela lê em `GET /api/channels` (chave `channels`); `items` segue
// em CHANNELS para os outros leitores.
const CAMPAIGN_API_CHANNELS = [
  { id: "ch-1", name: "WhatsApp Vendas",    type: "WHATSAPP", provider: "META_CLOUD_API", status: "CONNECTED",    phoneNumber: "+5511999990017" },
  { id: "ch-2", name: "WhatsApp Suporte",   type: "WHATSAPP", provider: "META_CLOUD_API", status: "CONNECTED",    phoneNumber: "+5511999990018" },
  { id: "ch-3", name: "Instagram DMs",      type: "INSTAGRAM", provider: "INSTAGRAM",     status: "CONNECTED",    phoneNumber: null },
  { id: "ch-4", name: "Chat do Site",       type: "WEBCHAT",   provider: "WEBCHAT",       status: "DISCONNECTED", phoneNumber: null },
  { id: "ch-5", name: "WhatsApp Promoções", type: "WHATSAPP", provider: "BAILEYS_MD",     status: "CONNECTED",    phoneNumber: "+5511999990019" },
  { id: "ch-6", name: "WhatsApp Antigo",    type: "WHATSAPP", provider: "META_CLOUD_API", status: "DISCONNECTED", phoneNumber: "+5511999990020" },
];
const CAMPAIGN_SEGMENTS = [
  { id: "seg-1", name: "Clientes ativos",   filters: { lifecycleStage: "CUSTOMER", hasPhone: true } },
  { id: "seg-2", name: "Inativos 90 dias",  filters: { tagIds: ["tag-4"], hasPhone: true } },
  { id: "seg-3", name: "Leads do mês",      filters: { lifecycleStage: "LEAD", createdAfter: "2026-12-01", hasPhone: true } },
];
const CAMPAIGN_SAMPLE = [
  { id: "ct-1",  name: "Marina Alves",     phone: "+5511987650001" },
  { id: "ct-2",  name: "Carlos Mendes",    phone: "+5511987650002" },
  { id: "ct-3",  name: "Beatriz Nogueira", phone: "+5521987650003" },
  { id: "ct-4",  name: "Rafael Tavares",   phone: "+5531987650004" },
  { id: "ct-5",  name: "Juliana Prado",    phone: "+5541987650005" },
  { id: "ct-6",  name: "Thiago Rocha",     phone: "+5551987650006" },
  { id: "ct-7",  name: "Fernanda Lima",    phone: "+5561987650007" },
  { id: "ct-8",  name: "Gustavo Pires",    phone: "+5571987650008" },
  { id: "ct-9",  name: "Larissa Cunha",    phone: "+5581987650009" },
  { id: "ct-10", name: "Diego Ferraz",     phone: "+5591987650010" },
];
const CAMPAIGN_LIFECYCLE_FACTOR: Record<string, number> = {
  SUBSCRIBER: 0.2, LEAD: 0.33, MQL: 0.15, SQL: 0.1, OPPORTUNITY: 0.07, CUSTOMER: 0.18, EVANGELIST: 0,
};
/** Contagem determinística: cada filtro encolhe a audiência; Evangelist e data futura dão 0. */
function campaignAudienceCount(f: Record<string, unknown>): number {
  let n = f.hasPhone === false ? 2140 : 1860;
  const stage = typeof f.lifecycleStage === "string" ? f.lifecycleStage.toUpperCase() : "";
  if (stage) n *= CAMPAIGN_LIFECYCLE_FACTOR[stage] ?? 0.25;
  if (Array.isArray(f.tagIds)) for (let i = 0; i < f.tagIds.length; i++) n *= 0.6;
  if (typeof f.dealOwnerId === "string" && f.dealOwnerId) n *= 0.4;
  if (typeof f.pipelineId === "string" && f.pipelineId) n *= 0.5;
  if (Array.isArray(f.stageIds) && f.stageIds.length > 0) n *= 0.5;
  if (typeof f.createdAfter === "string" && f.createdAfter) {
    if (f.createdAfter.slice(0, 10) > "2026-12-18") return 0;
    n *= 0.7;
  }
  return n < 1 ? 0 : Math.max(1, Math.floor(n));
}

/* ── Stages / Pipelines ── */
// position e winProbability como no GET /api/pipelines real (stageSelect do backend); iguais às etapas do board abaixo.
const STAGES = [
  { id: "st-1", name: "Novo lead",   color: "#3b82f6", order: 1, position: 0, winProbability: 10 },
  { id: "st-2", name: "Qualificado", color: "#8b5cf6", order: 2, position: 1, winProbability: 35 },
  { id: "st-3", name: "Proposta",    color: "#f59e0b", order: 3, position: 2, winProbability: 60 },
  { id: "st-4", name: "Negociação",  color: "#10b981", order: 4, position: 3, winProbability: 85 },
  { id: "st-5", name: "Ganho",       color: "#22c55e", order: 5, position: 4, winProbability: 100 },
  { id: "st-6", name: "Perdido",     color: "#ef4444", order: 6, position: 5, winProbability: 0 },
];

// `number` é o que vai na URL (`?pipeline=1`), como na API. Sem ele o
// Dashboard escolhia o funil padrão, não conseguia gravá-lo na URL, lia a URL
// sem funil e escolhia de novo — laço (React #185, "Algo deu errado").
const PIPELINES = [
  { id: "pl-1", number: 1, name: "Pipeline Padrão", isDefault: true,  stages: STAGES },
  { id: "pl-2", number: 2, name: "Renovações",      isDefault: false, stages: [{ id: "st-21", name: "A renovar", color: "#3b82f6", order: 1 }] },
];

/* ── Deals ── */
const DEALS = [
  { id: "dl-1", title: "Implantação CRM Acme",      value: 48000,  stageId: "st-3", ownerId: "u-demo-gestor",  contactId: "ct-1",  companyId: "co-1", probability: 60,  expectedClose: "2026-06-15", tags: [TAGS[0]], updatedAt: "2026-05-30T10:00:00Z", lostReason: null },
  { id: "dl-2", title: "Renovação anual Globex",    value: 120000, stageId: "st-4", ownerId: "u-demo-agente-a",  contactId: "ct-2",  companyId: "co-2", probability: 85,  expectedClose: "2026-06-08", tags: [TAGS[1]], updatedAt: "2026-05-31T09:00:00Z", lostReason: null },
  { id: "dl-3", title: "Consultoria Initech Q3",    value: 32000,  stageId: "st-2", ownerId: "u-demo-gestor",  contactId: "ct-3",  companyId: "co-3", probability: 40,  expectedClose: "2026-07-20", tags: [TAGS[2]], updatedAt: "2026-05-28T14:00:00Z", lostReason: null },
  { id: "dl-4", title: "Upsell Umbrella Premium",   value: 95000,  stageId: "st-4", ownerId: "u-demo-agente-b",   contactId: "ct-4",  companyId: "co-4", probability: 75,  expectedClose: "2026-06-30", tags: [TAGS[1]], updatedAt: "2026-05-29T16:00:00Z", lostReason: null },
  { id: "dl-5", title: "Trial Pied Piper",          value: 12000,  stageId: "st-1", ownerId: "u-demo-agente-c",   contactId: "ct-5",  companyId: "co-5", probability: 20,  expectedClose: "2026-08-10", tags: [TAGS[2]], updatedAt: "2026-05-25T11:00:00Z", lostReason: null },
  { id: "dl-6", title: "Acme — módulo extra",       value: 18500,  stageId: "st-5", ownerId: "u-demo-gestor",  contactId: "ct-6",  companyId: "co-1", probability: 100, expectedClose: "2026-05-15", tags: [], updatedAt: "2026-05-15T17:00:00Z", lostReason: null },
  { id: "dl-7", title: "Renovação Globex 2026",     value: 85000,  stageId: "st-5", ownerId: "u-demo-agente-a",  contactId: "ct-7",  companyId: "co-2", probability: 100, expectedClose: "2026-05-01", tags: [TAGS[1]], updatedAt: "2026-05-01T12:00:00Z", lostReason: null },
  { id: "dl-8", title: "LMS Stellar Educação",      value: 67000,  stageId: "st-3", ownerId: "u-demo-agente-b",   contactId: "ct-9",  companyId: "co-6", probability: 55,  expectedClose: "2026-07-05", tags: [TAGS[5]], updatedAt: "2026-05-27T09:00:00Z", lostReason: null },
  { id: "dl-9", title: "CRM Initech (perdido)",     value: 25000,  stageId: "st-6", ownerId: "u-demo-gestor",  contactId: "ct-3",  companyId: "co-3", probability: 0,   expectedClose: "2026-05-20", tags: [], updatedAt: "2026-05-20T11:00:00Z", lostReason: "Preço acima do orçamento" },
];

/* ── Atividades ── */
/** Datas relativas a hoje (hora local), para a Lista de Tarefas mostrar Atrasadas, Manhã, Tarde e Amanhã. */
function mockAt(dayOffset: number, hh: number, mm = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
}

const ACTIVITIES = [
  { id: "atv-1", type: "CALL",    title: "Follow-up Acme",            description: "Ligar pra Ana Beatriz após envio da proposta", completed: false, scheduledAt: mockAt(0, 16), completedAt: null,                   createdAt: "2026-05-31T10:00:00Z", user: { id: "u-demo-gestor", name: "Gestor Demo", email: "gestor.demo@example.com", avatarUrl: null }, contact: { id: "ct-1", name: "Ana Beatriz Costa",  email: "ana@example.com"         }, deal: { id: "dl-1", title: "Implantação CRM Acme",     stageId: "st-3" } },
  { id: "atv-2", type: "MEETING", title: "Reunião kickoff Globex",    description: "Apresentação do time + cronograma",            completed: false, scheduledAt: mockAt(1, 10), completedAt: null,                   createdAt: "2026-05-30T12:00:00Z", user: { id: "u-demo-agente-a", name: "Agente Demo A",   email: "agente.a@example.com", avatarUrl: null }, contact: { id: "ct-2", name: "Bruno Lima",           email: "bruno@example.com"  }, deal: { id: "dl-2", title: "Renovação anual Globex",   stageId: "st-4" } },
  { id: "atv-3", type: "TASK",    title: "Preparar proposta Initech", description: null,                                           completed: false, scheduledAt: mockAt(-1, 18), completedAt: null,                   createdAt: "2026-05-29T09:00:00Z", user: { id: "u-demo-gestor", name: "Gestor Demo", email: "gestor.demo@example.com", avatarUrl: null }, contact: { id: "ct-3", name: "Camila Rodrigues",     email: "camila.rodrigues@example.com"   }, deal: { id: "dl-3", title: "Consultoria Initech Q3",   stageId: "st-2" } },
  { id: "atv-4", type: "EMAIL",   title: "Enviar contrato Umbrella",  description: "Anexar contrato + termo aditivo",              completed: true,  scheduledAt: mockAt(0, 9, 30), completedAt: mockAt(0, 9, 45), createdAt: "2026-05-29T10:00:00Z", user: { id: "u-demo-agente-b",  name: "Agente Demo B",  email: "agente.b@example.com",  avatarUrl: null }, contact: { id: "ct-4", name: "Diego Almeida",        email: "diego@example.com" }, deal: { id: "dl-4", title: "Upsell Umbrella Premium",  stageId: "st-4" } },
  { id: "atv-5", type: "MEETING", title: "Demo LMS Stellar",         description: "Demo do módulo LMS para equipe pedagógica",    completed: false, scheduledAt: mockAt(3, 14), completedAt: null,                   createdAt: "2026-05-28T08:00:00Z", user: { id: "u-demo-agente-c",  name: "Agente Demo C",    email: "agente.c@example.com",  avatarUrl: null }, contact: { id: "ct-9", name: "Isabela Ferreira",      email: "isabela@example.com" }, deal: { id: "dl-8", title: "LMS Stellar Educação",     stageId: "st-3" } },
  { id: "atv-6", type: "CALL",    title: "Qualificar Pied Piper",     description: "Confirmar budget e prazo de decisão",          completed: true,  scheduledAt: "2026-05-27T11:00:00Z", completedAt: "2026-05-27T11:22:00Z", createdAt: "2026-05-26T14:00:00Z", user: { id: "u-demo-gestor", name: "Gestor Demo", email: "gestor.demo@example.com", avatarUrl: null }, contact: { id: "ct-5", name: "Eduarda Silva",         email: "eduarda@example.com" }, deal: { id: "dl-5", title: "Trial Pied Piper",           stageId: "st-1" } },
  { id: "atv-7", type: "TASK",    title: "Onboarding João Victor",    description: null,                                           completed: false, scheduledAt: mockAt(0, 11), completedAt: null,                   createdAt: "2026-05-31T10:00:00Z", user: { id: "u-demo-agente-a", name: "Agente Demo A",   email: "agente.a@example.com", avatarUrl: null }, contact: { id: "ct-10", name: "João Victor Nunes",   email: "joao@example.com"        }, deal: null },
];

/* ── Conversas ── */
const CONVERSATIONS = [
  // OPEN — com mensagens não lidas — aba "entrada"
  {
    id: "cv-1", channel: "whatsapp", status: "OPEN",
    contact: { id: "ct-1", name: "Ana Beatriz Costa",  phone: "+5511999990007", email: "ana@example.com",          avatarUrl: null },
    assignedToId: "u-demo-gestor", assignedTo: { id: "u-demo-gestor", name: "Gestor Demo", email: "gestor.demo@example.com" },
    lastInboundAt: "2026-05-31T15:45:00Z", lastMessageAt: "2026-05-31T15:45:00Z",
    lastMessage: { preview: "Top! Manda a proposta por favor 🙏", direction: "in", status: "DELIVERED" },
    lastMessagePreview: { content: "Top! Manda a proposta por favor 🙏", messageType: "text", mediaUrl: null, direction: "in" },
    unreadCount: 2, tags: [TAGS[0], TAGS[1]], hasError: false, pinnedNoteId: null,
  },
  {
    id: "cv-2", channel: "whatsapp", status: "OPEN",
    contact: { id: "ct-2", name: "Bruno Lima",          phone: "+5511999990008", email: "bruno@example.com",   avatarUrl: null },
    assignedToId: "u-demo-agente-a", assignedTo: { id: "u-demo-agente-a", name: "Agente Demo A", email: "agente.a@example.com" },
    lastInboundAt: "2026-05-31T14:20:00Z", lastMessageAt: "2026-05-31T14:20:00Z",
    lastMessage: { preview: "Beleza, vou avaliar com o time e te retorno", direction: "out", status: "READ" },
    lastMessagePreview: { content: "Beleza, vou avaliar com o time e te retorno", messageType: "text", mediaUrl: null, direction: "out" },
    unreadCount: 0, tags: [TAGS[1]], hasError: false, pinnedNoteId: null,
  },
  // OPEN — sem atribuição — aba "entrada"
  {
    id: "cv-3", channel: "whatsapp", status: "OPEN",
    contact: { id: "ct-3", name: "Camila Rodrigues",    phone: "+5511999990009", email: "camila.rodrigues@example.com",    avatarUrl: null },
    assignedToId: null, assignedTo: null,
    lastInboundAt: "2026-05-31T09:10:00Z", lastMessageAt: "2026-05-31T09:10:00Z",
    lastMessage: { preview: "Bom dia, gostaria de saber mais sobre o produto", direction: "in", status: "DELIVERED" },
    lastMessagePreview: { content: "Bom dia, gostaria de saber mais sobre o produto", messageType: "text", mediaUrl: null, direction: "in" },
    unreadCount: 1, tags: [TAGS[2]], hasError: false, pinnedNoteId: null,
  },
  // PENDING — aba "esperando"
  {
    id: "cv-4", channel: "instagram", status: "PENDING",
    contact: { id: "ct-9", name: "Isabela Ferreira",    phone: "+5511999990015", email: "isabela@example.com", avatarUrl: null },
    assignedToId: "u-demo-agente-c", assignedTo: { id: "u-demo-agente-c", name: "Agente Demo C", email: "agente.c@example.com" },
    lastInboundAt: "2026-05-31T12:00:00Z", lastMessageAt: "2026-05-31T12:00:00Z",
    lastMessage: { preview: "Aguardando retorno do financeiro sobre o orçamento", direction: "in", status: "DELIVERED" },
    lastMessagePreview: { content: "Aguardando retorno do financeiro sobre o orçamento", messageType: "text", mediaUrl: null, direction: "in" },
    unreadCount: 3, tags: [TAGS[4]], hasError: false, pinnedNoteId: null,
  },
  // OPEN — com mensagens não lidas
  {
    id: "cv-5", channel: "whatsapp", status: "OPEN",
    contact: { id: "ct-5", name: "Eduarda Silva",       phone: "+5511999990011", email: "eduarda@example.com", avatarUrl: null },
    assignedToId: "u-demo-gestor", assignedTo: { id: "u-demo-gestor", name: "Gestor Demo", email: "gestor.demo@example.com" },
    lastInboundAt: "2026-05-30T11:00:00Z", lastMessageAt: "2026-05-30T11:00:00Z",
    lastMessage: { preview: "Estamos avaliando outras opções no momento", direction: "in", status: "DELIVERED" },
    lastMessagePreview: { content: "Estamos avaliando outras opções no momento", messageType: "text", mediaUrl: null, direction: "in" },
    unreadCount: 0, tags: [], hasError: false, pinnedNoteId: null,
  },
  // OPEN — respondida
  {
    id: "cv-6", channel: "whatsapp", status: "OPEN",
    contact: { id: "ct-6", name: "Felipe Martins",      phone: "+5511999990012", email: "felipe@example.com",       avatarUrl: null },
    assignedToId: "u-demo-agente-b", assignedTo: { id: "u-demo-agente-b", name: "Agente Demo B", email: "agente.b@example.com" },
    lastInboundAt: "2026-05-29T15:00:00Z", lastMessageAt: "2026-05-29T16:45:00Z",
    lastMessage: { preview: "Vou conferir e te aviso até sexta", direction: "out", status: "READ" },
    lastMessagePreview: { content: "Vou conferir e te aviso até sexta", messageType: "text", mediaUrl: null, direction: "out" },
    unreadCount: 0, tags: [TAGS[3]], hasError: false, pinnedNoteId: null,
  },
  // RESOLVED — aba "finalizados"
  {
    id: "cv-7", channel: "whatsapp", status: "RESOLVED",
    contact: { id: "ct-7", name: "Gabriela Sousa",      phone: "+5511999990013", email: "gabi@example.com",    avatarUrl: null },
    assignedToId: "u-demo-agente-a", assignedTo: { id: "u-demo-agente-a", name: "Agente Demo A", email: "agente.a@example.com" },
    lastInboundAt: "2026-05-28T10:15:00Z", lastMessageAt: "2026-05-28T10:15:00Z",
    lastMessage: { preview: "Renovamos sim, obrigada!", direction: "in", status: "DELIVERED" },
    lastMessagePreview: { content: "Renovamos sim, obrigada!", messageType: "text", mediaUrl: null, direction: "in" },
    unreadCount: 0, tags: [TAGS[1]], hasError: false, pinnedNoteId: null,
  },
  // OPEN + followUpAt — aba "resolvidos" (Acompanhar não encerra)
  {
    id: "cv-7b", channel: "whatsapp", status: "OPEN",
    followUpAt: "2026-06-01T09:00:00Z",
    contact: { id: "ct-7b", name: "Larissa Mendes",     phone: "+5511999990019", email: "larissa@example.com",      avatarUrl: null },
    assignedToId: "u-demo-gestor", assignedTo: { id: "u-demo-gestor", name: "Gestor Demo", email: "gestor.demo@example.com" },
    lastInboundAt: "2026-05-29T11:00:00Z", lastMessageAt: "2026-05-29T11:20:00Z",
    lastMessage: { preview: "Te retorno na próxima semana", direction: "out", status: "READ" },
    lastMessagePreview: { content: "Te retorno na próxima semana", messageType: "text", mediaUrl: null, direction: "out" },
    unreadCount: 0, tags: [TAGS[0]], hasError: false, pinnedNoteId: null,
  },
  // OPEN — sem leitura — lead novo
  {
    id: "cv-8", channel: "whatsapp", status: "OPEN",
    contact: { id: "ct-8", name: "Henrique Pereira",    phone: "+5511999990014", email: null,                    avatarUrl: null },
    assignedToId: null, assignedTo: null,
    lastInboundAt: "2026-05-31T17:00:00Z", lastMessageAt: "2026-05-31T17:00:00Z",
    lastMessage: { preview: "Olá! Quero saber mais sobre o CRM", direction: "in", status: "DELIVERED" },
    lastMessagePreview: { content: "Olá! Quero saber mais sobre o CRM", messageType: "text", mediaUrl: null, direction: "in" },
    unreadCount: 1, tags: [], hasError: false, pinnedNoteId: null,
  },
  // RESOLVED — aba "finalizados"
  {
    id: "cv-9", channel: "whatsapp", status: "RESOLVED",
    contact: { id: "ct-4", name: "Diego Almeida",       phone: "+5511999990010", email: "diego@example.com", avatarUrl: null },
    assignedToId: "u-demo-gestor", assignedTo: { id: "u-demo-gestor", name: "Gestor Demo", email: "gestor.demo@example.com" },
    lastInboundAt: "2026-05-30T18:30:00Z", lastMessageAt: "2026-05-30T18:30:00Z",
    lastMessage: { preview: "Perfeito, agendado pra amanhã 14h", direction: "out", status: "READ" },
    lastMessagePreview: { content: "Perfeito, agendado pra amanhã 14h", messageType: "text", mediaUrl: null, direction: "out" },
    unreadCount: 0, tags: [TAGS[1]], hasError: false, pinnedNoteId: null,
  },
  // OPEN — com erro de entrega — aba "erro"
  {
    id: "cv-10", channel: "whatsapp", status: "OPEN",
    contact: { id: "ct-10", name: "João Victor Nunes",  phone: "+5511999990016", email: "joao@example.com",          avatarUrl: null },
    assignedToId: "u-demo-gestor", assignedTo: { id: "u-demo-gestor", name: "Gestor Demo", email: "gestor.demo@example.com" },
    lastInboundAt: "2026-05-31T10:00:00Z", lastMessageAt: "2026-05-31T10:05:00Z",
    lastMessage: { preview: "Tentei ligar mas não atendeu", direction: "out", status: "FAILED" },
    lastMessagePreview: { content: "Tentei ligar mas não atendeu", messageType: "text", mediaUrl: null, direction: "out" },
    unreadCount: 0, tags: [TAGS[3]], hasError: true, pinnedNoteId: null,
  },
  // PENDING — instagram
  {
    id: "cv-11", channel: "instagram", status: "OPEN",
    contact: { id: "ct-9", name: "Isabela Ferreira",    phone: null,             email: "isabela@example.com", avatarUrl: null },
    assignedToId: "u-demo-agente-c", assignedTo: { id: "u-demo-agente-c", name: "Agente Demo C", email: "agente.c@example.com" },
    lastInboundAt: "2026-05-30T16:00:00Z", lastMessageAt: "2026-05-30T16:10:00Z",
    lastMessage: { preview: "Vi o post e quero mais info!", direction: "in", status: "DELIVERED" },
    lastMessagePreview: { content: "Vi o post e quero mais info!", messageType: "text", mediaUrl: null, direction: "in" },
    unreadCount: 2, tags: [TAGS[4]], hasError: false, pinnedNoteId: null,
  },
  // SNOOZED
  {
    id: "cv-12", channel: "whatsapp", status: "SNOOZED",
    contact: { id: "ct-2", name: "Bruno Lima",          phone: "+5511999990008", email: "bruno@example.com",   avatarUrl: null },
    assignedToId: "u-demo-agente-a", assignedTo: { id: "u-demo-agente-a", name: "Agente Demo A", email: "agente.a@example.com" },
    lastInboundAt: "2026-05-29T08:00:00Z", lastMessageAt: "2026-05-29T08:00:00Z",
    lastMessage: { preview: "Podemos falar segunda-feira?", direction: "in", status: "DELIVERED" },
    lastMessagePreview: { content: "Podemos falar segunda-feira?", messageType: "text", mediaUrl: null, direction: "in" },
    unreadCount: 0, tags: [TAGS[1]], hasError: false, pinnedNoteId: null,
  },
];

/* ── Mensagens por conversa ── */
function makeMessages(conversationId: string) {
  const conv = CONVERSATIONS.find((c) => c.id === conversationId) ?? CONVERSATIONS[0];
  const agentSender = { id: USER.id, name: USER.name, kind: "AGENT" as const };
  const contactSender = { id: conv.contact.id, name: conv.contact.name, kind: "CONTACT" as const };

  const base = [
    {
      id: `${conv.id}-m1`,
      conversationId: conv.id,
      direction: "in" as const,
      content: "Olá! Vi o material de vocês no LinkedIn e queria entender melhor a solução de CRM.",
      messageType: "text",
      private: false,
      status: "READ",
      createdAt: "2026-05-31T09:00:00Z",
      readAt: "2026-05-31T09:01:00Z",
      replyToId: null,
      reactions: [],
      media: null,
      sender: contactSender,
      metaError: null,
    },
    {
      id: `${conv.id}-m2`,
      conversationId: conv.id,
      direction: "out" as const,
      content: "Oi! Obrigado pelo contato 😊 Trabalhamos com CRM completo para times comerciais. Você quer agendar 15 minutos essa semana para uma conversa rápida?",
      messageType: "text",
      private: false,
      status: "READ",
      createdAt: "2026-05-31T09:05:00Z",
      readAt: "2026-05-31T09:06:00Z",
      replyToId: null,
      reactions: [{ emoji: "👍", count: 1, byMe: false, users: [{ id: conv.contact.id, name: conv.contact.name }] }],
      media: null,
      sender: agentSender,
      metaError: null,
    },
    {
      id: `${conv.id}-m3`,
      conversationId: conv.id,
      direction: "in" as const,
      content: "Perfeito! Pode mandar uns horários?",
      messageType: "text",
      private: false,
      status: "READ",
      createdAt: "2026-05-31T09:10:00Z",
      readAt: "2026-05-31T09:11:00Z",
      replyToId: null,
      reactions: [],
      media: null,
      sender: contactSender,
      metaError: null,
    },
    {
      id: `${conv.id}-m4`,
      conversationId: conv.id,
      direction: "out" as const,
      content: "Claro! Tenho disponibilidade quinta às 14h, sexta às 10h ou 16h. Qual te atende melhor?",
      messageType: "text",
      private: false,
      status: "READ",
      createdAt: "2026-05-31T09:12:00Z",
      readAt: "2026-05-31T09:13:00Z",
      replyToId: null,
      reactions: [],
      media: null,
      sender: agentSender,
      metaError: null,
    },
    // Nota interna
    {
      id: `${conv.id}-m5`,
      conversationId: conv.id,
      direction: "out" as const,
      content: "Lembrar de enviar deck de produto antes da reunião. Cliente tem perfil técnico.",
      messageType: "note",
      private: true,
      status: "SENT",
      createdAt: "2026-05-31T09:15:00Z",
      readAt: null,
      replyToId: null,
      reactions: [],
      media: null,
      sender: agentSender,
      metaError: null,
    },
    // Mensagem de áudio (sem arquivo real)
    {
      id: `${conv.id}-m6`,
      conversationId: conv.id,
      direction: "in" as const,
      content: "",
      messageType: "audio",
      private: false,
      status: "DELIVERED",
      createdAt: "2026-05-31T09:20:00Z",
      readAt: null,
      replyToId: null,
      reactions: [],
      media: {
        url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
        mimeType: "audio/ogg",
        fileName: "audio-001.ogg",
        duration: 14,
        transcript: "Quinta às 14h está ótimo pra mim!",
      },
      sender: contactSender,
      metaError: null,
    },
    // Mensagem de imagem
    {
      id: `${conv.id}-m7`,
      conversationId: conv.id,
      direction: "out" as const,
      content: "Segue o deck de apresentação do produto 👆",
      messageType: "image",
      private: false,
      status: "READ",
      createdAt: "2026-05-31T09:25:00Z",
      readAt: "2026-05-31T09:26:00Z",
      replyToId: null,
      reactions: [],
      media: {
        url: "https://placehold.co/600x400/3b82f6/ffffff?text=Deck+Bwipo",
        mimeType: "image/png",
        fileName: "deck-demo.png",
        duration: null,
        transcript: null,
      },
      sender: agentSender,
      metaError: null,
    },
    // Mensagem do sistema
    {
      id: `${conv.id}-m8`,
      conversationId: conv.id,
      direction: "system" as const,
      content: "Conversa atribuída a Gestor Demo",
      messageType: "text",
      private: false,
      status: "SENT",
      createdAt: "2026-05-31T09:30:00Z",
      readAt: null,
      replyToId: null,
      reactions: [],
      media: null,
      sender: { id: "system", name: "Sistema", kind: "SYSTEM" as const },
      metaError: null,
    },
    // Última mensagem real da conversa
    {
      id: `${conv.id}-m9`,
      conversationId: conv.id,
      direction: conv.lastMessage.direction === "in" ? "in" as const : "out" as const,
      content: conv.lastMessage.preview,
      messageType: "text",
      private: false,
      status: conv.lastMessage.status,
      createdAt: conv.lastMessageAt ?? "2026-05-31T15:45:00Z",
      readAt: conv.lastMessage.status === "READ" ? conv.lastMessageAt : null,
      replyToId: null,
      reactions: [],
      media: null,
      sender: conv.lastMessage.direction === "in" ? contactSender : agentSender,
      metaError: conv.hasError ? "131026: Message undeliverable" : null,
    },
  ];
  return base;
}

/* ── Automações ── */
/* ── Automations (dados reais anonimizados) ── */
const AUTOMATIONS = [
  {
    id: "au-3001",
    name: "Boas-vindas e qualificação no WhatsApp",
    description: "Mensagem automática ao entrar lead via WhatsApp",
    triggerType: "message_received",
    triggerConfig: { channel: "WHATSAPP", __rfPos: { x: 80, y: 80 } },
    active: true,
    executionCount: 312,
    createdAt: "2026-03-10T10:00:00Z",
    updatedAt: "2026-05-20T08:00:00Z",
    stepCount: 8,
    steps: [
      { id: "as-3001a", automationId: "au-3001", type: "business_hours", position: 1, config: { nextStepId: "as-3001b", elseStepId: "as-3001c", __hasExplicitEdges: true, __rfPos: { x: 560, y: 145 } } },
      { id: "as-3001b", automationId: "au-3001", type: "send_whatsapp_message", position: 2, config: { content: "Olá, {{nome}}! Que bom ter você por aqui. Como podemos ajudar?", nextStepId: "as-3001d", __hasExplicitEdges: true, __rfPos: { x: 1040, y: 40 } } },
      { id: "as-3001c", automationId: "au-3001", type: "send_whatsapp_message", position: 3, config: { content: "Retornamos às 8h.", nextStepId: "__none__", __hasExplicitEdges: true, __rfPos: { x: 1040, y: 420 } } },
      { id: "as-3001d", automationId: "au-3001", type: "wait_for_reply", position: 4, config: { timeoutMs: 600000, receivedGotoStepId: "as-3001e", timeoutGotoStepId: "as-3001f", __hasExplicitEdges: true, __rfPos: { x: 1520, y: 80 } } },
      { id: "as-3001e", automationId: "au-3001", type: "condition", position: 5, config: { branches: [{ id: "b1", label: "Quer comprar", rules: [{ field: "message", op: "contains", value: "comprar" }], nextStepId: "as-3001g" }], elseStepId: "as-3001f", __hasExplicitEdges: true, __rfPos: { x: 2000, y: 20 } } },
      { id: "as-3001f", automationId: "au-3001", type: "create_activity", position: 6, config: { type: "TASK", title: "Retomar contato", nextStepId: "__none__", __hasExplicitEdges: true, __rfPos: { x: 2480, y: 380 } } },
      { id: "as-3001g", automationId: "au-3001", type: "add_tag", position: 7, config: { tagName: "Lead quente", nextStepId: "as-3001h", __hasExplicitEdges: true, __rfPos: { x: 2480, y: 40 } } },
      { id: "as-3001h", automationId: "au-3001", type: "finish", position: 8, config: { __hasExplicitEdges: true, __rfPos: { x: 2960, y: 60 } } },
    ],
  },
  {
    id: "au-3002",
    name: "Follow-up proposta",
    description: "Cobra retorno 2 dias após envio da proposta",
    triggerType: "DEAL_STAGE_CHANGED",
    triggerConfig: { stageId: "stg-3" },
    active: true,
    executionCount: 88,
    createdAt: "2026-04-02T10:00:00Z",
    updatedAt: "2026-05-18T15:30:00Z",
    stepCount: 3,
    steps: [
      { id: "as-3002a", automationId: "au-3002", type: "WAIT",         config: { delay: 48, unit: "hours" },                                position: 1 },
      { id: "as-3002b", automationId: "au-3002", type: "SEND_MESSAGE", config: { templateId: "tpl-followup", channel: "WHATSAPP" },         position: 2 },
      { id: "as-3002c", automationId: "au-3002", type: "ADD_TAG",      config: { tagId: "tag-4" },                                          position: 3 },
    ],
  },
  {
    id: "au-3003",
    name: "Reativação inativos",
    description: "Dispara para contatos sem interação há 30 dias",
    triggerType: "SCHEDULE",
    triggerConfig: { cron: "0 9 * * 1" },
    active: false,
    executionCount: 0,
    createdAt: "2026-02-15T10:00:00Z",
    updatedAt: "2026-05-01T12:00:00Z",
    stepCount: 5,
    steps: [
      { id: "as-3003a", automationId: "au-3003", type: "FILTER",          config: { idleDays: 30 },                                         position: 1 },
      { id: "as-3003b", automationId: "au-3003", type: "ADD_TAG",         config: { tagId: "tag-4" },                                       position: 2 },
      { id: "as-3003c", automationId: "au-3003", type: "SEND_MESSAGE",    config: { templateId: "tpl-reactivate" },                         position: 3 },
      { id: "as-3003d", automationId: "au-3003", type: "WAIT",            config: { delay: 72, unit: "hours" },                             position: 4 },
      { id: "as-3003e", automationId: "au-3003", type: "CREATE_ACTIVITY", config: { type: "TASK", title: "Verificar reativação" },          position: 5 },
    ],
  },
];

/** Shape de /api/automations/:id/stats, para a automação au-3001. */
const AUTOMATION_STATS = {
  trigger: { STARTED: 1310, COMPLETED: 1256, FAILED: 28 },
  steps: {
    "as-3001a": { stepType: "business_hours", success: 1284, failed: 0, skipped: 0 },
    "as-3001b": { stepType: "send_whatsapp_message", success: 996, failed: 14, skipped: 0 },
    "as-3001c": { stepType: "send_whatsapp_message", success: 260, failed: 14, skipped: 0 },
    "as-3001d": { stepType: "wait_for_reply", success: 982, failed: 0, skipped: 14 },
    "as-3001e": { stepType: "condition", success: 701, failed: 0, skipped: 0 },
    "as-3001f": { stepType: "create_activity", success: 630, failed: 0, skipped: 0 },
    "as-3001g": { stepType: "add_tag", success: 352, failed: 0, skipped: 0 },
    "as-3001h": { stepType: "finish", success: 352, failed: 0, skipped: 0 },
  },
  routes: {
    "as-3001a": { true: 1010, false: 274 },
    "as-3001d": { received: 701, timeout: 281 },
    "as-3001e": { "branch:b1": 352, else: 349 },
  },
};

/* ── Contacts list (shape de /api/contacts — dados reais anonimizados) ── */
const CONTACTS_LIST = [
  { id: "ct-1001", name: "Ana Beatriz Ferreira", email: "ana.ferreira@example.com", phone: "+5511999990020", avatarUrl: null, leadScore: 87, lifecycleStage: "OPPORTUNITY", createdAt: "2026-05-22T13:40:00Z", company: { id: "co-6", name: "Stellar Educação", domain: "stellar.edu.br" }, tags: [TAGS[0], TAGS[1]] },
  { id: "ct-1002", name: "Carlos Eduardo Lima",   email: "carlos.lima@example.com",           phone: "+5511999990021", avatarUrl: null, leadScore: 64, lifecycleStage: "LEAD",        createdAt: "2026-05-19T09:10:00Z", company: { id: "co-1", name: "Acme Tech",        domain: "acme.com"       }, tags: [TAGS[2]] },
  { id: "ct-1003", name: "Patrícia Gomes",        email: "patricia@example.com",          phone: "+5511999990022", avatarUrl: null, leadScore: 42, lifecycleStage: "CUSTOMER",   createdAt: "2026-04-30T16:05:00Z", company: { id: "co-2", name: "Globex Logistics", domain: "globex.com.br"  }, tags: [TAGS[5]] },
  { id: "ct-1004", name: "Rafael Monteiro",       email: null,                              phone: "+5511999990023", avatarUrl: null, leadScore: null, lifecycleStage: "LEAD",     createdAt: "2026-05-25T11:22:00Z", company: null,                                                                   tags: [] },
];

/* ── Companies list (shape de /api/companies — dados reais anonimizados) ── */
const COMPANIES_LIST = [
  { id: "co-1", name: "Acme Tech",        domain: "acme.com",       industry: "Software",  size: "51-200",  phone: "+5511999990001", address: "Av. Paulista, 1000 — São Paulo, SP",                 createdAt: "2026-04-12T10:00:00Z", _count: { contacts: 14 } },
  { id: "co-2", name: "Globex Logistics", domain: "globex.com.br",  industry: "Logística", size: "201-500", phone: "+5511999990002", address: "Rod. Anhanguera, km 23 — Campinas, SP",              createdAt: "2026-03-28T10:00:00Z", _count: { contacts: 8  } },
  { id: "co-6", name: "Stellar Educação", domain: "stellar.edu.br", industry: "Educação",  size: "51-200",  phone: "+5511999990006", address: "R. dos Inconfidentes, 800 — Belo Horizonte, MG",    createdAt: "2026-01-10T10:00:00Z", _count: { contacts: 17 } },
];

/* ── Board (shape de /api/pipelines/:id/board — dados reais anonimizados) ── */
const BOARD_STAGES = [
  {
    id: "st-1", name: "Novo lead", color: "#3b82f6", position: 0, winProbability: 10, rottingDays: 7, isIncoming: true, totalCount: 2,
    deals: [
      { id: "dl-2001", number: 2001, title: "Plano Anual — Stellar",  value: 28500,  status: "OPEN", position: 0, expectedClose: "2026-06-30T00:00:00Z", createdAt: "2026-05-22T13:40:00Z", updatedAt: "2026-05-28T10:00:00Z", isRotting: false, priority: "HIGH",   contact: { id: "ct-1001", name: "Ana Beatriz Ferreira", email: "ana.ferreira@example.com", phone: "+5511999990020", avatarUrl: null }, owner: { id: "u-demo-agente-a", name: "Agente Demo A",  avatarUrl: null }, lastMessage: { content: "Pode me enviar a proposta?",                 createdAt: "2026-05-28T09:55:00Z", direction: "INBOUND" }, channel: "WHATSAPP", productName: "Plano Anual EAD",  productType: "SERVICE", tags: [TAGS[0]], pendingActivities: 2, hasOverdueActivity: false, unreadCount: 1 },
      { id: "dl-2002", number: 2002, title: "Licenças — Acme Tech",   value: 12000,  status: "OPEN", position: 1, expectedClose: null,                   createdAt: "2026-05-19T09:10:00Z", updatedAt: "2026-05-26T14:00:00Z", isRotting: true,  priority: "MEDIUM", contact: { id: "ct-1002", name: "Carlos Eduardo Lima",  email: "carlos.lima@example.com",           phone: "+5511999990021", avatarUrl: null }, owner: { id: "u-demo-agente-b",  name: "Agente Demo B", avatarUrl: null }, lastMessage: null,                                                                                                channel: "EMAIL",    productName: null,            productType: null,      tags: [],        pendingActivities: 0, hasOverdueActivity: true,  unreadCount: 0 },
    ],
  },
  {
    id: "st-2", name: "Qualificado", color: "#8b5cf6", position: 1, winProbability: 35, rottingDays: 10, totalCount: 1,
    deals: [
      { id: "dl-2003", number: 2003, title: "Consultoria — Globex",   value: 45000,  status: "OPEN", position: 0, expectedClose: "2026-07-15T00:00:00Z", createdAt: "2026-04-30T16:05:00Z", updatedAt: "2026-05-27T11:30:00Z", isRotting: false, priority: "HIGH",   contact: { id: "ct-1003", name: "Patrícia Gomes",       email: "patricia@example.com",          phone: "+5511999990022", avatarUrl: null }, owner: { id: "u-demo-gestor", name: "Gestor Demo", avatarUrl: null }, lastMessage: { content: "Fechado, vamos seguir!",                    createdAt: "2026-05-27T11:25:00Z", direction: "INBOUND" }, channel: "WHATSAPP", productName: "Consultoria EaD", productType: "SERVICE", tags: [TAGS[1]], pendingActivities: 1, hasOverdueActivity: false, unreadCount: 0 },
    ],
  },
  { id: "st-3", name: "Proposta",   color: "#f59e0b", position: 2, winProbability: 60, rottingDays: 14, totalCount: 0, deals: [] },
  { id: "st-4", name: "Negociação", color: "#10b981", position: 3, winProbability: 85, rottingDays: 21, totalCount: 0, deals: [] },
  { id: "st-5", name: "Ganho",      color: "#22c55e", isWon: true, position: 4, winProbability: 100, rottingDays: 0, totalCount: 0, deals: [] },
  { id: "st-6", name: "Perdido",    color: "#ef4444", isLost: true, position: 5, winProbability: 0, rottingDays: 0, totalCount: 0, deals: [] },
];

/* ── Quick replies ── */
const QUICK_REPLIES = [
  { id: "qr-1", shortcut: "/oi",       content: "Olá! Tudo bem? Como posso te ajudar hoje? 😊" },
  { id: "qr-2", shortcut: "/proposta", content: "Acabei de enviar a proposta comercial para o seu e-mail. Qualquer dúvida, é só falar!" },
  { id: "qr-3", shortcut: "/agendou",  content: "Confirmado! Reunião agendada para {{data}}. Te mando um lembrete antes 👍" },
  { id: "qr-4", shortcut: "/obrigado", content: "Obrigado pelo contato! Estou à disposição." },
  { id: "qr-5", shortcut: "/horarios", content: "Tenho disponibilidade:\n• Quinta às 14h\n• Sexta às 10h\n• Sexta às 16h\nQual te atende melhor?" },
];

/* ── Templates Internos do CRM ── */
const INTERNAL_TEMPLATES = [
  {
    id: "it-1",
    name: "Boas-vindas ao lead",
    content: "Olá, {{contato.nome}}! Tudo bem? 😊 Sou o {{agente.nome}}, do time {{organizacao.nome}}. Vi que você demonstrou interesse e estou aqui para ajudar. Como posso te auxiliar?",
    category: "Vendas",
    channelType: null,
    language: "pt_BR",
    status: "ACTIVE",
  },
  {
    id: "it-2",
    name: "Apresentação do produto",
    content: "Olá, {{contato.nome}}! Obrigado pelo seu interesse. Nossa solução foi desenvolvida especialmente para empresas como a sua. Posso te apresentar as principais funcionalidades em uma chamada rápida de 15 minutos?",
    category: "Vendas",
    channelType: null,
    language: "pt_BR",
    status: "ACTIVE",
  },
  {
    id: "it-3",
    name: "Follow-up pós-reunião",
    content: "Olá, {{contato.nome}}! Foi um prazer conversar com você hoje. Conforme combinamos, segue o resumo dos próximos passos:\n\n1. Envio da proposta até {{data}}\n2. Reunião de alinhamento técnico\n3. Aprovação e assinatura\n\nQualquer dúvida, estou à disposição!",
    category: "Vendas",
    channelType: null,
    language: "pt_BR",
    status: "ACTIVE",
  },
  {
    id: "it-4",
    name: "Envio de proposta",
    content: "Olá, {{contato.nome}}! Conforme combinado, segue a proposta comercial referente ao negócio \"{{negocio.titulo}}\". Valor: R$ {{negocio.valor}}. Caso tenha alguma dúvida ou queira ajustar algo, é só falar. Estamos aqui para encontrar a melhor solução para você!",
    category: "Vendas",
    channelType: null,
    language: "pt_BR",
    status: "ACTIVE",
  },
  {
    id: "it-5",
    name: "Reativação de lead frio",
    content: "Oi, {{contato.nome}}! Faz algum tempo que não conversamos e queria saber como você está. Temos novidades e melhorias que podem fazer toda a diferença para o seu negócio. Posso te contar mais?",
    category: "Vendas",
    channelType: null,
    language: "pt_BR",
    status: "ACTIVE",
  },
  {
    id: "it-6",
    name: "Suporte - Abertura de chamado",
    content: "Olá, {{contato.nome}}! Recebi sua solicitação e já estou analisando. Em breve retorno com uma solução. Número de protocolo: #{{data}}. Obrigado pela paciência!",
    category: "Suporte",
    channelType: null,
    language: "pt_BR",
    status: "ACTIVE",
  },
  {
    id: "it-7",
    name: "Suporte - Resolução",
    content: "Olá, {{contato.nome}}! Sua solicitação foi resolvida com sucesso. Caso precise de mais alguma coisa, é só entrar em contato. Ficamos à disposição!",
    category: "Suporte",
    channelType: null,
    language: "pt_BR",
    status: "ACTIVE",
  },
  {
    id: "it-8",
    name: "Confirmação de reunião",
    content: "Oi, {{contato.nome}}! Passando para confirmar nossa reunião amanhã. Qualquer imprevisto, pode me avisar com antecedência. Até lá! 🗓️",
    category: "Agenda",
    channelType: null,
    language: "pt_BR",
    status: "ACTIVE",
  },
];

/* ── Templates WhatsApp ── */
const WA_TEMPLATES = [
  { id: "tpl-1", name: "boas_vindas",    category: "MARKETING",  language: "pt_BR", body: "Olá {{1}}, seja bem-vindo(a) ao Bwipo! Como posso ajudar?" },
  { id: "tpl-2", name: "envio_proposta", category: "UTILITY",    language: "pt_BR", body: "Oi {{1}}, segue a proposta comercial que combinamos. Qualquer dúvida, estou aqui!" },
  { id: "tpl-3", name: "followup_48h",   category: "UTILITY",    language: "pt_BR", body: "Oi {{1}}, passando para saber se teve chance de avaliar nossa proposta. 😊" },
  { id: "tpl-4", name: "reativacao",     category: "MARKETING",  language: "pt_BR", body: "Olá {{1}}, faz um tempo que não conversamos. Temos novidades que podem te interessar!" },
  { id: "tpl-5", name: "confirma_reuniao", category: "UTILITY",  language: "pt_BR", body: "Confirmado! Reunião marcada para {{1}} às {{2}}. Até lá 🗓️" },
];

/* Aprovados (`/api/whatsapp-template-configs/approved`): os de WA_TEMPLATES + os campos reais. */
const WA_APPROVED_TEMPLATES = [
  ...WA_TEMPLATES.map((t) => {
    const keys = Array.from(new Set(Array.from(t.body.matchAll(/\{\{(\w+)\}\}/g), (m) => m[1])));
    return {
      ...t,
      metaTemplateName: t.name,
      metaTemplateId: `meta-${t.id}`,
      label: t.name,
      status: "APPROVED",
      bodyPreview: t.body,
      headerPreview: null,
      headerFormat: "NONE",
      buttons: [] as { type: string; text: string; url: string | null }[],
      operatorVariables: keys.map((key, i) => ({
        key, component: "body", label: i === 0 ? "Nome do cliente" : "Valor", example: i === 0 ? "Marina" : "sexta",
        ...(key === "1" && t.name !== "confirma_reuniao" ? { crmField: "{{contact.name|first_name}}" } : {}),
      })),
    };
  }),
  { id: "tpl-6", name: "aviso_sem_variavel", category: "UTILITY", language: "pt_BR", body: "Nosso atendimento funciona de segunda a sexta, das 9h às 18h.",
    metaTemplateName: "aviso_sem_variavel", metaTemplateId: "meta-tpl-6", label: "aviso_sem_variavel", status: "APPROVED",
    bodyPreview: "Nosso atendimento funciona de segunda a sexta, das 9h às 18h.", headerPreview: null, headerFormat: "NONE",
    buttons: [{ type: "QUICK_REPLY", text: "Falar com atendente", url: null }], operatorVariables: [] },
  { id: "tpl-7", name: "lancamento_verao", category: "MARKETING", language: "pt_BR", body: "Olá {{1}}, a coleção Verão 2027 chegou! Confira as novidades.",
    metaTemplateName: "lancamento_verao", metaTemplateId: "meta-tpl-7", label: "lancamento_verao", status: "APPROVED",
    bodyPreview: "Olá {{1}}, a coleção Verão 2027 chegou! Confira as novidades.", headerPreview: null, headerFormat: "IMAGE",
    headerExampleUrl: "/image.png", buttons: [],
    operatorVariables: [{ key: "1", component: "body", label: "Nome do cliente", example: "Marina", crmField: "{{contact.name|first_name}}" }] },
  { id: "tpl-8", name: "rastreio_pedido", category: "UTILITY", language: "pt_BR", body: "Oi {{1}}, seu pedido saiu para entrega. Acompanhe pelo botão abaixo.",
    metaTemplateName: "rastreio_pedido", metaTemplateId: "meta-tpl-8", label: "rastreio_pedido", status: "APPROVED",
    bodyPreview: "Oi {{1}}, seu pedido saiu para entrega. Acompanhe pelo botão abaixo.", headerPreview: null, headerFormat: "NONE",
    buttons: [{ type: "URL", text: "Acompanhar pedido", url: "https://example.com/pedido/{{1}}" }],
    operatorVariables: [{ key: "1", component: "body", label: "Nome do cliente", example: "Marina", crmField: "{{contact.name|first_name}}" }] },
  { id: "tpl-9", name: "boas_vindas", category: "MARKETING", language: "en_US", body: "Hi {{1}}, welcome to Bwipo!",
    metaTemplateName: "boas_vindas", metaTemplateId: "meta-tpl-9", label: "boas_vindas", status: "APPROVED",
    bodyPreview: "Hi {{1}}, welcome to Bwipo!", headerPreview: null, headerFormat: "NONE", buttons: [],
    operatorVariables: [{ key: "1", component: "body", label: "Customer name", example: "Marina", crmField: "{{contact.name|first_name}}" }] },
];

/* ── Analytics: Dashboard ── */
const DEALS_OVERVIEW = {
  stages: [
    { id: "st-1", name: "Novo lead",   color: "#3b82f6", count: 18, value: 245000, entered: 32, exited: 14, lost: 4,  won: 0  },
    { id: "st-2", name: "Qualificado", color: "#8b5cf6", count: 12, value: 198000, entered: 14, exited: 10, lost: 3,  won: 0  },
    { id: "st-3", name: "Proposta",    color: "#f59e0b", count:  8, value: 380000, entered: 10, exited:  7, lost: 2,  won: 0  },
    { id: "st-4", name: "Negociação",  color: "#10b981", count:  5, value: 425000, entered:  7, exited:  5, lost: 1,  won: 4  },
    { id: "st-5", name: "Ganho",       color: "#22c55e", count: 11, value: 685000, entered: 11, exited:  0, lost: 0,  won: 11 },
    { id: "st-6", name: "Perdido",     color: "#ef4444", count:  7, value:      0, entered:  7, exited:  0, lost: 7,  won: 0  },
  ],
  summary: {
    totalValue: 1933000,
    totalDeals: 61,
    winRate: 73,
    avgTicket: 31688,
    deltas: { winRate: 5, avgTicket: 12 },
  },
};

/* ═══════════════════════════════════════════════════════════════════
   RBAC v2 FIXTURES
══════════════════════════════════════════════════════════════════ */

const ROLES = [
  {
    id: "role-admin",   name: "ADMIN",   description: "Acesso total à plataforma", isSystem: true,  systemPreset: "ADMIN",
    permissions: ["*"],
    _count: { assignments: 1, groups: 0 },
    _members: [{ id: "u-demo-gestor", name: "Gestor Demo", email: "gestor.demo@example.com", avatarUrl: null }],
  },
  {
    id: "role-manager", name: "MANAGER", description: "Gestão de times e negócios", isSystem: true,  systemPreset: "MANAGER",
    permissions: ["deal:view_all","deal:create","deal:edit","deal:import","deal:export","conversation:view_all","conversation:assign","conversation:close","contact:view","contact:create","contact:edit","group:view","report:view"],
    _count: { assignments: 0, groups: 0 },
    _members: [],
  },
  {
    id: "role-member",  name: "MEMBER",  description: "Atendimento e negócios próprios", isSystem: true,  systemPreset: "MEMBER",
    permissions: ["deal:view_own","deal:create","deal:edit","conversation:view_own","conversation:view_unassigned","conversation:assign","contact:view","contact:create"],
    _count: { assignments: 3, groups: 1 },
    _members: [
      { id: "u-demo-agente-a", name: "Agente Demo A",  email: "agente.a@example.com", avatarUrl: null },
      { id: "u-demo-agente-b",  name: "Agente Demo B", email: "agente.b@example.com",  avatarUrl: null },
      { id: "u-demo-agente-c",  name: "Agente Demo C",   email: "agente.c@example.com",  avatarUrl: null },
    ],
  },
  {
    id: "role-supervisor", name: "Supervisor SP", description: "Acesso restrito a WhatsApp e fases iniciais", isSystem: false, systemPreset: null,
    permissions: ["deal:view_group","deal:create","deal:edit","conversation:view_group","conversation:view_unassigned","conversation:assign","conversation:close","contact:view","contact:create"],
    _count: { assignments: 1, groups: 1 },
    _members: [{ id: "u-demo-agente-a", name: "Agente Demo A", email: "agente.a@example.com", avatarUrl: null }],
  },
];

const PERMISSION_CATALOG_MOCK = [
  {
    resource: "deal", label: "Negócios",
    permissions: [
      { key: "deal:view_all",   label: "Ver todos os negócios" },
      { key: "deal:view_own",   label: "Ver apenas os próprios" },
      { key: "deal:view_group", label: "Ver negócios do grupo" },
      { key: "deal:create",     label: "Criar negócio" },
      { key: "deal:edit",       label: "Editar negócio" },
      { key: "deal:delete",     label: "Excluir negócio",        destructive: true },
      { key: "deal:import",     label: "Importar via CSV" },
      { key: "deal:export",     label: "Exportar negócios" },
    ],
  },
  {
    resource: "conversation", label: "Conversas",
    permissions: [
      { key: "conversation:view_all",         label: "Ver todas as conversas" },
      { key: "conversation:view_own",         label: "Ver apenas as próprias" },
      { key: "conversation:view_group",       label: "Ver conversas do grupo" },
      { key: "conversation:view_unassigned",  label: "Ver conversas sem atribuição" },
      { key: "conversation:assign",           label: "Atribuir conversa" },
      { key: "conversation:reassign",         label: "Reatribuir conversa" },
      { key: "conversation:close",            label: "Fechar conversa" },
      { key: "conversation:transfer",         label: "Transferir conversa" },
    ],
  },
  {
    resource: "contact", label: "Contatos",
    permissions: [
      { key: "contact:view",    label: "Visualizar contatos" },
      { key: "contact:create",  label: "Criar contato" },
      { key: "contact:edit",    label: "Editar contato" },
      { key: "contact:delete",  label: "Excluir contato",   destructive: true },
      { key: "contact:import",  label: "Importar contatos" },
      { key: "contact:export",  label: "Exportar contatos" },
    ],
  },
  {
    resource: "settings", label: "Configurações",
    permissions: [
      { key: "settings:roles",    label: "Gerenciar roles e permissões" },
      { key: "settings:users",    label: "Gerenciar usuários" },
      { key: "settings:channels", label: "Gerenciar canais" },
      { key: "settings:billing",  label: "Gerenciar planos e faturamento" },
      { key: "settings:security", label: "Configurações de segurança" },
    ],
  },
  {
    resource: "report", label: "Relatórios",
    permissions: [
      { key: "report:view",   label: "Visualizar relatórios" },
      { key: "report:export", label: "Exportar relatórios" },
    ],
  },
  {
    resource: "group", label: "Grupos",
    permissions: [
      { key: "group:view",   label: "Visualizar grupos" },
      { key: "group:manage", label: "Criar e editar grupos" },
    ],
  },
];

const EFFECTIVE_PERMISSIONS_MOCK = {
  permissions: ["*"],
  channelGrants: [],
  stageGrants: [],
  roles: [{ id: "role-admin", name: "ADMIN", systemPreset: "ADMIN" }],
  groups: [],
};

const FEATURE_FLAGS_MOCK = {
  flags: [
    {
      key: "permissions_v2_enabled",
      label: "Permissões v2 (RBAC dinâmico)",
      description: "Ativa visibilidade de deals e conversas controlada por roles e grupos configurados. Certifique-se de configurar os grupos antes de ativar.",
      enabled: false,
    },
    {
      key: "rbac_granular_scope_v1",
      label: "Escopo granular v1 (legado)",
      description: "Controle de visibilidade por enum de role (ADMIN/MANAGER/MEMBER). Desativado quando permissions_v2 estiver ativo.",
      enabled: false,
    },
  ],
};

/* ── Demandas (boards + solicitações; estado mutável p/ DELETE) ── */
const DEMAND_ACTOR = { id: USER.id, name: USER.name, avatarUrl: null as string | null };

type PreviewDemandItem = {
  id: string;
  number: number;
  title: string;
  description: string;
  kind: string;
  priority: string;
  position: number;
  votesCount: number;
  tags: string[];
  boardId: string;
  stageId: string;
  requesterId: string;
  assigneeId: string | null;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  requester: typeof DEMAND_ACTOR;
  assignee: typeof DEMAND_ACTOR | null;
  votedByMe: boolean;
};

type PreviewDemandStage = {
  id: string;
  name: string;
  key: string;
  color: string | null;
  position: number;
  isTerminal: boolean;
  items: PreviewDemandItem[];
};

type PreviewDemandBoard = {
  id: string;
  name: string;
  slug: string;
  kind: string;
  color: string | null;
  description: string | null;
  position: number;
  isDefault: boolean;
  stages: PreviewDemandStage[];
};

function previewDemandItem(
  partial: Pick<
    PreviewDemandItem,
    "id" | "number" | "title" | "kind" | "priority" | "boardId" | "stageId" | "position"
  > &
    Partial<PreviewDemandItem>,
): PreviewDemandItem {
  return {
    description: "",
    votesCount: 0,
    tags: [],
    requesterId: USER.id,
    assigneeId: USER.id,
    dueAt: null,
    completedAt: null,
    createdAt: "2026-08-12T10:00:00Z",
    updatedAt: "2026-08-20T10:00:00Z",
    requester: DEMAND_ACTOR,
    assignee: DEMAND_ACTOR,
    votedByMe: false,
    ...partial,
  };
}

let DEMAND_BOARDS: PreviewDemandBoard[] = [
  {
    id: "db-produto",
    name: "Produto",
    slug: "produto",
    kind: "PRODUCT",
    color: "#3B82F6",
    description: "Backlog de produto",
    position: 0,
    isDefault: true,
    stages: [
      {
        id: "ds-ideias",
        name: "Ideias",
        key: "IDEAS",
        color: "#94a3b8",
        position: 0,
        isTerminal: false,
        items: [
          previewDemandItem({
            id: "di-8",
            number: 8,
            title: "Aba de conversas não lidas na Inbox",
            kind: "FEATURE",
            priority: "HIGH",
            boardId: "db-produto",
            stageId: "ds-ideias",
            position: 0,
            votesCount: 12,
            description: "Separar não lidas para o time priorizar o que chegou.",
          }),
        ],
      },
      {
        id: "ds-triagem",
        name: "Triagem",
        key: "TRIAGE",
        color: "#f59e0b",
        position: 1,
        isTerminal: false,
        items: [
          previewDemandItem({
            id: "di-9",
            number: 9,
            title: "Filtro por tags no kanban de demandas",
            kind: "IMPROVEMENT",
            priority: "MEDIUM",
            boardId: "db-produto",
            stageId: "ds-triagem",
            position: 0,
            votesCount: 4,
          }),
        ],
      },
      {
        id: "ds-dev",
        name: "Em desenvolvimento",
        key: "DEV",
        color: "#3b82f6",
        position: 2,
        isTerminal: false,
        items: [
          previewDemandItem({
            id: "di-10",
            number: 10,
            title: "Excluir boards e solicitações",
            kind: "FEATURE",
            priority: "URGENT",
            boardId: "db-produto",
            stageId: "ds-dev",
            position: 0,
            votesCount: 7,
          }),
        ],
      },
    ],
  },
  {
    id: "db-bugs",
    name: "Bugs",
    slug: "bugs",
    kind: "BUGS",
    color: "#ef4444",
    description: "Incidents",
    position: 1,
    isDefault: false,
    stages: [
      {
        id: "ds-bugs-open",
        name: "Aberto",
        key: "OPEN",
        color: "#ef4444",
        position: 0,
        isTerminal: false,
        items: [
          previewDemandItem({
            id: "di-21",
            number: 21,
            title: "Drawer de demanda não fecha no ESC em mobile",
            kind: "BUG",
            priority: "HIGH",
            boardId: "db-bugs",
            stageId: "ds-bugs-open",
            position: 0,
            votesCount: 2,
          }),
        ],
      },
    ],
  },
];

function demandItemCount(board: PreviewDemandBoard) {
  return board.stages.reduce((n, s) => n + s.items.length, 0);
}

function demandBoardLite(board: PreviewDemandBoard) {
  return {
    id: board.id,
    name: board.name,
    slug: board.slug,
    kind: board.kind,
    color: board.color,
    description: board.description,
    position: board.position,
    isDefault: board.isDefault,
    itemCount: demandItemCount(board),
    stages: board.stages.map(({ items: _items, ...stage }) => stage),
  };
}

function findDemandItem(id: string) {
  for (const board of DEMAND_BOARDS) {
    for (const stage of board.stages) {
      const item = stage.items.find((it) => it.id === id);
      if (item) return { board, stage, item };
    }
  }
  return null;
}

function demandItemDetail(item: PreviewDemandItem) {
  return {
    ...item,
    comments: [] as { id: string }[],
    events: [
      {
        id: `ev-${item.id}`,
        type: "CREATED",
        payload: null,
        createdAt: item.createdAt,
        actor: item.requester,
      },
    ],
  };
}

function parseMockBody(init?: RequestInit): Record<string, unknown> {
  try {
    const raw = init?.body;
    if (typeof raw === "string") return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    /* ignore */
  }
  return {};
}

/* ═══════════════════════════════════════════════════════════════════
   ROUTER
══════════════════════════════════════════════════════════════════ */

function enrichDeal(d: typeof DEALS[number]) {
  const stage   = STAGES.find((s) => s.id === d.stageId)  ?? STAGES[0];
  const contact = CONTACTS.find((c) => c.id === d.contactId) ?? null;
  const owner   = AGENTS.find((a) => a.id === d.ownerId) ?? AGENTS[0];
  return {
    ...d,
    status: stage.id === "st-5" ? "WON" : stage.id === "st-6" ? "LOST" : "OPEN",
    number: Number(d.id.replace("dl-", "")),
    position: 0,
    stage:   { id: stage.id,   name: stage.name,   position: stage.order, color: stage.color, pipelineId: "pl-1" },
    contact: contact ? { id: contact.id, name: contact.name, email: contact.email, phone: contact.phone, avatarUrl: null } : null,
    owner:   { id: owner.id,   name: owner.name,   email: owner.email,  avatarUrl: null },
  };
}

/**
 * Ficha do contato no formato de `GET /api/contacts/:id` (tags em `{ tag }`,
 * notas em lista, negócios com `stage`, conversas com canal e status). O
 * `CONTACTS` acima serve a outras telas no formato antigo.
 */
function contactDetailMock(id: string) {
  const c = CONTACTS.find((x) => x.id === id) ?? CONTACTS[0];
  const owner = AGENTS.find((a) => DEALS.some((d) => d.contactId === c.id && d.ownerId === a.id)) ?? AGENTS[0];
  const deals = DEALS.filter((d) => d.contactId === c.id).map((d) => {
    const stage = STAGES.find((s) => s.id === d.stageId) ?? STAGES[0];
    return {
      id: d.id,
      title: d.title,
      value: String(d.value),
      status: stage.id === "st-5" ? "WON" : stage.id === "st-6" ? "LOST" : "OPEN",
      stageId: stage.id,
      stageName: stage.name,
      stageColor: stage.color,
      stage: { id: stage.id, name: stage.name, color: stage.color },
    };
  });
  const notes = c.notes
    ? [{ id: `nt-${c.id}`, content: c.notes, createdAt: "2026-05-30T13:10:00Z", user: { id: USER.id, name: USER.name } }]
    : [];
  const conversations = CONVERSATIONS.filter((cv) => cv.contact.id === c.id).map((cv) => ({
    id: cv.id,
    channel: cv.channel,
    status: cv.status,
    inboxName: "Comercial",
    createdAt: cv.lastMessageAt,
    updatedAt: cv.lastMessageAt,
    assignedTo: cv.assignedTo ?? null,
  }));
  return {
    ...c,
    id: c.id,
    number: Number(c.id.replace("ct-", "")),
    name: c.name,
    email: c.email,
    phone: c.phone,
    avatarUrl: c.avatarUrl,
    leadScore: c.leadScore,
    // O enum da API não tem QUALIFIED; na ficha vira SQL.
    lifecycleStage: c.lifecycleStage === "QUALIFIED" ? "SQL" : c.lifecycleStage,
    source: "Site",
    createdAt: c.createdAt,
    updatedAt: c.createdAt,
    company: c.company,
    assignedTo: { id: owner.id, name: owner.name, email: owner.email },
    tags: c.tags.map((tag) => ({ tag })),
    deals,
    notes,
    conversations,
  };
}

/** Linha do tempo no formato de `GET /api/contacts/:id/timeline`. */
function contactTimelineMock(id: string) {
  const c = contactDetailMock(id);
  const items: { kind: string; at: string; [k: string]: unknown }[] = [];
  for (const a of ACTIVITIES.filter((x) => x.contact?.id === c.id)) {
    items.push({
      kind: "activity",
      at: a.scheduledAt ?? a.completedAt ?? a.createdAt,
      activity: { id: a.id, type: a.type, title: a.title, completed: a.completed, user: a.user, deal: a.deal },
    });
  }
  for (const n of c.notes) items.push({ kind: "note", at: n.createdAt, note: n });
  for (const d of DEALS.filter((x) => x.contactId === c.id)) {
    const deal = { id: d.id, title: d.title, status: d.stageId === "st-5" ? "WON" : d.stageId === "st-6" ? "LOST" : "OPEN", owner: AGENTS.find((a) => a.id === d.ownerId) ?? null };
    items.push({ kind: "deal", at: "2026-05-20T12:00:00Z", event: "created", deal });
    items.push({ kind: "deal", at: d.updatedAt, event: deal.status === "OPEN" ? "updated" : "closed", deal });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}

/* ═══════════════════════════════════════════════════════════════════
   DISTRIBUIÇÃO (/widgets/distribution) — equipe, fila, logs, departamentos,
   expediente e configurações. Mudanças valem até recarregar.
══════════════════════════════════════════════════════════════════ */

const distAgo = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

const DIST_DEPTS: {
  id: string; name: string; color: string; icon: string; createdAt: string;
  distributionEnabled: boolean; operatingHours: { start: string; end: string; weekdays: number[] };
}[] = [
  { id: "d-com", name: "Comercial", color: "#2563EB", icon: "briefcase", createdAt: "2026-01-10T10:00:00Z", distributionEnabled: true, operatingHours: { start: "08:00", end: "20:00", weekdays: [1, 2, 3, 4, 5] } },
  { id: "d-pre", name: "Pré-vendas", color: "#C026D3", icon: "phone", createdAt: "2026-01-10T10:00:00Z", distributionEnabled: true, operatingHours: { start: "08:00", end: "18:00", weekdays: [1, 2, 3, 4, 5] } },
  { id: "d-sup", name: "Suporte", color: "#0EA5E9", icon: "headset", createdAt: "2026-01-10T10:00:00Z", distributionEnabled: true, operatingHours: { start: "07:00", end: "22:00", weekdays: [1, 2, 3, 4, 5, 6] } },
  { id: "d-suc", name: "Sucesso do cliente", color: "#16A34A", icon: "heart", createdAt: "2026-01-10T10:00:00Z", distributionEnabled: false, operatingHours: { start: "09:00", end: "18:00", weekdays: [1, 2, 3, 4, 5] } },
];

type DistPerson = {
  userId: string; name: string; email: string; role: string; participates: boolean;
  queueLimit: number; volume: number; type: string | null; paused: boolean; preLunchStopMinutes: number;
  lastExecutionAt: string | null; deptIds: string[]; deptWeights: Record<string, number | null>;
  status: "ONLINE" | "AWAY" | "OFFLINE"; hasSchedule: boolean; queueCount: number;
  /** Motivos que não dependem dos campos editáveis (horário, tipo, departamento). */
  fixed: string[]; systemOnline: boolean; lastSeenAt: string | null;
  schedule: { startTime: string; lunchStart: string; lunchEnd: string; endTime: string; timezone: string; weekdays: number[]; saturdayEnabled?: boolean; saturdayStart?: string; saturdayEnd?: string };
  visibleInCoverage: boolean;
};

const distSched = (startTime: string, lunchStart: string, lunchEnd: string, endTime: string, sat?: [string, string]) => ({
  startTime, lunchStart, lunchEnd, endTime, timezone: "America/Sao_Paulo", weekdays: [1, 2, 3, 4, 5],
  ...(sat ? { saturdayEnabled: true, saturdayStart: sat[0], saturdayEnd: sat[1] } : { saturdayEnabled: false }),
});

function distPerson(p: Partial<DistPerson> & Pick<DistPerson, "userId" | "name" | "email">): DistPerson {
  return {
    role: "MEMBER", participates: true, queueLimit: 8, volume: 1, type: null, paused: false,
    preLunchStopMinutes: 30, lastExecutionAt: distAgo(30), deptIds: ["d-com"], deptWeights: {},
    status: "ONLINE", hasSchedule: true, queueCount: 0, fixed: [], systemOnline: true, lastSeenAt: distAgo(1),
    schedule: distSched("08:00", "12:00", "13:00", "18:00"), visibleInCoverage: true, ...p,
  };
}

/** Um responsável para cada motivo de bloqueio (e três elegíveis). */
const DIST_PEOPLE: DistPerson[] = [
  distPerson({ userId: "u-mock-1", name: "Ana Souza", email: "ana@example.com", role: "MANAGER", type: "Graduação", volume: 3, queueLimit: 10, queueCount: 4, deptIds: ["d-com", "d-pre"], deptWeights: { "d-pre": 2 }, schedule: distSched("08:00", "12:00", "13:00", "18:00", ["08:00", "12:00"]) }),
  distPerson({ userId: "u-mock-2", name: "Bruno Lima", email: "bruno@example.com", type: "Empresas", volume: 2, queueLimit: 6, queueCount: 3, deptIds: ["d-com"] }),
  distPerson({ userId: "u-mock-3", name: "Carla Mendes", email: "carla@example.com", type: "Pós-graduação", volume: 3, queueLimit: 12, queueCount: 5, paused: true, status: "AWAY", deptIds: ["d-pre", "d-com"], lastSeenAt: distAgo(40) }),
  distPerson({ userId: "u-mock-4", name: "Diego Rocha", email: "diego@example.com", type: "Graduação", queueLimit: 8, queueCount: 0, status: "OFFLINE", systemOnline: false, lastSeenAt: distAgo(300), deptIds: ["d-sup"] }),
  distPerson({ userId: "u-mock-5", name: "Eduarda Nunes", email: "eduarda@example.com", participates: false, queueLimit: 0, volume: 0, status: "OFFLINE", systemOnline: false, lastSeenAt: distAgo(1500), deptIds: [], hasSchedule: false }),
  distPerson({ userId: "u-mock-6", name: "Fábio Teixeira", email: "fabio@example.com", type: "Graduação", queueLimit: 10, queueCount: 2, deptIds: ["d-pre"], fixed: ["OUTSIDE_WORKING_HOURS"], schedule: distSched("13:00", "17:00", "18:00", "22:00") }),
  distPerson({ userId: "u-mock-7", name: "Gabriela Prado", email: "gabriela@example.com", type: "Empresas", queueLimit: 8, queueCount: 3, deptIds: ["d-com"], fixed: ["PRE_LUNCH"], schedule: distSched("08:00", "12:00", "13:00", "18:00") }),
  distPerson({ userId: "u-mock-8", name: "Henrique Alves", email: "henrique@example.com", type: "Graduação", queueLimit: 6, queueCount: 4, deptIds: ["d-sup"], fixed: ["PRE_END"], schedule: distSched("07:00", "11:30", "12:30", "15:00") }),
  distPerson({ userId: "u-mock-9", name: "Isabela Costa", email: "isabela@example.com", type: "Graduação", queueLimit: 6, queueCount: 6, deptIds: ["d-sup", "d-suc"] }),
  distPerson({ userId: "u-mock-10", name: "João Pedro Reis", email: "joao@example.com", type: "Pós-graduação", queueLimit: 8, queueCount: 1, deptIds: ["d-pre"], fixed: ["TYPE_INCOMPATIBLE"] }),
  distPerson({ userId: "u-mock-11", name: "Karina Duarte", email: "karina@example.com", type: null, queueLimit: 8, queueCount: 2, deptIds: ["d-suc"], fixed: ["DEPARTMENT_MISMATCH"], schedule: distSched("09:00", "12:00", "13:00", "18:00") }),
  distPerson({ userId: "u-mock-12", name: "Tiago Moreira", email: "tiago@example.com", type: "Graduação", volume: 3, queueLimit: 12, queueCount: 5, deptIds: ["d-pre", "d-com"] }),
  distPerson({ userId: "u-mock-13", name: "Lúcia Ferraz", email: "lucia@example.com", role: "ADMIN", queueLimit: 0, volume: 1, participates: false, status: "ONLINE", deptIds: [], visibleInCoverage: false }),
];

/** Motivos de bloqueio de agora: parte vem dos campos editáveis, parte é fixa. */
function distReasons(p: DistPerson): string[] {
  const out: string[] = [];
  if (!p.participates) out.push("INACTIVE");
  if (p.status === "OFFLINE") out.push("OFFLINE");
  if (p.paused) out.push("ON_PAUSE");
  out.push(...p.fixed);
  if (p.participates && p.queueCount >= p.queueLimit) out.push("QUEUE_LIMIT_REACHED");
  return out;
}

function distDto(p: DistPerson) {
  const reasons = distReasons(p);
  return {
    userId: p.userId, name: p.name, email: p.email, avatarUrl: null, role: p.role, participates: p.participates, visibleInCoverage: p.visibleInCoverage,
    queueLimit: p.queueLimit, volume: p.volume, type: p.type, paused: p.paused, preLunchStopMinutes: p.preLunchStopMinutes,
    lastExecutionAt: p.lastExecutionAt,
    departments: p.deptIds.map((id) => ({ id, name: DIST_DEPTS.find((d) => d.id === id)?.name ?? id, weight: p.deptWeights[id] ?? null })),
    status: p.status, hasSchedule: p.hasSchedule, schedule: p.hasSchedule ? p.schedule : null,
    queueCount: p.queueCount, eligible: reasons.length === 0, blockedReasons: reasons,
    systemOnline: p.systemOnline, lastSeenAt: p.lastSeenAt,
  };
}

type DistPending = { id: string; number: number; label: string; channel: string; departmentId: string; attempts: number; minutes: number; triggerSource: string };
const DIST_PENDING: DistPending[] = [
  { id: "dp-1", number: 5124, label: "Sérgio Paiva", channel: "WHATSAPP", departmentId: "d-suc", attempts: 7, minutes: 35, triggerSource: "INBOUND" },
  { id: "dp-2", number: 5121, label: "Patrícia Ribeiro", channel: "WHATSAPP", departmentId: "d-suc", attempts: 5, minutes: 23, triggerSource: "INBOUND" },
  { id: "dp-3", number: 5122, label: "Mariana Kato", channel: "INSTAGRAM", departmentId: "d-suc", attempts: 2, minutes: 9, triggerSource: "AUTOMATION" },
  { id: "dp-4", number: 5123, label: "Otávio Brandão", channel: "WEBCHAT", departmentId: "d-suc", attempts: 1, minutes: 1, triggerSource: "AI_AGENT" },
];

const DIST_SETTINGS = { respectDepartment: true, autoOnInbound: true, enabled: true, fallbackDepartmentId: null as string | null, mode: "smart" as "smart" | "leads" };

type DistLog = { id: string; success: boolean; reason: string; triggerSource: string; userId: string | null; name: string | null; contact: string; phone: string; number: number; dept: string | null; minutes: number };
const DIST_LOGS: DistLog[] = [
  { id: "dl-1", success: true, reason: "ASSIGNED", triggerSource: "INBOUND", userId: "u-mock-1", name: "Ana Souza", contact: "Marina Duarte", phone: "+5511999990101", number: 5130, dept: "d-com", minutes: 2 },
  { id: "dl-2", success: false, reason: "QUEUED", triggerSource: "INBOUND", userId: null, name: null, contact: "Sérgio Paiva", phone: "+5511999990102", number: 5124, dept: "d-suc", minutes: 35 },
  { id: "dl-3", success: true, reason: "ASSIGNED", triggerSource: "AUTOMATION", userId: "u-mock-12", name: "Tiago Moreira", contact: "Rafael Nogueira", phone: "+5511999990103", number: 5129, dept: "d-pre", minutes: 6 },
  { id: "dl-4", success: false, reason: "NO_ELIGIBLE_RESPONSIBLE", triggerSource: "RETRY", userId: null, name: null, contact: "Patrícia Ribeiro", phone: "+5511999990104", number: 5121, dept: "d-suc", minutes: 11 },
  { id: "dl-5", success: true, reason: "ASSIGNED", triggerSource: "INBOUND", userId: "u-mock-2", name: "Bruno Lima", contact: "Camila Torres", phone: "+5511999990105", number: 5128, dept: "d-com", minutes: 14 },
  { id: "dl-6", success: true, reason: "ASSIGNED", triggerSource: "AI_AGENT", userId: "u-mock-12", name: "Tiago Moreira", contact: "Lucas Prado", phone: "+5511999990106", number: 5127, dept: "d-pre", minutes: 22 },
  { id: "dl-7", success: false, reason: "NO_DEPARTMENT", triggerSource: "INBOUND", userId: null, name: null, contact: "Contato sem departamento", phone: "+5511999990107", number: 5126, dept: null, minutes: 31 },
  { id: "dl-8", success: true, reason: "ASSIGNED", triggerSource: "MANUAL", userId: "u-mock-1", name: "Ana Souza", contact: "Helena Martins", phone: "+5511999990108", number: 5125, dept: "d-com", minutes: 47 },
  { id: "dl-9", success: false, reason: "DISTRIBUTION_DISABLED", triggerSource: "INBOUND", userId: null, name: null, contact: "Eduardo Lacerda", phone: "+5511999990109", number: 5118, dept: "d-sup", minutes: 95 },
  { id: "dl-10", success: true, reason: "ASSIGNED", triggerSource: "RETRY", userId: "u-mock-4", name: "Diego Rocha", contact: "Fernanda Lopes", phone: "+5511999990110", number: 5117, dept: "d-sup", minutes: 130 },
  { id: "dl-11", success: false, reason: "RETIRED_WHATSAPP_CHANNEL", triggerSource: "INBOUND", userId: null, name: null, contact: "Contato do canal antigo", phone: "+5511999990111", number: 5110, dept: "d-com", minutes: 210 },
  { id: "dl-12", success: true, reason: "ASSIGNED", triggerSource: "INBOUND", userId: "u-mock-2", name: "Bruno Lima", contact: "Paulo Sampaio", phone: "+5511999990112", number: 5109, dept: "d-com", minutes: 260 },
];

function distEvaluate() {
  return DIST_PEOPLE.filter((p) => p.participates).map((p) => {
    const r = distReasons(p);
    return { userId: p.userId, name: p.name, eligible: r.length === 0, blockedReasons: r, queueCount: p.queueCount };
  });
}

function distPickNext(deptId?: string) {
  const ok = DIST_PEOPLE.filter((p) => distReasons(p).length === 0 && (!deptId || !DIST_SETTINGS.respectDepartment || p.deptIds.includes(deptId)));
  return ok.sort((a, b) => a.queueCount - b.queueCount)[0] ?? null;
}

function distScheduleBody(init?: RequestInit) {
  return parseMockBody(init) as Record<string, unknown>;
}

type MockRoute = { test: (url: URL, method: string) => boolean; handler: MockHandler };

/** Rotas fictícias da Distribuição só valem na D4: a interface atual responde como sempre respondeu. */
const distOnlyD4 = (routes: MockRoute[]): MockRoute[] =>
  routes.map((r) => ({ test: (u, m) => isUiD4Now() && r.test(u, m), handler: r.handler }));

const ROUTES: { test: (url: URL, method: string) => boolean; handler: MockHandler }[] = [
  /* ── Relatórios de mensageria (/reports) ── */
  {
    test: (u, method) => method === "GET" && u.pathname === "/api/reports/messaging",
    handler: (u) => {
      // [date, inbound, outbound, marketing, utility, utilityFree, auth, flow]
      const rows: [string, number, number, number, number, number, number, number][] = [
        ["2026-12-01", 142, 118, 64, 31, 12, 8, 0],
        ["2026-12-02", 168, 135, 0, 42, 15, 11, 0],
        ["2026-12-03", 155, 127, 88, 36, 9, 6, 24],
        ["2026-12-04", 190, 161, 112, 48, 18, 14, 0],
        ["2026-12-05", 121, 98, 0, 27, 7, 5, 0],
        ["2026-12-06", 74, 59, 35, 14, 4, 0, 0],
        ["2026-12-07", 52, 41, 21, 9, 3, 2, 0],
        ["2026-12-08", 176, 149, 97, 44, 16, 12, 38],
        ["2026-12-09", 184, 153, 105, 47, 20, 13, 0],
      ];
      const daily = rows.map(([date, inbound, outbound, marketing, utility, utilityFree, auth, flow]) => ({
        date, inbound, outbound, marketing, utility, utilityFree, auth, flow,
      }));
      const sum = (k: "inbound" | "outbound" | "marketing" | "utility" | "utilityFree" | "auth" | "flow") =>
        daily.reduce((acc, d) => acc + d[k], 0);
      const summary = {
        totalMessages: daily.reduce((acc, d) => acc + d.inbound + d.outbound + d.marketing + d.utility + d.utilityFree + d.auth + d.flow, 0),
        serviceInbound: sum("inbound"),
        serviceOutbound: sum("outbound"),
        templateMarketing: sum("marketing"),
        templateUtility: sum("utility"),
        templateUtilityFree: sum("utilityFree"),
        templateAuth: sum("auth"),
        templateOther: 0,
        flowMessages: sum("flow"),
      };
      const byCategory = {
        MARKETING: { cost: 31.2448, volume: summary.templateMarketing },
        UTILITY: { cost: 6.1832, volume: summary.templateUtility },
        AUTHENTICATION: { cost: 1.2706, volume: summary.templateAuth },
        SERVICE: { cost: 0, volume: summary.serviceInbound + summary.serviceOutbound },
      };
      const byPricingType = {
        REGULAR: { cost: 38.6986, volume: summary.templateMarketing + summary.templateUtility + summary.templateAuth },
        FREE_CUSTOMER_SERVICE: { cost: 0, volume: summary.serviceInbound + summary.serviceOutbound + summary.templateUtilityFree },
      };
      const totalCostUsd = Math.round(Object.values(byCategory).reduce((a, c) => a + c.cost, 0) * 10000) / 10000;
      const totalVolume = Object.values(byCategory).reduce((a, c) => a + c.volume, 0);
      return {
        period: { from: u.searchParams.get("from") || "2026-12-01", to: u.searchParams.get("to") || "2026-12-09" },
        summary,
        daily,
        meta: { lastSyncAt: "2026-12-09T08:30:00.000Z", totalCostUsd, totalVolume, byCategory, byPricingType },
      };
    },
  },
  {
    test: (u, method) => method === "POST" && u.pathname === "/api/reports/messaging/sync",
    handler: () => ({
      ok: true,
      message: "ok",
      pointsFetched: 42,
      rowsUpserted: 42,
      totalCostUsd: 38.6986,
      totalVolume: 3194,
      durationMs: 1870,
    }),
  },

  /* ── Auth ── */
  {
    test: (u) => u.pathname === "/api/auth/session",
    handler: () => ({ user: USER, expires: new Date(Date.now() + 86400 * 1000 * 30).toISOString() }),
  },

  /* ── Users / Org ── */
  {
    test: (u) => u.pathname === "/api/users/me" || u.pathname === "/api/me",
    handler: () => ({ user: { ...USER, status: "ONLINE" }, organization: ORG }),
  },
  {
    test: (u) => u.pathname === "/api/users",
    handler: () => ({ items: AGENTS, total: AGENTS.length }),
  },
  {
    // Telefonia IP › Usuários: o backend devolve `{ extensions }` (lista vazia = ninguém com ramal).
    test: (u, m) => m === "GET" && u.pathname === "/api/sip-extensions",
    handler: () => ({ extensions: [] }),
  },
  {
    test: (u) => u.pathname === "/api/organizations" || u.pathname === "/api/organization",
    handler: () => ({ organization: ORG, items: [ORG], total: 1 }),
  },
  {
    // Aba Equipe › Expediente: status e expediente de cada agente.
    test: (u, m) => m === "GET" && u.pathname === "/api/agents/status",
    handler: () =>
      AGENTS.map((a, i) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        role: a.role,
        avatarUrl: a.avatarUrl,
        agentStatus: { status: a.status, availableForVoiceCalls: i === 0, updatedAt: "2026-06-01T12:00:00Z" },
        schedule:
          i === 2
            ? null
            : { startTime: "08:00", endTime: "18:00", lunchStart: "12:00", lunchEnd: "13:00", weekdays: [1, 2, 3, 4, 5], timezone: "America/Sao_Paulo" },
      })),
  },
  {
    test: (u) => /^\/api\/agents\/[^/]+\/status$/.test(u.pathname),
    handler: (u) => {
      const id = u.pathname.split("/")[3];
      const agent = AGENTS.find((a) => a.id === id) ?? AGENTS[0];
      return { status: agent.status };
    },
  },

  /* ── Settings ── */
  {
    test: (u) => u.pathname === "/api/settings/self-assign",
    handler: () => ({ settings: { selfAssignEnabled: true }, self: { role: "OWNER", canSelfAssign: true } }),
  },
  {
    test: (u) => u.pathname === "/api/settings/permissions",
    handler: () => ({ scopeGrants: { canViewAll: true, canAssign: true, canResolve: true, canDelete: false } }),
  },
  /* ── Distribuição: departamentos (lista e edição) ── */
  ...distOnlyD4([
  {
    // A lista nova de departamentos só vale na própria tela; nas outras telas seguem Vendas e Suporte.
    test: (u) => u.pathname === "/api/settings/departments" && typeof window !== "undefined" && window.location.pathname.startsWith("/widgets/distribution"),
    handler: () => DIST_DEPTS.map((d) => ({ ...d, _count: { conversations: 12, members: DIST_PEOPLE.filter((p) => p.deptIds.includes(d.id)).length } })),
  },
  {
    test: (u, m) => m === "PUT" && /^\/api\/settings\/departments\/[^/]+$/.test(u.pathname),
    handler: (u, init) => {
      const d = DIST_DEPTS.find((x) => x.id === u.pathname.split("/").pop());
      if (d) Object.assign(d, parseMockBody(init));
      return d ?? { ok: true };
    },
  },

  /* ── Distribuição: equipe, fila, simulação, logs e configurações ── */
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/distribution/responsibles",
    handler: () => ({ responsibles: DIST_PEOPLE.map(distDto) }),
  },
  {
    test: (u, m) => m === "PATCH" && /^\/api\/distribution\/responsibles\/[^/]+$/.test(u.pathname),
    handler: (u, init) => {
      const p = DIST_PEOPLE.find((x) => x.userId === u.pathname.split("/").pop());
      if (!p) return { ok: true };
      const b = parseMockBody(init) as Record<string, unknown> & { schedule?: Partial<DistPerson["schedule"]>; departmentIds?: string[] };
      for (const k of ["participates", "paused", "queueLimit", "volume", "type", "preLunchStopMinutes", "visibleInCoverage"] as const) {
        if (b[k] !== undefined) (p as Record<string, unknown>)[k] = b[k];
      }
      if (b.departmentIds) p.deptIds = b.departmentIds;
      if (b.departmentWeights) p.deptWeights = b.departmentWeights as Record<string, number | null>;
      if (b.schedule) { p.schedule = { ...p.schedule, ...b.schedule }; p.hasSchedule = true; }
      return { responsible: distDto(p) };
    },
  },
  {
    test: (u, m) => m === "POST" && /^\/api\/distribution\/responsibles\/[^/]+\/redistribute$/.test(u.pathname),
    handler: (u, init) => {
      const src = DIST_PEOPLE.find((x) => x.userId === u.pathname.split("/")[4]);
      const b = parseMockBody(init) as { mode?: string; recipientUserIds?: string[]; queueScope?: string };
      const total = src?.queueCount ?? 0;
      if (!src || total === 0) return { result: { moved: 0, skipped: 0, total, recipients: [] } };
      const scope = b.queueScope === "entrada" ? Math.ceil(total * 0.6) : b.queueScope === "aguardando" ? Math.floor(total * 0.4) : total;
      if (b.mode === "to_pending") {
        src.queueCount -= scope;
        for (let i = 0; i < scope; i++) DIST_PENDING.push({ id: `dp-r${Date.now()}-${i}`, number: 5200 + i, label: `Conversa de ${src.name.split(" ")[0]} ${i + 1}`, channel: "WHATSAPP", departmentId: src.deptIds[0] ?? "d-com", attempts: 0, minutes: 0, triggerSource: "REDISTRIBUTE" });
        return { result: { moved: scope, skipped: 0, total, recipients: [] } };
      }
      const pool = DIST_PEOPLE.filter((x) => x.userId !== src.userId && (b.mode === "specific" ? (b.recipientUserIds ?? []).includes(x.userId) : distReasons(x).length === 0));
      const got = new Map<string, number>();
      let moved = 0;
      for (let i = 0; i < scope; i++) {
        const to = pool.filter((x) => x.queueCount < x.queueLimit).sort((a, c) => a.queueCount - c.queueCount)[0];
        if (!to) break;
        to.queueCount += 1; moved += 1; got.set(to.userId, (got.get(to.userId) ?? 0) + 1);
      }
      src.queueCount -= moved;
      return { result: { moved, skipped: scope - moved, total, recipients: [...got].map(([userId, received]) => ({ userId, name: DIST_PEOPLE.find((x) => x.userId === userId)?.name ?? null, received })) } };
    },
  },
  {
    test: (u, m) => m === "POST" && /^\/api\/agents\/[^/]+\/status$/.test(u.pathname),
    handler: (u, init) => {
      const p = DIST_PEOPLE.find((x) => x.userId === u.pathname.split("/")[3]);
      const st = (parseMockBody(init) as { status?: DistPerson["status"] }).status;
      if (p && st) { p.status = st; p.systemOnline = st === "ONLINE"; }
      return { ok: true, status: st };
    },
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/distribution/pending",
    handler: () => ({
      total: DIST_PENDING.length, nextCursor: null,
      pending: DIST_PENDING.map((q) => {
        const dep = DIST_DEPTS.find((d) => d.id === q.departmentId);
        return { id: q.id, number: q.number, dealId: null, contactId: `ct-${q.id}`, label: q.label, channel: q.channel, departmentId: q.departmentId, departmentName: dep?.name ?? null, distributionType: null, triggerSource: q.triggerSource, attempts: q.attempts, lastAttemptAt: distAgo(1), createdAt: distAgo(q.minutes) };
      }),
    }),
  },
  {
    test: (u, m) => m === "POST" && u.pathname === "/api/distribution/pending/retry",
    handler: () => {
      if (!DIST_SETTINGS.enabled) return { resolved: 0, cancelled: 0, pending: DIST_PENDING.length, skipReason: "DISTRIBUTION_DISABLED", skipMessage: "A distribuição está desligada." };
      let resolved = 0;
      for (let i = DIST_PENDING.length - 1; i >= 0; i--) {
        const to = distPickNext(DIST_PENDING[i]!.departmentId);
        if (to) { to.queueCount += 1; DIST_PENDING.splice(i, 1); resolved += 1; } else DIST_PENDING[i]!.attempts += 1;
      }
      return { resolved, cancelled: 0, pending: DIST_PENDING.length };
    },
  },
  {
    test: (u, m) => m === "POST" && u.pathname === "/api/distribution/simulate",
    handler: () => {
      const evaluated = distEvaluate();
      if (!DIST_SETTINGS.enabled) return { success: false, reason: "DISTRIBUTION_DISABLED", selectedUserId: null, selectedUserName: null, evaluated };
      const to = distPickNext();
      return to
        ? { success: true, reason: "ASSIGNED", selectedUserId: to.userId, selectedUserName: to.name, evaluated }
        : { success: false, reason: "NO_ELIGIBLE_RESPONSIBLE", selectedUserId: null, selectedUserName: null, evaluated };
    },
  },
  {
    test: (u) => u.pathname === "/api/distribution/settings",
    handler: (_u, init) => {
      if ((init?.method ?? "GET").toUpperCase() === "PUT") Object.assign(DIST_SETTINGS, parseMockBody(init));
      return { ...DIST_SETTINGS };
    },
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/distribution/logs",
    handler: () => ({
      nextCursor: null,
      items: DIST_LOGS.map((l) => ({
        id: l.id, createdAt: distAgo(l.minutes), success: l.success, reason: l.reason, triggerSource: l.triggerSource,
        selectedUserId: l.userId, selectedUserName: l.name, contactId: `ct-${l.id}`, contactName: l.contact, contactPhone: l.phone,
        conversationId: `cv-${l.id}`, conversationNumber: l.number, departmentId: l.dept, departmentName: DIST_DEPTS.find((d) => d.id === l.dept)?.name ?? null,
      })),
    }),
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/distribution/department-stats",
    handler: () => ({
      departments: DIST_DEPTS.map((d, i) => ({
        departmentId: d.id, departmentName: d.name, distributed: [18, 9, 12, 4][i]!, distributedByAi: [5, 2, 6, 0][i]!,
        pending: DIST_PENDING.filter((q) => q.departmentId === d.id).length,
      })),
    }),
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/agents/schedules",
    handler: () => ({
      agents: DIST_PEOPLE.map((p) => ({
        id: p.userId, name: p.name, email: p.email, role: p.role, avatarUrl: null, schedule: p.hasSchedule ? p.schedule : null,
        participates: p.participates, visibleInCoverage: p.visibleInCoverage,
        agentStatus: { status: p.status, updatedAt: distAgo(5) },
        departments: p.deptIds.map((id) => { const d = DIST_DEPTS.find((x) => x.id === id)!; return { id, name: d.name, color: d.color }; }),
      })),
    }),
  },
  {
    test: (u, m) => m === "PUT" && /^\/api\/agents\/[^/]+\/schedule$/.test(u.pathname),
    handler: (u, init) => {
      const p = DIST_PEOPLE.find((x) => x.userId === u.pathname.split("/")[3]);
      const { participates, visibleInCoverage, ...sch } = distScheduleBody(init);
      if (p) {
        p.schedule = { ...p.schedule, ...(sch as Partial<DistPerson["schedule"]>) }; p.hasSchedule = true;
        if (typeof participates === "boolean") p.participates = participates;
        if (typeof visibleInCoverage === "boolean") p.visibleInCoverage = visibleInCoverage;
      }
      return { ...(p?.schedule ?? {}), participates: p?.participates, visibleInCoverage: p?.visibleInCoverage };
    },
  },
  ]),
  {
    // Membros do departamento (Editar departamento): a API devolve uma lista. Lista vazia
    // basta para a janela abrir na prévia (o fallback `{ items }` quebrava currentMembers.map).
    test: (u, m) => (m ?? "GET") === "GET" && /^\/api\/settings\/departments\/[^/]+\/members$/.test(u.pathname),
    handler: () => [],
  },
  {
    test: (u) => u.pathname === "/api/settings/departments",
    handler: () => [
      // Ícone e cor no formato que a tela grava (nome do ícone Tabler e uma das cores da paleta).
      { id: "dept-vendas", name: "Vendas", color: "#2563eb", icon: "IconBriefcase", createdAt: "2026-01-10T10:00:00Z" },
      { id: "dept-suporte", name: "Suporte", color: "#16a34a", icon: "IconHeadset", createdAt: "2026-01-10T10:00:00Z" },
    ],
  },

  /* ── Demandas ── */
  {
    test: (u) => u.pathname === "/api/demands/boards",
    handler: (_u, init) => {
      const method = (init?.method ?? "GET").toUpperCase();
      if (method === "POST") {
        const body = parseMockBody(init);
        const id = `db-${Date.now()}`;
        const inboxId = `${id}-inbox`;
        const board: PreviewDemandBoard = {
          id,
          name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : "Novo board",
          slug: id,
          kind: "PRODUCT",
          color: "#3B82F6",
          description: typeof body.description === "string" ? body.description : null,
          position: DEMAND_BOARDS.length,
          isDefault: false,
          stages: [
            {
              id: inboxId,
              name: "Inbox",
              key: "INBOX",
              color: null,
              position: 0,
              isTerminal: false,
              items: [],
            },
          ],
        };
        DEMAND_BOARDS = [...DEMAND_BOARDS, board];
        return demandBoardLite(board);
      }
      return { boards: DEMAND_BOARDS.map(demandBoardLite) };
    },
  },
  {
    test: (u) => /^\/api\/demands\/boards\/[^/]+$/.test(u.pathname),
    handler: (u, init) => {
      const id = u.pathname.split("/")[4];
      const method = (init?.method ?? "GET").toUpperCase();
      const board = DEMAND_BOARDS.find((b) => b.id === id);
      if (method === "DELETE") {
        DEMAND_BOARDS = DEMAND_BOARDS.filter((b) => b.id !== id);
        return { ok: true };
      }
      if (method === "POST" && board) {
        const body = parseMockBody(init);
        const name =
          typeof body.name === "string" && body.name.trim() ? body.name.trim() : "Nova fase";
        const stage: PreviewDemandStage = {
          id: `ds-${Date.now()}`,
          name,
          key: name.toUpperCase().replace(/\s+/g, "_"),
          color: typeof body.color === "string" ? body.color : null,
          position: board.stages.length,
          isTerminal: false,
          items: [],
        };
        board.stages = [...board.stages, stage];
        return stage;
      }
      return board ?? DEMAND_BOARDS[0];
    },
  },
  {
    test: (u) => u.pathname === "/api/demands/items",
    handler: (_u, init) => {
      const body = parseMockBody(init);
      const boardId = typeof body.boardId === "string" ? body.boardId : DEMAND_BOARDS[0]?.id;
      const board = DEMAND_BOARDS.find((b) => b.id === boardId) ?? DEMAND_BOARDS[0];
      if (!board) return { ok: false };
      const stageId =
        typeof body.stageId === "string"
          ? body.stageId
          : board.stages[0]?.id;
      const stage = board.stages.find((s) => s.id === stageId) ?? board.stages[0];
      if (!stage) return { ok: false };
      const item = previewDemandItem({
        id: `di-${Date.now()}`,
        number:
          DEMAND_BOARDS.reduce((max, b) => {
            const n = b.stages.flatMap((s) => s.items).reduce((m, it) => Math.max(m, it.number), 0);
            return Math.max(max, n);
          }, 0) + 1,
        title: typeof body.title === "string" && body.title.trim() ? body.title.trim() : "Nova solicitação",
        description: typeof body.description === "string" ? body.description : "",
        kind: typeof body.kind === "string" ? body.kind : "REQUEST",
        priority: typeof body.priority === "string" ? body.priority : "NONE",
        boardId: board.id,
        stageId: stage.id,
        position: stage.items.length,
      });
      stage.items = [...stage.items, item];
      return item;
    },
  },
  {
    test: (u) => /^\/api\/demands\/items\/[^/]+\/(comments|vote|move)$/.test(u.pathname),
    handler: (u, init) => {
      const id = u.pathname.split("/")[4];
      const action = u.pathname.split("/")[5];
      const found = findDemandItem(id);
      if (!found) return { ok: false };
      if (action === "vote") {
        found.item.votedByMe = !found.item.votedByMe;
        found.item.votesCount += found.item.votedByMe ? 1 : -1;
        return { item: found.item, votedByMe: found.item.votedByMe };
      }
      if (action === "comments") {
        const body = parseMockBody(init);
        return {
          id: `dc-${Date.now()}`,
          content: typeof body.content === "string" ? body.content : "",
          createdAt: new Date().toISOString(),
          author: DEMAND_ACTOR,
        };
      }
      if (action === "move") {
        const body = parseMockBody(init);
        const nextStageId = typeof body.stageId === "string" ? body.stageId : found.stage.id;
        const nextStage =
          found.board.stages.find((s) => s.id === nextStageId) ?? found.stage;
        found.stage.items = found.stage.items.filter((it) => it.id !== found.item.id);
        found.item.stageId = nextStage.id;
        nextStage.items = [...nextStage.items, found.item];
        return found.item;
      }
      return found.item;
    },
  },
  {
    test: (u) => /^\/api\/demands\/items\/[^/]+$/.test(u.pathname),
    handler: (u, init) => {
      const id = u.pathname.split("/")[4];
      const method = (init?.method ?? "GET").toUpperCase();
      const found = findDemandItem(id);
      if (method === "DELETE") {
        if (found) {
          found.stage.items = found.stage.items.filter((it) => it.id !== id);
        }
        return { ok: true };
      }
      if (method === "PATCH" && found) {
        const patch = parseMockBody(init);
        Object.assign(found.item, patch);
        found.item.updatedAt = new Date().toISOString();
        return found.item;
      }
      return found ? demandItemDetail(found.item) : { comments: [], events: [] };
    },
  },

  /* ── Inbox ── */
  {
    test: (u) => u.pathname === "/api/inbox/agent-capacity",
    handler: () => ({ activeConversations: 5, maxConcurrent: 10, loadPct: 50, tone: "healthy" }),
  },
  {
    test: (u) => u.pathname === "/api/inbox/daily-stats",
    handler: () => ({ resolved: 24, responded: 38, pending: 5, total: 67 }),
  },

  /* ── Conversations ── */
  {
    test: (u) => u.pathname === "/api/conversations" && u.searchParams.get("counts") === "1",
    handler: () => ({
      todos:      CONVERSATIONS.length,
      entrada:    CONVERSATIONS.filter((c) => c.status === "OPEN" && !c.assignedTo).length + 4,
      esperando:  CONVERSATIONS.filter((c) => c.unreadCount > 0).length + 2,
      respondidas: CONVERSATIONS.filter((c) => c.lastMessage.direction === "out").length,
      ligar:      0,
      // Nenhuma conversa do fixture tem responsável IA (os mocks de
      // `assignedTo` são todos consultores humanos).
      agente_ia:  0,
      automacao:  2,
      abertas:    CONVERSATIONS.filter((c) => c.status === "OPEN" && !c.followUpAt).length,
      resolvidos: CONVERSATIONS.filter((c) => c.followUpAt).length,
      finalizados: CONVERSATIONS.filter((c) => c.status === "RESOLVED" && !c.followUpAt).length,
      erro:       CONVERSATIONS.filter((c) => c.hasError).length,
    }),
  },
  {
    test: (u) => u.pathname === "/api/conversations",
    handler: (u) => {
      const tab    = u.searchParams.get("tab") ?? "todos";
      const search = (u.searchParams.get("search") ?? "").toLowerCase();
      let items = [...CONVERSATIONS];
      if (tab === "entrada")     items = items.filter((c) => c.status === "OPEN" && !c.followUpAt);
      if (tab === "esperando")   items = items.filter((c) => c.unreadCount > 0);
      if (tab === "respondidas") items = items.filter((c) => c.lastMessage.direction === "out");
      if (tab === "agente_ia")   items = [];
      if (tab === "resolvidos") items = items.filter((c) => c.followUpAt);
      if (tab === "finalizados") items = items.filter((c) => c.status === "RESOLVED" && !c.followUpAt);
      if (tab === "erro")        items = items.filter((c) => c.hasError);
      if (search) items = items.filter((c) => c.contact.name.toLowerCase().includes(search));
      return { items, total: items.length, page: 1, perPage: 60, nextCursor: null, hasMore: false };
    },
  },
  {
    test: (u) => /^\/api\/conversations\/[^/]+\/messages$/.test(u.pathname),
    handler: (u) => ({
      messages: makeMessages(u.pathname.split("/")[3]),
      pinnedNoteId: null,
      channelProvider: "WHATSAPP_META",
      session: {
        active: true,
        lastInboundAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        expiresAt: new Date(Date.now() + 22 * 3600 * 1000).toISOString(),
      },
    }),
  },
  {
    test: (u) => /^\/api\/conversations\/[^/]+\/(actions|read|typing|pin-note|tags)$/.test(u.pathname),
    handler: (u) => {
      const convId = u.pathname.split("/")[3];
      const conv   = CONVERSATIONS.find((c) => c.id === convId) ?? CONVERSATIONS[0];
      return { ok: true, conversation: conv, appliedToContact: true, appliedToDeal: null };
    },
  },
  {
    test: (u) => u.pathname === "/api/conversations/bulk" || u.pathname === "/api/conversations/create",
    handler: () => ({ ok: true, conversation: { id: CONVERSATIONS[0].id } }),
  },
  {
    test: (u) => /^\/api\/conversations\/[^/]+\/forward$/.test(u.pathname),
    handler: () => ({ ok: true }),
  },
  {
    test: (u) => /^\/api\/conversations\/[^/]+\/template$/.test(u.pathname),
    handler: (u) => {
      const convId = u.pathname.split("/")[3];
      return {
        message: {
          id: `${convId}-tpl-${Date.now()}`,
          conversationId: convId,
          direction: "out",
          content: "Template enviado",
          messageType: "template",
          private: false,
          status: "SENT",
          createdAt: new Date().toISOString(),
          readAt: null,
          replyToId: null,
          reactions: [],
          media: null,
          sender: { id: USER.id, name: USER.name, kind: "AGENT" },
          metaError: null,
        },
      };
    },
  },

  /* ── Directory ── */
  {
    test: (u) => u.pathname === "/api/contacts",
    handler: () => ({
      items: CONTACTS_LIST,
      total: CONTACTS_LIST.length,
      page: 1,
      perPage: 20,
    }),
  },
  {
    test: (u) => /^\/api\/contacts\/[^/]+$/.test(u.pathname),
    handler: (u) => contactDetailMock(u.pathname.split("/")[3]),
  },
  {
    test: (u) => /^\/api\/contacts\/[^/]+\/timeline$/.test(u.pathname),
    handler: (u) => contactTimelineMock(u.pathname.split("/")[3]),
  },
  {
    test: (u) => u.pathname === "/api/companies/stats",
    handler: () => ({
      total: COMPANIES_LIST.length,
      withContacts: COMPANIES_LIST.filter((c) => (c._count?.contacts ?? 0) > 0).length,
      withoutEmail: COMPANIES_LIST.filter((c) => !c.domain).length,
      withoutPhone: COMPANIES_LIST.filter((c) => !c.phone).length,
    }),
  },
  {
    test: (u) => u.pathname === "/api/companies",
    handler: () => ({
      items: COMPANIES_LIST,
      total: COMPANIES_LIST.length,
      page: 1,
      perPage: 20,
    }),
  },
  {
    test: (u) => /^\/api\/companies\/[^/]+$/.test(u.pathname),
    // Como a API: o detalhe traz os contatos vinculados.
    handler: (u) => {
      const company = COMPANIES.find((c) => c.id === u.pathname.split("/")[3]) ?? COMPANIES[0];
      return {
        ...company,
        contacts: [{ id: "ct-1", name: "Ana Beatriz Costa", email: "ana@example.com", phone: "+5511999990007" }],
      };
    },
  },
  {
    test: (u) => u.pathname === "/api/activities",
    handler: () => ({ items: ACTIVITIES, total: ACTIVITIES.length, page: 1, perPage: 50 }),
  },
  {
    // Mesma regra da API: tipo TASK, em aberto, início já passou.
    test: (u) => u.pathname === "/api/activities/overdue-count",
    handler: () => ({
      count: ACTIVITIES.filter((a) => a.type === "TASK" && !a.completed && Date.parse(a.scheduledAt) < Date.now()).length,
    }),
  },
  {
    // Detalhe, concluir/reabrir e remarcar na prévia (a API real grava completed/completedAt/scheduledAt).
    test: (u, method) => (method === "GET" || method === "PUT" || method === "PATCH") && /^\/api\/activities\/[^/]+$/.test(u.pathname),
    handler: (u, init) => {
      const found = ACTIVITIES.find((a) => a.id === u.pathname.split("/")[3]);
      if (!found) return { ok: false };
      if ((init?.method ?? "GET").toUpperCase() === "GET") return found;
      const patch = parseMockBody(init) as { completed?: boolean; completedAt?: string | null; scheduledAt?: string };
      if (typeof patch.completed === "boolean") found.completed = patch.completed;
      if (typeof patch.scheduledAt === "string") found.scheduledAt = patch.scheduledAt;
      if (patch.completedAt !== undefined) (found as { completedAt: string | null }).completedAt = patch.completedAt;
      return found;
    },
  },

  /* ── Agentes de IA ── */
  ...AI_AGENT_ROUTES,

  /* ── Automations ── */
  {
    test: (u) => u.pathname === "/api/automations",
    handler: () => ({
      items: AUTOMATIONS.map(({ steps: _s, ...a }) => a),
      total: AUTOMATIONS.length,
      page: 1, perPage: 50,
    }),
  },
  {
    test: (u) => /^\/api\/automations\/[^/]+\/stats$/.test(u.pathname),
    // Os números são da au-3001; as demais automações da prévia ficam zeradas
    // para não repetir "1.310 execuções" em todo editor aberto.
    handler: (u) =>
      u.pathname.split("/")[3] === "au-3001"
        ? AUTOMATION_STATS
        : { trigger: {}, steps: {}, routes: {} },
  },
  {
    test: (u) => /^\/api\/automations\/[^/]+$/.test(u.pathname),
    handler: (u) => AUTOMATIONS.find((a) => a.id === u.pathname.split("/")[3]) ?? AUTOMATIONS[0],
  },

  /* ── Pipelines / Deals ── */
  {
    test: (u) => u.pathname === "/api/pipelines",
    handler: () => PIPELINES,
  },
  {
    test: (u) => /^\/api\/pipelines\/[^/]+\/stages$/.test(u.pathname) || u.pathname === "/api/stages",
    handler: () => STAGES,
  },
  {
    test: (u) => u.pathname === "/api/deals",
    handler: () => {
      const items = DEALS.map(enrichDeal);
      return { items, total: items.length, page: 1, perPage: 50 };
    },
  },
  {
    test: (u) => /^\/api\/deals\/[^/]+$/.test(u.pathname),
    handler: (u) => {
      const deal = DEALS.find((d) => d.id === u.pathname.split("/")[3]) ?? DEALS[0];
      const contact = CONTACTS.find((c) => c.id === deal.contactId) ?? CONTACTS[0];
      return {
        ...enrichDeal(deal),
        contact: {
          ...contact,
          tags: contact.tags,
          deals: contact.deals,
          activities: contact.activities,
        },
        customFields: {},
        lostReason: deal.lostReason,
      };
    },
  },
  // Perfil do usuário logado (Configurações › Perfil); sem isto a tela cai no erro.
  {
    test: (u, method) => method === "GET" && u.pathname === "/api/profile",
    handler: () => ({
      id: USER.id,
      name: USER.name,
      email: USER.email,
      role: USER.role,
      avatarUrl: null,
      phone: "(11) 99999-0000",
      signature: "Gestor · Demo",
      closingMessage: null,
      chatTheme: "azul",
    }),
  },
  // Preferências do usuário: no preview a chave "Nova interface" fica só no
  // navegador (`crm-ui`, ver `src/lib/ui-variant.ts`); sem isto o fallback
  // responde sem `appearance` e a interface volta para a atual.
  {
    test: (u, method) => method === "GET" && u.pathname === "/api/profile/preferences",
    handler: () => {
      let ui: "d4" | null = null;
      try {
        ui = window.localStorage.getItem("crm-ui") === "d4" ? "d4" : null;
      } catch {
        /* localStorage indisponível */
      }
      // `sidebar.items` vazio = menu padrão do catálogo (Perfil › Menu lateral).
      return { appearance: { theme: null, ui }, sidebar: { items: [] } };
    },
  },
  // Contatos: `/api/tags?counts=1` e `/api/custom-fields` devolvem LISTA (não
  // `{ items }`); sem isto o fallback quebra a tela no preview e nos testes e2e.
  {
    test: (u, method) => method === "GET" && u.pathname === "/api/tags" && u.searchParams.get("counts") === "1",
    handler: () => TAGS.map((t, i) => ({ ...t, dealCount: 3 - (i % 3), contactCount: 6 - i })),
  },
  {
    test: (u, method) => method === "GET" && u.pathname === "/api/custom-fields",
    handler: () => [],
  },
  {
    // GET /api/tags devolve a lista pura (backend `api/tags/route.ts`).
    test: (u, method) => method === "GET" && u.pathname === "/api/tags",
    handler: () => TAGS,
  },
  {
    test: (u) => u.pathname === "/api/deal-tags" || u.pathname === "/api/tags",
    handler: () => ({ items: TAGS, total: TAGS.length }),
  },
  {
    test: (u) => /^\/api\/pipelines\/[^/]+\/board/.test(u.pathname),
    handler: () => ({ stages: BOARD_STAGES }),
  },
  {
    test: (u) => /^\/api\/(deals|board)/.test(u.pathname),
    handler: () => ({ items: DEALS.map(enrichDeal), deals: DEALS.map(enrichDeal), stages: STAGES, total: DEALS.length }),
  },

  /* ── Analytics / Dashboard ── */
  {
    test: (u) => u.pathname === "/api/analytics/deals-overview",
    handler: () => DEALS_OVERVIEW,
  },

  /* ── Campanhas ── */
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/campaigns",
    handler: (u) => {
      const status = u.searchParams.get("status");
      const q = (u.searchParams.get("search") ?? "").trim().toLowerCase();
      const page = Math.max(1, Number(u.searchParams.get("page")) || 1);
      const perPage = Math.min(100, Math.max(1, Number(u.searchParams.get("perPage")) || 20));
      let items = [...MOCK_CAMPAIGN_LIST];
      if (status) items = items.filter((c) => c.status === status);
      if (q) items = items.filter((c) => c.name.toLowerCase().includes(q) || (c.segment?.name ?? "").toLowerCase().includes(q));
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const total = items.length;
      return { items: items.slice((page - 1) * perPage, page * perPage), total, page, perPage, totalPages: Math.max(1, Math.ceil(total / perPage)) };
    },
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/segments",
    handler: () => ({ segments: CAMPAIGN_SEGMENTS }),
  },
  {
    // Mesmos dados que o Kanban já montava pelos endpoints de fallback (tags, usuários,
    // pipelines); campos personalizados e motivos de perda seguem vindo pelos fallbacks.
    test: (u, m) => m === "GET" && u.pathname === "/api/kanban/filter-options",
    handler: () => ({
      tags: TAGS,
      users: AGENTS.map((a) => ({ id: a.id, name: a.name, avatarUrl: a.avatarUrl, role: a.role, type: "USER" })),
      pipelines: PIPELINES.map((p) => ({
        id: p.id, name: p.name, number: p.number,
        stages: p.stages.map((st, i) => ({ id: st.id, name: st.name, color: st.color, position: i })),
      })),
      dealCustomFields: [], contactCustomFields: [], sources: [], utmSources: [], lossReasons: [],
    }),
  },
  {
    test: (u, m) => m === "POST" && u.pathname === "/api/campaigns/preview",
    handler: (_u, init) => {
      const body = parseMockBody(init);
      const filters = body.filters && typeof body.filters === "object" ? (body.filters as Record<string, unknown>) : {};
      const count = campaignAudienceCount(filters);
      return { count, sample: CAMPAIGN_SAMPLE.slice(0, Math.min(count, 10)) };
    },
  },
  {
    test: (u, m) => m === "POST" && u.pathname === "/api/campaigns",
    handler: (_u, init) => {
      const body = parseMockBody(init);
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) return campaignErr(400, "Nome é obrigatório.");
      const type = body.type;
      if (type !== "TEMPLATE" && type !== "TEXT" && type !== "AUTOMATION") return campaignErr(400, "Tipo de campanha inválido.");
      const lastChannel = body.useLastConversationChannel === true;
      const channelId = typeof body.channelId === "string" ? body.channelId : "";
      if (!lastChannel && !channelId) return campaignErr(400, "Canal é obrigatório.");
      const ch = CAMPAIGN_API_CHANNELS.find((c) => c.id === channelId);
      const number = MOCK_CAMPAIGN_LIST.reduce((max, c) => Math.max(max, c.number), 0) + 1;
      const seg = typeof body.segmentId === "string" ? CAMPAIGN_SEGMENTS.find((s) => s.id === body.segmentId) : undefined;
      const rate = Number(body.sendRate);
      const created = mkCampaign({
        id: `camp-${number}`, number, name, status: "DRAFT", type, createdAt: "2026-12-18T12:00:00.000Z",
        channel: ch ? { id: ch.id, name: ch.name, provider: ch.provider } : CAMP_CH,
        segment: seg ? { id: seg.id, name: seg.name } : null,
        templateName: typeof body.templateName === "string" ? body.templateName : null,
        templateLanguage: typeof body.templateLanguage === "string" ? body.templateLanguage : null,
        textContent: typeof body.textContent === "string" ? body.textContent : null,
        automationId: typeof body.automationId === "string" ? body.automationId : null,
        scheduledAt: typeof body.scheduledAt === "string" ? body.scheduledAt : null,
        sendRate: Number.isFinite(rate) ? Math.min(30, Math.max(1, Math.round(rate))) : 20,
      });
      MOCK_CAMPAIGN_LIST = [created, ...MOCK_CAMPAIGN_LIST];
      return { __mockStatus: 201, body: { campaign: { id: created.id, number: created.number } } };
    },
  },
  {
    test: (u, m) => m === "POST" && /^\/api\/campaigns\/[^/]+\/pause$/.test(u.pathname),
    handler: (u) => {
      const c = MOCK_CAMPAIGN_LIST.find((x) => x.id === campaignId(u));
      if (!c) return campaignErr(404, "Campanha não encontrada.");
      if (c.status !== "SENDING" && c.status !== "PROCESSING") return campaignErr(409, "Apenas campanhas em envio podem ser pausadas.");
      c.status = "PAUSED";
      return { message: "Campanha pausada.", status: "PAUSED" };
    },
  },
  {
    test: (u, m) => m === "POST" && /^\/api\/campaigns\/[^/]+\/resume$/.test(u.pathname),
    handler: (u) => {
      const c = MOCK_CAMPAIGN_LIST.find((x) => x.id === campaignId(u));
      if (!c) return campaignErr(404, "Campanha não encontrada.");
      if (c.status !== "PAUSED") return campaignErr(409, "Apenas campanhas pausadas podem ser retomadas.");
      c.status = "SENDING";
      return { message: "Campanha retomada." };
    },
  },
  {
    test: (u, m) => m === "DELETE" && /^\/api\/campaigns\/[^/]+$/.test(u.pathname),
    handler: (u) => {
      const c = MOCK_CAMPAIGN_LIST.find((x) => x.id === campaignId(u));
      if (!c) return campaignErr(404, "Campanha não encontrada.");
      if (!CAMPAIGN_DELETABLE.includes(c.status)) return campaignErr(409, "Campanhas ativas não podem ser excluídas.");
      MOCK_CAMPAIGN_LIST = MOCK_CAMPAIGN_LIST.filter((x) => x.id !== c.id);
      return { ok: true };
    },
  },

  /* ── Misc ── */
  {
    test: (u) => u.pathname === "/api/channels",
    // `channels` é o que a tela de campanha lê; `items`/`total` seguem para os outros leitores.
    handler: () => ({ items: CHANNELS, total: CHANNELS.length, channels: CAMPAIGN_API_CHANNELS }),
  },
  {
    test: (u) => u.pathname === "/api/quick-replies",
    handler: () => ({ items: QUICK_REPLIES, total: QUICK_REPLIES.length }),
  },
  {
    test: (u) => u.pathname === "/api/templates",
    handler: () => INTERNAL_TEMPLATES,
  },
  {
    test: (u) => u.pathname === "/api/whatsapp-template-configs/agent-enabled",
    handler: () => ({ items: WA_TEMPLATES, total: WA_TEMPLATES.length }),
  },
  {
    // Automação usa os aprovados (shape de array, igual ao endpoint real).
    test: (u) => u.pathname === "/api/whatsapp-template-configs/approved",
    handler: () => WA_APPROVED_TEMPLATES,
  },
  {
    test: (u) => u.pathname === "/api/health",
    handler: () => ({ status: "ok", preview: true }),
  },
  {
    test: (u) => u.pathname.startsWith("/api/push/"),
    handler: () => ({ ok: true }),
  },
  {
    test: (u) => u.pathname.startsWith("/api/notifications"),
    handler: () => ({ items: [], total: 0 }),
  },
  {
    test: (u) => u.pathname === "/api/media/transcribe",
    handler: () => ({ transcript: "Quinta às 14h está ótimo pra mim!" }),
  },
  {
    test: (u) => /^\/api\/messages\/[^/]+\/reactions$/.test(u.pathname),
    handler: () => ({ reactions: [{ emoji: "👍", count: 1, byMe: true }] }),
  },
  {
    test: (u) => /^\/api\/ai-agents\/drafts\/[^/]+\/(approve|discard)$/.test(u.pathname),
    handler: () => ({ ok: true }),
  },

  /* ── E-mail: conta, lista e leitura de exemplo ── */
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/email-accounts",
    handler: () => ({ accounts: [EMAIL_ACCOUNT] }),
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/email-custom-folders",
    handler: () => ({ folders: [] }),
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/emails",
    handler: (u) => {
      const folder = u.searchParams.get("folder") ?? "INBOX";
      const emails = EMAIL_ITEMS.filter((e) => e.folder === folder);
      return { emails, pagination: { page: 1, perPage: 50, total: emails.length, pages: 1 } };
    },
  },
  {
    test: (u, m) => m === "GET" && /^\/api\/emails\/[^/]+$/.test(u.pathname),
    handler: (u) => {
      const id = u.pathname.split("/")[3];
      const e = EMAIL_ITEMS.find((x) => x.id === id) ?? EMAIL_ITEMS[0];
      return {
        email: {
          ...e,
          bodyHtml: `<p>${e.bodyText}</p><p>Abraços,<br/>${e.fromName ?? e.fromAddress}</p>`,
          messageId: `<${e.id}@example.com>`,
          account: { id: EMAIL_ACCOUNT.id, email: EMAIL_ACCOUNT.email, visibility: EMAIL_ACCOUNT.visibility },
        },
      };
    },
  },
  /* ── Grupos de WhatsApp: número conectado, grupos e mensagens de exemplo ── */
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/whatsapp-groups",
    handler: () => ({
      connected: true,
      channel: { id: "ch-qr", name: "WhatsApp Vendas", phoneNumber: "+5511999990017" },
      groups: WA_GROUPS,
    }),
  },
  {
    test: (u, m) => m === "GET" && /^\/api\/whatsapp-groups\/[^/]+$/.test(u.pathname),
    handler: (u) => {
      const id = decodeURIComponent(u.pathname.split("/")[3]);
      const g = WA_GROUPS.find((x) => x.id === id) ?? WA_GROUPS[0];
      return { group: { ...g, members: WA_GROUP_MEMBERS, company: null } };
    },
  },
  {
    test: (u, m) => m === "GET" && /^\/api\/whatsapp-groups\/[^/]+\/messages$/.test(u.pathname),
    handler: (u) => {
      const id = decodeURIComponent(u.pathname.split("/")[3]);
      return { messages: WA_GROUP_MESSAGES.filter((msg) => msg.groupId === id).map(({ groupId: _g, ...msg }) => msg) };
    },
  },
  /* ── Bwipo Chat (chat interno): salas e mensagens de exemplo ── */
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/team-chat/rooms",
    handler: () => ({ rooms: TEAM_CHAT_ROOMS }),
  },
  {
    test: (u, m) => m === "GET" && /^\/api\/team-chat\/rooms\/[^/]+\/messages$/.test(u.pathname),
    handler: (u) => {
      const roomId = u.pathname.split("/")[4];
      return { messages: TEAM_CHAT_MESSAGES.filter((msg) => msg.roomId === roomId) };
    },
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/team-chat/colleagues",
    handler: () => ({ colleagues: TEAM_CHAT_PEOPLE }),
  },
  {
    // A API devolve `{ destinations }`; o fallback `{ items }` derrubava "Enviar para o Bwipo Chat" e "Encaminhar".
    test: (u, m) => m === "GET" && u.pathname === "/api/team-chat/destinations",
    handler: (u) => {
      const q = (u.searchParams.get("q") ?? "").trim().toLowerCase();
      const rooms = TEAM_CHAT_ROOMS.map((r) => ({
        roomId: r.id, personId: r.peer?.id ?? null, kind: r.kind, section: r.kind === "DM" ? "people" : "channels",
        name: r.name, memberCount: r.memberCount, lastMessageAt: r.lastMessageAt,
      }));
      return { destinations: rooms.filter((d) => d.name.toLowerCase().includes(q)) };
    },
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/team-chat/records/preview",
    handler: () => ({ card: null }),
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/team-chat/share/access",
    handler: () => ({ rooms: [] }),
  },
  {
    test: (u, m) => m === "GET" && /^\/api\/team-chat\/rooms\/[^/]+\/notes$/.test(u.pathname),
    handler: () => ({ notes: [] }),
  },
  {
    test: (u, m) => m === "GET" && u.pathname.startsWith("/api/team-chat/work-items"),
    handler: () => ({ items: [] }),
  },
  /* ── Configurações: telas que esperam lista simples ou objeto próprio ── */
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/settings/api-tokens",
    handler: () => [
      { id: "tk-1", name: "Integração n8n", tokenPrefix: "bwp_4f2a", lastUsedAt: "2026-06-01T10:00:00Z", expiresAt: null, createdAt: "2026-03-10T12:00:00Z" },
      { id: "tk-2", name: "Relatórios BI", tokenPrefix: "bwp_9c1e", lastUsedAt: null, expiresAt: "2026-12-31T00:00:00Z", createdAt: "2026-05-02T12:00:00Z" },
    ],
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/settings/mcp",
    handler: () => ({
      config: { enabled: false, allowedScopes: ["contacts:read"], allowAllUsers: false, exposeContactPii: false, customFieldIds: [] },
      customFields: [],
      canManage: true,
      canConnect: false,
      cannotConnectReason: "mcp_disabled",
      connectionUrl: null,
      configError: null,
      scopes: [
        { id: "contacts:read", label: "Ler contatos", description: "Buscar e ler contatos e empresas." },
        { id: "deals:read", label: "Ler negócios", description: "Buscar negócios e etapas do funil." },
      ],
      status: null,
    }),
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/settings/quick-replies",
    handler: () => [
      { id: "qr-1", title: "Saudação", content: "Olá! Como posso ajudar?", groupId: "qrg-1", group: { id: "qrg-1", name: "Início" } },
      { id: "qr-2", title: "Horário", content: "Atendemos de segunda a sexta, das 8h às 18h.", groupId: "qrg-2", group: { id: "qrg-2", name: "Atendimento" } },
    ],
  },
  {
    // A API devolve a lista direta; o fallback `{ items }` quebrava o raio do campo de mensagem.
    test: (u, m) => m === "GET" && u.pathname === "/api/settings/quick-replies/groups",
    handler: () => [
      { id: "qrg-1", name: "Início", order: 0, _count: { quickReplies: 1 } },
      { id: "qrg-2", name: "Atendimento", order: 1, _count: { quickReplies: 1 } },
    ],
  },
  {
    test: (u, m) => m === "GET" && u.pathname === "/api/whatsapp-flow-definitions",
    handler: () => [],
  },
  /* ── RBAC v2: Roles ── */
  {
    test: (u) => u.pathname === "/api/roles",
    handler: () => ROLES,
  },
  {
    test: (u) => /^\/api\/roles\/[^/]+\/assignments$/.test(u.pathname),
    handler: (u) => {
      const roleId = u.pathname.split("/")[3];
      const role = ROLES.find((r) => r.id === roleId) ?? ROLES[0];
      return role._members ?? [];
    },
  },
  {
    test: (u) => /^\/api\/roles\/[^/]+\/assignments\/[^/]+$/.test(u.pathname),
    handler: () => ({ ok: true }),
  },
  {
    test: (u) => /^\/api\/roles\/[^/]+$/.test(u.pathname),
    handler: (u) => ROLES.find((r) => r.id === u.pathname.split("/")[3]) ?? ROLES[0],
  },

  /* ── RBAC v2: Permissions catalog ── */
  {
    test: (u) => u.pathname === "/api/permissions/catalog",
    // O editor de papéis (RBAC v2) lê `actions`; `permissions` fica para quem usa o formato antigo.
    handler: () => ({
      resources: PERMISSION_CATALOG_MOCK.map((r) => ({
        ...r,
        actions: r.permissions.map((p) => ({
          action: p.key.split(":").slice(1).join(":"),
          label: p.label,
          ...("destructive" in p && p.destructive ? { destructive: true } : {}),
        })),
      })),
    }),
  },

  /* ── RBAC v2: Effective permissions ── */
  {
    test: (u) => /^\/api\/users\/[^/]+\/effective-permissions$/.test(u.pathname),
    handler: () => EFFECTIVE_PERMISSIONS_MOCK,
  },

  /* ── Settings: Feature flags ── */
  {
    test: (u) => u.pathname === "/api/settings/feature-flags",
    handler: () => FEATURE_FLAGS_MOCK,
  },
];

export function findMockResponse(url: URL, init?: RequestInit): Response | null {
  const method = (init?.method ?? "GET").toUpperCase();
  for (const route of ROUTES) {
    if (route.test(url, method)) {
      const payload = route.handler(url, init);
      // Handler pode pedir um status HTTP diferente de 200 (ex.: 409 de campanha).
      const forced = payload && typeof payload === "object" && "__mockStatus" in payload
        ? (payload as { __mockStatus: number; body: unknown })
        : null;
      return new Response(JSON.stringify(forced ? forced.body : payload), {
        status: forced ? forced.__mockStatus : 200,
        headers: { "Content-Type": "application/json", "X-Preview-Mock": "1" },
      });
    }
  }
  // Fallback GET → lista vazia
  if (method === "GET" && url.pathname.startsWith("/api/")) {
    return new Response(
      JSON.stringify({ items: [], total: 0, page: 1, perPage: 50 }),
      { status: 200, headers: { "Content-Type": "application/json", "X-Preview-Mock": "1-fallback" } },
    );
  }
  // Fallback mutations
  if (url.pathname.startsWith("/api/")) {
    return new Response(
      JSON.stringify({ ok: true }),
      { status: 200, headers: { "Content-Type": "application/json", "X-Preview-Mock": "1-mutation" } },
    );
  }
  return null;
}
