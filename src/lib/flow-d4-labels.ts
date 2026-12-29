import { WEBHOOK_VARIABLE_OPTIONS } from "./automation-webhook-variables"
import type { Output, RouteType } from "./flow-data"
import { INTERNAL_TEMPLATE_VARIABLE_OPTIONS } from "./internal-template-variables"

/* Só desenho da nova interface: nada daqui volta para o que é salvo. */

/** Saídas que o motor marca como "erro" mas são um caminho normal (protótipo d4-fx.js `outsFor`). */
const NORMAL_PATHS: Record<string, string> = {
  business_hours: "false",
  check_agent_status: "false",
  closing_protocol: "encerrar",
}

/** Tipo de caminho para a COR da saída e da conexão. O `kind` guardado não muda. */
export function drawnRouteD4(stepType: string | undefined, output: Output | undefined): RouteType {
  if (!output) return "navigation"
  return stepType && NORMAL_PATHS[stepType] === output.key ? "navigation" : output.kind
}

const DAYS = ["Dom.", "Seg.", "Ter.", "Qua.", "Qui.", "Sex.", "Sáb."]

function hour(value: unknown, fallback: string): string {
  const [h, m] = String(typeof value === "string" && value ? value : fallback).split(":")
  const hh = Number(h)
  if (!Number.isFinite(hh)) return ""
  return m && m !== "00" ? `${hh}h${m}` : `${hh}h`
}

function daysText(days: number[]): string {
  // Domingo no fim: "Seg. a dom.".
  const order = (d: number) => (d === 0 ? 7 : d)
  const list = [...new Set(days)].filter((d) => d >= 0 && d <= 6).sort((a, b) => order(a) - order(b))
  if (list.length === 0) return ""
  const run = list.every((d, i) => i === 0 || order(d) === order(list[i - 1]) + 1)
  const names = list.map((d) => DAYS[d])
  const text =
    list.length > 2 && run
      ? `${names[0]} a ${names[names.length - 1].toLowerCase()}`
      : names.map((n, i) => (i ? n.toLowerCase() : n)).join(", ").replace(/, ([^,]*)$/, " e $1")
  return text
}

/**
 * Texto do cartão "Horário comercial": "Seg. a sex., 8h às 18h".
 * Só cita a cidade do relógio quando não é o horário de Brasília.
 */
export function businessHoursText(config: unknown): string {
  const cfg = (config && typeof config === "object" ? config : {}) as Record<string, unknown>
  const slots = Array.isArray(cfg.schedule) ? (cfg.schedule as Array<Record<string, unknown> | null>) : []
  const zone = typeof cfg.timezone === "string" && cfg.timezone.trim() ? cfg.timezone.trim() : "America/Sao_Paulo"
  const place = zone === "America/Sao_Paulo" ? "Brasília" : (zone.split("/").pop() ?? zone).replace(/_/g, " ")
  const parts = slots.flatMap((s) => {
    const days = daysText(Array.isArray(s?.days) ? (s.days as unknown[]).map(Number) : [])
    return days ? [`${days}, ${hour(s?.from, "00:00")} às ${hour(s?.to, "23:59")}`] : []
  })
  if (parts.length === 0) return `Sem horário definido · horário de ${place}`
  return parts.join(" · ") + (place === "Brasília" ? "" : ` (horário de ${place})`)
}

const VARIABLE_LABELS = new Map(
  [...WEBHOOK_VARIABLE_OPTIONS, ...INTERNAL_TEMPLATE_VARIABLE_OPTIONS].map((o) => [o.token.replace(/[{}\s]/g, ""), o.label]),
)

/**
 * Prévia do WhatsApp: a mensagem ainda não tem cliente, então a variável vira o
 * nome dela entre colchetes ("{{contact.name}}" → "[Nome]"), nunca um dado inventado.
 */
export function variableText(text: string): string {
  return text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, raw: string) => {
    const [path, filter] = raw.split("|").map((p) => p.trim())
    if (/^\d+$/.test(path)) return `[campo ${path} do modelo]`
    const known = VARIABLE_LABELS.get(path)
    const label = known ?? (path.split(".").pop() ?? path).replace(/_/g, " ")
    return filter === "first_name" ? `[primeiro nome: ${label}]` : `[${label}]`
  })
}
