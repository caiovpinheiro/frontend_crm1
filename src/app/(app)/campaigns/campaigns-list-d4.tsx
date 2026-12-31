"use client";

/**
 * Lista de Campanhas na nova interface (D4) — protótipo d4-m2.js
 * (`vCampaigns`/`campCard`): 4 indicadores, aviso de canal desconectado,
 * busca + chips de status e cartões com 4 números. Ordenar, a alternância
 * Cartões/Tabela, Excluir e o seletor Automações/Campanhas já existiam no
 * CRM e ficam (decisões D1, D4, D7, D13, D15 do levantamento). Duplicar,
 * Arquivar e o canal e-mail do protótipo precisam do backend e ficam fora.
 */
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { D4ViewSeg } from "@/components/crm/d4/d4-segment-chips";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconArrowsSort,
  IconBan,
  IconBrandInstagram,
  IconBrandWhatsapp,
  IconCalendarTime,
  IconChecks,
  IconCircleCheck,
  IconClock,
  IconCopy,
  IconDots,
  IconEye,
  IconLayoutGrid,
  IconLayoutList,
  IconLoader2,
  IconMail,
  IconMessage2,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlug,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSend,
  IconSpeakerphone,
  IconTrash,
  IconUsers,
  IconUsersGroup,
  IconWorld,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import type { CardsTableView } from "@/components/automations/view-toggle";
import { D4Badge, D4Kpi, D4Menu, D4State } from "@/components/crm/d4";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useOrganization } from "@/hooks/use-organization";
import type { CampaignListItem, CampaignStatus } from "@/features/campaigns/types";
import {
  anomalies,
  isDeletable,
  isPausable,
  isResumable,
  isSendingLike,
  nf,
  rate,
  SORT_KEYS,
  SORT_LABEL,
  type CampaignSortKey,
} from "@/features/campaigns/viz";
import { CAMPAIGN_STATUS_FILTERS } from "@/features/campaigns/constants";

/** Na D4 a página é maior: 25/50/100, padrão 50 (como a lista de Agentes). */
export const CAMPAIGNS_D4_PER_PAGE = [25, 50, 100] as const;
export const CAMPAIGNS_D4_DEFAULT_PER_PAGE = 50;

/** Canal WhatsApp fora do ar com campanha ativa ou agendada nele (aviso D5). */
export type ChannelDownNotice = { name: string; detail?: string | null };

export interface CampaignsListD4Props {
  rows: CampaignListItem[];
  /** Todas as campanhas (KPIs e contagens dos chips); `undefined` carregando. */
  kpiItems?: CampaignListItem[];
  loading: boolean;
  /** 403 na consulta principal, sem dado carregado: estado "sem acesso" no lugar do erro. */
  denied?: boolean;
  error: string | null;
  onRetry: () => void;
  query: string;
  onQueryChange: (q: string) => void;
  /** "" = todas; senão um `CampaignStatus` (mesmos valores do clássico). */
  filter: string;
  onFilterChange: (f: string) => void;
  /** Há busca ou filtro aplicado (decide entre "nenhuma ainda" e "nenhum resultado"). */
  filtered: boolean;
  sortKey: CampaignSortKey;
  onSortChange: (k: CampaignSortKey) => void;
  view: CardsTableView;
  onViewChange: (v: CardsTableView) => void;
  total: number;
  page: number;
  lastPage: number;
  onPageChange: (page: number) => void;
  perPage: number;
  onPerPageChange: (n: number) => void;
  pendingId: string | null;
  onPause: (c: CampaignListItem) => void;
  onResume: (c: CampaignListItem) => void;
  onDelete: (c: CampaignListItem) => void;
  /** `dataUpdatedAt` da lista (0 = ainda nada). */
  updatedAt: number;
  onRefresh: () => void;
  refreshing: boolean;
  channelDown: ChannelDownNotice | null;
}

const hrefOf = (c: CampaignListItem) => `/campaigns/${c.number ?? c.id}`;

