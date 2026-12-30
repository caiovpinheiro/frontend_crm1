import type { Department } from "@/features/conversations-settings/hooks/use-departments";
import type { DistributionSettings } from "@/features/distribution/api";
import type {
  DistributionResponsibleDto,
  PendingDistributionDto,
} from "@/features/distribution/types";

export interface DistPeriod {
  from: string;
  to: string;
}

export type DistTab = "aovivo" | "departamentos" | "equipe" | "cobertura" | "historico";

/** Ordem e nome de todas as abas da tela; só aparecem as que têm painel em `tab-registry.tsx`. */
export const DIST_TAB_ORDER: readonly { id: DistTab; label: string }[] = [
  { id: "aovivo", label: "Ao vivo" },
  { id: "departamentos", label: "Departamentos" },
  { id: "equipe", label: "Equipe" },
  { id: "cobertura", label: "Cobertura" },
  { id: "historico", label: "Histórico" },
];

/** `?tab=` aceita o vocabulário novo e o antigo (links e redirects que já existem). */
const TAB_ALIASES: Record<string, DistTab> = {
  aovivo: "aovivo",
  queue: "aovivo",
  departamentos: "departamentos",
  equipe: "equipe",
  team: "equipe",
  cobertura: "cobertura",
  coverage: "cobertura",
  historico: "historico",
  logs: "historico",
};

export function parseDistTab(raw: string | null | undefined): DistTab | null {
  return raw ? (TAB_ALIASES[raw] ?? null) : null;
}

/**
 * Tudo o que um painel recebe do casco. Cada painel da etapa 2 (Departamentos,
 * Cobertura, Histórico) usa isto e os hooks de `@/features/distribution/hooks`.
 */
export interface DistTabContext {
  /** Abre a tela (regra da navegação); é também a única condição da janela do Expediente, na Cobertura. */
  canOpen: boolean;
  canManage: boolean;
  /** Pode abrir Configurações › Equipe › Departamentos (onde os membros mudam). */
  canOpenTeamDepartments: boolean;
  currentUserId: string | null;
  currentUserImage: string | null;
  responsibles: DistributionResponsibleDto[];
  /** Hora do último dado de responsáveis (relógio da aba Ao vivo). */
  responsiblesUpdatedAt: number;
  pending: PendingDistributionDto[];
  /** Total da fila no servidor; `undefined` enquanto não chegou (nunca "0" provisório). */
  pendingTotal: number | undefined;
  pendingNextCursor: string | null;
  pendingLoading: boolean;
  /** Erro ao carregar a fila (`null` = sem erro): nunca mostrar "Fila zerada" nesse caso. */
  pendingError: Error | null;
  refetchPending: () => void;
  departments: Department[];
  settings: DistributionSettings | undefined;
  /** Interruptor geral (`settings.enabled`, padrão ligado). */
  enabled: boolean;
  /** Modo da organização: Inteligente ou Por Leads. */
  mode: "smart" | "leads";
  /** Visualização de Equipe, Histórico e Departamentos: só olha, não muda o motor (`mode`). */
  viewMode: "smart" | "leads";
  setViewMode: (view: "smart" | "leads") => void;
  /** "Pausar atualização" da aba Ao vivo (para polling e SSE; só vale com a aba Ao vivo aberta). */
  paused: boolean;
  setPaused: (paused: boolean) => void;
  /** Departamento escolhido no cabeçalho da aba Ao vivo (`null` = todos; volta a todos ao trocar de aba). */
  liveDept?: string | null;
  /** Período (AAAA-MM-DD, vazio = todo o período): vale para o Histórico e para os números de Por Leads. */
  period: DistPeriod;
  setPeriod: (period: DistPeriod) => void;
  openSimulate: () => void;
  goTab: (tab: DistTab) => void;
}
