"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  IconBrain,
  IconTrash,
  IconSend,
  IconShieldCheck,
  IconPlus,
  IconList,
  IconRocket,
  IconAlertCircle,
  IconClock,
  IconCheck,
  IconUpload,
  IconX,
  IconFile,
  IconInfoCircle,
  IconLoader2,
  IconRefresh,
  IconSearch,
  IconBulb,
  IconTool,
  IconRoute,
  IconArrowRight,
  IconMoodSad2,
  IconMoodSmile,
  IconAlertTriangle,
  IconMessageCircle2,
  IconTextSize,
  IconListCheck,
  IconUser,
  IconChevronDown,
  IconChevronUp,
  IconGripVertical,
  IconPencil,
  IconDownload,
  IconFileImport,
  IconHome,
  IconBook,
  IconUsers,
  IconFlask,
  IconChecks,
  IconTag,
  IconArrowsRightLeft,
  IconChecklist,
  IconNote,
  IconMessageCircleQuestion,
  IconTarget,
  IconCircleCheck,
  IconCircleX,
  IconChevronRight,
  IconBan,
  IconReportAnalytics,
  IconKey,
} from "@tabler/icons-react";

import { AppV2PageShell } from "../../_v2-page-shell";
import {
  Select,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ApiError, apiFetch, parseApiResponse } from "@/lib/api";
import { toast } from "sonner";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { OpenAiKeyField } from "@/components/agent-settings/openai-key-field";
import { looksLikeOpenAiApiKey } from "@/lib/agent-key";
import { cn, formatDate } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { TestConversations } from "./test-conversations";
import { CompareHuman } from "./compare-human";
import { FeedbackHomeCard, FeedbackReport, type FeedbackTarget } from "./feedback-report";
import { LearnFromConversations } from "./learn-conversations";
import { ActionsReport } from "./actions-report";
import { EngineAudit } from "./engine-audit";
import { ReplyQuality } from "./reply-quality";
import { IconChip, Pill, SURFACE, Segmented, TABS_LIST, TABS_TRIGGER, type Tone } from "./ui";
import { buildPublishDiff, type DiffLine, type DiffSection } from "./publish-diff";
import {
  DestinationOwnershipField,
  destinationHasOwnership,
  nextDestination,
  type DestinationChange,
  type DestinationValue,
} from "./destination-ownership";
import { FirstAttendanceField } from "./first-attendance";
import { WaitEstimateCard, type WaitEstimateValue } from "./wait-estimate-card";
import { CalendarStep } from "./calendar-step";
import { NoticesStep } from "./notices-step";
import { AutoSendStep } from "./auto-send-step";
import { VOICE_DEFAULTS, VoiceStep, looksLikeVoiceKey } from "./voice-step";
import { TextListEditor } from "./text-list-editor";
import { MaterialAttachments } from "./material-attachments";
import { RulesExportMenu } from "./rules-export-menu";
import { ACTION_TYPES, CONDITIONS_WITH_VALUES, CONDITION_PLACEHOLDER, CONDITION_TYPES } from "./rules-options";
import { RulesD4 } from "./rules-d4";
import { newSaveTrack, useSaveOnLeave, waitLeaveSave } from "./save-on-leave";
import { AgentStateD4, ModelKeysD4, PublishCardD4, PublishDialogD4, VersionListD4 } from "./publish-d4";
import { ConfigReviewCard } from "./config-review";
import { ConfigValidation, PublishBlockedDialog, RoutingMap, useConfigValidation, publishErrorText, type BreakGlassInput, type BreakGlassState } from "./config-validation";
import type { ValidationFinding } from "./config-validation-target";
import { ListenHomeCard, ListenTeam } from "./listen-team";
import { ModelPicker } from "./model-picker";
import { modelCostNotice, type CatalogModelOption } from "./model-catalog-ui";
import {
  AgentFormD4,
  Button,
  CHIPS_MAX,
  CardD4,
  ChipInput,
  FieldD4,
  Input,
  Label,
  MultiSelectPopover,
  RadioCardsD4,
  SelectContent,
  SelectTrigger,
  ShortListD4,
  Switch,
  Textarea,
  useStepsClass,
} from "./form";
import { useAgentFormD4 } from "./form-context";
import { AddListD4, AskD4, EditorCardD4, PartsNavD4, ToggleListD4, useReturnToList } from "./parts-d4";
import { AddFileDialogD4, AddTextDialogD4, EditMaterialDialogD4, MaterialRowsD4 } from "./materials-d4";
import { ContextFieldsD4 } from "./context-fields-d4";
import { D4Badge } from "@/components/crm/d4";
import { WeekHoursD4, type WeekSlot } from "./week-hours-d4";
import { AgentEditorD4, AgentEditorErrorD4, AgentEditorSkeletonD4, type SaveState } from "./agent-editor-d4";
import { AgentHomeD4, AgentKpisD4, type CheckItem } from "./agent-overview-d4";
import { type SectionId } from "./editor-tabs";
import { TestChatD4 } from "./test-chat-d4";
import { useTestChat } from "./use-test-chat";

// ─────────────────────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────────────────────

type AgentDetail = {
  id: string;
  name: string;
  active: boolean;
  /** Config publicada (usada pelo WhatsApp). */
  publishedConfig: Record<string, unknown>;
  /** Config em rascunho (usada pela aba Testar). */
  draftConfig?: Record<string, unknown>;
  /** Config efetiva exibida: rascunho primeiro. */
  config: Record<string, unknown>;
  hasUnpublishedChanges: boolean;
  /** Número da última versão publicada (0 se nunca publicado). */
  lastVersionNumber: number;
  hasOwnOpenaiKey: boolean;
  openaiApiKeyHint: string | null;
  hasAnthropicKey?: boolean;
  anthropicApiKeyHint?: string | null;
  hasVoiceKey?: boolean;
  voiceApiKeyHint?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Contador do rascunho: o salvamento manda o que carregou; mudou no servidor → 409. */
  draftVersion?: number;
};

type Catalogs = {
  departments: Array<{ id: string; name: string }>;
  distributionRules: Array<{ id: string; name: string }>;
  users: Array<{ id: string; name: string; type: string }>;
  aiAgents: Array<{ id: string; name: string }>;
  messageTemplates: Array<{ id: string; name: string }>;
  /** Flows publicados (aba Flows das mensagens). */
  messageFlows?: Array<{ id: string; name: string }>;
  knowledgeDocs: Array<{ id: string; name: string; title?: string }>;
  channels: Array<{ id: string; name: string }>;
  pipelines: Array<{ id: string; name: string; stages: Array<{ id: string; name: string; isLost?: boolean }> }>;
  tags?: Array<{ id: string; name: string }>;
  /** Tabulações (folhas), "Pai › Filha". */
  tabulations?: Array<{ id: string; name: string }>;
  contactCustomFields: Array<{ id: string; name: string }>;
  dealCustomFields: Array<{ id: string; name: string }>;
  products: Array<{ id: string; name: string }>;
  whatsappTemplates: Array<{ id: string; name: string }>;
  /** Lista fixa do CRM + modelos descobertos em "Atualizar modelos". */
  models: CatalogModelOption[];
  contacts: Array<{ id: string; name: string; phone?: string | null; email?: string | null }>;
  /** Papéis do CRM, para o repasse por leads. */
  roles?: Array<{ id: string; name: string }>;
  /** Quem está em cada departamento. */
  departmentMembers?: Array<{ departmentId: string; userId: string }>;
  /** Cargo atribuído (papel → pessoa). Não é o enum User.role. */
  roleAssignments?: Array<{ roleId: string; userId: string }>;
  /** Motivos de perda ativos da organização. */
  lossReasons?: Array<{ id: string; name: string }>;
};

type KnowledgeDoc = {
  id: string;
  title: string;
  source: string;
  mimeType?: string;
  sizeBytes: number;
  status: "PENDING" | "INDEXING" | "READY" | "FAILED";
  errorMessage?: string | null;
  chunkCount?: number;
  createdAt: string;
};

export type TestResult = {
  userMessage: string;
  appliedRuleId: string | null;
  appliedRuleName?: string | null;
  themeId: string | null;
  themeName?: string | null;
  reply: string;
  reason: string;
  handoff: boolean;
  closed: boolean;
  toolCalls: Array<{ toolName: string; args: unknown; result: unknown }>;
  ragChunks: Array<{ docId?: string; docTitle?: string; text?: string; score?: number }>;
  executedActions: Array<{ action: Record<string, unknown>; label: string } | Record<string, unknown>>;
  discardedActions: Array<{ action: Record<string, unknown>; label: string; reason: string } | Record<string, unknown>>;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  tone?: string;
  responseLength?: string;
  globalRules?: string[];
  systemPrompt?: string;
  expandedByLength?: boolean;
  crmContext?: {
    contact?: Record<string, unknown> | null;
    selectedDeal?: Record<string, unknown> | null;
    deals?: Array<Record<string, unknown>>;
  };
  dealSelectionReason?: string;
  scrubbedFields?: string[];
  stage?: "idle" | "confirming" | "identifying" | "active" | "closed";
  /** Botões/lista que a produção mandaria; `reply` traz as opções numeradas. */
  interactive?: { kind: "buttons" | "list"; body: string; labels: string[]; displayContent: string } | null;
  /** Opção da mensagem anterior que o cliente escolheu (clique ou número). */
  chosenOption?: string | null;
  /** Texto da mensagem pronta que sairia em seguida, no WhatsApp. */
  materialText?: string;
  /** Texto que seria falado: a resposta iria por áudio e `reply` é a linha escrita que acompanha. */
  voiceText?: string;
  /** Previsão de espera calculada na transferência (só com a opção ligada). */
  waitEstimate?: WaitEstimateFacts;
};

type WaitEstimateFacts = {
  mode?: string;
  state?: "busy" | "unknown" | "closed";
  outcome?: string;
  ahead?: number;
  agents?: number;
  concurrent?: number;
  samples?: number;
  windowMinutes?: number;
  method?: "A" | "B";
  raw?: number;
  limited?: number;
  range?: string;
  origin?: "cache" | "db";
};

/** Rótulo amigável para a ferramenta chamada (sem jargão de código). */
const TOOL_LABELS: Record<string, string> = {
  search_products: "Buscar produtos no catálogo",
  search_crm_records: "Buscar dados do cliente/negócio no CRM",
  knowledge_search: "Buscar nos materiais de consulta",
  list_message_models: "Listar mensagens prontas",
};

function toolLabel(name: string): string {
  return TOOL_LABELS[name] ?? name;
}

const RESPONSE_LENGTH_LABELS: Record<string, string> = {
  short: "Curta",
  medium: "Média",
  long: "Detalhada",
};

export type ChatTurn = {
  id: string;
  userMessage: string;
  result?: TestResult;
  error?: string;
};

// ─────────────────────────────────────────────────────────────────────────────
// Constantes de opções
// ─────────────────────────────────────────────────────────────────────────────

const BEHAVIOR_OPTIONS = [
  { value: "objective", label: "Mais previsível", description: "Respostas diretas, consistentes e sem muita variação." },
  { value: "balanced", label: "Equilibrado", description: "Respostas naturais, mantendo consistência e objetividade." },
  { value: "natural", label: "Mais natural", description: "Conversa mais espontânea, com maior variedade na forma de responder." },
  { value: "creative", label: "Mais criativo", description: "Respostas mais variadas e flexíveis, com maior liberdade na comunicação." },
];

const TYPING_PACE_OPTIONS = [
  { value: "10", label: "Rápido" },
  { value: "25", label: "Normal" },
  { value: "50", label: "Calmo" },
  { value: "90", label: "Lento" },
];

const ON_DEAL_NOT_FOUND_OPTIONS = [
  { value: "ask_identification", label: "Pedir e-mail ou documento e passar para a equipe" },
  { value: "create_deal", label: "Criar um negócio e seguir atendendo" },
  { value: "handoff", label: "Passar para a equipe" },
];

const POST_CLOSE_BEHAVIOR_OPTIONS = [
  { value: "no_reply", label: "Não responder" },
  { value: "short_reply", label: "Responder curtinho" },
  { value: "reopen_and_route", label: "Reabrir e encaminhar" },
  { value: "ask_with_options", label: "Perguntar com botões" },
  { value: "handoff", label: "Transferir para a equipe" },
];

/** Casos depois de encerrar; `fallback` = padrão do motor quando não configurado. */
const POST_CLOSE_CASES = [
  { key: "courtesyBehavior", caseType: "courtesy", fallback: "no_reply", label: "Agradeceu, confirmou ou se despediu", tooltip: "“valeu”, “deu certo”, “combinado”, botão “não”." },
  { key: "newDemandBehavior", caseType: "new_demand", fallback: "reopen_and_route", label: "Trouxe um pedido novo", tooltip: "“preciso de…”, “não consegui…”, botão “sim”." },
  { key: "ambiguousBehavior", caseType: "ambiguous", fallback: "ask_with_options", label: "Não deu para saber", tooltip: "“oi”, “??”. A pergunta com botões sai uma vez por janela." },
] as const;

const EMOJI_OPTIONS = [
  { value: "none", label: "Nenhum", example: "Sua entrega está prevista para 02/10. Quer que eu te passe como acompanhar?" },
  { value: "light", label: "Poucos", example: "Sua entrega está prevista para 02/10 📅 Quer que eu te passe como acompanhar?" },
  { value: "moderate", label: "À vontade", example: "📅 Entrega: 02/10\n👉 Quer que eu te passe como acompanhar? 😊" },
];

const BOLD_OPTIONS = [
  { value: "auto", label: "Automático", hint: "Como o modelo achar melhor.", example: "Sua entrega está prevista para 02/10. Para acompanhar, toque em Meus pedidos." },
  { value: "key", label: "Destacar o importante", hint: "Datas, valores, botões e telas; até 4 por mensagem.", example: "Sua entrega está prevista para *02/10*. Para acompanhar, toque em *Meus pedidos*." },
  { value: "off", label: "Sem negrito", hint: "Tira os asteriscos.", example: "Sua entrega está prevista para 02/10. Para acompanhar, toque em Meus pedidos." },
];

/** Texto de exemplo com o negrito do WhatsApp (*x*) desenhado. */
function WhatsAppBoldPreview({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*[^*]+\*)/g).map((part, i) =>
        part.startsWith("*") && part.endsWith("*") && part.length > 2 ? (
          <b key={i} className="font-semibold text-foreground">
            {part.slice(1, -1)}
          </b>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

/** Só o que o motor faz para cada tipo de mídia. */
const MEDIA_ACTION_OPTIONS: Record<"audio" | "image" | "document", Array<{ value: string; label: string }>> = {
  audio: [
    { value: "transcribe", label: "Transcrever e continuar o atendimento" },
    { value: "ask_text", label: "Pedir para o cliente escrever" },
    { value: "handoff", label: "Passar para a equipe" },
  ],
  image: [
    { value: "describe", label: "Ler a imagem e continuar o atendimento" },
    { value: "ask_text", label: "Pedir para o cliente escrever" },
    { value: "handoff", label: "Passar para a equipe" },
  ],
  document: [
    { value: "describe", label: "Ler o documento e continuar o atendimento" },
    { value: "ask_text", label: "Pedir para o cliente escrever" },
    { value: "handoff", label: "Passar para a equipe" },
  ],
};
const MEDIA_KIND_LABEL = { audio: "Áudio", image: "Imagem", document: "Documento" } as const;
const MEDIA_KIND_HINT = {
  audio: "Transcrito com a chave do próprio agente (a mesma conta que ele usa para responder).",
  image: "O modelo do agente descreve a imagem e copia o texto que aparece nela (print de erro, comprovante).",
  document: "Lê o texto de PDF, DOCX e arquivo de texto (fatura, contrato, comprovante). PDF escaneado não tem texto: o agente pede um print ou que o cliente escreva.",
} as const;

const DEST_KIND_OPTIONS = [
  { value: "department", label: "Departamento" },
  { value: "distribution_rule", label: "Fila automática" },
  { value: "user", label: "Uma pessoa" },
  { value: "ai_agent", label: "Outro agente" },
  { value: "automation", label: "Automação" },
];

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Dicionário da tela: termo técnico do motor → o que aparece na tela, em português simples. */
// ─────────────────────────────────────────────────────────────────────────────
// Defaults da configuração (garante que todos os campos existam)
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_CONFIG: Record<string, unknown> = {
  name: "",
  flow: "full",
  channelIds: [],
  model: "gpt-4o-mini",
  responseBehavior: "balanced",
  responseLength: "medium",
  autonomyMode: "suggest",
  simulateTyping: true,
  typingPerCharMs: 25,
  markMessagesRead: true,
  useDispatchText: false,
  allowedDomains: [],
  tone: "",
  globalRules: [],
  variables: [],
  contextFields: { contact: [], deal: [] },
  dealSelection: "latest",
  media: {
    audio: { action: "handoff" },
    image: { action: "handoff" },
    document: { action: "handoff" },
    confirmUnderstanding: true,
  },
  allowedKnowledgeDocIds: [],
  allowedMessageModelIds: [],
  allowedFlowIds: [],
  productPolicy: {
    enabled: false,
    maxItems: 3,
    showPrice: false,
    showConditions: false,
    showImage: false,
    showLink: false,
    citableFields: [],
    actions: [],
    sendCard: false,
  },
  voice: { ...VOICE_DEFAULTS },
  entry: {
    openingEnabled: true,
    openingMessage: "",
    confirmContact: true,
    confirmationFields: [],
    confirmationMessage: "",
    identificationMessage: "",
    onDealNotFound: "ask_identification",
    automationVariablesMapping: {},
    maxAttempts: 2,
  },
  themes: [],
  rules: [],
  handoff: {
    defaultDestination: { type: "department" },
    message: "Vou transferir você para um atendente da equipe.",
    humanRequestKeywords: ["humano", "pessoa", "atendente", "consultor"],
  },
  closure: {
    postCloseWindowHours: 6,
    courtesyBehavior: "short_reply",
    newDemandBehavior: "reopen_and_route",
    ambiguousBehavior: "ask_with_options",
    returnToOriginStage: true,
    goodbyeMessage: "",
  },
  limits: {
    maxCourtesyReplies: 1,
    maxHelpOffers: 1,
    maxStalledExchanges: 2,
    stalledExchangesAction: "handoff",
    nonsenseLimit: 3,
    nonsenseAction: "warn_and_silence",
    silenceMinutes: 30,
    loopDetectionWindowMinutes: 60,
    maxLoopCount: 3,
  },
  fallback: {
    unknown: { message: "", action: "handoff" },
    humanRequest: { message: "" },
    noSource: { message: "" },
    error: { message: "" },
  },
  scope: { message: "", forbidden: [] },
  sentiment: { enabled: false, threshold: "dissatisfied", action: "handoff" },
  survey: {
    enabled: false,
    type: "nps",
    when: "immediate",
    question: "Como foi o atendimento?",
    askReason: true,
    maxFrequencyDays: 30,
  },
  businessHours: null,
  inactivity: { enabled: false, nudgeAfter: 30, closeAfter: 1440 },
  tabulation: { enabled: false, when: "on_close", required: false, byTheme: {}, mode: "suggest" },
  enabledTools: [],
  toolGovernor: { maxCallsPerTurn: 6, maxRepeatsPerTool: 2 },
  dailyTokenCap: 0,
};

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function mergeDefaults<T>(target: T, defaults: Record<string, unknown>): T {
  if (target === undefined || target === null) return JSON.parse(JSON.stringify(defaults)) as T;
  const clone = JSON.parse(JSON.stringify(target)) as Record<string, unknown>;
  for (const key of Object.keys(defaults)) {
    if (!(key in clone)) {
      clone[key] = JSON.parse(JSON.stringify(defaults[key]));
    } else if (isObject(defaults[key]) && isObject(clone[key])) {
      clone[key] = mergeDefaults(clone[key], defaults[key] as Record<string, unknown>);
    } else if (Array.isArray(defaults[key]) && !Array.isArray(clone[key])) {
      clone[key] = JSON.parse(JSON.stringify(defaults[key]));
    }
  }
  return clone as T;
}

function clone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

function getPath(obj: Record<string, unknown>, path: string, fallback: unknown = undefined) {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    if (!isObject(cur)) return fallback;
    cur = cur[p];
  }
  return cur === undefined ? fallback : cur;
}

export function setPath(obj: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
  const parts = path.split(".");
  const next = clone(obj);
  let cur: Record<string, unknown> = next;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    cur[p] = isObject(cur[p]) ? clone(cur[p]) : {};
    cur = cur[p] as Record<string, unknown>;
  }
  // undefined remove a chave: campo opcional ausente não pode ficar gravado como "vazio".
  if (value === undefined) delete cur[parts[parts.length - 1]];
  else cur[parts[parts.length - 1]] = value;
  return next;
}

// ─────────────────────────────────────────────────────────────────────────────
// API
// ─────────────────────────────────────────────────────────────────────────────

async function fetchAgent(id: string): Promise<AgentDetail> {
  const res = await apiFetch(`/api/ai-agents-v2/${id}`);
  return parseApiResponse<AgentDetail>(res, "Erro ao carregar agente v2.");
}

async function updateAgentMeta(
  id: string,
  body: { name?: string; active?: boolean; openaiApiKey?: string | null; anthropicApiKey?: string | null; voiceApiKey?: string | null; confirmAnyChannel?: boolean },
): Promise<AgentDetail> {
  const res = await apiFetch(`/api/ai-agents-v2/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return parseApiResponse<AgentDetail>(res, "Erro ao salvar agente v2.");
}

/** O rascunho mudou no servidor desde que esta tela o carregou (outra aba/janela salvou). */
class DraftConflictError extends Error {
  readonly code = "DRAFT_CONFLICT";
}

async function saveDraft(id: string, config: Record<string, unknown>, expectedDraftVersion: number | null): Promise<AgentDetail> {
  const res = await apiFetch(`/api/ai-agents-v2/${id}/draft`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ config, ...(typeof expectedDraftVersion === "number" ? { expectedDraftVersion } : {}) }),
  });
  if (res.status === 409) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new DraftConflictError(body?.message ?? "O rascunho foi alterado em outra janela.");
  }
  return parseApiResponse<AgentDetail>(res, "Erro ao salvar rascunho.");
}

/**
 * O servidor barrou a publicação pelos validadores da configuração (409).
 * `critical` não tem contorno; o resto só passa por quebra de vidro.
 */
class PublishBlockedError extends Error {
  readonly code = "CONFIG_BLOCKED";
  constructor(
    readonly findings: ValidationFinding[],
    readonly critical: ValidationFinding[],
    readonly breakGlass: BreakGlassState,
  ) {
    super("A configuração tem problemas que bloqueiam a publicação.");
  }
}

async function publishAgent(id: string, comment?: string, force?: boolean): Promise<{ versionNumber: number }> {
  const res = await apiFetch(`/api/ai-agents-v2/${id}/publish${force ? "?force=1" : ""}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comment }),
  });
  if (res.status === 409) {
    const body = (await res.clone().json().catch(() => null)) as {
      code?: string;
      findings?: ValidationFinding[];
      criticalFindings?: ValidationFinding[];
      breakGlass?: BreakGlassState;
    } | null;
    if (body?.code === "CONFIG_BLOCKED") {
      // Servidor antigo não manda `breakGlass`: sem ele, nada de contorno.
      throw new PublishBlockedError(body.findings ?? [], body.criticalFindings ?? [], body.breakGlass ?? { allowed: false });
    }
  }
  return parseApiResponse<{ versionNumber: number }>(res, "Erro ao publicar agente.");
}

/** Abre a quebra de vidro da publicação: motivo e validade ficam na trilha do agente. */
async function openBreakGlass(id: string, input: BreakGlassInput): Promise<{ expiresAt: string }> {
  const res = await apiFetch(`/api/ai-agents-v2/${id}/break-glass`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parseApiResponse<{ expiresAt: string }>(res, "Erro ao abrir a quebra de vidro.");
}


async function validateAgentKey(id: string): Promise<{ ok: boolean; message: string }> {
  const res = await apiFetch(`/api/ai-agents-v2/${id}/validate-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const data = await parseApiResponse<{ ok: boolean; error?: string; message?: string }>(res, "Erro ao validar chave.");
  return { ok: data.ok, message: data.message ?? (data.ok ? "Chave válida." : "Chave inválida.") };
}

async function fetchCatalogs(): Promise<Catalogs> {
  const res = await apiFetch("/api/ai-agents-v2/catalogs");
  return parseApiResponse<Catalogs>(res, "Erro ao carregar catálogos.");
}

/** Prazo de um turno do simulador. */
const TEST_TURN_TIMEOUT_MS = 90_000;

async function testAgent(
  id: string,
  userMessage: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  contactId?: string,
  stage?: TestResult["stage"],
  themeId?: string | null,
  /** Outro modelo só neste teste (vazio = o do agente). */
  model?: string,
): Promise<TestResult> {
  // O assunto da mensagem anterior segue junto, como na conversa real.
  const body: Record<string, unknown> = { userMessage, history, stage, themeId: themeId ?? null };
  if (model) body.model = model;
  if (contactId) body.contactId = contactId;
  // Turno completo (modelo com ferramentas, busca nos materiais, checagem):
  // com Claude e materiais grandes passa dos 12 s padrão do apiFetch, e a
  // tela mostrava "Servidor não respondeu a tempo" com o turno ainda rodando.
  const res = await apiFetch(`/api/ai-agents-v2/${id}/test`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }, TEST_TURN_TIMEOUT_MS);
  return parseApiResponse<TestResult>(res, "Erro ao testar agente.");
}

async function fetchKnowledgeDocs(id: string): Promise<{ items: KnowledgeDoc[]; total: number }> {
  const res = await apiFetch(`/api/ai-agents/${id}/knowledge`);
  return parseApiResponse<{ items: KnowledgeDoc[]; total: number }>(res, "Erro ao carregar materiais.");
}

async function uploadKnowledgeDoc(id: string, file: File): Promise<KnowledgeDoc> {
  const form = new FormData();
  form.append("file", file);
  const res = await apiFetch(`/api/ai-agents/${id}/knowledge`, {
    method: "POST",
    body: form,
  });
  return parseApiResponse<KnowledgeDoc>(res, "Erro ao enviar material.");
}

async function pasteKnowledgeDoc(id: string, payload: { title: string; content: string }): Promise<KnowledgeDoc> {
  const res = await apiFetch(`/api/ai-agents/${id}/knowledge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<KnowledgeDoc>(res, "Erro ao salvar material.");
}

async function deleteKnowledgeDoc(id: string, docId: string): Promise<void> {
  const res = await apiFetch(`/api/ai-agents/${id}/knowledge/${docId}`, {
    method: "DELETE",
  });
  await parseApiResponse<{ ok: boolean }>(res, "Erro ao remover material.");
}

async function retryKnowledgeDoc(id: string, docId: string): Promise<KnowledgeDoc> {
  const res = await apiFetch(`/api/ai-agents/${id}/knowledge/${docId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "reindex" }),
  });
  return parseApiResponse<KnowledgeDoc>(res, "Erro ao tentar novamente.");
}

async function testKnowledgeSearch(
  id: string,
  query: string,
): Promise<{ query: string; chunks: Array<{ docId: string; docTitle: string; content: string; distance: number }> }> {
  const res = await apiFetch(`/api/ai-agents-v2/${id}/test-search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  return parseApiResponse(res, "Erro ao testar busca de materiais.");
}

async function getKnowledgeDoc(
  id: string,
  docId: string,
): Promise<KnowledgeDoc & { content?: string | null; contentReconstructed?: boolean }> {
  const res = await apiFetch(`/api/ai-agents/${id}/knowledge/${docId}`);
  return parseApiResponse(res, "Erro ao carregar material.");
}

async function updateKnowledgeDoc(
  id: string,
  docId: string,
  payload: { title: string; content: string },
): Promise<KnowledgeDoc> {
  const res = await apiFetch(`/api/ai-agents/${id}/knowledge/${docId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res, "Erro ao salvar material.");
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Componentes auxiliares
// ─────────────────────────────────────────────────────────────────────────────

/** Seções com os cartões e campos da nova interface (D4). */
const FORM_SECTIONS_D4 = new Set<SectionId>(["quem", "comeco", "canais", "equipe", "sabe", "cuida", "testes", "relatorio", "publicacao", "validacao"]);
/** Seções com os cartões numa coluna só. */
const SINGLE_COLUMN_D4 = new Set<SectionId>(["sabe", "cuida", "testes"]);

/** Agrupador dos cartões de uma seção. Na D4 ele some e os cartões entram nas colunas. */
function Steps({ classic, children }: { classic?: string; children: React.ReactNode }) {
  return <div className={useStepsClass(classic)}>{children}</div>;
}

const TEST_PARTS = [
  { value: "whatsapp", label: "Pelo WhatsApp" },
  { value: "compare", label: "Comparar com a equipe" },
  { value: "try", label: "Conversa de teste" },
  { value: "feedback", label: "Feedback" },
];

const KNOW_TABS = [
  { value: "materiais", label: "Materiais" },
  { value: "calendario", label: "Calendário" },
  { value: "avisos", label: "Avisos temporários" },
  { value: "dados", label: "Dados do cliente e da empresa" },
  { value: "prontas", label: "Mensagens prontas e catálogo" },
  { value: "aprender", label: "Aprender com conversas" },
  { value: "escutar", label: "Escutar a equipe" },
];
const CARE_TABS = [
  { value: "assuntos", label: "Assuntos" },
  { value: "acoes", label: "O que ele pode fazer" },
  { value: "atalhos", label: "Atalhos automáticos" },
  { value: "escopo", label: "Fora do escopo" },
];

/** Partes de uma seção: abas na clássica, etiquetas na D4. Só a parte aberta existe na tela. */
function SectionParts({
  d4,
  label,
  items,
  value,
  onChange,
  className,
  panels,
}: {
  d4: boolean;
  label: string;
  items: Array<{ value: string; label: string }>;
  value: string;
  onChange: (v: string) => void;
  className: string;
  panels: Record<string, () => React.ReactNode>;
}) {
  if (d4) {
    return (
      <>
        <PartsNavD4 label={label} value={value} onChange={onChange} items={items} />
        {panels[value]?.()}
      </>
    );
  }
  return (
    <Tabs value={value} onValueChange={onChange} className="space-y-4">
      <TabsList className={className}>
        {items.map((t) => (
          <TabsTrigger key={t.value} value={t.value} className={TABS_TRIGGER}>
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={value}>{panels[value]?.()}</TabsContent>
    </Tabs>
  );
}

/** Na D4 o campo também tem rótulo escrito, além do título do cartão. */
function NameField({ children }: { children: React.ReactNode }) {
  return useAgentFormD4() ? <FieldD4 label="Nome">{children}</FieldD4> : <>{children}</>;
}

/** Ação secundária de linha: só o ícone, sem borda nem cor até passar o mouse. */
function QuietIconButton({
  label,
  onClick,
  danger = false,
  disabled = false,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 [&_svg]:size-4",
        danger && "hover:bg-destructive/10 hover:text-destructive",
      )}
    >
      {children}
    </button>
  );
}

function SectionCard({
  title,
  description,
  wide,
  children,
}: {
  title: string;
  description?: string;
  /** Nova interface: ocupa as duas colunas. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  if (useAgentFormD4()) {
    return (
      <CardD4 title={title} description={description} wide={wide}>
        {children}
      </CardD4>
    );
  }
  return (
    <section className={cn(SURFACE, "space-y-5 p-5 sm:p-6")}>
      <div className="space-y-1">
        <h3 className="text-[15px] font-semibold leading-tight tracking-tight">{title}</h3>
        {description && <p className="text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function InfoLabel({ label, tooltip }: { label: string; tooltip?: string }) {
  if (!tooltip) return <Label>{label}</Label>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex cursor-help items-center gap-1">
          <Label className="cursor-help">{label}</Label>
          <IconInfoCircle className="size-3.5 text-muted-foreground" />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <p className="text-xs leading-relaxed">{tooltip}</p>
      </TooltipContent>
    </Tooltip>
  );
}

function Field({
  label,
  hint,
  hintFirst,
  tooltip,
  children,
  className,
}: {
  label: string;
  hint?: string;
  /** Só na D4: a dica fica antes do controle. */
  hintFirst?: boolean;
  tooltip?: string;
  children: React.ReactNode;
  className?: string;
}) {
  // Na D4 a explicação fica escrita: o balão só abria com o mouse.
  if (useAgentFormD4()) {
    return (
      <FieldD4 label={label} hint={[hint, tooltip].filter(Boolean).join(" ") || undefined} hintFirst={hintFirst} className={className}>
        {children}
      </FieldD4>
    );
  }
  return (
    <div className={cn("space-y-1.5", className)}>
      <InfoLabel label={label} tooltip={tooltip} />
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function DestinationPicker({
  value,
  catalogs,
  onChange,
  hideMessage = false,
  agentTransferScope = false,
}: {
  value: DestinationValue | null | undefined;
  catalogs: Catalogs;
  onChange: (v: DestinationValue & { type: string }) => void;
  /** O destino padrão já tem "Mensagem ao transferir". */
  hideMessage?: boolean;
  /** O agente já usa "O que transferir" em "Quando chama a equipe". */
  agentTransferScope?: boolean;
}) {
  const kind = value?.type ?? "department";
  const id = value?.id ?? "";
  const options =
    kind === "department"
      ? catalogs.departments
      : kind === "distribution_rule"
        ? catalogs.distributionRules
        : kind === "user"
          ? catalogs.users
          : kind === "ai_agent"
            ? catalogs.aiAgents
            : [];
  const emit = (change: DestinationChange) => onChange(nextDestination(value, change) as DestinationValue & { type: string });
  const uid = React.useId();
  const d4 = useAgentFormD4();
  return (
    <div className={d4 ? "d4-ag-stack" : "space-y-2"}>
      <div className={d4 ? "d4-ag-dest" : "grid grid-cols-2 gap-2"}>
        <Select value={kind} onValueChange={(t) => emit({ kind: "type", type: t })}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DEST_KIND_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {options.length > 0 && (
          <Select value={id} onValueChange={(v) => emit({ kind: "id", id: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Escolha…" />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      {!hideMessage && (
        <Input
          aria-label={d4 ? "Mensagem ao transferir para este destino" : undefined}
          placeholder="Mensagem ao transferir para este destino (opcional; vazio usa a padrão)"
          value={value?.message ?? ""}
          onChange={(e) => emit({ kind: "message", message: e.target.value })}
        />
      )}
      {id && destinationHasOwnership(kind) && (
        <DestinationOwnershipField
          value={value}
          idPrefix={uid}
          agentTransferScope={agentTransferScope}
          onChange={(v) => onChange(v as DestinationValue & { type: string })}
        />
      )}
      {id && options.length > 0 && !options.find((o) => o.id === id) && (
        <Badge variant="outline" className="text-destructive border-destructive">
          Não encontrado no CRM
        </Badge>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Página: seções no menu lateral + teste sempre ao lado
// ─────────────────────────────────────────────────────────────────────────────

const SECTIONS: Array<{
  id: SectionId;
  title: string;
  /** Rótulo curto do menu: sempre numa linha. */
  nav: string;
  group: "config" | "live";
  /** Cor do ícone no menu e no cabeçalho. */
  tone: Tone;
  intro: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "inicio", title: "Início", nav: "Início", group: "config", tone: "blue", intro: "Onde o agente está e o que falta para ele atender.", icon: IconHome },
  { id: "quem", title: "Quem é o agente", nav: "Quem é o agente", group: "config", tone: "violet", intro: "Como ele fala e o que ele nunca faz.", icon: IconUser },
  { id: "sabe", title: "O que ele sabe", nav: "O que ele sabe", group: "config", tone: "amber", intro: "Ele só responde o que estiver aqui ou nos dados do cliente.", icon: IconBook },
  {
    id: "cuida",
    title: "Do que ele cuida",
    nav: "Do que ele cuida",
    group: "config",
    tone: "emerald",
    intro: "Cada assunto tem seu jeito de agir e para quem transferir. Ele reconhece o assunto pelo que o cliente escreve.",
    icon: IconListCheck,
  },
  {
    id: "comeco",
    title: "Começo e fim da conversa",
    nav: "Começo e fim",
    group: "config",
    tone: "sky",
    intro: "Como ele cumprimenta, confirma quem é o cliente e encerra a conversa.",
    icon: IconMessageCircle2,
  },
  {
    id: "equipe",
    title: "Quando chama a equipe",
    nav: "Chamar a equipe",
    group: "config",
    tone: "rose",
    intro: "Para quem ele passa a conversa, em que horários atende e quando para de responder.",
    icon: IconUsers,
  },
  {
    id: "validacao",
    title: "Validação",
    nav: "Validação",
    group: "live",
    tone: "emerald",
    intro: "O que está errado ou arriscado na configuração, conferido a cada salvamento, e para onde cada assunto manda a conversa.",
    icon: IconChecklist,
  },
  { id: "publicacao", title: "Publicação", nav: "Publicação", group: "live", tone: "teal", intro: "Onde ele atende, para quem, com qual modelo e qual versão.", icon: IconRocket },
  {
    id: "testes",
    title: "Testes",
    nav: "Testes",
    group: "live",
    tone: "orange",
    intro: "Veja as conversas dos números de teste e compare as respostas dele com as da sua equipe.",
    icon: IconFlask,
  },
  {
    id: "relatorio",
    title: "Relatório de ações",
    nav: "Relatório",
    group: "live",
    tone: "indigo",
    intro: "O que ele fez em cada conversa: respostas, transferências, etiquetas, tarefas e o que foi barrado. Filtre e exporte.",
    icon: IconReportAnalytics,
  },
];
const SECTION_IDS: SectionId[] = [...SECTIONS.map((s) => s.id), "canais"];

/** O que falta, por seção, para o agente poder atender. Vira o ponto vermelho no menu. */
function pendingBySection(cfg: Record<string, unknown>, hasKey: boolean, channelsAt: SectionId = "publicacao"): Partial<Record<SectionId, string[]>> {
  const out: Partial<Record<SectionId, string[]>> = {};
  const add = (id: SectionId, msg: string) => (out[id] = [...(out[id] ?? []), msg]);
  if (!String(cfg.tone ?? "").trim()) add("quem", "Falta o tom de voz");
  const dest = (cfg.handoff as { defaultDestination?: { id?: string } } | undefined)?.defaultDestination;
  if (!dest?.id) add("equipe", "Falta escolher para quem transferir");
  if (((cfg.channelIds as string[]) ?? []).length === 0) add(channelsAt, "Falta escolher o número de WhatsApp");
  if (!hasKey) add("publicacao", "Falta a conta do modelo de IA");
  return out;
}

function useMinWidth(px: number): boolean {
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`);
    const update = () => setOk(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [px]);
  return ok;
}

function sectionFromUrl(): SectionId {
  if (typeof window === "undefined") return "inicio";
  const q = new URLSearchParams(window.location.search);
  if (q.get("tab") === "test") return "testes";
  const s = q.get("section") as SectionId | null;
  return s && SECTION_IDS.includes(s) ? s : "inicio";
}

/** Destino escolhido na transferência, para o checklist da D4 ("Departamento: Atendimento"). */
function destinationText(dest: { type?: string; id?: string } | undefined, catalogs: Catalogs): string | undefined {
  if (!dest?.id) return undefined;
  const kind = dest.type ?? "department";
  const list =
    kind === "distribution_rule" ? catalogs.distributionRules : kind === "user" ? catalogs.users : kind === "ai_agent" ? catalogs.aiAgents : catalogs.departments;
  const name = (list ?? []).find((x) => x.id === dest.id)?.name;
  const label = DEST_KIND_OPTIONS.find((o) => o.value === kind)?.label ?? "Destino";
  return name ? `${label}: ${name}` : "Não encontrado no CRM";
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export default function AIAgentV2EditPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { confirm, dialog } = useConfirm();
  /** A pessoa confirmou ligar sem número escolhido na versão publicada. */
  const confirmAnyChannel = React.useRef(false);

  const d4 = useUiD4Active();
  const [sectionState, setSection] = React.useState<SectionId>("inicio");
  // "Canais e horários" só existe na D4; na interface atual esses cartões ficam em Publicação.
  const section: SectionId = !d4 && sectionState === "canais" ? "publicacao" : sectionState;
  const [knowTab, setKnowTab] = React.useState("materiais");
  const [careTab, setCareTab] = React.useState("assuntos");
  const [focusTheme, setFocusTheme] = React.useState<{ id: string; at: number } | null>(null);
  const [testsTabState, setTestsTab] = React.useState<string | null>(null);
  /** Veio do "Testar" da lista (`?tab=test`): na D4 abre direto na conversa. */
  const [, setFromTestLink] = React.useState(false);
  const testsTab = testsTabState ?? (d4 ? "try" : "whatsapp");
  // Na D4 o teste começa fechado e abre no botão Testar.
  const [testOpenState, setTestOpen] = React.useState<boolean | null>(null);
  const testOpen = testOpenState ?? !d4;
  const isWide = useMinWidth(1280);
  const isWideD4 = useMinWidth(1180);
  const [focusTitle, setFocusTitle] = React.useState(0);
  const [config, setConfig] = React.useState<Record<string, unknown> | null>(null);
  const [name, setName] = React.useState("");
  const [active, setActive] = React.useState(true);
  const [dirty, setDirty] = React.useState(false);
  const [openaiKey, setOpenaiKey] = React.useState("");
  const [anthropicKey, setAnthropicKey] = React.useState("");
  const [voiceKey, setVoiceKey] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<Date | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [keyValidation, setKeyValidation] = React.useState<{ ok: boolean | null; message: string }>({ ok: null, message: "" });
  const [validatingKey, setValidatingKey] = React.useState(false);
  // Cada alteração soma 1. Um salvamento só limpa "alterado" se nada mudou
  // enquanto ele estava no ar; senão o próximo salvamento automático leva o resto.
  const editVersion = React.useRef(0);
  // Versão do rascunho que esta tela carregou: vai em cada salvamento. Se
  // outra aba salvou antes, o servidor responde 409 e a tela recarrega em
  // vez de sobrescrever calada (uma alteração já foi perdida assim).
  const draftVersion = React.useRef<number | null>(null);
  const saveTrack = React.useRef(newSaveTrack());

  React.useEffect(() => {
    setSection(sectionFromUrl());
    setFromTestLink(new URLSearchParams(window.location.search).get("tab") === "test");
  }, []);

  /** `extra`: parâmetros só desta ida (ex.: `periodo=7d` do "ver relatório"); o `periodo` anterior sai. */
  const goTo = React.useCallback((next: SectionId, extra?: Record<string, string>) => {
    setSection(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("tab");
      url.searchParams.delete("periodo");
      url.searchParams.set("section", next);
      for (const [k, v] of Object.entries(extra ?? {})) url.searchParams.set(k, v);
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* URL é conveniência */
    }
  }, []);

  // Atalho do relatório de feedback para o lugar de corrigir.
  const openTarget = React.useCallback(
    (t: FeedbackTarget) => {
      if (t.section === "sabe" && t.tab) setKnowTab(t.tab);
      if (t.section === "cuida") {
        setCareTab(t.tab ?? "assuntos");
        if (t.themeId) setFocusTheme({ id: t.themeId, at: Date.now() });
      }
      goTo(t.section as SectionId);
      setFocusTitle((n) => n + 1);
    },
    [goTo],
  );

  const agentQuery = useQuery({
    queryKey: ["ai-agents-v2", id],
    // Reaberto com o salvamento da saída ainda no ar: espera ele terminar.
    queryFn: () => waitLeaveSave(id).then(() => fetchAgent(id)),
  });

  const catalogsQuery = useQuery({
    queryKey: ["ai-agents-v2-catalogs"],
    queryFn: fetchCatalogs,
    staleTime: 60_000,
  });

  React.useEffect(() => {
    if (agentQuery.data && config === null) {
      setConfig(mergeDefaults(agentQuery.data.config ?? {}, DEFAULT_CONFIG));
      setName(agentQuery.data.name);
      setActive(agentQuery.data.active);
      draftVersion.current = typeof agentQuery.data.draftVersion === "number" ? agentQuery.data.draftVersion : null;
    }
  }, [agentQuery.data, config]);

  const markDirty = React.useCallback(() => {
    editVersion.current += 1;
    setDirty(true);
  }, []);

  const updateConfig = React.useCallback(
    (path: string, value: unknown) => {
      setConfig((prev) => {
        if (!prev) return prev;
        return setPath(prev, path, value);
      });
      markDirty();
    },
    [markDirty],
  );

  const saveNow = async () => {
    if (!config) return;
    const version = editVersion.current;
    let ended = () => {};
    saveTrack.current.running = new Promise<void>((resolve) => (ended = resolve));
    saveTrack.current.sent = version;
    saveTrack.current.error = null;
    // Chave só vai quando está completa: o salvamento automático não pode
    // gravar uma chave pela metade enquanto a pessoa digita.
    const keyToSend = looksLikeOpenAiApiKey(openaiKey) ? openaiKey.trim() : undefined;
    // Anthropic só depois da OpenAI: o motor usa a OpenAI na busca nos
    // materiais, no áudio e na checagem, mesmo com um modelo Claude.
    const hasOpenaiForAnthropic = Boolean(agentQuery.data?.hasOwnOpenaiKey) || Boolean(keyToSend);
    const anthropicToSend = hasOpenaiForAnthropic && looksLikeAnthropicKey(anthropicKey) ? anthropicKey.trim() : undefined;
    const voiceKeyToSend = looksLikeVoiceKey(voiceKey) ? voiceKey.trim() : undefined;
    setSaving(true);
    setSaveError(null);
    try {
      await updateAgentMeta(id, {
        name,
        active,
        openaiApiKey: keyToSend,
        anthropicApiKey: anthropicToSend,
        voiceApiKey: voiceKeyToSend,
        ...(active && confirmAnyChannel.current ? { confirmAnyChannel: true } : {}),
      });
      const saved = await saveDraft(id, { ...config, name }, draftVersion.current);
      if (typeof saved.draftVersion === "number") draftVersion.current = saved.draftVersion;
      if (keyToSend) setOpenaiKey("");
      if (anthropicToSend) setAnthropicKey("");
      if (voiceKeyToSend) setVoiceKey("");
      if (editVersion.current === version) setDirty(false);
      setSavedAt(new Date());
      queryClient.invalidateQueries({ queryKey: ["ai-agents-v2", id] });
    } catch (err) {
      saveTrack.current.error = err;
      // Quem já saiu do editor não vê esta tela: o aviso é do `useSaveOnLeave`.
      if (saveTrack.current.left) throw err;
      if (err instanceof DraftConflictError) {
        // Outra aba/janela salvou antes: recarrega a versão do servidor e
        // avisa; o que foi digitado aqui desde então precisa ser refeito.
        const fresh = await queryClient.fetchQuery({ queryKey: ["ai-agents-v2", id], queryFn: () => fetchAgent(id), staleTime: 0 });
        setConfig(mergeDefaults(fresh.config ?? {}, DEFAULT_CONFIG));
        setName(fresh.name);
        setActive(fresh.active);
        draftVersion.current = typeof fresh.draftVersion === "number" ? fresh.draftVersion : null;
        setDirty(false);
        setSaveError("este rascunho foi alterado em outra janela ou aba. Carregamos a versão mais nova — refaça a alteração que você tinha acabado de fazer.");
        return;
      }
      // O servidor não ligou: a versão publicada não tem número escolhido
      // e faltou a confirmação. Volta o interruptor e mostra o motivo.
      if ((err as { code?: string } | null)?.code === "ACTIVATION_NEEDS_CHANNEL") {
        confirmAnyChannel.current = false;
        setActive(false);
        setSaveError(err instanceof Error ? err.message : "Escolha o número de WhatsApp antes de ligar o agente.");
        return;
      }
      // Nunca publicado: ligar exige uma versão publicada. Volta o interruptor.
      if ((err as { code?: string } | null)?.code === "ACTIVATION_NEEDS_VERSION") {
        confirmAnyChannel.current = false;
        setActive(false);
        setSaveError(err instanceof Error ? err.message : "Publique uma versão antes de ligar o agente.");
        return;
      }
      setSaveError(err instanceof Error ? err.message : "Erro ao salvar.");
      throw err;
    } finally {
      setSaving(false);
      saveTrack.current.running = null;
      ended();
    }
  };
  const saveDraftMutation = useMutation({
    // Parado sem internet e a tela já saiu: a saída já mandou (ou avisou).
    mutationFn: async () => (saveTrack.current.left ? undefined : saveNow()),
  });
  useSaveOnLeave({ agentId: id, agentName: name, dirty, editVersion, track: saveTrack, save: saveNow, queryClient });

  // Ligar com a versão publicada sem número: ele assumiria as conversas novas
  // de qualquer número sem agente próprio. Só liga depois de confirmar.
  const handleActiveChange = async (next: boolean) => {
    if (d4 && next && !agentQuery.data?.lastVersionNumber) {
      // A API recusa ligar sem versão publicada; avisa antes de tentar.
      toast.warning(`Publique a primeira versão antes de ligar ${name || "o agente"}.`);
      return;
    }
    if (d4 && !next) {
      const ok = await confirm({
        title: `Desligar ${name || "o agente"}?`,
        description: "As conversas dos números dele passam para a distribuição normal até você ligar de novo.",
        confirmLabel: "Desligar",
        cancelLabel: "Cancelar",
        softCancel: true,
      });
      if (!ok) return;
    }
    if (next) {
      const published = (agentQuery.data?.publishedConfig ?? {}) as { channelIds?: unknown };
      const channels = Array.isArray(published.channelIds) ? published.channelIds.filter(Boolean).length : 0;
      if (channels === 0) {
        const ok = await confirm({
          title: "Ligar sem número escolhido?",
          description:
            "A versão publicada não tem número de WhatsApp escolhido. Ligado assim, ele assume as conversas novas de qualquer número que não tenha outro agente. Para limitar, escolha o número em “Onde ele atende”, publique e ligue depois.",
          confirmLabel: "Ligar mesmo assim",
          cancelLabel: "Deixar desligado",
        });
        if (!ok) return;
        confirmAnyChannel.current = true;
      }
    } else {
      confirmAnyChannel.current = false;
    }
    setActive(next);
    markDirty();
  };

  // Salvamento automático: 1,5 s depois da última alteração.
  React.useEffect(() => {
    if (!dirty || saving || !config) return;
    const t = setTimeout(() => {
      saveDraftMutation.mutate();
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, name, active, openaiKey, dirty, saving]);

  React.useEffect(() => {
    if (!dirty && !saving) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  const publishMutation = useMutation({
    mutationFn: async (args: { comment?: string; force?: boolean }) => publishAgent(id, args.comment || undefined, args.force),
  });
  const [publishInfo, setPublishInfo] = React.useState<{
    next: number;
    first: boolean;
    changes: DiffSection[];
    realClients: boolean;
  } | null>(null);
  // Publicação barrada pelos validadores: achados que bloqueiam + o comentário
  // digitado, para "publicar mesmo assim" (`force=1`) sem pedir de novo.
  const [publishBlocked, setPublishBlocked] = React.useState<{
    findings: ValidationFinding[];
    critical: ValidationFinding[];
    breakGlass: BreakGlassState;
    comment: string;
    first: boolean;
  } | null>(null);
  // Validadores rodam a cada salvamento do rascunho (a chave muda com `savedAt`).
  const validationQuery = useConfigValidation(id, savedAt ? savedAt.getTime() : null);

  const validateKeyMutation = useMutation({
    mutationFn: async () => {
      setValidatingKey(true);
      try {
        const result = await validateAgentKey(id);
        setKeyValidation({ ok: result.ok, message: result.message });
        return result;
      } finally {
        setValidatingKey(false);
      }
    },
  });

  // OpenAI sempre (busca nos materiais e áudio); Anthropic quando o modelo é Claude.
  const modelIsClaude = String(config?.model ?? "").startsWith("claude-");
  const hasOpenaiKey = Boolean(agentQuery.data?.hasOwnOpenaiKey) || looksLikeOpenAiApiKey(openaiKey);
  const hasAnthropicKey = Boolean(agentQuery.data?.hasAnthropicKey) || looksLikeAnthropicKey(anthropicKey);
  const hasKey = hasOpenaiKey && (!modelIsClaude || hasAnthropicKey);

  const handlePublish = async () => {
    if (!hasKey) {
      await confirm({
        title: "Falta a conta do modelo",
        description: hasOpenaiKey
          ? "O modelo escolhido é Claude: cole a chave da Anthropic em Publicação antes de publicar."
          : "Cole a chave da OpenAI em Publicação antes de publicar (ela também é usada na busca nos materiais).",
        confirmLabel: "Entendi",
      });
      goTo("publicacao");
      return;
    }
    const dest = (config?.handoff as { defaultDestination?: { id?: string } } | undefined)?.defaultDestination;
    if (!dest?.id) {
      await confirm({
        title: "Falta escolher para quem transferir",
        description: "Sem isso, quando ele precisar passar a conversa para a equipe, ela não chega a ninguém.",
        confirmLabel: "Escolher agora",
      });
      goTo("equipe");
      return;
    }
    if (dirty) {
      try {
        await saveDraftMutation.mutateAsync();
      } catch {
        return;
      }
    }
    // Compara o que o servidor tem publicado com o rascunho salvo: os dois
    // passaram pela mesma normalização, então não aparecem diferenças falsas.
    const fresh = await queryClient.fetchQuery({ queryKey: ["ai-agents-v2", id], queryFn: () => fetchAgent(id), staleTime: 0 });
    const draft = fresh.draftConfig ?? fresh.publishedConfig ?? {};
    const channels = ((draft.channelIds as string[]) ?? []).length;
    const phones = ((draft.allowedPhoneNumbers as string[]) ?? []).length;
    const first = !fresh.lastVersionNumber;
    setPublishInfo({
      next: (fresh.lastVersionNumber ?? 0) + 1,
      first,
      changes: buildPublishDiff(fresh.publishedConfig, fresh.draftConfig, catalogsQuery.data ?? {}),
      realClients: active && channels > 0 && phones === 0,
    });
  };

  const runPublish = async (comment: string, first: boolean, force: boolean) => {
    let res: { versionNumber: number };
    try {
      res = await publishMutation.mutateAsync({ comment, force });
    } catch (err) {
      if (err instanceof PublishBlockedError) {
        setPublishInfo(null);
        setPublishBlocked({ findings: err.findings, critical: err.critical, breakGlass: err.breakGlass, comment, first });
        return;
      }
      // O rascunho mudou no meio: recarrega para a próxima tentativa ver o atual.
      if ((err as { code?: string } | null)?.code === "DRAFT_CHANGED") {
        queryClient.invalidateQueries({ queryKey: ["ai-agents-v2", id] });
      }
      throw err;
    }
    setPublishInfo(null);
    setPublishBlocked(null);
    // Publicar não liga o agente: ligar é no interruptor de "Estado do agente".
    queryClient.invalidateQueries({ queryKey: ["ai-agents-v2", id] });
    queryClient.invalidateQueries({ queryKey: ["ai-agents-v2-versions", id] });
    queryClient.invalidateQueries({ queryKey: ["ai-agents-v2-routing-map"] });
    await confirm({
      title: "Publicado",
      description: active
        ? `A versão ${res.versionNumber} já está valendo no WhatsApp.`
        : `A versão ${res.versionNumber} está publicada. O agente está desligado: ligue em Publicação › Estado do agente quando quiser que ele comece a atender.`,
    });
  };

  const confirmPublish = async (comment: string) => {
    if (!publishInfo) return;
    try {
      await runPublish(comment, publishInfo.first, false);
    } catch (err) {
      // Antes, erro aqui sumia calado: o diálogo ficava aberto sem dizer nada.
      setPublishInfo(null);
      await confirm(publishErrorText(err));
    }
  };

  // Quebra de vidro: abre (com motivo e validade) quando não há uma vigente e
  // publica com `force=1`. O erro volta para o diálogo mostrar no lugar.
  const breakGlassPublish = async (input: BreakGlassInput | null) => {
    if (!publishBlocked) return;
    if (input) {
      try {
        await openBreakGlass(id, input);
      } catch (err) {
        if ((err as { status?: number } | null)?.status === 403) throw new Error(publishErrorText({ code: "BREAK_GLASS_FORBIDDEN" }).description);
        throw err;
      }
    }
    try {
      await runPublish(publishBlocked.comment, publishBlocked.first, true);
    } catch (err) {
      throw new Error(publishErrorText(err).description);
    }
  };

  const reloadAfterRestore = () => {
    setConfig(null);
    setDirty(false);
    queryClient.invalidateQueries({ queryKey: ["ai-agents-v2", id] });
  };

  const chat = useTestChat({
    agentId: id,
    dirty,
    contacts: catalogsQuery.data?.contacts,
    onSave: async () => saveDraftMutation.mutateAsync(),
    testAgent,
  });

  if (d4 && agentQuery.isError && !agentQuery.data) {
    const status = agentQuery.error instanceof ApiError ? agentQuery.error.status : 0;
    return <AgentEditorErrorD4 notFound={status === 404} message={agentQuery.error.message} onRetry={() => void agentQuery.refetch()} />;
  }
  if (d4 && (agentQuery.isLoading || catalogsQuery.isLoading || !config)) return <AgentEditorSkeletonD4 />;

  if (agentQuery.isLoading || catalogsQuery.isLoading || !config) {
    return (
      <AppV2PageShell title="Agente de IA" icon={<IconBrain size={22} />}>
        <div className="space-y-4 p-4">
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-96 w-full" />
        </div>
      </AppV2PageShell>
    );
  }

  if (agentQuery.error || !agentQuery.data) {
    return (
      <AppV2PageShell title="Agente de IA" icon={<IconBrain size={22} />}>
        <div className="p-6 text-destructive">Erro ao carregar agente.</div>
      </AppV2PageShell>
    );
  }

  const catalogs = catalogsQuery.data ?? ({} as Catalogs);
  const meta = agentQuery.data;
  const pending = pendingBySection(config, hasKey, d4 ? "canais" : "publicacao");
  if ((validationQuery.data?.blocking ?? 0) > 0) pending.validacao = ["A configuração tem problemas que bloqueiam a publicação"];
  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  const lastVersion = meta.lastVersionNumber;
  const changedSincePublish = Boolean(meta.hasUnpublishedChanges) || dirty;
  const showSidePanel = testOpen && isWide && section !== "testes" && section !== "relatorio";

  const statusBadge = !active ? (
    <Badge variant="outline" className="border-border bg-muted text-muted-foreground">Desligado</Badge>
  ) : !lastVersion ? (
    <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Rascunho · nunca publicado</Badge>
  ) : changedSincePublish ? (
    <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Publicado v{lastVersion} · com alterações</Badge>
  ) : (
    <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Publicado v{lastVersion}</Badge>
  );

  const saveStatus = saving
    ? "Salvando…"
    : saveError
      ? "Não foi possível salvar"
      : dirty
        ? "Alterações serão salvas em instantes"
        : savedAt
          ? `Salvo às ${formatTime(savedAt)}`
          : "Tudo salvo";

  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      {statusBadge}
      <span className={cn("hidden text-xs sm:inline", saveError ? "text-destructive" : "text-muted-foreground")}>{saveStatus}</span>
      <RulesExportMenu agentId={id} />
      {section !== "testes" && (
        <Button variant="ghost" onClick={() => setTestOpen(!testOpen || !isWide)} className="gap-1">
          <IconMessageCircle2 className="size-4" />
          {isWide && testOpen ? "Esconder teste" : "Testar"}
        </Button>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-block">
            <Button onClick={handlePublish} disabled={publishMutation.isPending} className="gap-1">
              <IconRocket className="size-4" />
              Publicar
            </Button>
          </span>
        </TooltipTrigger>
        {!hasKey && (
          <TooltipContent>
            <p>Falta a conta do modelo de IA (em Publicação).</p>
          </TooltipContent>
        )}
      </Tooltip>
    </div>
  );

  const testChat = (compact: boolean) => (
    <StepTestPublish
      agentId={id}
      dirty={dirty}
      catalogs={catalogs}
      compact={compact}
      agentName={name}
      onSave={async () => saveDraftMutation.mutateAsync()}
      onGoToTheme={(themeId: string) => {
        setCareTab("assuntos");
        setFocusTheme({ id: themeId, at: Date.now() });
        goTo("cuida");
      }}
      onGoToRule={() => {
        setCareTab("atalhos");
        goTo("cuida");
      }}
    />
  );

  const testChatD4 = (onClose?: () => void) => (
    <TestChatD4
      chat={chat}
      agentName={name}
      models={catalogs.models ?? []}
      starters={testStarters(config)}
      onClose={onClose}
      autoFocus={Boolean(onClose)}
      renderWhy={(turn) =>
        turn.result && (
          <WhyD4
            result={turn.result}
            onEditTheme={(themeId) => openTarget({ section: "cuida", tab: "assuntos", themeId })}
            onEditRule={() => openTarget({ section: "cuida", tab: "atalhos" })}
            onMaterials={() => openTarget({ section: "sabe", tab: "materiais" })}
          />
        )
      }
    />
  );

  const dialogs = (
      <>
        {dialog}
        {publishInfo && (
          <PublishDialog
            open
            nextVersion={publishInfo.next}
            firstPublish={publishInfo.first}
            agentActive={active}
            changes={publishInfo.changes}
            realClients={publishInfo.realClients}
            publishing={publishMutation.isPending}
            onCancel={() => setPublishInfo(null)}
            onConfirm={confirmPublish}
          />
        )}
        {publishBlocked && (
          <PublishBlockedDialog
            key={`${publishBlocked.findings.length}-${publishBlocked.breakGlass.active ? 1 : 0}`}
            findings={publishBlocked.findings}
            critical={publishBlocked.critical}
            breakGlass={publishBlocked.breakGlass}
            config={config}
            publishing={publishMutation.isPending}
            onCancel={() => setPublishBlocked(null)}
            onBreakGlassPublish={breakGlassPublish}
            onGoTo={openTarget}
          />
        )}
      </>
  );

  const sections = (
              <>
                {section === "inicio" && !d4 && (
                  <div className="space-y-6">
                    <SectionHome
                      config={config}
                      active={active}
                      lastVersion={lastVersion}
                      changedSincePublish={changedSincePublish}
                      hasKey={hasKey}
                      onGo={goTo}
                      onOpenTest={() => setTestOpen(true)}
                    />
                    <FeedbackHomeCard
                      agentId={id}
                      onOpen={() => {
                        setTestsTab("feedback");
                        goTo("testes");
                      }}
                    />
                    <ListenHomeCard
                      agentId={id}
                      onOpen={() => {
                        setKnowTab("escutar");
                        goTo("sabe");
                      }}
                    />
                    <ConfigReviewCard
                      agentId={id}
                      models={catalogs.models ?? []}
                      defaultModel={(config.model as string) ?? ""}
                      dirty={dirty}
                      saving={saving}
                      onApplied={reloadAfterRestore}
                    />
                  </div>
                )}
                {section === "quem" && (
                  <Steps>
                    <SectionCard title="Nome" description="Como ele aparece na lista de agentes e nas conversas.">
                      <NameField>
                        <Input
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            markDirty();
                          }}
                          placeholder="Ex.: Atendimento"
                          aria-label="Nome do agente"
                        />
                      </NameField>
                    </SectionCard>
                    <StepTone config={config} onChange={updateConfig} />
                    <SectionCard
                      title="Como terminar as respostas"
                      description="Uma frase que ele põe no fim, conforme o tipo de resposta — por exemplo, pedir que o cliente avise se o passo a passo funcionou."
                    >
                      <ReplyEndingEditor value={config.replyEnding} onChange={(v) => updateConfig("replyEnding", v)} />
                    </SectionCard>
                  </Steps>
                )}
                {section === "sabe" && (
                  <SectionParts
                    d4={d4}
                    label="Partes de Conhecimento"
                    items={KNOW_TABS}
                    value={knowTab}
                    onChange={setKnowTab}
                    className={cn("flex", TABS_LIST)}
                    panels={{
                      materiais: () => (
                        <StepMaterials agentId={id} config={config} onChange={updateConfig} />
                      ),
                      calendario: () => (
                        <CalendarStep agentId={id} config={config} onChange={updateConfig} />
                      ),
                      avisos: () => (
                        <NoticesStep config={config} onChange={updateConfig} />
                      ),
                      dados: () => (
                        <StepContext config={config} catalogs={catalogs} onChange={updateConfig} />
                      ),
                      prontas: () => (
                        <StepMessagesProducts config={config} catalogs={catalogs} onChange={updateConfig} />
                      ),
                      aprender: () => (
                        <LearnFromConversations
                          agentId={id}
                          onDocAdded={(doc) => {
                            const current = (config.allowedKnowledgeDocIds as string[]) ?? [];
                            if (!current.includes(doc.id)) updateConfig("allowedKnowledgeDocIds", [...current, doc.id]);
                            queryClient.invalidateQueries({ queryKey: ["ai-agents", id, "knowledge"] });
                          }}
                        />
                      ),
                      escutar: () => (
                        <ListenTeam
                          agentId={id}
                          users={(catalogs.users ?? []).filter((u) => u.type === "HUMAN")}
                          pipelines={catalogs.pipelines ?? []}
                          themes={((config.themes as Array<{ id: string; name: string }>) ?? []).map((t) => ({ id: t.id, name: t.name }))}
                          dirty={dirty}
                          saving={saving}
                          onDocAdded={(doc) => {
                            const current = (config.allowedKnowledgeDocIds as string[]) ?? [];
                            if (!current.includes(doc.id)) updateConfig("allowedKnowledgeDocIds", [...current, doc.id]);
                            queryClient.invalidateQueries({ queryKey: ["ai-agents", id, "knowledge"] });
                          }}
                          onConfigApplied={reloadAfterRestore}
                        />
                      ),
                    }}
                  />
                )}
                {section === "cuida" && (
                  <SectionParts
                    d4={d4}
                    label="Partes de Assuntos e ações"
                    items={CARE_TABS}
                    value={careTab}
                    onChange={setCareTab}
                    className={TABS_LIST}
                    panels={{
                      assuntos: () => (
                        <StepThemes agentId={id} config={config} catalogs={catalogs} onChange={updateConfig} focusTheme={focusTheme} />
                      ),
                      acoes: () => (
                        <StepActions config={config} catalogs={catalogs} onChange={updateConfig} />
                      ),
                      escopo: () => (
                        <StepScope config={config} onChange={updateConfig} />
                      ),
                      atalhos: () => (
                        <StepRules config={config} catalogs={catalogs} onChange={updateConfig} />
                      ),
                    }}
                  />
                )}
                {section === "comeco" && (
                  <Steps>
                    <StepEntry config={config} onChange={updateConfig} />
                    <StepMedia config={config} onChange={updateConfig} />
                    <StepClosure config={config} catalogs={catalogs} onChange={updateConfig} />
                    <AutoSendStep agentId={id} config={config} catalogs={catalogs} onChange={updateConfig} />
                  </Steps>
                )}
                {section === "equipe" && (
                  <Steps>
                    <StepTeam config={config} catalogs={catalogs} onChange={updateConfig} part={d4 ? "equipe" : undefined} />
                    <StepOutputs config={config} onChange={updateConfig} />
                  </Steps>
                )}
                {(section === "publicacao" || section === "canais") && (
                  <StepStart
                    part={d4 ? (section === "canais" ? "canais" : "publicacao") : undefined}
                    agentId={id}
                    config={config}
                    catalogs={catalogs}
                    name={name}
                    hideName
                    active={active}
                    openaiKey={openaiKey}
                    hasOpenaiKey={meta.hasOwnOpenaiKey ?? false}
                    openaiKeyHint={meta.openaiApiKeyHint ?? null}
                    hasUnpublishedChanges={changedSincePublish}
                    publishedVersionNumber={lastVersion}
                    validatingKey={validatingKey}
                    keyValidation={keyValidation}
                    onNameChange={(v) => {
                      setName(v);
                      markDirty();
                    }}
                    onActiveChange={(v) => void handleActiveChange(v)}
                    onKeyChange={(v) => {
                      setOpenaiKey(v);
                      markDirty();
                      setKeyValidation({ ok: null, message: "" });
                    }}
                    anthropicKey={anthropicKey}
                    hasAnthropicKey={meta.hasAnthropicKey ?? false}
                    anthropicKeyHint={meta.anthropicApiKeyHint ?? null}
                    onAnthropicKeyChange={(v) => {
                      setAnthropicKey(v);
                      markDirty();
                      setKeyValidation({ ok: null, message: "" });
                    }}
                    onChange={updateConfig}
                    onValidateKey={() => validateKeyMutation.mutate()}
                  />
                )}
                {section === "canais" && <StepTeam config={config} catalogs={catalogs} onChange={updateConfig} part="horario" />}
                {section === "publicacao" && (
                  <VoiceStep
                    agentId={id}
                    config={config}
                    voiceKey={voiceKey}
                    hasSavedKey={meta.hasVoiceKey ?? false}
                    savedHint={meta.voiceApiKeyHint ?? null}
                    onVoiceKeyChange={(v) => {
                      setVoiceKey(v);
                      markDirty();
                    }}
                    onChange={updateConfig}
                  />
                )}
                {section === "publicacao" && d4 && (
                  <PublishCardD4 version={lastVersion ?? 0} changed={changedSincePublish} publishing={publishMutation.isPending} onPublish={() => void handlePublish()} />
                )}
                {section === "publicacao" && (
                  <VersionHistory agentId={id} lastVersion={lastVersion} changed={changedSincePublish} onRestored={reloadAfterRestore} />
                )}
                {section === "validacao" && (
                  <Steps classic="space-y-4">
                    <ConfigValidation config={config} query={validationQuery} onGoTo={openTarget} />
                    <RoutingMap currentAgentId={id} />
                  </Steps>
                )}
                {section === "relatorio" && (<Steps classic="space-y-4"><EngineAudit agentId={id} /><ReplyQuality agentId={id} /><ActionsReport agentId={id} /></Steps>)}
                {section === "testes" && d4 && (
                  <>
                    <PartsNavD4 label="Formas de testar" value={testsTab} onChange={setTestsTab} items={TEST_PARTS} />
                    <Steps>
                      {testsTab === "whatsapp" && <TestConversations agentId={id} onOpenChannels={() => openTarget({ section: "canais" })} />}
                      {testsTab === "compare" && <CompareHuman agentId={id} />}
                      {testsTab === "try" && <section className="d4-scard d4-ag-chatcard">{testChatD4()}</section>}
                      {testsTab === "feedback" && <FeedbackReport agentId={id} onNavigate={openTarget} />}
                    </Steps>
                  </>
                )}
                {section === "testes" && !d4 && (
                  <Tabs value={testsTab} onValueChange={setTestsTab} className="space-y-4">
                    <TabsList className={TABS_LIST}>
                      {TEST_PARTS.map((t) => (
                        <TabsTrigger key={t.value} value={t.value} className={TABS_TRIGGER}>{t.label}</TabsTrigger>
                      ))}
                    </TabsList>
                    <TabsContent value="whatsapp">
                      <TestConversations agentId={id} />
                    </TabsContent>
                    <TabsContent value="compare">
                      <CompareHuman agentId={id} />
                    </TabsContent>
                    <TabsContent value="try">{testChat(false)}</TabsContent>
                    <TabsContent value="feedback">
                      <FeedbackReport agentId={id} onNavigate={openTarget} />
                    </TabsContent>
                  </Tabs>
                )}
              </>
  );

  // ── Nova interface (D4): cabeçalho, 9 abas e o teste fechado até pedir ──
  if (d4) {
    const goFocus = (next: SectionId, extra?: Record<string, string>) => {
      goTo(next, extra);
      setFocusTitle((n) => n + 1);
    };
    const showSide = testOpen && isWideD4 && section !== "testes";
    const openTest = () => {
      if (isWideD4 && section !== "testes") {
        setTestOpen(true);
        return;
      }
      setTestsTab("try");
      goFocus("testes");
    };
    const openTests = (tab: string) => {
      setTestsTab(tab);
      goFocus("testes");
    };
    const saveState: SaveState = saving ? "saving" : saveError ? "error" : dirty ? "pending" : "saved";
    const themes = ((config.themes as unknown[]) ?? []).length;
    const materials = ((config.allowedKnowledgeDocIds as unknown[]) ?? []).length;
    const channelIds = ((config.channelIds as string[]) ?? []).map(String);
    const dest = (config.handoff as { defaultDestination?: { type?: string; id?: string } } | undefined)?.defaultDestination;
    const tone = String(config.tone ?? "").trim();
    const keyHint = [
      hasOpenaiKey ? `OpenAI${meta.openaiApiKeyHint ? ` · ${meta.openaiApiKeyHint}` : ""}` : null,
      modelIsClaude && hasAnthropicKey ? `Anthropic${meta.anthropicApiKeyHint ? ` · ${meta.anthropicApiKeyHint}` : ""}` : null,
    ].filter(Boolean).join(" · ");
    const checklist: CheckItem[] = [
      { title: "Tom de voz", detail: tone ? tone.slice(0, 80) : "Como ele fala com o cliente", done: Boolean(tone), required: true, go: "quem" },
      { title: "Para quem transferir", detail: destinationText(dest, catalogs) ?? "Sem isso, as transferências não chegam a ninguém", done: Boolean(dest?.id), required: true, go: "equipe" },
      { title: "Conta do modelo de IA", detail: hasKey ? keyHint : "Necessária para testar e publicar", done: hasKey, required: true, go: "publicacao" },
      {
        title: "Número de WhatsApp",
        detail: channelIds.length ? channelIds.map((c) => (catalogs.channels ?? []).find((x) => x.id === c)?.name ?? c).join(", ") : "Onde ele vai atender",
        done: channelIds.length > 0,
        required: true,
        go: "canais",
      },
      { title: "Assuntos ou materiais", detail: `${themes} assunto(s) · ${materials} material(is) em uso`, done: themes + materials > 0, required: false, go: "cuida" },
    ];

    return (
      <TooltipProvider>
        {dialogs}
        <AgentEditorD4
          name={name}
          active={active}
          lastVersion={lastVersion ?? 0}
          changed={changedSincePublish}
          save={{ state: saveState, text: saveStatus }}
          saveError={saveError}
          onRetrySave={() => saveDraftMutation.mutate()}
          onActiveChange={(v) => void handleActiveChange(v)}
          exportMenu={<RulesExportMenu agentId={id} variant="d4" />}
          testOpen={showSide}
          onTest={() => (showSide ? setTestOpen(false) : openTest())}
          onPublish={() => void handlePublish()}
          publishing={publishMutation.isPending}
          publishHint={hasKey ? undefined : "Falta a conta do modelo de IA (em Publicação)."}
          section={section}
          pending={pending}
          focusTitle={focusTitle}
          onSection={goTo}
          side={showSide ? testChatD4(() => setTestOpen(false)) : null}
        >
          {section === "inicio" && (
            <div className="d4-ag-body">
              <AgentKpisD4 agentId={id} onReport={() => goFocus("relatorio", { periodo: "7d" })} onCompare={() => openTests("compare")} />
              <AgentHomeD4
                agentId={id}
                active={active}
                lastVersion={lastVersion ?? 0}
                changed={changedSincePublish}
                items={checklist}
                onGo={goFocus}
                onTest={openTest}
              />
              <div className="d4-ag-g2">
                <FeedbackHomeCard agentId={id} variant="d4" onOpen={() => openTests("feedback")} />
                <ListenHomeCard
                  agentId={id}
                  variant="d4"
                  onOpen={() => {
                    setKnowTab("escutar");
                    goFocus("sabe");
                  }}
                />
              </div>
              <ConfigReviewCard
                variant="d4"
                agentId={id}
                models={catalogs.models ?? []}
                defaultModel={(config.model as string) ?? ""}
                dirty={dirty}
                saving={saving}
                onApplied={reloadAfterRestore}
              />
            </div>
          )}
          {FORM_SECTIONS_D4.has(section) ? (
            <AgentFormD4 key={section} single={SINGLE_COLUMN_D4.has(section)}>
              {sections}
            </AgentFormD4>
          ) : (
            sections
          )}
        </AgentEditorD4>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider>
      <AppV2PageShell
        title={name || "Novo agente de IA"}
        icon={<IconBrain size={22} />}
        actions={headerActions}
        backHref="/ai-agents-v2"
        backLabel="Agentes"
      >
        {dialogs}
        <div className="p-2 sm:p-4">
          {saveError && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <IconAlertCircle className="size-4 shrink-0" />
              <span className="flex-1">Não conseguimos salvar: {saveError}</span>
              <Button size="sm" variant="ghost" onClick={() => saveDraftMutation.mutate()}>
                Tentar de novo
              </Button>
            </div>
          )}

          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            {/* seções: coluna no desktop, faixa rolável no celular */}
            <nav
              aria-label="Seções do agente"
              className={cn(SURFACE, "flex shrink-0 gap-1 overflow-x-auto p-2 lg:sticky lg:top-4 lg:w-[216px] lg:flex-col lg:overflow-visible lg:p-3")}
            >
              {SECTIONS.map((s, idx) => {
                const on = s.id === section;
                const todo = (pending[s.id] ?? []).length > 0;
                const Icon = s.icon;
                const groupStart = idx === 0 || SECTIONS[idx - 1].group !== s.group;
                return (
                  <React.Fragment key={s.id}>
                    {groupStart && (
                      <p
                        className={cn(
                          "hidden px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80 lg:block",
                          idx > 0 && "mt-3 border-t border-border/60 pt-4",
                        )}
                      >
                        {s.group === "config" ? "Configurar" : "Colocar no ar"}
                      </p>
                    )}
                    <button
                      type="button"
                      aria-current={on ? "page" : undefined}
                      onClick={() => goTo(s.id)}
                      className={cn(
                        "group flex h-10 shrink-0 items-center gap-2.5 rounded-lg px-2 text-left text-[13.5px] transition-colors",
                        on
                          ? "bg-slate-100 font-semibold text-foreground v2-dark:bg-muted"
                          : "text-foreground/75 hover:bg-slate-50 hover:text-foreground v2-dark:hover:bg-muted/60",
                      )}
                    >
                      <IconChip icon={Icon} tone={s.tone} size="sm" className={cn("size-7 [&>svg]:size-4", !on && "opacity-90")} />
                      <span className="flex-1 truncate whitespace-nowrap">{s.nav}</span>
                      {todo && <span aria-label="Falta configurar" className="size-1.5 shrink-0 rounded-full bg-destructive" />}
                    </button>
                  </React.Fragment>
                );
              })}
            </nav>

            <main className="min-w-0 flex-1">
              {/* Com o teste aberto ao lado, coluna de leitura; sem ele, ocupa a largura (limite para telas ultralargas). */}
              <div className={cn("space-y-5", showSidePanel ? "max-w-[960px]" : "max-w-[1600px]")}>
                <div className="flex items-center gap-3.5 px-1 pt-1">
                  <IconChip icon={current.icon} tone={current.tone} size="lg" />
                  <div className="min-w-0 space-y-0.5">
                    <h2 className="text-[22px] font-bold leading-tight tracking-tight">{current.title}</h2>
                    <p className="text-sm text-muted-foreground">{current.intro}</p>
                  </div>
                </div>

                {sections}
              </div>
            </main>

            {showSidePanel && (
              <aside
                aria-label="Testar o agente"
                className="sticky top-4 flex h-[calc(100vh-9rem)] w-[360px] shrink-0 flex-col"
              >
                {testChat(true)}
              </aside>
            )}
          </div>
        </div>

        {/* Telas menores: o teste abre por cima, da direita. */}
        <Sheet open={testOpen && !isWide && section !== "testes"} onOpenChange={(o) => setTestOpen(o)}>
          <SheetContent className="w-full max-w-[420px] p-0">
            <div className="flex h-full flex-col p-3">{testChat(true)}</div>
          </SheetContent>
        </Sheet>
      </AppV2PageShell>
    </TooltipProvider>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Publicação: o que muda e versões
// ─────────────────────────────────────────────────────────────────────────────

type AgentVersion = {
  versionNumber: number;
  comment?: string | null;
  createdAt: string;
  createdByName?: string | null;
};

async function fetchVersions(id: string): Promise<AgentVersion[]> {
  const res = await apiFetch(`/api/ai-agents-v2/${id}/versions`);
  const data = await parseApiResponse<{ versions: AgentVersion[] }>(res, "Erro ao carregar as versões.");
  return data.versions;
}

async function restoreVersion(id: string, versionNumber: number): Promise<void> {
  const res = await apiFetch(`/api/ai-agents-v2/${id}/versions/${versionNumber}/restore`, { method: "POST" });
  await parseApiResponse<unknown>(res, "Erro ao restaurar a versão.");
}

/** Itens que entraram (verde) e saíram (vermelho, riscado). */
function ChangeChips({ added = [], removed = [] }: { added?: string[]; removed?: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {added.map((n, i) => (
        <span key={`a${i}`} className="rounded-md bg-emerald-50 px-2 py-0.5 text-[13px] text-emerald-800 ring-1 ring-inset ring-emerald-100 v2-dark:bg-emerald-500/15 v2-dark:text-emerald-300 v2-dark:ring-emerald-500/20">
          + {n}
        </span>
      ))}
      {removed.map((n, i) => (
        <span key={`r${i}`} className="rounded-md bg-rose-50 px-2 py-0.5 text-[13px] text-rose-700 line-through decoration-rose-300 ring-1 ring-inset ring-rose-100 v2-dark:bg-rose-500/15 v2-dark:text-rose-300 v2-dark:ring-rose-500/20">
          − {n}
        </span>
      ))}
    </div>
  );
}

/** Uma mudança: rótulo à esquerda, de → para (ou o que entrou/saiu) à direita. */
function ChangeRow({ line, compact }: { line: DiffLine; compact?: boolean }) {
  const long = (line.from?.length ?? 0) + (line.to?.length ?? 0) > 70;
  return (
    <div className={cn("grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)] sm:gap-4", compact ? "px-3 py-2" : "px-4 py-2.5")}>
      <span className="text-[13px] text-muted-foreground">{line.label}</span>
      <div className="min-w-0 text-[13px]">
        {line.warn && (
          <p className="mb-1 inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[12px] font-semibold text-amber-800 v2-dark:bg-amber-500/10 v2-dark:text-amber-300">
            <IconAlertTriangle className="size-3.5" /> Atenção: passa a assumir tudo e pode trocar um dono humano
          </p>
        )}
        {line.from !== undefined && line.to !== undefined ? (
          long ? (
            <div className="space-y-1">
              <p className="whitespace-pre-line break-words rounded-md bg-rose-50 px-2 py-1 text-rose-800 v2-dark:bg-rose-500/10 v2-dark:text-rose-300">
                <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide opacity-70">De</span>
                {line.from}
              </p>
              <p className="whitespace-pre-line break-words rounded-md bg-emerald-50 px-2 py-1 text-emerald-900 v2-dark:bg-emerald-500/10 v2-dark:text-emerald-300">
                <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide opacity-70">Para</span>
                {line.to}
              </p>
            </div>
          ) : (
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-rose-700 line-through decoration-rose-300 v2-dark:bg-rose-500/10 v2-dark:text-rose-300">
                {line.from}
              </span>
              <IconArrowRight className="size-3.5 text-muted-foreground" />
              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-800 v2-dark:bg-emerald-500/10 v2-dark:text-emerald-300">
                {line.to}
              </span>
            </span>
          )
        ) : line.added || line.removed ? (
          <ChangeChips added={line.added} removed={line.removed} />
        ) : (
          <span className="italic text-muted-foreground">{line.note}</span>
        )}
      </div>
    </div>
  );
}

function PublishDialog(props: React.ComponentProps<typeof PublishDialogD4>) {
  return useUiD4Active() ? <PublishDialogD4 {...props} /> : <PublishDialogClassic {...props} />;
}

function PublishDialogClassic({
  open,
  nextVersion,
  firstPublish,
  agentActive,
  changes,
  realClients,
  publishing,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  nextVersion: number;
  firstPublish: boolean;
  agentActive: boolean;
  changes: DiffSection[];
  realClients: boolean;
  publishing: boolean;
  onCancel: () => void;
  onConfirm: (comment: string) => void;
}) {
  // Montado só enquanto aberto: o comentário começa vazio a cada publicação.
  const [comment, setComment] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle>Publicar a versão {nextVersion}?</DialogTitle>
          <DialogDescription>
            {!agentActive
              ? "A versão fica publicada, mas ele continua desligado. Ligue em Publicação › Estado do agente quando quiser que comece a atender."
              : firstPublish
                ? "Ele passa a atender no WhatsApp com esta configuração."
                : "O WhatsApp passa a usar esta configuração agora. Conversas em andamento continuam normalmente."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {!firstPublish && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                O que muda desde a versão {nextVersion - 1}
              </p>
              {changes.length === 0 ? (
                <p className="rounded-xl bg-muted/60 px-3 py-2 text-sm text-muted-foreground">Nada mudou desde a última publicação.</p>
              ) : (
                <div className="max-h-[48vh] space-y-3 overflow-y-auto pr-1">
                  {changes.map((c) => (
                    <div key={c.section} className="overflow-hidden rounded-xl border border-border">
                      <p className="border-b border-border/70 bg-slate-50 px-4 py-2 text-[13px] font-semibold v2-dark:bg-muted/40">{c.section}</p>
                      <div className="divide-y divide-border/60">
                        {c.lines.map((l, i) => (
                          <ChangeRow key={i} line={l} />
                        ))}
                        {c.groups.map((g) => (
                          <div key={g.label} className="space-y-2.5 px-4 py-3">
                            <p className="text-[13px] font-medium text-muted-foreground">{g.label}</p>
                            {(g.added.length > 0 || g.removed.length > 0) && (
                              <ChangeChips added={g.added.map((n) => `${n} (novo)`)} removed={g.removed.map((n) => `${n} (excluído)`)} />
                            )}
                            {(g.warnAdded?.length ?? 0) > 0 && (
                              <p className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[12px] font-semibold text-amber-800 v2-dark:bg-amber-500/10 v2-dark:text-amber-300">
                                <IconAlertTriangle className="size-3.5" /> Atenção: {g.warnAdded!.join(", ")} passa a assumir tudo e pode trocar um dono humano
                              </p>
                            )}
                            {g.changed.map((item) => (
                              <div key={item.name} className="rounded-lg border border-border/70">
                                <p className="flex items-center gap-1.5 px-3 pt-2 text-[13px] font-semibold">
                                  <IconPencil className="size-3.5 text-muted-foreground" />
                                  {item.name}
                                </p>
                                <div className="divide-y divide-border/50">
                                  {item.lines.map((l, i) => (
                                    <ChangeRow key={i} line={l} compact />
                                  ))}
                                </div>
                              </div>
                            ))}
                            {g.reordered && <p className="text-xs italic text-muted-foreground">Só a ordem mudou.</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {realClients && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <IconAlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>
                <b>Ele vai responder clientes reais.</b> Não há números na fase de teste. Para testar só com alguns números, preencha a fase de
                teste em Publicação antes.
              </p>
            </div>
          )}
          <Field label="O que mudou (opcional)" hint="Aparece no histórico de versões.">
            <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ex.: novo assunto de agendamento" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onCancel} disabled={publishing}>
              Cancelar
            </Button>
            <Button onClick={() => onConfirm(comment.trim())} disabled={publishing} className="gap-1">
              {publishing ? <IconLoader2 className="size-4 animate-spin" /> : <IconRocket className="size-4" />}
              Publicar versão {nextVersion}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function VersionHistory({
  agentId,
  lastVersion,
  changed,
  onRestored,
}: {
  agentId: string;
  lastVersion?: number;
  changed: boolean;
  onRestored: () => void;
}) {
  const d4 = useAgentFormD4();
  const { confirm, dialog } = useConfirm();
  const versionsQuery = useQuery({
    queryKey: ["ai-agents-v2-versions", agentId, lastVersion],
    queryFn: () => fetchVersions(agentId),
  });
  const restoreMutation = useMutation({
    mutationFn: (n: number) => restoreVersion(agentId, n),
    onSuccess: onRestored,
  });
  const versions = versionsQuery.data ?? [];

  const restore = async (n: number) => {
    const ok = await confirm({
      title: `Trazer a versão ${n} para o rascunho?`,
      description: "O que está no rascunho agora é substituído pela versão escolhida. O WhatsApp só muda quando você publicar de novo.",
      confirmLabel: "Trazer para o rascunho",
      softCancel: true,
    });
    if (ok) restoreMutation.mutate(n);
  };

  return (
    <SectionCard wide title="Versões" description="Cada publicação vira uma versão. Dá para trazer uma antiga de volta para o rascunho.">
      {dialog}
      {d4 && restoreMutation.isError && <p className="d4-ag-err" role="alert">{(restoreMutation.error as Error)?.message ?? "Erro ao restaurar."}</p>}
      {d4 && versionsQuery.isError && <p className="d4-ag-err" role="alert">{(versionsQuery.error as Error).message}</p>}
      {versionsQuery.isLoading ? (
        d4 ? <D4ListSkeleton rows={2} label="Carregando versões…" /> : <Skeleton className="h-24" />
      ) : d4 ? (
        versionsQuery.isError ? null : (
          <VersionListD4 versions={versions} current={lastVersion} canRestoreCurrent={changed} busy={restoreMutation.isPending} onRestore={(n) => void restore(n)} />
        )
      ) : versions.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma versão publicada ainda.</p>
      ) : (
        <div className="space-y-2">
          {versions.map((v) => (
            <div key={v.versionNumber} className="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3">
              <span className="text-sm font-bold">v{v.versionNumber}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  {formatDate(v.createdAt)}
                  {v.createdByName ? ` · ${v.createdByName}` : ""}
                </p>
                {v.comment && <p className="truncate text-xs text-muted-foreground">{v.comment}</p>}
              </div>
              {v.versionNumber === lastVersion ? (
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                  em uso
                </Badge>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => restore(v.versionNumber)} disabled={restoreMutation.isPending}>
                  Trazer para o rascunho
                </Button>
              )}
            </div>
          ))}
          {restoreMutation.isError && (
            <p className="text-sm text-destructive">{(restoreMutation.error as Error)?.message ?? "Erro ao restaurar."}</p>
          )}
        </div>
      )}
    </SectionCard>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Início
// ─────────────────────────────────────────────────────────────────────────────

function SectionHome({
  config,
  active,
  lastVersion,
  changedSincePublish,
  hasKey,
  onGo,
  onOpenTest,
}: {
  config: Record<string, unknown>;
  active: boolean;
  lastVersion?: number;
  changedSincePublish: boolean;
  hasKey: boolean;
  onGo: (s: SectionId) => void;
  onOpenTest: () => void;
}) {
  const themes = ((config.themes as unknown[]) ?? []).length;
  const materials = ((config.allowedKnowledgeDocIds as unknown[]) ?? []).length;
  const channels = ((config.channelIds as unknown[]) ?? []).length;
  const dest = (config.handoff as { defaultDestination?: { id?: string } } | undefined)?.defaultDestination;
  const tone = String(config.tone ?? "").trim();

  const items: Array<{ title: string; hint: string; done: boolean; required: boolean; go: SectionId; cta: string }> = [
    { title: "Tom de voz", hint: tone ? tone.slice(0, 80) : "Como ele fala com o cliente", done: Boolean(tone), required: true, go: "quem", cta: tone ? "Ver" : "Definir" },
    { title: "Para quem transferir", hint: dest?.id ? "Destino escolhido" : "Sem isso, as transferências não chegam a ninguém", done: Boolean(dest?.id), required: true, go: "equipe", cta: dest?.id ? "Ver" : "Escolher" },
    { title: "Conta do modelo de IA", hint: hasKey ? "Chave cadastrada" : "Necessária para testar e publicar", done: hasKey, required: true, go: "publicacao", cta: hasKey ? "Ver" : "Cadastrar" },
    { title: "Número de WhatsApp", hint: channels ? `${channels} número(s)` : "Onde ele vai atender", done: channels > 0, required: true, go: "publicacao", cta: channels ? "Ver" : "Escolher" },
    { title: "Assuntos ou materiais", hint: `${themes} assunto(s) · ${materials} material(is) em uso`, done: themes + materials > 0, required: false, go: "cuida", cta: "Ver" },
  ];
  const missing = items.filter((i) => i.required && !i.done).length;

  const state = !active
    ? { dot: "bg-muted-foreground", title: "Desligado", text: "As conversas dos números escolhidos vão para a distribuição normal." }
    : !lastVersion
      ? { dot: "bg-amber-500", title: "Ainda não publicado", text: "Ele só responde no teste. Publique quando o checklist abaixo estiver completo." }
      : changedSincePublish
        ? { dot: "bg-amber-500", title: `Ligado com a versão ${lastVersion}, com alterações ainda não publicadas`, text: "O que você mudou depois disso só vale no teste até publicar." }
        : { dot: "bg-emerald-500", title: `Ligado com a versão ${lastVersion}`, text: "O WhatsApp usa exatamente o que está aqui." };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#0E1C44] p-5 text-white">
        <div className="flex items-center gap-2.5">
          <span className={cn("size-2.5 rounded-full", state.dot)} />
          <p className="text-base font-bold">{state.title}</p>
        </div>
        <p className="mt-1.5 text-sm text-white/75">{state.text}</p>
      </div>

      <div className="space-y-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Para o agente funcionar {missing > 0 ? `· falta${missing > 1 ? "m" : ""} ${missing}` : "· tudo pronto"}
        </p>
        {items.map((it) => (
          <div key={it.title} className={cn(SURFACE, "flex items-center gap-3 rounded-xl px-4 py-3")}>
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                it.done ? "bg-emerald-50 text-emerald-700" : it.required ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
              )}
            >
              {it.done ? <IconCheck size={14} stroke={3} /> : "!"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {it.title}
                {!it.required && <span className="ml-2 text-xs font-normal text-muted-foreground">recomendado</span>}
              </p>
              <p className="truncate text-xs text-muted-foreground">{it.hint}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onGo(it.go)}>
              {it.cta}
            </Button>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-3 rounded-xl bg-primary/10 p-4 text-sm text-foreground">
        <IconMessageCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="space-y-2">
          <p>Comece testando: mande um "oi" no teste ao lado. Cada resposta mostra por que ele respondeu assim e leva ao que ajustar.</p>
          <Button size="sm" variant="ghost" onClick={onOpenTest}>
            Abrir o teste
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 1 — Começar
// ─────────────────────────────────────────────────────────────────────────────

/** Chave Anthropic colada: começa com sk-ant-. */
function looksLikeAnthropicKey(raw: string): boolean {
  return /^sk-ant-[A-Za-z0-9_-]{10,}$/.test(raw.trim().replace(/^["']+|["']+$/g, ""));
}

/** Chave da Anthropic do agente: salva mostra só o final. */
function AnthropicKeyField({
  value,
  onChange,
  hasSavedKey,
  savedHint,
  required,
  locked = false,
}: {
  value: string;
  onChange: (v: string) => void;
  hasSavedKey: boolean;
  savedHint: string | null;
  required: boolean;
  /** Sem chave OpenAI ainda: a da Anthropic espera. */
  locked?: boolean;
}) {
  const [editing, setEditing] = React.useState(false);
  const showInput = editing || !hasSavedKey;
  return (
    <div className="space-y-1.5">
      <Label htmlFor="ag-anthropic-key" className="flex items-center gap-1.5">
        <IconKey className="size-3.5" /> Chave da Anthropic {required ? "" : <span className="font-normal text-muted-foreground">(só para os modelos Claude)</span>}
      </Label>
      {showInput ? (
        <Input
          id="ag-anthropic-key"
          type="password"
          autoComplete="off"
          value={locked ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={locked ? "Primeiro a chave da OpenAI" : "sk-ant-…"}
          disabled={locked}
        />
      ) : (
        <div className="flex h-10 items-center justify-between rounded-lg border border-border bg-white px-3 text-sm v2-dark:bg-card">
          <span className="tabular-nums">•••• {savedHint}</span>
          <Button type="button" variant="ghost" size="sm" className="h-7" onClick={() => setEditing(true)} disabled={locked}>
            Trocar
          </Button>
        </div>
      )}
      {locked && (
        <p className="text-xs text-muted-foreground">
          Cole e salve antes a chave da OpenAI: o agente usa a OpenAI na busca nos materiais, no áudio e na checagem das respostas, mesmo com um modelo Claude.
        </p>
      )}
      {!locked && value.trim() && !looksLikeAnthropicKey(value) && <p className="text-xs text-amber-600">A chave da Anthropic começa com sk-ant-.</p>}
      {required && !hasSavedKey && !value.trim() && <p className="text-xs text-destructive">Obrigatória com um modelo Claude.</p>}
    </div>
  );
}

function StepStart({
  part,
  agentId,
  config,
  catalogs,
  name,
  hideName = false,
  active,
  openaiKey,
  hasOpenaiKey,
  openaiKeyHint,
  hasUnpublishedChanges,
  publishedVersionNumber,
  validatingKey,
  keyValidation,
  onNameChange,
  onActiveChange,
  onKeyChange,
  anthropicKey,
  hasAnthropicKey,
  anthropicKeyHint,
  onAnthropicKeyChange,
  onChange,
  onValidateKey,
}: {
  /** D4: "canais" mostra onde ele atende e como responde; "publicacao", o resto. Sem valor, tudo. */
  part?: "canais" | "publicacao";
  /** Para "Atualizar modelos" usar a chave deste agente primeiro. */
  agentId?: string;
  config: Record<string, unknown>;
  catalogs: Catalogs;
  name: string;
  /** O nome fica em "Quem é o agente". */
  hideName?: boolean;
  active: boolean;
  openaiKey: string;
  hasOpenaiKey: boolean;
  openaiKeyHint: string | null;
  hasUnpublishedChanges: boolean;
  publishedVersionNumber?: number;
  validatingKey: boolean;
  keyValidation: { ok: boolean | null; message: string };
  onNameChange: (v: string) => void;
  onActiveChange: (v: boolean) => void;
  onKeyChange: (v: string) => void;
  anthropicKey: string;
  hasAnthropicKey: boolean;
  anthropicKeyHint: string | null;
  onAnthropicKeyChange: (v: string) => void;
  onChange: (path: string, value: unknown) => void;
  onValidateKey: () => void;
}) {
  const channelIds = (config.channelIds as string[]) ?? [];
  const allowedPhoneNumbers = (config.allowedPhoneNumbers as string[]) ?? [];
  const modelId = (config.model as string) ?? "";
  const modelValid = catalogs.models.some((m) => m.id === modelId);
  const autonomy = (config.autonomyMode as string) ?? "suggest";
  const d4 = useAgentFormD4();
  const stepsClass = useStepsClass();

  const modelIsClaude = modelId.startsWith("claude-");
  const hasOpenai = hasOpenaiKey || looksLikeOpenAiApiKey(openaiKey);
  const hasAnthropic = hasAnthropicKey || looksLikeAnthropicKey(anthropicKey);
  const hasKeyForPublish = hasOpenai && (!modelIsClaude || hasAnthropic);
  const showRealClientWarning = active && channelIds.length > 0 && allowedPhoneNumbers.length === 0;

  const channelCards = (
    <>
      <SectionCard title="Onde ele atende" description="Os números de WhatsApp que passam as conversas para este agente.">
        <Field label="Números de WhatsApp que ele atende">
          <MultiSelectPopover
            label="Escolha um ou mais números"
            options={(catalogs.channels ?? []).map((c) => ({ value: c.id, label: c.name ?? c.id }))}
            selected={channelIds.map(String)}
            onChange={(v) => onChange("channelIds", v)}
          />
          {channelIds.length === 0 && (
            <p className="text-xs text-destructive">
              Sem número escolhido, quando ligado ele assume as conversas novas de qualquer número que não tenha outro agente. Para testar aqui
              ao lado, não precisa escolher.
            </p>
          )}
          {d4 && channelIds.length > 0 ? (
            <p className="d4-ag-hint">Só as conversas destes números chegam direto a ele. Para testar aqui ao lado, não precisa de número.</p>
          ) : null}
        </Field>
        <Field label="Fase de teste: responder só para estes números" hint="Deixe vazio para atender todo mundo.">
          <ChipInput
            values={allowedPhoneNumbers.map(String)}
            onChange={(v) => onChange("allowedPhoneNumbers", v)}
            placeholder={d4 ? "Ex.: +55 31 99999-0000" : "11999999999"}
          />
        </Field>
      </SectionCard>

      <SectionCard title="Como ele responde">
        {d4 ? (
          <RadioCardsD4
            label="Como ele responde"
            value={autonomy}
            options={AUTONOMY_OPTIONS.map((o) => ({ value: o.value, label: o.title, hint: o.text }))}
            onChange={(v) => onChange("autonomyMode", v)}
          />
        ) : (
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Como ele responde">
          {AUTONOMY_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={autonomy === o.value}
              onClick={() => onChange("autonomyMode", o.value)}
              className={cn(
                "flex flex-col gap-1 rounded-xl border p-4 text-left transition-colors",
                autonomy === o.value ? "border-primary bg-primary/10" : "hover:border-primary/40",
              )}
            >
              <span className="text-sm font-semibold">{o.title}</span>
              <span className="text-xs text-muted-foreground">{o.text}</span>
            </button>
          ))}
        </div>
        )}
      </SectionCard>
    </>
  );
  if (part === "canais") return channelCards;

  const swLine = d4 ? "d4-ag-line" : "flex items-center justify-between gap-3 rounded-xl border px-4 py-3";
  const swLabel = d4 ? "d4-ag-label" : "text-sm font-medium";
  const missingKey = hasKeyForPublish
    ? null
    : hasOpenai
      ? "Com um modelo Claude, a chave da Anthropic é obrigatória para testar e publicar."
      : "A chave da OpenAI é obrigatória para testar e publicar.";
  const stateCard = d4 ? (
    <AgentStateD4
      name={name}
      onNameChange={onNameChange}
      active={active}
      onActiveChange={onActiveChange}
      version={publishedVersionNumber ?? 0}
      changed={hasUnpublishedChanges}
      realClients={showRealClientWarning}
    />
  ) : null;
  const keysCard = d4 ? (
    <ModelKeysD4
      rows={[
        {
          id: "openai",
          name: "OpenAI",
          saved: hasOpenaiKey,
          hint: openaiKeyHint,
          value: openaiKey,
          onChange: onKeyChange,
          placeholder: "sk-…",
          required: true,
          problem: openaiKey.trim() && !looksLikeOpenAiApiKey(openaiKey) ? "Confira se copiou a chave inteira." : undefined,
        },
        {
          id: "anthropic",
          name: "Anthropic",
          saved: hasAnthropicKey,
          hint: anthropicKeyHint,
          value: anthropicKey,
          onChange: onAnthropicKeyChange,
          placeholder: "sk-ant-…",
          required: modelIsClaude,
          locked: hasOpenai ? undefined : "Cole e salve antes a chave da OpenAI: ela é usada na busca nos materiais, no áudio e na checagem das respostas.",
          problem: anthropicKey.trim() && !looksLikeAnthropicKey(anthropicKey) ? "A chave da Anthropic começa com sk-ant-." : undefined,
        },
      ]}
      check={{ run: onValidateKey, pending: validatingKey, ready: hasKeyForPublish, ok: keyValidation.ok, message: keyValidation.message, missing: missingKey }}
    />
  ) : null;

  return (
    <div className={stepsClass}>
      {stateCard ?? (
      <SectionCard title="Estado do agente" description="Se ele está atendendo e qual versão o WhatsApp usa.">
        {!hideName && (
          <Field label="Nome do agente">
            <Input value={name} onChange={(e) => onNameChange(e.target.value)} placeholder="Ex.: Atendimento" />
          </Field>
        )}
        <div className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3">
          <div>
            <p className="text-sm font-semibold">{active ? "Ligado" : "Desligado"}</p>
            <p className="text-xs text-muted-foreground">
              {active
                ? "Atende nos números escolhidos com a versão publicada."
                : "As conversas dos números escolhidos vão para a distribuição normal."}
            </p>
          </div>
          <Switch checked={active} onCheckedChange={onActiveChange} id="active" aria-label="Ligar ou desligar o agente" />
        </div>
        <p className="text-xs text-muted-foreground">
          {publishedVersionNumber
            ? hasUnpublishedChanges
              ? `O WhatsApp usa a versão ${publishedVersionNumber}. O que você mudou depois só vale no teste até publicar.`
              : `O WhatsApp usa a versão ${publishedVersionNumber}, igual ao que está aqui.`
            : "Ainda não publicado: ele só responde no teste."}
        </p>
        {showRealClientWarning && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <IconAlertCircle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Ele vai responder clientes reais.</p>
              <p className="text-xs">Está ligado, com número escolhido e sem números na fase de teste. Para testar só com alguns números, preencha a fase de teste {part ? "em Canais e horários" : "abaixo"}.</p>
            </div>
          </div>
        )}
      </SectionCard>
      )}

      {!part && channelCards}

      <SectionCard
        title="Modelo de IA"
        description={`Quem escreve as respostas. Para comparar antes de trocar, teste outro modelo na Conversa de teste ou em ${d4 ? "Testar" : "Testes"} › Comparar com a equipe.`}
      >
        <ModelPicker value={modelId} models={catalogs.models} agentId={agentId} onChange={(v) => onChange("model", v)} />
        {!modelValid && modelId && (
          <p className={d4 ? "d4-ag-warn" : "flex items-center gap-1 text-xs text-amber-600"}>
            {!d4 && <IconAlertCircle className="size-3" />}
            O modelo atual ({modelId}) não está mais na lista. Escolha outro.
          </p>
        )}
      </SectionCard>

      {keysCard}
      <SpendingCapCard config={config} onChange={onChange} model={catalogs.models.find((m) => m.id === modelId)} />

      {!d4 && (
      <SectionCard
        title="Contas dos modelos"
        description="As chaves ficam guardadas com segurança e só o final aparece aqui. A da OpenAI é sempre necessária (busca nos materiais e áudios); a da Anthropic, para os modelos Claude."
      >
        <div className="grid items-end gap-4 md:grid-cols-[1fr_auto]">
          <OpenAiKeyField value={openaiKey} onChange={onKeyChange} hasSavedKey={hasOpenaiKey} savedHint={openaiKeyHint ?? undefined} />
          <span />
          <AnthropicKeyField value={anthropicKey} onChange={onAnthropicKeyChange} hasSavedKey={hasAnthropicKey} savedHint={anthropicKeyHint} required={modelIsClaude} locked={!hasOpenai} />
          <Button type="button" variant="ghost" size="sm" onClick={onValidateKey} disabled={validatingKey || !hasKeyForPublish} className="gap-1">
            {validatingKey ? <IconLoader2 className="size-4 animate-spin" /> : <IconCheck className="size-4" />}
            Testar chave
          </Button>
        </div>
        {keyValidation.ok === false && (
          <p className="flex items-center gap-1 text-sm text-destructive">
            <IconAlertCircle className="size-4" />
            {keyValidation.message || "Não funcionou. Confira a chave."}
          </p>
        )}
        {keyValidation.ok === true && (
          <p className="flex items-center gap-1 text-sm text-emerald-600">
            <IconCheck className="size-4" />
            {keyValidation.message || "Chave funcionando."}
          </p>
        )}
        {!hasKeyForPublish && (
          <p className="flex items-center gap-1 text-sm text-destructive">
            <IconAlertCircle className="size-4" />
            {missingKey}
          </p>
        )}
      </SectionCard>
      )}

      <AdvancedOptions count={3}>

        <SectionCard title="Parecer humano no WhatsApp" description="Antes de responder, ele pode mostrar “digitando…” e marcar a mensagem como lida.">
          <div className={d4 ? "d4-ag-stack" : "grid gap-3 md:grid-cols-2"}>
            <div className={swLine}>
              <p className={swLabel}>Mostrar “digitando…”</p>
              <Switch checked={config.simulateTyping !== false} onCheckedChange={(v) => onChange("simulateTyping", v)} id="simulate-typing" aria-label="Mostrar digitando" />
            </div>
            <div className={swLine}>
              <p className={swLabel}>Marcar como lida</p>
              <Switch checked={config.markMessagesRead !== false} onCheckedChange={(v) => onChange("markMessagesRead", v)} id="mark-read" aria-label="Marcar como lida" />
            </div>
          </div>
          {config.simulateTyping !== false && (
            <Field label="Ritmo do “digitando…”">
              {d4 ? (
                <Segmented
                  label="Ritmo do digitando"
                  value={String(config.typingPerCharMs ?? 25)}
                  onChange={(v) => onChange("typingPerCharMs", Number(v))}
                  options={TYPING_PACE_OPTIONS}
                />
              ) : (
              <div className="inline-flex rounded-full bg-muted p-1" role="radiogroup" aria-label="Ritmo do digitando">
                {TYPING_PACE_OPTIONS.map((o) => {
                  const on = String(config.typingPerCharMs ?? 25) === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => onChange("typingPerCharMs", Number(o.value))}
                      className={cn("rounded-full px-4 py-1.5 text-sm", on ? "bg-card font-semibold shadow-sm" : "text-muted-foreground")}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
              )}
            </Field>
          )}
        </SectionCard>

        <SectionCard title="Sites que ele pode mandar como link" description="Links de outros sites são tirados da resposta. Vazio: qualquer site.">
          <ChipInput
            values={((config.allowedDomains as string[]) ?? []).map(String)}
            onChange={(v) => onChange("allowedDomains", v)}
            placeholder="suaempresa.com.br"
            inputLabel={d4 ? "Sites que ele pode mandar como link" : undefined}
          />
        </SectionCard>

        <SectionCard title="Resposta sempre no formato do agente" description="Recomendado. Evita perder transferências e dados quando o modelo responde fora do padrão.">
          <div className={swLine}>
            <p className={swLabel}>Ligado</p>
            <Switch checked={config.structuredOutput === true} onCheckedChange={(v) => onChange("structuredOutput", v)} id="structured-output" aria-label="Resposta sempre no formato do agente" />
          </div>
        </SectionCard>
      </AdvancedOptions>
    </div>
  );
}

const AUTONOMY_OPTIONS = [
  { value: "auto", title: "Responder sozinho", text: "Envia a resposta direto ao cliente." },
  { value: "suggest", title: "Sugerir para a equipe", text: "A resposta fica como rascunho e alguém da equipe aprova antes de enviar." },
];

/** Opções que quase ninguém precisa mexer: recolhidas por padrão. */
function AdvancedOptions({ count, children }: { count: number; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const d4 = useAgentFormD4();
  if (d4) {
    return (
      <div className="d4-ag-adv">
        <button type="button" className="d4-btn" data-variant="ghost" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? <IconChevronUp aria-hidden /> : <IconChevronDown aria-hidden />}
          <span>{open ? "Esconder opções avançadas" : `Mostrar opções avançadas (${count})`}</span>
        </button>
        {open && children}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
      >
        <IconChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        {open ? "Esconder opções avançadas" : `Mostrar opções avançadas (${count})`}
      </button>
      {open && <div className="space-y-6">{children}</div>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Quem é o agente
// ─────────────────────────────────────────────────────────────────────────────

const TONE_STARTERS = [
  { label: "Profissional e direto", text: "Profissional, direto e educado. Vai ao ponto, sem formalidade excessiva." },
  { label: "Acolhedor", text: "Simpático e paciente. Explica com calma, em frases completas, e chama o cliente pelo nome no começo da conversa." },
  { label: "Descontraído", text: "Leve e próximo, como alguém da equipe conversando no WhatsApp, sem gírias e sem perder a clareza." },
];

/** Botões de resposta rápida do WhatsApp (até 3, rótulo até 20 caracteres). */
function QuickReplyButtonsEditor({ values, onChange }: { values: string[]; onChange: (v: string[]) => void }) {
  const list = values.slice(0, 3);
  if (useAgentFormD4()) {
    return (
      <FieldD4 label="Botões de resposta (opcional)">
        <ShortListD4 values={values} onChange={onChange} itemLabel="Botão" addLabel="Adicionar botão" placeholder="Ex.: Sim" max={3} maxLength={20} />
      </FieldD4>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Botões de resposta (opcional)</p>
      <div className="flex flex-wrap items-center gap-2">
        {list.map((b, i) => (
          <div key={i} className="flex items-center gap-1 rounded-lg border bg-background pl-2.5 pr-1">
            <input
              value={b}
              maxLength={20}
              placeholder="Ex.: Sim"
              aria-label={`Botão ${i + 1}`}
              onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))}
              className="h-8 w-28 bg-transparent text-sm outline-none"
            />
            <button
              type="button"
              aria-label={`Remover botão ${i + 1}`}
              onClick={() => onChange(list.filter((_, j) => j !== i))}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <IconX className="size-3.5" />
            </button>
          </div>
        ))}
        {list.length < 3 && (
          <Button type="button" variant="outline" size="sm" className="h-8" onClick={() => onChange([...list, ""])}>
            <IconPlus className="size-3.5" />
            Botão
          </Button>
        )}
      </div>
    </div>
  );
}

/** Botões/lista como aparecem no WhatsApp, embaixo da mensagem. */
function WhatsAppButtons({
  labels,
  kind,
  onPick,
}: {
  labels: string[];
  kind: "buttons" | "list";
  onPick?: (label: string) => void;
}) {
  if (labels.length === 0) return null;
  return (
    <div className="mt-0.5 space-y-0.5">
      {kind === "list" && (
        <p className="flex items-center justify-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[12.5px] font-medium text-[#008069] shadow-sm">
          <IconList className="size-3.5" />
          Ver opções
        </p>
      )}
      {labels.map((label) => (
        <button
          key={label}
          type="button"
          disabled={!onPick}
          onClick={() => onPick?.(label)}
          className={cn(
            "block w-full rounded-lg bg-white px-2.5 py-1.5 text-center text-[12.5px] font-medium text-[#008069] shadow-sm",
            kind === "list" && "text-left font-normal text-[#111B21]",
            onPick ? "hover:bg-[#F5F6F6]" : "cursor-default",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

type ReplyEndingRuleValue = { enabled: boolean; phrases: string[]; buttons?: string[] };
type ReplyEndingValue = {
  inherit?: boolean;
  procedure: ReplyEndingRuleValue;
  info: ReplyEndingRuleValue;
};

function normalizeReplyEnding(raw: unknown): ReplyEndingValue {
  const r = (raw ?? {}) as Partial<ReplyEndingValue>;
  const rule = (x?: { enabled?: boolean; phrases?: string[]; buttons?: string[] }) => ({
    enabled: !!x?.enabled,
    phrases: Array.isArray(x?.phrases) ? x!.phrases : [],
    ...(Array.isArray(x?.buttons) && x!.buttons.length > 0 ? { buttons: x!.buttons } : {}),
  });
  return { ...(r.inherit !== undefined ? { inherit: r.inherit } : {}), procedure: rule(r.procedure), info: rule(r.info) };
}

const REPLY_ENDING_RULES: Array<{ key: "procedure" | "info"; title: string; hint: string; placeholder: string; sample: string }> = [
  {
    key: "procedure",
    title: "Depois de um passo a passo",
    hint: "Quando a resposta traz passos numerados.",
    placeholder: "Ex.: Faz esses passos e me avisa se funcionou.",
    sample: "Para acessar:\n1. Abra o aplicativo.\n2. Toque em Entrar.",
  },
  {
    key: "info",
    title: "Depois de uma informação",
    hint: "Data, valor, regra ou explicação.",
    placeholder: "Ex.: Ficou alguma dúvida?",
    sample: "O prazo é de 5 dias úteis.",
  },
];

/** Frases de fecho por tipo de resposta (agente ou assunto). */
function ReplyEndingEditor({
  value,
  onChange,
  compact = false,
}: {
  value: unknown;
  onChange: (v: ReplyEndingValue) => void;
  compact?: boolean;
}) {
  const v = normalizeReplyEnding(value);
  const setRule = (key: "procedure" | "info", patch: Partial<ReplyEndingRuleValue>) =>
    onChange({ ...v, [key]: { ...v[key], ...patch } });
  if (useAgentFormD4()) {
    return (
      <>
        {REPLY_ENDING_RULES.map((r) => {
          const rule = v[r.key];
          const first = rule.phrases.find((p) => p.trim());
          const buttons = (rule.buttons ?? []).filter((b) => b.trim());
          return (
            <div key={r.key} className="d4-ag-sub">
              <label className="d4-ag-swrow">
                <span>
                  <span className="d4-ag-label">{r.title}</span>
                  <span className="d4-ag-hint">{r.hint}</span>
                </span>
                <Switch checked={rule.enabled} onCheckedChange={(on) => setRule(r.key, { enabled: on })} aria-label={r.title} />
              </label>
              {rule.enabled && (
                <>
                  <FieldD4 label="Frases">
                    <TextListEditor
                      values={rule.phrases}
                      onChange={(list) => setRule(r.key, { phrases: list })}
                      numbered={false}
                      addLabel="Adicionar frase"
                      itemLabel="Frase"
                      placeholder={r.placeholder}
                    />
                    {!first && <p className="d4-ag-err">Adicione ao menos uma frase.</p>}
                  </FieldD4>
                  <QuickReplyButtonsEditor values={rule.buttons ?? []} onChange={(list) => setRule(r.key, { buttons: list })} />
                  {first && (
                    <FieldD4 label="Como chega ao cliente">
                      <div className="d4-ag-preview">
                        <p className="d4-ag-bubble">
                          {r.sample}
                          {"\n\n"}
                          <b>{first}</b>
                        </p>
                        {buttons.length > 0 && (
                          <ul className="d4-ag-chips" aria-label="Botões">
                            {buttons.map((b, i) => (
                              <li key={i} className="d4-ag-word">
                                {b}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </FieldD4>
                  )}
                </>
              )}
            </div>
          );
        })}
        <p className="d4-ag-hint">
          Nunca vai depois de transferência, encerramento, confirmação de dados, botões de opção ou resposta que pergunta ou pede algo ao
          cliente. Com mais de uma frase, ele alterna e não repete a da mensagem anterior. Os botões saem no WhatsApp oficial; nos outros
          canais, como opções numeradas.
        </p>
      </>
    );
  }
  return (
    <div className="space-y-3">
      <div className={cn("grid items-start gap-3", !compact && "lg:grid-cols-2")}>
        {REPLY_ENDING_RULES.map((r) => {
          const rule = v[r.key];
          const phrases = rule.phrases.filter((p) => p.trim());
          return (
            <div key={r.key} className="space-y-3 rounded-xl border border-border/70 p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{r.title}</span>
                  <span className="block text-xs text-muted-foreground">{r.hint}</span>
                </span>
                <Switch checked={rule.enabled} onCheckedChange={(on) => setRule(r.key, { enabled: on })} aria-label={r.title} />
              </label>
              {rule.enabled && (
                <>
                  <TextListEditor
                    values={rule.phrases}
                    onChange={(list) => setRule(r.key, { phrases: list })}
                    numbered={false}
                    addLabel="Adicionar frase"
                    itemLabel="Frase"
                    placeholder={r.placeholder}
                  />
                  <QuickReplyButtonsEditor
                    values={rule.buttons ?? []}
                    onChange={(list) => setRule(r.key, { buttons: list })}
                  />
                  {phrases.length === 0 ? (
                    <p className="text-xs text-amber-700 v2-dark:text-amber-400">Adicione ao menos uma frase.</p>
                  ) : (
                    <div className="rounded-lg bg-[#EFEAE2] p-2.5 v2-dark:bg-muted/30">
                      <div className="max-w-[90%]">
                        <p className="whitespace-pre-line rounded-lg rounded-tl-none bg-white px-2.5 py-1.5 text-[12.5px] leading-snug text-[#111B21] shadow-sm">
                          {r.sample}
                          {"\n\n"}
                          <span className="font-medium text-primary">{phrases[0]}</span>
                        </p>
                        <WhatsAppButtons labels={(rule.buttons ?? []).filter((b) => b.trim())} kind="buttons" />
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Nunca vai depois de transferência, encerramento, confirmação de dados, botões de opção ou resposta que pergunta ou pede algo ao cliente. Com
        mais de uma frase, ele alterna e não repete a da mensagem anterior. Os botões saem no WhatsApp oficial; nos outros canais, como opções
        numeradas.
      </p>
    </div>
  );
}

function StepTone({ config, onChange }: { config: Record<string, unknown>; onChange: (path: string, value: unknown) => void }) {
  const tone = (config.tone as string) ?? "";
  const length = (config.responseLength as string) ?? "medium";
  const behavior = (config.responseBehavior as string) ?? "balanced";
  const d4 = useAgentFormD4();
  if (d4) {
    const emoji = EMOJI_OPTIONS.find((o) => o.value === config.emojis) ?? EMOJI_OPTIONS[0];
    const bold = BOLD_OPTIONS.find((o) => o.value === config.bold) ?? BOLD_OPTIONS[0];
    return (
      <CardD4 title="Tom de voz" description="Como ele fala com o cliente. Escolha um ponto de partida e ajuste do seu jeito.">
        <div className="d4-ag-chips" role="group" aria-label="Pontos de partida do tom de voz">
          {TONE_STARTERS.map((s) => (
            <button key={s.label} type="button" className="d4-tchip" aria-pressed={tone === s.text} onClick={() => onChange("tone", s.text)}>
              {s.label}
            </button>
          ))}
        </div>
        <FieldD4 label="Tom de voz">
          <Textarea
            value={tone}
            onChange={(e) => onChange("tone", e.target.value)}
            placeholder="Ex.: profissional, direto e educado"
            aria-invalid={!tone.trim() || undefined}
          />
          {!tone.trim() && <p className="d4-ag-err">Obrigatório.</p>}
        </FieldD4>
        <FieldD4 label="Tamanho das respostas" hint="Passo a passo sai sempre completo, em qualquer tamanho.">
          <Segmented
            value={length}
            onChange={(v) => onChange("responseLength", v)}
            options={[
              { value: "short", label: "Curtas" },
              { value: "medium", label: "Médias" },
              { value: "long", label: "Longas" },
            ]}
          />
        </FieldD4>
        <FieldD4 label="Emojis">
          <Segmented value={emoji.value} onChange={(v) => onChange("emojis", v)} options={EMOJI_OPTIONS} />
          <p className="d4-ag-hint">Deixam a mensagem mais calorosa e fácil de ler no WhatsApp. Em reclamação ou cobrança ele não usa.</p>
          <p className="d4-ag-bubble">{emoji.example}</p>
        </FieldD4>
        <FieldD4 label="Destaques em negrito">
          <Segmented value={bold.value} onChange={(v) => onChange("bold", v)} options={BOLD_OPTIONS} />
          <p className="d4-ag-hint">Negrito do WhatsApp para o cliente achar rápido o que importa na mensagem. {bold.hint}</p>
          <p className="d4-ag-bubble">
            <WhatsAppBoldPreview text={bold.example} />
          </p>
        </FieldD4>
        <FieldD4
          label="Regras que ele sempre segue"
          hint="Valem em qualquer assunto. Uma regra por item, escrita como se orientasse alguém novo na equipe. As de cima pesam mais."
          hintFirst
        >
          <TextListEditor
            values={(config.globalRules as string[]) ?? []}
            onChange={(v) => onChange("globalRules", v)}
            addLabel="Adicionar regra"
            itemLabel="Regra"
            placeholder="Ex.: Nunca peça senha nem número de cartão."
            emptyText="Nenhuma regra ainda."
          />
        </FieldD4>
        <AdvancedOptions count={1}>
          <FieldD4 label="Estilo de resposta" hint="Quanto ele varia a forma de dizer as coisas. O que ele sabe não muda." hintFirst>
            <RadioCardsD4
              label="Estilo de resposta"
              value={behavior}
              options={BEHAVIOR_OPTIONS.map((o) => ({ value: o.value, label: o.label, hint: o.description }))}
              onChange={(v) => onChange("responseBehavior", v)}
            />
          </FieldD4>
        </AdvancedOptions>
      </CardD4>
    );
  }
  return (
    <div className="space-y-6">
      <SectionCard title="Tom de voz" description="Como ele fala com o cliente. Escolha um ponto de partida e ajuste do seu jeito.">
        <div className="flex flex-wrap gap-2">
          {TONE_STARTERS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => onChange("tone", s.text)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                tone === s.text ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/40",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <Textarea value={tone} onChange={(e) => onChange("tone", e.target.value)} placeholder="Ex.: profissional, direto e educado" aria-label="Tom de voz" />
        {!tone.trim() && <p className="text-xs text-destructive">Obrigatório.</p>}
      </SectionCard>

      <SectionCard title="Tamanho das respostas">
        <div className="inline-flex rounded-full bg-muted p-1" role="radiogroup" aria-label="Tamanho das respostas">
          {[
            ["short", "Curtas"],
            ["medium", "Médias"],
            ["long", "Longas"],
          ].map(([v, l]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={length === v}
              onClick={() => onChange("responseLength", v)}
              className={cn("rounded-full px-5 py-1.5 text-sm", length === v ? "bg-card font-semibold shadow-sm" : "text-muted-foreground")}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Passo a passo sai sempre completo, em qualquer tamanho.</p>
      </SectionCard>

      <SectionCard title="Emojis" description="Deixam a mensagem mais calorosa e fácil de ler no WhatsApp. Em reclamação ou cobrança ele não usa.">
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Emojis">
          {EMOJI_OPTIONS.map((o) => {
            const selected = ((config.emojis as string) ?? "none") === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange("emojis", o.value)}
                className={cn(
                  "flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors",
                  selected ? "border-primary bg-primary/10" : "hover:border-primary/40",
                )}
              >
                <span className="text-sm font-semibold">{o.label}</span>
                <span className="whitespace-pre-line rounded-lg border bg-card px-2.5 py-1.5 text-xs leading-relaxed text-muted-foreground">{o.example}</span>
              </button>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title="Destaques em negrito" description="Negrito do WhatsApp para o cliente achar rápido o que importa na mensagem.">
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Destaques em negrito">
          {BOLD_OPTIONS.map((o) => {
            const selected = ((config.bold as string) ?? "auto") === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange("bold", o.value)}
                className={cn(
                  "flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors",
                  selected ? "border-primary bg-primary/10" : "hover:border-primary/40",
                )}
              >
                <span className="text-sm font-semibold">{o.label}</span>
                <span className="text-xs text-muted-foreground">{o.hint}</span>
                <span className="rounded-lg border bg-card px-2.5 py-1.5 text-xs leading-relaxed text-muted-foreground">
                  <WhatsAppBoldPreview text={o.example} />
                </span>
              </button>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard
        title="Regras que ele sempre segue"
        description="Valem em qualquer assunto. Uma regra por item, escrita como se orientasse alguém novo na equipe. As de cima pesam mais."
      >
        <TextListEditor
          values={(config.globalRules as string[]) ?? []}
          onChange={(v) => onChange("globalRules", v)}
          addLabel="Adicionar regra"
          itemLabel="Regra"
          placeholder="Ex.: Nunca peça senha nem número de cartão."
          emptyText="Nenhuma regra ainda."
        />
      </SectionCard>

      <AdvancedOptions count={1}>
        <SectionCard title="Estilo de resposta" description="Quanto ele varia a forma de dizer as coisas. O que ele sabe não muda.">
          <div className="inline-flex flex-wrap rounded-full bg-muted p-1" role="radiogroup" aria-label="Estilo de resposta">
            {BEHAVIOR_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={behavior === o.value}
                onClick={() => onChange("responseBehavior", o.value)}
                className={cn("rounded-full px-4 py-1.5 text-sm", behavior === o.value ? "bg-card font-semibold shadow-sm" : "text-muted-foreground")}
              >
                {o.label}
              </button>
            ))}
          </div>
        </SectionCard>
      </AdvancedOptions>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 3 — O que ele sabe
// ─────────────────────────────────────────────────────────────────────────────

const FIELD_MASK_OPTIONS = [
  { value: "none", label: "Inteiro" },
  { value: "partial", label: "Início e fim" },
  { value: "email", label: "E-mail" },
];

type DerivedPart = {
  kind: "field" | "text";
  entity?: "contact" | "deal";
  key?: string;
  take?: "all" | "first" | "last";
  count?: number;
  /** Legado: o mesmo que charset "digits". */
  digitsOnly?: boolean;
  charset?: "all" | "digits" | "letters";
  letterCase?: "keep" | "upper" | "lower" | "capitalize";
  /** Acentos do pedaço: manter ou tirar (É → E, ç → c). */
  accents?: "keep" | "strip";
  text?: string;
};
type DerivedField = { id: string; label: string; parts: DerivedPart[]; mask?: string };

/** Mesma regra do motor (lib/ai-v2/field-mask): caracteres → quantidade → acentos → maiúsculas. */
function derivedPartPreview(raw: string, part: DerivedPart): string {
  let text = raw.trim();
  const charset = part.charset ?? (part.digitsOnly ? "digits" : "all");
  if (charset === "digits") text = text.replace(/\D/g, "");
  else if (charset === "letters") text = text.replace(/[^\p{L}]/gu, "");
  const chars = [...text];
  const n = Math.max(0, Math.floor(part.count ?? 0));
  if (part.take === "first" && n > 0) text = chars.slice(0, n).join("");
  else if (part.take === "last" && n > 0) text = chars.slice(-n).join("");
  if (part.accents === "strip") text = text.normalize("NFD").replace(/\p{M}/gu, "");
  if (part.letterCase === "upper") return text.toLocaleUpperCase("pt-BR");
  if (part.letterCase === "lower") return text.toLocaleLowerCase("pt-BR");
  if (part.letterCase === "capitalize") return text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1).toLocaleLowerCase("pt-BR");
  return text;
}

const PART_CHARSET = [
  { value: "all", label: "caracteres" },
  { value: "digits", label: "dígitos" },
  { value: "letters", label: "letras" },
];
const PART_CASE = [
  { value: "keep", label: "como está" },
  { value: "capitalize", label: "Primeira maiúscula" },
  { value: "upper", label: "MAIÚSCULAS" },
  { value: "lower", label: "minúsculas" },
];
const PART_ACCENTS = [
  { value: "keep", label: "com acentos" },
  { value: "strip", label: "sem acentos (É → E)" },
];

/** Uma informação montada: nome, partes em frase e exemplo ao vivo. */
function DerivedFieldCard({
  field,
  fields,
  onPatch,
  onRemove,
}: {
  field: DerivedField;
  fields: Array<{ entity: "contact" | "deal"; key: string; label: string }>;
  onPatch: (p: Partial<DerivedField>) => void;
  onRemove: () => void;
}) {
  const [samples, setSamples] = React.useState<Record<string, string>>({});
  const patchPart = (k: number, p: Partial<DerivedPart>) => onPatch({ parts: field.parts.map((part, j) => (j === k ? { ...part, ...p } : part)) });
  const fieldId = (part: DerivedPart) => `${part.entity ?? "contact"}:${part.key ?? ""}`;
  const fieldName = (part: DerivedPart) => fields.find((f) => `${f.entity}:${f.key}` === fieldId(part))?.label ?? "campo";
  const used = [...new Map(field.parts.filter((p) => p.kind === "field" && p.key).map((p) => [fieldId(p), p])).values()];
  const missing = field.parts.findIndex((p) => p.kind === "field" && !p.key);
  const preview = (() => {
    if (field.parts.length === 0) return null;
    let out = "";
    for (const part of field.parts) {
      if (part.kind === "text") {
        out += part.text ?? "";
        continue;
      }
      const piece = part.key ? derivedPartPreview(samples[fieldId(part)] ?? "", part) : "";
      if (!piece) return null;
      out += piece;
    }
    return out;
  })();
  const selectCls = "h-9 w-auto min-w-[120px]";
  const d4 = useAgentFormD4();
  // Na D4 toda lista da frase tem nome para o leitor de tela.
  const said = (k: number, what: string) => (d4 ? `Parte ${k + 1}: ${what}` : undefined);

  return (
    <div className={d4 ? "d4-ag-sub" : "space-y-4 rounded-xl border border-border/70 p-4"}>
      <div className={d4 ? "d4-ag-der" : "flex flex-wrap items-end gap-3"}>
        <Field label="Nome da informação" className="min-w-[200px] flex-1">
          <Input value={field.label} placeholder="Ex.: Senha provisória" onChange={(e) => onPatch({ label: e.target.value })} />
        </Field>
        <Field label="Mostrar ao cliente">
          <Select value={field.mask ?? "none"} onValueChange={(v) => onPatch({ mask: v === "none" ? undefined : v })}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FIELD_MASK_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Button variant="ghost" size="icon" onClick={onRemove} aria-label={`Remover ${field.label || "informação"}`}>
          <IconTrash className="size-4" />
        </Button>
      </div>

      <div className={d4 ? "d4-ag-list" : "space-y-2"}>
        <p className={d4 ? "d4-ag-strong" : "text-[13px] font-medium"}>Montada com, nesta ordem:</p>
        {field.parts.map((part, k) => (
          <div key={k} className={d4 ? "d4-ag-part" : "flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg bg-slate-50 px-3 py-2 text-[13px] v2-dark:bg-muted/40"}>
            <span className={d4 ? "d4-ag-li-n" : "w-5 text-right text-xs text-muted-foreground"}>{k + 1}.</span>
            {part.kind === "text" ? (
              <>
                <span className="text-muted-foreground">o texto</span>
                <Input aria-label={said(k, "texto fixo")} className="h-9 w-[160px]" value={part.text ?? ""} placeholder="Ex.: @" onChange={(e) => patchPart(k, { text: e.target.value })} />
              </>
            ) : (
              <>
                <span className="text-muted-foreground">de</span>
                <Select
                  value={part.key ? fieldId(part) : ""}
                  onValueChange={(v) => {
                    const [entity, key] = v.split(":");
                    patchPart(k, { entity: entity as "contact" | "deal", key });
                  }}
                >
                  <SelectTrigger aria-label={said(k, "campo")} className={cn("h-9 w-[220px]", !part.key && "border-amber-400")}>
                    <SelectValue placeholder="Escolha o campo…" />
                  </SelectTrigger>
                  <SelectContent>
                    {fields.map((f) => (
                      <SelectItem key={`${f.entity}:${f.key}`} value={`${f.entity}:${f.key}`}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-muted-foreground">pegar</span>
                <Select value={part.take ?? "all"} onValueChange={(v) => patchPart(k, { take: v as DerivedPart["take"], ...(v !== "all" && !part.count ? { count: 3 } : {}) })}>
                  <SelectTrigger aria-label={said(k, "quais")} className={selectCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">todos os</SelectItem>
                    <SelectItem value="first">os primeiros</SelectItem>
                    <SelectItem value="last">os últimos</SelectItem>
                  </SelectContent>
                </Select>
                {part.take && part.take !== "all" && (
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    className="h-9 w-[70px]"
                    value={part.count ? String(part.count) : ""}
                    onChange={(e) => patchPart(k, { count: Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1))) })}
                    aria-label="Quantidade"
                  />
                )}
                <Select
                  value={part.charset ?? (part.digitsOnly ? "digits" : "all")}
                  onValueChange={(v) => patchPart(k, { charset: v as DerivedPart["charset"], digitsOnly: undefined })}
                >
                  <SelectTrigger aria-label={said(k, "letras ou números")} className={selectCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PART_CHARSET.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-muted-foreground">em</span>
                <Select value={part.letterCase ?? "keep"} onValueChange={(v) => patchPart(k, { letterCase: v as DerivedPart["letterCase"] })}>
                  <SelectTrigger aria-label={said(k, "maiúsculas")} className={cn(selectCls, "min-w-[160px]")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PART_CASE.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={part.accents ?? "keep"} onValueChange={(v) => patchPart(k, { accents: v as DerivedPart["accents"] })}>
                  <SelectTrigger className={cn(selectCls, "min-w-[150px]")} aria-label={said(k, "acentos") ?? "Acentos"}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PART_ACCENTS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="ml-auto"
              onClick={() => onPatch({ parts: field.parts.filter((_, j) => j !== k) })}
              aria-label={`Remover parte ${k + 1}`}
            >
              <IconX className="size-4" />
            </Button>
          </div>
        ))}
        <div className={d4 ? "d4-ag-row" : "flex flex-wrap gap-2"}>
          <Button variant="ghost" size="sm" onClick={() => onPatch({ parts: [...field.parts, { kind: "field", take: "all" }] })}>
            <IconPlus className="size-4" /> Campo
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onPatch({ parts: [...field.parts, { kind: "text", text: "" }] })}>
            <IconPlus className="size-4" /> Texto fixo
          </Button>
        </div>
        {missing >= 0 && (
          <p className={d4 ? "d4-ag-warn" : "text-xs text-amber-700 v2-dark:text-amber-400"}>Parte {missing + 1}: escolha o campo — sem ele a informação não é montada.</p>
        )}
      </div>

      {used.length > 0 && (
        <div className={d4 ? "d4-ag-blk" : "space-y-2 rounded-lg border border-dashed border-border px-3 py-3"}>
          <p className={d4 ? "d4-ag-strong" : "text-[13px] font-medium"}>Testar com valores de exemplo</p>
          <div className={d4 ? "d4-ag-pair" : "grid gap-2 sm:grid-cols-2"}>
            {used.map((part) => (
              <label key={fieldId(part)} className={d4 ? "d4-ag-field" : "space-y-1"}>
                <span className={d4 ? "d4-ag-label" : "block text-xs text-muted-foreground"}>{fieldName(part)}</span>
                <Input
                  className="h-9"
                  value={samples[fieldId(part)] ?? ""}
                  placeholder="Digite um valor de exemplo"
                  onChange={(e) => setSamples((cur) => ({ ...cur, [fieldId(part)]: e.target.value }))}
                />
              </label>
            ))}
          </div>
          <p className={d4 ? undefined : "text-[13px]"} aria-live={d4 ? "polite" : undefined}>
            <span className="text-muted-foreground">{field.label || "Resultado"}: </span>
            {preview ? (
              <b className="font-mono">{preview}</b>
            ) : (
              <span className="text-muted-foreground">
                {missing >= 0 ? `escolha o campo da parte ${missing + 1}` : "preencha os exemplos para ver o resultado"}
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

/** "O que ele sabe › Dados do cliente › Informações montadas". */
function DerivedFieldsEditor({
  config,
  onChange,
  fields,
}: {
  config: Record<string, unknown>;
  onChange: (path: string, value: unknown) => void;
  fields: Array<{ entity: "contact" | "deal"; key: string; label: string }>;
}) {
  const d4 = useAgentFormD4();
  const list = (getPath(config, "derivedFields", []) as DerivedField[] | undefined) ?? [];
  const save = (next: DerivedField[]) => onChange("derivedFields", next);
  return (
    <SectionCard
      title="Informações montadas"
      description="Algo que o agente pode dizer ao cliente montado com pedaços de campos do cadastro e textos fixos. O motor monta o valor; em mensagens use @Nome da informação. Se algum campo usado estiver vazio, a informação não é dita."
    >
      <div className={d4 ? "d4-ag-list" : "space-y-4"}>
        {d4 && list.length === 0 && <p className="d4-ag-hint">Nenhuma informação montada.</p>}
        {list.map((d, i) => (
          <DerivedFieldCard
            key={d.id}
            field={d}
            fields={fields}
            onPatch={(p) => save(list.map((x, j) => (j === i ? { ...x, ...p } : x)))}
            onRemove={() => save(list.filter((_, j) => j !== i))}
          />
        ))}
        <Button variant="outline" onClick={() => save([...list, { id: `d_${Date.now().toString(36)}`, label: "", parts: [{ kind: "field", take: "all" }] }])}>
          <IconPlus className="size-4" /> Adicionar informação
        </Button>
        <p className={d4 ? "d4-ag-hint" : "text-xs text-muted-foreground"}>
          Campos disponíveis: nome, telefone e e-mail do contato e os campos adicionados {d4 ? "na tabela" : "nas tabelas"} acima.
        </p>
      </div>
    </SectionCard>
  );
}

function StepContext({
  config,
  catalogs,
  onChange,
}: {
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const d4 = useAgentFormD4();
  const steps = useStepsClass();
  const contactFields = (getPath(config, "contextFields.contact", []) as Array<{ key: string; label?: string; permissions: string[] }>) ?? [];
  const dealFields = (getPath(config, "contextFields.deal", []) as Array<{ key: string; label?: string; permissions: string[] }>) ?? [];

  const builtinLabels: Record<string, string> = {
    name: "Nome",
    phone: "Telefone",
    email: "E-mail",
    stage: "Etapa",
    status: "Status",
    value: "Valor",
    lostReason: "Motivo da perda",
  };

  function fieldLabel(key: string, catalogFields: Array<{ id: string; name: string }>) {
    const fromCatalog = catalogFields.find((f) => f.id === key)?.name;
    return fromCatalog ?? builtinLabels[key] ?? key;
  }

  const EXAMPLE_VALUES: Record<string, string> = {
    name: "Ex.: João Silva",
    phone: "Ex.: (11) 98888-7777",
    email: "Ex.: joao@empresa.com",
    stage: "Ex.: Negociação",
    status: "Ex.: Aberto",
    value: "Ex.: R$ 1.200,00",
    lostReason: "Ex.: Prazo de entrega",
  };

  function exampleValue(key: string, label: string): string {
    if (EXAMPLE_VALUES[key]) return EXAMPLE_VALUES[key];
    const lower = label.toLowerCase();
    if (lower.includes("data")) return "Ex.: 12/03/2026";
    if (lower.includes("telefone") || lower.includes("celular")) return "Ex.: (11) 98888-7777";
    if (lower.includes("e-mail") || lower.includes("email")) return "Ex.: joao@empresa.com";
    if (lower.includes("valor") || lower.includes("preço") || lower.includes("preco")) return "Ex.: R$ 1.200,00";
    return "Ex.: valor de exemplo deste campo";
  }

  function HeaderCell({ label, tooltip }: { label: string; tooltip: string }) {
    return (
      <div className="flex items-center justify-center gap-0.5 text-center">
        <span>{label}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <IconInfoCircle className="size-3 cursor-help text-muted-foreground" />
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs">
            <p className="text-xs leading-relaxed">{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  /** Campos ainda livres e o que dá para fazer com os escolhidos (contato ou negócio). */
  function fieldActions(
    catalogFields: Array<{ id: string; name: string }>,
    stored: Array<{ key: string; label?: string; permissions: string[]; mask?: string }>,
    entity: string,
    other: { fields: Array<{ id: string; name: string }> },
  ) {
    // Campo de mesmo nome na outra tabela: o valor pode estar lá (contato × negócio).
    const norm = (t: string) => t.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const twinOf = (label: string) => other.fields.find((f) => norm(f.name) === norm(label));
    const usedKeys = new Set(stored.map((s) => s.key));
    const available = catalogFields.filter((f) => !usedKeys.has(f.id));
    const builtins = {
      contact: ["name", "phone", "email"],
      deal: ["stage", "status", "value", "lostReason"],
    }[entity] ?? [];
    const builtinOptions = builtins
      .filter((key) => !usedKeys.has(key))
      .map((key) => ({ id: key, name: builtinLabels[key] ?? key }));
    const options = [...builtinOptions, ...available].sort((a, b) => a.name.localeCompare(b.name));

    const add = (key: string) => {
      onChange(`contextFields.${entity}`, [
        ...stored,
        // Entra já usável: sem permissão nenhuma o campo ficava inútil até marcar.
        { key, label: fieldLabel(key, catalogFields), permissions: ["read"] },
      ]);
    };

    const remove = (key: string) => {
      onChange(
        `contextFields.${entity}`,
        stored.filter((s) => s.key !== key),
      );
    };

    const toggle = (key: string, perm: string) => {
      const list = stored.map((s) => ({ ...s }));
      const item = list.find((s) => s.key === key);
      if (!item) return;
      const perms = new Set(item.permissions);
      if (perms.has(perm)) perms.delete(perm);
      else perms.add(perm);
      item.permissions = Array.from(perms);
      onChange(`contextFields.${entity}`, list);
    };

    const setMask = (key: string, mask: string) =>
      onChange(
        `contextFields.${entity}`,
        stored.map((s) => (s.key === key ? { ...s, mask: mask === "none" ? undefined : mask } : s)),
      );

    return { twinOf, options, add, remove, toggle, setMask };
  }

  function renderFieldTable(
    title: string,
    catalogFields: Array<{ id: string; name: string }>,
    stored: Array<{ key: string; label?: string; permissions: string[]; mask?: string }>,
    entity: string,
    other: { fields: Array<{ id: string; name: string }>; title: string },
  ) {
    const { twinOf, options, add, remove, toggle, setMask } = fieldActions(catalogFields, stored, entity, other);
    return (
      <SectionCard title={title} description="Dados do cadastro que ele usa. Marque o que ele pode fazer com cada um.">
        <div className="overflow-x-auto">
          <div className="min-w-[360px] rounded-lg border">
            <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_40px_40px_40px_140px_40px] sm:items-center sm:gap-2 border-b bg-muted/40 px-3 py-2 text-xs font-semibold text-muted-foreground">
              <span>Campo</span>
              <HeaderCell label="Usar" tooltip="Usa o dado para entender a situação, sem repetir ao cliente." />
              <HeaderCell label="Dizer" tooltip="Pode dizer o dado ao cliente na conversa." />
              <HeaderCell label="Gravar" tooltip="Pode atualizar o dado ao encerrar a conversa." />
              <HeaderCell label="Mostrar" tooltip="Como o valor aparece: inteiro ou mascarado (ex.: 218.xxx.xxx-21). Vale para o que ele diz, a confirmação e as mensagens; o modelo só recebe o valor mascarado." />
              <span className="sr-only">Remover</span>
            </div>
            {stored.map((s) => {
              const label = fieldLabel(s.key, catalogFields);
              const permLabel: Record<string, string> = { read: "Usar", cite: "Dizer", write: "Gravar" };
              return (
                <div
                  key={s.key}
                  className="flex flex-col gap-2 border-b px-3 py-3 last:border-0 sm:grid sm:grid-cols-[minmax(0,1fr)_40px_40px_40px_140px_40px] sm:items-center sm:gap-2 sm:py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">{exampleValue(s.key, label)}</p>
                    {twinOf(label) && (
                      <p className="mt-0.5 text-xs text-amber-700 v2-dark:text-amber-400">
                        Também existe “{twinOf(label)!.name}” em {other.title}. Se o valor está preenchido lá, adicione nessa tabela.
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:contents">
                    {["read", "cite", "write"].map((p) => (
                      <label key={p} className="flex items-center gap-1.5 sm:contents">
                        <span className="text-sm text-muted-foreground sm:hidden">{permLabel[p]}</span>
                        <input
                          type="checkbox"
                          checked={s.permissions.includes(p)}
                          onChange={() => toggle(s.key, p)}
                          className="size-4 accent-primary sm:mx-auto"
                          aria-label={`${permLabel[p]} ${label}`}
                        />
                      </label>
                    ))}
                    <Select value={s.mask ?? "none"} onValueChange={(v) => setMask(s.key, v)}>
                      <SelectTrigger className="h-8 w-[140px] text-xs" aria-label={`Como mostrar ${label}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FIELD_MASK_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button variant="ghost" size="icon" onClick={() => remove(s.key)} aria-label={`Remover ${label}`}>
                      <IconTrash className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
            {stored.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">Nenhum campo selecionado.</p>}
            {options.length > 0 && (
              <div className="flex items-center gap-2 border-t px-3 py-2">
                <Select value="" onValueChange={(v) => v && add(v)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Adicionar campo do cadastro…" />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </div>
      </SectionCard>
    );
  }

  const variables = (config.variables as Array<{ key: string; value: string }>) ?? [];

  const fieldGroup = (
    entity: "contact" | "deal",
    stored: Array<{ key: string; label?: string; permissions: string[]; mask?: string }>,
  ) => {
    const [own, other] = entity === "contact" ? [catalogs.contactCustomFields, catalogs.dealCustomFields] : [catalogs.dealCustomFields, catalogs.contactCustomFields];
    const { twinOf, ...actions } = fieldActions(own, stored, entity, { fields: other });
    const rows = stored.map((s) => {
      const label = fieldLabel(s.key, own);
      const twin = twinOf(label);
      const where = entity === "contact" ? "negócio" : "contato";
      return {
        key: s.key,
        label,
        example: exampleValue(s.key, label),
        permissions: s.permissions,
        mask: s.mask,
        warning: twin ? `Também existe “${twin.name}” nos dados do ${where}. Se o valor está preenchido lá, adicione o de lá.` : undefined,
      };
    });
    return entity === "contact"
      ? { entity, prefix: "Contato", title: "Dados do contato", rows, ...actions }
      : { entity, prefix: "Negócio", title: "Dados do negócio", rows, ...actions };
  };
  const dealChoice = (
    <Select value={(config.dealSelection as string) ?? "latest"} onValueChange={(v) => onChange("dealSelection", v)}>
      <SelectTrigger><SelectValue placeholder="Escolha…" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="latest">Usar o mais recente</SelectItem>
        <SelectItem value="ask">Perguntar ao cliente qual</SelectItem>
      </SelectContent>
    </Select>
  );

  return (
    <div className={steps}>
      {d4 ? (
        <CardD4 title="Dados do cliente" description="Dados do cadastro que ele usa. Marque o que ele pode fazer com cada um.">
          <ContextFieldsD4 groups={[fieldGroup("contact", contactFields), fieldGroup("deal", dealFields)]} masks={FIELD_MASK_OPTIONS} />
          <AdvancedOptions count={2}>
            <FieldD4 label="Se o cliente tiver mais de um negócio aberto · Qual negócio ele usa">{dealChoice}</FieldD4>
            <label className="d4-ag-swrow">
              <Switch checked={config.includeLostDeals === true} onCheckedChange={(v) => onChange("includeLostDeals", v)} aria-label="Usar o negócio perdido" />
              <span>
                Se o cliente só tiver negócio perdido: usar o negócio perdido
                <span className="text-xs text-muted-foreground">
                  Desligado, o agente trata esse cliente como sem negócio. Ligado, ele usa o negócio perdido mais recente e enxerga a etapa, o motivo da
                  perda e os demais dados liberados acima. Um negócio em andamento sempre tem prioridade.
                </span>
              </span>
            </label>
          </AdvancedOptions>
        </CardD4>
      ) : (
        <>
          {renderFieldTable("Dados do contato", catalogs.contactCustomFields, contactFields, "contact", { fields: catalogs.dealCustomFields, title: "Dados do negócio" })}
          {renderFieldTable("Dados do negócio", catalogs.dealCustomFields, dealFields, "deal", { fields: catalogs.contactCustomFields, title: "Dados do contato" })}
        </>
      )}
      <DerivedFieldsEditor
        config={config}
        onChange={onChange}
        fields={[
          // Nome, telefone e e-mail do contato sempre chegam ao motor.
          ...["name", "phone", "email"]
            .filter((key) => !contactFields.some((f) => f.key === key))
            .map((key) => ({ entity: "contact" as const, key, label: `Contato · ${builtinLabels[key] ?? key}` })),
          ...contactFields.map((f) => ({ entity: "contact" as const, key: f.key, label: `Contato · ${fieldLabel(f.key, catalogs.contactCustomFields)}` })),
          ...dealFields.map((f) => ({ entity: "deal" as const, key: f.key, label: `Negócio · ${fieldLabel(f.key, catalogs.dealCustomFields)}` })),
        ]}
      />

      {!d4 && (
      <AdvancedOptions count={2}>
      <SectionCard title="Se o cliente tiver mais de um negócio aberto">
        <Field label="Qual negócio ele usa">{dealChoice}</Field>
      </SectionCard>
      <SectionCard
        title="Se o cliente só tiver negócio perdido"
        description="Desligado, o agente trata esse cliente como sem negócio. Ligado, ele usa o negócio perdido mais recente e enxerga a etapa, o motivo da perda e os demais dados liberados acima. Um negócio em andamento sempre tem prioridade."
      >
        <div className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3">
          <p className="text-sm font-medium">Usar o negócio perdido</p>
          <Switch
            checked={config.includeLostDeals === true}
            onCheckedChange={(v) => onChange("includeLostDeals", v)}
            id="include-lost-deals"
            aria-label="Usar o negócio perdido"
          />
        </div>
      </SectionCard>
      </AdvancedOptions>
      )}

      <SectionCard title="Informações da empresa" description="Escreva @ e o nome da informação nas mensagens (ex.: @NomeDaEmpresa) e o agente troca pelo valor. Ele também usa essas informações para responder.">
        <div className={d4 ? "d4-ag-list" : "space-y-2"}>
          {variables.map((v, i) => (
            <div key={i} className={d4 ? "d4-ag-var" : "flex gap-2"}>
              <Input
                placeholder="Nome (ex.: NomeDaEmpresa)"
                aria-label={d4 ? `Nome da informação ${i + 1}` : undefined}
                value={v.key}
                onChange={(e) => {
                  const next = variables.slice();
                  next[i] = { ...next[i], key: e.target.value };
                  onChange("variables", next);
                }}
              />
              <Input
                placeholder="Valor"
                aria-label={d4 ? `Valor de ${v.key || `informação ${i + 1}`}` : undefined}
                value={v.value}
                onChange={(e) => {
                  const next = variables.slice();
                  next[i] = { ...next[i], value: e.target.value };
                  onChange("variables", next);
                }}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={d4 ? `Remover ${v.key || `informação ${i + 1}`}` : undefined}
                onClick={() => onChange("variables", variables.filter((_, j) => j !== i))}
              >
                <IconTrash className="size-4" />
              </Button>
            </div>
          ))}
          <Button variant="ghost" onClick={() => onChange("variables", [...variables, { key: "", value: "" }])}>
            <IconPlus className="size-4" /> Adicionar informação
          </Button>
        </div>
      </SectionCard>

    </div>
  );
}

/** Política de mídia: fica em "Começo e fim da conversa". */
function StepMedia({ config, onChange }: { config: Record<string, unknown>; onChange: (path: string, value: unknown) => void }) {
  const d4 = useAgentFormD4();
  return (
      <SectionCard
        title="Se o cliente mandar áudio, imagem ou arquivo"
        description="Áudio, imagem e documento podem virar texto para ele seguir o atendimento. Se não der para entender, ele avisa e pede para o cliente escrever."
      >
        {(["audio", "image", "document"] as const).map((kind) => {
          const options = MEDIA_ACTION_OPTIONS[kind];
          const current = getPath(config, `media.${kind}.action`, "handoff") as string;
          // Valor antigo que não vale para este tipo (ex.: "transcrever" documento).
          const value = options.some((o) => o.value === current) ? current : "handoff";
          const understands = value === "transcribe" || value === "describe";
          return (
            <div key={kind} className={d4 ? "d4-ag-sub" : "grid gap-3 rounded-xl border p-3 md:grid-cols-2"}>
              <Field label={MEDIA_KIND_LABEL[kind]} hint={MEDIA_KIND_HINT[kind]}>
                <Select value={value} onValueChange={(v) => onChange(`media.${kind}.action`, v)}>
                  <SelectTrigger><SelectValue placeholder="Escolha…" /></SelectTrigger>
                  <SelectContent>
                    {options.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {understands && (
                <Field label="Se não conseguir entender" hint="Vazio usa uma mensagem padrão pedindo para escrever.">
                  <Input
                    value={(getPath(config, `media.${kind}.notUnderstoodMessage`, "") as string)}
                    onChange={(e) => onChange(`media.${kind}.notUnderstoodMessage`, e.target.value)}
                    placeholder="Não consegui entender. Pode me escrever o que precisa?"
                  />
                </Field>
              )}
              {value === "ask_text" && (
                <Field label="Mensagem pedindo para escrever" hint="Vazio usa uma mensagem padrão.">
                  <Input
                    value={(getPath(config, `media.${kind}.askTextMessage`, "") as string)}
                    onChange={(e) => onChange(`media.${kind}.askTextMessage`, e.target.value)}
                    placeholder="Não consigo ouvir áudios por aqui. Pode me escrever?"
                  />
                </Field>
              )}
              {value === "handoff" && (
                <Field label="Mensagem ao passar para a equipe" hint="Vazio usa a mensagem de transferência do agente.">
                  <Input
                    value={(getPath(config, `media.${kind}.handoffMessage`, "") as string)}
                    onChange={(e) => onChange(`media.${kind}.handoffMessage`, e.target.value)}
                  />
                </Field>
              )}
            </div>
          );
        })}
        <div className={d4 ? "d4-ag-swrow" : "flex items-start gap-3 pt-1"}>
          <Switch
            checked={!!getPath(config, "media.confirmUnderstanding", true)}
            onCheckedChange={(v) => onChange("media.confirmUnderstanding", v)}
            id="confirmMedia"
          />
          <div className="space-y-0.5">
            <Label htmlFor="confirmMedia">Confirmar o entendimento quando o pedido estiver ambíguo</Label>
            <p className="text-xs text-muted-foreground">
              “Entendi que você quer cancelar, é isso?” Evita agir em cima de uma transcrição errada. Pedido claro é
              respondido direto.
            </p>
          </div>
        </div>
      </SectionCard>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 4 — Materiais
// ─────────────────────────────────────────────────────────────────────────────

function StepMaterials({
  agentId,
  config,
  onChange,
}: {
  agentId: string;
  config: Record<string, unknown>;
  onChange: (path: string, value: unknown) => void;
}) {
  // O `dialog` precisa ser renderizado: sem ele a confirmação abria invisível
  // e o clique na lixeira não fazia nada.
  const d4 = useAgentFormD4();
  const steps = useStepsClass();
  const { confirm: confirmDelete, dialog: confirmDeleteDialog } = useConfirm();
  const docsQuery = useQuery({
    queryKey: ["ai-agents", agentId, "knowledge"],
    queryFn: () => fetchKnowledgeDocs(agentId),
    refetchInterval: (query) => {
      const items = (query.state.data?.items ?? []) as KnowledgeDoc[];
      const processing = items.some((d) => d.status === "PENDING" || d.status === "INDEXING");
      return processing ? 3000 : false;
    },
  });

  const [file, setFile] = React.useState<File | null>(null);
  const [pasteTitle, setPasteTitle] = React.useState("");
  const [pasteContent, setPasteContent] = React.useState("");
  // Na D4 enviar arquivo e colar texto abrem em janela.
  const [adding, setAdding] = React.useState<"file" | "text" | null>(null);
  const replaceDoc = React.useRef<KnowledgeDoc | null>(null);

  // Material novo entra direto nos permitidos: antes ficava na lista sem o
  // agente consultar até alguém marcá-lo, salvar e publicar.
  const [addedNotice, setAddedNotice] = React.useState<string | null>(null);
  const allowNewDoc = (doc: KnowledgeDoc) => {
    const current = (config.allowedKnowledgeDocIds as string[]) ?? [];
    if (!current.includes(doc.id)) onChange("allowedKnowledgeDocIds", [...current, doc.id]);
    setAddedNotice(doc.title);
  };

  const uploadMutation = useMutation({
    mutationFn: (f: File) => uploadKnowledgeDoc(agentId, f),
    onSuccess: (doc) => {
      setFile(null);
      setAdding(null);
      allowNewDoc(doc);
      docsQuery.refetch();
    },
  });

  const pasteMutation = useMutation({
    mutationFn: () => pasteKnowledgeDoc(agentId, { title: pasteTitle, content: pasteContent }),
    onSuccess: (doc) => {
      setPasteTitle("");
      setPasteContent("");
      setAdding(null);
      allowNewDoc(doc);
      docsQuery.refetch();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (docId: string) => deleteKnowledgeDoc(agentId, docId),
    onSuccess: (_r, docId) => {
      // Tira o removido dos permitidos: não sobra id de documento que não existe.
      const current = (config.allowedKnowledgeDocIds as string[]) ?? [];
      if (current.includes(docId)) onChange("allowedKnowledgeDocIds", current.filter((x) => x !== docId));
      docsQuery.refetch();
    },
  });

  const retryMutation = useMutation({
    mutationFn: (docId: string) => retryKnowledgeDoc(agentId, docId),
    onSuccess: () => docsQuery.refetch(),
  });

  const [editingDoc, setEditingDoc] = React.useState<KnowledgeDoc | null>(null);
  const [editTitle, setEditTitle] = React.useState("");
  const [editContent, setEditContent] = React.useState("");
  const [editLoading, setEditLoading] = React.useState(false);
  const [editError, setEditError] = React.useState<string | null>(null);
  const importInputRef = React.useRef<HTMLInputElement>(null);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateKnowledgeDoc(agentId, editingDoc!.id, {
        title: editTitle.trim(),
        content: editContent,
      }),
    onSuccess: () => {
      setEditingDoc(null);
      setEditTitle("");
      setEditContent("");
      setEditError(null);
      docsQuery.refetch();
    },
    onError: (err) => setEditError(err instanceof Error ? err.message : "Erro ao salvar."),
  });

  async function openEdit(doc: KnowledgeDoc) {
    setEditingDoc(doc);
    setEditTitle(doc.title);
    setEditContent("");
    setEditError(null);
    setEditLoading(true);
    try {
      const full = await getKnowledgeDoc(agentId, doc.id);
      setEditTitle(full.title);
      setEditContent(typeof full.content === "string" ? full.content : "");
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Erro ao carregar conteúdo.");
    } finally {
      setEditLoading(false);
    }
  }

  function closeEdit() {
    setEditingDoc(null);
    setEditTitle("");
    setEditContent("");
    setEditError(null);
    updateMutation.reset();
  }

  async function exportDoc(doc: KnowledgeDoc) {
    try {
      const full = await getKnowledgeDoc(agentId, doc.id);
      const text = typeof full.content === "string" ? full.content : "";
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${doc.title.replace(/[^\w\s-]/g, "").trim() || "material"}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      setEditError("Erro ao exportar conteúdo.");
    }
  }

  function onImportFileSelected(file: File | undefined) {
    if (!file) return;
    const textTypes = ["text/plain", "text/markdown", "text/csv", "text/tab-separated-values"];
    if (!textTypes.includes(file.type) && !/\.(txt|md|csv|tsv)$/i.test(file.name)) {
      setEditError("Importação de conteúdo só suporta .txt, .md, .csv ou .tsv no momento.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setEditContent(typeof reader.result === "string" ? reader.result : "");
      setEditError(null);
    };
    reader.onerror = () => setEditError("Erro ao ler arquivo.");
    reader.readAsText(file);
  }

  const [testQuery, setTestQuery] = React.useState("");
  const [testSearchResult, setTestSearchResult] = React.useState<{
    query: string;
    chunks: Array<{ docId: string; docTitle: string; content: string; distance: number }>;
  } | null>(null);
  const testSearchMutation = useMutation({
    mutationFn: () => testKnowledgeSearch(agentId, testQuery),
    onSuccess: (data) => setTestSearchResult(data),
  });

  const allowedIds = (config.allowedKnowledgeDocIds as string[]) ?? [];
  const items = docsQuery.data?.items ?? [];
  // Liberado no agente ou em algum assunto: é o que o motor consulta.
  const themeDocIds = new Set(
    ((config.themes as Array<Record<string, unknown>>) ?? []).flatMap((t) => [
      ...(((t.allowedKnowledgeDocIds as string[]) ?? []).map(String)),
      ...(((t.knowledgeDocIds as string[]) ?? []).map(String)),
    ]),
  );
  const isReleased = (id: string) => allowedIds.includes(id) || themeDocIds.has(id);

  const statusLabel: Record<KnowledgeDoc["status"], string> = {
    PENDING: "Processando",
    INDEXING: "Indexando",
    READY: "Pronto",
    FAILED: "Falhou",
  };

  const statusVariant: Record<KnowledgeDoc["status"], "default" | "secondary" | "destructive" | "outline"> = {
    PENDING: "secondary",
    INDEXING: "secondary",
    READY: "default",
    FAILED: "destructive",
  };

  async function handleDelete(doc: KnowledgeDoc) {
    const ok = await confirmDelete({
      title: d4 ? "Remover material?" : "Remover material",
      description: d4
        ? `“${doc.title}” sai da base e de todos os agentes e assuntos que o usam. Esta ação não pode ser desfeita.`
        : `Remover "${doc.title}"? O agente não poderá mais consultar este documento.`,
      confirmLabel: d4 ? "Remover material" : "Remover",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(doc.id);
  }

  if (d4) {
    const withDoc = (run: (doc: KnowledgeDoc) => void) => (id: string) => {
      const doc = items.find((d) => d.id === id);
      if (doc) run(doc);
    };
    return (
      <div className={steps}>
        {confirmDeleteDialog}
        <CardD4
          title="Materiais"
          description="Ligue os que ele pode consultar. Os que estão sendo processados atualizam sozinhos."
          action={
            <>
              <Button onClick={() => setAdding("file")}>
                <IconUpload aria-hidden />
                <span>Adicionar arquivo</span>
              </Button>
              <Button onClick={() => setAdding("text")}>
                <IconFile aria-hidden />
                <span>Adicionar texto</span>
              </Button>
            </>
          }
        >
          <p className="d4-ag-hint d4-ag-lead">
            <strong>Materiais permitidos:</strong> documentos que o agente pode citar em qualquer assunto. Assuntos também podem ter sua própria lista.
          </p>
          {deleteMutation.isError && (
            <p className="d4-ag-err" role="alert">
              Não foi possível remover: {(deleteMutation.error as Error)?.message ?? "erro desconhecido"}
            </p>
          )}
          {addedNotice && (
            <div className="d4-callout d4-ag-callout" role="status">
              <IconAlertCircle aria-hidden />
              <p className="d4-callout-text">
                “{addedNotice}” foi incluído nos materiais permitidos. Para o agente usar no atendimento, <strong>publique</strong>. No teste do agente, ele
                já vale depois de salvar.
              </p>
              <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setAddedNotice(null)}>
                Ok
              </button>
            </div>
          )}
          {docsQuery.isLoading ? (
            <D4ListSkeleton rows={3} label="Carregando materiais…" />
          ) : docsQuery.isError ? (
            <div className="d4-ag-row" role="alert">
              <p className="d4-ag-err">Não foi possível carregar os materiais.</p>
              <Button onClick={() => docsQuery.refetch()}>Tentar de novo</Button>
            </div>
          ) : (
            <MaterialRowsD4
              rows={items.map((d) => ({
                id: d.id,
                title: d.title,
                meta: `${formatFileSize(d.sizeBytes).replace(".", ",")} · enviado em ${formatDate(d.createdAt)}`,
                status: d.status,
                chunks: d.chunkCount ?? 0,
                error: d.errorMessage,
                allowed: allowedIds.includes(d.id),
                released: isReleased(d.id),
                busy:
                  retryMutation.isPending && retryMutation.variables === d.id
                    ? "retry"
                    : deleteMutation.isPending && deleteMutation.variables === d.id
                      ? "remove"
                      : undefined,
              }))}
              onAllow={(id, on) => onChange("allowedKnowledgeDocIds", on ? [...allowedIds, id] : allowedIds.filter((x) => x !== id))}
              onRetry={(id) => retryMutation.mutate(id)}
              onEdit={withDoc(openEdit)}
              onDownload={withDoc(exportDoc)}
              onReplace={(id) => {
                replaceDoc.current = items.find((d) => d.id === id) ?? null;
                if (replaceDoc.current) importInputRef.current?.click();
              }}
              onRemove={withDoc(handleDelete)}
            />
          )}
          <input
            type="file"
            ref={importInputRef}
            hidden
            accept=".txt,.md,.csv,.tsv"
            aria-label="Trocar o conteúdo por um arquivo"
            onChange={(e) => {
              const doc = replaceDoc.current;
              const picked = e.target.files?.[0];
              if (doc && picked) {
                setEditingDoc(doc);
                setEditTitle(doc.title);
                setEditContent("");
                setEditError(null);
                onImportFileSelected(picked);
              }
              e.target.value = "";
            }}
          />
        </CardD4>

        <CardD4 title="O que ele acharia" description="Escreva uma pergunta de cliente para ver quais trechos ele encontraria nos materiais.">
          <AskD4
            label="Pergunta de cliente"
            placeholder="Ex.: qual o prazo de emissão do documento X?"
            value={testQuery}
            onChange={setTestQuery}
            onAsk={() => testSearchMutation.mutate()}
            pending={testSearchMutation.isPending}
            button="Buscar"
          />
          {testSearchMutation.error && (
            <p className="d4-ag-err" role="alert">
              {(testSearchMutation.error as Error)?.message ?? "Erro ao testar busca."}
            </p>
          )}
          {testSearchResult && (
            <div className="d4-ag-list" role="status">
              {testSearchResult.chunks.length === 0 ? (
                <p className="d4-ag-hint">Nenhum trecho encontrado para esta pergunta.</p>
              ) : (
                <ol className="d4-ag-hits">
                  {testSearchResult.chunks.map((chunk, i) => (
                    <li key={i}>
                      <p className="d4-ag-strong">
                        {chunk.docTitle}{" "}
                        <span className="d4-ag-hint">{Math.max(0, Math.min(100, Math.round((1 - chunk.distance) * 100)))}% parecido</span>
                      </p>
                      <p>
                        {chunk.content.slice(0, 300)}
                        {chunk.content.length > 300 ? "…" : ""}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </CardD4>

        <AdvancedOptions count={1}>
          <CardD4 title="Trechos que ele lê" description="Quais trechos dos materiais encontrados na busca vão para o agente responder.">
            <RadioCardsD4
              label="Trechos que ele lê"
              value={(getPath(config, "knowledgeSearch.preset", "all") as string) || "all"}
              options={KNOWLEDGE_SEARCH_PRESETS}
              onChange={(v) => onChange("knowledgeSearch", { preset: v })}
            />
          </CardD4>
        </AdvancedOptions>

        <AddFileDialogD4
          open={adding === "file"}
          onClose={() => {
            setAdding(null);
            setFile(null);
            uploadMutation.reset();
          }}
          pending={uploadMutation.isPending}
          error={uploadMutation.error ? ((uploadMutation.error as Error).message ?? "Erro ao enviar material.") : null}
          file={file}
          onFile={setFile}
          onAdd={() => file && uploadMutation.mutate(file)}
        />
        <AddTextDialogD4
          open={adding === "text"}
          onClose={() => {
            setAdding(null);
            pasteMutation.reset();
          }}
          pending={pasteMutation.isPending}
          error={pasteMutation.error ? ((pasteMutation.error as Error).message ?? "Erro ao salvar material.") : null}
          title={pasteTitle}
          content={pasteContent}
          onTitle={setPasteTitle}
          onContent={setPasteContent}
          onAdd={() => pasteMutation.mutate()}
        />
        <EditMaterialDialogD4
          open={!!editingDoc}
          onClose={closeEdit}
          pending={updateMutation.isPending}
          error={editError}
          agentId={agentId}
          docId={editingDoc?.id ?? null}
          docTitle={editingDoc?.title ?? ""}
          loading={editLoading}
          title={editTitle}
          content={editContent}
          onTitle={setEditTitle}
          onContent={setEditContent}
          onSave={() => updateMutation.mutate()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {confirmDeleteDialog}
      <SectionCard title="Materiais" description="Ligue os que ele pode consultar. Os que estão sendo processados atualizam sozinhos.">
        {docsQuery.isLoading ? (
          <Skeleton className="h-32" />
        ) : (
          <>
            {deleteMutation.isError && (
              <p className="mb-3 text-sm text-destructive">
                Não foi possível remover: {(deleteMutation.error as Error)?.message ?? "erro desconhecido"}
              </p>
            )}
            {addedNotice && (
              <div className="mb-3 flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
                <IconAlertCircle className="mt-0.5 size-4 shrink-0 text-primary" />
                <p className="flex-1">
                  “{addedNotice}” foi incluído nos materiais permitidos. Para o agente usar no atendimento,{" "}
                  <span className="font-medium">salve o rascunho e publique</span>. No teste do agente, ele já vale
                  depois de salvar.
                </p>
                <Button size="sm" variant="ghost" className="h-7" onClick={() => setAddedNotice(null)}>
                  Ok
                </Button>
              </div>
            )}
            <MultiSelectPopover
              label="Materiais permitidos"
              tooltip="Documentos que o agente pode citar em qualquer assunto. Assuntos também podem ter sua própria lista."
              options={items.map((d) => ({ value: d.id, label: d.title }))}
              selected={allowedIds}
              onChange={(v) => onChange("allowedKnowledgeDocIds", v)}
              emptyLabel="Nenhum material enviado"
            />
            <div className="mt-4 space-y-2">
              {items.map((d) => (
                <div key={d.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <IconFile className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{d.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(d.sizeBytes)} · {formatDate(d.createdAt)} · {d.chunkCount ?? 0} trechos
                      </p>
                      {d.status === "FAILED" && d.errorMessage && (
                        <p className="mt-1 text-xs text-destructive">{d.errorMessage}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isReleased(d.id) && (
                      <Badge variant="outline" className="border-border bg-muted text-muted-foreground" title="Não está nos materiais permitidos nem em nenhum assunto: o agente não consulta.">
                        não usado
                      </Badge>
                    )}
                    {d.status !== "READY" && <Badge variant={statusVariant[d.status]}>{statusLabel[d.status]}</Badge>}
                    {d.status === "FAILED" && (
                      <QuietIconButton
                        label={`Tentar processar ${d.title} de novo`}
                        disabled={retryMutation.isPending && retryMutation.variables === d.id}
                        onClick={() => retryMutation.mutate(d.id)}
                      >
                        <IconRefresh />
                      </QuietIconButton>
                    )}
                    <QuietIconButton label={`Editar ${d.title}`} onClick={() => openEdit(d)}>
                      <IconPencil />
                    </QuietIconButton>
                    <QuietIconButton label={`Baixar ${d.title}`} onClick={() => exportDoc(d)}>
                      <IconDownload />
                    </QuietIconButton>
                    <QuietIconButton
                      label={`Trocar o conteúdo de ${d.title} por um arquivo`}
                      onClick={() => {
                        setEditingDoc(d);
                        setEditTitle(d.title);
                        setEditContent("");
                        setEditError(null);
                        importInputRef.current?.click();
                      }}
                    >
                      <IconFileImport />
                    </QuietIconButton>
                    <QuietIconButton
                      label={`Remover ${d.title}`}
                      danger
                      disabled={deleteMutation.isPending && deleteMutation.variables === d.id}
                      onClick={() => handleDelete(d)}
                    >
                      <IconTrash />
                    </QuietIconButton>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </SectionCard>

      <SectionCard title="Adicionar arquivo" description="O sistema lê o texto do arquivo e divide em trechos. PDF escaneado (foto) não é lido.">
        <Field label="Arquivo" tooltip="Formatos aceitos: .txt, .md, .csv, .tsv, .docx e .pdf. Tamanho máximo 10 MB. PDFs escaneados não são lidos." hint="Formatos: .txt, .md, .csv, .docx, .pdf. Máx. 10 MB.">
          <div className="flex gap-2">
            <Input
              type="file"
              accept=".txt,.md,.csv,.tsv,.doc,.docx,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <Button
              disabled={!file || uploadMutation.isPending}
              onClick={() => file && uploadMutation.mutate(file)}
            >
              {uploadMutation.isPending ? (
                <IconLoader2 className="size-4 animate-spin" />
              ) : (
                <IconUpload className="size-4" />
              )}{" "}
              Enviar
            </Button>
          </div>
        </Field>
        {!!uploadMutation.error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <IconAlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{(uploadMutation.error as Error)?.message ?? "Erro ao enviar material."}</span>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Adicionar texto" description="Cole um texto ou uma lista de perguntas e respostas. O sistema divide em trechos para ele consultar.">
        <Field label="Título" hint="Ex.: Perguntas frequentes sobre entrega">
          <Input value={pasteTitle} onChange={(e) => setPasteTitle(e.target.value)} />
        </Field>
        <Field label="Conteúdo" hint="Texto puro ou Markdown.">
          <Textarea
            value={pasteContent}
            onChange={(e) => setPasteContent(e.target.value)}
            rows={6}
          />
        </Field>
        <Button
          disabled={!pasteTitle.trim() || !pasteContent.trim() || pasteMutation.isPending}
          onClick={() => pasteMutation.mutate()}
        >
          {pasteMutation.isPending ? (
            <IconLoader2 className="size-4 animate-spin" />
          ) : (
            <IconUpload className="size-4" />
          )}{" "}
          Salvar texto
        </Button>
        {!!pasteMutation.error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <IconAlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{(pasteMutation.error as Error)?.message ?? "Erro ao salvar material."}</span>
          </div>
        )}
      </SectionCard>

      <Dialog open={!!editingDoc} onOpenChange={(open) => !open && closeEdit()}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingDoc?.title}</DialogTitle>
            <DialogDescription>
              Edite o título e o conteúdo do material. Ao salvar, o agente reindexa o texto. Os anexos abaixo são salvos na hora.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <input
              type="file"
              ref={importInputRef}
              className="hidden"
              accept=".txt,.md,.csv,.tsv"
              onChange={(e) => {
                onImportFileSelected(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {editLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <IconLoader2 className="size-4 animate-spin" />
                Carregando conteúdo...
              </div>
            ) : null}
            <div className="grid gap-1.5">
              <Label htmlFor="kb-edit-title">Título</Label>
              <Input
                id="kb-edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Título do material"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="kb-edit-content">Conteúdo</Label>
              <Textarea
                id="kb-edit-content"
                rows={12}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                placeholder="Cole ou importe o conteúdo do material..."
                className="resize-none font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                {editContent.length.toLocaleString("pt-BR")} caracteres
              </p>
            </div>
            {editingDoc && <MaterialAttachments agentId={agentId} docId={editingDoc.id} />}
            {editError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                <IconAlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={closeEdit} type="button">
                Cancelar
              </Button>
              <Button
                onClick={() => updateMutation.mutate()}
                disabled={updateMutation.isPending || editLoading || !editTitle.trim() || editContent.trim().length < 10}
              >
                {updateMutation.isPending && <IconLoader2 className="mr-1.5 size-4 animate-spin" />}
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <SectionCard title="O que ele acharia" description="Escreva uma pergunta de cliente para ver quais trechos ele encontraria nos materiais.">
        <div className="flex gap-2">
          <Input
            placeholder="Ex.: qual o prazo de emissão do documento X?"
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && testQuery.trim()) {
                testSearchMutation.mutate();
              }
            }}
          />
          <Button
            disabled={!testQuery.trim() || testSearchMutation.isPending}
            onClick={() => testSearchMutation.mutate()}
          >
            {testSearchMutation.isPending ? (
              <IconLoader2 className="size-4 animate-spin" />
            ) : (
              <IconSearch className="size-4" />
            )}
            Buscar
          </Button>
        </div>
        {testSearchMutation.error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <IconAlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{(testSearchMutation.error as Error)?.message ?? "Erro ao testar busca."}</span>
          </div>
        )}
        {testSearchResult && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {testSearchResult.chunks.length === 0
                ? "Nenhum trecho encontrado para esta pergunta."
                : `${testSearchResult.chunks.length} trecho(s) encontrado(s):`}
            </p>
            {testSearchResult.chunks.map((chunk, i) => (
              <div key={i} className="rounded-lg border p-3 text-sm">
                <p className="font-medium">{chunk.docTitle}</p>
                <p className="mt-1 text-xs text-muted-foreground">{chunk.content.slice(0, 300)}{chunk.content.length > 300 ? "…" : ""}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
      <AdvancedOptions count={1}>
        <SectionCard title="Trechos que ele lê" description="Quais trechos dos materiais encontrados na busca vão para o agente responder.">
          <PresetCards
            value={(getPath(config, "knowledgeSearch.preset", "all") as string) || "all"}
            options={KNOWLEDGE_SEARCH_PRESETS}
            onChange={(v) => onChange("knowledgeSearch", { preset: v })}
            ariaLabel="Trechos que ele lê"
          />
        </SectionCard>
      </AdvancedOptions>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 5 — Mensagens prontas e produtos
// ─────────────────────────────────────────────────────────────────────────────

function foldText(v: string): string {
  return v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/**
 * Lista longa (dezenas ou centenas de itens) com busca e liga/desliga por
 * item. Um seletor suspenso ou uma nuvem de etiquetas não dão conta disso.
 */
function SearchableToggleList({
  items,
  selected,
  onChange,
  searchPlaceholder,
  emptyLabel,
  onLabel,
}: {
  items: Array<{ value: string; label: string }>;
  selected: string[];
  onChange: (v: string[]) => void;
  searchPlaceholder: string;
  emptyLabel: string;
  onLabel: string;
}) {
  const [query, setQuery] = React.useState("");
  const [onlyOn, setOnlyOn] = React.useState(false);
  const chosen = new Set(selected);
  const q = foldText(query.trim());
  const visible = items
    .filter((i) => (!onlyOn || chosen.has(i.value)) && (!q || foldText(i.label).includes(q)))
    .sort((a, b) => Number(chosen.has(b.value)) - Number(chosen.has(a.value)) || a.label.localeCompare(b.label));
  const toggle = (value: string) => onChange(chosen.has(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  const hiddenOff = visible.filter((i) => !chosen.has(i.value));

  if (items.length === 0) return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="flex h-10 flex-1 items-center gap-2 rounded-full border border-border bg-white px-4 focus-within:border-primary/50 v2-dark:bg-card">
          <IconSearch className="size-4 shrink-0 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-full flex-1 bg-transparent text-sm outline-none"
          />
        </label>
        <div className="inline-flex shrink-0 rounded-full bg-muted p-1" role="radiogroup" aria-label="Mostrar">
          {[
            [false, `Todas (${items.length})`],
            [true, `${onLabel} (${selected.length})`],
          ].map(([v, l]) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={onlyOn === v}
              onClick={() => setOnlyOn(v as boolean)}
              className={cn(
                "min-w-[112px] rounded-full px-3.5 py-1.5 text-center text-sm font-semibold tabular-nums",
                onlyOn === v ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
            >
              {l as string}
            </button>
          ))}
        </div>
      </div>
      {q && hiddenOff.length > 0 && (
        <button
          type="button"
          onClick={() => onChange([...selected, ...hiddenOff.map((i) => i.value)])}
          className="text-xs font-semibold text-primary hover:underline"
        >
          Liberar as {hiddenOff.length} encontradas
        </button>
      )}
      <div className="h-[420px] divide-y divide-border/60 overflow-y-auto rounded-xl border border-border bg-white v2-dark:bg-card">
        {visible.length === 0 ? (
          <p className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
            {onlyOn && !q ? "Nenhuma liberada ainda." : "Nada encontrado."}
          </p>
        ) : (
          visible.map((i) => (
            <label key={i.value} className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-muted/50">
              <span className="min-w-0 flex-1 truncate text-sm">{i.label}</span>
              <Switch checked={chosen.has(i.value)} onCheckedChange={() => toggle(i.value)} aria-label={i.label} />
            </label>
          ))
        )}
      </div>
    </div>
  );
}

/** Material + mensagem pronta no mesmo turno (espelha MESSAGE_MODEL_MODES do backend). */
const MESSAGE_MODEL_MODE_OPTIONS: Array<{ value: string; label: string; hint: string }> = [
  { value: "auto", label: "Automático (recomendado)", hint: "Se a mensagem pronta repete o que a resposta explica, vai uma frase de introdução e a mensagem pronta; se traz outra coisa, vão as duas." },
  { value: "both", label: "Enviar as duas", hint: "A resposta completa, feita com os materiais, e depois a mensagem pronta." },
  { value: "message_model", label: "Só a mensagem pronta", hint: "Uma frase de introdução e a mensagem pronta (texto e arquivos)." },
  { value: "answer", label: "Só a resposta", hint: "A resposta feita com os materiais; da mensagem pronta seguem só os arquivos (vídeo, imagem)." },
  { value: "combine", label: "Combinar numa mensagem só", hint: "O agente junta o conteúdo da mensagem pronta na resposta dele, com os mesmos links e passos; os arquivos seguem depois." },
];

function StepMessagesProducts({
  config,
  catalogs,
  onChange,
}: {
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const pp = getPath(config, "productPolicy", {}) as Record<string, unknown>;
  const allowedModels = (config.allowedMessageModelIds as string[]) ?? [];
  const allowedFlows = (config.allowedFlowIds as string[]) ?? [];

  const allowedProductIds = (pp.allowedProductIds as string[]) ?? [];
  const productOptions = catalogs.products.map((p) => ({ value: p.id, label: p.name }));
  const d4 = useAgentFormD4();
  const steps = useStepsClass();

  if (d4) {
    return (
      <div className={steps}>
        <CardD4 title="Mensagens prontas que ele pode enviar" description="Modelos de mensagem do CRM (com vídeo, imagem, áudio ou texto). Ele só envia os que estiverem ligados.">
          <ToggleListD4
            label="Mensagens prontas"
            items={catalogs.messageTemplates.map((m) => ({ value: m.id, label: m.name }))}
            selected={allowedModels}
            onChange={(v) => onChange("allowedMessageModelIds", v)}
            searchPlaceholder="Buscar mensagem pronta…"
            emptyLabel="Nenhuma mensagem pronta cadastrada no CRM."
            onLabel="Liberadas"
          />
          <label className="d4-ag-swrow">
            <Switch checked={config.messageModelAdapt === true} onCheckedChange={(v) => onChange("messageModelAdapt", v)} aria-label="Adaptar o texto à conversa" />
            <span>
              Adaptar o texto à conversa
              <span className="d4-ag-hint">
                Quando fizer sentido, ele ajusta a saudação e a ordem da mensagem ao que o cliente perguntou. Links, números, datas e passos ficam iguais;
                se a versão ajustada mudar algum deles, vai o texto original.
              </span>
            </span>
          </label>
          <FieldD4 label="Quando há material e mensagem pronta sobre o mesmo pedido">
            <RadioCardsD4
              label="Quando há material e mensagem pronta sobre o mesmo pedido"
              value={(config.messageModelMode as string) || "auto"}
              options={MESSAGE_MODEL_MODE_OPTIONS}
              onChange={(v) => onChange("messageModelMode", v === "auto" ? undefined : v)}
            />
          </FieldD4>
        </CardD4>
        <CardD4
          title="Flows que ele pode enviar"
          description="Formulários publicados na organização (aba Flows das mensagens). Ele só manda os que estiverem ligados, quando o cliente precisar preencher aquele formulário."
        >
          <ToggleListD4
            label="Flows"
            items={(catalogs.messageFlows ?? []).map((f) => ({ value: f.id, label: f.name }))}
            selected={allowedFlows}
            onChange={(v) => onChange("allowedFlowIds", v)}
            searchPlaceholder="Buscar flow…"
            emptyLabel="Nenhum flow publicado na organização."
            onLabel="Liberados"
          />
        </CardD4>
        <CardD4 title="Catálogo" description="Se ele pode falar dos produtos e serviços cadastrados no CRM.">
          <label className="d4-ag-swrow">
            <Switch checked={!!pp.enabled} onCheckedChange={(v) => onChange("productPolicy", { ...pp, enabled: v })} aria-label="Pode falar do catálogo" />
            <span>Pode falar do catálogo</span>
          </label>
          {!!pp.enabled && (
            <>
              <FieldD4 label="Produtos" hint="Vazio: todos os produtos ativos do CRM. Escolha alguns para limitar." hintFirst>
                <MultiSelectPopover
                  label="Todos os produtos ativos"
                  options={productOptions}
                  selected={allowedProductIds}
                  onChange={(v) => onChange("productPolicy", { ...pp, allowedProductIds: v })}
                  emptyLabel="Nenhum produto cadastrado no CRM"
                />
              </FieldD4>
              <label className="d4-ag-swrow">
                <Switch checked={pp.sendCard === true} onCheckedChange={(v) => onChange("productPolicy", { ...pp, sendCard: v })} aria-label="Enviar o cartão do produto" />
                <span>
                  Enviar o cartão do produto
                  <span className="d4-ag-hint">
                    Quando ajudar o cliente a decidir, ele manda a imagem do produto com o texto de Produtos › Mensagens — o mesmo que a equipe envia ao
                    encaminhar um produto. Sem imagem cadastrada, vai só o texto.
                  </span>
                </span>
              </label>
              <FieldD4
                label="Opção de preço que ele usa (opcional)"
                hint="Nome do canal de preço cadastrado nos produtos. Com ele, o agente informa e envia o preço e o desconto dessa opção. Vazio: preço de tabela, sem desconto."
              >
                <Input
                  value={(pp.priceChannel as string) ?? ""}
                  onChange={(e) => onChange("productPolicy", { ...pp, priceChannel: e.target.value })}
                  placeholder="Ex.: o mesmo canal que a equipe escolhe ao adicionar o produto"
                />
              </FieldD4>
            </>
          )}
        </CardD4>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionCard title="Mensagens prontas que ele pode enviar" description="Modelos de mensagem do CRM (com vídeo, imagem, áudio ou texto). Ele só envia os que estiverem aqui.">
        <SearchableToggleList
          items={catalogs.messageTemplates.map((m) => ({ value: m.id, label: m.name }))}
          selected={allowedModels}
          onChange={(v) => onChange("allowedMessageModelIds", v)}
          searchPlaceholder="Buscar mensagem pronta…"
          emptyLabel="Nenhuma mensagem pronta cadastrada no CRM."
          onLabel="Liberadas"
        />
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-border/70 p-4">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Adaptar o texto à conversa</span>
            <span className="block text-xs text-muted-foreground">
              Quando fizer sentido, ele ajusta a saudação e a ordem da mensagem ao que o cliente perguntou. Links, números, datas e passos ficam
              iguais; se a versão ajustada mudar algum deles, vai o texto original.
            </span>
          </span>
          <Switch
            checked={config.messageModelAdapt === true}
            onCheckedChange={(v) => onChange("messageModelAdapt", v)}
            aria-label="Adaptar o texto à conversa"
          />
        </label>
        <Field
          label="Quando há material e mensagem pronta sobre o mesmo pedido"
          hint={MESSAGE_MODEL_MODE_OPTIONS.find((o) => o.value === ((config.messageModelMode as string) || "auto"))?.hint}
        >
          <Select value={(config.messageModelMode as string) || "auto"} onValueChange={(v) => onChange("messageModelMode", v === "auto" ? undefined : v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MESSAGE_MODEL_MODE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </SectionCard>

      <SectionCard
        title="Flows que ele pode enviar"
        description="Formulários publicados na organização (aba Flows das mensagens). Ele só manda os que estiverem ligados, quando o cliente precisar preencher aquele formulário."
      >
        <SearchableToggleList
          items={(catalogs.messageFlows ?? []).map((f) => ({ value: f.id, label: f.name }))}
          selected={allowedFlows}
          onChange={(v) => onChange("allowedFlowIds", v)}
          searchPlaceholder="Buscar flow…"
          emptyLabel="Nenhum flow publicado na organização."
          onLabel="Liberados"
        />
      </SectionCard>

      <SectionCard title="Catálogo" description="Se ele pode falar dos produtos e serviços cadastrados no CRM.">
        <div className="flex items-center gap-3">
          <Switch
            checked={!!pp.enabled}
            onCheckedChange={(v) => onChange("productPolicy", { ...pp, enabled: v })}
            id="prodEnabled"
          />
          <Label htmlFor="prodEnabled" className="cursor-pointer">Pode falar do catálogo</Label>
        </div>
        {!!pp.enabled && (
          <div className="space-y-4 pt-2">
            <MultiSelectPopover
              label="Todos os produtos ativos (ou escolha alguns)"
              tooltip="Vazio: todos os produtos ativos do CRM. Escolha alguns para limitar."
              options={productOptions}
              selected={allowedProductIds}
              onChange={(v) => onChange("productPolicy", { ...pp, allowedProductIds: v })}
              emptyLabel="Nenhum produto cadastrado no CRM"
            />
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/70 p-4">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Enviar o cartão do produto</span>
                <span className="block text-xs text-muted-foreground">
                  Quando ajudar o cliente a decidir, ele manda a imagem do produto com o texto de Produtos › Mensagens — o mesmo que a equipe envia
                  ao encaminhar um produto. Sem imagem cadastrada, vai só o texto.
                </span>
              </span>
              <Switch
                checked={pp.sendCard === true}
                onCheckedChange={(v) => onChange("productPolicy", { ...pp, sendCard: v })}
                aria-label="Enviar o cartão do produto"
              />
            </label>
            <Field
              label="Opção de preço que ele usa (opcional)"
              hint="Nome do canal de preço cadastrado nos produtos. Com ele, o agente informa e envia o preço e o desconto dessa opção. Vazio: preço de tabela, sem desconto."
            >
              <Input
                value={(pp.priceChannel as string) ?? ""}
                onChange={(e) => onChange("productPolicy", { ...pp, priceChannel: e.target.value })}
                placeholder="Ex.: o mesmo canal que a equipe escolhe ao adicionar o produto"
              />
            </Field>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 6 — Início da conversa
// ─────────────────────────────────────────────────────────────────────────────

function StepEntry({
  config,
  onChange,
}: {
  config: Record<string, unknown>;
  onChange: (path: string, value: unknown) => void;
}) {
  const d4 = useAgentFormD4();
  const entry = getPath(config, "entry", {}) as Record<string, unknown>;
  const fields = [
    ...((getPath(config, "contextFields.contact", []) as Array<{ key: string; label?: string }>) ?? []).map((f) => ({
      value: f.key,
      label: f.label ?? f.key,
    })),
    ...((getPath(config, "contextFields.deal", []) as Array<{ key: string; label?: string }>) ?? []).map((f) => ({
      value: f.key,
      label: f.label ?? f.key,
    })),
  ];

  const steps = useStepsClass();
  return (
    <div className={steps}>
      <SectionCard title="Boas-vindas" description="O que ele manda quando o cliente escreve pela primeira vez.">
        <div className={d4 ? "d4-ag-swrow" : "flex items-center gap-3"}>
          <Switch
            checked={!!entry.openingEnabled}
            onCheckedChange={(v) => onChange("entry.openingEnabled", v)}
            id="openingEnabled"
          />
          <Label htmlFor="openingEnabled">Enviar boas-vindas</Label>
        </div>
        {!!entry.openingEnabled && (
          <Field label="Mensagem de boas-vindas">
            <Textarea
              value={(entry.openingMessage as string) ?? ""}
              onChange={(e) => onChange("entry.openingMessage", e.target.value)}
            />
          </Field>
        )}
        <Field
          label="Ao receber uma conversa de outro agente de IA"
          tooltip="Apresenta-se: o agente que transfere avisa (“vou te passar para…”) e este pode se apresentar. Transparente: o cliente não percebe a troca — quem transfere não avisa e este continua o atendimento como se fosse o mesmo assistente, sem se apresentar nem cumprimentar de novo. Vale nos dois sentidos: com esta opção, este agente também transfere para outros agentes de IA sem avisar."
        >
          <Select
            value={((entry.onAiTransfer as string) ?? "present") || "present"}
            onValueChange={(v) => onChange("entry.onAiTransfer", v)}
          >
            <SelectTrigger><SelectValue placeholder="Escolha…" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="present">Apresenta-se normalmente</SelectItem>
              <SelectItem value="continue">Transparente — segue sem se apresentar</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </SectionCard>

      <SectionCard
        title="Primeiro atendimento"
        description="A conversa vai sempre para o agente. Aqui você escolhe o que acontece com o dono do contato e do negócio."
      >
        <FirstAttendanceField
          value={entry.firstAttendanceOwnership}
          onChange={(v) => onChange("entry.firstAttendanceOwnership", v)}
        />
      </SectionCard>

      <SectionCard title="Confirmar quem é o cliente" description="Antes de atender, ele pergunta se está falando com a pessoa do cadastro.">
        <div className={d4 ? "d4-ag-swrow" : "flex items-center gap-3"}>
          <Switch
            checked={!!entry.confirmContact}
            onCheckedChange={(v) => onChange("entry.confirmContact", v)}
            id="confirmContact"
          />
          <Label htmlFor="confirmContact">Confirmar antes de atender</Label>
        </div>
        {!!entry.confirmContact && (
          <>
            <Field label="Dados que ele mostra para confirmar" hint="Só aparecem os dados marcados em O que ele sabe › Dados do cliente.">
              <MultiSelectPopover
                label="Campos"
                options={fields}
                selected={((entry.confirmationFields as string[]) ?? []).map(String)}
                onChange={(v) => onChange("entry.confirmationFields", v)}
              />
            </Field>
            <Field label="Mensagem de confirmação">
              <Textarea
                value={(entry.confirmationMessage as string) ?? ""}
                onChange={(e) => onChange("entry.confirmationMessage", e.target.value)}
              />
            </Field>
            <Field label="Quando perguntar">
              {d4 ? (
                <Segmented
                  value={(entry.confirmationMode as string) ?? "combined"}
                  onChange={(v) => onChange("entry.confirmationMode", v)}
                  options={[
                    { value: "combined", label: "Na mesma mensagem das boas-vindas" },
                    { value: "separate_turn", label: "Na mensagem seguinte" },
                  ]}
                />
              ) : (
              <Select
                value={(entry.confirmationMode as string) ?? "combined"}
                onValueChange={(v) => onChange("entry.confirmationMode", v)}
              >
                <SelectTrigger><SelectValue placeholder="Escolha…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="combined">Na mesma mensagem das boas-vindas</SelectItem>
                  <SelectItem value="separate_turn">Na mensagem seguinte</SelectItem>
                </SelectContent>
              </Select>
              )}
            </Field>
          </>
        )}
      </SectionCard>

      <SectionCard title="Se o número não estiver no cadastro">
        <Field label="O que ele faz">
          <Select
            value={(entry.onDealNotFound as string) ?? "ask_identification"}
            onValueChange={(v) => onChange("entry.onDealNotFound", v)}
          >
            <SelectTrigger><SelectValue placeholder="Escolha…" /></SelectTrigger>
            <SelectContent>
              {ON_DEAL_NOT_FOUND_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {entry.onDealNotFound === "ask_identification" && (
          <>
            <p className="text-xs text-muted-foreground">
              Ele não procura o cadastro pelo que o cliente digita (quem mandasse o documento de outra pessoa veria os dados dela). Quando o cliente
              manda o e-mail ou o documento, a conversa vai para a equipe, que localiza o cadastro.
            </p>
            <Field label="Mensagem pedindo os dados">
              <Textarea
                value={(entry.identificationMessage as string) ?? ""}
                onChange={(e) => onChange("entry.identificationMessage", e.target.value)}
              />
            </Field>
            <Field label="Quantas vezes pedir se a resposta não trouxer e-mail nem documento">
              <Input
                type="number"
                className={d4 ? "d4-ag-num" : undefined}
                value={String(entry.maxAttempts ?? 2)}
                onChange={(e) => onChange("entry.maxAttempts", Number(e.target.value))}
              />
            </Field>
          </>
        )}
      </SectionCard>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 7 — Assuntos
// ─────────────────────────────────────────────────────────────────────────────

/** Nome do destino para mostrar na lista (sem destino: vale o padrão). */
function destinationLabel(dest: { type?: string; id?: string } | undefined, catalogs: Catalogs): string {
  if (!dest?.type || !dest.id) return "Destino padrão";
  const list =
    dest.type === "department"
      ? catalogs.departments
      : dest.type === "distribution_rule"
        ? catalogs.distributionRules
        : dest.type === "user"
          ? catalogs.users
          : dest.type === "ai_agent"
            ? catalogs.aiAgents
            : [];
  return (list ?? []).find((x) => x.id === dest.id)?.name ?? DEST_KIND_OPTIONS.find((o) => o.value === dest.type)?.label ?? "Destino";
}

/** Cores das iniciais dos assuntos, em rodízio. */
const THEME_TONES = [
  "bg-violet-50 text-violet-700 ring-violet-100 v2-dark:bg-violet-500/15 v2-dark:text-violet-300 v2-dark:ring-violet-500/20",
  "bg-emerald-50 text-emerald-700 ring-emerald-100 v2-dark:bg-emerald-500/15 v2-dark:text-emerald-300 v2-dark:ring-emerald-500/20",
  "bg-sky-50 text-sky-700 ring-sky-100 v2-dark:bg-sky-500/15 v2-dark:text-sky-300 v2-dark:ring-sky-500/20",
  "bg-amber-50 text-amber-700 ring-amber-100 v2-dark:bg-amber-500/15 v2-dark:text-amber-300 v2-dark:ring-amber-500/20",
  "bg-rose-50 text-rose-700 ring-rose-100 v2-dark:bg-rose-500/15 v2-dark:text-rose-300 v2-dark:ring-rose-500/20",
  "bg-teal-50 text-teal-700 ring-teal-100 v2-dark:bg-teal-500/15 v2-dark:text-teal-300 v2-dark:ring-teal-500/20",
];

/** Ações que a pessoa libera em "O que ele pode fazer" (mesma lista do motor). */
const ACTION_DEFS: Array<{ id: string; label: string; hint: string; icon: React.ComponentType<{ className?: string }>; tone: Tone }> = [
  {
    id: "ask_with_options",
    label: "Perguntar com botões de opção",
    hint: "Quando o cliente precisa escolher um caminho, ele manda a pergunta com até 3 botões.",
    icon: IconListCheck,
    tone: "sky",
  },
  { id: "add_tag", label: "Colocar etiqueta no cliente", hint: "Só as etiquetas que você escolher.", icon: IconTag, tone: "violet" },
  {
    id: "move_stage",
    label: "Mover o negócio de etapa",
    hint: "Só para as etapas que você escolher, quando as instruções pedirem.",
    icon: IconArrowsRightLeft,
    tone: "teal",
  },
  {
    id: "create_activity",
    label: "Criar tarefa para a equipe",
    hint: "Para algo que a equipe precisa fazer depois, sem transferir a conversa agora.",
    icon: IconChecklist,
    tone: "amber",
  },
  { id: "add_note", label: "Deixar anotação interna", hint: "Um resumo no cliente que só a equipe vê.", icon: IconNote, tone: "slate" },
];
const ACTION_IDS = new Set(ACTION_DEFS.map((a) => a.id));

type Recognition = {
  themeId: string | null;
  themeName: string | null;
  method: "trigger" | "semantic" | "kept" | "none";
  similarity: number | null;
  ranking: Array<{ id: string; name: string; matched: string[]; similarity: number | null }>;
  minSimilarity: number;
  semantic: boolean;
};

async function testRecognition(agentId: string, message: string, themes: unknown[]): Promise<Recognition> {
  const res = await apiFetch(`/api/ai-agents-v2/${agentId}/test-theme`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, themes }),
  });
  return parseApiResponse<Recognition>(res, "Erro ao testar o reconhecimento.");
}

/**
 * "Testar reconhecimento": escreve uma mensagem de cliente e vê qual assunto
 * ela pegaria, por quais palavras ou pelo sentido. Usa os assuntos da tela,
 * mesmo antes de salvar.
 */
function ThemeRecognitionTest({
  agentId,
  themes,
  focusThemeId,
  onOpenTheme,
}: {
  agentId: string;
  themes: Array<Record<string, unknown>>;
  /** Dentro de um assunto: diz se é ele que a mensagem pegaria. */
  focusThemeId?: string;
  onOpenTheme?: (id: string) => void;
}) {
  const [message, setMessage] = React.useState("");
  const test = useMutation({ mutationFn: (m: string) => testRecognition(agentId, m, themes) });
  const r = test.data;
  const run = () => message.trim() && test.mutate(message.trim());
  const how = (x: Recognition) =>
    x.method === "trigger" ? "pelas palavras" : x.method === "semantic" ? `pelo sentido (${Math.round((x.similarity ?? 0) * 100)}%)` : "";
  const hit = r && focusThemeId ? r.themeId === focusThemeId : false;
  const pct = (v: number) => Math.max(0, Math.min(100, Math.round(v * 100)));
  if (useAgentFormD4()) {
    const ok = focusThemeId ? hit : !!r?.themeId;
    return (
      <>
        <AskD4
          label="Mensagem de teste"
          placeholder="Escreva como o cliente escreveria. Ex.: preciso da segunda via"
          value={message}
          onChange={setMessage}
          onAsk={run}
          pending={test.isPending}
          button="Testar reconhecimento"
          icon={IconTarget}
        />
        {test.isError && (
          <p className="d4-ag-err" role="alert">
            {(test.error as Error)?.message}
          </p>
        )}
        {r && (
          <div className="d4-ag-list" role="status">
            <p className={ok ? "d4-ag-verdict" : "d4-ag-verdict d4-ag-warn"}>
              {ok ? <IconCircleCheck aria-hidden /> : <IconCircleX aria-hidden />}
              <span>
                {focusThemeId
                  ? hit
                    ? `Reconhece este assunto ${how(r)}.`
                    : r.themeId
                      ? `Iria para outro assunto: ${r.themeName}. Acrescente palavras ou exemplos parecidos com esta mensagem.`
                      : "Nenhum assunto reconheceria. Acrescente palavras ou exemplos parecidos com esta mensagem."
                  : r.themeId
                    ? `Iria para “${r.themeName}” ${how(r)}.`
                    : "Nenhum assunto: ele responde só com as regras gerais e os materiais."}
              </span>
            </p>
            {r.ranking.length > 0 && (
              <ol className="d4-ag-hits">
                {r.ranking.slice(0, 5).map((t) => (
                  <li key={t.id}>
                    <p className="d4-ag-strong">
                      {onOpenTheme ? (
                        <button type="button" className="d4-ag-go" onClick={() => onOpenTheme(t.id)}>
                          {t.name}
                        </button>
                      ) : (
                        t.name
                      )}{" "}
                      {t.id === r.themeId && <D4Badge tone="success">escolhido</D4Badge>}
                    </p>
                    {t.matched.length > 0 && <p className="d4-ag-hint">Palavras: {t.matched.slice(0, 4).join(", ")}</p>}
                    {t.similarity !== null && (
                      <>
                        <div
                          className="d4-ag-meter"
                          role="meter"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={pct(t.similarity)}
                          aria-label={`Proximidade de sentido com ${t.name}`}
                        >
                          <span style={{ width: `${pct(t.similarity)}%` }} />
                          <i style={{ left: `${pct(r.minSimilarity)}%` }} aria-hidden />
                        </div>
                        <p className="d4-ag-hint">{pct(t.similarity)}% de proximidade de sentido com o assunto</p>
                      </>
                    )}
                  </li>
                ))}
              </ol>
            )}
            <p className="d4-ag-hint">
              {r.semantic
                ? "Palavras cadastradas contam primeiro; sem elas, vale o assunto mais próximo em sentido (acima da marca)."
                : "Sem chave do modelo válida: o teste usa só as palavras cadastradas."}
            </p>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <label className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-border bg-white px-3 focus-within:border-primary/50 v2-dark:bg-card">
          <IconMessageCircleQuestion className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && run()}
            placeholder="Escreva como o cliente escreveria. Ex.: preciso da segunda via"
            className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            aria-label="Mensagem de teste"
          />
        </label>
        <Button variant="outline" className="h-10 gap-1.5 bg-white v2-dark:bg-card" disabled={!message.trim() || test.isPending} onClick={run}>
          {test.isPending ? <IconLoader2 className="size-4 animate-spin" /> : <IconTarget className="size-4" />}
          Testar
        </Button>
      </div>
      {test.isError && <p className="text-sm text-destructive">{(test.error as Error)?.message}</p>}
      {r && (
        <div className="space-y-2.5 rounded-xl border border-border/70 bg-slate-50 p-3 v2-dark:bg-muted/40">
          {focusThemeId ? (
            <p className={cn("flex items-start gap-2 text-sm font-medium", hit ? "text-emerald-700 v2-dark:text-emerald-400" : "text-rose-700 v2-dark:text-rose-400")}>
              {hit ? <IconCircleCheck className="mt-0.5 size-4 shrink-0" /> : <IconCircleX className="mt-0.5 size-4 shrink-0" />}
              {hit
                ? `Reconhece este assunto ${how(r)}.`
                : r.themeId
                  ? `Iria para outro assunto: ${r.themeName}. Acrescente palavras ou exemplos parecidos com esta mensagem.`
                  : "Nenhum assunto reconheceria. Acrescente palavras ou exemplos parecidos com esta mensagem."}
            </p>
          ) : (
            <p className="flex items-start gap-2 text-sm font-medium">
              {r.themeId ? (
                <>
                  <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  <span>
                    Iria para <b>{r.themeName}</b> {how(r)}.
                  </span>
                </>
              ) : (
                <>
                  <IconCircleX className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  Nenhum assunto: ele responde só com as regras gerais e os materiais.
                </>
              )}
            </p>
          )}
          <ul className="space-y-1.5">
            {r.ranking.slice(0, 5).map((t) => {
              const chosen = t.id === r.themeId;
              const pctSim = t.similarity === null ? null : Math.max(0, Math.min(100, Math.round(t.similarity * 100)));
              return (
                <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-3 text-[13px]">
                  <div className="min-w-0">
                    <button
                      type="button"
                      disabled={!onOpenTheme}
                      onClick={() => onOpenTheme?.(t.id)}
                      className={cn("truncate text-left", chosen ? "font-semibold" : "text-muted-foreground", onOpenTheme && "hover:underline")}
                    >
                      {t.name}
                    </button>
                    {t.matched.length > 0 && (
                      <span className="ml-1.5 inline-flex flex-wrap gap-1 align-middle">
                        {t.matched.slice(0, 4).map((m) => (
                          <span key={m} className="rounded bg-emerald-100 px-1.5 text-[11px] text-emerald-800 v2-dark:bg-emerald-500/15 v2-dark:text-emerald-300">
                            {m}
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                  {pctSim !== null ? (
                    <div className="flex items-center gap-2" title="Proximidade de sentido com o assunto">
                      <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 v2-dark:bg-muted">
                        <div className={cn("h-full rounded-full", chosen ? "bg-emerald-500" : "bg-slate-400")} style={{ width: `${pctSim}%` }} />
                        <span className="absolute inset-y-0 w-px bg-slate-500/60" style={{ left: `${Math.round(r.minSimilarity * 100)}%` }} />
                      </div>
                      <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{pctSim}%</span>
                    </div>
                  ) : (
                    <span />
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">
            {r.semantic
              ? "Palavras cadastradas contam primeiro; sem elas, vale o assunto mais próximo em sentido (acima da marca)."
              : "Sem chave do modelo válida: o teste usa só as palavras cadastradas."}
          </p>
        </div>
      )}
    </div>
  );
}

/** Campo numérico: vazio = sem valor (vale o padrão do motor). */
function NumberField({
  label,
  hint,
  value,
  onChange,
  step = 1,
  min,
  max,
  placeholder,
}: {
  label: string;
  hint?: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  step?: number;
  min?: number;
  max?: number;
  placeholder?: string;
}) {
  const d4 = useAgentFormD4();
  return (
    <Field label={label} hint={hint}>
      <Input
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        max={max}
        placeholder={placeholder}
        value={typeof value === "number" ? String(value) : ""}
        onChange={(e) => {
          const raw = e.target.value.replace(",", ".");
          const n = Number(raw);
          onChange(raw === "" || !Number.isFinite(n) ? undefined : Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
        }}
        className={d4 ? "d4-ag-num" : "max-w-[180px]"}
      />
    </Field>
  );
}

/** Cartões de opção (escolha única), como Emojis e Negrito. */
function PresetCards({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: string;
  options: Array<{ value: string; label: string; hint: string }>;
  onChange: (v: string) => void;
  ariaLabel: string;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={ariaLabel}>
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors",
              selected ? "border-primary bg-primary/10" : "hover:border-primary/40",
            )}
          >
            <span className="text-sm font-semibold">{o.label}</span>
            <span className="text-xs leading-relaxed text-muted-foreground">{o.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

const THEME_RECOGNITION_PRESETS = [
  { value: "strict", label: "Rígido", hint: "Só escolhe um assunto quando a mensagem é bem parecida com ele e raramente troca de assunto no meio da conversa. Menos erro, mais mensagens sem assunto." },
  { value: "balanced", label: "Equilibrado", hint: "Recomendado. Reconhece pelo sentido e troca de assunto quando o cliente claramente muda de pedido." },
  { value: "loose", label: "Flexível", hint: "Reconhece mais mensagens e troca de assunto com facilidade. Mais acertos em mensagens vagas, mais risco de assunto errado." },
];

const KNOWLEDGE_SEARCH_PRESETS = [
  { value: "all", label: "Todos os encontrados", hint: "Recomendado. Ele lê tudo o que a busca achou e usa o que serve." },
  { value: "related", label: "Só os relacionados", hint: "Deixa de fora trechos pouco parecidos com a pergunta. Respostas mais focadas e mais baratas." },
  { value: "close", label: "Só os muito parecidos", hint: "Só trechos bem próximos da pergunta. Use se ele mistura assuntos; pode deixar de achar o que precisa." },
];

/** "Do que ele cuida › Assuntos › Reconhecimento": opção com nome, sem números. */
function ThemeRecognitionSettings({ config, onChange }: { config: Record<string, unknown>; onChange: (path: string, value: unknown) => void }) {
  const preset = (getPath(config, "themeRecognition.preset", "balanced") as string) || "balanced";
  if (useAgentFormD4()) {
    return (
      <CardD4
        title="Reconhecimento de assunto"
        description="Quanto a mensagem precisa se parecer com um assunto para ele escolher esse assunto — e para trocar de assunto no meio da conversa."
      >
        <RadioCardsD4 label="Reconhecimento de assunto" value={preset} options={THEME_RECOGNITION_PRESETS} onChange={(v) => onChange("themeRecognition", { preset: v })} />
        <p className="d4-ag-hint">Use “Testar reconhecimento” acima para ver o efeito com mensagens de clientes.</p>
      </CardD4>
    );
  }
  return (
    <SectionCard
      title="Reconhecimento de assunto"
      description="Quanto a mensagem precisa se parecer com um assunto para ele escolher esse assunto — e para trocar de assunto no meio da conversa."
    >
      <PresetCards
        value={preset}
        options={THEME_RECOGNITION_PRESETS}
        onChange={(v) => onChange("themeRecognition", { preset: v })}
        ariaLabel="Reconhecimento de assunto"
      />
      <p className="text-xs text-muted-foreground">Use “Testar reconhecimento” acima para ver o efeito com mensagens de clientes.</p>
    </SectionCard>
  );
}

const SUMMARY_LEVELS: Array<{ id: "minimal" | "standard" | "detailed"; title: string; description: string; recommended?: boolean }> = [
  { id: "minimal", title: "Mínimo", description: "Uma linha: motivo → resultado · pendência." },
  { id: "standard", title: "Padrão", description: "Cinco itens, uma frase cada: motivo, o que foi feito, pendência, resultado, próximo passo.", recommended: true },
  { id: "detailed", title: "Detalhado", description: "Os cinco itens, mais os dados que o cliente informou e os horários das mensagens-chave." },
];

/** "Começo e fim › Resumir o atendimento". */
function SummarySettings({ config, onChange }: { config: Record<string, unknown>; onChange: (path: string, value: unknown) => void }) {
  const summary = (getPath(config, "closure.summary", {}) ?? {}) as Record<string, unknown>;
  const enabled = !!summary.enabled;
  const verbosity = (typeof summary.verbosity === "string" ? summary.verbosity : "standard") as "minimal" | "standard" | "detailed";
  const everyTurn = !!summary.everyTurn;
  const set = (patch: Record<string, unknown>) => onChange("closure.summary", { verbosity: "standard", everyTurn: false, ...summary, ...patch });
  const d4 = useAgentFormD4();
  return (
    <SectionCard
      title="Resumir o atendimento"
      description="Ao encerrar ou transferir, o agente escreve um resumo do que aconteceu. Ele aparece no chat como um cartão que só a equipe vê, e é lido pelo próximo agente ou pessoa que assumir a conversa, mesmo dias depois. O cliente não recebe nada."
    >
      <label className={d4 ? "d4-ag-swrow" : "flex cursor-pointer items-center gap-3"}>
        <Switch checked={enabled} onCheckedChange={(v) => set({ enabled: v })} aria-label="Resumir o atendimento" />
        <span className="text-sm">Resumir ao encerrar ou transferir</span>
      </label>
      {enabled && (
        <div className={d4 ? "d4-ag-stack" : "space-y-4"}>
          {d4 ? (
            <FieldD4 label="Nível de detalhe">
              <RadioCardsD4
                label="Nível de detalhe do resumo"
                value={verbosity}
                options={SUMMARY_LEVELS.map((l) => ({ value: l.id, label: l.recommended ? `${l.title} (recomendado)` : l.title, hint: l.description }))}
                onChange={(v) => set({ verbosity: v })}
              />
            </FieldD4>
          ) : (
          <div className="space-y-1.5">
            <InfoLabel label="Nível de detalhe" />
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Nível de detalhe do resumo">
              {SUMMARY_LEVELS.map((level) => {
                const active = verbosity === level.id;
                return (
                  <button
                    key={level.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => set({ verbosity: level.id })}
                    className={cn(
                      "rounded-lg border p-3 text-left transition-colors",
                      active ? "border-[var(--color-brand-primary)] ring-1 ring-[var(--color-brand-primary)]" : "border-border hover:bg-muted/40",
                    )}
                  >
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {level.title}
                      {level.recommended && (
                        <span className="rounded-full bg-[var(--color-brand-primary)]/10 px-2 py-0.5 text-[11px] font-normal text-[var(--color-brand-primary)]">recomendado</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{level.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
          )}
          <label className={d4 ? "d4-ag-swrow" : "flex cursor-pointer items-start gap-3"}>
            <Switch checked={everyTurn} onCheckedChange={(v) => set({ everyTurn: v })} aria-label="Atualizar o resumo a cada resposta" />
            <span className="text-sm">
              Atualizar a cada resposta
              <span className="block text-xs text-muted-foreground">
                Mantém um resumo corrente da conversa só para o motor, sem cartão no chat. Útil em conversas longas; custa uma chamada a mais por resposta.
              </span>
            </span>
          </label>
        </div>
      )}
    </SectionCard>
  );
}

/** "Começo e fim › Cliente sem responder". */
type FollowUpStep = { after: number; mode?: "fixed" | "by_reply" | "generated"; message?: string; procedureMessage?: string; questionMessage?: string };

const FOLLOWUP_MODES = [
  { value: "fixed", label: "Texto fixo" },
  { value: "by_reply", label: "Conforme a última mensagem" },
  { value: "generated", label: "Escrito pelo agente" },
];
const FOLLOWUP_DEFAULTS = {
  message: "Ainda está por aí? Se precisar de algo, é só me responder.",
  procedureMessage: "Conseguiu fazer? Se travou em algum passo, me conta qual que eu te ajudo.",
  questionMessage: "Ainda está por aí? Fico no aguardo da sua resposta para continuar.",
};

type ThemeIdle = { followUps?: FollowUpStep[]; closeAfter?: number; onTimeout?: "close" | "handoff"; timeoutMessage?: string };

const THEME_IDLE_MODES = [
  { value: "agent", label: "Regra do agente" },
  { value: "own", label: "Regra deste assunto" },
];
const THEME_IDLE_TIMEOUT = [
  { value: "close", label: "Encerrar" },
  { value: "handoff", label: "Transferir" },
];

/** "Do que ele cuida › assunto › Se o cliente não responder". */
function ThemeIdleEditor({
  value,
  agentInactivity,
  onChange,
}: {
  value: ThemeIdle | undefined;
  agentInactivity: Record<string, unknown>;
  onChange: (v: ThemeIdle | undefined) => void;
}) {
  const own = !!value;
  const agentOn = !!agentInactivity.enabled;
  const agentClose = typeof agentInactivity.closeAfter === "number" ? agentInactivity.closeAfter : 0;
  const steps = value?.followUps ?? [];
  const closeAfter = value?.closeAfter ?? 0;
  const limit = closeAfter || agentClose;
  const set = (patch: Partial<ThemeIdle>) => onChange({ ...(value ?? {}), ...patch });
  const setSteps = (next: FollowUpStep[]) => set({ followUps: next });
  const update = (i: number, patch: Partial<FollowUpStep>) => setSteps(steps.map((st, j) => (j === i ? { ...st, ...patch } : st)));
  const d4 = useAgentFormD4();
  const note = d4 ? "d4-ag-hint" : "text-xs text-muted-foreground";
  const warn = d4 ? "d4-ag-warn" : "text-xs text-amber-700 v2-dark:text-amber-400";
  const stack = d4 ? "d4-ag-stack" : "space-y-3";
  return (
    <div className={stack}>
      <Segmented label={d4 ? "Se o cliente não responder" : undefined} value={own ? "own" : "agent"} onChange={(v) => onChange(v === "own" ? { followUps: [], onTimeout: "close" } : undefined)} options={THEME_IDLE_MODES} />
      {!agentOn && own && (
        <p className={warn}>
          Ligue “Lembrar e encerrar por falta de resposta” em Começo e fim: sem ela, esta regra não roda.
        </p>
      )}
      {own && (
        <div className={stack}>
          {steps.map((st, i) => {
            const mode = st.mode ?? "fixed";
            const late = limit > 0 && st.after >= limit;
            return (
              <div key={i} className={d4 ? "d4-ag-sub" : "space-y-2 rounded-md border p-3"}>
                <div className={d4 ? "d4-ag-subhead" : "flex flex-wrap items-end gap-3"}>
                  <div className={d4 ? undefined : "w-40"}>
                    <NumberField
                      label={`Lembrete ${i + 1} depois de (min)`}
                      value={st.after || undefined}
                      min={1}
                      placeholder="15"
                      onChange={(v) => update(i, { after: Math.max(1, Math.round(v ?? 1)) })}
                    />
                  </div>
                  <div className={d4 ? undefined : "min-w-0 flex-1"}>
                    <Segmented label={d4 ? `Texto do lembrete ${i + 1}` : undefined} value={mode} onChange={(v) => update(i, { mode: v as FollowUpStep["mode"] })} options={FOLLOWUP_MODES} />
                  </div>
                  <Button variant="ghost" size="icon" aria-label={`Remover lembrete ${i + 1}`} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>
                    <IconTrash className="size-4" />
                  </Button>
                </div>
                {late && <p className={warn}>Este lembrete sai depois do fim do prazo; do jeito que está, ele não é enviado.</p>}
                {mode === "fixed" && (
                  <Field label="Texto" hint={`Vazio: “${FOLLOWUP_DEFAULTS.message}”`}>
                    <Textarea value={st.message ?? ""} onChange={(e) => update(i, { message: e.target.value })} />
                  </Field>
                )}
                {mode !== "fixed" && (
                  <>
                    <Field label="Depois de um passo a passo" hint={`Vazio: “${FOLLOWUP_DEFAULTS.procedureMessage}”`}>
                      <Textarea value={st.procedureMessage ?? ""} onChange={(e) => update(i, { procedureMessage: e.target.value })} />
                    </Field>
                    <Field label="Depois de uma pergunta do agente" hint={`Vazio: “${FOLLOWUP_DEFAULTS.questionMessage}”`}>
                      <Textarea value={st.questionMessage ?? ""} onChange={(e) => update(i, { questionMessage: e.target.value })} />
                    </Field>
                    <Field label="Nos outros casos" hint={`Vazio: “${FOLLOWUP_DEFAULTS.message}”`}>
                      <Textarea value={st.message ?? ""} onChange={(e) => update(i, { message: e.target.value })} />
                    </Field>
                  </>
                )}
              </div>
            );
          })}
          {steps.length < 3 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const last = steps[steps.length - 1]?.after ?? 0;
                setSteps([...steps, { after: last + 15, mode: "by_reply" }]);
              }}
            >
              <IconPlus className="size-4" /> Adicionar lembrete
            </Button>
          )}
          <NumberField
            label="Fim do prazo depois de (min)"
            value={closeAfter || undefined}
            min={1}
            placeholder={agentClose ? String(agentClose) : "30"}
            onChange={(v) => set({ closeAfter: v ? Math.max(1, Math.round(v)) : undefined })}
          />
          <p className={note}>Contado da última mensagem do agente. Vazio: o prazo de encerramento do agente.</p>
          <Field label="No fim do prazo">
            <Segmented value={value?.onTimeout ?? "close"} onChange={(v) => set({ onTimeout: v as ThemeIdle["onTimeout"] })} options={THEME_IDLE_TIMEOUT} />
          </Field>
          {value?.onTimeout === "handoff" && (
            <Field label="Mensagem ao transferir" hint="Vazio: a mensagem do destino do assunto (Se precisar transferir).">
              <Textarea value={value?.timeoutMessage ?? ""} onChange={(e) => set({ timeoutMessage: e.target.value })} />
            </Field>
          )}
          <p className={note}>
            {value?.onTimeout === "handoff"
              ? "Transfere para o destino deste assunto (ou o padrão do agente), com tabulação e resumo, como numa transferência normal."
              : "Encerra como o agente: mensagem de encerramento e, se ligado, negócio para perdido."}
          </p>
        </div>
      )}
    </div>
  );
}

function InactivitySettings({
  config,
  catalogs,
  onChange,
}: {
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const inactivity = (getPath(config, "inactivity", {}) ?? {}) as Record<string, unknown>;
  const enabled = !!inactivity.enabled;
  const nudgeAfter = typeof inactivity.nudgeAfter === "number" ? inactivity.nudgeAfter : 0;
  const closeAfter = typeof inactivity.closeAfter === "number" ? inactivity.closeAfter : 0;
  // Sem lista, o aviso único antigo aparece como o primeiro lembrete; editar
  // grava a lista (e zera o aviso antigo, que ela substitui).
  const saved = Array.isArray(inactivity.followUps) ? (inactivity.followUps as FollowUpStep[]) : [];
  const steps: FollowUpStep[] = saved.length > 0
    ? saved
    : nudgeAfter > 0 ? [{ after: nudgeAfter, mode: "fixed", ...(inactivity.nudgeMessage ? { message: String(inactivity.nudgeMessage) } : {}) }] : [];
  const lostDeal = (inactivity.lostDeal ?? {}) as { enabled?: boolean; stageId?: string; reasonId?: string };
  const setLost = (patch: Partial<typeof lostDeal>) =>
    onChange("inactivity", { ...inactivity, lostDeal: { ...lostDeal, ...patch } });
  const lostStages = (catalogs.pipelines ?? []).flatMap((p) =>
    (p.stages ?? []).filter((s) => s.isLost).map((s) => ({ value: s.id, label: `${p.name} › ${s.name}` })),
  );
  const setSteps = (next: FollowUpStep[]) => onChange("inactivity", { ...inactivity, followUps: next, nudgeAfter: 0 });
  const update = (i: number, patch: Partial<FollowUpStep>) => setSteps(steps.map((st, j) => (j === i ? { ...st, ...patch } : st)));
  const d4 = useAgentFormD4();
  return (
    <SectionCard
      title="Cliente sem responder"
      description="Contado da última mensagem do agente. Use o mesmo prazo que a frase de fecho promete (ex.: “caso não responda em 30 minutos, encerrarei…”)."
    >
      <label className={d4 ? "d4-ag-swrow" : "flex cursor-pointer items-center gap-3"}>
        <Switch
          checked={enabled}
          onCheckedChange={(v) => onChange("inactivity", { nudgeAfter: 0, closeAfter: 30, ...inactivity, enabled: v })}
          aria-label="Lembrar e encerrar por falta de resposta"
        />
        <span className="text-sm">Lembrar e encerrar por falta de resposta</span>
      </label>
      {enabled && (
        <div className={d4 ? "d4-ag-stack" : "space-y-4"}>
          <NumberField
            label="Encerrar depois de (minutos)"
            value={closeAfter || undefined}
            min={1}
            placeholder="30"
            onChange={(v) => onChange("inactivity.closeAfter", Math.max(0, Math.round(v ?? 0)))}
          />
          <div className={d4 ? "d4-ag-field" : "space-y-3 rounded-md border p-3"}>
            <div className={d4 ? "d4-ag-field" : "space-y-0.5"}>
              <Label>Lembretes antes de encerrar</Label>
              <p className="text-xs text-muted-foreground">
                Até 3, cada um com o próprio prazo desde a última mensagem do agente. Fora da janela de 24 h do WhatsApp o lembrete não sai, só o encerramento.
              </p>
            </div>
            {steps.map((st, i) => {
              const mode = st.mode ?? "fixed";
              const late = closeAfter > 0 && st.after >= closeAfter;
              return (
                <div key={i} className={d4 ? "d4-ag-sub" : "space-y-2 rounded-md border p-3"}>
                  <div className={d4 ? "d4-ag-subhead" : "flex flex-wrap items-end gap-3"}>
                    <div className={d4 ? undefined : "w-40"}>
                      <NumberField
                        label={`Lembrete ${i + 1} depois de (min)`}
                        value={st.after || undefined}
                        min={1}
                        placeholder="15"
                        onChange={(v) => update(i, { after: Math.max(1, Math.round(v ?? 1)) })}
                      />
                    </div>
                    <div className={d4 ? undefined : "min-w-0 flex-1"}>
                      <Segmented label={`Como o lembrete ${i + 1} é escrito`} value={mode} onChange={(v) => update(i, { mode: v as FollowUpStep["mode"] })} options={FOLLOWUP_MODES} />
                    </div>
                    <Button variant="ghost" size="icon" aria-label={`Remover lembrete ${i + 1}`} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>
                      <IconTrash className="size-4" />
                    </Button>
                  </div>
                  {late && <p className="text-xs text-amber-700 v2-dark:text-amber-400">Este lembrete sai depois do encerramento; do jeito que está, ele não é enviado.</p>}
                  {mode === "fixed" && (
                    <Field label="Texto" hint={`Vazio: “${FOLLOWUP_DEFAULTS.message}”`}>
                      <Textarea value={st.message ?? ""} onChange={(e) => update(i, { message: e.target.value })} />
                    </Field>
                  )}
                  {mode !== "fixed" && (
                    <>
                      {mode === "generated" && (
                        <p className="text-xs text-muted-foreground">
                          O agente escreve o lembrete a partir da conversa, sem trazer informação nova (sem número, data, valor ou link). Se não conseguir, sai o texto abaixo.
                        </p>
                      )}
                      <Field label="Depois de um passo a passo" hint={`Vazio: “${FOLLOWUP_DEFAULTS.procedureMessage}”`}>
                        <Textarea value={st.procedureMessage ?? ""} onChange={(e) => update(i, { procedureMessage: e.target.value })} />
                      </Field>
                      <Field label="Depois de uma pergunta do agente" hint={`Vazio: “${FOLLOWUP_DEFAULTS.questionMessage}”`}>
                        <Textarea value={st.questionMessage ?? ""} onChange={(e) => update(i, { questionMessage: e.target.value })} />
                      </Field>
                      <Field label="Nos outros casos" hint={`Vazio: “${FOLLOWUP_DEFAULTS.message}”`}>
                        <Textarea value={st.message ?? ""} onChange={(e) => update(i, { message: e.target.value })} />
                      </Field>
                    </>
                  )}
                </div>
              );
            })}
            {steps.length < 3 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  const last = steps[steps.length - 1]?.after ?? 0;
                  const suggested = Math.max(1, Math.min(closeAfter > 0 ? closeAfter - 1 : last + 15, last + 15));
                  setSteps([...steps, { after: suggested, mode: "by_reply" }]);
                }}
              >
                <IconPlus className="size-4" /> Adicionar lembrete
              </Button>
            )}
          </div>
          <Field label="Mensagem ao encerrar" hint="Vazio: encerra sem mensagem.">
            <Textarea value={(inactivity.closeMessage as string) ?? ""} onChange={(e) => onChange("inactivity.closeMessage", e.target.value)} />
          </Field>
          <div className={d4 ? "d4-ag-stack" : "space-y-3 rounded-md border p-3"}>
            <label className={d4 ? "d4-ag-swrow" : "flex cursor-pointer items-center gap-3"}>
              <Switch
                checked={!!lostDeal.enabled}
                onCheckedChange={(v) => setLost({ enabled: v })}
                aria-label="Ao encerrar, mover para perdido"
              />
              <span className="text-sm">Depois da mensagem, mover para Perdido</span>
            </label>
            <p className="text-xs text-muted-foreground">
              O card sai da etapa em que está e não fica acumulado. O motivo é o do catálogo de motivos de perda.
            </p>
            {lostDeal.enabled && (
              <div className={d4 ? "d4-ag-pair" : "grid gap-3 md:grid-cols-2"}>
                <Field label="Etapa de perdido">
                  <Select value={lostDeal.stageId || undefined} onValueChange={(v) => setLost({ stageId: v })}>
                    <SelectTrigger><SelectValue placeholder="Escolha a etapa…" /></SelectTrigger>
                    <SelectContent>
                      {lostStages.map((s) => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Motivo da perda">
                  <Select value={lostDeal.reasonId || undefined} onValueChange={(v) => setLost({ reasonId: v })}>
                    <SelectTrigger><SelectValue placeholder="Escolha o motivo…" /></SelectTrigger>
                    <SelectContent>
                      {(catalogs.lossReasons ?? []).map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            )}
          </div>
        </div>
      )}
    </SectionCard>
  );
}

const TABULATION_WHEN = [
  { value: "on_close", label: "Ao encerrar" },
  { value: "on_transfer", label: "Ao transferir" },
  { value: "always", label: "Ao encerrar e ao transferir" },
];
const NO_TABULATION = "__none__";
/** `tabulation.transferFallbackId`: sem padrão ao transferir (igual ao motor). */
const TRANSFER_FALLBACK_NONE = "none";

/** "Começo e fim › Tabulação". */
function TabulationSettings({
  config,
  catalogs,
  onChange,
}: {
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const tab = (getPath(config, "tabulation", {}) ?? {}) as Record<string, unknown>;
  const enabled = !!tab.enabled;
  const byTheme = (tab.byTheme as Record<string, string> | undefined) ?? {};
  const options = catalogs.tabulations ?? [];
  const themes = (getPath(config, "themes", []) as Array<{ id: string; name: string }>) ?? [];
  const byAgent = tab.strategy === "ai";
  const d4 = useAgentFormD4();
  const allowedIds = (tab.allowedIds as string[] | undefined) ?? [];
  // A lista abre com a largura do botão: estreito, os nomes quebravam letra a letra.
  const picker = (value: string | undefined, onPick: (v: string | undefined) => void, emptyLabel: string) => (
    <Select value={value || NO_TABULATION} onValueChange={(v) => onPick(v === NO_TABULATION ? undefined : v)}>
      <SelectTrigger className={d4 ? undefined : "w-full min-w-0 sm:w-[420px] [&>span]:truncate"}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_TABULATION}>{emptyLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  const fixedRules = (
    <>
      <Field label="Tabulação padrão">{picker(tab.fallbackId as string | undefined, (v) => onChange("tabulation.fallbackId", v), "Nenhuma")}</Field>
      {((tab.when as string) || "on_close") !== "on_close" && (
        <Field label="Padrão ao transferir" hint="Vale quando ele transfere para a equipe e não escolhe outra. Passar para outro agente não tabula.">
          <Select
            value={(tab.transferFallbackId as string | undefined) || NO_TABULATION}
            onValueChange={(v) => onChange("tabulation.transferFallbackId", v === NO_TABULATION ? undefined : v)}
          >
            <SelectTrigger className={d4 ? undefined : "w-full min-w-0 sm:w-[420px] [&>span]:truncate"}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_TABULATION}>A mesma da padrão</SelectItem>
              <SelectItem value={TRANSFER_FALLBACK_NONE}>Nenhuma</SelectItem>
              {options.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
      {themes.length > 0 && (
        <Field label="Por assunto" hint="Vazio: usa a padrão.">
          <div className={d4 ? "d4-ag-list" : "space-y-2"}>
            {themes.map((t) => (
              <div key={t.id} className={d4 ? "d4-ag-kv" : "flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3"}>
                <span className={d4 ? "d4-ag-label" : "min-w-0 text-sm sm:w-56 sm:shrink-0 sm:truncate"} title={t.name}>
                  {t.name}
                </span>
                {picker(byTheme[t.id], (v) => {
                  const next = { ...byTheme };
                  if (v) next[t.id] = v;
                  else delete next[t.id];
                  onChange("tabulation.byTheme", next);
                }, "Padrão")}
              </div>
            ))}
          </div>
        </Field>
      )}
    </>
  );
  return (
    <SectionCard
      title="Tabulação"
      description="Ao encerrar e/ou transferir, ele aplica uma tabulação. Nunca troca uma tabulação já aplicada."
    >
      <label className={d4 ? "d4-ag-swrow" : "flex cursor-pointer items-center gap-3"}>
        <Switch checked={enabled} onCheckedChange={(v) => onChange("tabulation", { when: "on_close", byTheme: {}, ...tab, enabled: v })} aria-label="Tabular a conversa" />
        <span className="text-sm">Tabular a conversa</span>
      </label>
      {enabled && (
        <div className={d4 ? "d4-ag-stack" : "space-y-4"}>
          {options.length === 0 && <p className="text-xs text-amber-700 v2-dark:text-amber-400">Nenhuma tabulação cadastrada no CRM.</p>}
          <Field label="Quando">
            <Segmented value={(tab.when as string) || "on_close"} onChange={(v) => onChange("tabulation.when", v)} options={TABULATION_WHEN} />
          </Field>
          <Field label="Como escolher">
            <Segmented
              value={byAgent ? "ai" : "fixed"}
              onChange={(v) => onChange("tabulation.strategy", v)}
              options={[
                { value: "fixed", label: "Pelo assunto" },
                { value: "ai", label: "O agente avalia a conversa" },
              ]}
            />
          </Field>
          {byAgent ? (
            <>
              <p className={d4 ? "d4-ag-hint" : "rounded-xl bg-slate-50 px-3 py-2.5 text-[13px] text-muted-foreground v2-dark:bg-muted/40"}>
                Ele lê o atendimento e escolhe a tabulação que melhor descreve o motivo e o desfecho. O motivo da escolha aparece nos
                passos da conversa. Se nenhuma servir, vale a regra abaixo.
              </p>
              <Field label="Tabulações que ele pode usar" hint="Vazio: as do departamento da conversa.">
                <MultiSelectPopover
                  label={allowedIds.length ? `${allowedIds.length} tabulação(ões)` : "As do departamento da conversa"}
                  options={options.map((o) => ({ value: o.id, label: o.name }))}
                  selected={allowedIds}
                  onChange={(v) => onChange("tabulation.allowedIds", v)}
                  emptyLabel="Nenhuma tabulação cadastrada."
                  searchable
                  width={420}
                />
              </Field>
              <Field label="Orientações (opcional)" hint="Ex.: quando usar cada uma, o que conta como resolvido.">
                <Textarea value={(tab.instructions as string) ?? ""} onChange={(e) => onChange("tabulation.instructions", e.target.value)} />
              </Field>
              <div className={d4 ? "d4-ag-blk" : "space-y-4 border-t border-border/70 pt-4"}>
                <p className={d4 ? "d4-ag-strong" : "text-[13px] font-semibold"}>Se ele não decidir</p>
                {fixedRules}
              </div>
            </>
          ) : (
            <>
              <p className={d4 ? "d4-ag-hint" : "text-[13px] text-muted-foreground"}>
                A folha do assunto; sem ela, a padrão; sem nenhuma, ao encerrar vale a de encerramento automático do departamento.
              </p>
              {fixedRules}
            </>
          )}
        </div>
      )}
    </SectionCard>
  );
}

function StepThemes({
  agentId,
  config,
  catalogs,
  onChange,
  focusTheme,
}: {
  agentId: string;
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
  /** Assunto a abrir (vindo do "Editar assunto" do teste); `at` distingue cliques repetidos. */
  focusTheme?: { id: string; at: number } | null;
}) {
  const d4 = useAgentFormD4();
  const themes = (config.themes as Array<Record<string, unknown>>) ?? [];
  const [openId, setOpenId] = React.useState<string | null>(focusTheme?.id ?? null);
  const [dragIdx, setDragIdx] = React.useState<number | null>(null);
  const openIdx = openId ? themes.findIndex((t) => String(t.id) === openId) : -1;

  // Novo pedido de abrir um assunto: ajusta durante a renderização.
  const [seenFocus, setSeenFocus] = React.useState(focusTheme?.at);
  if (focusTheme && focusTheme.at !== seenFocus) {
    setSeenFocus(focusTheme.at);
    setOpenId(focusTheme.id);
  }

  const moveTheme = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= themes.length || to >= themes.length) return;
    const next = themes.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange("themes", next);
  };

  const { confirm: confirmRemove, dialog: confirmRemoveDialog } = useConfirm();
  const removeTheme = async (i: number) => {
    const name = String(themes[i]?.name ?? "");
    const ok = await confirmRemove({
      title: d4 ? `Excluir o assunto “${name}”?` : `Excluir o assunto "${name}"?`,
      description: "As instruções e o destino deste assunto saem do rascunho. Só vale no WhatsApp depois de publicar.",
      confirmLabel: "Excluir",
      destructive: true,
    });
    if (!ok) return;
    setOpenId(null);
    onChange("themes", themes.filter((_, j) => j !== i));
  };

  const addTheme = () => {
    const id = `theme_${Date.now()}`;
    onChange("themes", [
      ...themes,
      {
        id,
        name: "Novo assunto",
        when: [],
        examples: [],
        instructions: "",
        allowedTools: [],
        allowedKnowledgeDocIds: [],
        allowedMessageModelIds: [],
        productPolicy: { enabled: false },
        answerBy: "self",
        directHandoff: false,
      },
    ]);
    setOpenId(id);
  };

  const patchTheme = (i: number, patch: Record<string, unknown>) => {
    const next = themes.slice();
    next[i] = { ...next[i], ...patch };
    onChange("themes", next);
  };

  const steps = useStepsClass();
  const listRef = useReturnToList(openIdx >= 0 ? openId : null);
  // O foco segue o assunto movido; na ponta da lista, passa para o outro botão.
  const moveThemeBy = (i: number, dir: -1 | 1) => {
    moveTheme(i, i + dir);
    const row = listRef.current?.children[i];
    requestAnimationFrame(() => {
      const [first, second] = dir < 0 ? ["up", "down"] : ["down", "up"];
      const button = (way: string) => row?.querySelector<HTMLButtonElement>(`[data-move="${way}"]:not(:disabled)`);
      (button(first) ?? button(second))?.focus();
    });
  };

  if (d4) {
    if (openIdx >= 0) {
      return (
        <div className={steps}>
          {confirmRemoveDialog}
          <ThemeEditor
            key={String(themes[openIdx].id)}
            agentId={agentId}
            index={openIdx}
            theme={themes[openIdx]}
            themes={themes}
            config={config}
            catalogs={catalogs}
            onPatch={(p) => patchTheme(openIdx, p)}
            onDelete={() => removeTheme(openIdx)}
            onClose={() => setOpenId(null)}
          />
        </div>
      );
    }
    return (
      <div className={steps}>
        {confirmRemoveDialog}
        <CardD4
          title="Assuntos"
          action={
            <button type="button" className="d4-btn d4-ag-pub" onClick={addTheme}>
              <IconPlus aria-hidden />
              <span>Novo assunto</span>
            </button>
          }
        >
          {themes.length === 0 ? (
            <p className="d4-ag-hint">Nenhum assunto. Sem assuntos ele responde tudo pelo geral, com os materiais e as regras do agente.</p>
          ) : (
            <ul ref={listRef} className="d4-ag-themes">
              {themes.map((t, i) => {
                const id = String(t.id);
                const name = (t.name as string) || "Assunto sem nome";
                const when = ((t.when as string[]) ?? []).length;
                const examples = ((t.examples as string[]) ?? []).length;
                const own = ((t.allowedTools as string[]) ?? []).filter((a) => ACTION_IDS.has(a)).length;
                const custom = ((t.allowedTools as string[]) ?? []).length > 0;
                const dest = t.handoffDestination as { type?: string; id?: string } | undefined;
                return (
                  <li
                    key={id}
                    className="d4-ag-theme"
                    data-dragging={dragIdx === i ? "" : undefined}
                    draggable
                    onDragStart={() => setDragIdx(i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIdx !== null) moveTheme(dragIdx, i);
                      setDragIdx(null);
                    }}
                    onDragEnd={() => setDragIdx(null)}
                  >
                    <span className="d4-ag-grip" title="Arrastar para mudar a ordem" aria-hidden>
                      <IconGripVertical />
                    </span>
                    <div className="d4-ag-doct">
                      <p className="d4-ag-strong">{name}</p>
                      <p className="d4-ag-hint">
                        {[
                          `${when} ${when === 1 ? "palavra" : "palavras"}`,
                          `${examples} ${examples === 1 ? "exemplo" : "exemplos"}`,
                          t.directHandoff ? "Só encaminha para a equipe" : dest?.id ? `Transfere para ${destinationLabel(dest, catalogs)}` : "Destino padrão",
                          custom ? (own > 0 ? `${own} ${own === 1 ? "ação própria" : "ações próprias"}` : "Sem ações") : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        {!String(t.instructions ?? "").trim() && !t.directHandoff && <span className="d4-ag-warn"> · Falta o que fazer</span>}
                      </p>
                    </div>
                    <button type="button" className="d4-btn" data-variant="icon" data-move="up" aria-label={`Subir “${name}”`} disabled={i === 0} onClick={() => moveThemeBy(i, -1)}>
                      <IconChevronUp aria-hidden />
                    </button>
                    <button type="button" className="d4-btn" data-variant="icon" data-move="down" aria-label={`Descer “${name}”`} disabled={i === themes.length - 1} onClick={() => moveThemeBy(i, 1)}>
                      <IconChevronDown aria-hidden />
                    </button>
                    <button type="button" className="d4-btn d4-btn-card" data-edit={id} aria-label={`Editar o assunto “${name}”`} onClick={() => setOpenId(id)}>
                      <IconPencil aria-hidden />
                      <span>Editar</span>
                    </button>
                    <button type="button" className="d4-btn" data-variant="icon" aria-label={`Excluir o assunto “${name}”`} onClick={() => removeTheme(i)}>
                      <IconTrash aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardD4>
        <CardD4 title="Testar reconhecimento" description="Qual assunto uma mensagem de cliente pegaria. Usa o que está na tela, mesmo antes de salvar.">
          <ThemeRecognitionTest agentId={agentId} themes={themes} onOpenTheme={setOpenId} />
        </CardD4>
        <AdvancedOptions count={1}>
          <ThemeRecognitionSettings config={config} onChange={onChange} />
        </AdvancedOptions>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {confirmRemoveDialog}

      <section className={cn(SURFACE, "space-y-3 p-5")}>
        <div className="flex items-start gap-3">
          <IconChip icon={IconTarget} tone="emerald" size="sm" />
          <div className="space-y-0.5">
            <h3 className="text-[15px] font-semibold leading-tight">Testar reconhecimento</h3>
            <p className="text-[13px] text-muted-foreground">
              Qual assunto uma mensagem de cliente pegaria. Usa o que está na tela, mesmo antes de salvar.
            </p>
          </div>
        </div>
        <ThemeRecognitionTest agentId={agentId} themes={themes} onOpenTheme={setOpenId} />
      </section>

      <AdvancedOptions count={1}>
        <ThemeRecognitionSettings config={config} onChange={onChange} />
      </AdvancedOptions>

      <section className={cn(SURFACE, "overflow-hidden")}>
        <div className="flex items-center gap-2 border-b border-border/70 px-5 py-3">
          <h4 className="text-[13px] font-semibold">Assuntos</h4>
          <span className="text-xs text-muted-foreground">· {themes.length} · arraste para mudar a ordem</span>
          <Button size="sm" className="ml-auto h-8 gap-1" onClick={addTheme}>
            <IconPlus className="size-4" /> Novo assunto
          </Button>
        </div>
        {themes.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            Nenhum assunto ainda. Sem assuntos ele responde só com as regras gerais e os materiais.
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {themes.map((t, i) => {
              const when = (t.when as string[]) ?? [];
              const examples = (t.examples as string[]) ?? [];
              const ownActions = ((t.allowedTools as string[]) ?? []).filter((a) => ACTION_IDS.has(a));
              const custom = ((t.allowedTools as string[]) ?? []).length > 0;
              const noInstructions = !String(t.instructions ?? "").trim() && !t.directHandoff;
              return (
                <li
                  key={String(t.id) ?? i}
                  draggable
                  onDragStart={() => setDragIdx(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIdx !== null) moveTheme(dragIdx, i);
                    setDragIdx(null);
                  }}
                  onDragEnd={() => setDragIdx(null)}
                  className={cn("group flex items-center gap-2 pl-2 pr-4 transition-colors hover:bg-slate-50 v2-dark:hover:bg-muted/40", dragIdx === i && "opacity-50")}
                >
                  <span className="cursor-grab p-1 text-muted-foreground/40 group-hover:text-muted-foreground active:cursor-grabbing" title="Arrastar para mudar a ordem">
                    <IconGripVertical className="size-4" />
                  </span>
                  <button type="button" onClick={() => setOpenId(String(t.id))} className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left">
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ring-1 ring-inset",
                        THEME_TONES[i % THEME_TONES.length],
                      )}
                    >
                      {(((t.name as string) || "?").trim()[0] ?? "?").toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-semibold">{(t.name as string) || "Assunto sem nome"}</span>
                        {Boolean(t.directHandoff) && (
                          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-100">
                            só encaminha
                          </span>
                        )}
                        {custom && (
                          <span className="shrink-0 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800 ring-1 ring-inset ring-sky-100">
                            {ownActions.length > 0 ? `${ownActions.length} ${ownActions.length === 1 ? "ação própria" : "ações próprias"}` : "sem ações"}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {when.length > 0 ? when.slice(0, 4).join(" · ") : "sem palavras"}
                        {when.length > 4 && ` +${when.length - 4}`}
                        {examples.length > 0 && ` · ${examples.length} ${examples.length === 1 ? "exemplo" : "exemplos"}`}
                        {noInstructions && <span className="text-amber-700 v2-dark:text-amber-400"> · falta o que fazer</span>}
                      </span>
                    </span>
                    <span className="hidden w-40 shrink-0 truncate text-right text-xs text-muted-foreground md:block">
                      {destinationLabel(t.handoffDestination as { type?: string; id?: string } | undefined, catalogs)}
                    </span>
                    <IconChevronRight className="size-4 shrink-0 text-muted-foreground/60" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Sheet open={openIdx >= 0} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full max-w-[640px] gap-0 border-border bg-white p-0 backdrop-blur-none v2-dark:bg-card">
          {openIdx >= 0 && (
            <ThemeEditor
              key={String(themes[openIdx].id)}
              agentId={agentId}
              index={openIdx}
              theme={themes[openIdx]}
              themes={themes}
              config={config}
              catalogs={catalogs}
              onPatch={(p) => patchTheme(openIdx, p)}
              onDelete={() => removeTheme(openIdx)}
              onClose={() => setOpenId(null)}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function EditorBlock({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  const id = React.useId();
  if (useAgentFormD4()) {
    return (
      <section className="d4-ag-blk" aria-labelledby={id}>
        <h4 id={id} className="d4-ag-strong">
          {title}
        </h4>
        {description && <p className="d4-ag-hint">{description}</p>}
        {children}
      </section>
    );
  }
  return (
    <section className="space-y-3 border-t border-border/70 px-6 py-5 first:border-t-0">
      <div className="space-y-0.5">
        <h4 className="text-[14px] font-semibold">{title}</h4>
        {description && <p className="text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Um campo do bloco, com o mesmo formato de `EditorBlock`. */
function EditorFieldD4({ title, children }: { title: string; children: React.ReactNode }) {
  return <FieldD4 label={title}>{children}</FieldD4>;
}

/** Painel lateral de um assunto: tudo dele num lugar, com o teste no topo. */
function ThemeEditor({
  agentId,
  index,
  theme: t,
  themes,
  config,
  catalogs,
  onPatch,
  onDelete,
  onClose,
}: {
  agentId: string;
  index: number;
  theme: Record<string, unknown>;
  themes: Array<Record<string, unknown>>;
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onPatch: (patch: Record<string, unknown>) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const allowedTools = (t.allowedTools as string[]) ?? [];
  const custom = allowedTools.length > 0;
  const themeActions = allowedTools.filter((a) => ACTION_IDS.has(a));
  const globalActions = ((config.enabledTools as string[]) ?? []).filter((a) => ACTION_IDS.has(a));
  // Lista própria: mantém consultas que já estavam nela e sempre "transferir",
  // para a lista nunca ficar vazia (vazia = igual ao agente).
  const setThemeActions = (actions: string[]) => {
    const keep = allowedTools.filter((a) => !ACTION_IDS.has(a) && a !== "handoff");
    onPatch({ allowedTools: ["handoff", ...keep, ...actions] });
  };

  const d4 = useAgentFormD4();
  const test = (
    <EditorBlock title="Testar reconhecimento" description="Uma mensagem de cliente que deveria cair aqui.">
      <ThemeRecognitionTest agentId={agentId} themes={themes} focusThemeId={String(t.id)} />
    </EditorBlock>
  );
  const recognize = (
    <EditorBlock title="Como reconhecer">
      <Field label="Nome" hint="Curto, ex.: Cancelamento, Segunda via.">
        <Input value={(t.name as string) ?? ""} onChange={(e) => onPatch({ name: e.target.value })} />
      </Field>
      <Field label="Palavras ou frases do cliente" hint="Prefira frases de 2 ou mais palavras. Mesmo sem elas, ele reconhece pelo sentido." hintFirst>
        {d4 ? (
          <AddListD4 values={((t.when as string[]) ?? []).map(String)} onChange={(v) => onPatch({ when: v })} itemLabel="palavra" placeholder="Ex.: quero cancelar" />
        ) : (
          <ChipInput values={(t.when as string[]) ?? []} onChange={(v) => onPatch({ when: v })} placeholder="Ex.: quero cancelar" />
        )}
      </Field>
      <Field label="Exemplos de mensagens do cliente" hint="Ajudam a reconhecer pelo sentido." hintFirst>
        {d4 ? (
          <AddListD4
            editable
            values={(t.examples as string[]) ?? []}
            onChange={(v) => onPatch({ examples: v })}
            itemLabel="exemplo"
            placeholder="Ex.: quero cancelar meu pedido"
          />
        ) : (
          <TextListEditor
            values={(t.examples as string[]) ?? []}
            onChange={(v) => onPatch({ examples: v })}
            numbered={false}
            addLabel="Adicionar exemplo"
            itemLabel="Exemplo"
            placeholder="Ex.: quero cancelar meu pedido"
          />
        )}
      </Field>
    </EditorBlock>
  );
  // Na D4 estas duas escolhas são campos de "O que fazer"; na clássica, blocos próprios.
  const Part = d4 ? EditorFieldD4 : EditorBlock;
  const ownEnding = (t.replyEnding as { inherit?: boolean } | undefined)?.inherit === false;
  const endingEditor = <ReplyEndingEditor value={t.replyEnding} onChange={(v) => onPatch({ replyEnding: { ...v, inherit: false } })} compact />;
  const tools = !t.directHandoff && (
    <Part title="O que ele pode fazer neste assunto">
      <Segmented
        label={d4 ? "O que ele pode fazer neste assunto" : undefined}
        value={custom ? "custom" : "inherit"}
        onChange={(v) => (v === "inherit" ? onPatch({ allowedTools: [] }) : setThemeActions(globalActions))}
        options={[
          { value: "inherit", label: "Igual ao agente" },
          { value: "custom", label: "Escolher para este assunto" },
        ]}
      />
      {custom && d4 ? (
        <div className="d4-ag-chips" role="group" aria-label="Ações deste assunto">
          {ACTION_DEFS.map((a) => {
            const on = themeActions.includes(a.id);
            return (
              <button key={a.id} type="button" className="d4-tchip" title={a.hint} aria-pressed={on} onClick={() => setThemeActions(on ? themeActions.filter((x) => x !== a.id) : [...themeActions, a.id])}>
                {on ? <IconCheck aria-hidden /> : null}
                <span>{a.label}</span>
              </button>
            );
          })}
        </div>
      ) : custom ? (
        <div className="divide-y divide-border/60 rounded-xl border border-border/70">
          {ACTION_DEFS.map((a) => {
            const on = themeActions.includes(a.id);
            return (
              <label key={a.id} className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
                <IconChip icon={a.icon} tone={a.tone} size="sm" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{a.label}</span>
                  <span className="block text-xs text-muted-foreground">{a.hint}</span>
                </span>
                <Switch
                  checked={on}
                  onCheckedChange={(v) => setThemeActions(v ? [...themeActions, a.id] : themeActions.filter((x) => x !== a.id))}
                />
              </label>
            );
          })}
        </div>
      ) : (
        <p className={d4 ? "d4-ag-hint" : "rounded-xl bg-slate-50 px-3 py-2.5 text-[13px] text-muted-foreground v2-dark:bg-muted/40"}>
          {globalActions.length > 0
            ? `Usa o que está liberado para o agente: ${ACTION_DEFS.filter((a) => globalActions.includes(a.id))
                .map((a) => a.label.toLowerCase())
                .join(", ")}.`
            : "Nenhuma ação liberada para o agente: ele responde, envia mensagens prontas e transfere."}
        </p>
      )}
      {custom && themeActions.some((a) => a === "add_tag" || a === "move_stage") && (
        <p className={d4 ? "d4-ag-hint" : "text-xs text-muted-foreground"}>Etiquetas e etapas vêm da lista em “O que ele pode fazer”.</p>
      )}
    </Part>
  );
  const ending = !t.directHandoff && (
    <Part title="Como terminar as respostas neste assunto">
      <Segmented
        label={d4 ? "Como terminar as respostas neste assunto" : undefined}
        value={ownEnding ? "own" : "inherit"}
        onChange={(v) =>
          onPatch({
            replyEnding:
              v === "inherit"
                ? undefined
                : { ...normalizeReplyEnding((t.replyEnding as unknown) ?? config.replyEnding), inherit: false },
          })
        }
        options={[
          { value: "inherit", label: "Igual ao agente" },
          { value: "own", label: "Frases deste assunto" },
        ]}
      />
      {ownEnding ? (d4 ? null : endingEditor) : (
        <p className={d4 ? "d4-ag-hint" : "rounded-xl bg-slate-50 px-3 py-2.5 text-[13px] text-muted-foreground v2-dark:bg-muted/40"}>
          {d4 ? "Usa as frases de “Comportamento › Como terminar as respostas”." : "Usa as frases de “Quem é o agente › Como terminar as respostas”."}
        </p>
      )}
    </Part>
  );
  const rest = (
    <>
      <EditorBlock title="O que fazer" description="Escreva como orientaria alguém novo na equipe.">
        <Textarea
          rows={d4 ? 5 : 7}
          aria-label={d4 ? "O que fazer" : undefined}
          value={(t.instructions as string) ?? ""}
          onChange={(e) => onPatch({ instructions: e.target.value })}
          disabled={!!t.directHandoff}
          placeholder={t.directHandoff ? "Este assunto só encaminha: ele não responde." : ""}
        />
        <label className={d4 ? "d4-ag-swrow" : "flex items-center gap-3 rounded-xl border border-border/70 px-3 py-2.5"}>
          <Switch checked={!!t.directHandoff} onCheckedChange={(v) => onPatch({ directHandoff: v })} aria-label={d4 ? "Só encaminha para a equipe" : undefined} />
          <span className="text-sm">
            <span className="font-medium">Só encaminha para a equipe</span>
            <span className="block text-xs text-muted-foreground">Ele avisa o cliente e transfere, sem responder o pedido.</span>
          </span>
        </label>
        {d4 ? tools : null}
        {d4 ? ending : null}
        {d4 && ownEnding && !t.directHandoff ? endingEditor : null}
      </EditorBlock>

      {d4 ? null : tools}
      {d4 ? null : ending}

      <EditorBlock title="Se precisar transferir" description={d4 ? "Vazio: usa o destino padrão de “Transferência”." : "Vazio: usa o destino padrão de “Quando chama a equipe”."}>
        <DestinationPicker
          value={t.handoffDestination as DestinationValue | undefined}
          catalogs={catalogs}
          agentTransferScope={!!(config.handoff as { transferScope?: string } | undefined)?.transferScope}
          onChange={(v) => onPatch({ handoffDestination: v })}
        />
      </EditorBlock>

      {!t.directHandoff && (
        <EditorBlock title="Se o cliente não responder" description={d4 ? "Igual ao agente: vale “Cliente sem responder”, em Comportamento." : "Vazio: vale “Começo e fim › Cliente sem responder” do agente."}>
          <ThemeIdleEditor
            value={t.idle as ThemeIdle | undefined}
            agentInactivity={(getPath(config, "inactivity", {}) ?? {}) as Record<string, unknown>}
            onChange={(v) => onPatch({ idle: v })}
          />
        </EditorBlock>
      )}

      {!t.directHandoff && (
        <EditorBlock title="Materiais e mensagens prontas deste assunto">
          <Field label="Materiais extras" hint="Somam aos materiais gerais." hintFirst>
            <MultiSelectPopover
              label="Materiais"
              options={catalogs.knowledgeDocs.map((d) => ({
                value: d.id,
                label: (d.name || d.title || "Material sem nome").trim() || "Material sem nome",
              }))}
              selected={((t.allowedKnowledgeDocIds as string[]) ?? []).map(String)}
              onChange={(v) => onPatch({ allowedKnowledgeDocIds: v })}
            />
          </Field>
          <Field label="Mensagens prontas" hint="Se escolher alguma, só estas valem neste assunto (a lista geral deixa de valer)." hintFirst>
            <MultiSelectPopover
              label="Mensagens"
              options={catalogs.messageTemplates.map((m) => ({ value: m.id, label: m.name }))}
              selected={((t.allowedMessageModelIds as string[]) ?? []).map(String)}
              onChange={(v) => onPatch({ allowedMessageModelIds: v })}
            />
          </Field>
          <Field
            label="Material e mensagem pronta juntos"
            hint={
              (t.messageModelMode as string)
                ? MESSAGE_MODEL_MODE_OPTIONS.find((o) => o.value === t.messageModelMode)?.hint
                : d4
                    ? "Usa a escolha do agente (Conhecimento › Mensagens prontas e catálogo)."
                    : "Usa a escolha do agente (O que ele sabe › Mensagens prontas)."
            }
          >
            <Select value={(t.messageModelMode as string) || "inherit"} onValueChange={(v) => onPatch({ messageModelMode: v === "inherit" ? undefined : v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inherit">Igual ao agente</SelectItem>
                {MESSAGE_MODEL_MODE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </EditorBlock>
      )}
    </>
  );

  if (d4) {
    return (
      <EditorCardD4 kicker="Assunto" title={(t.name as string) || "Assunto sem nome"} onClose={onClose}>
        {recognize}
        {test}
        {rest}
      </EditorCardD4>
    );
  }

  return (
    <div className="flex h-full max-h-[100dvh] flex-col">
      <header className="flex items-center gap-3 border-b border-border/70 px-6 py-4">
        <span
          aria-hidden
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl text-base font-bold ring-1 ring-inset",
            THEME_TONES[index % THEME_TONES.length],
          )}
        >
          {(((t.name as string) || "?").trim()[0] ?? "?").toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Assunto</p>
          <p className="truncate text-lg font-bold leading-tight">{(t.name as string) || "Assunto sem nome"}</p>
        </div>
        <QuietIconButton label="Fechar" onClick={onClose}>
          <IconX />
        </QuietIconButton>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {test}
        {recognize}
        {rest}
      </div>

      <footer className="flex items-center gap-2 border-t border-border/70 px-6 py-3">
        <Button variant="ghost" className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onDelete}>
          <IconTrash className="size-4" /> Excluir assunto
        </Button>
        <span className="ml-auto text-xs text-muted-foreground">Salvo no rascunho automaticamente</span>
        <Button onClick={onClose}>Pronto</Button>
      </footer>
    </div>
  );
}

/** O que está escolhido numa lista suspensa, à vista. */
function ChosenChips({ items, tone }: { items: string[]; tone: Tone }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((x) => (
        <Pill key={x} tone={tone}>
          {x}
        </Pill>
      ))}
    </div>
  );
}

const ALWAYS_ALLOWED = ["Responder com os materiais e dados do cliente", "Enviar as mensagens prontas liberadas", "Transferir para a equipe", "Encerrar a conversa"];

/** "O que ele pode fazer": ações liberadas para o agente todo. */
function StepActions({
  config,
  catalogs,
  onChange,
}: {
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const enabled = (config.enabledTools as string[]) ?? [];
  const on = enabled.filter((a) => ACTION_IDS.has(a));
  const opts = (config.actionOptions as { tags?: string[]; stageIds?: string[] } | undefined) ?? {};
  const tags = opts.tags ?? [];
  const stageIds = opts.stageIds ?? [];
  // Consultas que já estavam na lista continuam; só as ações mudam.
  const setActions = (actions: string[]) => onChange("enabledTools", [...enabled.filter((a) => !ACTION_IDS.has(a)), ...actions]);
  const setOpts = (patch: { tags?: string[]; stageIds?: string[] }) => onChange("actionOptions", { tags, stageIds, ...patch });
  const stageOptions = (catalogs.pipelines ?? []).flatMap((p) => p.stages.map((s) => ({ value: s.id, label: `${p.name} › ${s.name}` })));
  const themesWithOwn = ((config.themes as Array<Record<string, unknown>>) ?? []).filter((t) => ((t.allowedTools as string[]) ?? []).length > 0);

  const d4 = useAgentFormD4();
  const steps = useStepsClass();

  if (d4) {
    return (
      <div className={steps}>
        <CardD4 title="Sempre pode" description="Não precisa liberar.">
          <ul className="d4-ag-always">
            {ALWAYS_ALLOWED.map((x) => (
              <li key={x}>
                <IconCircleCheck aria-hidden />
                {x}
              </li>
            ))}
          </ul>
        </CardD4>
        <CardD4 title="Ações que você libera" description="Ele só faz quando o pedido ou as instruções do assunto pedirem. No teste, nada é executado de verdade.">
          {ACTION_DEFS.map((a) => {
            const checked = on.includes(a.id);
            return (
              <React.Fragment key={a.id}>
                <label className="d4-ag-swrow">
                  <Switch checked={checked} onCheckedChange={(v) => setActions(v ? [...on, a.id] : on.filter((x) => x !== a.id))} aria-label={a.label} />
                  <span>
                    {a.label}
                    <span className="d4-ag-hint">{a.hint}</span>
                  </span>
                </label>
                {checked && a.id === "add_tag" && (
                  <div className="d4-ag-indent">
                    <FieldD4 label="Etiquetas que ele pode usar" hint="Sem etiquetas escolhidas, ele só usa as citadas nas instruções.">
                      <MultiSelectPopover
                        label="Etiquetas que ele pode usar"
                        options={(catalogs.tags ?? []).map((t) => ({ value: t.name, label: t.name }))}
                        selected={tags}
                        onChange={(v) => setOpts({ tags: v })}
                      />
                      {(catalogs.tags ?? []).length > CHIPS_MAX && tags.length > 0 ? <p className="d4-ag-hint">Escolhidas: {tags.join(", ")}.</p> : null}
                    </FieldD4>
                  </div>
                )}
                {checked && a.id === "move_stage" && (
                  <div className="d4-ag-indent">
                    <FieldD4 label="Etapas para onde ele pode mover">
                      <MultiSelectPopover label="Etapas para onde ele pode mover" options={stageOptions} selected={stageIds} onChange={(v) => setOpts({ stageIds: v })} />
                      {stageIds.length === 0 ? (
                        <p className="d4-ag-warn">Escolha ao menos uma etapa: sem etapas ele não move.</p>
                      ) : stageOptions.length > CHIPS_MAX ? (
                        <p className="d4-ag-hint">Escolhidas: {stageIds.map((id) => stageOptions.find((o) => o.value === id)?.label ?? id).join(", ")}.</p>
                      ) : null}
                    </FieldD4>
                  </div>
                )}
              </React.Fragment>
            );
          })}
          {themesWithOwn.length > 0 && <p className="d4-ag-hint">Assuntos com lista própria: {themesWithOwn.map((t) => String(t.name ?? "")).join(", ")}.</p>}
        </CardD4>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SectionCard title="Sempre pode" description="Não precisa liberar.">
        <ul className="grid gap-2 sm:grid-cols-2">
          {ALWAYS_ALLOWED.map((x) => (
            <li key={x} className="flex items-center gap-2 text-sm">
              <IconCircleCheck className="size-4 shrink-0 text-emerald-500" /> {x}
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Ações que você libera" description="Ele só faz quando o pedido ou as instruções do assunto pedirem. No teste, nada é executado de verdade.">
        <div className="divide-y divide-border/60 rounded-xl border border-border/70">
          {ACTION_DEFS.map((a) => {
            const checked = on.includes(a.id);
            return (
              <div key={a.id} className="space-y-3 px-4 py-3">
                <label className="flex cursor-pointer items-center gap-3">
                  <IconChip icon={a.icon} tone={a.tone} size="sm" />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{a.label}</span>
                    <span className="block text-xs text-muted-foreground">{a.hint}</span>
                  </span>
                  <Switch checked={checked} onCheckedChange={(v) => setActions(v ? [...on, a.id] : on.filter((x) => x !== a.id))} />
                </label>
                {checked && a.id === "add_tag" && (
                  <div className="ml-10 space-y-1.5">
                    <MultiSelectPopover
                      label="Etiquetas que ele pode usar"
                      options={(catalogs.tags ?? []).map((t) => ({ value: t.name, label: t.name }))}
                      selected={tags}
                      onChange={(v) => setOpts({ tags: v })}
                    />
                    {tags.length === 0 ? (
                      <p className="text-xs text-amber-700 v2-dark:text-amber-400">Sem etiquetas escolhidas, ele só usa as citadas nas instruções.</p>
                    ) : (
                      <ChosenChips items={tags} tone="violet" />
                    )}
                  </div>
                )}
                {checked && a.id === "move_stage" && (
                  <div className="ml-10 space-y-1.5">
                    <MultiSelectPopover
                      label="Etapas para onde ele pode mover"
                      options={stageOptions}
                      selected={stageIds}
                      onChange={(v) => setOpts({ stageIds: v })}
                    />
                    {stageIds.length === 0 ? (
                      <p className="text-xs text-amber-700 v2-dark:text-amber-400">Escolha ao menos uma etapa: sem etapas ele não move.</p>
                    ) : (
                      <ChosenChips items={stageIds.map((id) => stageOptions.find((o) => o.value === id)?.label ?? id)} tone="teal" />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {themesWithOwn.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {themesWithOwn.length === 1 ? "1 assunto tem" : `${themesWithOwn.length} assuntos têm`} lista própria e não segue esta:{" "}
            {themesWithOwn.map((t) => String(t.name ?? "")).join(", ")}.
          </p>
        )}
      </SectionCard>
    </div>
  );
}

/** "Fora do escopo": assuntos que ele não trata e como recusa. */
function StepScope({ config, onChange }: { config: Record<string, unknown>; onChange: (path: string, value: unknown) => void }) {
  const scope = (config.scope as { message?: string; forbidden?: Array<Record<string, unknown>> } | undefined) ?? {};
  const forbidden = scope.forbidden ?? [];
  const d4 = useAgentFormD4();
  const steps = useStepsClass();
  const setSubjects = (v: string[]) =>
    onChange(
      "scope.forbidden",
      v.map((subject) => forbidden.find((f) => f.subject === subject) ?? { subject }),
    );
  const subjects = forbidden.map((f) => String(f.subject ?? "")).filter(Boolean);
  if (d4) {
    return (
      <div className={steps}>
        <div className="d4-callout d4-ag-callout">
          <IconShieldCheck aria-hidden />
          <p className="d4-callout-text">
            <strong>Ele já recusa sozinho</strong> contas e cálculos, conhecimentos gerais, programação, opiniões e dados internos da empresa. Se a
            mensagem mistura, responde só a parte do atendimento.
          </p>
        </div>
        <CardD4 title="Assuntos que ele não trata" description="Quando o cliente pedir um destes, ele não responde e transfere para a equipe (destino padrão).">
          <AddListD4 values={subjects} onChange={setSubjects} itemLabel="assunto" placeholder="Ex.: negociação de dívida" />
          <FieldD4 label="Mensagem para recusar" hint="Vazio: ele recusa com uma frase gentil própria.">
            <Textarea
              rows={2}
              value={scope.message ?? ""}
              onChange={(e) => onChange("scope.message", e.target.value)}
              placeholder="Ex.: Por aqui eu só consigo ajudar com o seu atendimento. Posso te ajudar com mais alguma coisa?"
            />
          </FieldD4>
        </CardD4>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <div className="flex gap-3 rounded-2xl border border-border bg-slate-50 px-5 py-4 v2-dark:bg-muted/40">
        <IconBan className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Ele já recusa sozinho</span> contas e cálculos, conhecimentos gerais,
          programação, opiniões e dados internos da empresa. Se a mensagem mistura, responde só a parte do atendimento.
        </p>
      </div>
      <SectionCard
        title="Assuntos que ele não trata"
        description="Quando o cliente pedir um destes, ele não responde e transfere para a equipe (destino padrão)."
      >
        <ChipInput
          values={subjects}
          onChange={setSubjects}
          placeholder="Ex.: negociação de dívida"
        />
      </SectionCard>
      <SectionCard title="Mensagem para recusar" description="Vazio: ele recusa com uma frase gentil própria.">
        <Textarea
          rows={3}
          value={scope.message ?? ""}
          onChange={(e) => onChange("scope.message", e.target.value)}
          placeholder="Ex.: Por aqui eu só consigo ajudar com o seu atendimento. Posso te ajudar com mais alguma coisa?"
        />
      </SectionCard>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 8 — Regras automáticas
// ─────────────────────────────────────────────────────────────────────────────

function StepRules({
  config,
  catalogs,
  onChange,
}: {
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const rules = (config.rules as Array<Record<string, unknown>>) ?? [];

  const addRule = () => {
    const id = `rule_${Date.now()}`;
    onChange("rules", [
      ...rules,
      {
        id,
        name: "Nova regra",
        enabled: true,
        order: rules.length,
        conditions: [{ type: "keywords", values: [] }],
        actions: [{ type: "send_message", message: "" }],
      },
    ]);
    return id;
  };

  const { confirm: confirmRemove, dialog: confirmRemoveDialog } = useConfirm();
  const removeRule = async (i: number) => {
    const ok = await confirmRemove({
      title: `Excluir o atalho "${String(rules[i]?.name ?? "")}"?`,
      description: "Sai do rascunho agora. Só vale no WhatsApp depois de publicar.",
      confirmLabel: "Excluir",
      destructive: true,
    });
    if (ok) onChange("rules", rules.filter((_, j) => j !== i));
  };

  const d4 = useAgentFormD4();
  const steps = useStepsClass();
  if (d4) {
    const themes = ((config.themes as Array<Record<string, unknown>>) ?? []).map((t) => ({ id: String(t.id), name: (t.name as string) ?? "Assunto" }));
    return (
      <div className={steps}>
        {confirmRemoveDialog}
        <RulesD4
          rules={rules}
          themes={themes}
          models={catalogs.messageTemplates}
          text={{
            destination: (v) => destinationLabel(v as { type?: string; id?: string } | undefined, catalogs),
            theme: (id) => themes.find((t) => t.id === id)?.name,
            model: (id) => catalogs.messageTemplates.find((m) => m.id === id)?.name,
          }}
          onChange={(v) => onChange("rules", v)}
          onAdd={addRule}
          onRemove={removeRule}
          renderDestination={(value, set) => (
            <DestinationPicker
              value={value as DestinationValue | undefined}
              catalogs={catalogs}
              agentTransferScope={!!(config.handoff as { transferScope?: string } | undefined)?.transferScope}
              onChange={set}
            />
          )}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {confirmRemoveDialog}
      {rules.map((rule, i) => {
        const conditions = (rule.conditions as Array<Record<string, unknown>>) ?? [];
        const actions = (rule.actions as Array<Record<string, unknown>>) ?? [];
        return (
          <Card key={String(rule.id) ?? i} className={cn(SURFACE, !rule.enabled && "opacity-70")}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-xs font-bold text-amber-700 ring-1 ring-inset ring-amber-100 v2-dark:bg-amber-500/15 v2-dark:text-amber-300 v2-dark:ring-amber-500/20">
                    {i + 1}
                  </span>
                  <Input
                    className="h-9 w-full max-w-sm"
                    aria-label="Nome do atalho"
                    value={(rule.name as string) ?? ""}
                    onChange={(e) => {
                      const next = rules.slice();
                      next[i] = { ...next[i], name: e.target.value };
                      onChange("rules", next);
                    }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={!!rule.enabled}
                    onCheckedChange={(v) => {
                      const next = rules.slice();
                      next[i] = { ...next[i], enabled: v };
                      onChange("rules", next);
                    }}
                  />
                  <QuietIconButton label={`Excluir o atalho ${(rule.name as string) || ""}`} danger onClick={() => removeRule(i)}>
                    <IconTrash />
                  </QuietIconButton>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-sm font-semibold">Sempre que</p>
                {conditions.map((c, ci) => (
                  <div key={ci} className="flex items-start gap-2">
                    <Select
                      value={(c.type as string) ?? "keywords"}
                      onValueChange={(v) => {
                        const next = rules.slice();
                        (next[i].conditions as Array<Record<string, unknown>>)[ci] = { type: v, values: [] };
                        onChange("rules", next);
                      }}
                    >
                      <SelectTrigger className="w-full sm:w-56">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CONDITION_TYPES.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {CONDITIONS_WITH_VALUES.has((c.type as string) ?? "keywords") ? (
                      <ChipInput
                        values={((c.values as string[]) ?? []).map(String)}
                        onChange={(v) => {
                          const next = rules.slice();
                          (next[i].conditions as Array<Record<string, unknown>>)[ci] = { ...c, values: v };
                          onChange("rules", next);
                        }}
                        placeholder={CONDITION_PLACEHOLDER[(c.type as string) ?? "keywords"] ?? "Valores"}
                      />
                    ) : (
                      <span className="flex-1" />
                    )}
                    <QuietIconButton
                      label="Remover"
                      onClick={() => {
                        const next = rules.slice();
                        (next[i].conditions as Array<Record<string, unknown>>).splice(ci, 1);
                        onChange("rules", next);
                      }}
                    >
                      <IconX />
                    </QuietIconButton>
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const next = rules.slice();
                    (next[i].conditions as Array<Record<string, unknown>>).push({ type: "keywords", values: [] });
                    onChange("rules", next);
                  }}
                >
                  <IconPlus className="size-4" /> e mais uma condição
                </Button>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold">então</p>
                {actions.map((a, ai) => (
                  <div key={ai} className="flex flex-col gap-2 rounded-lg border p-3">
                    <div className="flex items-start gap-2">
                      <Select
                        value={(a.type as string) ?? "send_message"}
                        onValueChange={(v) => {
                          const next = rules.slice();
                          (next[i].actions as Array<Record<string, unknown>>)[ai] = { type: v };
                          onChange("rules", next);
                        }}
                      >
                        <SelectTrigger className="w-56">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ACTION_TYPES.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <QuietIconButton
                        label="Remover"
                        onClick={() => {
                          const next = rules.slice();
                          (next[i].actions as Array<Record<string, unknown>>).splice(ai, 1);
                          onChange("rules", next);
                        }}
                      >
                        <IconX />
                      </QuietIconButton>
                    </div>
                    {a.type === "send_message" && (
                      <Textarea
                        placeholder="Mensagem"
                        value={(a.message as string) ?? ""}
                        onChange={(e) => {
                          const next = rules.slice();
                          (next[i].actions as Array<Record<string, unknown>>)[ai] = { ...a, message: e.target.value };
                          onChange("rules", next);
                        }}
                      />
                    )}
                    {a.type === "add_tag" && (
                      <Input
                        placeholder="Nome da etiqueta"
                        value={(a.tag as string) ?? ""}
                        onChange={(e) => {
                          const next = rules.slice();
                          (next[i].actions as Array<Record<string, unknown>>)[ai] = { ...a, tag: e.target.value };
                          onChange("rules", next);
                        }}
                      />
                    )}
                    {a.type === "send_message_model" && (
                      <Select
                        value={(a.modelId as string) ?? ""}
                        onValueChange={(v) => {
                          const next = rules.slice();
                          (next[i].actions as Array<Record<string, unknown>>)[ai] = { ...a, modelId: v };
                          onChange("rules", next);
                        }}
                      >
                        <SelectTrigger><SelectValue placeholder="Escolha a mensagem pronta…" /></SelectTrigger>
                        <SelectContent>
                          {catalogs.messageTemplates.map((m) => (
                            <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {(a.type === "handoff" || a.type === "set_theme") && (
                      <>
                        {a.type === "set_theme" && (
                          <Select
                            value={(a.themeId as string) ?? ""}
                            onValueChange={(v) => {
                              const next = rules.slice();
                              (next[i].actions as Array<Record<string, unknown>>)[ai] = { ...a, themeId: v };
                              onChange("rules", next);
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Escolher assunto" />
                            </SelectTrigger>
                            <SelectContent>
                              {((config.themes as Array<Record<string, unknown>>) ?? []).map((t) => (
                                <SelectItem key={String(t.id)} value={String(t.id)}>
                                  {(t.name as string) ?? "Assunto"}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        {a.type === "handoff" && (
                          <DestinationPicker
                            value={a.destination as DestinationValue | undefined}
                            catalogs={catalogs}
                            agentTransferScope={!!(config.handoff as { transferScope?: string } | undefined)?.transferScope}
                            onChange={(v) => {
                              const next = rules.slice();
                              (next[i].actions as Array<Record<string, unknown>>)[ai] = { ...a, destination: v };
                              onChange("rules", next);
                            }}
                          />
                        )}
                      </>
                    )}
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const next = rules.slice();
                    (next[i].actions as Array<Record<string, unknown>>).push({ type: "send_message", message: "" });
                    onChange("rules", next);
                  }}
                >
                  <IconPlus className="size-4" /> Ação
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
      <Button variant="ghost" onClick={() => addRule()}>
        <IconPlus className="size-4" /> Nova regra
      </Button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 9 — Saídas
// ─────────────────────────────────────────────────────────────────────────────

function StepOutputs({
  config,
  onChange,
}: {
  config: Record<string, unknown>;
  onChange: (path: string, value: unknown) => void;
}) {
  const fallback = getPath(config, "fallback", {}) as Record<string, unknown>;
  const d4 = useAgentFormD4();
  const steps = useStepsClass();
  const groundingOptions = [
    { value: "model", label: "Afirmação por afirmação (recomendado)" },
    { value: "rules", label: "Só números, datas e nomes" },
  ];

  return (
    <div className={steps}>
      <SectionCard title="Quando não souber">
        <Field label="Se não achar a informação nos materiais" hint="Vazio: passa para a equipe.">
          <Textarea
            value={((fallback.noSource as Record<string, unknown>)?.message as string) ?? ""}
            onChange={(e) => onChange("fallback.noSource.message", e.target.value)}
          />
        </Field>
        <Field
          label="Conferir cada resposta com os materiais"
          hint="“Afirmação por afirmação” pega também o que não tem número (“a instalação é gratuita”, recurso que não existe). Leva de 1 a 2 segundos a mais por resposta."
        >
          {d4 ? (
            <RadioCardsD4
              label="Conferir cada resposta com os materiais"
              value={(config.groundingCheck as string) === "rules" ? "rules" : "model"}
              onChange={(v) => onChange("groundingCheck", v)}
              options={groundingOptions}
            />
          ) : (
          <Segmented
            value={(config.groundingCheck as string) === "rules" ? "rules" : "model"}
            onChange={(v) => onChange("groundingCheck", v)}
            options={groundingOptions}
          />
          )}
        </Field>
        <Field label="Se o cliente não entender (“?”, “não entendi”)">
          <Segmented
            value={((fallback.confusion as Record<string, unknown> | undefined)?.action as string) === "handoff" ? "handoff" : "rephrase"}
            onChange={(v) => onChange("fallback.confusion.action", v)}
            options={[
              { value: "rephrase", label: "Refazer a pergunta" },
              { value: "handoff", label: "O agente decide (pode transferir)" },
            ]}
          />
        </Field>
        <Field label="Se der um erro" hint="Vazio: usa a mensagem de transferência.">
          <Textarea
            value={((fallback.error as Record<string, unknown>)?.message as string) ?? ""}
            onChange={(e) => onChange("fallback.error.message", e.target.value)}
          />
        </Field>
      </SectionCard>

      <SectionCard title="Se o cliente se irritar">
        <div className={d4 ? "d4-ag-swrow" : "flex items-center gap-3"}>
          <Switch
            checked={!!getPath(config, "sentiment.enabled", false)}
            onCheckedChange={(v) => onChange("sentiment.enabled", v)}
            id="sentiment"
          />
          <Label htmlFor="sentiment">Reagir quando o cliente se irritar</Label>
        </div>
        {!!getPath(config, "sentiment.enabled", false) && (
          <div className={d4 ? "d4-ag-pair" : "grid gap-4 md:grid-cols-2 pt-2"}>
            <Field label="A partir de">
              <Select
                value={(getPath(config, "sentiment.threshold", "dissatisfied") as string)}
                onValueChange={(v) => onChange("sentiment.threshold", v)}
              >
                <SelectTrigger><SelectValue placeholder="Escolha…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Qualquer sinal de insatisfação</SelectItem>
                  <SelectItem value="dissatisfied">Cliente insatisfeito</SelectItem>
                  <SelectItem value="angry">Cliente bravo</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="O que ele faz">
              <Select
                value={(getPath(config, "sentiment.action", "handoff") as string)}
                onValueChange={(v) => onChange("sentiment.action", v)}
              >
                <SelectTrigger><SelectValue placeholder="Escolha…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="handoff">Passar para a equipe</SelectItem>
                  <SelectItem value="notify_and_continue">Continuar atendendo</SelectItem>
                  <SelectItem value="log_only">Só registrar no rastro</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        )}
      </SectionCard>
      <AdvancedOptions count={3}>
      <SectionCard title="Quando ele para de insistir" description="Limites para conversas que não andam.">
        <div className={d4 ? "d4-ag-pair" : "grid gap-4 md:grid-cols-3"}>
          {[
            { path: "limits.maxCourtesyReplies", label: "Respostas a agradecimentos depois de encerrar", tooltip: "Quantas vezes ele responde a um obrigado depois que a conversa foi encerrada." },
            { path: "limits.nonsenseLimit", label: "Mensagens fora do assunto seguidas", tooltip: "Quantas mensagens fora do assunto (ou repetidas) ele aceita antes de agir." },
            { path: "limits.maxStalledExchanges", label: "Perguntas seguidas sem resolver", tooltip: "Quantas vezes seguidas ele pode responder só com outra pergunta (sem orientação, material ou dado novo) a uma resposta do cliente. Na seguinte, em vez de insistir, sai pela saída do assunto. 0 = desligado." },
          ].map((f) => (
            <Field key={f.path} label={f.label} tooltip={f.tooltip}>
              <Input
                type="number"
                value={String(getPath(config, f.path, 0) as number)}
                onChange={(e) => onChange(f.path, Number(e.target.value))}
              />
            </Field>
          ))}
          <Field label="Ao chegar nesse limite" tooltip="Avisar uma vez e parar de responder a esse tipo de mensagem, ou passar para a equipe.">
            <Select
              value={(getPath(config, "limits.nonsenseAction", "warn_and_silence") as string) || "warn_and_silence"}
              onValueChange={(v) => onChange("limits.nonsenseAction", v)}
            >
              <SelectTrigger><SelectValue placeholder="Escolha…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="warn_and_silence">Avisar e parar de responder</SelectItem>
                <SelectItem value="handoff">Passar para a equipe</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Ao passar das perguntas seguidas" tooltip="Sair pela saída do assunto (o departamento ou agente escolhido em “Para onde transferir” do assunto; sem destino no assunto, vale o padrão do agente) ou encerrar a conversa.">
            <Select
              value={(getPath(config, "limits.stalledExchangesAction", "handoff") as string) || "handoff"}
              onValueChange={(v) => onChange("limits.stalledExchangesAction", v)}
            >
              <SelectTrigger><SelectValue placeholder="Escolha…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="handoff">Sair pela saída do assunto</SelectItem>
                <SelectItem value="close">Encerrar a conversa</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </SectionCard>
      </AdvancedOptions>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 10 — Equipe e horários
// ─────────────────────────────────────────────────────────────────────────────

function LeadsHandoffCard({
  config,
  catalogs,
  onChange,
}: {
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const d4 = useAgentFormD4();
  const handoff = getPath(config, "handoff", {}) as Record<string, unknown>;
  const leads = (handoff.leads ?? {}) as { enabled?: boolean; roleIds?: string[]; userIds?: string[] };
  const dest = handoff.defaultDestination as { type?: string; id?: string } | undefined;
  const departmentId = dest?.type === "department" ? dest.id ?? "" : "";
  const members = catalogs.departmentMembers ?? [];
  const inDepartment = new Set(
    members.filter((m) => !departmentId || m.departmentId === departmentId).map((m) => m.userId),
  );
  const selectedRoles = leads.roleIds ?? [];
  const withRole = new Set(
    (catalogs.roleAssignments ?? [])
      .filter((a) => selectedRoles.includes(a.roleId))
      .map((a) => a.userId),
  );
  const people = (catalogs.users ?? []).filter((u) => {
    if (u.type !== "HUMAN") return false;
    if (selectedRoles.length > 0) return withRole.has(u.id) || inDepartment.has(u.id);
    return departmentId && members.length > 0 ? inDepartment.has(u.id) : true;
  });
  const setLeads = (patch: Partial<typeof leads>) =>
    onChange("handoff.leads", { roleIds: [], userIds: [], ...leads, ...patch });

  return (
    <SectionCard
      title="Distribuir no modo por leads"
      description="Só este agente. Desligado, o destino departamento segue a distribuição inteligente. Ligado, o sorteio usa o peso do modo por leads e só entra quem tem o papel escolhido — o cargo atribuído, não só quem está na tabela do departamento — e, se você marcar pessoas, só elas. A pessoa precisa estar no rodízio por leads com peso maior que zero. Horário e presença não entram nesse sorteio. Se ninguém tiver peso, o card fica sem responsável. Não entra em fila — fila de espera é só da distribuição inteligente."
    >
      <div className={d4 ? "d4-ag-swrow" : "flex items-center gap-3"}>
        <Switch
          checked={!!leads.enabled}
          onCheckedChange={(v) => setLeads({ enabled: v })}
          id="handoff-leads"
          aria-label="Distribuir no modo por leads"
        />
        <Label htmlFor="handoff-leads">Usar o modo por leads neste repasse</Label>
      </div>
      {leads.enabled && (
        <div className={d4 ? "d4-ag-stack" : "grid gap-4 md:grid-cols-2"}>
          <Field
            label="Papéis que podem receber"
            hint="Vazio: qualquer papel, desde que a pessoa esteja no departamento. O peso continua o do modo por leads."
          >
            <MultiSelectPopover
              label="Escolha os papéis"
              options={(catalogs.roles ?? []).map((r) => ({ value: r.id, label: r.name }))}
              selected={leads.roleIds ?? []}
              onChange={(v) => setLeads({ roleIds: v })}
            />
          </Field>
          <Field
            label="Pessoas do departamento"
            hint={
              selectedRoles.length > 0
                ? "A lista é quem tem o papel escolhido, mesmo fora do departamento, mais quem já está no departamento. Vazio: todas essas pessoas."
                : departmentId
                  ? "Vazio: todas as pessoas desse departamento. Escolha um papel para ver quem tem esse cargo."
                  : "Escolha o departamento no destino acima para ver só as pessoas dele."
            }
          >
            <MultiSelectPopover
              label="Escolha as pessoas"
              options={people.map((u) => ({ value: u.id, label: u.name || u.id }))}
              selected={leads.userIds ?? []}
              onChange={(v) => setLeads({ userIds: v })}
            />
          </Field>
        </div>
      )}
    </SectionCard>
  );
}

/**
 * Destino departamento: como a conversa entra nele e o que a transferência
 * leva. Padrão (da organização, seguir o departamento) = comportamento de
 * sempre; nada muda para quem não mexer aqui.
 */
function DepartmentHandoffCard({
  config,
  onChange,
}: {
  config: Record<string, unknown>;
  onChange: (path: string, value: unknown) => void;
}) {
  const handoff = getPath(config, "handoff", {}) as Record<string, unknown>;
  const leadsOn = !!(handoff.leads as { enabled?: boolean } | undefined)?.enabled;
  const mode = handoff.departmentDistribution === "department" || handoff.departmentDistribution === "tag_only" ? handoff.departmentDistribution : "org";
  const scope = handoff.transferScope === "conversation_only" ? "conversation_only" : "follow_department";
  const modeHint: Record<string, string> = {
    org: "Como sempre: vale a distribuição da página Distribuição. Com ela desligada, a conversa fica no departamento sem responsável.",
    department:
      "Distribui entre as pessoas do departamento sem depender do interruptor de outro modo da organização (como o passo “Executar distribuição” da automação). Sem ninguém disponível, a conversa espera na fila do departamento e o aviso de fila continua valendo.",
    tag_only: "Só marca o departamento na conversa e deixa sem responsável, esperando a equipe dele. Não distribui.",
  };
  return (
    <SectionCard
      title="Como a conversa entra no departamento"
      description="Vale quando o destino é um departamento. O departamento fica sempre gravado na conversa, mesmo quando a distribuição não escolhe ninguém."
    >
      {leadsOn && (
        <p className="text-xs text-muted-foreground">
          O modo por leads está ligado logo abaixo: ele manda na distribuição e a opção “Distribuição” daqui não entra.
        </p>
      )}
      <Field label="Distribuição" hint={modeHint[mode]}>
        <Segmented
          value={mode}
          onChange={(v) => onChange("handoff.departmentDistribution", v)}
          options={[
            { value: "org", label: "Da organização" },
            { value: "department", label: "Do departamento" },
            { value: "tag_only", label: "Só marcar o departamento" },
          ]}
        />
      </Field>
      <Field
        label="O que transferir"
        hint={
          mode === "tag_only"
            ? "Sem distribuição não há troca de responsável: esta opção não tem efeito."
            : scope === "conversation_only"
              ? "Troca só o responsável da conversa. O negócio e o contato ficam com o dono humano atual. Se o destino tiver a sua própria escolha de dono, a do destino vence."
              : "Vale o “manter dono do negócio” do cadastro do departamento. Se o destino tiver a sua própria escolha de dono, a do destino vence."
        }
      >
        <Segmented
          value={scope}
          onChange={(v) => onChange("handoff.transferScope", v)}
          options={[
            { value: "follow_department", label: "Seguir o departamento" },
            { value: "conversation_only", label: "Só a conversa" },
          ]}
        />
      </Field>
    </SectionCard>
  );
}

const TIMEZONES = [
  { value: "America/Sao_Paulo", label: "Brasília (UTC−3)" },
  { value: "America/Manaus", label: "Manaus (UTC−4)" },
  { value: "America/Cuiaba", label: "Cuiabá (UTC−4)" },
  { value: "America/Rio_Branco", label: "Rio Branco (UTC−5)" },
  { value: "America/Noronha", label: "Fernando de Noronha (UTC−2)" },
];
const OTHER_TIMEZONE = "__other__";

/** Fusos do Brasil numa lista; "Outro" abre o campo livre de sempre. */
function TimezoneSelectD4({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [other, setOther] = React.useState(() => !!value && !TIMEZONES.some((t) => t.value === value));
  return (
    <div className="d4-ag-dest">
      <Select
        value={other ? OTHER_TIMEZONE : value}
        onValueChange={(v) => {
          setOther(v === OTHER_TIMEZONE);
          if (v !== OTHER_TIMEZONE) onChange(v);
        }}
      >
        <SelectTrigger>
          <SelectValue placeholder="Escolha…" />
        </SelectTrigger>
        <SelectContent>
          {TIMEZONES.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label}
            </SelectItem>
          ))}
          <SelectItem value={OTHER_TIMEZONE}>Outro fuso</SelectItem>
        </SelectContent>
      </Select>
      {other && <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Ex.: Europe/Lisbon" aria-label="Nome do fuso" />}
    </div>
  );
}

function StepTeam({
  part,
  config,
  catalogs,
  onChange,
}: {
  /** D4: o horário fica em Canais e horários ("horario"); o resto, em Transferência ("equipe"). Sem valor, tudo. */
  part?: "horario" | "equipe";
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const d4 = useAgentFormD4();
  const steps = useStepsClass();
  const handoff = getPath(config, "handoff", {}) as Record<string, unknown>;
  const bh = getPath(config, "businessHours", null) as Record<string, unknown> | null;

  const hoursCard = (
      <SectionCard title="Horário de atendimento" description="Expediente da equipe. Fora dele, o agente segue respondendo; ao transferir ou avisar a fila, acrescenta quando a equipe volta. Também vale para a condição &quot;Fora do horário&quot; das regras.">
        <div className={d4 ? "d4-ag-swrow" : "flex items-center gap-3"}>
          <Switch
            checked={!!bh?.enabled}
            onCheckedChange={(v) =>
              onChange(
                "businessHours",
                v
                  ? { enabled: true, timezone: "America/Sao_Paulo", weekdays: [] }
                  : null,
              )
            }
            id="bh"
          />
          <Label htmlFor="bh">Usar horário de atendimento</Label>
        </div>
        {!!bh?.enabled && (
          <>
            <Field label="Fuso horário" tooltip="Fuso usado para calcular se está dentro do expediente.">
              {d4 ? (
                <TimezoneSelectD4 value={(bh.timezone as string) ?? ""} onChange={(v) => onChange("businessHours.timezone", v)} />
              ) : (
                <Input value={(bh.timezone as string) ?? ""} onChange={(e) => onChange("businessHours.timezone", e.target.value)} />
              )}
            </Field>
            {d4 && <WeekHoursD4 slots={(bh.weekdays as WeekSlot[]) ?? []} onChange={(next) => onChange("businessHours.weekdays", next)} />}
            <Field
              label="Aviso fora do horário"
              hint="Vai junto da transferência e do aviso de fila fora do expediente. {{horario}} vira os dias e horários abaixo; {{retorno}} vira quando a equipe volta (“na terça-feira, 13/10, às 08:00”), já pulando feriado e pausa. Vazio: “Nossa equipe atende {{horario}}. Sua mensagem fica registrada e seguimos com você {{retorno}}.”"
            >
              <Textarea value={(bh.offHoursMessage as string) ?? ""} onChange={(e) => onChange("businessHours.offHoursMessage", e.target.value)} />
            </Field>
            {!d4 && (
            <div className="space-y-2">
              {((bh.weekdays as Array<Record<string, unknown>>) ?? []).map((slot, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Select
                    value={String(slot.day ?? 1)}
                    onValueChange={(v) => {
                      const next = (bh.weekdays as Array<Record<string, unknown>>).slice();
                      next[i] = { ...next[i], day: Number(v) };
                      onChange("businessHours.weekdays", next);
                    }}
                  >
                    <SelectTrigger className="w-28">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WEEKDAYS.map((d, idx) => (
                        <SelectItem key={idx} value={String(idx)}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="time"
                    value={(slot.start as string) ?? "08:00"}
                    onChange={(e) => {
                      const next = (bh.weekdays as Array<Record<string, unknown>>).slice();
                      next[i] = { ...next[i], start: e.target.value };
                      onChange("businessHours.weekdays", next);
                    }}
                  />
                  <span>até</span>
                  <Input
                    type="time"
                    value={(slot.end as string) ?? "18:00"}
                    onChange={(e) => {
                      const next = (bh.weekdays as Array<Record<string, unknown>>).slice();
                      next[i] = { ...next[i], end: e.target.value };
                      onChange("businessHours.weekdays", next);
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      onChange(
                        "businessHours.weekdays",
                        (bh.weekdays as Array<Record<string, unknown>>).filter((_, j) => j !== i),
                      )
                    }
                  >
                    <IconTrash className="size-4" />
                  </Button>
                </div>
              ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  onChange("businessHours.weekdays", [
                    ...((bh.weekdays as Array<Record<string, unknown>>) ?? []),
                    { day: 1, start: "08:00", end: "18:00" },
                  ])
                }
              >
                <IconPlus className="size-4" /> Adicionar dia
              </Button>
            </div>
            )}
            <div className={d4 ? "d4-ag-swrow" : "flex items-start gap-3 rounded-md border p-3"}>
              <Switch
                checked={!!bh.holidaysClosed}
                onCheckedChange={(v) => onChange("businessHours.holidaysClosed", v)}
                id="bh-holidays"
              />
              <div className="space-y-0.5">
                <Label htmlFor="bh-holidays">Feriados nacionais sem expediente</Label>
                <p className="text-xs text-muted-foreground">
                  Ano-Novo, Carnaval, Sexta-feira Santa, Tiradentes, Dia do Trabalho, Corpus Christi, Independência, Nossa Senhora Aparecida, Finados, Proclamação da República, Consciência Negra e Natal. No feriado a equipe fica fora; o aviso diz o feriado e o próximo dia com equipe.
                </p>
              </div>
            </div>
            <TeamClosuresEditor
              closures={(bh.closures as Array<Record<string, unknown>>) ?? []}
              onChange={(next) => onChange("businessHours.closures", next)}
            />
          </>
        )}
      </SectionCard>
  );
  if (part === "horario") return hoursCard;

  const withSubject = (
    <Segmented
        value={(handoff.humanRequestWithSubject as string) === "transfer" ? "transfer" : "answer_first"}
        onChange={(v) => onChange("handoff.humanRequestWithSubject", v)}
        options={[
          { value: "answer_first", label: "Tentar resolver antes" },
          { value: "transfer", label: "Transferir direto" },
        ]}
      />
  );
  const withSubjectHint =
    (handoff.humanRequestWithSubject as string) === "transfer"
            ? "Transfere na hora, sem responder o assunto. O assunto vai no resumo para a equipe."
            : "Responde o assunto e oferece passar para a equipe se não resolver (texto “Oferta de atendente” em Mensagens automáticas). Se o cliente pedir de novo ou disser que não resolveu, transfere.";
  const whileQueued = (
    <Segmented
        value={(handoff.whileQueued as string) === "answer" ? "answer" : "notify"}
        onChange={(v) => onChange("handoff.whileQueued", v)}
        options={[
          { value: "notify", label: "Só avisar que está na fila" },
          { value: "answer", label: "Responder normalmente" },
        ]}
      />
  );
  const queuedMessage = (
    <Field
        label="Aviso de fila"
        hint="Vazio: “Você já está na fila de atendimento. Em instantes alguém da equipe continua com você por aqui.” Em “Responder normalmente”, se ele decidir transferir de novo, manda só este aviso."
      >
        <Textarea value={(handoff.queuedMessage as string) ?? ""} onChange={(e) => onChange("handoff.queuedMessage", e.target.value)} />
      </Field>
  );

  return (
    <div className={steps}>
      <SectionCard title="Para quem ele passa a conversa" description="Vale sempre que nenhum assunto ou atalho disser outro destino.">
        <Field label="Destino">
          <DestinationPicker
            value={handoff.defaultDestination as DestinationValue | undefined}
            catalogs={catalogs}
            agentTransferScope={!!handoff.transferScope}
            onChange={(v) => onChange("handoff.defaultDestination", v)}
            hideMessage
          />
          {!(handoff.defaultDestination as { id?: string } | undefined)?.id && (
            <p className="text-xs text-destructive">Obrigatório: sem isso, as transferências não chegam a ninguém.</p>
          )}
        </Field>
        <Field
          label="Etapa ao chamar a equipe"
          hint="Vazio: a transferência não muda a etapa do negócio. Com uma etapa, o card vai para ela antes de distribuir — no atalho, no pedido do agente e no sentimento. Não vale quando o destino é outro agente de IA."
        >
          <Select
            value={(typeof handoff.moveToStageId === "string" && handoff.moveToStageId) || "__none__"}
            onValueChange={(v) => onChange("handoff.moveToStageId", v === "__none__" ? "" : v)}
          >
            <SelectTrigger><SelectValue placeholder="Não mover" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Não mover</SelectItem>
              {(catalogs.pipelines ?? []).flatMap((p) =>
                (p.stages ?? []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{p.name} › {s.name}</SelectItem>
                )),
              )}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Mensagem ao passar para a equipe">
          <Textarea
            value={(handoff.message as string) ?? ""}
            onChange={(e) => onChange("handoff.message", e.target.value)}
          />
        </Field>
        {d4 && (
          <>
            <FieldD4
              label="Quando o cliente pede uma pessoa e já diz o assunto"
              hint={`Ex.: “quero falar com um atendente, não consigo emitir a segunda via”. ${withSubjectHint} Pedido sem assunto continua igual: o agente pergunta uma vez o que a pessoa precisa e transfere na mensagem seguinte.`}
            >
              {withSubject}
            </FieldD4>
            <FieldD4
              label="Se o cliente escrever enquanto espera na fila"
              hint="Depois de transferir, a conversa espera um atendente. Se o cliente escrever de novo e ninguém da equipe tiver assumido, a conversa volta para o agente."
            >
              {whileQueued}
            </FieldD4>
            {queuedMessage}
          </>
        )}
      </SectionCard>

      <DepartmentHandoffCard config={config} onChange={onChange} />

      <LeadsHandoffCard config={config} catalogs={catalogs} onChange={onChange} />

      <SectionCard
        title="Palavras que pedem uma pessoa"
        description="Numa mensagem curta (até 4 palavras), qualquer uma delas conta como pedido de atendente. Vale a palavra inteira: o plural ou uma palavra parecida não conta — se quiser, inclua o plural aqui. O atalho “Pedido de humano” usa esta lista junto com as palavras dele."
      >
        <ChipInput
          values={((handoff.humanRequestKeywords as string[]) ?? []).map(String)}
          onChange={(v) => onChange("handoff.humanRequestKeywords", v)}
          placeholder="atendente"
          inputLabel={d4 ? "Nova palavra que pede uma pessoa" : undefined}
        />
        <p className="text-xs text-muted-foreground">
          Tire daqui palavras que também aparecem em nomes de produtos, áreas ou serviços. Frases como “falar com atendente” e “falar com a equipe”
          valem sempre, mesmo com a lista vazia.
        </p>
      </SectionCard>

      {!d4 && (
      <SectionCard
        title="Quando o cliente pede uma pessoa e já diz o assunto"
        description="Ex.: “quero falar com um atendente, não consigo emitir a segunda via”. Pedido sem assunto continua igual: o agente pergunta uma vez o que a pessoa precisa e transfere na mensagem seguinte."
      >
        {withSubject}
        <p className="text-xs text-muted-foreground">
          {withSubjectHint}
        </p>
      </SectionCard>
      )}

      {!d4 && (
      <SectionCard
        title="Se o cliente escrever enquanto espera na fila"
        description="Depois de transferir, a conversa espera um atendente. Se o cliente escrever de novo e ninguém da equipe tiver assumido, a conversa volta para o agente."
      >
        {whileQueued}
        {queuedMessage}
      </SectionCard>
      )}

      <WaitEstimateCard
        value={handoff.waitEstimate as WaitEstimateValue | undefined}
        onChange={(key, v) => onChange(`handoff.waitEstimate.${key}`, v)}
        destinationType={(handoff.defaultDestination as { type?: string } | undefined)?.type}
        businessHoursEnabled={!!bh?.enabled}
        tabulations={catalogs.tabulations ?? []}
      />

      {!part && hoursCard}

      <SystemMessagesCard config={config} onChange={onChange} />
    </div>
  );
}

/**
 * Textos que o próprio motor escreve ao cliente (não o modelo). Vazio usa o
 * padrão; os padrões espelham `SYSTEM_MESSAGE_DEFAULTS` do backend.
 */
const SYSTEM_MESSAGES: Array<{ key: string; label: string; when: string; placeholder: string; max?: number }> = [
  { key: "materialAlreadySent", label: "Material já enviado", when: "O cliente pede de novo uma mensagem pronta enviada há pouco.", placeholder: "Te enviei esse material logo acima 👆 Se ficou alguma dúvida ou algo não funcionou, me conta que eu te ajudo." },
  { key: "attachmentAbove", label: "Arquivo já está acima", when: "Acrescentado quando a resposta fala de um arquivo que já foi enviado.", placeholder: "O arquivo que mencionei já está logo acima na conversa 👆" },
  { key: "mediaResent", label: "Reenvio de anexo", when: "O cliente diz que não recebeu o arquivo e ele é reenviado. {{anexo}} vira “o vídeo”, “a imagem”…", placeholder: "Reenviei {{anexo}} agora 👇 Se não aparecer, me avisa." },
  { key: "mediaResentAfterFailure", label: "Reenvio depois de falha", when: "Igual, quando o primeiro envio falhou. {{Anexo}} com inicial maiúscula.", placeholder: "{{Anexo}} não saiu da primeira vez. Estou reenviando agora 👇 Se não chegar, me avisa que eu chamo alguém da equipe." },
  { key: "mediaCannotSend", label: "Anexo não sai", when: "O envio falhou de novo; a conversa vai para a equipe.", placeholder: "Não estou conseguindo enviar {{anexo}} por aqui. Vou chamar alguém da equipe para te mandar por outro caminho." },
  { key: "mediaNotArriving", label: "Anexo não chega", when: "Já foi enviado duas vezes e o cliente segue sem receber; a conversa vai para a equipe.", placeholder: "Já enviei {{anexo}} duas vezes e ele não está chegando aí. Vou chamar alguém da equipe para te mandar por outro caminho." },
  { key: "humanRequestOffer", label: "Oferta de atendente", when: "O cliente pediu uma pessoa e disse o assunto; o agente respondeu e oferece a equipe se não resolver (opção “Tentar resolver antes”).", placeholder: "Se isso não resolver, me avise por aqui que eu te passo para alguém da equipe." },
  { key: "humanRequestAsk", label: "Pedido de atendente sem assunto", when: "O cliente pede uma pessoa sem dizer o assunto; a transferência vem na mensagem seguinte.", placeholder: "Claro! Antes de te passar para a equipe, me conta em uma frase o que você precisa, para eu encaminhar certo." },
  { key: "returnPromiseHandoff", label: "Promessa de retorno", when: "O modelo escreveu “vou verificar e te retorno” sem transferir: a frase é trocada por esta e a conversa vai para a equipe.", placeholder: "Preciso passar isso para um atendente da equipe que vai te ajudar agora." },
  { key: "loopWarning", label: "Mensagem repetida", when: "O cliente manda a mesma mensagem várias vezes seguidas.", placeholder: "Recebi a mesma mensagem algumas vezes. Se precisar de algo diferente, me conta com outras palavras." },
  { key: "identificationRetry", label: "Identificação não encontrada", when: "O cliente responde o pedido de identificação sem e-mail nem documento.", placeholder: "Não encontrei um e-mail ou documento na sua mensagem. Pode me enviar o e-mail ou o documento usado no cadastro?" },
  { key: "queueOutsideHours", label: "Fila fora do horário", when: "Quem escreve na fila fora do expediente, quando o “Aviso de fila” acima está vazio.", placeholder: "Você já está na fila de atendimento. Sua mensagem fica registrada e alguém da equipe continua com você por aqui no próximo horário de atendimento." },
  { key: "queueCancel", label: "Fila: cliente quer desistir", when: "Na fila, o cliente diz que quer cancelar ou desistir.", placeholder: "Padrão: texto pronto que registra o pedido para a equipe." },
  { key: "queueUpset", label: "Fila: cliente reclamando", when: "Na fila, o cliente reclama da espera.", placeholder: "Padrão: alterna textos de desculpa sem repetir o último." },
  { key: "queueCall", label: "Fila: cliente chamando", when: "Na fila, o cliente escreve “alô?”, “alguém?”, “?”.", placeholder: "Padrão: alterna textos de presença sem repetir o último." },
  { key: "queueAgain", label: "Fila: nova mensagem", when: "Na fila, o cliente escreve outra coisa.", placeholder: "Padrão: alterna textos de “recebido” sem repetir o último." },
  { key: "repeatAfterAnswer", label: "Resposta repetida (depois de explicar)", when: "A resposta sairia igual à anterior, que era uma explicação; ou o modelo não devolveu nada.", placeholder: "Ficou alguma dúvida sobre o que te passei? Me conta o que não ficou claro que eu explico de outro jeito." },
  { key: "stillHere", label: "Resposta repetida (depois de mensagem curta)", when: "O mesmo, quando a mensagem anterior do agente era curta (cumprimento, pergunta).", placeholder: "Estou por aqui! Me conta o que você precisa que eu te ajudo." },
  { key: "confusionRephrase", label: "Cliente não entendeu (refaz a pergunta)", when: "O cliente mostra que não entendeu (“?”, “como assim”) e a última mensagem do agente tinha uma pergunta. {{pergunta}} vira essa pergunta.", placeholder: "Desculpa, acho que não fui claro. {{pergunta}}" },
  { key: "confusionAsk", label: "Cliente não entendeu (sem pergunta)", when: "O mesmo, quando a última mensagem do agente não tinha pergunta.", placeholder: "Desculpa, acho que não fui claro. O que ficou confuso? Me conta que eu explico de outro jeito." },
  { key: "optionsPrompt", label: "Texto acima das opções", when: "Quando a resposta é longa demais para ir junto da lista de opções.", placeholder: "Escolha uma opção:" },
  { key: "deferralReply", label: "Cliente adiou (“chamo depois”)", when: "O cliente diz que vai falar depois ou que não pode agora. O agente responde isto, sem fecho nem botões, e encerra; a volta entra pela janela pós-encerramento.", placeholder: "Combinado! Quando puder, é só me chamar por aqui. 😊" },
  { key: "optionsButton", label: "Botão da lista de opções", when: "Botão que abre a lista (até 20 caracteres).", placeholder: "Ver opções", max: 20 },
];

const newClosureId = () => `pausa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

/**
 * Pausas da equipe (treinamento, convenção, evento): no período a equipe
 * fica fora do horário mesmo em dia útil; o agente continua respondendo e o
 * aviso de transferência/fila diz o motivo e quando a equipe volta.
 */
function TeamClosuresEditor({ closures, onChange }: { closures: Array<Record<string, unknown>>; onChange: (next: Array<Record<string, unknown>>) => void }) {
  const update = (i: number, patch: Record<string, unknown>) => {
    const next = closures.slice();
    next[i] = { ...next[i], ...patch };
    onChange(next);
  };
  const d4 = useAgentFormD4();
  if (d4) {
    return (
      <FieldD4
        label="Pausas da equipe"
        hint="Treinamento, convenção, evento interno: período em que ninguém da equipe atende. O agente segue respondendo; ao transferir ou avisar a fila, diz o motivo e quando a equipe volta. Fora do período, vale o horário normal."
        hintFirst
      >
        <div className="d4-ag-list">
          {closures.length === 0 && <p className="d4-ag-hint">Nenhuma pausa.</p>}
          {closures.map((c, i) => {
            const startsAt = (c.startsAt as string) ?? "";
            const endsAt = (c.endsAt as string) ?? "";
            return (
              <div key={(c.id as string) ?? i} className="d4-ag-sub">
                <FieldD4 label="Motivo">
                  <Input placeholder="Ex.: treinamento da equipe" value={(c.label as string) ?? ""} onChange={(e) => update(i, { label: e.target.value })} />
                </FieldD4>
                <div className="d4-ag-pair">
                  <FieldD4 label="Início da pausa">
                    <Input type="datetime-local" value={startsAt} onChange={(e) => update(i, { startsAt: e.target.value })} />
                  </FieldD4>
                  <FieldD4 label="Fim da pausa">
                    <Input type="datetime-local" value={endsAt} onChange={(e) => update(i, { endsAt: e.target.value })} />
                  </FieldD4>
                </div>
                {!!startsAt && !!endsAt && endsAt <= startsAt && <p className="d4-ag-err">O fim está antes do início.</p>}
                {(!startsAt || !endsAt) && <p className="d4-ag-hint">Sem início e fim, a pausa não vale.</p>}
                <button type="button" className="d4-btn d4-ag-add" data-variant="ghost" onClick={() => onChange(closures.filter((_, j) => j !== i))}>
                  <IconTrash aria-hidden />
                  <span>Remover pausa</span>
                </button>
              </div>
            );
          })}
          <Button onClick={() => onChange([...closures, { id: newClosureId(), label: "", startsAt: "", endsAt: "" }])}>
            <IconPlus aria-hidden />
            <span>Adicionar pausa</span>
          </Button>
        </div>
      </FieldD4>
    );
  }
  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="space-y-0.5">
        <Label>Pausas da equipe</Label>
        <p className="text-xs text-muted-foreground">
          Treinamento, convenção, evento interno: período em que ninguém da equipe atende. O agente segue respondendo; ao transferir ou avisar a fila, diz o motivo e quando a equipe volta. Fora do período, vale o horário normal.
        </p>
      </div>
      {closures.map((c, i) => {
        const startsAt = (c.startsAt as string) ?? "";
        const endsAt = (c.endsAt as string) ?? "";
        const inverted = !!startsAt && !!endsAt && endsAt <= startsAt;
        return (
          <div key={(c.id as string) ?? i} className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                className="h-9 min-w-48 flex-1"
                placeholder="Motivo (ex.: treinamento da equipe)"
                value={(c.label as string) ?? ""}
                onChange={(e) => update(i, { label: e.target.value })}
              />
              <Input type="datetime-local" className="h-9 w-auto" value={startsAt} onChange={(e) => update(i, { startsAt: e.target.value })} aria-label="Início da pausa" />
              <span className="text-sm">até</span>
              <Input type="datetime-local" className="h-9 w-auto" value={endsAt} onChange={(e) => update(i, { endsAt: e.target.value })} aria-label="Fim da pausa" />
              <Button variant="ghost" size="icon" aria-label="Remover pausa" onClick={() => onChange(closures.filter((_, j) => j !== i))}>
                <IconTrash className="size-4" />
              </Button>
            </div>
            {inverted && <p className="text-xs text-destructive">O fim está antes do início.</p>}
            {(!startsAt || !endsAt) && <p className="text-xs text-muted-foreground">Sem início e fim, a pausa não vale.</p>}
          </div>
        );
      })}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onChange([...closures, { id: newClosureId(), label: "", startsAt: "", endsAt: "" }])}
      >
        <IconPlus className="size-4" /> Adicionar pausa
      </Button>
    </div>
  );
}

function SystemMessagesCard({ config, onChange }: { config: Record<string, unknown>; onChange: (path: string, value: unknown) => void }) {
  const values = (getPath(config, "systemMessages", {}) as Record<string, string> | null) ?? {};
  const customized = SYSTEM_MESSAGES.filter((m) => (values[m.key] ?? "").trim()).length;
  const d4 = useAgentFormD4();
  const [editing, setEditing] = React.useState<string | null>(null);
  if (d4) {
    return (
      <CardD4
        wide
        title="Mensagens automáticas"
        description={`Textos que o próprio sistema escreve ao cliente em situações fixas (fila, reenvio de arquivo, repetição…). Vazio usa o padrão. ${customized > 0 ? `${customized} personalizada(s).` : "Todas no padrão."}`}
      >
        <ul className="d4-ag-syslist">
          {SYSTEM_MESSAGES.map((m) => {
            const value = values[m.key] ?? "";
            const open = editing === m.key;
            const common = { value, placeholder: m.placeholder, maxLength: m.max, autoFocus: true };
            return (
              <li key={m.key} className="d4-ag-sys">
                {open ? (
                  <FieldD4 label={m.label} hint={m.when}>
                    {m.max ? (
                      <Input {...common} onChange={(e) => onChange(`systemMessages.${m.key}`, e.target.value)} />
                    ) : (
                      <Textarea {...common} rows={2} onChange={(e) => onChange(`systemMessages.${m.key}`, e.target.value)} />
                    )}
                  </FieldD4>
                ) : (
                  <div className="d4-ag-syst">
                    <p className="d4-ag-strong">{m.label}</p>
                    <p className="d4-ag-hint">
                      {value.trim() || m.placeholder} {value.trim() ? <D4Badge tone="info">personalizada</D4Badge> : null}
                    </p>
                  </div>
                )}
                <button
                  type="button"
                  className="d4-btn"
                  data-variant="ghost"
                  aria-expanded={open}
                  aria-label={open ? `Pronto: ${m.label}` : `Editar ${m.label}`}
                  onClick={() => setEditing(open ? null : m.key)}
                >
                  {open ? "Pronto" : "Editar"}
                </button>
              </li>
            );
          })}
        </ul>
      </CardD4>
    );
  }
  return (
    <SectionCard
      title="Mensagens automáticas"
      description={`Textos que o próprio sistema escreve ao cliente em situações fixas (fila, reenvio de arquivo, repetição…). Vazio usa o padrão. ${customized > 0 ? `${customized} personalizada(s).` : "Todas no padrão."}`}
    >
      <div className="space-y-4">
        {SYSTEM_MESSAGES.map((m) => (
          <Field key={m.key} label={m.label} hint={m.when}>
            {m.max ? (
              <Input
                value={values[m.key] ?? ""}
                maxLength={m.max}
                placeholder={m.placeholder}
                onChange={(e) => onChange(`systemMessages.${m.key}`, e.target.value)}
              />
            ) : (
              <Textarea
                value={values[m.key] ?? ""}
                placeholder={m.placeholder}
                onChange={(e) => onChange(`systemMessages.${m.key}`, e.target.value)}
              />
            )}
          </Field>
        ))}
      </div>
    </SectionCard>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 11 — Encerrar e classificar
// ─────────────────────────────────────────────────────────────────────────────

function LossReasonSettings({
  config,
  catalogs,
  onChange,
}: {
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const d4 = useAgentFormD4();
  const loss = (getPath(config, "closure.lossReasons", {}) ?? {}) as { enabled?: boolean; reasonIds?: string[] };
  const set = (patch: Partial<typeof loss>) =>
    onChange("closure.lossReasons", { reasonIds: [], ...loss, ...patch });
  return (
    <SectionCard
      title="Motivo ao perder o negócio"
      description="Quando ele move o card para uma etapa de perdido, grava um motivo desta lista. Diga nas regras qual motivo usar em cada caso, com o nome exatamente como está aqui. Motivo fora da lista não é gravado. Desligado, a etapa muda e o motivo fica vazio."
    >
      <div className={d4 ? "d4-ag-swrow" : "flex items-center gap-3"}>
        <Switch
          checked={!!loss.enabled}
          onCheckedChange={(v) => set({ enabled: v })}
          id="loss-reasons"
          aria-label="Gravar motivo ao perder"
        />
        <Label htmlFor="loss-reasons">Gravar o motivo ao mover para Perdido</Label>
      </div>
      {loss.enabled && (
        <Field label="Motivos que ele pode usar" hint="Só estes. O texto gravado no card é o nome do motivo.">
          <MultiSelectPopover
            label="Escolha os motivos"
            options={(catalogs.lossReasons ?? []).map((r) => ({ value: r.id, label: r.name }))}
            selected={loss.reasonIds ?? []}
            onChange={(v) => set({ reasonIds: v })}
          />
        </Field>
      )}
    </SectionCard>
  );
}

function StepClosure({
  config,
  catalogs,
  onChange,
}: {
  config: Record<string, unknown>;
  catalogs: Catalogs;
  onChange: (path: string, value: unknown) => void;
}) {
  const d4 = useAgentFormD4();
  const steps = useStepsClass();
  const closure = getPath(config, "closure", {}) as Record<string, unknown>;
  const fieldUpdates = (closure.fieldUpdates as Array<{ entity: "contact" | "deal"; key: string; value: string }>) ?? [];

  const contactFields = (getPath(config, "contextFields.contact", []) as Array<{ key: string; label?: string; permissions: string[] }>) ?? [];
  const dealFields = (getPath(config, "contextFields.deal", []) as Array<{ key: string; label?: string; permissions: string[] }>) ?? [];
  const writableOptions = [
    ...contactFields.filter((f) => f.permissions.includes("write")).map((f) => ({
      entity: "contact" as const,
      key: f.key,
      label: `Contato · ${f.label ?? catalogs.contactCustomFields.find((c) => c.id === f.key)?.name ?? f.key}`,
    })),
    ...dealFields.filter((f) => f.permissions.includes("write")).map((f) => ({
      entity: "deal" as const,
      key: f.key,
      label: `Negócio · ${f.label ?? catalogs.dealCustomFields.find((c) => c.id === f.key)?.name ?? f.key}`,
    })),
  ];

  const setFieldUpdates = (next: typeof fieldUpdates) => onChange("closure.fieldUpdates", next);

  return (
    <div className={steps}>
      <SectionCard title="Despedida" description="O que ele manda ao encerrar a conversa.">
        <Field label="Mensagem de despedida" hint="Vazio: encerra sem mensagem.">
          <Textarea
            value={(closure.goodbyeMessage as string) ?? ""}
            onChange={(e) => onChange("closure.goodbyeMessage", e.target.value)}
          />
        </Field>
      </SectionCard>

      <LossReasonSettings config={config} catalogs={catalogs} onChange={onChange} />
      <InactivitySettings config={config} catalogs={catalogs} onChange={onChange} />
      <SummarySettings config={config} onChange={onChange} />
      <TabulationSettings config={config} catalogs={catalogs} onChange={onChange} />

      <AdvancedOptions count={5}>
      <SectionCard title="Usar o texto do disparo" description="Quando o cliente responde um modelo, o agente lê o texto que ficou no chat. Se a bolha só tiver o nome, busca o texto salvo do modelo e continua a partir da resposta, sem começar de novo.">
        <div className={d4 ? "d4-ag-swrow" : "flex items-center gap-3"}>
          <Switch
            checked={config.useDispatchText === true}
            onCheckedChange={(v) => onChange("useDispatchText", v)}
            id="useDispatchText"
          />
          <Label htmlFor="useDispatchText">Usar o texto do disparo</Label>
        </div>
      </SectionCard>
      <SectionCard title="Dados a gravar ao encerrar" description="Ao encerrar, ele atualiza estes dados do contato ou do negócio.">
        <div className={d4 ? "d4-ag-list" : "space-y-2"}>
          {fieldUpdates.map((fu, i) => (
            <div key={i} className={d4 ? "d4-ag-rrow" : "flex gap-2"}>
              <Select
                value={`${fu.entity}:${fu.key}`}
                onValueChange={(v) => {
                  const [entity, key] = v.split(":");
                  const next = fieldUpdates.slice();
                  next[i] = { ...next[i], entity: entity as "contact" | "deal", key };
                  setFieldUpdates(next);
                }}
              >
                <SelectTrigger className={d4 ? undefined : "w-64"} aria-label={d4 ? `Campo ${i + 1}: ${writableOptions.find((o) => o.entity === fu.entity && o.key === fu.key)?.label ?? "não escolhido"}` : undefined}>
                  <SelectValue placeholder="Campo…" />
                </SelectTrigger>
                <SelectContent>
                  {writableOptions.map((o) => (
                    <SelectItem key={`${o.entity}:${o.key}`} value={`${o.entity}:${o.key}`}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder="Novo valor"
                aria-label={d4 ? `Novo valor do campo ${i + 1}` : undefined}
                value={fu.value}
                onChange={(e) => {
                  const next = fieldUpdates.slice();
                  next[i] = { ...next[i], value: e.target.value };
                  setFieldUpdates(next);
                }}
              />
              <Button variant="ghost" size="icon" aria-label={d4 ? `Remover campo ${i + 1}` : undefined} onClick={() => setFieldUpdates(fieldUpdates.filter((_, j) => j !== i))}>
                <IconTrash className="size-4" />
              </Button>
            </div>
          ))}
          {writableOptions.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhum campo com permissão de atualizar. Libere a coluna “Atualizar” em O que ele sabe primeiro.
            </p>
          )}
          {writableOptions.length > 0 && (
            <Button
              variant="ghost"
              onClick={() => setFieldUpdates([...fieldUpdates, { entity: writableOptions[0].entity, key: writableOptions[0].key, value: "" }])}
            >
              <IconPlus className="size-4" /> Adicionar campo
            </Button>
          )}
        </div>
      </SectionCard>

      <SectionCard title="Continuar a automação ao encerrar" description="Se o atendimento começou por uma automação, ela continua do passo indicado.">
        <Field label="Id do passo da automação" hint="Vazio: nenhuma automação continua.">
          <Input
            value={(closure.nextAutomationStepId as string) ?? ""}
            onChange={(e) => onChange("closure.nextAutomationStepId", e.target.value || undefined)}
            placeholder="Opcional"
          />
        </Field>
      </SectionCard>

      <SectionCard title="Depois de encerrar" description="O que ele faz se o cliente escrever de novo pouco depois de encerrada a conversa.">
        <Field label="Por quantas horas uma nova mensagem continua a mesma conversa">
          <Input
            type="number"
            className={d4 ? "d4-ag-num" : undefined}
            value={String(closure.postCloseWindowHours ?? 6)}
            onChange={(e) => onChange("closure.postCloseWindowHours", Number(e.target.value))}
          />
        </Field>
        {POST_CLOSE_CASES.map((c) => {
          const behavior = (closure[c.key] as string) ?? c.fallback;
          const messages = (closure.postCloseMessages as Record<string, string> | undefined) ?? {};
          const withMessage = behavior === "short_reply" || behavior === "handoff";
          return (
            <div key={c.key} className={d4 ? "d4-ag-sub" : "space-y-2 rounded-xl border border-border/70 p-4"}>
              <Field label={c.label} tooltip={c.tooltip}>
                <Select value={behavior} onValueChange={(v) => onChange(`closure.${c.key}`, v)}>
                  <SelectTrigger className={d4 ? undefined : "w-full sm:w-[320px]"}>
                    <SelectValue placeholder="Escolha…" />
                  </SelectTrigger>
                  <SelectContent>
                    {POST_CLOSE_BEHAVIOR_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {withMessage && (
                <Field
                  label={behavior === "handoff" ? "Aviso ao transferir" : "Resposta"}
                  hint={
                    behavior === "handoff"
                      ? "Vazio: a mensagem de transferência de “Chamar a equipe”."
                      : "Vazio: “Por nada! Se precisar de algo novo, é só chamar.”"
                  }
                >
                  <Textarea value={messages[c.caseType] ?? ""} onChange={(e) => onChange(`closure.postCloseMessages.${c.caseType}`, e.target.value)} />
                </Field>
              )}
            </div>
          );
        })}
        {!!(closure.shortReplyMessage as string)?.trim() && (
          <div
            className={d4 ? "d4-callout d4-ag-callout" : "flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900 sm:flex-row sm:items-center v2-dark:border-amber-500/30 v2-dark:bg-amber-500/10 v2-dark:text-amber-200"}
            data-d4-tone={d4 ? "warning" : undefined}
          >
            <p className={d4 ? "d4-callout-text" : "flex-1"}>
              Resposta antiga, que não é mais usada: “{closure.shortReplyMessage as string}”. Se ela era para algum caso acima, copie para
              o campo dele e apague esta.
            </p>
            <Button variant="outline" size="sm" onClick={() => onChange("closure.shortReplyMessage", undefined)}>
              Apagar
            </Button>
          </div>
        )}
        <Field label="Pergunta com botões" hint="Vazio: “Você precisa de ajuda com algo novo?”. O botão “sim” segue o caso “pedido novo”; o “não”, o caso “agradeceu”. Resposta diferente vale como pedido novo — ele não pergunta de novo.">
          <Textarea
            value={((closure.postCloseQuestion as Record<string, unknown> | undefined)?.message as string) ?? ""}
            onChange={(e) => onChange("closure.postCloseQuestion.message", e.target.value)}
          />
        </Field>
        <div className={d4 ? "d4-ag-pair" : "grid gap-3 sm:grid-cols-2"}>
          <Field label="Botão “sim”">
            <Input
              maxLength={20}
              placeholder="Preciso de ajuda"
              value={((closure.postCloseQuestion as Record<string, unknown> | undefined)?.yesLabel as string) ?? ""}
              onChange={(e) => onChange("closure.postCloseQuestion.yesLabel", e.target.value)}
            />
          </Field>
          <Field label="Botão “não”">
            <Input
              maxLength={20}
              placeholder="Só agradecer"
              value={((closure.postCloseQuestion as Record<string, unknown> | undefined)?.noLabel as string) ?? ""}
              onChange={(e) => onChange("closure.postCloseQuestion.noLabel", e.target.value)}
            />
          </Field>
        </div>
      </SectionCard>
      </AdvancedOptions>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etapa 12 — Testar e publicar
// ─────────────────────────────────────────────────────────────────────────────

/** Normaliza executedActions/discardedActions (formato antigo achatado ou novo { action, label }). */
function normalizeActionEntry(entry: Record<string, unknown>): { action: Record<string, unknown>; label: string; reason?: string } {
  if (entry && typeof entry === "object" && "action" in entry && "label" in entry) {
    return entry as { action: Record<string, unknown>; label: string; reason?: string };
  }
  const type = typeof entry.type === "string" ? entry.type : "Ação";
  return { action: entry, label: type };
}

function formatCrmValue(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "object") {
    try {
      return JSON.stringify(v);
    } catch {
      return "[objeto]";
    }
  }
  return String(v);
}

const WAIT_METHOD_LABEL: Record<string, string> = {
  A: "ritmo medido na janela",
  B: "tempo fixo por atendimento (pouca amostra)",
};

/** Bloco "Previsão de espera" da justificativa: fila, disponíveis, ritmo, método e faixa. */
function WaitEstimateWhy({ facts }: { facts: WaitEstimateFacts }) {
  const sent = facts.outcome === "offer" || facts.outcome === "closed_message";
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <IconClock className="size-3.5" /> Previsão de espera
      </p>
      <ul className="list-inside list-disc rounded-lg bg-background px-3 py-2 text-[13px]">
        <li>Na fila à frente: {facts.ahead ?? 0} · atendentes disponíveis: {facts.agents ?? 0} · simultâneos por pessoa: {facts.concurrent ?? 1}</li>
        <li>Ritmo recente: {facts.samples ?? 0} atendimento(s) em {facts.windowMinutes ?? 60} min</li>
        {facts.state === "busy" ? (
          <>
            <li>Método: {WAIT_METHOD_LABEL[facts.method ?? "B"]}</li>
            <li>Cálculo: {facts.raw} min{facts.limited !== undefined && facts.limited !== facts.raw ? ` (ajustado para ${facts.limited} min)` : ""} → <strong>{facts.range}</strong></li>
          </>
        ) : (
          <li>{facts.state === "closed" ? "Fora do horário de atendimento: sem minutos." : "Ninguém disponível para calcular: sem minutos."}</li>
        )}
        <li>{sent ? "Aviso de espera enviado no lugar da mensagem de transferência." : "Sem aviso de espera (mensagem de transferência de sempre)."}{facts.origin === "cache" ? " Números do cache (até 45 s)." : ""}</li>
      </ul>
    </div>
  );
}

function WhyPanel({ result, onEditTheme, onEditRule }: {
  result: TestResult;
  onEditTheme?: () => void;
  onEditRule?: () => void;
}) {
  const executed = result.executedActions.map((a) => normalizeActionEntry(a as Record<string, unknown>));
  const discarded = result.discardedActions.map((a) => normalizeActionEntry(a as Record<string, unknown>));
  return (
    <div className="mt-2 space-y-3 rounded-xl border bg-muted/30 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-2.5 py-1 text-xs font-medium">
          <IconRoute className="size-3.5 text-muted-foreground" />
          Regra aplicada:{" "}
          <strong className="font-semibold">{result.appliedRuleName ?? result.appliedRuleId ?? "Nenhuma (o modelo decidiu)"}</strong>
        </span>
        {onEditRule && result.appliedRuleId && (
          <Button variant="ghost" size="sm" className="h-6 gap-1 px-2 text-xs" onClick={onEditRule}>
            Editar regra <IconArrowRight className="size-3" />
          </Button>
        )}
        <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-2.5 py-1 text-xs font-medium">
          <IconMessageCircle2 className="size-3.5 text-muted-foreground" />
          Assunto identificado:{" "}
          <strong className="font-semibold">{result.themeName ?? result.themeId ?? "Nenhum"}</strong>
        </span>
        {onEditTheme && result.themeId && (
          <Button variant="ghost" size="sm" className="h-6 gap-1 px-2 text-xs" onClick={onEditTheme}>
            Editar assunto <IconArrowRight className="size-3" />
          </Button>
        )}
        {result.handoff && <Badge variant="secondary">Passou para uma pessoa</Badge>}
        {result.closed && <Badge variant="secondary">Encerrou a conversa</Badge>}
        {result.expandedByLength && (
          <Badge variant="outline" className="gap-1 text-amber-600 border-amber-200 bg-amber-50">
            <IconAlertCircle className="size-3" />
            Resposta foi curta demais; modelo reconvidado com mais tokens
          </Badge>
        )}
        {result.tone && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-2.5 py-1 text-xs font-medium">
            <IconMoodSmile className="size-3.5 text-muted-foreground" />
            Tom: <strong className="font-semibold">{result.tone}</strong>
          </span>
        )}
        {result.responseLength && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-2.5 py-1 text-xs font-medium">
            <IconTextSize className="size-3.5 text-muted-foreground" />
            Tamanho: <strong className="font-semibold">{RESPONSE_LENGTH_LABELS[result.responseLength] ?? result.responseLength}</strong>
          </span>
        )}
      </div>

      {result.waitEstimate && <WaitEstimateWhy facts={result.waitEstimate} />}

      {result.globalRules && result.globalRules.length > 0 && (
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <IconListCheck className="size-3.5" /> Regras gerais enviadas
          </p>
          <ul className="list-inside list-disc rounded-lg bg-background px-3 py-2 text-[13px]">
            {result.globalRules.map((rule, i) => (
              <li key={i}>{rule}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <IconUser className="size-3.5" /> Cliente carregado
        </p>
        {result.crmContext?.contact && Object.keys(result.crmContext.contact).length > 0 ? (
          <ul className="space-y-1 rounded-lg bg-background px-3 py-2 text-[13px]">
            {Object.entries(result.crmContext.contact).map(([k, v]) => (
              <li key={k}>
                <span className="font-medium">{k}:</span>{" "}
                <span className="text-muted-foreground">{formatCrmValue(v).slice(0, 200)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg bg-background px-3 py-2 text-[13px] text-muted-foreground">Nenhum contato encontrado para esta conversa.</p>
        )}
      </div>

      <div>
        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <IconFile className="size-3.5" /> Negócio usado
        </p>
        {result.crmContext?.selectedDeal && Object.keys(result.crmContext.selectedDeal).length > 0 ? (
          <ul className="space-y-1 rounded-lg bg-background px-3 py-2 text-[13px]">
            {Object.entries(result.crmContext.selectedDeal).map(([k, v]) => (
              <li key={k}>
                <span className="font-medium">{k}:</span>{" "}
                <span className="text-muted-foreground">{formatCrmValue(v).slice(0, 200)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg bg-background px-3 py-2 text-[13px] text-muted-foreground">Nenhum negócio selecionado.</p>
        )}
        {result.dealSelectionReason && (
          <p className="mt-1 text-xs text-muted-foreground">
            <span className="font-medium">Por quê:</span> {result.dealSelectionReason}
          </p>
        )}
        {result.crmContext?.deals && result.crmContext.deals.length > 1 && !result.crmContext.selectedDeal && (
          <p className="mt-1 text-xs text-amber-600">
            {result.crmContext.deals.length} negócios abertos encontrados. Aguardando escolha do cliente.
          </p>
        )}
      </div>

      <div>
        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <IconBulb className="size-3.5" /> Por que respondeu isso
        </p>
        <p className="rounded-lg bg-background px-3 py-2 text-[13px]">{result.reason || "Sem motivo informado."}</p>
      </div>

      {result.toolCalls.length > 0 && (
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <IconTool className="size-3.5" /> Ferramentas chamadas
          </p>
          <ul className="space-y-1">
            {result.toolCalls.map((t, i) => (
              <li key={i} className="rounded-lg bg-background px-3 py-2 text-[13px]">
                <span className="font-medium">{toolLabel(t.toolName)}</span>
                <span className="text-muted-foreground"> → {JSON.stringify(t.result).slice(0, 160)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.ragChunks.length > 0 && (
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <IconFile className="size-3.5" /> Trechos dos materiais usados
          </p>
          <ul className="space-y-1">
            {result.ragChunks.map((c, i) => (
              <li key={i} className="rounded-lg bg-background px-3 py-2 text-[13px]">
                {c.docTitle && <span className="font-medium">{c.docTitle}: </span>}
                <span className="text-muted-foreground">{(c.text ?? "").slice(0, 220) || "(sem trecho)"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {executed.length > 0 && (
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <IconCheck className="size-3.5" /> Ações que seriam executadas
          </p>
          <ul className="space-y-1">
            {executed.map((a, i) => (
              <li key={i} className="rounded-lg bg-background px-3 py-2 text-[13px]">
                <span className="font-medium">{a.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {discarded.length > 0 && (
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <IconMoodSad2 className="size-3.5" /> Ações descartadas e o motivo
          </p>
          <ul className="space-y-1">
            {discarded.map((a, i) => (
              <li key={i} className="rounded-lg bg-background px-3 py-2 text-[13px]">
                <span className="font-medium">{a.label}</span>
                <span className="text-muted-foreground"> — {a.reason ?? "Não permitida neste contexto."}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.scrubbedFields && result.scrubbedFields.length > 0 && (
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-600">
            <IconAlertTriangle className="size-3.5" /> Informações removidas da resposta
          </p>
          <p className="rounded-lg bg-background px-3 py-2 text-[13px]">
            Um ou mais campos marcados apenas como "Ler" foram detectados no texto que o modelo gerou e removidos antes de serem enviados ao cliente.
          </p>
        </div>
      )}

      <p className="text-right text-[11px] text-muted-foreground">
        {result.inputTokens + result.outputTokens} tokens · {result.latencyMs}ms
      </p>
    </div>
  );
}

/** Começos de conversa do teste na D4: "oi" e exemplos dos assuntos do agente. */
function testStarters(config: Record<string, unknown>): string[] {
  const themes = (config.themes as Array<{ examples?: unknown; enabled?: boolean }> | undefined) ?? [];
  const examples = themes
    .filter((t) => t.enabled !== false)
    .map((t) => (Array.isArray(t.examples) ? String(t.examples[0] ?? "").trim() : ""))
    .filter(Boolean);
  return [...new Set(["oi", ...(examples.length ? examples : ["preciso de ajuda", "quero falar com alguém"])])].slice(0, 4);
}

/** "Por que respondeu isso" na D4 (protótipo `.ag-why`): o mesmo conteúdo do `WhyPanel`, em lista. */
function WhyD4({
  result: r,
  onEditTheme,
  onEditRule,
  onMaterials,
}: {
  result: TestResult;
  onEditTheme: (themeId: string) => void;
  onEditRule: () => void;
  onMaterials: () => void;
}) {
  const executed = r.executedActions.map((a) => normalizeActionEntry(a as Record<string, unknown>));
  const discarded = r.discardedActions.map((a) => normalizeActionEntry(a as Record<string, unknown>));
  const entries = (o?: Record<string, unknown> | null) => Object.entries(o ?? {}).map(([k, v]) => `${k}: ${formatCrmValue(v).slice(0, 200)}`);
  const contact = entries(r.crmContext?.contact);
  const deal = entries(r.crmContext?.selectedDeal);
  const deals = r.crmContext?.deals?.length ?? 0;
  const wait = r.waitEstimate;
  const rows: Array<[string, React.ReactNode[]]> = [
    ["Por quê", [r.reason || "Sem motivo informado."]],
    ["Atalho", [r.appliedRuleName ?? r.appliedRuleId ?? "Nenhum (o modelo decidiu)"]],
    ["Assunto", [r.themeName ?? r.themeId ?? "Nenhum assunto reconhecido"]],
    [
      "Materiais",
      r.ragChunks.length
        ? r.ragChunks.map((c) => `${c.docTitle ? `${c.docTitle}: ` : ""}${(c.text ?? "").slice(0, 220) || "(sem trecho)"}`)
        : ["Nenhum trecho usado."],
    ],
    ["Contato", contact.length ? contact : ["Nenhum contato encontrado para esta conversa."]],
    [
      "Negócio",
      [
        ...(deal.length ? deal : ["Nenhum negócio selecionado."]),
        ...(r.dealSelectionReason ? [r.dealSelectionReason] : []),
        ...(deals > 1 && !r.crmContext?.selectedDeal ? [`${deals} negócios abertos encontrados. Aguardando escolha do cliente.`] : []),
      ],
    ],
    ["Resultado", [r.handoff ? "Passou para a equipe" : r.closed ? "Encerrou a conversa" : "Respondeu o cliente"]],
    ["Regras gerais", r.globalRules ?? []],
    ["Tom", r.tone ? [r.tone] : []],
    ["Tamanho", r.responseLength ? [RESPONSE_LENGTH_LABELS[r.responseLength] ?? r.responseLength] : []],
    ["Consultas", r.toolCalls.map((t) => `${toolLabel(t.toolName)} → ${JSON.stringify(t.result).slice(0, 160)}`)],
    ["Ações", executed.map((a) => a.label)],
    ["Ações descartadas", discarded.map((a) => `${a.label} — ${a.reason ?? "Não permitida neste contexto."}`)],
    ["Espera na fila", wait ? [<WaitEstimateWhy key="wait" facts={wait} />] : []],
    [
      "Avisos",
      [
        ...(r.expandedByLength ? ["Resposta foi curta demais; o modelo foi chamado de novo com mais espaço."] : []),
        ...(r.scrubbedFields?.length
          ? ["Campos marcados apenas como “Ler” apareceram no texto do modelo e foram removidos antes de ir ao cliente."]
          : []),
      ],
    ],
    ["Uso", [`${r.inputTokens + r.outputTokens} tokens · ${r.latencyMs} ms`]],
  ];
  return (
    <div className="d4-ag-whyp">
      <dl className="d4-ag-why">
        {rows
          .filter(([, values]) => values.length > 0)
          .map(([label, values]) => (
            <React.Fragment key={label}>
              <dt>{label}</dt>
              <dd>
                {values.map((v, i) => (
                  <div key={i}>{v}</div>
                ))}
              </dd>
            </React.Fragment>
          ))}
      </dl>
      <div className="d4-ag-whygo">
        {r.appliedRuleId ? (
          <button type="button" className="d4-btn" data-variant="ghost" onClick={onEditRule}>
            Ajustar o atalho
          </button>
        ) : null}
        {r.themeId ? (
          <button type="button" className="d4-btn" data-variant="ghost" onClick={() => onEditTheme(r.themeId!)}>
            Ajustar o assunto
          </button>
        ) : null}
        <button type="button" className="d4-btn" data-variant="ghost" onClick={onMaterials}>
          Ver materiais
        </button>
      </div>
    </div>
  );
}

/**
 * Teto de gasto do agente. Passou do teto: a conversa vai para a equipe
 * (mensagem de transferência) até virar o dia/mês no fuso do horário de
 * atendimento. 0 ou vazio = sem teto.
 */
function SpendingCapCard({
  config,
  onChange,
  model,
}: {
  config: Record<string, unknown>;
  onChange: (path: string, value: unknown) => void;
  /** Modelo escolhido: avisa quando o preço é desconhecido ou informado pela organização. */
  model?: CatalogModelOption;
}) {
  const d4 = useAgentFormD4();
  const costNotice = modelCostNotice(model, d4);
  const cap = (getPath(config, "costCap", null) as { maxUsdPerDay?: number; maxUsdPerMonth?: number } | null) ?? null;
  const tokens = Number(getPath(config, "dailyTokenCap", 0) ?? 0);
  const setCap = (key: "maxUsdPerDay" | "maxUsdPerMonth", raw: string) => {
    const value = Math.max(0, Number(raw.replace(",", ".")) || 0);
    const next = { maxUsdPerDay: cap?.maxUsdPerDay ?? 0, maxUsdPerMonth: cap?.maxUsdPerMonth ?? 0, action: "handoff", [key]: value };
    onChange("costCap", next.maxUsdPerDay > 0 || next.maxUsdPerMonth > 0 ? next : null);
  };
  return (
    <SectionCard
      title="Limite de gasto"
      description="Passou do limite, o agente para de responder e passa a conversa para a equipe até virar o dia ou o mês (no fuso do horário de atendimento). Vazio ou 0: sem limite. O gasto é estimado pelo preço do modelo escolhido."
    >
      <div className={d4 ? "d4-ag-g3" : "grid gap-4 md:grid-cols-3"}>
        <Field label="US$ por dia">
          <Input inputMode="decimal" value={cap?.maxUsdPerDay ? String(cap.maxUsdPerDay) : ""} placeholder="Sem limite" onChange={(e) => setCap("maxUsdPerDay", e.target.value)} />
        </Field>
        <Field label="US$ por mês">
          <Input inputMode="decimal" value={cap?.maxUsdPerMonth ? String(cap.maxUsdPerMonth) : ""} placeholder="Sem limite" onChange={(e) => setCap("maxUsdPerMonth", e.target.value)} />
        </Field>
        <Field label="Tokens por dia">
          <Input
            inputMode="numeric"
            value={tokens > 0 ? String(tokens) : ""}
            placeholder="Sem limite"
            onChange={(e) => onChange("dailyTokenCap", Math.max(0, Math.floor(Number(e.target.value.replace(/\D/g, "")) || 0)))}
          />
        </Field>
      </div>
      {costNotice && (
        <p className={d4 ? "d4-ag-hint" : "flex items-start gap-1.5 text-xs text-amber-600"}>
          {!d4 && <IconAlertCircle className="mt-0.5 size-3.5 shrink-0" />}
          {costNotice}
        </p>
      )}
    </SectionCard>
  );
}

function StepTestPublish({
  agentId,
  dirty,
  catalogs,
  onSave,
  onGoToTheme,
  onGoToRule,
  compact = false,
  agentName = "",
}: {
  agentId: string;
  /** Nome no topo do "WhatsApp" do teste. */
  agentName?: string;
  dirty: boolean;
  catalogs: Catalogs;
  /** Versão estreita, fixa ao lado das seções. */
  compact?: boolean;
  onSave: () => Promise<void>;
  onGoToTheme?: (themeId: string) => void;
  onGoToRule?: (ruleId: string) => void;
}) {
  const [message, setMessage] = React.useState("");
  const [openWhyId, setOpenWhyId] = React.useState<string | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const chat = useTestChat({ agentId, dirty, contacts: catalogs.contacts, onSave, testAgent });
  const { turns, testing, contactOptions, contactId: testContactId, setContactId: setTestContactId, setContactSearch, model: testModel, setModel: setTestModel } = chat;

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, testing]);

  const runTest = (choice?: string) => chat.send(choice ?? message, choice === undefined ? () => setMessage("") : undefined);

  const restart = () => {
    chat.restart();
    setOpenWhyId(null);
  };

  const contactPicker = (
    <MultiSelectPopover
      label="Testar como: cliente sem cadastro"
      searchPlaceholder="Buscar contato do CRM…"
      options={contactOptions}
      single
      value={testContactId}
      onValueChange={setTestContactId}
      onSearchQueryChange={setContactSearch}
      searchable
      width={300}
      triggerClassName="w-full"
    />
  );

  const modelPicker = (
    <Select value={testModel || "__agent__"} onValueChange={(v) => setTestModel(v === "__agent__" ? "" : v)}>
      <SelectTrigger aria-label="Modelo do teste" className="h-9 text-[13px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__agent__">Modelo do agente</SelectItem>
        {catalogs.models.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            Testar com {m.name}
            {m.priceSource === "unknown" ? " (preço desconhecido)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const clock = (t: ChatTurn) => {
    const ms = Number(t.id.slice(2));
    return Number.isFinite(ms) ? new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
  };
  const initials =
    agentName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "IA";

  // Visual de WhatsApp no celular: quem testa é o cliente (verde, à direita);
  // o agente responde à esquerda, como o cliente vai ver.
  const phone = (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-[36px] border-[10px] border-neutral-900 bg-neutral-900 shadow-xl",
        compact ? "flex-1" : "mx-auto h-[720px] w-full max-w-[420px]",
      )}
    >
      <div className="flex items-center gap-2.5 rounded-t-[26px] bg-[#075E54] px-3 py-2.5 text-white">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-xs font-bold text-[#053d36]">
          {initials}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold">{agentName || "Agente"}</p>
          <p className="text-[11px] text-white/80">{testing ? "digitando…" : "online · teste"}</p>
        </div>
        <D4Tip>
          <button
            type="button"
            onClick={restart}
            disabled={turns.length === 0}
            aria-label="Recomeçar a conversa"
            title="Recomeçar"
            className="rounded-full p-1.5 text-white/90 hover:bg-white/10 disabled:opacity-40"
          >
            <IconRefresh className="size-4" />
          </button>
        </D4Tip>
      </div>

      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto bg-[#EFEAE2] px-3 py-3">
        <p className="mx-auto mb-1 rounded-md bg-[#FFF3C4] px-2.5 py-1 text-center text-[11px] text-[#54656F] shadow-sm">
          Teste com o rascunho. Nada é enviado a clientes.
        </p>
        {turns.length === 0 && !testing && (
          <div className="m-auto space-y-2 text-center">
            <p className="rounded-lg bg-white/80 px-3 py-1.5 text-xs text-[#54656F]">Escreva como se fosse o cliente, ou comece por aqui:</p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {["oi", "preciso de ajuda", "quero falar com alguém"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setMessage(s)}
                  className="rounded-full bg-white px-3 py-1 text-xs text-[#111B21] shadow-sm hover:bg-[#F5F6F6]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((t) => (
          <React.Fragment key={t.id}>
            <div className="flex justify-end">
              <div className="max-w-[82%] rounded-lg rounded-tr-none bg-[#D9FDD3] px-2.5 pb-1 pt-1.5 text-[13.5px] leading-snug text-[#111B21] shadow-sm">
                <span className="whitespace-pre-line">{t.userMessage}</span>
                <span className="ml-2 inline-flex translate-y-0.5 items-center gap-0.5 whitespace-nowrap text-[10px] text-[#667781]">
                  {clock(t)}
                  <IconChecks className="size-3.5 text-[#53BDEB]" />
                </span>
              </div>
            </div>
            {t.result?.chosenOption && t.result.chosenOption !== t.userMessage.trim() && (
              <p className="-mt-1 self-end px-1 text-right text-[10.5px] text-[#54656F]">Entendido como a opção “{t.result.chosenOption}”</p>
            )}
            {t.result && (
              <div className="flex flex-col items-start gap-1">
                <div className="max-w-[88%]">
                  {t.result.voiceText?.trim() ? (
                    <div className="mb-1 rounded-lg rounded-tl-none bg-white px-2.5 pb-1 pt-1.5 text-[13.5px] leading-snug text-[#111B21] shadow-sm">
                      <span className="mb-0.5 block text-[10.5px] font-semibold uppercase tracking-wide text-[#008069]">Áudio · texto que seria falado</span>
                      <span className="whitespace-pre-line">{t.result.voiceText}</span>
                    </div>
                  ) : null}
                  <div className="rounded-lg rounded-tl-none bg-white px-2.5 pb-1 pt-1.5 text-[13.5px] leading-snug text-[#111B21] shadow-sm">
                    <span className="whitespace-pre-line">
                      {(t.result.interactive?.body ?? t.result.reply) || <span className="italic text-[#667781]">(sem resposta ao cliente)</span>}
                    </span>
                    <span className="ml-2 inline-block translate-y-0.5 whitespace-nowrap text-[10px] text-[#667781]">{clock(t)}</span>
                  </div>
                  {t.result.materialText?.trim() ? (
                    <div className="mt-1 rounded-lg rounded-tl-none bg-white px-2.5 pb-1 pt-1.5 text-[13.5px] leading-snug text-[#111B21] shadow-sm">
                      <span className="whitespace-pre-line">{t.result.materialText}</span>
                    </div>
                  ) : null}
                  {t.result.interactive && (
                    <WhatsAppButtons
                      labels={t.result.interactive.labels}
                      kind={t.result.interactive.kind}
                      onPick={t.id === turns[turns.length - 1]?.id && !testing ? (label) => void runTest(label) : undefined}
                    />
                  )}
                </div>
                <p className="px-1 text-[10.5px] text-[#54656F]">
                  {[
                    t.result.themeName ? `Assunto: ${t.result.themeName}` : "Sem assunto",
                    t.result.appliedRuleName ? `Atalho: ${t.result.appliedRuleName}` : null,
                    (t.result.ragChunks?.length ?? 0) > 0 ? `leu ${t.result.ragChunks!.length} trecho(s)` : null,
                    t.result.handoff ? "passou para a equipe" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <button
                  type="button"
                  onClick={() => setOpenWhyId(openWhyId === t.id ? null : t.id)}
                  className="flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-primary shadow-sm hover:bg-white"
                >
                  <IconBulb className="size-3" />
                  Por que respondeu isso?
                  <IconChevronDown className={cn("size-3 transition-transform", openWhyId === t.id && "rotate-180")} />
                </button>
                {openWhyId === t.id && (
                  <div className="w-full rounded-xl bg-white p-1 shadow-sm">
                    <WhyPanel
                      result={t.result}
                      onEditTheme={t.result.themeId && onGoToTheme ? () => onGoToTheme(t.result!.themeId!) : undefined}
                      onEditRule={t.result.appliedRuleId && onGoToRule ? () => onGoToRule(t.result!.appliedRuleId!) : undefined}
                    />
                  </div>
                )}
              </div>
            )}
            {t.error && (
              <div className="flex justify-start">
                <div className="max-w-[88%] rounded-lg rounded-tl-none border border-destructive/30 bg-[#FDECEC] px-2.5 py-1.5 text-[13px] text-destructive shadow-sm">
                  Não consegui responder: {t.error}
                </div>
              </div>
            )}
          </React.Fragment>
        ))}
        {testing && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-lg rounded-tl-none bg-white px-3 py-2.5 shadow-sm">
              <span className="size-1.5 animate-bounce rounded-full bg-[#8696A0] [animation-delay:-0.2s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-[#8696A0] [animation-delay:-0.1s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-[#8696A0]" />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 rounded-b-[26px] bg-[#F0F2F5] px-2 py-2">
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Mensagem"
          onKeyDown={(e) => e.key === "Enter" && !testing && void runTest()}
          disabled={testing}
          aria-label="Mensagem de teste"
          className="h-10 min-w-0 flex-1 rounded-full bg-white px-4 text-sm text-[#111B21] outline-none placeholder:text-[#8696A0]"
        />
        <button
          type="button"
          onClick={() => void runTest()}
          disabled={testing || !message.trim()}
          aria-label="Enviar"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#00A884] text-white disabled:opacity-50"
        >
          <IconSend className="size-4" />
        </button>
      </div>
    </div>
  );

  if (compact) {
    return (
      <div className="flex h-full min-h-0 flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold">Testar agora</p>
          <div className="min-w-0 flex-1">{contactPicker}</div>
        </div>
        {modelPicker}
        {phone}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SectionCard
        title="Conversa de teste"
        description="Converse como se fosse o cliente, sem afetar clientes reais. Depois de cada resposta, veja em “Por que respondeu isso?” como ele decidiu."
      >
        <div className="mx-auto grid w-full max-w-[420px] gap-2">
          {contactPicker}
          {modelPicker}
        </div>
        {phone}
      </SectionCard>
    </div>
  );
}
