"use client"

import Link from "next/link"
import { useEffect, useRef, type ReactNode } from "react"
import { D4Tip } from "@/components/crm/d4/d4-tip"
import { MiniMap, useReactFlow, type Node, type Viewport } from "@xyflow/react"
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconBolt,
  IconCheck,
  IconDeviceMobile,
  IconDots,
  IconLoader2,
  IconMaximize,
  IconMinus,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
} from "@tabler/icons-react"

import { D4PageHeader } from "@/components/crm/d4/d4-page-header"
import { D4Badge, D4Menu, D4State, type D4MenuItem } from "@/components/crm/d4"
import { type StatsPeriod } from "@/lib/automation-stats-types"
import { ROUTE_META, TOPIC_META, type FlowNodeData, type RouteType } from "@/lib/flow-data"

/* Moldura do editor de fluxo na nova interface (D4, protótipo d4-fx.js). */

/** Cor de cada tipo de conexão (protótipo `--fx-route`). */
export const ROUTE_COLOR_D4: Record<RouteType, string> = {
  navigation: "var(--status-info)",
  response: "var(--status-success)",
  error: "var(--status-danger)",
}

/** Textos do React Flow para leitor de tela, em português. */
export const FLOW_ARIA_D4 = {
  "node.a11yDescription.default": "Enter ou Espaço seleciona o passo. Delete remove e Esc cancela.",
  "node.a11yDescription.keyboardDisabled":
    "Enter ou Espaço seleciona o passo. Depois, as setas movem, Delete remove e Esc cancela.",
  "node.a11yDescription.ariaLiveMessage": ({ x, y }: { x: number; y: number }) => `Passo movido para ${Math.round(x)}, ${Math.round(y)}.`,
  "edge.a11yDescription.default": "Enter ou Espaço seleciona a conexão. Delete remove e Esc cancela.",
  "handle.ariaLabel": "Ponto de conexão",
}

const OPEN_ZOOM = 0.8

/**
 * Onde o fluxo abre (protótipo `initView`): no computador, gatilho à esquerda;
 * no celular ou sem passos, gatilho no centro e no alto do canvas.
 */
export function openViewportD4(trigger: Node, nodes: Node[], canvas: { width: number; height: number }): Viewport {
  const zoom = OPEN_ZOOM
  const w = trigger.measured?.width ?? 320
  const h = trigger.measured?.height ?? 180
  const { x, y } = trigger.position
  // Celular: gatilho centrado na largura, abaixo do seletor de período (72px;
  // o protótipo usa 24, mas não tem o seletor). Um passo só: também centrado.
  if (canvas.width < 600) {
    return { x: canvas.width / 2 - (x + w / 2) * zoom, y: 72 - y * zoom, zoom }
  }
  if (nodes.length === 1) {
    return { x: canvas.width / 2 - (x + w / 2) * zoom, y: Math.min(0, 72 - y * zoom), zoom }
  }
  // Computador (protótipo initView): gatilho a 56px da esquerda e centrado na
  // vertical; sem rolar para antes da origem do fluxo (min 0, scroll >= 0).
  return { x: Math.min(0, 56 - x * zoom), y: Math.min(0, canvas.height / 2 - (y + h / 2) * zoom), zoom }
}

const PERIOD_SUFFIX: Record<StatsPeriod, string> = {
  all: "",
  today: " hoje",
  yesterday: " ontem",
  "7d": " em 7 dias",
  "30d": " em 30 dias",
}

/** "1.284 execuções hoje · 98% de sucesso"; vazio quando ainda não rodou. */
export function runsLabel(runs: number, successRate: number | null, period: StatsPeriod): string {
  if (runs <= 0) return ""
  const rate = successRate === null ? "" : ` · ${successRate}% de sucesso`
  return `${runs.toLocaleString("pt-BR")} ${runs === 1 ? "execução" : "execuções"}${PERIOD_SUFFIX[period]}${rate}`
}

function FrameD4({ header, children, busy }: { header: ReactNode; children: ReactNode; busy?: boolean }) {
  return (
    <div className="d4-fx-page" aria-busy={busy}>
      {header}
      {children}
    </div>
  )
}

