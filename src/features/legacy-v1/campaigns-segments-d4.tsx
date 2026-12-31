"use client";

/**
 * Campanhas › Segmentos na nova interface (D4) — protótipo d4-m2.js (`vSegments`): cabeçalho com
 * "Campanhas" para voltar e "Novo segmento"; à esquerda os segmentos salvos;
 * à direita o editor (nome, "Contatos que atendem a", condições, contagem e o rodapé
 * Excluir · Descartar · Usar em campanha · Salvar segmento). Excluir pede confirmação (modelo 2).
 *
 * As gravações são as da clássica (`/api/segments`, POST, PUT e DELETE) e a contagem é a prévia de
 * sempre (`/api/campaigns/preview`), só no clique em "Prévia". As condições são os filtros que o CRM grava: estágio de vida,
 * tags (qualquer uma) e busca por nome, e-mail ou telefone; outros filtros já salvos aparecem como
 * condição fixa. "Qualquer condição (OU)" e o número de campanhas que usam o segmento não existem
 * na API: ficam desligados (dado pendente).
 */
import * as React from "react";
import Link from "next/link";
import {
  IconAdjustmentsHorizontal,
  IconAlertCircle,
  IconCheck,
  IconPencil,
  IconPlus,
  IconSearch,
  IconSend,
  IconTrash,
  IconUsersGroup,
} from "@tabler/icons-react";

import {
  D4Badge,
  D4Field,
  D4Input,
  D4MultiSelect,
  D4Select,
  D4SettingsCard,
  D4State,
} from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4SeeInNav } from "@/components/crm/d4/d4-see-in";
import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { apiUrl } from "@/lib/api";
import { describeFilters } from "@/features/campaigns/describe-filters";

export const SEGMENTS_PENDING_OR =
  "Dado pendente: o CRM ainda só junta as condições com E (o contato precisa atender a todas). “Qualquer condição (OU)” ainda não está disponível.";
export const SEGMENTS_PENDING_USE = "Dado pendente: ainda não recebemos quantas campanhas usam o segmento.";

export type SegmentD4 = {
  id: string;
  name: string;
  filters: Record<string, unknown>;
  createdAt: string;
  updatedAt?: string;
};

export type SegmentFiltersD4 = Record<string, unknown>;

const STAGES = [
  { value: "SUBSCRIBER", label: "Assinante" },
  { value: "LEAD", label: "Lead" },
  { value: "MQL", label: "MQL" },
  { value: "SQL", label: "SQL" },
  { value: "OPPORTUNITY", label: "Oportunidade" },
  { value: "CUSTOMER", label: "Cliente" },
  { value: "EVANGELIST", label: "Evangelista" },
];

type CondKey = "stage" | "tag" | "search";
type Cond = { k: CondKey; v: string | string[] } | { k: "extra"; key: string };

const FIELDS: { k: CondKey; label: string; op: string }[] = [
  { k: "stage", label: "Estágio de vida", op: "é" },
  { k: "tag", label: "Tag", op: "tem alguma destas" },
  { k: "search", label: "Nome, e-mail ou telefone", op: "contém" },
];

const KNOWN = new Set(["lifecycleStage", "tagIds", "search"]);

function hasValue(v: unknown): boolean {
  if (v === undefined || v === null || v === "" || v === false) return false;
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

function condsOf(f: SegmentFiltersD4): Cond[] {
  const out: Cond[] = [];
  if (typeof f.lifecycleStage === "string" && f.lifecycleStage) out.push({ k: "stage", v: f.lifecycleStage });
  if (Array.isArray(f.tagIds) && f.tagIds.length) out.push({ k: "tag", v: f.tagIds.filter((x): x is string => typeof x === "string") });
  if (typeof f.search === "string" && f.search.trim()) out.push({ k: "search", v: f.search });
  for (const key of Object.keys(f)) if (!KNOWN.has(key) && hasValue(f[key])) out.push({ k: "extra", key });
  return out;
}

function filtersOf(conds: Cond[], base: SegmentFiltersD4): SegmentFiltersD4 {
  const f: SegmentFiltersD4 = {};
  for (const c of conds) {
    if (c.k === "extra") f[c.key] = base[c.key];
    else if (c.k === "stage" && typeof c.v === "string" && c.v) f.lifecycleStage = c.v;
    else if (c.k === "tag" && Array.isArray(c.v) && c.v.length) f.tagIds = c.v;
    else if (c.k === "search" && typeof c.v === "string" && c.v.trim()) f.search = c.v.trim();
  }
  return f;
}

/** Resumo das condições ("Estágio de vida é Cliente · Tags: VIP"), estágio em português. */
function condText(f: SegmentFiltersD4, tags: { id: string; name: string }[]): string {
  const { lifecycleStage, ...rest } = f;
  const stage = typeof lifecycleStage === "string" ? STAGES.find((s) => s.value === lifecycleStage)?.label ?? lifecycleStage : "";
  return [stage ? `Estágio de vida é ${stage}` : "", describeFilters(rest, { tags })].filter(Boolean).join(" · ");
}

const PENDING_COUNT = "Dado pendente: a lista ainda não traz quantos contatos há em cada segmento. Abra o segmento e clique em Prévia.";

async function previewCount(filters: SegmentFiltersD4): Promise<number> {
  const res = await fetch(apiUrl("/api/campaigns/preview"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filters }),
  });
  if (!res.ok) throw new Error("Não foi possível contar os contatos.");
  const data = await res.json();
  return Number(data.count ?? 0);
}