/** Selo por status — "Com erro" no lugar de "Falhou" (decisão D16, só na D4). */
const BADGES: Record<CampaignStatus, { label: string; tone?: "info" | "success" | "warning" | "danger"; icon: TablerIcon }> = {
  DRAFT: { label: "Rascunho", icon: IconPencil },
  SCHEDULED: { label: "Agendada", tone: "info", icon: IconCalendarTime },
  PROCESSING: { label: "Processando", tone: "info", icon: IconLoader2 },
  SENDING: { label: "Enviando", tone: "info", icon: IconSend },
  PAUSED: { label: "Pausada", tone: "warning", icon: IconPlayerPause },
  COMPLETED: { label: "Concluída", tone: "success", icon: IconCircleCheck },
  CANCELLED: { label: "Cancelada", icon: IconBan },
  FAILED: { label: "Com erro", tone: "danger", icon: IconAlertCircle },
};

export function StatusBadge({ status }: { status: CampaignStatus }) {
  const meta = BADGES[status];
  const Icon = meta.icon;
  return (
    <D4Badge tone={meta.tone} icon={<Icon aria-hidden />}>
      {meta.label}
    </D4Badge>
  );
}

/** Ícone do tile pelo provedor do canal (sem canal: alto-falante). */
function channelIcon(c: CampaignListItem) {
  const p = (c.channel?.provider ?? "").toUpperCase();
  if (!c.channel) return IconSpeakerphone;
  if (p.includes("WHATSAPP") || p.includes("META") || p.includes("BAILEYS")) return IconBrandWhatsapp;
  if (p.includes("INSTAGRAM")) return IconBrandInstagram;
  if (p.includes("MAIL")) return IconMail;
  return IconWorld;
}

/** `{Canal} · {Mensagem} · {Público}` — linha de descrição do cartão. */
export function goalLine(c: CampaignListItem): string {
  const channel = c.channel?.name ?? (c.useLastConversationChannel ? "Último canal conversado" : "Sem canal");
  const message =
    c.type === "TEXT"
      ? "Texto livre"
      : c.type === "AUTOMATION"
        ? "Automação"
        : c.templateName
          ? `Template ${c.templateName}`
          : "Template";
  const audience = c.segment?.name ?? "Público por filtros";
  return `${channel} · ${message} · ${audience}`;
}

const two = (n: number) => String(n).padStart(2, "0");

function relDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const now = new Date();
  const hm = `${two(d.getHours())}:${two(d.getMinutes())}`;
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, now)) return `hoje às ${hm}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return `ontem às ${hm}`;
  const dm = `${two(d.getDate())}/${two(d.getMonth() + 1)}`;
  const year = d.getFullYear() === now.getFullYear() ? "" : `/${d.getFullYear()}`;
  return `${dm}${year} às ${hm}`;
}

/** "Começou hoje às 14:05", "Agendada para 22/12 às 09:00"… */
export function whenLabel(c: CampaignListItem): string {
  switch (c.status) {
    case "SCHEDULED":
      return `Agendada para ${relDate(c.scheduledAt)}`;
    case "COMPLETED":
      return `Enviada ${relDate(c.completedAt ?? c.startedAt)}`;
    case "CANCELLED":
      return `Cancelada ${relDate(c.updatedAt ?? c.createdAt)}`;
    case "DRAFT":
      return `Editada ${relDate(c.updatedAt ?? c.createdAt)}`;
    default:
      return c.startedAt ? `Começou ${relDate(c.startedAt)}` : `Criada ${relDate(c.createdAt)}`;
  }
}

function footLine(c: CampaignListItem): string {
  const first = c.createdBy?.name?.split(" ")[0];
  return first ? `${whenLabel(c)} · ${first}` : whenLabel(c);
}

/** Flag de erro/falha do cartão (motivo da falha pede backend: só a contagem). */
function flagOf(c: CampaignListItem): { tone: "danger" | "warning"; text: string } | null {
  if (c.status === "FAILED") {
    const n = c.failedCount || 0;
    return { tone: "danger", text: n > 0 ? `${nf(n)} ${n === 1 ? "contato" : "contatos"} sem receber` : "O envio falhou" };
  }
  const [anomaly] = anomalies(c);
  if (anomaly) return { tone: "warning", text: anomaly };
  if ((c.failedCount || 0) > 0) {
    const n = c.failedCount;
    return { tone: "warning", text: `${nf(n)} ${n === 1 ? "falha" : "falhas"} de envio` };
  }
  return null;
}

const started = (c: CampaignListItem) => (c.sentCount || 0) + (c.failedCount || 0) > 0;

export function CampaignsListD4(props: CampaignsListD4Props) {
  const { rows, kpiItems, loading, error, query, filter, total, page, lastPage } = props;
  // No celular a lista é sempre em cartões (como nas outras telas D4).
  const router = useRouter();
  const phone = useMediaQuery("(max-width: 760px)");
  const view = phone ? "cards" : props.view;
  // Nome da organização: o mesmo que o CRM já usa no menu lateral (GET /api/organization).
  const orgName = useOrganization().data?.name;

  const counts = React.useMemo(() => {
    const map: Partial<Record<CampaignStatus, number>> = {};
    for (const c of kpiItems ?? []) map[c.status] = (map[c.status] ?? 0) + 1;
    return map;
  }, [kpiItems]);

  const updatedTime = props.updatedAt
    ? new Date(props.updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : null;

  const newButton = (
    <Link href="/campaigns/new" className="d4-btn d4-tk-new" data-d4-cta>
      <IconPlus aria-hidden />
      <span>Nova campanha</span>
    </Link>
  );

  const about = orgName ? `Disparos em massa por WhatsApp · ${orgName}` : "Disparos em massa por WhatsApp";
  const inProgress = (counts.SENDING ?? 0) + (counts.PROCESSING ?? 0);
  const searchField = (
    <label className="d4-search d4-ag-search">
      <IconSearch aria-hidden />
      <input
        type="search"
        value={query}
        onChange={(e) => props.onQueryChange(e.target.value)}
        placeholder={phone ? "Buscar campanha, template ou segmento" : "Buscar campanha…"}
        aria-label="Buscar campanha por nome ou segmento"
        autoComplete="off"
      />
    </label>
  );
  const statusOptions = CAMPAIGN_STATUS_FILTERS.map((f) => ({
    id: f.value as string,
    label: f.value === "FAILED" ? "Com erro" : f.label,
    icon: f.value ? BADGES[f.value as CampaignStatus]?.icon : undefined,
    count: f.value === "" ? kpiItems?.length : kpiItems ? (counts[f.value as CampaignStatus] ?? 0) : undefined,
  }));

  let body: React.ReactNode;
  if (loading) {
    body = (
      <div className="d4-ag-cards d4-cpn-cards" aria-hidden>
        {[1, 2, 3].map((i) => (
          <D4Skeleton key={i} className="d4-ag-sk d4-ag-sk-card" />
        ))}
      </div>
    );
  } else if (props.denied && rows.length === 0) {
    body = <D4DeniedState to="a Campanhas" />;
  } else if (error && rows.length === 0) {
    body = (
      <D4State
        kind="error"
        icon={IconAlertTriangle}
        title="Não foi possível carregar as campanhas"
        text={error}
        actions={
          <button type="button" className="d4-btn" onClick={props.onRetry}>
            Tentar de novo
          </button>
        }
      />
    );
  } else if (total === 0 && !props.filtered) {
    body = (
      <D4State
        icon={IconSpeakerphone}
        title="Nenhuma campanha por aqui"
        text="Envie uma mensagem para muitos contatos de uma vez, com template aprovado e público escolhido por você."
        actions={newButton}
      />
    );
  } else if (rows.length === 0) {
    body = (
      <D4State
        icon={IconSearch}
        title={query.trim() ? `Nenhuma campanha para “${query.trim()}”` : "Nenhuma campanha com este status"}
        text="Tente outro termo ou veja todas as campanhas."
        actions={
          <button
            type="button"
            className="d4-btn"
            onClick={() => {
              props.onQueryChange("");
              props.onFilterChange("");
            }}
          >
            Limpar filtros
          </button>
        }
      />
    );
  } else if (view === "tabela") {
    body = <CampaignsTableD4 {...props} />;
  } else {
    body = (
      <ul className="d4-ag-cards d4-cpn-cards" aria-label="Campanhas">
        {rows.map((c) => (
          <CampaignCardD4
            key={c.id}
            campaign={c}
            pending={props.pendingId === c.id}
            onPause={props.onPause}
            onResume={props.onResume}
            onDelete={props.onDelete}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page d4-cpn-page min-w-0 overflow-auto" aria-busy={loading}>
        <D4PageHeader
          as="header"
          title="Campanhas"
          hint={about}
          standard={{
            phoneGap: 16,
            phoneSubtitle: about,
            summary: kpiItems
              ? {
                  items: [
                    <><strong>{nf(kpiItems.length)}</strong> {kpiItems.length === 1 ? "campanha" : "campanhas"}</>,
                    <><strong>{nf(inProgress)}</strong> em andamento</>,
                  ],
                }
              : undefined,
            ...(phone
              ? null
              : {
                  search: searchField,
                  shortcuts: <D4HeaderChips label="Filtrar por status" options={statusOptions} value={filter} onChange={props.onFilterChange} />,
                  views: <D4ViewSeg value={view} onChange={props.onViewChange} />,
                  refresh: {
                    label: "Atualizar campanhas",
                    onRefresh: props.onRefresh,
                    refreshing: props.refreshing,
                    status: "Atualizando campanhas",
                    tip: updatedTime ? `Atualizar · atualizado às ${updatedTime}` : "Atualizar",
                  },
                }),
            secondary: (
              <Link href="/campaigns/segments" className="d4-btn d4-cpn-seg" data-d4-sec>
                <IconUsersGroup aria-hidden />
                <span>Segmentos</span>
              </Link>
            ),
            primary: newButton,
            menu: (
              <D4Menu
                label={phone ? "Visualização e ordem" : "Mais ações"}
                menuLabel={phone ? "Visualização, ordem e seção" : "Ordem e seção"}
                icon={phone ? undefined : IconDots}
                align="end"
                items={[
                  ...(phone
                    ? [
                        { group: "Visualização", label: "Cartões", icon: IconLayoutGrid, checked: view === "cards", radio: true, onSelect: () => props.onViewChange("cards") },
                        { group: "Visualização", label: "Tabela", icon: IconLayoutList, checked: view === "tabela", radio: true, onSelect: () => props.onViewChange("tabela") },
                      ]
                    : []),
                  ...SORT_KEYS.map((k) => ({
                    group: "Ordenar por",
                    label: SORT_LABEL[k],
                    icon: IconArrowsSort,
                    checked: props.sortKey === k,
                    radio: true,
                    onSelect: () => props.onSortChange(k),
                  })),
                  { group: "Seção", label: "Automações", icon: IconSpeakerphone, onSelect: () => router.push("/automations") },
                ]}
              />
            ),
          }}
        />

        <>
            <div className="d4-ag-body">
              {loading ? (
                <span className="d4-sr" role="status">
                  Carregando campanhas…
                </span>
              ) : null}
              {props.channelDown ? <ChannelCallout notice={props.channelDown} /> : null}
              <Kpis items={kpiItems} />

              {phone ? (
                <div className="d4-ag-tools d4-cpn-tools">
                  {searchField}
                  <div className="d4-ag-filters d4-cpn-chips" role="group" aria-label="Filtrar por status">
                    {statusOptions.map((o) => (
                      <button key={o.id || "all"} type="button" className="d4-tchip" aria-pressed={filter === o.id} onClick={() => props.onFilterChange(o.id)}>
                        {o.icon ? <o.icon aria-hidden /> : null}
                        {o.label} {o.count === undefined ? null : <span className="d4-ag-n">{nf(o.count)}</span>}
                      </button>
                    ))}
                  </div>
                  <div className="d4-cpn-end">
                    {updatedTime ? (
                      <span className="d4-meta d4-cpn-upd" suppressHydrationWarning>
                        Atualizado às {updatedTime}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className="d4-btn"
                      disabled={props.refreshing}
                      aria-label={props.refreshing ? "Atualizando campanhas" : "Atualizar campanhas"}
                      title={updatedTime ? `Atualizar · atualizado às ${updatedTime}` : "Atualizar"}
                      onClick={props.onRefresh}
                    >
                      <IconRefresh aria-hidden />
                      <span>Atualizar</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {body}
            </div>
            <PaginationGlass
              variant="d4"
              total={total}
              entityLabel="campanhas"
              entitySingular="campanha"
              page={page}
              lastPage={lastPage}
              canPrev={page > 1}
              canNext={page < lastPage}
              onPrev={() => props.onPageChange(page - 1)}
              onNext={() => props.onPageChange(page + 1)}
              perPage={props.perPage}
              perPageOptions={CAMPAIGNS_D4_PER_PAGE}
              onPerPageChange={props.onPerPageChange}
            />
        </>
      </main>
    </div>
  );
}

/** 4 indicadores do protótipo; entrega sobre os enviados; leitura e respostas sobre os entregues, como no protótipo. */
function Kpis({ items }: { items?: CampaignListItem[] }) {
  const s = React.useMemo(() => {
    let sent = 0;
    let delivered = 0;
    let read = 0;
    let replied = 0;
    let failed = 0;
    for (const c of items ?? []) {
      sent += c.sentCount || 0;
      delivered += c.deliveredCount || 0;
      read += c.readCount || 0;
      replied += c.repliedCount || 0;
      failed += c.failedCount || 0;
    }
    return { sent, delivered, read, replied, failed, total: items?.length ?? 0 };
  }, [items]);
  const dash = !items;
  return (
    <section className="d4-ag-kpis d4-cpn-kpis" aria-label="Resumo das campanhas">
      <D4Kpi
        icon={<IconSend />}
        label="Mensagens enviadas"
        value={dash ? "—" : nf(s.sent)}
        hint={dash ? null : `em ${nf(s.total)} ${s.total === 1 ? "campanha" : "campanhas"}`}
      />
      <D4Kpi
        icon={<IconChecks />}
        label="Taxa de entrega"
        value={dash ? "—" : `${rate(s.delivered, s.sent)}%`}
        hint={dash ? null : `${nf(s.delivered)} entregues · ${nf(s.failed)} falhas`}
      />
      <D4Kpi
        icon={<IconEye />}
        label="Taxa de leitura"
        value={dash ? "—" : `${rate(s.read, s.delivered)}%`}
        hint={dash ? null : `${nf(s.read)} lidas`}
      />
      <D4Kpi
        icon={<IconMessage2 />}
        label="Respostas"
        value={dash ? "—" : nf(s.replied)}
        hint={dash ? null : `${rate(s.replied, s.delivered)}% dos entregues`}
      />
    </section>
  );
}

/** Aviso D5: canal fora do ar com campanha ativa ou agendada nele. */
function ChannelCallout({ notice }: { notice: ChannelDownNotice }) {
  return (
    <section className="d4-callout d4-cpn-callout" data-d4-tone="warning" role="status" aria-label="Canal desconectado">
      <IconPlug aria-hidden />
      <div>
        <p className="d4-callout-title">{notice.name} desconectado</p>
        <p className="d4-callout-text">
          {notice.detail ? `${notice.detail}. ` : ""}
          Há campanha ativa ou agendada neste canal: reconecte para os envios continuarem.
        </p>
      </div>
      <div className="d4-au-cacts">
        <Link className="d4-btn" href="/settings/channels">
          <IconRefresh aria-hidden />
          <span>Reconectar</span>
        </Link>
      </div>
    </section>
  );
}

function CampaignMenu({
  campaign: c,
  onDelete,
}: {
  campaign: CampaignListItem;
  onDelete: (c: CampaignListItem) => void;
}) {
  return (
    <D4Menu
      className="d4-ag-more"
      label={`Mais ações de ${c.name}`}
      icon={IconDots}
      menuLabel={`Ações de ${c.name}`}
      items={[
        {
          label: "Excluir campanha",
          icon: IconTrash,
          separated: true,
          disabled: !isDeletable(c),
          onSelect: () => onDelete(c),
        },
      ]}
    />
  );
}

/** Ícones do rodapé do cartão (protótipo): Duplicar (sem API: desligado) e Excluir (desligado onde o CRM não permite; a confirmação vem da tela). */
function CardIconActions({ campaign: c, onDelete }: { campaign: CampaignListItem; onDelete: (c: CampaignListItem) => void }) {
  return (
    <>
      <D4Tip>
        <button
          type="button"
          className="d4-btn"
          data-variant="icon"
          disabled
          aria-label={`Duplicar ${c.name}`}
          title="Dado pendente: ainda não dá para duplicar uma campanha."
        >
          <IconCopy aria-hidden />
        </button>
      </D4Tip>
      <D4Tip>
        <button
          type="button"
          className="d4-btn"
          data-variant="icon"
          disabled={!isDeletable(c)}
          aria-label={`Excluir ${c.name}`}
          title={isDeletable(c) ? "Excluir campanha" : "Campanha em andamento não pode ser excluída"}
          onClick={() => onDelete(c)}
        >
          <IconTrash aria-hidden />
        </button>
      </D4Tip>
    </>
  );
}

/** Ação principal por status (texto do protótipo; rascunho abre o detalhe — D9). */
function MainActions({
  campaign: c,
  pending,
  onPause,
  onResume,
}: {
  campaign: CampaignListItem;
  pending: boolean;
  onPause: (c: CampaignListItem) => void;
  onResume: (c: CampaignListItem) => void;
}) {
  if (isPausable(c)) {
    return (
      <>
        <Link href={hrefOf(c)} className="d4-btn d4-btn-field">
          Acompanhar envio
        </Link>
        <button
          type="button"
          className="d4-btn"
          data-variant="ghost"
          aria-disabled={pending || undefined}
          aria-label={`Pausar ${c.name}`}
          onClick={() => {
            if (!pending) onPause(c);
          }}
        >
          <IconPlayerPause aria-hidden />
          <span>Pausar</span>
        </button>
      </>
    );
  }
  if (isResumable(c)) {
    return (
      <>
        <button
          type="button"
          className="d4-btn d4-btn-field"
          aria-disabled={pending || undefined}
          aria-label={`Retomar envio de ${c.name}`}
          onClick={() => {
            if (!pending) onResume(c);
          }}
        >
          <IconPlayerPlay aria-hidden />
          <span>Retomar envio</span>
        </button>
        <Link href={hrefOf(c)} className="d4-btn" data-variant="ghost">
          Ver detalhes
        </Link>
      </>
    );
  }
  const label =
    c.status === "DRAFT"
      ? "Abrir"
      : c.status === "COMPLETED"
        ? "Ver resultados"
        : c.status === "FAILED"
          ? "Ver o que falhou"
          : "Ver detalhes";
  return (
    <Link href={hrefOf(c)} className={c.status === "DRAFT" ? "d4-btn d4-btn-field" : "d4-btn"} data-variant={c.status === "DRAFT" ? undefined : "ghost"}>
      {label}
    </Link>
  );
}

/** Barra + "X de Y processados · faltam N" (sem minutos — D6). */
export function Progress({ campaign: c }: { campaign: Pick<CampaignListItem, "status" | "sentCount" | "failedCount" | "totalRecipients"> }) {
  const done = (c.sentCount || 0) + (c.failedCount || 0);
  const totalR = c.totalRecipients || 0;
  const left = Math.max(0, totalR - done);
  const pct = Math.min(100, rate(done, totalR));
  const paused = c.status === "PAUSED";
  return (
    <div className="d4-cpn-prog">
      <div
        className="d4-progress"
        role="img"
        aria-label={`${pct}% do envio concluído`}
        data-d4-tone={paused ? "warning" : undefined}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      <p className="d4-meta">
        {nf(done)} de {nf(totalR)} processados · {paused ? "envio pausado" : `faltam ${nf(left)}`}
      </p>
    </div>
  );
}

function Stats({ campaign: c }: { campaign: CampaignListItem }) {
  const sent = c.sentCount || 0;
  return (
    <dl className="d4-ag-stats d4-cpn-stats">
      <div>
        <dt>Enviados</dt>
        <dd>{nf(sent)}</dd>
        <dd className="d4-meta">{rate(sent, c.totalRecipients || 0)}% do público</dd>
      </div>
      <div>
        <dt>Entregues</dt>
        <dd>{nf(c.deliveredCount || 0)}</dd>
        <dd className="d4-meta">{rate(c.deliveredCount || 0, sent)}% dos enviados</dd>
      </div>
      <div>
        <dt>Lidos</dt>
        <dd>{nf(c.readCount || 0)}</dd>
        <dd className="d4-meta">{rate(c.readCount || 0, c.deliveredCount || 0)}% dos entregues</dd>
      </div>
      <div>
        <dt>Respostas</dt>
        <dd>{nf(c.repliedCount || 0)}</dd>
        <dd className="d4-meta">{rate(c.repliedCount || 0, c.deliveredCount || 0)}% dos entregues</dd>
      </div>
    </dl>
  );
}

function CampaignCardD4({
  campaign: c,
  pending,
  onPause,
  onResume,
  onDelete,
}: {
  campaign: CampaignListItem;
  pending: boolean;
  onPause: (c: CampaignListItem) => void;
  onResume: (c: CampaignListItem) => void;
  onDelete: (c: CampaignListItem) => void;
}) {
  const flag = flagOf(c);
  const muted = c.status === "DRAFT" || c.status === "PAUSED";
  return (
    <li className="d4-scard d4-ag-card d4-cpn-card" data-status={c.status}>
      <div className="d4-ag-top">
        <span className="d4-scard-ic d4-ag-ic" data-d4-tone={c.status === "FAILED" ? "danger" : undefined} aria-hidden>
          {React.createElement(channelIcon(c))}
        </span>
        <StatusBadge status={c.status} />
      </div>
      <h2 className="d4-ag-name" data-muted={muted ? "" : undefined}>
        <Link href={hrefOf(c)} aria-label={`Abrir ${c.name}`}>
          {c.name}
        </Link>
      </h2>
      <p className="d4-ag-goal">{goalLine(c)}</p>
      {isSendingLike(c) || c.status === "PAUSED" ? <Progress campaign={c} /> : null}
      {started(c) ? (
        <Stats campaign={c} />
      ) : (
        <p className="d4-cpn-none">
          <IconUsers aria-hidden />
          <span>
            {(c.totalRecipients || 0) > 0
              ? `Público de ${nf(c.totalRecipients)} contatos. As métricas aparecem quando o envio começar.`
              : "As métricas aparecem quando o envio começar."}
          </span>
        </p>
      )}
      {flag ? (
        <p className="d4-cpn-flag" data-d4-tone={flag.tone}>
          {flag.tone === "danger" ? <IconAlertCircle aria-hidden /> : <IconAlertTriangle aria-hidden />}
          <span>{flag.text}</span>
        </p>
      ) : null}
      <div className="d4-scard-foot">
        <span className="d4-meta d4-cpn-when">
          <IconClock aria-hidden />
          <span>{footLine(c)}</span>
        </span>
        <span className="d4-tk-spacer" />
        <div className="d4-cpn-acts">
          <MainActions campaign={c} pending={pending} onPause={onPause} onResume={onResume} />
          <CardIconActions campaign={c} onDelete={onDelete} />
        </div>
      </div>
    </li>
  );
}

function CampaignsTableD4(props: CampaignsListD4Props) {
  return (
    <section className="d4-scard" aria-label="Campanhas">
      <div className="d4-stbl-wrap" tabIndex={0} role="group" aria-label="Tabela de campanhas">
        <table className="d4-stbl">
          <thead>
            <tr>
              <th scope="col">Campanha</th>
              <th scope="col">Enviados</th>
              <th scope="col">Entregues</th>
              <th scope="col">Lidos</th>
              <th scope="col">Respostas</th>
              <th scope="col">Falhas</th>
              <th scope="col">Quando</th>
              <th scope="col">
                <span className="d4-sr">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {props.rows.map((c) => {
              const empty = !started(c);
              return (
                <tr key={c.id}>
                  <td className="d4-stbl-main">
                    <div className="d4-scell-t">
                      <span className="d4-stag">
                        <Link className="d4-scell-name d4-ag-link" href={hrefOf(c)}>
                          {c.name}
                        </Link>
                        <StatusBadge status={c.status} />
                      </span>
                      <span className="d4-meta">{goalLine(c)}</span>
                    </div>
                  </td>
                  <td className="d4-num" data-label="Enviados">{empty ? "—" : nf(c.sentCount || 0)}</td>
                  <td className="d4-num" data-label="Entregues">{empty ? "—" : nf(c.deliveredCount || 0)}</td>
                  <td className="d4-num" data-label="Lidos">{empty ? "—" : nf(c.readCount || 0)}</td>
                  <td className="d4-num" data-label="Respostas">{empty ? "—" : nf(c.repliedCount || 0)}</td>
                  <td className="d4-num" data-label="Falhas">{empty ? "—" : nf(c.failedCount || 0)}</td>
                  <td data-label="Quando">{whenLabel(c)}</td>
                  <td className="d4-stbl-act">
                    <div className="d4-cpn-tact">
                      <MainActions
                        campaign={c}
                        pending={props.pendingId === c.id}
                        onPause={props.onPause}
                        onResume={props.onResume}
                      />
                      <CampaignMenu campaign={c} onDelete={props.onDelete} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
