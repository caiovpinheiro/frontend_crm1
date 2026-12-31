"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react"
import { toast } from "sonner"
import {
  IconBolt,
  IconDeviceFloppy,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconMaximize,
  IconMessageCheck,
  IconDeviceMobile,
  IconPlayerPlay,
  IconPlayerPause,
  IconPlus,
  IconPencil,
  IconSitemap,
} from "@tabler/icons-react"
import { AppLoading } from "@/components/crm/app-loading"
import { PageHeader } from "@/components/crm/page-header"
import { PageActionsMenu, PageGhostButton, PagePrimaryButton } from "@/components/crm/page-toolbar"
import { D4ContextMenu } from "@/components/crm/d4"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import { useUserRole } from "@/hooks/use-user-role"
import { useMyPermissions } from "@/hooks/use-my-permissions"
import { automationActions } from "@/features/automations-v2/permissions"
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useStoreApi,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"
import "@/components/automations/flow-editor.css"
import "./flow-canvas.css"

import {
  ROUTE_META,
  TOPIC_META,
  type FlowNodeData,
  type RouteType,
} from "@/lib/flow-data"
import {
  applyHandleToConfig,
  blankFlowNodeFromStep,
  clearHandleFromConfig,
  stripDeletedStepTargets,
} from "@/lib/flow-step-adapter"
import {
  applySavedLayout,
  automationToFlowGraph,
  flowGraphToAutomation,
  markExplicitEdges,
  TRIGGER_NODE_ID,
  type AutomationFlowSource,
} from "@/lib/flow-automation-adapter"
import { drawnRouteD4 } from "@/lib/flow-d4-labels"
import { isNotFoundError } from "@/lib/load-error"
import { applyStatsToNodes, flowRunSummary } from "@/lib/flow-node-stats"
import { STATS_PERIOD_OPTIONS, type StatsPeriod } from "@/lib/automation-stats-types"
import {
  useAutomation,
  useAutomationStats,
  useReplaceAutomation,
  useToggleAutomation,
  useUpdateAutomation,
} from "@/features/automations-v2/hooks"
import type { ActionStepType } from "@/lib/automation-workflow"
import { layoutFlow, type LayoutDirection } from "@/lib/layout"
import { NodePaletteDrawer } from "@/components/automations/node-palette-drawer"
import { readPaletteDragType } from "@/components/automations/node-palette"
import { StepPickerModal } from "@/components/automations/step-picker-modal"
import { FlowNode } from "./flow-node"
import { LogsContext } from "./logs-context"
import { LogsModal, type LogsTarget } from "./logs-modal"
import { DeletableEdge } from "./deletable-edge"
import { DeletableEdgeD4 } from "./deletable-edge-d4"
import {
  FLOW_ARIA_D4,
  FlowFrameD4,
  FlowMiniMapD4,
  FlowOverlaysD4,
  FlowPlaceholderD4,
  openViewportD4,
  ROUTE_COLOR_D4,
  runsLabel,
} from "./flow-editor-d4"
import { FlowSimulator } from "./flow-simulator"
import { useFlowKeys } from "./use-flow-keys"

const nodeTypes = { flowNode: FlowNode }
const edgeTypes = { deletable: DeletableEdge }
const edgeTypesD4 = { deletable: DeletableEdgeD4 }

/** Zoom ao abrir: gatilho no centro, com folga (fitView sem maxZoom chegava a 1.6×). */
const OPEN_VIEW_ZOOM = 0.65

type EdgeData = { routeType: RouteType }

function frameTriggerInView(
  getNode: (id: string) => Node | undefined,
  setCenter: (
    x: number,
    y: number,
    opts?: { zoom?: number; duration?: number },
  ) => unknown,
) {
  const trigger = getNode(TRIGGER_NODE_ID)
  if (!trigger) return
  const w = trigger.measured?.width ?? trigger.width ?? 320
  const h = trigger.measured?.height ?? trigger.height ?? 180
  void setCenter(trigger.position.x + w / 2, trigger.position.y + h / 2, {
    zoom: OPEN_VIEW_ZOOM,
    duration: 0,
  })
}

function routeTypeFromHandle(
  nodes: Node<FlowNodeData>[],
  sourceId: string | null | undefined,
  sourceHandle: string | null | undefined,
  /** Nova interface: cor do desenho (`drawnRouteD4`). Sem isso, o tipo guardado. */
  drawn = false,
): RouteType {
  if (!sourceId) return "navigation"
  const node = nodes.find((n) => n.id === sourceId)
  const out = node?.data.outputs.find((o) => o.key === sourceHandle) ?? node?.data.outputs[0]
  if (drawn) return drawnRouteD4(node?.data.stepType, out)
  return out?.kind ?? "navigation"
}

function getInitialDirection(): LayoutDirection {
  if (typeof window !== "undefined" && window.innerWidth < 768) return "TB"
  return "LR"
}

