"use client";

/**
 * Moldura do editor de agente na nova interface (D4) — protótipo d4-ag.js
 * `agentPage`: cabeçalho com situação e ações, 9 abas no topo, conteúdo da aba
 * e a conversa de teste ao lado. O conteúdo de cada aba vem da página.
 */
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import * as React from "react";
import Link from "next/link";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconCircleCheck,
  IconLoader2,
  IconMessageChatbot,
  IconPlayerPause,
  IconRobot,
  IconRocket,
} from "@tabler/icons-react";

import { D4Badge, D4State } from "@/components/crm/d4";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useCompactTabs } from "@/hooks/use-compact-tabs";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";

import { SECTION_D4, TABS_D4, tabOfSection, type SectionId, type TabD4 } from "./editor-tabs";

export type SaveState = "saving" | "pending" | "error" | "saved";

export interface AgentEditorD4Props {
  name: string;
  active: boolean;
  lastVersion: number;
  changed: boolean;
  save: { state: SaveState; text: string };
  saveError: string | null;
  onRetrySave: () => void;
  onActiveChange: (next: boolean) => void;
  exportMenu: React.ReactNode;
  /** Painel de teste aberto ao lado. */
  testOpen: boolean;
  onTest: () => void;
  onPublish: () => void;
  publishing: boolean;
  publishHint?: string;
  section: SectionId;
  pending: Partial<Record<SectionId, string[]>>;
  /** Muda a cada ida a uma seção por um atalho do conteúdo: leva o foco ao título. */
  focusTitle: number;
  onSection: (next: SectionId) => void;
  side: React.ReactNode;
  children: React.ReactNode;
}

function Frame({ children, busy }: { children: React.ReactNode; busy?: boolean }) {
  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page d4-ag-ed min-w-0 overflow-auto" aria-busy={busy}>
        {children}
      </main>
    </div>
  );
}

const agentsBack = { href: "/ai-agents-v2", label: "Agentes de IA" };

export function AgentEditorSkeletonD4() {
  return (
    <Frame busy>
      <D4PageHeader as="header" back={agentsBack} title="Agente de IA" />
      <span className="d4-sr" role="status">
        Carregando agente…
      </span>
      <div className="d4-ag-body" aria-hidden>
        <D4Skeleton className="d4-ag-sk d4-ag-sk-tabs" />
        <div className="d4-ag-kpis">
          {[1, 2, 3, 4].map((i) => (
            <D4Skeleton key={i} className="d4-ag-sk" />
          ))}
        </div>
        <D4Skeleton className="d4-ag-sk d4-ag-sk-card" />
      </div>
    </Frame>
  );
}

export function AgentEditorErrorD4({ notFound, message, onRetry }: { notFound: boolean; message: string; onRetry: () => void }) {
  return (
    <Frame>
      <D4PageHeader as="header" back={agentsBack} title={notFound ? "Agente não encontrado" : "Agente de IA"} />
      {notFound ? (
        <D4State
          icon={IconRobot}
          title="Este agente não existe mais"
          text="Ele pode ter sido excluído ou o endereço está incompleto."
          actions={
            <Link href="/ai-agents-v2" className="d4-btn d4-tk-new" data-d4-cta>
              Ver agentes de IA
            </Link>
          }
        />
      ) : (
        <D4State
          kind="error"
          icon={IconAlertTriangle}
          title="Não foi possível carregar o agente"
          text={message}
          actions={
            <button type="button" className="d4-btn" onClick={onRetry}>
              Tentar de novo
            </button>
          }
        />
      )}
    </Frame>
  );
}

