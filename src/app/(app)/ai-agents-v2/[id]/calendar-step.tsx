"use client";

/**
 * Calendário do agente: datas e prazos oficiais, fora dos materiais. O
 * motor calcula se cada evento já passou, é hoje, está em andamento ou é
 * próximo, e entrega pronto ao agente. Importa de arquivo ou texto, com
 * revisão antes de entrar.
 */

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { IconCalendarEvent, IconCalendarPlus, IconLoader2, IconPlus, IconTrash, IconUpload } from "@tabler/icons-react";

import { DateInput } from "@/components/ui/date-input";
import { Badge } from "@/components/ui/badge";
import { D4Badge, type D4Tone } from "@/components/crm/d4";
import { apiFetch, parseApiResponse } from "@/lib/api";
import { cn } from "@/lib/utils";

import { Button, CardD4, FieldD4, Input, Textarea } from "./form";
import { useAgentFormD4 } from "./form-context";

type CalendarEvent = { id: string; start: string; end?: string; title: string };
type ImportResult = { events: CalendarEvent[]; unparsed: string[]; method: "lines" | "ai" };
type Status = "past" | "today" | "ongoing" | "upcoming";

const STATUS: Record<Status, { label: string; variant: "muted" | "success" | "indigo" | "outline" }> = {
  past: { label: "já passou", variant: "muted" },
  today: { label: "hoje", variant: "success" },
  ongoing: { label: "em andamento", variant: "success" },
  upcoming: { label: "próximo", variant: "indigo" },
};

const STATUS_D4: Record<Status, D4Tone> = { past: "neutral", today: "success", ongoing: "success", upcoming: "info" };

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function statusOf(ev: CalendarEvent, today: string): Status {
  const end = ev.end || ev.start;
  if (end < today) return "past";
  if (ev.start === today && end === today) return "today";
  if (ev.start <= today) return "ongoing";
  return "upcoming";
}

