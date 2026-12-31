"use client";

/**
 * Widgets (item "Integrações" do menu) na nova interface (D4), como `#/widgets` do protótipo:
 * cabeçalho padrão com a busca e o filtro em chips, grade de cartões (tile, status, nome, descrição, recursos,
 * rodapé com categoria e ações) e o rodapé da página. Instalar, remover, ligar a distribuição e
 * "Configurar" fazem as mesmas chamadas da clássica (`client-page.tsx`).
 */
import * as React from "react";
import Link from "next/link";
import {
  IconArrowsShuffle,
  IconChevronRight,
  IconCircleCheck,
  IconInfoCircle,
  IconLayoutGrid,
  IconLoader2,
  IconPlus,
  IconSearch,
  IconSettings,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4Badge, D4State } from "@/components/crm/d4";
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import { useDistributionSettings, useUpdateDistributionSettings } from "@/features/distribution/hooks";
import { useMediaQuery } from "@/hooks/use-media-query";
import type { WidgetDto } from "@/features/widgets/types";

import { CALLS_CARD_COPY, INTERNAL_ROUTE_BY_SLUG, WidgetIcon } from "./_components/widget-card";

export type WidgetsFilter = "all" | "installed" | "available";

export interface WidgetsD4Props {
  navRail: React.ReactNode;
  widgets: WidgetDto[];
  visible: WidgetDto[];
  counts: Record<WidgetsFilter, number>;
  loading: boolean;
  /** 403 na consulta principal, sem dado carregado: estado "sem acesso" no lugar do erro. */
  denied?: boolean;
  error: string | null;
  onRetry: () => void;
  query: string;
  onQuery: (v: string) => void;
  filter: WidgetsFilter;
  onFilter: (v: WidgetsFilter) => void;
  canManage: boolean;
  pendingSlug: string | null;
  configurableSlugs: ReadonlySet<string>;
  onInstall: (slug: string) => void;
  onUninstall: (slug: string) => void;
  onConfigure: (slug: string) => void;
  drawer: React.ReactNode;
}

const FILTERS: Array<{ id: WidgetsFilter; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "installed", label: "Instalados" },
  { id: "available", label: "Disponíveis" },
];

const ABOUT = "Recursos extras do CRM: instale, configure ou remova";