export function AgentEditorD4(props: AgentEditorD4Props) {
  const { active, lastVersion, changed, save, section, pending, testOpen, focusTitle, side } = props;
  const tab = tabOfSection(section);
  const info = SECTION_D4[section];
  const todo = pending[section];
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  const barRef = React.useRef<HTMLElement>(null);
  const compact = useCompactTabs(barRef, section, JSON.stringify(pending));
  // Aba com duas partes volta na que estava aberta.
  const [lastPart, setLastPart] = React.useState<Record<string, SectionId>>({});

  // A aba escolhida fica à vista quando a faixa rola na horizontal.
  React.useEffect(() => {
    const bar = barRef.current;
    const el = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!bar || !el || bar.scrollWidth <= bar.clientWidth) return;
    const b = bar.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (r.left < b.left || r.right > b.right) bar.scrollLeft += (r.left - b.left - (b.width - r.width) / 2) * (bar.offsetWidth / b.width || 1);
  }, [tab.id, testOpen]);

  React.useEffect(() => {
    if (focusTitle > 0) titleRef.current?.focus();
  }, [focusTitle]);

  const open = (next: SectionId) => {
    setLastPart((cur) => ({ ...cur, [tabOfSection(next).id]: next }));
    props.onSection(next);
  };
  const partOf = (t: TabD4) => (t.id === tab.id ? section : (lastPart[t.id] ?? t.sections[0]));

  return (
    <Frame>
      <D4PageHeader
        as="header"
        detail
        back={agentsBack}
        title={<span title={props.name}>{props.name || "Novo agente de IA"}</span>}
        subtitle={
          <span className="d4-ag-hsub">
            {active ? (
              <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>Ligado</D4Badge>
            ) : (
              <D4Badge icon={<IconPlayerPause aria-hidden />}>Desligado</D4Badge>
            )}
            {lastVersion === 0 ? (
              <D4Badge>Nunca publicado</D4Badge>
            ) : changed ? (
              <D4Badge tone="warning">v{lastVersion} · com alterações</D4Badge>
            ) : (
              <D4Badge tone="success">v{lastVersion} publicada</D4Badge>
            )}
            <span className="d4-meta d4-ag-save" data-d4-save={save.state} role="status">
              {save.state === "saving" || save.state === "pending" ? (
                <IconLoader2 className="animate-spin" aria-hidden />
              ) : save.state === "error" ? (
                <IconAlertTriangle aria-hidden />
              ) : (
                <IconCircleCheck aria-hidden />
              )}
              {save.text}
            </span>
          </span>
        }
        modes={
          <div className="d4-ag-hmodes">
            <span className="d4-ag-power">
              <span aria-hidden>{active ? "Ligado" : "Desligado"}</span>
              <button
                type="button"
                role="switch"
                className="d4-sw"
                data-size="lg"
                aria-checked={active}
                aria-label="Agente ligado"
                onClick={() => props.onActiveChange(!active)}
              />
            </span>
            {props.exportMenu}
            {section !== "testes" ? (
              <button type="button" className="d4-btn d4-ag-hb" aria-pressed={testOpen} onClick={props.onTest}>
                <IconMessageChatbot aria-hidden />
                <span>{testOpen ? "Esconder teste" : "Testar"}</span>
              </button>
            ) : null}
          </div>
        }
        primary={
        <button
          type="button"
          className="d4-btn d4-ag-hb d4-ag-pub"
          title={props.publishHint}
          disabled={props.publishing}
          onClick={props.onPublish}
        >
          <IconRocket aria-hidden />
          <span>Publicar</span>
        </button>
        }
      />

      {props.saveError ? (
        <div className="d4-callout d4-ag-callout" data-d4-tone="danger" role="alert">
          <IconAlertCircle aria-hidden />
          <p className="d4-callout-text">Não conseguimos salvar: {props.saveError}</p>
          <button type="button" className="d4-btn" onClick={props.onRetrySave}>
            Tentar de novo
          </button>
        </div>
      ) : null}

      <div className="d4-ag-ebody" data-test={side ? "" : undefined}>
        <div className="d4-ag-ecol">
          <nav ref={barRef} className="d4-ix-tabs d4-ag-tabs" aria-label="Seções do agente">
            {TABS_D4.map((t) => {
              const missing = t.sections.flatMap((s) => pending[s] ?? []);
              const Icon = t.icon;
              return (
                <D4Tip key={t.id} label={compact && t.id !== tab.id ? t.label : ""}>
                <button
                  type="button"
                  className="d4-ix-tab"
                  aria-current={t.id === tab.id ? "page" : undefined}
                  onClick={() => open(partOf(t))}
                >
                  <Icon aria-hidden />
                  <span className="d4-ix-lb"><span>{t.label}</span></span>
                  {missing.length > 0 ? (
                    <span title={missing.join(" · ")}>
                      <D4Badge tone="warning" icon={<IconAlertCircle aria-hidden />}>
                        <span className="d4-sr">Falta configurar: </span>
                        {missing.length}
                      </D4Badge>
                    </span>
                  ) : null}
                </button>
                </D4Tip>
              );
            })}
          </nav>
          <div className="d4-ag-main">
            <h2 ref={titleRef} className="d4-sr" tabIndex={-1}>
              {info.title}
            </h2>
            {tab.sections.length > 1 ? (
              <div className="d4-ag-parts" role="group" aria-label={`Partes de ${tab.label}`}>
                {tab.sections.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="d4-tchip"
                    aria-pressed={s === section}
                    onClick={() => open(s)}
                  >
                    {SECTION_D4[s].chip}
                  </button>
                ))}
              </div>
            ) : null}
            <p className="d4-ag-desc">{info.intro}</p>
            {todo?.length ? (
              <div className="d4-callout d4-ag-callout" data-d4-tone="warning">
                <IconAlertCircle aria-hidden />
                <p className="d4-callout-text">{todo.join(" · ")}</p>
              </div>
            ) : null}
            {props.children}
          </div>
        </div>
        {side ? (
          <aside className="d4-scard d4-ag-side" aria-label="Testar o agente">
            {side}
          </aside>
        ) : null}
      </div>
    </Frame>
  );
}