function InnerEditor({ automationId }: { automationId: string }) {
  const d4 = useUiD4Active()

  // Só a nova interface esconde ações de quem não tem a permissão que o
  // servidor confere (`automation:edit`); a clássica fica exatamente como está.
  const { isManagerUp } = useUserRole()
  const myPerms = useMyPermissions()
  const canEdit =
    !d4 || automationActions(myPerms.data?.permissions, isManagerUp, myPerms.isFetched).edit
  const [direction, setDirection] = useState<LayoutDirection>("LR")
  const [showErrors, setShowErrors] = useState(true)
  const [hoveredNode, setHovered] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)
  // Com a prévia do WhatsApp aberta, nenhum bloco fica realçado (só na nova interface; na clássica nunca liga).
  const hovered = previewing ? null : hoveredNode
  const setPreviewOn = useCallback((open: boolean) => {
    setPreviewing(open)
    setHovered(null)
  }, [])
  const [logsTarget, setLogsTarget] = useState<LogsTarget | null>(null)
  const [statsPeriod, setStatsPeriod] = useState<StatsPeriod>("all")
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [paneMenu, setPaneMenu] = useState<{ x: number; y: number; prev?: HTMLElement | null } | null>(null)
  const [nodeMenu, setNodeMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const [simOpen, setSimOpen] = useState(false)
  const [connectStroke, setConnectStroke] = useState("var(--route-navigation)")
  const [dirty, setDirty] = useState(false)
  const [name, setName] = useState("")
  const [editingName, setEditingName] = useState(false)
  const [nameDraft, setNameDraft] = useState("")
  const nameInputRef = useRef<HTMLInputElement>(null)
  const readyRef = useRef(false)
  /**
   * Última versão conhecida do registro persistido. É a base do save: tudo o
   * que o canvas não edita (name, description, ordem original dos steps)
   * sai daqui inalterado. `triggerType` / `triggerConfig` vêm do card.
   */
  const sourceRef = useRef<AutomationFlowSource | null>(null)
  const loadedIdRef = useRef<string | null>(null)
  const pendingPosition = useRef<{ x: number; y: number } | null>(null)
  const pendingConn = useRef<{ sourceId: string; sourceHandle: string } | null>(null)
  const connectStartRef = useRef<{ sourceId: string; sourceHandle: string } | null>(null)
  const shouldFrameOpenRef = useRef(false)
  const { fitView, screenToFlowPosition, setCenter, setViewport, getNode, getNodes, getEdges, getViewport, deleteElements } = useReactFlow()
  const flowStore = useStoreApi()

  const logsContext = useMemo(
    () => ({ openLogs: (t: LogsTarget) => setLogsTarget(t), onPreview: d4 ? setPreviewOn : undefined }),
    [d4, setPreviewOn],
  )

  const automation = useAutomation(automationId)
  const stats = useAutomationStats(automationId, true, statsPeriod)
  const replaceAutomation = useReplaceAutomation()
  const toggleAutomation = useToggleAutomation()
  const updateAutomation = useUpdateAutomation()
  const detail = automation.data
  const active = detail?.active ?? false
  // Valor otimista do toggle até o refetch do detalhe.
  const [keepRunningOverride, setKeepRunningOverride] = useState<boolean | null>(null)
  const keepRunningOnAgentReply = keepRunningOverride ?? detail?.keepRunningOnAgentReply ?? false

  // Estado real = fonte da verdade. As edições do usuário ficam aqui.
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<FlowNodeData>>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])

  // Reaplica o layout automático (Dagre) — ação explícita do operador, é o
  // único caminho que sobrescreve as posições já salvas em `__rfPos`.
  const runLayout = useCallback(
    (dir: LayoutDirection) => {
      setNodes((prev) => layoutFlow(prev, edges, dir))
      readyRef.current = true
      setDirty(true)
      window.requestAnimationFrame(() =>
        fitView({ padding: 0.3, maxZoom: 0.85, minZoom: 0.2, duration: 500 }),
      )
    },
    [edges, fitView, setNodes],
  )

  // Carga da automação real. Roda uma vez por id: o refetch disparado pelo
  // save não pode reconstruir o canvas por baixo do operador.
  useEffect(() => {
    if (!detail || loadedIdRef.current === detail.id) return
    loadedIdRef.current = detail.id

    const source: AutomationFlowSource = {
      id: detail.id,
      name: detail.name,
      triggerType: detail.triggerType,
      triggerConfig: detail.triggerConfig,
      steps: detail.steps.map((s) => ({ id: s.id, type: s.type, config: s.config })),
    }
    sourceRef.current = source
    setName(detail.name)
    setEditingName(false)

    const dir = getInitialDirection()
    setDirection(dir)

    const graph = automationToFlowGraph(source)
    const positioned = applySavedLayout(
      graph.nodes,
      graph.edges,
      new Set(graph.unpositionedIds),
      dir,
    )
    readyRef.current = false
    setDirty(false)
    shouldFrameOpenRef.current = true
    setNodes(positioned)
    setEdges(graph.edges)

  }, [detail, setNodes, setEdges])

  // Pronto 400ms depois da carga de cada automação: mudanças antes disso são
  // programáticas (medidas, telemetria) e não marcam rascunho. Chaveado pelo
  // id — um refetch que só troca a identidade de `detail` não cancela o timer.
  const detailId = detail?.id
  useEffect(() => {
    if (!detailId) return
    readyRef.current = false
    const t = window.setTimeout(() => {
      readyRef.current = true
    }, 400)
    return () => window.clearTimeout(t)
  }, [detailId])

  useEffect(() => {
    if (!shouldFrameOpenRef.current || nodes.length === 0) return
    let cancelled = false
    const run = () => {
      if (cancelled || !shouldFrameOpenRef.current) return
      const trigger = getNode(TRIGGER_NODE_ID)
      if (!trigger) return
      if (d4) {
        const { width, height } = flowStore.getState()
        // Canvas ainda sem medida (0×0) enquadraria como celular; deixa a
        // flag de pé para a próxima chamada (rAF ou timer) tentar de novo.
        if (!width || !height) return
        shouldFrameOpenRef.current = false
        void setViewport(openViewportD4(trigger, getNodes(), { width, height }))
        return
      }
      shouldFrameOpenRef.current = false
      frameTriggerInView(getNode, setCenter)
    }
    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(run)
    })
    const timer = window.setTimeout(run, 80)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf1)
      window.clearTimeout(timer)
    }
  }, [nodes.length, getNode, getNodes, setCenter, setViewport, flowStore, d4])

  // Telemetria é aplicada DEPOIS da montagem do grafo, nunca dentro do
  // adaptador: os contadores não são persistidos no save e não podem virar
  // dependência da conversão. Sem resposta ainda, os cards ficam em zero.
  // `detail` entra nas deps porque a carga acima reconstrói os nós zerados.
  const statsData = stats.data
  useEffect(() => {
    setNodes((prev) => applyStatsToNodes(prev, statsData))
  }, [statsData, detail, setNodes])

  // Rede de segurança para o fechamento acidental da aba: o canvas não guarda
  // mais rascunho local, então alteração não salva é alteração perdida.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [dirty])

  const markDirty = useCallback(() => {
    if (readyRef.current) setDirty(true)
  }, [])

  const handleNodesChange = useCallback(
    (changes: Parameters<typeof onNodesChange>[0]) => {
      onNodesChange(changes)
      if (changes.some((c) => c.type !== "select" && c.type !== "dimensions")) {
        markDirty()
      }
    },
    [onNodesChange, markDirty],
  )

  const handleEdgesChange = useCallback(
    (changes: Parameters<typeof onEdgesChange>[0]) => {
      const removedIds = new Set(
        changes.filter((c) => c.type === "remove").map((c) => c.id),
      )
      if (removedIds.size > 0) {
        const removed = edges.filter((e) => removedIds.has(e.id))
        if (removed.length > 0) {
          setNodes((prev) =>
            prev.map((n) => {
              const mine = removed.filter((e) => e.source === n.id)
              if (mine.length === 0) return n
              let config = n.data.config ?? {}
              let outputs = n.data.outputs
              for (const e of mine) {
                const handle = e.sourceHandle ?? ""
                // O gatilho não é um step: a ligação com a entrada vive na
                // ordem do array, não em `nextStepId` do triggerConfig.
                if (n.id !== TRIGGER_NODE_ID) {
                  config = markExplicitEdges(clearHandleFromConfig(config, handle, n.data.stepType))
                }
                outputs = outputs.map((o) =>
                  o.key === handle || (!handle && o.key === outputs[0]?.key)
                    ? { ...o, target: undefined }
                    : o,
                )
              }
              return { ...n, data: { ...n.data, outputs, config } }
            }),
          )
        }
      }
      onEdgesChange(changes)
      if (changes.some((c) => c.type !== "select")) {
        markDirty()
      }
    },
    [edges, onEdgesChange, setNodes, markDirty],
  )

  const isValidConnection = useCallback(
    (connection: Connection | Edge) => {
      const source = connection.source
      const target = connection.target
      const sourceHandle = connection.sourceHandle ?? null
      if (!source || !target) return false
      if (source === target) return false
      return !edges.some(
        (e) =>
          e.source === source &&
          (e.sourceHandle ?? null) === sourceHandle &&
          e.target !== target,
      )
    },
    [edges],
  )

  // Criar conexão arrastando de um handle de saída para a entrada de outro card
  const onConnect = useCallback(
    (c: Connection) => {
      const routeType = routeTypeFromHandle(nodes, c.source, c.sourceHandle)
      setEdges((eds) =>
        addEdge(
          {
            ...c,
            type: "deletable",
            data: { routeType } satisfies EdgeData,
            id: `manual-${c.source}-${c.sourceHandle ?? ""}-${c.target}-${Date.now()}`,
          },
          eds,
        ),
      )
      if (c.source && c.target) {
        const handle = c.sourceHandle ?? ""
        setNodes((prev) =>
          prev.map((n) => {
            if (n.id !== c.source) return n
            return {
              ...n,
              data: {
                ...n.data,
                outputs: n.data.outputs.map((o) =>
                  o.key === handle || (!handle && o.key === n.data.outputs[0]?.key)
                    ? { ...o, target: c.target! }
                    : o,
                ),
                config:
                  n.id === TRIGGER_NODE_ID
                    ? n.data.config
                    : markExplicitEdges(
                        applyHandleToConfig(n.data.config ?? {}, handle, c.target!, n.data.stepType),
                      ),
              },
            }
          }),
        )
      }
      markDirty()
    },
    [nodes, setEdges, setNodes, markDirty],
  )

  // ---- Copiar / Colar / Duplicar / Excluir ---------------------------------
  const clipboardRef = useRef<Node<FlowNodeData> | null>(null)

  // Cria uma cópia de um nó com deslocamento e a seleciona
  const pasteNode = useCallback(
    (src: Node<FlowNodeData>, offset = 48) => {
      const newId = `copy-${Date.now()}`
      const clone: Node<FlowNodeData> = {
        ...src,
        id: newId,
        position: { x: src.position.x + offset, y: src.position.y + offset },
        selected: false,
        data: { ...src.data },
      }
      setNodes((prev) => [...prev, clone])
      setSelectedNodeId(newId)
    },
    [setNodes],
  )

  // Atalhos de teclado: Ctrl/Cmd+C copia, Ctrl/Cmd+V cola, Backspace/Delete apaga
  const copySelected = useCallback(() => {
    const node = nodes.find((n) => n.id === selectedNodeId)
    if (node) clipboardRef.current = node
  }, [nodes, selectedNodeId])
  const pasteCopied = useCallback(() => {
    if (!clipboardRef.current) return false
    pasteNode(clipboardRef.current)
    return true
  }, [pasteNode])
  const deleteSelected = useCallback(() => {
    const chosen = { nodes: getNodes().filter((n) => n.selected), edges: getEdges().filter((e) => e.selected) }
    if (chosen.nodes.length || chosen.edges.length) void deleteElements(chosen)
  }, [getNodes, getEdges, deleteElements])
  useFlowKeys({ onCopy: copySelected, onPaste: pasteCopied, onDelete: canEdit ? deleteSelected : undefined })

  // Passo atual da simulação: na nova interface o card ganha o contorno
  // verde do protótipo (d4-fx-simnode) em vez de ficar selecionado.
  const [simNodeId, setSimNodeId] = useState<string | null>(null)

  // Protótipo: a cada avanço da simulação o passo atual é rolado para a vista.
  useEffect(() => {
    if (!d4 || !simNodeId) return
    const n = getNode(simNodeId)
    if (!n) return
    const w = n.measured?.width ?? 320
    const h = n.measured?.height ?? 120
    void setCenter(n.position.x + w / 2, n.position.y + h / 2, {
      zoom: getViewport().zoom,
      duration: 450,
    })
  }, [d4, simNodeId, getNode, setCenter, getViewport])

  // Conjunto de nós ativos ao passar o mouse (mata o "espaguete")
  const activeNodeIds = useMemo(() => {
    if (!hovered) return null
    const set = new Set<string>([hovered])
    edges.forEach((e) => {
      if (e.source === hovered) set.add(e.target)
      if (e.target === hovered) set.add(e.source)
    })
    return set
  }, [hovered, edges])

  // Arestas RENDERIZADAS: filtra erros e aplica estilo, sem tocar na fonte da verdade
  const styledEdges = useMemo<Edge[]>(() => {
    return edges.map((e) => {
        const src = nodes.find((n) => n.id === e.source)
        const handleOk = src?.data.outputs.some((o) => o.key === e.sourceHandle)
        const sourceHandle = handleOk ? e.sourceHandle : (src?.data.outputs[0]?.key ?? e.sourceHandle)
        const rt = routeTypeFromHandle(nodes, e.source, sourceHandle, d4)
        const meta = ROUTE_META[rt]
        const touchesHover =
          hovered && (e.source === hovered || e.target === hovered)
        const dimmed = hovered && !touchesHover
        const refOf = (id: string) => nodes.find((n) => n.id === id)?.data.ref
        return {
          ...e,
          ...(d4
            ? {
                hidden: rt === "error" && !showErrors,
                ariaLabel: `Conexão de #${refOf(e.source)} para #${refOf(e.target)}`,
              }
            : null),
          type: "deletable",
          sourceHandle,
          animated: Boolean(touchesHover),
          style: {
            stroke: d4 ? ROUTE_COLOR_D4[rt] : meta.color,
            strokeWidth: e.selected ? 3 : touchesHover ? 2.4 : 1.5,
            strokeDasharray: meta.dashed ? "6 5" : undefined,
            opacity: dimmed ? 0.08 : d4 && (touchesHover || e.selected) ? 1 : 0.85,
            transition: "opacity 160ms ease, stroke-width 120ms ease",
          },
        }
      })
  }, [edges, nodes, hovered, d4, showErrors])

  // Nós renderizados: esmaece os que estão fora do caminho ativo
  const displayNodes = useMemo(() => {
    return nodes.map((n) => {
      const dimmed = activeNodeIds ? !activeNodeIds.has(n.id) : false
      return {
        ...n,
        selected: n.id === selectedNodeId,
        className: d4 && n.id === simNodeId ? "d4-fx-simnode" : undefined,
        style: {
          ...n.style,
          opacity: dimmed ? 0.28 : 1,
          transition: "opacity 160ms ease",
        },
      }
    })
  }, [nodes, activeNodeIds, selectedNodeId, d4, simNodeId])

  const addNode = useCallback(
    (type: ActionStepType, position?: { x: number; y: number }, presetConfig?: Record<string, unknown>) => {
      const ref = nodes.reduce((max, n) => Math.max(max, n.data.ref), 0) + 1
      const id = `node-${Date.now()}`
      const pos =
        position ??
        pendingPosition.current ??
        screenToFlowPosition({
          x: window.innerWidth * 0.5,
          y: window.innerHeight * 0.45,
        })
      pendingPosition.current = null
      const conn = pendingConn.current
      pendingConn.current = null
      const data = blankFlowNodeFromStep(type, ref)
      if (presetConfig) {
        data.config = { ...data.config, ...presetConfig } as typeof data.config
      }
      if (type === "execute_distribution" && presetConfig?.mode === "leads") {
        data.title = "Distribuição por Leads"
      }
      // Mesma convenção do editor legado: passo novo nasce como folha
      // explícita, senão o runtime cai no próximo item do array por engano.
      data.config = markExplicitEdges(data.config)
      if (type !== "condition" && type !== "round_robin") {
        data.config = { ...data.config, nextStepId: "__none__" }
      }
      setNodes((prev) => [
        ...prev,
        {
          id,
          type: "flowNode",
          position: pos,
          data,
        },
      ])
      if (conn) {
        const src = nodes.find((n) => n.id === conn.sourceId)
        const out = src?.data.outputs.find((o) => o.key === conn.sourceHandle)
        const routeType: RouteType = out?.kind ?? "navigation"
        setEdges((eds) =>
          addEdge(
            {
              id: `conn-${conn.sourceId}-${conn.sourceHandle}-${id}`,
              source: conn.sourceId,
              sourceHandle: conn.sourceHandle,
              target: id,
              type: "deletable",
              data: { routeType } satisfies EdgeData,
            },
            eds,
          ),
        )
        if (src && out) {
          setNodes((prev) =>
            prev.map((n) =>
              n.id === conn.sourceId
                ? {
                    ...n,
                    data: {
                      ...n.data,
                      outputs: n.data.outputs.map((o) =>
                        o.key === conn.sourceHandle ? { ...o, target: id } : o,
                      ),
                      config:
                        n.id === TRIGGER_NODE_ID
                          ? n.data.config
                          : markExplicitEdges(
                              applyHandleToConfig(
                                n.data.config ?? {},
                                conn.sourceHandle,
                                id,
                                n.data.stepType,
                              ),
                            ),
                    },
                  }
                : n,
            ),
          )
        }
      }
      setSelectedNodeId(id)
      markDirty()
    },
    [nodes, screenToFlowPosition, setNodes, setEdges, markDirty],
  )

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "copy"
  }, [])

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault()
      const payload = readPaletteDragType(e.dataTransfer)
      if (!payload) return
      addNode(payload.type, screenToFlowPosition({ x: e.clientX, y: e.clientY }), payload.presetConfig)
    },
    [addNode, screenToFlowPosition],
  )

  const onConnectStart = useCallback(
    (_: unknown, params: { nodeId: string | null; handleId: string | null }) => {
      if (params.nodeId && params.handleId) {
        connectStartRef.current = { sourceId: params.nodeId, sourceHandle: params.handleId }
        const rt = routeTypeFromHandle(nodes, params.nodeId, params.handleId, d4)
        setConnectStroke(d4 ? ROUTE_COLOR_D4[rt] : ROUTE_META[rt].color)
      }
    },
    [nodes, d4],
  )

  const onConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent) => {
      const start = connectStartRef.current
      connectStartRef.current = null
      if (!start) return
      const targetEl = ("target" in event ? event.target : null) as HTMLElement | null
      if (targetEl?.closest(".react-flow__node") || targetEl?.closest(".react-flow__handle")) return
      const clientX = "clientX" in event ? event.clientX : event.touches?.[0]?.clientX ?? 0
      const clientY = "clientY" in event ? event.clientY : event.touches?.[0]?.clientY ?? 0
      pendingPosition.current = screenToFlowPosition({ x: clientX, y: clientY })
      pendingConn.current = start
      setPickerOpen(true)
    },
    [screenToFlowPosition],
  )

  // Exporta no MESMO formato do editor legado (o `.json` precisa poder ser
  // reimportado por lá), e não no formato interno de nós/arestas.
  const exportJson = useCallback(() => {
    const source = sourceRef.current
    if (!source || !detail) return
    const { steps, triggerConfig, triggerType } = flowGraphToAutomation(nodes, edges, source)
    const payload = {
      id: detail.id,
      name,
      description: detail.description,
      triggerType,
      triggerConfig,
      active: detail.active,
      steps,
      exportedAt: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${(name || detail.name || "automacao").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-fluxo.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [nodes, edges, detail, name])


  useEffect(() => {
    if (!editingName) return
    const el = nameInputRef.current
    if (!el) return
    el.focus()
    el.select()
  }, [editingName])

  const beginRename = useCallback(() => {
    setNameDraft(name)
    setEditingName(true)
  }, [name])

  const commitName = useCallback(async () => {
    const next = nameDraft.trim()
    setEditingName(false)
    if (!detail) return
    if (!next || next === name) return
    const prev = name
    setName(next)
    if (sourceRef.current) sourceRef.current = { ...sourceRef.current, name: next }
    try {
      await updateAutomation.mutateAsync({ id: detail.id, body: { name: next } })
      toast.success("Nome atualizado")
    } catch (e) {
      setName(prev)
      if (sourceRef.current) sourceRef.current = { ...sourceRef.current, name: prev }
      toast.error(e instanceof Error ? e.message : "Não foi possível renomear")
    }
  }, [detail, name, nameDraft, updateAutomation])

  const saveFlow = useCallback(async () => {
    const source = sourceRef.current
    if (!source || !detail || replaceAutomation.isPending) return
    const { steps, triggerConfig, triggerType } = flowGraphToAutomation(nodes, edges, source)
    try {
      await replaceAutomation.mutateAsync({
        id: source.id,
        body: {
          name,
          description: detail.description,
          triggerType,
          triggerConfig,
          allowManualRun: detail.allowManualRun,
          steps,
        },
      })
      sourceRef.current = { ...source, triggerType, triggerConfig, steps }
      setDirty(false)
      toast.success("Fluxo salvo")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar o fluxo")
    }
  }, [nodes, edges, detail, name, replaceAutomation])

  const toggleKeepRunningOnAgentReply = useCallback(async () => {
    if (!detail || updateAutomation.isPending) return
    const next = !keepRunningOnAgentReply
    setKeepRunningOverride(next)
    try {
      await updateAutomation.mutateAsync({
        id: detail.id,
        body: { keepRunningOnAgentReply: next },
      })
      toast.success(
        next
          ? "A automação continua mesmo se o consultor responder."
          : "Mensagem do consultor volta a encerrar a automação.",
      )
    } catch (e) {
      setKeepRunningOverride(!next)
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar a opção")
    }
  }, [detail, keepRunningOnAgentReply, updateAutomation])

  const toggleActive = useCallback(async () => {
    if (!detail || toggleAutomation.isPending) return
    try {
      const next = await toggleAutomation.mutateAsync(detail.id)
      toast.success(next.active ? "Automação ativada" : "Automação pausada")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível alterar o status")
    }
  }, [detail, toggleAutomation])

  const Placeholder = d4 ? FlowPlaceholderD4 : EditorPlaceholder

  if (!detail && !automation.isError) {
    return <Placeholder state="loading" />
  }

  if (automation.isError || !detail) {
    return (
      <Placeholder
        state="error"
        notFound={isNotFoundError(automation.error)}
        message={
          automation.error instanceof Error
            ? automation.error.message
            : "Não foi possível carregar a automação."
        }
        onRetry={() => void automation.refetch()}
      />
    )
  }

  const isEmpty = nodes.every((n) => n.id === TRIGGER_NODE_ID)
  const fitToView = () => void fitView({ padding: 0.3, maxZoom: 0.85, minZoom: 0.2, duration: 500 })
  /** "Adicionar bloco" a partir de um card: liga na primeira saída dele. */
  const addAfterNode = (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId)
    const firstOut = node?.data.outputs[0]?.key
    if (node && firstOut) {
      pendingConn.current = { sourceId: node.id, sourceHandle: firstOut }
    } else if (node) {
      pendingPosition.current = { x: node.position.x + 340, y: node.position.y }
    }
    setPickerOpen(true)
  }

  const canvas = (
    <>
      <ReactFlow
        nodes={displayNodes}
        edges={styledEdges}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onNodesDelete={(deleted) => {
          const ids = new Set(deleted.map((n) => n.id))
          if (deleted.some((n) => n.id === selectedNodeId)) {
            setSelectedNodeId(null)
          }
          setNodes((prev) =>
            prev.map((n) => {
              if (ids.has(n.id)) return n
              return {
                ...n,
                data: {
                  ...n.data,
                  outputs: n.data.outputs.map((o) =>
                    o.target && ids.has(o.target) ? { ...o, target: undefined } : o,
                  ),
                  config: stripDeletedStepTargets(n.data.config ?? {}, ids, n.data.stepType),
                },
              }
            }),
          )
        }}
        onConnect={onConnect}
        isValidConnection={isValidConnection}
        onConnectStart={onConnectStart}
        onConnectEnd={onConnectEnd as unknown as (event: MouseEvent | TouchEvent) => void}
        nodeTypes={nodeTypes}
        edgeTypes={d4 ? edgeTypesD4 : edgeTypes}
        ariaLabelConfig={d4 ? FLOW_ARIA_D4 : undefined}
        onNodeMouseEnter={(_, n) => setHovered(n.id)}
        onNodeMouseLeave={() => setHovered(null)}
        onNodeClick={(_, n) => setSelectedNodeId(n.id)}
        onPaneClick={() => {
          setHovered(null)
          setSelectedNodeId(null)
          setPaneMenu(null)
          setNodeMenu(null)
        }}
        onPaneContextMenu={(e) => {
          e.preventDefault()
          if (!canEdit) return
          setNodeMenu(null)
          setPaneMenu({
            x: e.clientX,
            y: e.clientY,
            prev: document.activeElement instanceof HTMLElement ? document.activeElement : null,
          })
          pendingPosition.current = screenToFlowPosition({ x: e.clientX, y: e.clientY })
        }}
        onNodeContextMenu={(e, node) => {
          if (node.type !== "flowNode") return
          e.preventDefault()
          if (!canEdit) return
          setPaneMenu(null)
          setNodeMenu({ id: node.id, x: e.clientX, y: e.clientY })
        }}
        onDragOver={onDragOver}
        onDrop={onDrop}
        // Backspace/Delete ficam em useFlowKeys: o da biblioteca age também com uma janela aberta por cima.
        deleteKeyCode={null}
        nodesDraggable={canEdit}
        nodesConnectable={canEdit}
        elementsSelectable
        zoomOnDoubleClick={false}
        connectionLineType={"smoothstep" as never}
        connectionLineStyle={{ stroke: connectStroke, strokeWidth: 2 }}
        defaultViewport={{ x: 0, y: 0, zoom: OPEN_VIEW_ZOOM }}
        minZoom={0.2}
        maxZoom={1.6}
        proOptions={{ hideAttribution: true }}
        className="bg-background"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={d4 ? 2 : 1.4}
          color={d4 ? "var(--d4-fx-dot)" : "var(--border)"}
        />
        {d4 ? <FlowMiniMapD4 /> : <>
        <Controls
          className="!rounded-lg !border !border-border !bg-[var(--color-bg-card)] !shadow-sm [&_button]:!border-border [&_button]:!bg-[var(--color-bg-card)] [&_button]:!text-foreground [&_button:hover]:!bg-muted"
          showInteractive={false}
        />
        <MiniMap
          pannable
          zoomable
          className="!rounded-lg !border !border-border !bg-[var(--color-bg-card)]"
          maskColor="color-mix(in oklch, var(--muted) 60%, transparent)"
          nodeColor={(n) => {
            const d = n.data as FlowNodeData
            return TOPIC_META[d.topic]?.color ?? "var(--muted-foreground)"
          }}
          nodeStrokeWidth={0}
        />
        </>}
      </ReactFlow>

      {d4 ? (
        <FlowOverlaysD4 empty={isEmpty} onFit={fitToView} />
      ) : <>
      <Legend />
      <StatsPeriodPicker value={statsPeriod} onChange={setStatsPeriod} />

      {isEmpty && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="pointer-events-auto max-w-sm rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--color-bg-card)] px-6 py-5 text-center shadow-[var(--glass-shadow-sm)]">
            <p className="text-sm font-bold text-[var(--text-strong)]">
              Esta automação ainda não tem passos
            </p>
            <p className="mt-1 text-[13px] text-[var(--text-muted)]">
              Arraste um bloco da paleta à esquerda, ou puxe uma conexão do
              gatilho, para criar o primeiro passo do fluxo.
            </p>
          </div>
        </div>
      )}
      </>}

      <LogsModal
        automationId={automationId}
        target={logsTarget}
        open={logsTarget !== null}
        onOpenChange={(o) => !o && setLogsTarget(null)}
        period={statsPeriod}
      />
      <StepPickerModal
        open={pickerOpen}
        onClose={() => {
          setPickerOpen(false)
          pendingPosition.current = null
          pendingConn.current = null
        }}
        onSelect={(type, presetConfig) => addNode(type, undefined, presetConfig)}
      />

      {d4 && paneMenu ? (
        <D4ContextMenu
          x={paneMenu.x}
          y={paneMenu.y}
          label="Ações do canvas"
          items={[{ label: "Adicionar bloco de automação", icon: IconPlus, onSelect: () => setPickerOpen(true) }]}
          onClose={(refocus) => {
            setPaneMenu(null)
            if (refocus) paneMenu.prev?.focus()
          }}
        />
      ) : null}
      {d4 && nodeMenu ? (
        <D4ContextMenu
          x={nodeMenu.x}
          y={nodeMenu.y}
          label="Ações do passo"
          items={[{ label: "Adicionar bloco", icon: IconPlus, onSelect: () => addAfterNode(nodeMenu.id) }]}
          onClose={(refocus) => {
            setNodeMenu(null)
            if (refocus) document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(nodeMenu.id)}"]`)?.focus()
          }}
        />
      ) : null}

      {!d4 && paneMenu && (
        <>
          <div
            className="fixed inset-0 z-(--z-overlay)"
            onClick={() => setPaneMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault()
              setPaneMenu(null)
            }}
          />
          <div
            className="fixed z-(--z-sheet) min-w-[208px] overflow-hidden rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] py-1 shadow-[var(--glass-shadow)] backdrop-blur-md"
            style={{ top: paneMenu.y, left: paneMenu.x }}
          >
            <button
              type="button"
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--brand-primary)]/12"
              onClick={() => {
                setPickerOpen(true)
                setPaneMenu(null)
              }}
            >
              <IconPlus className="size-4 text-[var(--text-secondary)]" strokeWidth={2.2} />
              Adicionar bloco de automação
            </button>
          </div>
        </>
      )}

      {!d4 && nodeMenu && (
        <>
          <div
            className="fixed inset-0 z-(--z-overlay)"
            onClick={() => setNodeMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault()
              setNodeMenu(null)
            }}
          />
          <div
            className="fixed z-(--z-sheet) min-w-[208px] overflow-hidden rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] py-1 shadow-[var(--glass-shadow)] backdrop-blur-md"
            style={{ top: nodeMenu.y, left: nodeMenu.x }}
          >
            <button
              type="button"
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--brand-primary)]/12"
              onClick={() => {
                addAfterNode(nodeMenu.id)
                setNodeMenu(null)
              }}
            >
              <IconPlus className="size-4 text-[var(--text-secondary)]" strokeWidth={2.2} />
              Adicionar bloco
            </button>
          </div>
        </>
      )}

      <FlowSimulator
        open={simOpen}
        onOpenChange={(o) => {
          setSimOpen(o)
          if (!o) setSimNodeId(null)
        }}
        nodes={nodes}
        edges={edges}
        onStepChange={d4 ? setSimNodeId : setSelectedNodeId}
      />
    </>
  )

  if (d4) {
    const { runs, successRate } = flowRunSummary(statsData)
    return (
      <LogsContext.Provider value={logsContext}>
        <FlowFrameD4
          palette={canEdit ? <NodePaletteDrawer onAdd={(type, presetConfig) => addNode(type, undefined, presetConfig)} /> : null}
          readOnly={!canEdit}
          header={{
            name: name || detail.name,
            active,
            dirty,
            saving: replaceAutomation.isPending,
            trigger: nodes.find((n) => n.id === TRIGGER_NODE_ID)?.data.title ?? "Gatilho",
            runs: runsLabel(runs, successRate, statsPeriod),
            canSimulate: !isEmpty,
            canEdit,
            editing: editingName,
            draft: nameDraft,
            onDraft: setNameDraft,
            onRename: beginRename,
            onCommit: () => void commitName(),
            onCancel: () => setEditingName(false),
            onSimulate: () => setSimOpen(true),
            onSave: () => void saveFlow(),
            menu: [
              // Ações que escrevem só aparecem com `automation:edit`.
              ...(canEdit
                ? [
                    {
                      icon: active ? IconPlayerPause : IconPlayerPlay,
                      label: active ? "Pausar automação" : "Ativar automação",
                      onSelect: () => void toggleActive(),
                    },
                    { icon: IconPencil, label: "Renomear", onSelect: beginRename },
                    {
                      icon: IconMessageCheck,
                      label: "Continuar se o consultor responder",
                      checked: keepRunningOnAgentReply,
                      onSelect: () => void toggleKeepRunningOnAgentReply(),
                    },
                    { icon: IconSitemap, label: "Auto alinhar", separated: true, onSelect: () => runLayout(direction) },
                  ]
                : []),
              { icon: IconMaximize, label: "Ajustar à tela", onSelect: fitToView },
              {
                icon: showErrors ? IconEyeOff : IconEye,
                label: showErrors ? "Ocultar erros" : "Mostrar erros",
                onSelect: () => {
                  setShowErrors(!showErrors)
                  toast(showErrors ? "Conexões de erro ocultas" : "Conexões de erro visíveis")
                },
              },
              { icon: IconDeviceMobile, label: "Simular fluxo", disabled: isEmpty, onSelect: () => setSimOpen(true) },
              { icon: IconDownload, label: "Exportar JSON", onSelect: exportJson },
              // Período dos números dos cartões: o protótipo não tem seletor no canvas.
              ...STATS_PERIOD_OPTIONS.map((o, i) => ({
                label: `Números: ${o.label}`,
                radio: true,
                checked: o.value === statsPeriod,
                separated: i === 0,
                onSelect: () => setStatsPeriod(o.value),
              })),
            ],
          }}
        >
          {canvas}
        </FlowFrameD4>
      </LogsContext.Provider>
    )
  }

  return (
    <LogsContext.Provider value={logsContext}>
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      <PageHeader
        back={{ href: "/automations", label: "Automações" }}
        icon={<IconBolt size={22} stroke={2.2} />}
        title={
          editingName ? (
            <input
              ref={nameInputRef}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => void commitName()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  void commitName()
                }
                if (e.key === "Escape") {
                  e.preventDefault()
                  setEditingName(false)
                }
              }}
              aria-label="Nome da automação"
              className="min-w-[10rem] max-w-[min(42vw,28rem)] rounded-md bg-transparent px-1 font-display text-[22px] font-bold leading-tight tracking-tight text-[var(--text-primary)] outline-none ring-2 ring-primary/35"
            />
          ) : (
            <button
              type="button"
              onClick={beginRename}
              title="Clique para renomear"
              className="max-w-[min(42vw,28rem)] truncate text-left transition-opacity hover:opacity-80"
            >
              {name || detail.name}
            </button>
          )
        }
        titleAccessory={
          <div className="flex items-center gap-2">
            <span
              className={
                active
                  ? "rounded-full bg-[var(--color-success-subtle,#dcfce7)] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-emerald-700"
                  : "rounded-full bg-[var(--color-bg-subtle)] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]"
              }
            >
              {active ? "Ativa" : "Pausada"}
            </span>
            {dirty ? (
              <span className="rounded-full bg-[var(--color-amber-soft,#fef3c7)] px-2.5 py-0.5 text-[11px] font-extrabold tracking-tight text-[var(--color-amber-text,#92400e)]">
                Alterações não salvas
              </span>
            ) : null}
          </div>
        }
        actions={
          <>
            <PageGhostButton onClick={() => setSimOpen(true)} disabled={isEmpty}>
              <IconDeviceMobile size={16} stroke={2.2} />
              Simular
            </PageGhostButton>
            <PagePrimaryButton onClick={() => void saveFlow()} disabled={!dirty || replaceAutomation.isPending}>
              <IconDeviceFloppy size={16} stroke={2.2} />
              {replaceAutomation.isPending ? "Salvando…" : dirty ? "Salvar" : "Salvo"}
            </PagePrimaryButton>
            <PageActionsMenu
            items={[
              {
                icon: active ? <IconPlayerPause size={16} stroke={2.2} /> : <IconPlayerPlay size={16} stroke={2.2} />,
                label: active ? "Pausar automação" : "Ativar automação",
                onClick: () => void toggleActive(),
                active,
              },
              {
                icon: <IconPencil size={16} stroke={2.2} />,
                label: "Renomear",
                onClick: beginRename,
              },
              {
                icon: <IconMessageCheck size={16} stroke={2.2} />,
                label: "Continuar se o consultor responder",
                onClick: () => void toggleKeepRunningOnAgentReply(),
                active: keepRunningOnAgentReply,
              },
              {
                icon: <IconSitemap size={16} stroke={2.2} />,
                label: "Auto alinhar",
                onClick: () => runLayout(direction),
                divider: true,
              },
              {
                icon: <IconMaximize size={16} stroke={2.2} />,
                label: "Ajustar à tela",
                onClick: fitToView,
              },
              {
                icon: showErrors ? <IconEyeOff size={16} stroke={2.2} /> : <IconEye size={16} stroke={2.2} />,
                label: showErrors ? "Ocultar erros" : "Mostrar erros",
                onClick: () => setShowErrors((v) => !v),
                active: showErrors,
              },
              {
                icon: <IconDeviceMobile size={16} stroke={2.2} />,
                label: "Simular fluxo",
                onClick: () => setSimOpen(true),
                disabled: isEmpty,
              },
              {
                icon: <IconDownload size={16} stroke={2.2} />,
                label: "Exportar JSON",
                onClick: exportJson,
              },
            ]}
            />
          </>
        }
      />

      <div className="crm-flow-editor relative flex min-h-0 flex-1 overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] shadow-[var(--glass-shadow-sm)]">
      <NodePaletteDrawer onAdd={(type, presetConfig) => addNode(type, undefined, presetConfig)} />

      <div className="relative min-h-0 min-w-0 flex-1">

      {canvas}
      </div>
      </div>
    </div>
    </LogsContext.Provider>
  )
}