const automationsBack = { href: "/automations", label: "Automações" }

export type FlowHeaderD4Props = {
  name: string
  active: boolean
  dirty: boolean
  saving: boolean
  trigger: string
  runs: string
  canSimulate: boolean
  /** Sem `automation:edit`, some tudo que escreve: renomear, Salvar e o menu de escrita. */
  canEdit: boolean
  editing: boolean
  draft: string
  onDraft: (v: string) => void
  onRename: () => void
  onCommit: () => void
  onCancel: () => void
  onSimulate: () => void
  onSave: () => void
  menu: D4MenuItem[]
}

function HeaderD4(p: FlowHeaderD4Props) {
  const titleRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const byKey = useRef(false)

  // Terminou pelo teclado: o foco volta ao título em vez de se perder.
  useEffect(() => {
    if (p.editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    } else if (byKey.current) {
      titleRef.current?.focus()
    }
    byKey.current = false
  }, [p.editing])

  const idle = !p.dirty || p.saving
  return (
    <D4PageHeader
      as="header"
      detail
      back={automationsBack}
      title={
        <>
          {p.editing ? (
            <input
              ref={inputRef}
              className="d4-fx-title-in"
              aria-label="Nome da automação"
              autoComplete="off"
              value={p.draft}
              onChange={(e) => p.onDraft(e.target.value)}
              onBlur={p.onCommit}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== "Escape") return
                e.preventDefault()
                byKey.current = true
                if (e.key === "Enter") p.onCommit()
                else p.onCancel()
              }}
            />
          ) : p.canEdit ? (
            <button ref={titleRef} type="button" className="d4-fx-title-btn" title={`${p.name} (clique para renomear)`} onClick={p.onRename}>
              {p.name}
            </button>
          ) : (
            <span className="d4-fx-title-txt" title={p.name}>{p.name}</span>
          )}
        </>
      }
      subtitle={
        <span className="d4-fx-sub">
          {p.active ? (
            <D4Badge tone="success" icon={<IconPlayerPlay aria-hidden />}>
              Ativa
            </D4Badge>
          ) : (
            <D4Badge icon={<IconPlayerPause aria-hidden />}>Pausada</D4Badge>
          )}
          <span className="d4-fx-dirty" role="status">
            {p.dirty ? (
              <D4Badge tone="warning" icon={<IconAlertCircle aria-hidden />}>
                <span className="d4-fx-dirty-t">Alterações não salvas</span>
              </D4Badge>
            ) : null}
          </span>
          <span className="d4-fx-meta">
            <IconBolt aria-hidden />
            <span>{p.trigger}</span>
          </span>
          {p.runs ? <span className="d4-fx-meta">{p.runs}</span> : null}
        </span>
      }
      tools={
        <button type="button" className="d4-btn d4-ag-hb d4-fx-sim" data-variant="ghost" aria-label="Simular" disabled={!p.canSimulate} title={p.canSimulate ? undefined : "Adicione um passo para simular"} onClick={p.onSimulate}>
          <IconDeviceMobile aria-hidden />
          <span>Simular</span>
        </button>
      }
      primary={
        p.canEdit ? (
          <button type="button" className="d4-btn d4-ag-hb d4-ag-pub d4-fx-save" aria-disabled={idle || undefined} onClick={idle ? undefined : p.onSave}>
            {p.saving ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconCheck aria-hidden />}
            <span>{p.saving ? "Salvando…" : p.dirty ? "Salvar" : "Salvo"}</span>
          </button>
        ) : null
      }
      menu={
    <D4Menu className="d4-ag-more d4-au-more" icon={IconDots} label="Mais ações" menuLabel="Mais ações da automação" items={p.menu} />
      }
    />
  )
}

export function FlowFrameD4({
  header,
  palette,
  readOnly,
  children,
}: {
  header: FlowHeaderD4Props
  palette: ReactNode
  /** Sem permissão de edição: esconde o "×" das conexões via CSS. */
  readOnly?: boolean
  children: ReactNode
}) {
  return (
    <FrameD4 header={<HeaderD4 {...header} />}>
      <div className="d4-fx-editor crm-flow-editor">
        {palette}
        <div className="d4-fx-canvas" data-readonly={readOnly ? "" : undefined}>
          {children}
        </div>
      </div>
    </FrameD4>
  )
}

