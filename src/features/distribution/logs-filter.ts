/**
 * Regras da lista de logs de distribuição (rótulos, filtros e opções). Moradas
 * aqui para a lista clássica e a aba Histórico da D4 usarem exatamente a mesma conta.
 */
import type { DepartmentDistributionStat, DistributionLog } from "@/features/distribution/api";

export const DIST_REASON_LABELS: Record<string, string> = {
  ASSIGNED: "Distribuído",
  SMART_DISTRIBUTION_NOT_ENABLED: "Módulo desabilitado",
  DISTRIBUTION_DISABLED: "Distribuição desligada",
  NO_ELIGIBLE_RESPONSIBLE: "Sem responsável",
  NO_DEPARTMENT: "Sem departamento habilitado",
  RETIRED_WHATSAPP_CHANNEL: "Canal WhatsApp encerrado",
  QUEUED: "Na fila de espera",
};

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type LogResultFilter = "all" | "success" | "failure";

export function logInIsoRange(createdAt: string, from: string, to: string): boolean {
  const t = new Date(createdAt).getTime();
  if (Number.isNaN(t)) return true;
  if (from) {
    const start = new Date(`${from}T00:00:00`).getTime();
    if (!Number.isNaN(start) && t < start) return false;
  }
  if (to) {
    const end = new Date(`${to}T23:59:59.999`).getTime();
    if (!Number.isNaN(end) && t > end) return false;
  }
  return true;
}

/** Origens distintas (logs juntados como "AUTOMATION+SYSTEM" entram separados). */
export function logOrigins(items: DistributionLog[]): string[] {
  const set = new Set<string>();
  for (const log of items) {
    const raw = log.triggerSource?.trim();
    if (!raw) continue;
    for (const part of raw.split("+")) {
      const p = part.trim();
      if (p) set.add(p);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function logDepartmentOptions(
  deptStats: DepartmentDistributionStat[],
  items: DistributionLog[],
): { value: string; label: string }[] {
  const map = new Map<string, string>();
  for (const row of deptStats) {
    map.set(row.departmentId ?? "__none__", row.departmentName);
  }
  for (const log of items) {
    const key = log.departmentId ?? "__none__";
    if (!map.has(key)) {
      map.set(key, log.departmentName ?? "Sem departamento");
    }
  }
  return Array.from(map.entries())
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

export interface LogFilters {
  search: string;
  result: LogResultFilter;
  origin: string;
  department: string;
  dateFrom: string;
  dateTo: string;
}

export function filterDistributionLogs(items: DistributionLog[], f: LogFilters): DistributionLog[] {
  const query = f.search.trim().toLocaleLowerCase("pt-BR");

  return items.filter((log) => {
    const searchable = [
      log.contactPhone,
      log.contactName,
      log.selectedUserName,
      log.departmentName,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("pt-BR");
    if (query && !searchable.includes(query)) return false;
    if (f.result === "success" && !log.success) return false;
    if (f.result === "failure" && log.success) return false;
    if (f.department !== "all") {
      const key = log.departmentId ?? "__none__";
      if (key !== f.department) return false;
    }
    if (f.origin !== "all") {
      const parts = (log.triggerSource || "")
        .split("+")
        .map((s) => s.trim())
        .filter(Boolean);
      if (!parts.includes(f.origin) && log.triggerSource !== f.origin) return false;
    }
    if (!logInIsoRange(log.createdAt, f.dateFrom, f.dateTo)) return false;
    return true;
  });
}

/** Rótulo do resultado, como na lista clássica. */
export function logResultLabel(log: Pick<DistributionLog, "reason" | "success">): string {
  return DIST_REASON_LABELS[log.reason] ?? (log.success ? "Distribuído" : log.reason);
}
