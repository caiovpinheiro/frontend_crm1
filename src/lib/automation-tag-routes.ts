/**
 * Gatilho "Tag adicionada" com vários caminhos (`triggerConfig.tagRoutes`):
 * cada tag vira uma saída própria no card do gatilho (`tag:<id>`), e o
 * backend começa o fluxo pelo passo ligado à tag adicionada.
 *
 * Espelho no backend: `backend: src/lib/automation-tag-routes.ts`.
 */
import type { Output } from "./flow-data"

export type TagRoute = {
  id: string
  tagName: string
  tagId?: string
  nextStepId?: string
}

export const TAG_ROUTE_HANDLE_PREFIX = "tag:"

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

export function readTagRoutes(cfg: unknown): TagRoute[] {
  const raw = asRecord(cfg).tagRoutes
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      const r = asRecord(item)
      const id = typeof r.id === "string" ? r.id : ""
      if (!id) return null
      return {
        id,
        tagName: typeof r.tagName === "string" ? r.tagName : "",
        ...(typeof r.tagId === "string" && r.tagId ? { tagId: r.tagId } : {}),
        ...(typeof r.nextStepId === "string" && r.nextStepId ? { nextStepId: r.nextStepId } : {}),
      } as TagRoute
    })
    .filter((r): r is TagRoute => r !== null)
}

export function newTagRouteId(): string {
  return `tr_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function tagRouteHandle(routeId: string): string {
  return `${TAG_ROUTE_HANDLE_PREFIX}${routeId}`
}

/**
 * Saídas do card do gatilho. Com `tagRoutes` (só no "Tag adicionada"):
 * uma saída por tag. Senão, a saída única "Iniciar fluxo".
 */
export function triggerOutputs(
  triggerType: string,
  cfg: unknown,
  prev: Output[] = [],
): Output[] {
  const prevByKey = new Map(prev.map((o) => [o.key, o.target]))
  const routes = triggerType === "tag_added" ? readTagRoutes(cfg) : []
  if (routes.length === 0) {
    return [{ key: "next", label: "Iniciar fluxo", kind: "navigation", target: prevByKey.get("next") }]
  }
  return routes.map((r, i) => {
    const key = tagRouteHandle(r.id)
    return {
      key,
      label: r.tagName ? `Tag: ${r.tagName}` : `Tag ${i + 1} (escolha)`,
      kind: "navigation" as const,
      target: prevByKey.has(key) ? prevByKey.get(key) : r.nextStepId,
    }
  })
}
