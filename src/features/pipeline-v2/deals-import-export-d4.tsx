"use client";

/**
 * Nova interface (D4): "Importar negócios" e "Exportar negócios" do Pipeline.
 * Cópia do protótipo d4-jobs.js (`importDeals` / `exportDeals`, janela `jb-dlg`): área
 * de soltar a planilha, Funil de destino e etapa, linhas de coluna → campo com selo Sugerido / Ajustado / Não entra, resumo
 * em 3 números, o modo e o total. São dois passos, Arquivo e
 * Colunas, como na importação atual: os blocos do "Revisar" vêm depois das colunas. Mesmas rotas e o mesmo CSV montado
 * da importação atual (`/api/deals/import`, `buildRemappedCsv`) e da exportação
 * (`/api/deals/export`). A interface clássica segue com `ImportPanel` / `ExportPanel`.
 */

import * as React from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useQuery } from "@tanstack/react-query";
import {
  IconAlertCircle,
  IconArrowRight,
  IconCircleCheck,
  IconCloudUpload,
  IconCopy,
  IconDeviceFloppy,
  IconDownload,
  IconInfoCircle,
  IconPencil,
  IconSparkles,
  IconTable,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Callout } from "@/components/crm/d4/d4-callout";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { D4Checkbox } from "@/components/crm/d4/d4-field-controls";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4Steps, type D4Step } from "@/components/crm/d4/d4-steps";
import { BulkOperationProgressDialog } from "@/components/pipeline/bulk-operation-progress-dialog";
import { encodeFiltersParam } from "@/components/pipeline/kanban-filters/use-kanban-filters";
import { isEmptyFilters } from "@/components/pipeline/kanban-filters/types";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePipelinesQuery, type PipelineListItemDto } from "@/features/shared/queries/pipelines";
import { apiUrl } from "@/lib/api";
import { detectDelimiter, normalizeCsvHeader, parseCsv, parseXlsx, type CsvDelimiter } from "@/lib/csv-parse";
import { deleteImportModel, getImportModels, saveImportModel, type ImportMode } from "@/lib/import-models";

import {
  SYSTEM_FIELDS,
  TEMPLATES,
  autoMapColumns,
  buildRemappedCsv,
  downloadCsv,
  downloadFromApi,
  scopeHasFilters,
  todayYmd,
  type CustomFieldLite,
  type ExportDownloadProgress,
  type ExportScope,
  type ImportResult,
} from "./import-export";
import { ResultD4 } from "./import-panel-d4";

const STEPS: readonly D4Step[] = [
  { id: "1", label: "Arquivo" },
  { id: "2", label: "Colunas" },
];
const STEP_DESC = ["escolha a planilha e o funil.", "confira as colunas e importe."];

const nf = (n: number) => n.toLocaleString("pt-BR");
const plural = (n: number, um: string, varios: string) => `${nf(n)} ${n === 1 ? um : varios}`;

const isSheet = (f: File) => /\.(xlsx|xls|ods)$/i.test(f.name);

/* ═══════════════ Importar ═══════════════ */