/**
 * Período dos contadores de todos os cards (Sucessos/Alertas/Erros e o % por
 * saída). "Hoje"/"Ontem" são dias de Brasília — o backend calcula o corte.
 */
function StatsPeriodPicker({
  value,
  onChange,
}: {
  value: StatsPeriod
  onChange: (p: StatsPeriod) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Período dos números"
      className="absolute top-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-md border border-border bg-[var(--color-bg-card)] p-0.5 text-[11px] shadow-sm"
    >
      <span className="px-1.5 text-muted-foreground">Números:</span>
      {STATS_PERIOD_OPTIONS.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={
              on
                ? "rounded px-2 py-0.5 font-semibold bg-foreground text-background"
                : "rounded px-2 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            }
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function Legend() {
  return (
    <div className="pointer-events-none absolute top-4 right-4 z-10 flex items-center gap-2.5 rounded-md border border-border bg-[var(--color-bg-card)] px-2 py-1 text-[10px] shadow-sm">
      {(Object.keys(ROUTE_META) as RouteType[]).map((k) => {
        const m = ROUTE_META[k]
        return (
          <div key={k} className="flex items-center gap-1.5 text-muted-foreground">
            <span
              className="inline-block h-0 w-4 border-t-2"
              style={{
                borderColor: m.color,
                borderStyle: m.dashed ? "dashed" : "solid",
              }}
            />
            {m.label}
          </div>
        )
      })}
    </div>
  )
}

function EditorPlaceholder({
  state,
  message,
  onRetry,
}: {
  state: "loading" | "error"
  message?: string
  onRetry?: () => void
}) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      <PageHeader
        back={{ href: "/automations", label: "Automações" }}
        icon={<IconBolt size={22} stroke={2.2} />}
        title={state === "loading" ? "Carregando fluxo…" : "Fluxo indisponível"}
      />
      {state === "loading" ? (
        <AppLoading variant="inline" className="min-h-0 flex-1" label="Carregando automação" />
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-[var(--radius-xl)] border border-border bg-card">
          <div className="max-w-sm text-center">
            <p className="text-sm font-bold text-foreground">
              Não foi possível abrir o fluxo
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">{message}</p>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 rounded-full bg-primary px-4 py-2 text-[12px] font-extrabold tracking-tight text-primary-foreground"
              >
                Tentar novamente
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}

export function FlowEditor({ automationId }: { automationId: string }) {
  return (
    <ReactFlowProvider>
      <InnerEditor automationId={automationId} />
    </ReactFlowProvider>
  )
}