const ROUTES = Object.keys(ROUTE_META) as RouteType[]

/** Legenda das conexões, zoom e minimapa. */
export function FlowOverlaysD4({
  empty,
  onFit,
}: {
  empty: boolean
  onFit: () => void
}) {
  const { zoomIn, zoomOut } = useReactFlow()
  return (
    <>
      <div className="d4-fx-legend" role="note" aria-label="Legenda das conexões">
        {ROUTES.map((k) => (
          <span key={k} data-dashed={ROUTE_META[k].dashed || undefined}>
            <i aria-hidden style={{ borderColor: ROUTE_COLOR_D4[k] }} />
            {ROUTE_META[k].label}
          </span>
        ))}
      </div>
      <div className="d4-fx-ctrl" role="group" aria-label="Zoom do fluxo">
        <D4Tip>
          <button type="button" className="d4-btn" data-variant="icon" aria-label="Aumentar zoom" title="Aumentar zoom" onClick={() => void zoomIn()}>
            <IconPlus aria-hidden />
          </button>
        </D4Tip>
        <D4Tip>
          <button type="button" className="d4-btn" data-variant="icon" aria-label="Diminuir zoom" title="Diminuir zoom" onClick={() => void zoomOut()}>
            <IconMinus aria-hidden />
          </button>
        </D4Tip>
        <D4Tip>
          <button type="button" className="d4-btn" data-variant="icon" aria-label="Ajustar à tela" title="Ajustar à tela" onClick={onFit}>
            <IconMaximize aria-hidden />
          </button>
        </D4Tip>
      </div>
      {empty ? (
        <div className="d4-fx-empty">
          <D4State
            icon={IconBolt}
            title="Esta automação ainda não tem passos"
            text="Arraste um bloco da paleta à esquerda, ou puxe uma conexão do gatilho, para criar o primeiro passo do fluxo."
          />
        </div>
      ) : null}
    </>
  )
}

/** Dentro do `<ReactFlow>`: minimapa nas cores da D4. */
export function FlowMiniMapD4() {
  return (
    <MiniMap
      pannable
      zoomable
      ariaLabel="Minimapa do fluxo"
      className="d4-fx-mini"
      bgColor="var(--card)"
      maskColor="color-mix(in oklab, var(--muted) 60%, transparent)"
      maskStrokeColor="var(--primary)"
      maskStrokeWidth={1.5}
      nodeBorderRadius={16}
      nodeStrokeWidth={0}
      nodeColor={(n) => ((n.data as FlowNodeData).topic === "encerramento" && TOPIC_META.encerramento ? "var(--status-neutral)" : "var(--primary)")}
    />
  )
}

export function FlowPlaceholderD4({
  state,
  message,
  onRetry,
  notFound,
}: {
  state: "loading" | "error"
  message?: string
  onRetry?: () => void
  /** A automação não existe (404): tentar de novo não resolve, então o caminho é a lista. */
  notFound?: boolean
}) {
  const loading = state === "loading"
  return (
    <FrameD4
      busy={loading}
      header={
        <D4PageHeader as="header" back={automationsBack} title={loading ? "Carregando fluxo…" : notFound ? "Automação" : "Fluxo indisponível"} />
      }
    >
      <div className="d4-fx-editor">
        {loading ? (
          <div className="d4-fx-loading" role="status">
            <IconLoader2 className="animate-spin" aria-hidden />
            <span className="d4-sr">Carregando automação…</span>
          </div>
        ) : notFound ? (
          <D4State
            icon={IconBolt}
            title="Automação não encontrada"
            text="Volte à lista para escolher outra automação."
            actions={
              <Link className="d4-btn" href={automationsBack.href}>
                Voltar a Automações
              </Link>
            }
          />
        ) : (
          <D4State
            kind="error"
            icon={IconAlertTriangle}
            title="Não foi possível abrir o fluxo"
            text={message}
            actions={
              <button type="button" className="d4-btn" onClick={onRetry}>
                Tentar de novo
              </button>
            }
          />
        )}
      </div>
    </FrameD4>
  )
}
