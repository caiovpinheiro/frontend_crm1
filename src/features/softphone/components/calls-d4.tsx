"use client";

/**
 * Ligações na nova interface (D4) — protótipo d4-m3.js (`callsPage`): indicadores, aviso de
 * escopo, barra (busca, direção, "Com gravação", atendente), um cartão por dia com as linhas
 * da ligação (tipo, contato, hora e duração, resultado, Ligar/Retornar e Gravação/Detalhes) e
 * a paginação. Só apresentação: a busca dos dados fica em `call-history-timeline.tsx` e a
 * página em `widgets/calls/client-page.tsx`. "Ligar" usa o softphone de sempre (`useDealDial`).
 *
 * Sem dado na API (ficam desligados, "dado pendente"): filtro "Com gravação", filtro por
 * atendente, tabulação (resultado da conversa) e "Criar tarefa de retorno".
 */
import * as React from "react";
import Link from "next/link";
import { format, isToday, isYesterday } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  IconAlertTriangle,
  IconCalendarEvent,
  IconCheck,
  IconChevronDown,
  IconCircleX,
  IconClock,
  IconDownload,
  IconInfoCircle,
  IconPhone,
  IconPhoneCall,
  IconPhoneIncoming,
  IconPhoneOff,
  IconPhoneOutgoing,
  IconPlayerPause,
  IconPlayerPlay,
  IconSearch,
  IconSparkles,
  IconVolume,
  IconX,
} from "@tabler/icons-react";

import { D4Avatar, D4Badge, D4Callout, D4Kpi, D4Select, D4State, formatPhoneText, type D4Tone } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import { useQuery } from "@tanstack/react-query";
import { getMyCredentialsOrNull } from "../api/extensions";
import { useDealDial } from "../hooks/use-deal-dial";
import { useSoftphone } from "../hooks/use-softphone";
import type { CallDirection, CallRecord, CallStatus } from "../api/types";

export const CALLS_PENDING = "Dado pendente: esta informação ainda não chega ao CRM.";

export function callDuration(sec: number | null): string {
  if (!sec) return "—";
  return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}

const isMissed = (s: string) => s === "MISSED" || s === "FAILED";

/** Chip do status como o do protótipo (`badge(tom, ícone, texto)`): ícone no lugar da bolinha. */
const STATUS: Record<string, { label: string; tone: D4Tone; Icon: typeof IconCheck }> = {
  COMPLETED: { label: "Completada", tone: "success", Icon: IconCheck },
  ANSWERED: { label: "Atendida", tone: "success", Icon: IconCheck },
  MISSED: { label: "Perdida", tone: "danger", Icon: IconPhoneOff },
  BUSY: { label: "Ocupado", tone: "warning", Icon: IconClock },
  FAILED: { label: "Falhou", tone: "danger", Icon: IconCircleX },
  RINGING: { label: "Chamando", tone: "neutral", Icon: IconPhoneCall },
};