const br = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");
const newId = () => `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

function SectionBox({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5 rounded-2xl border border-border bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.06)] sm:p-6 v2-dark:bg-card">
      <div className="space-y-1">
        <h3 className="text-base font-bold leading-tight">{title}</h3>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function CalendarStep({
  agentId,
  config,
  onChange,
}: {
  agentId: string;
  config: Record<string, unknown>;
  onChange: (path: string, value: unknown) => void;
}) {
  const events = (((config.calendar as { events?: CalendarEvent[] } | undefined)?.events) ?? []) as CalendarEvent[];
  const today = todayIso();
  const [showPast, setShowPast] = React.useState(false);
  const [pasted, setPasted] = React.useState("");
  const [year, setYear] = React.useState(new Date().getFullYear());
  const [preview, setPreview] = React.useState<(ImportResult & { selected: Set<string> }) | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const setEvents = (next: CalendarEvent[]) =>
    onChange("calendar", { events: [...next].sort((a, b) => a.start.localeCompare(b.start)) });

  const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start));
  const counts = sorted.reduce(
    (acc, e) => {
      const s = statusOf(e, today);
      acc[s === "past" ? "past" : "next"]++;
      return acc;
    },
    { past: 0, next: 0 },
  );
  const visible = showPast ? sorted : sorted.filter((e) => statusOf(e, today) !== "past");

  const importer = useMutation({
    mutationFn: async (input: { file?: File; text?: string }) => {
      let res: Response;
      if (input.file) {
        const form = new FormData();
        form.append("file", input.file);
        form.append("year", String(year));
        res = await apiFetch(`/api/ai-agents-v2/${agentId}/calendar/import`, { method: "POST", body: form }, 120_000);
      } else {
        res = await apiFetch(
          `/api/ai-agents-v2/${agentId}/calendar/import`,
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: input.text, year }) },
          120_000,
        );
      }
      return parseApiResponse<ImportResult>(res, "Não foi possível ler o calendário.");
    },
    onSuccess: (r) => setPreview({ ...r, selected: new Set(r.events.map((e) => e.id)) }),
  });

  const applyPreview = (mode: "replace" | "append") => {
    if (!preview) return;
    const chosen = preview.events.filter((e) => preview.selected.has(e.id)).map((e) => ({ ...e, id: newId() }));
    setEvents(mode === "replace" ? chosen : [...events, ...chosen]);
    setPreview(null);
    setPasted("");
  };

  const update = (id: string, patch: Partial<CalendarEvent>) =>
    setEvents(events.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  if (useAgentFormD4()) {
    const reading = importer.isPending ? <IconLoader2 className="animate-spin" aria-hidden /> : null;
    return (
      <div className="d4-ag-steps">
        <CardD4
          title="Datas cadastradas"
          description="O agente responde datas daqui. O sistema calcula sozinho o que já passou e o que vem, então ele não apresenta como próximo um evento que já passou. Vale no atendimento depois de publicar."
        >
          {counts.past > 0 ? (
            <div className="d4-ag-row d4-ag-split">
              <p className="d4-ag-hint">
                {counts.next} {counts.next === 1 ? "próxima ou em andamento" : "próximas ou em andamento"} · {counts.past} já{" "}
                {counts.past === 1 ? "passou" : "passaram"}
              </p>
              <label className="d4-ag-checkline">
                <input type="checkbox" className="d4-check" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
                Mostrar as que já passaram
              </label>
            </div>
          ) : null}
          {visible.length === 0 ? (
            <p className="d4-ag-hint">{events.length === 0 ? "Nenhuma data cadastrada." : "Nenhuma data próxima."}</p>
          ) : (
            <div className="d4-stbl-wrap" tabIndex={0} role="region" aria-label="Tabela de datas">
              <table className="d4-stbl d4-ag-cal">
                <thead>
                  <tr>
                    <th scope="col">Início</th>
                    <th scope="col">Fim (se for período)</th>
                    <th scope="col">O que acontece</th>
                    <th scope="col">Situação</th>
                    <th scope="col">
                      <span className="d4-sr">Remover</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((e) => {
                    const status = statusOf(e, today);
                    const name = e.title || `data de ${br(e.start)}`;
                    return (
                      <tr key={e.id}>
                        <td data-label="Início">
                          <DateInput type="date" value={e.start} aria-label={`Início de ${name}`} onChange={(ev) => update(e.id, { start: ev.target.value })} />
                        </td>
                        <td data-label="Fim (se for período)">
                          <DateInput type="date" value={e.end ?? ""} aria-label={`Fim de ${name}`} onChange={(ev) => update(e.id, { end: ev.target.value || undefined })} />
                        </td>
                        <td data-label="O que acontece">
                          <input value={e.title} placeholder="Ex.: Feriado" aria-label={`O que acontece em ${br(e.start)}`} onChange={(ev) => update(e.id, { title: ev.target.value })} />
                        </td>
                        <td data-label="Situação">
                          <D4Badge tone={STATUS_D4[status]}>{STATUS[status].label}</D4Badge>
                        </td>
                        <td className="d4-stbl-act">
                          <button type="button" className="d4-btn" data-variant="icon" aria-label={`Remover ${name}`} onClick={() => setEvents(events.filter((x) => x.id !== e.id))}>
                            <IconTrash aria-hidden />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Button onClick={() => setEvents([...events, { id: newId(), start: today, title: "" }])}>
            <IconCalendarPlus aria-hidden />
            <span>Adicionar data</span>
          </Button>
        </CardD4>

        <CardD4
          title="Importar calendário"
          description="Envie o arquivo (PDF, Word, TXT ou CSV) ou cole o texto. Linhas no formato “dd/mm/aaaa – evento” entram direto; PDF de tabela é organizado automaticamente. Você confere antes de entrar."
        >
          <div className="d4-ag-row d4-ag-end">
            <FieldD4 label="Ano de referência">
              <Input type="number" className="d4-ag-num" value={year} onChange={(e) => setYear(Number(e.target.value) || year)} />
            </FieldD4>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept=".pdf,.txt,.csv,.tsv,.md,.docx"
              aria-label="Arquivo do calendário"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) importer.mutate({ file });
                e.target.value = "";
              }}
            />
            <Button disabled={importer.isPending} onClick={() => fileRef.current?.click()}>
              {reading ?? <IconUpload aria-hidden />}
              <span>Enviar arquivo</span>
            </Button>
          </div>
          <FieldD4 label="Ou cole o texto, uma data por linha">
            <Textarea
              rows={4}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder={"02/10/2026 a 05/10/2026 – Semana de inscrições\n19/10/2026 – Divulgação dos resultados"}
            />
          </FieldD4>
          <Button disabled={!pasted.trim() || importer.isPending} onClick={() => importer.mutate({ text: pasted })}>
            {reading ?? <IconCalendarEvent aria-hidden />}
            <span>Ler datas</span>
          </Button>
          {importer.isError ? (
            <p className="d4-ag-err" role="alert">
              {(importer.error as Error)?.message}
            </p>
          ) : null}
          {preview ? (
            <div className="d4-ag-sub">
              <p className="d4-ag-strong" role="status">
                {preview.events.length} {preview.events.length === 1 ? "data encontrada" : "datas encontradas"}{" "}
                <span className="d4-ag-hint">
                  {preview.method === "ai"
                    ? "organizadas automaticamente a partir do arquivo: confira mês e ano antes de usar."
                    : "lidas linha a linha."}
                </span>
              </p>
              <ul className="d4-ag-picks" aria-label="Datas encontradas">
                {preview.events.map((e) => (
                  <li key={e.id}>
                    <label className="d4-ag-checkline">
                      <input
                        type="checkbox"
                        className="d4-check"
                        checked={preview.selected.has(e.id)}
                        onChange={(ev) => {
                          const next = new Set(preview.selected);
                          if (ev.target.checked) next.add(e.id);
                          else next.delete(e.id);
                          setPreview({ ...preview, selected: next });
                        }}
                      />
                      <span>
                        <strong>
                          {br(e.start)}
                          {e.end ? ` a ${br(e.end)}` : ""}
                        </strong>{" "}
                        {e.title}
                        {statusOf(e, today) === "past" ? <span className="d4-ag-hint"> · já passou</span> : null}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {preview.unparsed.length > 0 ? (
                <details className="d4-ag-hint">
                  <summary>{preview.unparsed.length === 1 ? "1 linha sem data ficou de fora" : `${preview.unparsed.length} linhas sem data ficaram de fora`}</summary>
                  <ul>
                    {preview.unparsed.slice(0, 30).map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                </details>
              ) : null}
              <div className="d4-ag-row">
                <button
                  type="button"
                  className="d4-btn d4-ag-pub"
                  disabled={preview.selected.size === 0}
                  onClick={() => applyPreview(events.length > 0 ? "replace" : "append")}
                >
                  {events.length > 0
                    ? events.length === 1
                      ? "Substituir a data atual"
                      : `Substituir as ${events.length} datas atuais`
                    : `Usar ${preview.selected.size} ${preview.selected.size === 1 ? "data" : "datas"}`}
                </button>
                {events.length > 0 ? (
                  <Button disabled={preview.selected.size === 0} onClick={() => applyPreview("append")}>
                    Adicionar às atuais
                  </Button>
                ) : null}
                <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setPreview(null)}>
                  Descartar
                </button>
              </div>
            </div>
          ) : null}
        </CardD4>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SectionBox
        title="Datas cadastradas"
        description="O agente responde datas daqui. O sistema calcula sozinho o que já passou e o que vem, então ele não apresenta como próximo um evento que já passou. Vale no atendimento depois de publicar."
      >
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge variant="indigo">{counts.next} próximas ou em andamento</Badge>
          <Badge variant="muted">{counts.past} já passaram</Badge>
          <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} className="size-4 accent-primary" />
            Mostrar as que já passaram
          </label>
        </div>

        {visible.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            {events.length === 0 ? "Nenhuma data ainda. Importe um calendário abaixo ou adicione à mão." : "Nenhuma data próxima."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <div className="min-w-[640px]">
              <div className="grid grid-cols-[150px_150px_minmax(0,1fr)_110px_44px] gap-2 border-b bg-muted/40 px-3 py-2 text-xs font-bold text-muted-foreground">
                <span>Início</span>
                <span>Fim (se for período)</span>
                <span>O que acontece</span>
                <span>Situação</span>
                <span />
              </div>
              {visible.map((e) => {
                const s = STATUS[statusOf(e, today)];
                return (
                  <div key={e.id} className="grid grid-cols-[150px_150px_minmax(0,1fr)_110px_44px] items-center gap-2 border-b px-3 py-2 last:border-b-0">
                    <Input type="date" value={e.start} aria-label="Início" onChange={(ev) => update(e.id, { start: ev.target.value })} />
                    <Input
                      type="date"
                      value={e.end ?? ""}
                      aria-label="Fim"
                      onChange={(ev) => update(e.id, { end: ev.target.value || undefined })}
                    />
                    <Input value={e.title} aria-label="O que acontece" onChange={(ev) => update(e.id, { title: ev.target.value })} />
                    <Badge variant={s.variant} className="justify-center">{s.label}</Badge>
                    <Button variant="ghost" size="icon" aria-label={`Remover ${e.title}`} onClick={() => setEvents(events.filter((x) => x.id !== e.id))}>
                      <IconTrash className="size-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <Button
          variant="ghost"
          className="gap-1 self-start"
          onClick={() => setEvents([...events, { id: newId(), start: today, title: "" }])}
        >
          <IconPlus className="size-4" /> Adicionar data
        </Button>
      </SectionBox>

      <SectionBox
        title="Importar calendário"
        description="Envie o arquivo (PDF, Word, TXT ou CSV) ou cole o texto. Linhas no formato “dd/mm/aaaa – evento” entram direto; PDF de tabela é organizado automaticamente. Você confere antes de entrar."
      >
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm font-semibold">
            Ano de referência
            <Input type="number" className="w-28" value={year} onChange={(e) => setYear(Number(e.target.value) || year)} />
          </label>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.txt,.csv,.tsv,.md,.docx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) importer.mutate({ file });
              e.target.value = "";
            }}
          />
          <Button variant="ghost" className="gap-1" disabled={importer.isPending} onClick={() => fileRef.current?.click()}>
            {importer.isPending ? <IconLoader2 className="size-4 animate-spin" /> : <IconUpload className="size-4" />}
            Enviar arquivo
          </Button>
        </div>
        <Textarea
          rows={5}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder={"Ou cole aqui, uma data por linha:\n02/10/2026 a 05/10/2026 – Semana de inscrições\n19/10/2026 – Divulgação dos resultados"}
        />
        <Button className="gap-1 self-start" disabled={!pasted.trim() || importer.isPending} onClick={() => importer.mutate({ text: pasted })}>
          {importer.isPending ? <IconLoader2 className="size-4 animate-spin" /> : <IconCalendarEvent className="size-4" />}
          Ler datas
        </Button>
        {importer.isError && <p className="text-sm text-destructive">{(importer.error as Error)?.message}</p>}

        {preview && (
          <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
            <p className="text-sm font-semibold">
              {preview.events.length} {preview.events.length === 1 ? "data encontrada" : "datas encontradas"}{" "}
              <span className="font-normal text-muted-foreground">
                {preview.method === "ai"
                  ? "· organizadas automaticamente a partir do arquivo: confira mês e ano antes de usar."
                  : "· lidas linha a linha."}
              </span>
            </p>
            <div className="max-h-80 space-y-1 overflow-y-auto rounded-lg border border-border bg-white p-2 v2-dark:bg-card">
              {preview.events.map((e) => (
                <label key={e.id} className="flex cursor-pointer items-start gap-2 rounded px-1 py-1 text-sm hover:bg-muted/50">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-primary"
                    checked={preview.selected.has(e.id)}
                    onChange={(ev) => {
                      const next = new Set(preview.selected);
                      if (ev.target.checked) next.add(e.id);
                      else next.delete(e.id);
                      setPreview({ ...preview, selected: next });
                    }}
                  />
                  <span className={cn("w-44 shrink-0 font-medium tabular-nums", statusOf(e, today) === "past" && "text-muted-foreground")}>
                    {br(e.start)}
                    {e.end ? ` a ${br(e.end)}` : ""}
                  </span>
                  <span>{e.title}</span>
                </label>
              ))}
            </div>
            {preview.unparsed.length > 0 && (
              <details className="text-sm text-muted-foreground">
                <summary className="cursor-pointer">{preview.unparsed.length} linhas sem data ficaram de fora</summary>
                <ul className="mt-1 list-disc pl-5">
                  {preview.unparsed.slice(0, 30).map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </details>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => applyPreview(events.length > 0 ? "replace" : "append")} disabled={preview.selected.size === 0}>
                {events.length > 0 ? `Substituir as ${events.length} datas atuais` : `Usar ${preview.selected.size} datas`}
              </Button>
              {events.length > 0 && (
                <Button variant="ghost" onClick={() => applyPreview("append")} disabled={preview.selected.size === 0}>
                  Adicionar às atuais
                </Button>
              )}
              <Button variant="ghost" onClick={() => setPreview(null)}>
                Descartar
              </Button>
            </div>
          </div>
        )}
      </SectionBox>
    </div>
  );
}