export function ImportDealsDialogD4({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: () => void;
}) {
  const [step, setStep] = React.useState(1);
  const [file, setFile] = React.useState<File | null>(null);
  const [readError, setReadError] = React.useState<string | null>(null);
  const [over, setOver] = React.useState(false);
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [rows, setRows] = React.useState<Record<string, string>[]>([]);
  const [auto, setAuto] = React.useState<Record<string, string>>({});
  /** Só o que a pessoa trocou; o resto é a sugestão. */
  const [overrides, setOverrides] = React.useState<Record<string, string>>({});
  const [tried, setTried] = React.useState(false);
  // Como na importação atual: por padrão só cria; atualizar os existentes é escolha explícita.
  const [importMode, setImportMode] = React.useState<ImportMode>("create");
  const [updateExisting, setUpdateExisting] = React.useState(true);
  const [delimiter, setDelimiter] = React.useState<CsvDelimiter>(",");
  const [skipHeader, setSkipHeader] = React.useState(true);
  const [tag, setTag] = React.useState(`importar_${todayYmd()}`);
  const [savedModels, setSavedModels] = React.useState(() => getImportModels("deals"));
  const [selectedModel, setSelectedModel] = React.useState("");
  const [modelName, setModelName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [operationId, setOperationId] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<ImportResult | null>(null);
  const [operationTotal, setOperationTotal] = React.useState<number | undefined>(undefined);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const { data: pipelines = [] } = usePipelinesQuery<PipelineListItemDto>();
  // Opcionais e vazios, como na importação atual: o servidor lê a etapa enviada antes da coluna da
  // planilha, então mandar uma etapa sem a pessoa pedir apagaria a coluna "Etapa".
  const [pipeId, setPipeId] = React.useState("");
  const [stageId, setStageId] = React.useState("");
  const pipe = pipelines.find((p) => p.id === pipeId);

  const { data: customFields = [] } = useQuery<CustomFieldLite[]>({
    queryKey: ["custom-fields", "deal"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/custom-fields?entity=deal"));
      if (!res.ok) return [];
      const data = (await res.json()) as unknown;
      if (!Array.isArray(data)) return [];
      return data
        .filter((f): f is CustomFieldLite => !!f && typeof (f as CustomFieldLite).id === "string")
        .map((f) => ({ id: f.id, name: f.name, label: f.label }));
    },
    staleTime: 60_000,
  });

  // Sugestão: nome da coluna = campo do sistema (autoMapColumns) ou campo personalizado do negócio
  // (como a importação atual, inclusive quando os campos chegam depois da planilha).
  const suggested = React.useMemo(() => {
    const out: Record<string, string> = {};
    for (const h of headers) {
      const norm = normalizeCsvHeader(h);
      const f = customFields.find((x) => normalizeCsvHeader(x.name) === norm || normalizeCsvHeader(x.label) === norm);
      if (f) out[h] = `cf:${f.id}`;
    }
    return { ...out, ...auto };
  }, [headers, customFields, auto]);
  const mapping = React.useMemo(() => ({ ...suggested, ...overrides }), [suggested, overrides]);

  const fieldOptions = React.useMemo(
    () => [
      { value: "", label: "Não importar" },
      ...SYSTEM_FIELDS.deals.map((f) => ({ value: f.key, label: f.label })),
      ...customFields.map((f) => ({ value: `cf:${f.id}`, label: f.label || f.name })),
    ],
    [customFields],
  );
  // O apelido automático pode dar um campo de contato ("Telefone", "Nome", "E-mail"), fora da lista do
  // negócio. Ele segue no envio, como na importação atual; a opção aparece só na coluna em que foi sugerida.
  const optionsFor = (h: string) => {
    const k = auto[h];
    if (!k || fieldOptions.some((o) => o.value === k)) return fieldOptions;
    const label = SYSTEM_FIELDS.contacts.find((f) => f.key === k)?.label ?? k;
    return [...fieldOptions, { value: k, label: label.replace(/ \(.*\)$/, "") }];
  };

  /** `forced`: separador escolhido na tela; sem ele, o do arquivo é detectado. */
  const ingest = async (f: File, forced?: CsvDelimiter) => {
    setBusy(true);
    setReadError(null);
    try {
      let parsed: { headers: string[]; rows: Record<string, string>[] };
      if (isSheet(f)) {
        parsed = await parseXlsx(await f.arrayBuffer());
      } else {
        const text = await f.text();
        const d = forced ?? detectDelimiter(text);
        parsed = parseCsv(text, d);
        setDelimiter(d);
      }
      if (parsed.headers.length === 0) throw new Error("sem cabeçalho");
      const auto = autoMapColumns(parsed.headers, "deals");
      setFile(f);
      setHeaders(parsed.headers);
      setRows(parsed.rows);
      setAuto(auto);
      setOverrides({});
      setTried(false);
    } catch {
      setFile(null);
      setReadError(f.name);
    } finally {
      setBusy(false);
    }
  };

  const clearFile = () => {
    setFile(null);
    setHeaders([]);
    setRows([]);
    setAuto({});
    setOverrides({});
    setSelectedModel("");
    setModelName("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const restart = () => {
    clearFile();
    setOperationId(null);
    setOperationTotal(undefined);
    setResult(null);
    setTried(false);
    setStep(1);
  };

  // Modelos de importação: os mesmos da importação atual (guardados neste navegador).
  const applyModel = (id: string) => {
    setSelectedModel(id);
    const m = savedModels.find((x) => x.id === id);
    if (!m) return;
    setOverrides(Object.fromEntries(headers.map((h) => [h, m.columnMapping[h] ?? ""])));
    setDelimiter(m.delimiter);
    setSkipHeader(m.skipHeader);
    setUpdateExisting(m.updateExisting);
    if (m.importMode) setImportMode(m.importMode);
    toast.success(`Modelo "${m.name}" aplicado.`);
  };
  const saveModel = () => {
    const name = modelName.trim();
    if (!name) return;
    saveImportModel({ name, entity: "deals", columnMapping: mapping, delimiter, skipHeader, updateExisting, importMode });
    setSavedModels(getImportModels("deals"));
    setModelName("");
    toast.success(`Modelo "${name}" salvo.`);
  };
  const removeModel = () => {
    deleteImportModel(selectedModel);
    setSavedModels(getImportModels("deals"));
    setSelectedModel("");
  };

  const issue = headers.some((h) => mapping[h]) ? "" : "Indique o campo de ao menos uma coluna da planilha.";

  const run = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const extra: Record<string, string> = {};
      if (pipe) extra.pipeline_name = pipe.name;
      if (stageId) extra.stage_id = stageId;
      const csv = buildRemappedCsv(headers, rows, mapping, extra);
      const fd = new FormData();
      fd.append("file", new Blob([csv], { type: "text/csv;charset=utf-8" }), "import.csv");
      fd.append("delimiter", ",");
      if (tag.trim()) fd.append("tag", tag.trim());
      fd.append("updateExisting", String(updateExisting));
      fd.append("importMode", importMode);
      const res = await fetch(apiUrl("/api/deals/import"), { method: "POST", body: fd });
      const json = (await res.json().catch(() => ({}))) as ImportResult | { operationId?: string; total?: number; message?: string };
      if (!res.ok) {
        toast.error("message" in json && typeof json.message === "string" ? json.message : "Falha na importação");
        return;
      }
      if (res.status === 202 && "operationId" in json && json.operationId) {
        setOperationId(json.operationId);
        setOperationTotal(typeof json.total === "number" ? json.total : undefined);
        toast.info("Importação enfileirada. Acompanhe o progresso.");
        return;
      }
      const r = json as ImportResult;
      const ok = (r.created ?? 0) + (r.updated ?? 0);
      const fail = r.failed?.length ?? 0;
      toast[fail ? (ok ? "warning" : "error") : "success"](
        `Importar negócios: ${plural(r.created ?? 0, "criado", "criados")}, ${plural(r.updated ?? 0, "atualizado", "atualizados")}` +
          (fail ? `, ${plural(fail, "com erro", "com erro")}` : ""),
      );
      // Como na importação atual: entrou alguma linha, fecha; se nenhuma entrou, fica com as recusadas à vista.
      if (ok > 0) {
        onDone();
        onClose();
      } else setResult(r);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao importar.");
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    if (step === 1 && file) setStep(2);
    else if (step === 2) {
      setTried(true);
      // O aviso fica no topo da lista; o toast (como na importação atual) alcança quem está no rodapé.
      if (issue) toast.error(issue);
      else void run();
    }
  };

  if (operationId) {
    return (
      <BulkOperationProgressDialog
        operationId={operationId}
        optimisticTotal={operationTotal}
        title={`Importar negócios · ${file?.name ?? "planilha"}`}
        // Fechar no meio volta para a escolha do arquivo; ao terminar, a janela fecha sozinha.
        onOpenChange={(open) => {
          if (!open) restart();
        }}
        onFinished={() => {
          onDone();
          onClose();
        }}
      />
    );
  }

  if (result) {
    return (
      <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent size="lg" panelClassName="max-w-[680px]" bodyClassName="flex flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 px-6 pb-2 pe-[72px] pt-6">
            <DialogTitle>Importar negócios</DialogTitle>
            <DialogDescription>Resultado da importação.</DialogDescription>
          </DialogHeader>
          <DialogClose />
          <div data-d4-part="dlg-body" className="d4-ie-body">
            <ResultD4 result={result} um="negócio" varios="negócios" />
          </div>
          <DialogFooter className="shrink-0 px-6 pb-6 pt-4">
            <ButtonGlass className="d4-btn-p" type="button" variant="glass" size="sm" onClick={restart}>
              Nova importação
            </ButtonGlass>
            <ButtonGlass className="d4-btn-p" type="button" variant="primary" size="sm" onClick={onClose}>
              Fechar
            </ButtonGlass>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  const example = (h: string) => rows.find((r) => (r[h] ?? "").trim())?.[h]?.trim() ?? "";
  const total = rows.length;

  return (
    <Dialog open busy={busy} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent size="lg" panelClassName="max-w-[680px]" bodyClassName="flex flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 px-6 pb-2 pe-[72px] pt-6">
          <DialogTitle>Importar negócios</DialogTitle>
          <DialogDescription>{`Passo ${step} de 2: ${STEP_DESC[step - 1]}`}</DialogDescription>
        </DialogHeader>
        <DialogClose />
        <D4Steps steps={STEPS} current={String(step)} aria-label="Passos da importação" className="d4-ie-steps" />
        <div data-d4-part="dlg-body" className="d4-ie-body">
          {step === 1 ? (
            <>
              {readError ? (
                <D4Callout tone="danger" icon={IconAlertCircle} title={`Não deu para ler “${readError}”`}>
                  Aceitamos CSV ou Excel (.csv, .xlsx, .xls, .ods) de até 10 MB.
                </D4Callout>
              ) : null}
              {file ? (
                <div className="d4-ie-file">
                  <span className="d4-ie-tile" data-size="40" data-d4-tone="success" aria-hidden>
                    <IconTable />
                  </span>
                  <div className="d4-ie-rowmain">
                    <span className="d4-ie-rowtitle">{file.name}</span>
                    <span className="d4-meta">{`${plural(total, "linha", "linhas")} · ${plural(headers.length, "coluna", "colunas")}`}</span>
                  </div>
                  <ButtonGlass type="button" variant="glass" size="sm" className="d4-ie-ghost" onClick={clearFile}>
                    <IconX aria-hidden />
                    <span>Trocar arquivo</span>
                  </ButtonGlass>
                </div>
              ) : (
                <div
                  className="d4-ie-drop"
                  data-over={over ? "" : undefined}
                  onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                  onDragLeave={() => setOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setOver(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) void ingest(f);
                  }}
                >
                  <span className="d4-ie-tile" data-size="48" aria-hidden>
                    <IconCloudUpload />
                  </span>
                  <p className="d4-ie-drop-t">Escolha a planilha de negócios</p>
                  <p className="d4-meta">CSV ou Excel, até 10 MB. A primeira linha deve ter os nomes das colunas.</p>
                  <div className="d4-ie-cluster">
                    <ButtonGlass type="button" variant="primary" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
                      <IconUpload aria-hidden />
                      <span>Escolher arquivo</span>
                    </ButtonGlass>
                    <ButtonGlass
                      type="button"
                      variant="glass"
                      size="sm"
                      title="Baixa a planilha modelo com as colunas que a importação entende"
                      onClick={() => downloadCsv(TEMPLATES.deals.file, TEMPLATES.deals.content)}
                    >
                      Usar planilha de exemplo
                    </ButtonGlass>
                  </div>
                </div>
              )}
              <input
                ref={inputRef}
                type="file"
                className="d4-sr"
                accept=".csv,.xlsx,.xls,.ods,text/csv"
                tabIndex={-1}
                aria-label="Escolher planilha"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void ingest(f);
                }}
              />
              <div className="d4-ie-grid2">
                <D4Field label="Funil de destino" optional>
                  <D4Select
                    options={[
                      { value: "", label: "Usar o funil da planilha (coluna Pipeline)" },
                      ...pipelines.map((p) => ({ value: p.id, label: p.name })),
                    ]}
                    value={pipeId}
                    onValueChange={(v) => { setPipeId(v); setStageId(""); }}
                  />
                </D4Field>
                <D4Field label="Etapa alvo" optional hint={stageId ? "Todos os negócios importados entram nesta etapa." : undefined}>
                  <D4Select
                    options={[
                      { value: "", label: "Usar a etapa da planilha (coluna Etapa)" },
                      ...(pipe?.stages ?? []).map((s) => ({ value: s.id, label: s.name })),
                    ]}
                    value={stageId}
                    disabled={!pipe}
                    onValueChange={setStageId}
                  />
                </D4Field>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <p className="d4-ie-muted">Sugerimos o campo de cada coluna pelo nome dela. Confira e ajuste o que precisar.</p>
              <div aria-live="polite">
                {issue && tried ? (
                  <D4Callout tone="danger" icon={IconAlertCircle} title="Falta ajustar as colunas">
                    {issue}
                  </D4Callout>
                ) : null}
              </div>
              <ul className="d4-ie-map" aria-label="Colunas da planilha">
                {headers.map((h) => {
                  const v = mapping[h] ?? "";
                  const ex = example(h);
                  return (
                    <li key={h} className="d4-ie-maprow">
                      <div className="d4-ie-rowmain">
                        <span className="d4-ie-rowtitle">{h}</span>
                        {ex ? <span className="d4-meta">{`Exemplo: ${ex}`}</span> : null}
                      </div>
                      <IconArrowRight className="d4-ie-arrow" aria-hidden />
                      <div className="d4-ie-mapto">
                        <D4Select
                          aria-label={`Campo do Bwipo para a coluna ${h}`}
                          options={optionsFor(h)}
                          value={v}
                          onValueChange={(nv) => setOverrides((m) => ({ ...m, [h]: nv }))}
                        />
                        {v && v === suggested[h] ? (
                          <D4Badge tone="ai" icon={<IconSparkles aria-hidden />}>Sugerido</D4Badge>
                        ) : !v ? (
                          <D4Badge>Não entra</D4Badge>
                        ) : (
                          <D4Badge icon={<IconPencil aria-hidden />}>Ajustado</D4Badge>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="d4-ie-grid2">
                <div className="d4-imp-inline">
                  <D4Field label="Modelo salvo">
                    <D4Select
                      options={[
                        { value: "", label: "Nenhum (escolha atual)" },
                        ...savedModels.map((m) => ({ value: m.id, label: m.name })),
                      ]}
                      value={selectedModel}
                      onValueChange={applyModel}
                    />
                  </D4Field>
                  {selectedModel ? (
                    <D4Tip>
                      <ButtonGlass type="button" variant="glass" size="sm" className="d4-ie-ghost" onClick={removeModel} aria-label="Remover modelo" title="Remover modelo">
                        <IconX aria-hidden />
                      </ButtonGlass>
                    </D4Tip>
                  ) : null}
                </div>
                <D4Field label="Delimitador" hint={file && isSheet(file) ? "Não se aplica a planilhas." : undefined}>
                  <D4Select
                    options={[
                      { value: ";", label: "Ponto e vírgula ( ; )" },
                      { value: ",", label: "Vírgula ( , )" },
                      { value: "\t", label: "Tabulação" },
                    ]}
                    value={delimiter}
                    onValueChange={(v) => { if (file) void ingest(file, v as CsvDelimiter); }}
                    disabled={!file || isSheet(file)}
                  />
                </D4Field>
              </div>
              <D4Checkbox
                label="Não importe a primeira linha"
                description="Ela contém os nomes dos campos."
                checked={skipHeader}
                onChange={(e) => setSkipHeader(e.target.checked)}
              />
              <div className="d4-ie-stats" title="A contagem antes de importar ainda não existe: em breve">
                <div className="d4-ie-stat" data-d4-tone="success">
                  <IconCircleCheck aria-hidden />
                  <strong>—</strong>
                  <span>negócios novos</span>
                </div>
                <div className="d4-ie-stat" data-d4-tone="warning">
                  <IconCopy aria-hidden />
                  <strong>—</strong>
                  <span>já existem no funil</span>
                </div>
                <div className="d4-ie-stat" data-d4-tone="danger">
                  <IconAlertCircle aria-hidden />
                  <strong>—</strong>
                  <span>linhas com erro</span>
                </div>
              </div>
              <fieldset className="d4-ie-fs">
                <legend className="d4-ie-label">Modo de importação</legend>
                {(
                  [
                    ["create", "Leads novos", "Cria novos negócios. Se o lead já existir (mesmo ID de origem), é ignorado — sem duplicar."],
                    ["update", "Atualizar existentes", "Casa por Número do negócio ou ID de origem (external_id) e atualiza os dados. Linhas sem correspondência são ignoradas."],
                  ] as const
                ).map(([v, t, d]) => (
                  <label key={v} className="d4-ie-chk">
                    <input type="radio" name="importMode" value={v} checked={importMode === v} onChange={() => setImportMode(v)} />
                    <span>
                      {t}
                      <span className="d4-meta">{d}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <D4Field label="Criar tag" optional>
                <D4Input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="Nome da tag" />
              </D4Field>
              <div className="d4-imp-inline">
                <D4Field label="Salvar modelo">
                  <D4Input
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") saveModel(); }}
                    placeholder="Nome para salvar o mapeamento"
                  />
                </D4Field>
                <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p" onClick={saveModel} disabled={!modelName.trim()}>
                  <IconDeviceFloppy aria-hidden />
                  <span>Salvar modelo</span>
                </ButtonGlass>
              </div>
              <p className="d4-ie-total" aria-live="polite">
                <IconInfoCircle aria-hidden />
                <span>
                  Vão ser processadas <strong>{plural(total, "linha", "linhas")}</strong>{pipe ? ` no funil ${pipe.name}` : ""}.
                </span>
              </p>
              <p className="d4-meta">
                Planilhas grandes demoram mais: você acompanha o andamento e pode continuar usando o CRM.
              </p>
            </>
          ) : null}
        </div>
        <DialogFooter className="shrink-0 px-6 pb-6 pt-4">
          {step === 1 ? (
            <ButtonGlass className="d4-btn-p" type="button" variant="glass" size="sm" onClick={onClose} disabled={busy}>
              Cancelar
            </ButtonGlass>
          ) : (
            <ButtonGlass className="d4-btn-p" type="button" variant="glass" size="sm" onClick={() => setStep(step - 1)} disabled={busy}>
              Voltar
            </ButtonGlass>
          )}
          <ButtonGlass className="d4-btn-p" type="button" variant="primary" size="sm" onClick={next} disabled={busy || (step === 1 && !file)}>
            {step === 2 ? (busy ? "Importando…" : "Importar") : "Continuar"}
          </ButtonGlass>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ═══════════════ Exportar ═══════════════ */

const ALL_PIPELINES = "all";

export function ExportDealsDialogD4({ scope, onClose }: { scope?: ExportScope; onClose: () => void }) {
  const filtering = scopeHasFilters(scope);
  // Como na exportação atual: com filtro ligado, começa no que está filtrado.
  const [what, setWhat] = React.useState<"pipe" | "filter">(filtering ? "filter" : "pipe");
  const [pipelineId, setPipelineId] = React.useState<string>(scope?.pipelineId ?? ALL_PIPELINES);
  const [kind, setKind] = React.useState<"deals" | "contacts">("deals");
  const [progress, setProgress] = React.useState<ExportDownloadProgress | null>(null);
  const busy = progress !== null;
  const { data: pipelines = [] } = usePipelinesQuery<PipelineListItemDto>();
  const allPipes = pipelineId === ALL_PIPELINES;
  const pipeName = pipelines.find((p) => p.id === pipelineId)?.name ?? "atual";
  // Os totais que a tela conhece são os do funil aberto.
  const samePipe = pipelineId === scope?.pipelineId;
  const pipelineTotal = samePipe ? (scope?.pipelineTotal ?? null) : null;

  const runExport = async () => {
    const params = new URLSearchParams();
    if (!allPipes) params.set("pipelineId", pipelineId);
    if (what === "filter" && filtering && scope) {
      if (scope.status && scope.status !== "ALL") params.set("status", scope.status);
      if (!isEmptyFilters(scope.filters)) {
        const encoded = encodeFiltersParam(scope.filters ?? {});
        if (encoded) params.set("f", encoded);
      }
    }
    const qs = params.toString();
    const estimated = what === "filter" ? (samePipe ? (scope?.filteredTotal ?? null) : null) : pipelineTotal;
    await download("deals", `/api/deals/export${qs ? `?${qs}` : ""}`, "negocios.csv", estimated);
  };

  const download = async (next: "deals" | "contacts", path: string, fileName: string, estimated: number | null) => {
    setKind(next);
    setProgress({ loaded: 0, total: estimated });
    try {
      await downloadFromApi(apiUrl(path), fileName, {
        onProgress: setProgress,
        ...(next === "deals" ? { estimatedTotal: estimated } : {}),
      });
      toast.success("Exportação concluída. Verifique seus downloads.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao exportar");
    } finally {
      setProgress(null);
    }
  };

  const pct = progress?.total ? Math.min(100, Math.round((progress.loaded / progress.total) * 100)) : null;

  return (
    // Sem `busy`: fechar durante a exportação não cancela o download, como na produção.
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent size="md" bodyClassName="flex flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 px-6 pb-2 pe-[72px] pt-6">
          <DialogTitle>Exportar negócios</DialogTitle>
          <DialogDescription>Preparamos o arquivo e ele baixa sozinho quando terminar.</DialogDescription>
        </DialogHeader>
        <DialogClose />
        <form
          id="d4-exp-form"
          data-d4-part="dlg-body"
          className="d4-ie-body"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void runExport();
          }}
        >
          <fieldset className="d4-ie-fs" disabled={busy}>
            <legend className="d4-ie-label">O que exportar</legend>
            <label className="d4-ie-chk">
              <input type="radio" name="what" value="pipe" checked={what === "pipe"} onChange={() => setWhat("pipe")} />
              <span>
                {allPipes ? "Negócios de todos os pipelines" : `Negócios do funil ${pipeName}`}
                {pipelineTotal != null ? (
                  <span className="d4-meta">{plural(pipelineTotal, "negócio", "negócios")}</span>
                ) : null}
              </span>
            </label>
            <label className="d4-ie-chk">
              <input
                type="radio"
                name="what"
                value="filter"
                checked={what === "filter"}
                disabled={!filtering}
                onChange={() => setWhat("filter")}
              />
              <span>
                Só o que está no filtro atual
                <span className="d4-meta">
                  {filtering ? "Respeita busca, etapas e responsáveis escolhidos." : "Nenhum filtro aplicado agora."}
                </span>
              </span>
            </label>
          </fieldset>
          <p className="d4-meta">CSV com separador ponto e vírgula, pronto para o Excel.</p>
          <D4Field label="Funil">
            <D4Select
              options={[
                { value: ALL_PIPELINES, label: "Todos os pipelines" },
                ...pipelines.map((p) => ({ value: p.id, label: p.name })),
              ]}
              value={pipelineId}
              onValueChange={setPipelineId}
              disabled={busy}
            />
          </D4Field>
          <D4Field label="Contatos" hint="Todos os contatos da organização, sem o filtro acima.">
            <ButtonGlass
              type="button"
              variant="glass"
              size="sm"
              className="d4-btn-p self-start"
              disabled={busy}
              onClick={() => void download("contacts", "/api/contacts/export", "contatos.csv", null)}
            >
              <IconDownload aria-hidden />
              <span>{busy && kind === "contacts" ? "Exportando…" : "Exportar contatos (CSV)"}</span>
            </ButtonGlass>
          </D4Field>
          {progress ? (
            <p className="d4-ie-total" role="status">
              <IconDownload aria-hidden />
              <span>
                {progress.total != null
                  ? `${nf(progress.loaded)} de ${kind === "deals" ? plural(progress.total, "negócio", "negócios") : plural(progress.total, "contato", "contatos")}${pct != null ? ` · ${pct}%` : ""}`
                  : "Preparando arquivo…"}
              </span>
            </p>
          ) : null}
        </form>
        <DialogFooter className="shrink-0 px-6 pb-6 pt-4">
          <ButtonGlass className="d4-btn-p" type="button" variant="glass" size="sm" onClick={onClose}>
            {busy ? "Fechar" : "Cancelar"}
          </ButtonGlass>
          <ButtonGlass className="d4-btn-p" type="submit" form="d4-exp-form" variant="primary" size="sm" disabled={busy}>
            <IconDownload aria-hidden />
            <span>{busy && kind === "deals" ? "Exportando…" : "Exportar CSV"}</span>
          </ButtonGlass>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
