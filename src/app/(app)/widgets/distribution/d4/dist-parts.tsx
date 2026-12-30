"use client";

/**
 * Peças pequenas da Distribuição D4 usadas por mais de uma aba: etiqueta de
 * departamento, situação (motivos de bloqueio da API), CRM aberto/fechado,
 * barra de fila e tempos.
 */
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconEye,
  IconEyeOff,
} from "@tabler/icons-react";

import { D4Avatar, D4Badge, D4Period, D4_PERIOD_PRESET_KEYS_90, D4Tag, type D4Tone } from "@/components/crm/d4";
import { readableOnD4 } from "@/components/crm/d4/format";
import { classifyPresence } from "@/features/distribution/derive";
import {
  BLOCK_REASON_LABELS,
  type DistributionBlockReason,
  type DistributionResponsibleDto,
} from "@/features/distribution/types";

/** "Ver: Inteligente | Por Leads": só muda o que a aba mostra, não o motor da organização. */
export function ViewModeBar({ view, onChange }: { view: "smart" | "leads"; onChange: (v: "smart" | "leads") => void }) {
  return (
    <div className="d4-dist-viewbar">
      <span className="d4-meta" id="d4-dist-view-l">
        Ver
      </span>
      <div className="d4-seg" role="group" aria-labelledby="d4-dist-view-l">
        <button type="button" className="d4-seg-item" aria-pressed={view === "smart"} onClick={() => onChange("smart")}>
          <span data-l="Inteligente">Inteligente</span>
        </button>
        <button type="button" className="d4-seg-item" aria-pressed={view === "leads"} onClick={() => onChange("leads")}>
          <span data-l="Por Leads">Por Leads</span>
        </button>
      </div>
    </div>
  );
}

const ORIGIN_LABELS: Record<string, string> = {
  INBOUND: "Mensagem nova",
  AUTOMATION: "Automação",
  AI_AGENT: "Agente de IA",
  AI: "Agente de IA",
  RETRY: "Reprocessar",
  REDISTRIBUTE: "Redistribuição",
  SYSTEM: "Sistema",
  MANUAL: "Manual",
};

/** Origem da distribuição em português ("AUTOMATION+SYSTEM" → "Automação + Sistema"); código desconhecido segue como veio. */
export function originLabel(raw: string | null | undefined): string {
  return (raw ?? "")
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => ORIGIN_LABELS[p.toUpperCase()] ?? p)
    .join(" + ");
}

export const num = (n: number) => n.toLocaleString("pt-BR");

/**
 * Cor da etiqueta do departamento. Se a cor cadastrada só aceita letra escura, mas um tom
 * um pouco mais fechado da mesma cor já aceita letra branca (contraste de 4,5), usa esse tom,
 * como no protótipo. Cor clara de verdade (amarelo, por exemplo) fica como foi cadastrada.
 */
export function deptTagColor(color: string | null | undefined): string | null | undefined {
  const m = /^#([0-9a-f]{6})$/i.exec((color ?? "").trim());
  if (!m || readableOnD4(color) !== "dark") return color;
  const rgb = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16));
  for (let k = 0.95; k >= 0.7; k -= 0.05) {
    const c = rgb.map((v) => Math.round(v * k));
    const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    if (1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5) return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  }
  return color;
}

export function DeptTag({ name, color }: { name: string; color?: string | null }) {
  return <D4Tag tag={{ id: name, name, color: deptTagColor(color) }} />;
}

export function firstName(name: string | null | undefined, email?: string | null) {
  return (name ?? email ?? "Consultor").trim().split(/\s+/)[0] || "Consultor";
}

export function displayName(r: Pick<DistributionResponsibleDto, "name" | "email">) {
  return r.name ?? r.email ?? "Sem nome";
}