/** "Hoje, 9 de dezembro", "Ontem, 8 de dezembro" ou "Segunda, 7 de dezembro". */
export function callDayLabel(iso: string): string {
  const d = new Date(iso);
  const day = format(d, "d 'de' MMMM", { locale: ptBR });
  if (isToday(d)) return `Hoje, ${day}`;
  if (isYesterday(d)) return `Ontem, ${day}`;
  const wd = format(d, "EEEE", { locale: ptBR }).replace("-feira", "");
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${day}`;
}

export type CallsSegment = "all" | "in" | "out" | "missed";

export function segmentOf(direction?: CallDirection, status?: CallStatus): CallsSegment {
  if (direction === "INBOUND") return "in";
  if (direction === "OUTBOUND") return "out";
  if (status === "MISSED") return "missed";
  return "all";
}

/* ───────────── Barra de filtros ───────────── */

/** Direção em pílulas no cabeçalho (computador). */
export const CALLS_SEGMENTS: { id: CallsSegment; label: string; icon?: typeof IconPhone }[] = [
  { id: "all", label: "Todas" },
  { id: "in", label: "Entrada", icon: IconPhoneIncoming },
  { id: "out", label: "Saída", icon: IconPhoneOutgoing },
  { id: "missed", label: "Perdidas", icon: IconPhoneOff },
];

export function CallsSearchD4({ value, onChange, placeholder = "Buscar por nome ou número" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="d4-search d4-cl-search">
      <IconSearch aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label="Buscar por nome ou número"
        autoComplete="off"
      />
    </label>
  );
}

export function CallsStatusSelectD4({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <D4Select
      className="d4-cl-sel"
      aria-label="Status da ligação"
      value={value}
      onValueChange={onChange}
      options={[
        { value: "", label: "Qualquer status" },
        ...(["ANSWERED", "COMPLETED", "MISSED", "BUSY", "FAILED"] as const).map((k) => ({ value: k, label: STATUS[k].label })),
      ]}
    />
  );
}

/** Barra embaixo do cabeçalho, só no celular: no computador os mesmos filtros ficam no cabeçalho. */
export function CallsToolbarD4({
  search,
  onSearch,
  segment,
  onSegment,
  status,
  onStatus,
}: {
  search: string;
  onSearch: (v: string) => void;
  segment: CallsSegment;
  onSegment: (s: CallsSegment) => void;
  status: string;
  onStatus: (s: string) => void;
}) {
  return (
    <div className="d4-cl-tools">
      <CallsSearchD4 value={search} onChange={onSearch} />
      <div className="d4-seg d4-cl-seg" role="group" aria-label="Direção">
        {CALLS_SEGMENTS.map((s) => (
          <button key={s.id} type="button" className="d4-seg-item" aria-pressed={segment === s.id} onClick={() => onSegment(s.id)}>
            {s.icon ? <s.icon aria-hidden /> : null}
            {s.label}
          </button>
        ))}
      </div>
      <button type="button" className="d4-tchip d4-cl-chip" aria-pressed={false} disabled title={CALLS_PENDING}>
        <IconVolume aria-hidden />
        Com gravação
      </button>
      <CallsStatusSelectD4 value={status} onChange={onStatus} />
      <D4Select className="d4-cl-sel" aria-label="Atendente" value="" disabled title={CALLS_PENDING} onValueChange={() => undefined} options={[{ value: "", label: "Toda a equipe" }]} />
    </div>
  );
}

/* ───────────── Corpo: indicadores, dias, paginação ───────────── */

export interface CallsListD4Props {
  calls: CallRecord[];
  total: number;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  stats: { answered: number; missed: number; avg: number; rate: number };
  toolbar: React.ReactNode;
  filtering: boolean;
  /** Texto buscado: o vazio diz o que não foi encontrado. */
  query?: string;
  onClearFilters: () => void;
  page: number;
  lastPage: number;
  perPage: number;
  onPage: (p: number) => void;
}

export function CallsListD4(p: CallsListD4Props) {
  const [open, setOpen] = React.useState<string | null>(null);
  const groups = React.useMemo(() => {
    const map = new Map<string, CallRecord[]>();
    for (const c of p.calls) {
      const k = callDayLabel(c.startedAt);
      const arr = map.get(k);
      if (arr) arr.push(c);
      else map.set(k, [c]);
    }
    return Array.from(map.entries());
  }, [p.calls]);

  let list: React.ReactNode;
  if (p.loading) {
    list = (
      <div className="d4-cl-sklist" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <D4Skeleton key={i} className="d4-cl-sk-row" />
        ))}
      </div>
    );
  } else if (p.error) {
    list = (
      <div className="d4-cl-day">
        <D4State
          kind="error"
          title="Não foi possível carregar as ligações"
          text={p.error}
          actions={
            <button type="button" className="d4-btn d4-cl-primary" onClick={p.onRetry}>
              Tentar de novo
            </button>
          }
        />
      </div>
    );
  } else if (p.calls.length === 0) {
    list = (
      <div className="d4-cl-day">
        {p.filtering ? (
          <D4State
            icon={IconSearch}
            title="Nenhuma ligação com esses filtros"
            text={p.query ? `Nada encontrado para “${p.query}”. Busque por nome ou número.` : "Mude o filtro de direção, de status ou o período."}
            actions={
              <button type="button" className="d4-btn d4-cl-primary" onClick={p.onClearFilters}>
                <IconX aria-hidden />
                Limpar filtros
              </button>
            }
          />
        ) : (
          <D4State icon={IconPhone} title="Nenhuma ligação ainda" text="As ligações feitas e recebidas pelo softphone aparecem aqui." />
        )}
      </div>
    );
  } else {
    list = groups.map(([label, rows]) => (
      <section key={label} className="d4-cl-day" aria-label={label}>
        <div className="d4-cl-dayhead">
          <span className="d4-cl-daytile">
            <IconCalendarEvent aria-hidden />
          </span>
          <h2 className="d4-cl-daytitle">{label}</h2>
          <span className="d4-cl-meta d4-cl-num">
            {rows.length} {rows.length === 1 ? "ligação" : "ligações"}
          </span>
        </div>
        <ul className="d4-cl-list d4-stbl-fl">
          {rows.map((c) => (
            <CallRowD4 key={c.id} call={c} open={open === c.id} onToggle={() => setOpen((o) => (o === c.id ? null : c.id))} />
          ))}
        </ul>
      </section>
    ));
  }

  const dash = p.loading || p.error;
  return (
    <>
      <div className="d4-cl-kpis" aria-label="Indicadores de ligações" role="group">
        <D4Kpi icon={<IconPhone />} label="Ligações no período" value={dash ? "—" : p.total.toLocaleString("pt-BR")} hint="Entrada e saída" />
        <D4Kpi icon={<IconPhoneCall />} tone="success" label="Atendidas" value={dash ? "—" : p.stats.answered} hint={dash ? undefined : `${p.stats.rate}% do total`} />
        <D4Kpi icon={<IconPhoneOff />} tone="danger" label="Perdidas" value={dash ? "—" : p.stats.missed} hint={!dash && p.stats.missed > 0 ? "Retorne ainda hoje" : undefined} />
        <D4Kpi icon={<IconClock />} tone="info" label="Duração média" value={dash ? "—" : callDuration(p.stats.avg)} />
      </div>
      <p className="d4-cl-scope">
        <IconInfoCircle aria-hidden />
        <span>Indicadores das ligações desta página da lista, com os filtros aplicados. &quot;Ligações no período&quot; conta todas as páginas.</span>
      </p>
      <div className="d4-cl-stick">{p.toolbar}</div>
      <div className="d4-cl-body" aria-busy={p.loading} data-fill={!dash && p.calls.length === 0 ? "" : undefined}>
        {list}
      </div>
      {!dash && (p.total > 0 || p.filtering) ? (
        <PaginationGlass
          variant="d4"
          total={p.total}
          entityLabel="ligações"
          entitySingular="ligação"
          page={p.page}
          lastPage={p.lastPage}
          canPrev={p.page > 1}
          canNext={p.page < p.lastPage}
          onPrev={() => p.onPage(Math.max(1, p.page - 1))}
          onNext={() => p.onPage(Math.min(p.lastPage, p.page + 1))}
          perPage={p.perPage}
          perPageOptions={[p.perPage]}
          onPerPageChange={() => undefined}
        />
      ) : null}
    </>
  );
}

function CallRowD4({ call, open, onToggle }: { call: CallRecord; open: boolean; onToggle: () => void }) {
  const missed = isMissed(call.status);
  const inbound = call.direction === "INBOUND";
  const dir = missed
    ? { label: "Perdida", tone: "danger" as const, Icon: IconPhoneOff }
    : inbound
      ? { label: "Entrada", tone: "info" as const, Icon: IconPhoneIncoming }
      : { label: "Saída", tone: "neutral" as const, Icon: IconPhoneOutgoing };
  const st = STATUS[call.status] ?? { label: call.status, tone: "neutral" as const, Icon: IconInfoCircle };
  const StIcon = st.Icon;
  const phone = call.contact?.phone ?? call.phone;
  const phoneText = formatPhoneText(phone) ?? phone;
  // Contato criado sozinho pela ligação tem o próprio número como nome.
  const rawName = call.contact?.name ?? null;
  const name = rawName && /^[+\d\s()-]+$/.test(rawName) ? (formatPhoneText(rawName) ?? rawName) : rawName;
  const { dial, canDial, loading } = useDealDial({ phone, contactId: call.contact?.id ?? call.contactId ?? undefined });
  const detailId = `d4-cl-det-${call.id}`;
  const DirIcon = dir.Icon;

  return (
    <li className="d4-cl-call" data-open={open ? "" : undefined}>
      <div className="d4-cl-row d4-stbl-fr">
        <span className="d4-cl-dir" data-d4-tone={dir.tone}>
          <span className="d4-cl-dtile">
            <DirIcon aria-hidden />
          </span>
          {dir.label}
        </span>
        <span className="d4-cl-who">
          <D4Avatar size="md" name={name ?? phone} seed={call.contact?.id ?? call.contactId ?? phone} imageUrl={call.contact?.avatarUrl ?? null} srLabel={false} />
          <span className="d4-cl-whot">
            {call.contact ? (
              <Link href={`/contacts/${call.contact.id}`} className="d4-cl-link">
                {name ?? phoneText}
              </Link>
            ) : (
              <span className="d4-cl-name">{phoneText}</span>
            )}
            {name ? <span className="d4-cl-meta">{phoneText}</span> : null}
          </span>
        </span>
        <span className="d4-cl-time">
          <span className="d4-cl-num">{format(new Date(call.startedAt), "HH:mm")}</span>
          {call.durationSeconds ? (
            <span className="d4-cl-meta d4-cl-dur">
              <IconClock aria-hidden />
              <span className="d4-sr">Duração </span>
              {callDuration(call.durationSeconds)}
            </span>
          ) : (
            <span className="d4-cl-meta">Sem duração</span>
          )}
        </span>
        <span className="d4-cl-res">
          <D4Badge tone={st.tone} icon={<StIcon aria-hidden />}>
            {st.label}
          </D4Badge>
          {call.agent ? <span className="d4-cl-meta">Atendente: {call.agent.name.split(/\s+/)[0]}</span> : null}
        </span>
        <span className="d4-cl-acts">
          <button
            type="button"
            className="d4-btn d4-cl-sbtn"
            disabled={!canDial || loading}
            title={canDial ? undefined : "Softphone desconectado"}
            onClick={() => void dial()}
          >
            <IconPhone aria-hidden />
            {missed ? "Retornar" : "Ligar"}
          </button>
          <button type="button" className="d4-btn d4-cl-gbtn" aria-expanded={open} aria-controls={detailId} onClick={onToggle}>
            {call.recordUrl ? <IconVolume aria-hidden /> : <IconInfoCircle aria-hidden />}
            {call.recordUrl ? "Gravação" : "Detalhes"}
            <IconChevronDown aria-hidden className="d4-cl-chev" />
          </button>
        </span>
      </div>
      {open ? (
        <div className="d4-cl-detail" id={detailId}>
          {call.recordUrl ? (
            <>
              <CallPlayerD4 autoPlay src={call.recordUrl} seconds={call.durationSeconds} who={name ?? phoneText} />
              <CallSummaryD4 />
            </>
          ) : missed ? (
            <D4Callout
              tone="warning"
              icon={IconAlertTriangle}
              role="status"
              title="Ligação perdida, sem gravação"
              actions={
                <button type="button" className="d4-btn d4-cl-sbtn" disabled title={CALLS_PENDING}>
                  Criar tarefa de retorno
                </button>
              }
            >
              Retorne para não perder o contato.
            </D4Callout>
          ) : (
            <D4Callout tone="info" icon={IconInfoCircle} role="status" title="Sem gravação">
              Esta ligação não tem áudio gravado.
            </D4Callout>
          )}
        </div>
      ) : null}
    </li>
  );
}

/* ───────────── Gravação: player e resumo (d4-m3.js .m3-player / .m3-sum) ───────────── */

const SPEEDS = [1, 1.5, 2] as const;
const mmss = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
/** Só http(s) ou caminho do próprio site vira link de baixar. */
const safeHref = (src: string) => (/^https?:\/\//i.test(src) || /^\/(?!\/)/.test(src) ? src : undefined);

/**
 * Player da gravação como o do protótipo: tocar/pausar, tempo, barra com bolinha, duração,
 * velocidade e baixar, ligados ao mesmo `<audio src={recordUrl}>` de sempre. Mostra a duração
 * da ligação até o áudio informar a dele. Com `autoPlay` (lista de ligações), já abre tocando.
 */
export function CallPlayerD4({
  src,
  seconds,
  who,
  autoPlay = false,
}: {
  src: string;
  seconds: number | null;
  who: string;
  autoPlay?: boolean;
}) {
  const ref = React.useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = React.useState(false);
  const [cur, setCur] = React.useState(0);
  const [mediaDur, setMediaDur] = React.useState(0);
  const [speed, setSpeed] = React.useState<(typeof SPEEDS)[number]>(1);
  const dur = mediaDur || seconds || 0;
  const speedText = String(speed).replace(".", ",");
  const href = safeHref(src);

  // Como o `AudioPlayer` da interface atual: toca ao montar e pausa ao fechar.
  React.useEffect(() => {
    const a = ref.current;
    if (!a || !autoPlay) return;
    a.play().catch(() => setPlaying(false));
    return () => a.pause();
  }, [src, autoPlay]);

  const sync = () => {
    const a = ref.current;
    if (!a) return;
    setCur(a.currentTime);
    if (Number.isFinite(a.duration) && a.duration > 0) setMediaDur(a.duration);
  };
  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => setPlaying(false));
    else a.pause();
  };
  const seek = (v: number) => {
    const a = ref.current;
    if (!a) return;
    a.currentTime = v;
    setCur(v);
  };
  const nextSpeed = () => {
    const n = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    if (ref.current) ref.current.playbackRate = n;
    setSpeed(n);
  };

  return (
    <div className="d4-cl-player" role="group" aria-label={`Gravação da ligação com ${who}`}>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onTimeUpdate={sync}
        onLoadedMetadata={sync}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        hidden
      />
      <button type="button" className="d4-btn d4-cl-play" aria-label={playing ? "Pausar gravação" : "Reproduzir gravação"} onClick={toggle}>
        {playing ? <IconPlayerPause aria-hidden /> : <IconPlayerPlay aria-hidden />}
      </button>
      <span className="d4-cl-meta d4-cl-num">{mmss(cur)}</span>
      <input
        type="range"
        className="d4-cl-seek"
        min={0}
        max={Math.max(1, Math.round(dur))}
        step={1}
        value={Math.min(Math.round(cur), Math.max(1, Math.round(dur)))}
        aria-label="Posição da gravação"
        aria-valuetext={`${mmss(cur)} de ${mmss(dur)}`}
        onChange={(e) => seek(Number(e.target.value))}
      />
      <span className="d4-cl-meta d4-cl-num">{dur ? mmss(dur) : "—"}</span>
      <button type="button" className="d4-btn d4-cl-speed d4-cl-num" aria-label={`Velocidade de reprodução: ${speedText} vez`} onClick={nextSpeed}>
        {speedText}×
      </button>
      {href ? (
        <a className="d4-btn d4-cl-dl" href={href} download target="_blank" rel="noopener noreferrer" aria-label="Baixar gravação">
          <IconDownload aria-hidden />
        </a>
      ) : null}
    </div>
  );
}

const SUMMARY_PENDING = "O CRM ainda não faz o resumo das gravações.";

/** Resumo da Bwipo IA (bloco roxo do protótipo). A API não devolve transcrição nem resumo: fica desligado, com o selo. */
export function CallSummaryD4() {
  return (
    <div className="d4-cl-sum" aria-disabled="true" title={SUMMARY_PENDING}>
      <p className="d4-cl-sumhead">
        <D4Badge tone="ai" icon={<IconSparkles aria-hidden />}>
          Resumo da Bwipo IA
        </D4Badge>
        <D4PendingBadge title={SUMMARY_PENDING} />
        <span className="d4-cl-meta">Gerado a partir da transcrição. Confira antes de usar.</span>
      </p>
      <p className="d4-cl-meta">—</p>
      <div className="d4-cl-sumgrid">
        <div>
          <p className="d4-cl-sumlabel">Assuntos</p>
          <p className="d4-cl-meta">—</p>
        </div>
        <div>
          <p className="d4-cl-sumlabel">Próximo passo</p>
          <p className="d4-cl-meta">—</p>
        </div>
      </div>
    </div>
  );
}

/* ───────────── Subtítulo: ramal e estado da telefonia ───────────── */

export function CallsSubtitleD4({ enabled }: { enabled: boolean }) {
  const softphone = useSoftphone();
  const cred = useQuery({
    queryKey: ["softphone", "credentials"],
    queryFn: getMyCredentialsOrNull,
    enabled,
    retry: false,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  if (!enabled) return <>Histórico de ligações</>;
  if (cred.isLoading) return <>Carregando o histórico…</>;
  const ramal = cred.data?.authUser;
  const state =
    softphone.status === "registered" || softphone.status.startsWith("call_")
      ? "telefonia conectada"
      : softphone.status === "connecting"
        ? "conectando a telefonia…"
        : "telefonia desconectada";
  return <>{ramal ? `Ramal ${ramal} · ${state}` : `Sem ramal configurado · ${state}`}</>;
}