export function WidgetsD4(p: WidgetsD4Props) {
  const phone = useMediaQuery("(max-width: 760px)");
  const ready = !p.loading && !p.denied && !p.error;
  const searchField = (
    <label className="d4-search d4-k1-wd-search">
      <IconSearch aria-hidden />
      <input
        type="search"
        value={p.query}
        onChange={(e) => p.onQuery(e.target.value)}
        placeholder="Buscar widgets…"
        aria-label="Buscar widgets por nome ou categoria"
        autoComplete="off"
      />
    </label>
  );
  let body: React.ReactNode;
  if (p.loading) {
    body = (
      <div className="d4-ag-cards" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <D4Skeleton key={i} className="d4-k1-wd-sk" />
        ))}
      </div>
    );
  } else if (p.denied) {
    body = <D4DeniedState to="a Widgets" />;
  } else if (p.error) {
    body = (
      <div className="d4-scard">
        <D4State
          kind="error"
          title="Não foi possível carregar os widgets"
          text={p.error}
          actions={
            <button type="button" className="d4-btn d4-k1-primary" onClick={p.onRetry}>
              Tentar de novo
            </button>
          }
        />
      </div>
    );
  } else if (p.widgets.length === 0) {
    body = (
      <div className="d4-scard">
        <D4State icon={IconLayoutGrid} title="Nenhum widget disponível" text="Em breve novos recursos aparecerão por aqui." />
      </div>
    );
  } else if (p.visible.length === 0) {
    body = (
      <div className="d4-scard">
        <D4State icon={IconLayoutGrid} title="Nenhum widget encontrado" text="Ajuste a busca ou o filtro selecionado." />
      </div>
    );
  } else {
    body = (
      <ul className="d4-ag-cards" aria-label="Widgets">
        {p.visible.map((w) => (
          <WidgetCardD4
            key={w.slug}
            widget={w}
            canManage={p.canManage}
            pending={p.pendingSlug === w.slug}
            canConfigure={p.configurableSlugs.has(w.slug)}
            onInstall={p.onInstall}
            onUninstall={p.onUninstall}
            onConfigure={p.onConfigure}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      {p.navRail}
      <main className="d4-tk-page d4-k1-wd-page min-w-0 overflow-auto" aria-busy={p.loading}>
        <D4PageHeader
          as="header"
          title="Widgets"
          hint={ABOUT}
          standard={{
            phoneGap: 16,
            phoneSubtitle: ABOUT,
            summary: ready
              ? { items: [<><strong>{p.counts.all.toLocaleString("pt-BR")}</strong> {p.counts.all === 1 ? "widget" : "widgets"}</>] }
              : undefined,
            ...(phone
              ? null
              : {
                  search: searchField,
                  shortcuts: (
                    <D4HeaderChips
                      label="Filtrar widgets"
                      options={FILTERS.map((f) => ({ ...f, count: p.counts[f.id] }))}
                      value={p.filter}
                      onChange={p.onFilter}
                    />
                  ),
                }),
          }}
        />
        {phone ? (
          <div className="d4-ag-tools">
            {searchField}
            <div className="d4-ag-filters" role="group" aria-label="Filtrar widgets">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" className="d4-tchip" aria-pressed={p.filter === f.id} onClick={() => p.onFilter(f.id)}>
                  {f.label} <span className="d4-ag-n">{p.counts[f.id].toLocaleString("pt-BR")}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {body}
        <footer className="d4-k1-wd-pfoot">
          <p className="d4-k1-wd-meta">
            <IconInfoCircle aria-hidden />
            <span>Precisa de um widget customizado? Entre em contato com o suporte.</span>
          </p>
          <p className="d4-k1-wd-meta d4-k1-wd-pfoot-r">
            <span>Documentação da API</span>
            <span>Termos de Uso</span>
          </p>
        </footer>
      </main>
      {p.drawer}
    </div>
  );
}

function WidgetCardD4({
  widget: w,
  canManage,
  pending,
  canConfigure,
  onInstall,
  onUninstall,
  onConfigure,
}: {
  widget: WidgetDto;
  canManage: boolean;
  pending: boolean;
  canConfigure: boolean;
  onInstall: (slug: string) => void;
  onUninstall: (slug: string) => void;
  onConfigure: (slug: string) => void;
}) {
  const comingSoon = w.availability === "coming_soon";
  const disabled = Boolean(w.disabled);
  const isCalls = w.slug === "calls_history";
  const name = isCalls ? CALLS_CARD_COPY.name : w.name;
  const category = isCalls ? CALLS_CARD_COPY.category : w.category;
  const description = isCalls ? CALLS_CARD_COPY.description : w.description;
  const features = isCalls ? CALLS_CARD_COPY.features : w.features;
  const openHref = w.ownerType === "PARTNER" ? `/widgets/${w.slug}` : (INTERNAL_ROUTE_BY_SLUG[w.slug] ?? `/widgets/${w.slug}`);
  const nameId = `d4-k1-wd-n-${w.slug}`;

  let acts: React.ReactNode;
  if (comingSoon) {
    acts = (
      <button type="button" className="d4-btn d4-k1-sbtn" disabled>
        Em breve
      </button>
    );
  } else if (w.installed) {
    acts = (
      <>
        {!disabled && canConfigure ? (
          <D4Tip>
            <button
              type="button"
              className="d4-btn"
              data-variant="icon"
              aria-haspopup="dialog"
              aria-label={`Configurar ${name}`}
              title="Configurar"
              onClick={() => onConfigure(w.slug)}
            >
              <IconSettings aria-hidden />
            </button>
          </D4Tip>
        ) : null}
        <D4Tip>
          <button
            type="button"
            className="d4-btn d4-k1-wd-rm"
            data-variant={disabled ? "ghost" : "icon"}
            aria-label={`Remover ${name}`}
            title="Remover"
            aria-busy={pending || undefined}
            disabled={!canManage || pending}
            onClick={() => onUninstall(w.slug)}
          >
            {pending ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconTrash aria-hidden />}
            {disabled ? <span>Remover</span> : null}
          </button>
        </D4Tip>
        {!disabled ? (
          <Link href={openHref} className="d4-btn" data-variant="ghost" aria-label={`Abrir ${name}`}>
            <span>Abrir</span>
            <IconChevronRight aria-hidden />
          </Link>
        ) : null}
      </>
    );
  } else {
    acts = (
      <button
        type="button"
        className="d4-btn d4-k1-primary d4-k1-wd-in"
        aria-describedby={nameId}
        aria-busy={pending || undefined}
        disabled={!canManage || pending}
        onClick={() => onInstall(w.slug)}
      >
        {pending ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconPlus aria-hidden />}
        <span>Instalar</span>
      </button>
    );
  }

  return (
    <li className="d4-scard d4-ag-card d4-k1-wd-card" data-off={disabled || comingSoon ? "" : undefined}>
      <div className="d4-ag-top">
        <span className="d4-scard-ic d4-ag-ic" data-d4-tone={w.installed && !disabled ? "ai" : undefined} aria-hidden>
          {w.slug === "smart_distribution" ? (
            // Protótipo (d4-wd.js): Distribuição usa o ícone "arrows-shuffle".
            <IconArrowsShuffle aria-hidden className="d4-k1-wd-ic" />
          ) : (
            <WidgetIcon widget={w} className="d4-k1-wd-ic" />
          )}
        </span>
        <StatusBadgeD4 installed={w.installed} comingSoon={comingSoon} disabled={disabled} />
        <span className="d4-tk-spacer" />
        {w.slug === "smart_distribution" && w.installed && !disabled && canManage ? <DistributionSwitchD4 /> : null}
      </div>
      <h2 className="d4-ag-name" id={nameId}>
        {name}
      </h2>
      <p className="d4-ag-goal">{description}</p>
      {features.length > 0 ? (
        <ul className="d4-k1-wd-feats">
          {features.map((f) => (
            <li key={f}>
              <IconCircleCheck aria-hidden />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {disabled && w.disabledReason ? <p className="d4-k1-wd-meta">{w.disabledReason}</p> : null}
      {!canManage && !comingSoon ? <p className="d4-k1-wd-meta d4-k1-wd-note">Apenas administradores podem gerenciar widgets.</p> : null}
      <div className="d4-scard-foot">
        <span>
          {category}
          {w.ownerType === "PARTNER" && w.partnerName ? ` · Parceiro: ${w.partnerName}` : ""}
        </span>
        <span className="d4-tk-spacer" />
        {acts}
      </div>
    </li>
  );
}

function StatusBadgeD4({ installed, comingSoon, disabled }: { installed: boolean; comingSoon: boolean; disabled: boolean }) {
  if (disabled) return <D4Badge tone="danger">Indisponível</D4Badge>;
  if (comingSoon) return <D4Badge>Em breve</D4Badge>;
  if (installed) return <D4Badge tone="success">Instalado</D4Badge>;
  return <D4Badge className="d4-k1-wd-avail">Disponível</D4Badge>;
}

/** Liga/desliga o motor de distribuição: mesma chamada e mesmos avisos do botão da clássica. */
function DistributionSwitchD4() {
  const settingsQuery = useDistributionSettings();
  const updateSettings = useUpdateDistributionSettings();
  const pendingEnabled = updateSettings.isPending ? updateSettings.variables?.enabled : undefined;
  const enabled = pendingEnabled ?? settingsQuery.data?.enabled ?? true;
  const busy = updateSettings.isPending || settingsQuery.isLoading;
  return (
    <button
      type="button"
      role="switch"
      className="d4-sw"
      data-size="lg"
      aria-checked={enabled}
      aria-label={enabled ? "Desligar distribuição" : "Ligar distribuição"}
      disabled={busy}
      onClick={() =>
        updateSettings.mutate(
          { enabled: !enabled },
          {
            onSuccess: (data) => toast.success(data.enabled ? "Distribuição ligada." : "Distribuição desligada."),
            onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao salvar configuração."),
          },
        )
      }
    />
  );
}