/** "35 min", "1 h 20 min" (tempo de espera). */
export function waitLabel(min: number): string {
  if (min < 60) return `${Math.max(0, min)} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** "há 12 min", "há 3 h", "há 2 dias" a partir de uma data. */
export function agoLabel(iso: string | null | undefined, now: number): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const min = Math.max(0, Math.round((now - t) / 60_000));
  if (min < 60) return `há ${min} min`;
  if (min < 60 * 24) return `há ${Math.floor(min / 60)} h`;
  return `há ${Math.floor(min / 1440)} d`;
}

export function presenceOf(r: DistributionResponsibleDto): "online" | "away" | "offline" {
  const k = classifyPresence(r);
  return k === "ONLINE" ? "online" : k === "AWAY" ? "away" : "offline";
}

export function PersonAvatar({
  r,
  size = "sm",
}: {
  r: DistributionResponsibleDto;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  return (
    <D4Avatar
      name={displayName(r)}
      imageUrl={r.avatarUrl}
      size={size}
      presence={r.participates ? presenceOf(r) : "offline"}
      srLabel={false}
    />
  );
}

const REASON_TONE: Record<DistributionBlockReason, D4Tone> = {
  INACTIVE: "neutral",
  OFFLINE: "neutral",
  ON_PAUSE: "warning",
  OUTSIDE_WORKING_HOURS: "warning",
  PRE_LUNCH: "warning",
  PRE_END: "warning",
  QUEUE_LIMIT_REACHED: "danger",
  TYPE_INCOMPATIBLE: "warning",
  DEPARTMENT_MISMATCH: "warning",
};

/** Situação de agora: "Elegível" ou o primeiro motivo de bloqueio (+N). Só texto da API. */
export function StatusBadge({ r }: { r: DistributionResponsibleDto }) {
  if (r.eligible) {
    return (
      <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
        Elegível
      </D4Badge>
    );
  }
  const [first, ...rest] = r.blockedReasons;
  if (!first) {
    return <D4Badge>{r.participates ? "Indisponível" : BLOCK_REASON_LABELS.INACTIVE}</D4Badge>;
  }
  const tone = REASON_TONE[first];
  return (
    <D4Badge
      tone={tone}
      icon={tone === "danger" ? <IconAlertTriangle aria-hidden /> : undefined}
    >
      {BLOCK_REASON_LABELS[first]}
      {rest.length ? ` +${rest.length}` : ""}
    </D4Badge>
  );
}

/** O mesmo do `CrmBadge` em texto corrido, para a segunda linha da pessoa. */
export function crmText(r: DistributionResponsibleDto, now: number): string | null {
  if (r.systemOnline === undefined) return null;
  if (r.systemOnline) return "CRM aberto";
  const seen = agoLabel(r.lastSeenAt, now);
  return seen ? `CRM fechado, visto ${seen}` : "CRM fechado";
}

/** "CRM aberto agora" / "visto há X": só existe quando o DTO traz `systemOnline`. */
export function CrmBadge({ r, now }: { r: DistributionResponsibleDto; now: number }) {
  if (r.systemOnline === undefined) return null;
  if (r.systemOnline) {
    return (
      <D4Badge tone="success" icon={<IconEye aria-hidden />}>
        CRM aberto
      </D4Badge>
    );
  }
  const seen = agoLabel(r.lastSeenAt, now);
  return (
    <D4Badge icon={<IconEyeOff aria-hidden />}>{seen ? `CRM fechado · visto ${seen}` : "CRM fechado"}</D4Badge>
  );
}

/** Barra de fila: cheia = perigo, ≥ 75 % = atenção. `limit` 0 não divide. */
export function QueueBar({ count, limit }: { count: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, Math.round((count / limit) * 100)) : count > 0 ? 100 : 0;
  const tone = limit > 0 && count >= limit ? "danger" : pct >= 75 ? "warning" : undefined;
  return (
    <span className="d4-progress d4-dist-bar" data-tone={tone} aria-hidden>
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}

/**
 * Interruptor com nome para leitor de tela. Sem `disabled` (o foco não pode
 * sumir): ocupado = `aria-disabled` e o clique é ignorado.
 */
export function DistSwitch({
  checked,
  onToggle,
  busy = false,
  label,
  labelledBy,
  size,
}: {
  checked: boolean;
  onToggle: () => void;
  busy?: boolean;
  label?: string;
  labelledBy?: string;
  size?: "lg";
}) {
  return (
    <button
      type="button"
      role="switch"
      className="d4-sw"
      data-size={size}
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-disabled={busy || undefined}
      onClick={() => {
        if (!busy) onToggle();
      }}
    />
  );
}

/** Período (vazio = todo o período). */
export function PeriodFields({
  period,
  onChange,
}: {
  period: { from: string; to: string };
  onChange: (p: { from: string; to: string }) => void;
}) {
  return (
    <D4Period presets={D4_PERIOD_PRESET_KEYS_90} value={period} onChange={(p) => onChange(p)} />
  );
}