const fmt = (n: number) => n.toLocaleString("pt-BR");
/** "hoje", "ontem", "há 3 dias" (dias do calendário); depois de um mês, a data. */
export const updatedAgo = (iso: string | undefined, now = new Date()) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const n = Math.max(0, Math.round((day(now) - day(d)) / 86_400_000));
  if (n === 0) return "hoje";
  if (n === 1) return "ontem";
  return n <= 30 ? `há ${n} dias` : `em ${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })}`;
};

export interface SegmentsD4Props {
  segments: SegmentD4[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  tags: { id: string; name: string }[];
  saving: boolean;
  /** Grava (id nulo cria) e devolve o segmento salvo, se a API devolver. */
  onSave: (input: { id: string | null; name: string; filters: SegmentFiltersD4 }) => Promise<SegmentD4 | null>;
  /** Exclui; devolve "missing" quando o servidor diz que o segmento já não existe (404). */
  onDelete: (id: string) => Promise<void | "missing">;
}

export function SegmentsD4(p: SegmentsD4Props) {
  const [sel, setSel] = React.useState<string | "new" | null>(null);
  const current = sel === "new" ? null : (p.segments.find((s) => s.id === sel) ?? p.segments[0] ?? null);
  const { confirm, dialog } = useConfirm();
  const [notice, setNotice] = React.useState<string | null>(null);
  const editorKey = current?.id ?? "new";

  const askDelete = async (seg: SegmentD4, count: number | null) => {
    setNotice(null);
    await confirm({
      title: "Excluir o segmento?",
      description: (
        <>
          Você está prestes a excluir <strong>{seg.name}</strong>
          {count != null ? ` (${fmt(count)} ${count === 1 ? "contato" : "contatos"})` : ""}.
        </>
      ),
      // Texto conferido no backend (DELETE /api/segments/:id). Se o servidor recusar (409), a `message`
      // dele aparece dentro desta janela, que fica aberta (useConfirm mostra o erro da action).
      consequences: [
        "Confira antes se alguma campanha em rascunho ou agendada usa este segmento.",
        "As campanhas concluídas mantêm o histórico de envios.",
      ],
      extra: <p className="d4-k1-sg-note">Os contatos não são apagados, só o agrupamento. Não dá para desfazer.</p>,
      confirmLabel: "Excluir segmento",
      pendingLabel: "Excluindo…",
      destructive: true,
      closeButton: true,
      action: async () => {
        const r = await p.onDelete(seg.id);
        setSel(null);
        setNotice(r === "missing" ? "Este segmento já não existe" : null);
      },
    });
  };

  const header = (
    <D4PageHeader
      as="header"
      back={{ href: "/campaigns", label: "Campanhas", text: true, className: "d4-k1-back" }}
      className="d4-k1-ph"
      title="Segmentos"
      subtitle="Grupos de contatos salvos para usar nas campanhas"
      globalSearch={<D4Cmdk />}
      primary={
        <button type="button" className="d4-btn d4-k1-primary" data-d4-cta onClick={() => setSel("new")}>
          <IconPlus aria-hidden />
          <span>Novo segmento</span>
        </button>
      }
    />
  );

  if (p.loading) {
    return (
      <>
        {header}
        <div className="d4-k1-sg" aria-busy="true" aria-label="Carregando segmentos">
          <div className="d4-k1-sg-list">
            {[0, 1, 2].map((i) => (
              <D4Skeleton key={i} className="d4-k1-sg-skrow" />
            ))}
          </div>
          <div className="d4-scard">
            <D4Skeleton className="d4-k1-sg-sk1" />
            <D4Skeleton className="d4-k1-sg-sk2" />
            <D4Skeleton className="d4-k1-sg-sk2" />
            <D4Skeleton className="d4-k1-sg-sk3" />
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      {notice ? (
        <p className="d4-k1-sg-notice" role="status">
          {notice}
        </p>
      ) : null}
      <div className="d4-k1-sg">
        <section aria-label="Segmentos salvos" className="d4-k1-sg-list">
          {p.error ? (
            <div className="d4-scard">
              <D4State
                kind="error"
                title="Não foi possível carregar os segmentos"
                text="A conexão falhou. Tente de novo em instantes."
                actions={
                  <button type="button" className="d4-btn d4-k1-primary" onClick={p.onRetry}>
                    Tentar de novo
                  </button>
                }
              />
            </div>
          ) : p.segments.length === 0 ? (
            <div className="d4-scard">
              <D4State icon={IconUsersGroup} title="Nenhum segmento salvo" text="Crie um grupo de contatos com condições, como estágio de vida, tag ou busca." />
            </div>
          ) : (
            <>
              <p className="d4-k1-sg-cols">
                <span>
                  Campanhas <D4PendingBadge title={SEGMENTS_PENDING_USE} />
                </span>
                <span>
                  Contatos <D4PendingBadge title={PENDING_COUNT} />
                </span>
              </p>
              <ul className="d4-k1-sg-ul">
                {p.segments.map((s) => (
                  <SegmentRow key={s.id} seg={s} current={current?.id === s.id} onOpen={() => setSel(s.id)} />
                ))}
              </ul>
            </>
          )}
        </section>
        <SegmentEditor
          key={editorKey}
          seg={current}
          tags={p.tags}
          saving={p.saving}
          onSave={async (input) => {
            const saved = await p.onSave(input);
            if (saved?.id) setSel(saved.id);
          }}
          onDelete={askDelete}
          focusName={sel === "new"}
        />
      </div>
      {dialog}
    </>
  );
}

function SegmentRow({ seg, current, onOpen }: { seg: SegmentD4; current: boolean; onOpen: () => void }) {
  const upd = updatedAgo(seg.updatedAt ?? seg.createdAt);
  return (
    <li>
      <button type="button" className="d4-k1-sg-row" aria-current={current} onClick={onOpen}>
        <span className="d4-k1-sg-tile">
          <IconUsersGroup aria-hidden />
        </span>
        <span className="d4-k1-sg-main">
          <span className="d4-k1-sg-title">{seg.name}</span>
          <span className="d4-k1-sg-meta">
            — campanhas
            {upd ? <span suppressHydrationWarning> · atualizado {upd}</span> : null}
          </span>
        </span>
        <span className="d4-k1-sg-end">
          <strong className="d4-k1-num">—</strong>
          <span className="d4-sr"> contatos</span>
        </span>
      </button>
    </li>
  );
}

function SegmentEditor({
  seg,
  tags,
  saving,
  onSave,
  onDelete,
  focusName = false,
}: {
  seg: SegmentD4 | null;
  /** "Novo segmento": o foco começa no nome. */
  focusName?: boolean;
  tags: { id: string; name: string }[];
  saving: boolean;
  onSave: (input: { id: string | null; name: string; filters: SegmentFiltersD4 }) => Promise<void>;
  onDelete: (seg: SegmentD4, count: number | null) => void;
}) {
  const base = React.useMemo(() => seg?.filters ?? {}, [seg]);
  const initial = React.useMemo<Cond[]>(() => (seg ? condsOf(base) : [{ k: "stage", v: "" }]), [seg, base]);
  const [name, setName] = React.useState(seg?.name ?? "");
  const [conds, setConds] = React.useState<Cond[]>(initial);
  const [err, setErr] = React.useState<string | null>(null);
  const [saveErr, setSaveErr] = React.useState<string | null>(null);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const isNew = !seg;
  React.useEffect(() => {
    if (focusName) nameRef.current?.focus();
  }, [focusName]);
  const filters = React.useMemo(() => filtersOf(conds, base), [conds, base]);
  const dirty = name !== (seg?.name ?? "") || JSON.stringify(filters) !== JSON.stringify(seg ? filtersOf(initial, base) : {});
  // Como na interface atual: a contagem só sai no clique em "Prévia" e fica na tela até o próximo clique.
  const [counted, setCounted] = React.useState<{ count: number; key: string } | null>(null);
  const [counting, setCounting] = React.useState(false);
  const [countErr, setCountErr] = React.useState(false);
  const used = new Set(conds.map((c) => c.k));
  const free = FIELDS.find((f) => !used.has(f.k));
  const n = counted?.count ?? null;
  const loadPreview = async () => {
    setCounting(true);
    setCountErr(false);
    try {
      setCounted({ count: await previewCount(filters), key: JSON.stringify(filters) });
    } catch {
      setCounted(null);
      setCountErr(true);
    } finally {
      setCounting(false);
    }
  };
  // A janela de excluir só cita a contagem do segmento como está salvo.
  const savedCount = counted && counted.key === JSON.stringify(filtersOf(initial, base)) ? counted.count : null;

  const setCond = (i: number, c: Cond) => setConds((cs) => cs.map((x, j) => (j === i ? c : x)));

  const save = async () => {
    if (!name.trim()) {
      setErr("Dê um nome ao segmento para salvar.");
      nameRef.current?.focus();
      return;
    }
    setSaveErr(null);
    try {
      await onSave({ id: seg?.id ?? null, name: name.trim(), filters });
    } catch (e) {
      setSaveErr(e instanceof Error && e.message ? e.message : "Não foi possível salvar o segmento.");
    }
  };

  return (
    <D4SettingsCard
      icon={IconAdjustmentsHorizontal}
      title={isNew ? "Novo segmento" : "Editar segmento"}
      actions={
        dirty && !isNew ? (
          <D4Badge tone="warning" icon={<IconPencil aria-hidden />}>
            Alterações não salvas
          </D4Badge>
        ) : null
      }
      foot={
        <div className="d4-k1-sg-foot">
          {!isNew ? (
            <button type="button" className="d4-btn d4-k1-tbtn" data-variant="ghost" onClick={() => seg && onDelete(seg, savedCount)}>
              <IconTrash aria-hidden />
              Excluir
            </button>
          ) : null}
          <span className="d4-k1-sg-spacer" />
          <button
            type="button"
            className="d4-btn d4-k1-tbtn d4-k1-sg-discard"
            data-variant="ghost"
            aria-disabled={!dirty && !isNew}
            onClick={() => {
              if (!dirty && !isNew) return;
              setName(seg?.name ?? "");
              setConds(initial);
              setErr(null);
              setSaveErr(null);
            }}
          >
            Descartar
          </button>
          {!isNew ? (
            <Link href="/campaigns/new" className="d4-btn d4-k1-tbtn d4-k1-sg-use">
              <IconSend aria-hidden />
              Usar em campanha
            </Link>
          ) : null}
          <button type="button" className="d4-btn d4-k1-primary" disabled={saving} onClick={() => void save()}>
            <IconCheck aria-hidden />
            {saving ? "Salvando…" : "Salvar segmento"}
          </button>
        </div>
      }
    >
      <D4Field label="Nome do segmento" error={err ?? undefined}>
        <D4Input
          ref={nameRef}
          type="text"
          value={name}
          placeholder="Ex.: Leads quentes do WhatsApp"
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
            if (err && e.target.value.trim()) setErr(null);
          }}
        />
      </D4Field>
      <div className="d4-k1-sg-builder">
        <div className="d4-k1-sg-match">
          <span className="d4-k1-sg-label" id="d4-k1-sg-match">
            Contatos que atendem a
          </span>
          <div className="d4-seg d4-k1-oncard" role="group" aria-labelledby="d4-k1-sg-match">
            <button type="button" className="d4-seg-item" aria-pressed>
              Todas as condições (E)
            </button>
            <button type="button" className="d4-seg-item" aria-pressed={false} disabled title={SEGMENTS_PENDING_OR}>
              Qualquer condição (OU)
            </button>
          </div>
        </div>
        <ol className="d4-k1-sg-conds">
          {conds.map((c, i) => {
            const n1 = i + 1;
            const extra = c.k === "extra";
            const field = extra ? null : FIELDS.find((f) => f.k === c.k)!;
            return (
              <li key={extra ? `x-${c.key}` : c.k} className="d4-k1-sg-cond">
                <span className="d4-k1-sg-join">{i ? "E" : "Se"}</span>
                {extra ? (
                  <>
                    <D4Select aria-label={`Campo da condição ${n1}`} value="x" disabled title="Condição salva fora desta tela" onValueChange={() => undefined} options={[{ value: "x", label: describeFilters({ [c.key]: base[c.key] }, { tags }) || c.key }]} />
                    <D4Select aria-label={`Operador da condição ${n1}`} value="x" disabled onValueChange={() => undefined} options={[{ value: "x", label: "é" }]} />
                    <span className="d4-k1-sg-fixed">Condição fixa</span>
                  </>
                ) : (
                  <>
                    <D4Select
                      aria-label={`Campo da condição ${n1}`}
                      value={c.k}
                      onValueChange={(v) => setCond(i, { k: v as CondKey, v: v === "tag" ? [] : "" })}
                      options={FIELDS.map((f) => ({ value: f.k, label: f.label, disabled: f.k !== c.k && used.has(f.k) }))}
                    />
                    <D4Select aria-label={`Operador da condição ${n1}`} value="op" onValueChange={() => undefined} options={[{ value: "op", label: field!.op }]} />
                    {c.k === "stage" ? (
                      <D4Select
                        aria-label={`Valor da condição ${n1}`}
                        value={typeof c.v === "string" ? c.v : ""}
                        onValueChange={(v) => setCond(i, { k: "stage", v })}
                        options={[{ value: "", label: "Escolha…" }, ...STAGES]}
                      />
                    ) : c.k === "tag" ? (
                      <D4MultiSelect
                        aria-label={`Valor da condição ${n1}`}
                        value={Array.isArray(c.v) ? c.v : []}
                        onValueChange={(v) => setCond(i, { k: "tag", v })}
                        options={tags.map((t) => ({ value: t.id, label: t.name }))}
                        placeholder="Escolha…"
                      />
                    ) : (
                      <D4Input
                        type="text"
                        aria-label={`Valor da condição ${n1}`}
                        value={typeof c.v === "string" ? c.v : ""}
                        placeholder="Parte do nome, e-mail ou telefone"
                        autoComplete="off"
                        onChange={(e) => setCond(i, { k: "search", v: e.target.value })}
                      />
                    )}
                  </>
                )}
                <D4Tip label={`Remover condição ${n1}`}>
                  <button
                    type="button"
                    className="d4-btn d4-k1-sg-del"
                    data-variant="icon"
                    aria-label={`Remover condição ${n1}`}
                    aria-disabled={conds.length < 2}
                    onClick={() => {
                      if (conds.length < 2) return;
                      setConds((cs) => cs.filter((_, j) => j !== i));
                    }}
                  >
                    <IconTrash aria-hidden />
                  </button>
                </D4Tip>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="d4-btn d4-k1-sbtn d4-k1-sg-add"
          disabled={!free}
          title={free ? undefined : "Todos os campos disponíveis já estão nas condições"}
          onClick={() => free && setConds((cs) => [...cs, { k: free.k, v: free.k === "tag" ? [] : "" }])}
        >
          <IconPlus aria-hidden />
          Adicionar condição
        </button>
      </div>
      <div className="d4-k1-sg-count">
        <div className="d4-k1-sg-n">
          <p role="status" aria-live="polite">
            <strong className="d4-k1-num">{n != null ? fmt(n) : "—"}</strong>
            <span>
              {n === 1 ? "contato" : "contatos"}. Total da base: <D4SeeInNav to="contacts" newTab />
            </span>
          </p>
          <button type="button" className="d4-btn d4-k1-sbtn" disabled={counting} onClick={() => void loadPreview()}>
            <IconSearch aria-hidden />
            {counting ? "Contando…" : "Prévia"}
          </button>
        </div>
        {/* Sem o total da base não há proporção: a barra do protótipo fica vazia. */}
        <span className="d4-k1-sg-meter" aria-hidden="true" />
        <p className="d4-k1-sg-meta">
          {countErr
            ? "Não foi possível contar os contatos agora."
            : n === 0 && counted?.key === JSON.stringify(filters)
              ? "Nenhum contato atende a estas condições. Afrouxe um filtro."
              : condText(filters, tags) || "Todos os contatos"}
        </p>
      </div>
      {saveErr ? (
        <p className="d4-k1-sg-err" role="alert">
          <IconAlertCircle aria-hidden />
          {saveErr}
        </p>
      ) : null}
    </D4SettingsCard>
  );
}
