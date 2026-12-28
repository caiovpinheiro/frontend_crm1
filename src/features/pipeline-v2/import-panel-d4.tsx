"use client";

/**
 * Nova interface (D4): painel de importação (Contatos, Empresas, Lista de negócios e Sales Hub).
 * Cópia da janela "Importar contatos" do protótipo (d4-c1.js): passos Arquivo · Colunas · Revisar
 * · Importar. Só desenha; leitura do arquivo, mapeamento e envio ficam no `ImportPanel`.
 * O que o CRM não entrega fica desligado, com o selo de dado pendente.
 */

import * as React from "react";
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
  IconAlertTriangle,
} from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Callout } from "@/components/crm/d4/d4-callout";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4Checkbox, D4OptionCard, D4OptionGroup } from "@/components/crm/d4/d4-field-controls";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4State } from "@/components/crm/d4/d4-state";
import { D4Steps, type D4Step } from "@/components/crm/d4/d4-steps";
import type { CsvDelimiter } from "@/lib/csv-parse";
import type { ImportEntity, ImportMode, ImportModel } from "@/lib/import-models";

import type { CustomFieldLite, ImportResult } from "./import-export";

const STEPS: readonly D4Step[] = [
  { id: "1", label: "Arquivo" },
  { id: "2", label: "Colunas" },
  { id: "3", label: "Revisar" },
  { id: "4", label: "Importar" },
];

const NOUN: Record<ImportEntity, [um: string, varios: string]> = {
  contacts: ["contato", "contatos"],
  companies: ["empresa", "empresas"],
  deals: ["negócio", "negócios"],
};

const nf = (n: number) => n.toLocaleString("pt-BR");
const plural = (n: number, um: string, varios: string) => `${nf(n)} ${n === 1 ? um : varios}`;
const fileSize = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`
    : `${nf(Math.max(1, Math.round(bytes / 1024)))} KB`;

export type ImportPanelViewD4Props = {
  entity: ImportEntity;
  step: "upload" | "mapping" | "result";
  reviewing: boolean;
  /** Enviando, ou a importação já está rodando no servidor. */
  running: boolean;
  busy: boolean;
  file: File | null;
  readError: { name: string; message: string } | null;
  headers: string[];
  rows: Record<string, string>[];
  mapping: Record<string, string>;
  /** Sugestão automática por coluna, para o selo "Sugerido". */
  suggested: Record<string, string>;
  /** Motivo de não dar para continuar (só depois de tentar). */
  issue: string | null;
  fields: { key: string; label: string }[];
  customFields: CustomFieldLite[];
  delimiter: CsvDelimiter;
  skipHeader: boolean;
  tag: string;
  updateExisting: boolean;
  importMode: ImportMode;
  modelName: string;
  selectedModel: string;
  savedModels: ImportModel[];
  result: ImportResult | null;
  pipelines: { name: string; stages: { id: string; name: string }[] }[];
  pipelineName: string;
  stageId: string;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSelectFile: () => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onDownloadCsv: () => void;
  onDownloadXlsx?: () => void;
  onColumnChange: (header: string, value: string) => void;
  onDelimiterChange: (d: CsvDelimiter) => void;
  onSkipHeaderChange: (v: boolean) => void;
  onTagChange: (v: string) => void;
  onUpdateExistingChange: (v: boolean) => void;
  onImportModeChange: (v: ImportMode) => void;
  onModelNameChange: (v: string) => void;
  onApplyModel: (id: string) => void;
  onSaveModel: () => void;
  onDeleteModel: (id: string) => void;
  onPipelineChange: (name: string) => void;
  onStageChange: (id: string) => void;
  onClearFile: () => void;
  onToMapping: () => void;
  onToUpload: () => void;
  onToReview: () => void;
  onBackToMapping: () => void;
  onImport: () => void;
  onRestart: () => void;
  /** Fecha a janela em que o painel está. */
  onClose?: () => void;
};

/** Sem a ref: o lint trata um objeto com ref como ref ao ser lido no desenho. */
type ViewRest = Omit<ImportPanelViewD4Props, "fileInputRef">;

/** Item do protótipo que o CRM ainda não faz: desligado, com o selo ao lado. */
function Pending({ children, why }: { children: React.ReactNode; why: string }) {
  return (
    <span className="d4-imp-pending">
      {children}
      <D4PendingBadge title={`Dado pendente: ${why}`} />
    </span>
  );
}

/** Rótulos sem nome técnico (a clássica segue com os de `SYSTEM_FIELDS`). */
const FIELD_LABEL: Record<string, string> = { external_id: "Identificador de origem (chave de atualização)" };

export function ImportPanelViewD4({ fileInputRef, fields, ...rest }: ImportPanelViewD4Props) {
  const p: ViewRest = { ...rest, fields: fields.map((f) => ({ key: f.key, label: FIELD_LABEL[f.key] ?? f.label })) };
  const [over, setOver] = React.useState(false);
  const [um, varios] = NOUN[p.entity];
  const n = p.step === "result" || p.running ? 4 : p.step === "upload" ? 1 : p.reviewing ? 3 : 2;
  const desc = [
    "escolha a planilha.",
    "confira as colunas.",
    "revise duplicatas e erros.",
    p.step === "result" ? "pronto." : "importando.",
  ][n - 1];

  return (
    <div className="d4-imp">
      <div className="d4-imp-head">
        <p className="d4-ie-muted">{`Passo ${n} de 4: ${desc}`}</p>
        <D4Steps steps={STEPS} current={String(n)} aria-label="Passos da importação" />
      </div>
      <input
        ref={fileInputRef}
        type="file"
        className="d4-sr"
        accept=".csv,.xlsx,.xls,.ods,text/csv"
        tabIndex={-1}
        aria-label="Escolher planilha"
        onChange={p.onFileInputChange}
      />
      {/* `key`: cada passo começa no topo. */}
      <div key={n} className="d4-imp-body">

      {n === 1 ? (
        <>
          {p.readError ? (
            <D4Callout
              tone="danger"
              title={`Não deu para ler “${p.readError.name}”`}
              actions={
                <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p" onClick={p.onSelectFile}>
                  Tentar de novo
                </ButtonGlass>
              }
            >
              {`${p.readError.message} Aceitamos CSV ou Excel (.csv, .xlsx, .xls, .ods) de até 10 MB.`}
            </D4Callout>
          ) : null}
          {p.file ? (
            <>
              <div className="d4-ie-file">
                <span className="d4-ie-tile" data-size="40" data-d4-tone="success" aria-hidden>
                  <IconTable />
                </span>
                <div className="d4-ie-rowmain">
                  <span className="d4-ie-rowtitle" title={p.file.name}>{p.file.name}</span>
                  <span className="d4-meta">{`${fileSize(p.file.size)} · ${plural(p.rows.length, "linha", "linhas")} · ${plural(p.headers.length, "coluna", "colunas")}`}</span>
                </div>
                <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p d4-ie-ghost" onClick={p.onClearFile}>
                  <IconX aria-hidden />
                  <span>Trocar arquivo</span>
                </ButtonGlass>
              </div>
              <D4Callout tone="success" icon={IconCircleCheck} title="Planilha lida">
                A primeira linha foi usada como cabeçalho. No próximo passo você confere para onde vai cada coluna.
              </D4Callout>
            </>
          ) : (
            <div
              className="d4-ie-drop"
              data-file-drop-zone=""
              data-over={over ? "" : undefined}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { setOver(false); p.onDrop(e); }}
            >
              <span className="d4-ie-tile" data-size="48" aria-hidden>
                <IconCloudUpload />
              </span>
              <p className="d4-ie-drop-t">{p.busy ? "Lendo arquivo…" : "Arraste a planilha para cá"}</p>
              <p className="d4-meta">CSV ou Excel (.csv, .xlsx, .xls, .ods), até 10 MB. A primeira linha deve ter os nomes das colunas.</p>
              <div className="d4-ie-cluster">
                <ButtonGlass type="button" variant="primary" size="sm" className="d4-btn-p" disabled={p.busy} onClick={p.onSelectFile}>
                  <IconUpload aria-hidden />
                  <span>Escolher arquivo</span>
                </ButtonGlass>
                <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p d4-imp-off" disabled>
                  <span>Usar planilha de exemplo</span>
                  <D4PendingBadge title="Dado pendente: ainda não há planilha de exemplo que entre direto na importação." />
                </ButtonGlass>
              </div>
            </div>
          )}
          <p className="d4-imp-model">
            <IconDownload aria-hidden />
            <span>
              Não sabe como montar?{" "}
              <button type="button" className="d4-link" onClick={p.onDownloadCsv}>Baixar o modelo em CSV</button>
              {p.onDownloadXlsx ? (
                <>
                  {" "}ou{" "}
                  <button type="button" className="d4-link" onClick={p.onDownloadXlsx}>Baixar o modelo em XLSX</button>
                </>
              ) : null}
            </span>
          </p>
          {p.entity === "companies" ? (
            <D4Callout tone="info" role="note">
              Preencha a partir da linha 2 do modelo, mantendo o cabeçalho. Só <strong>Nome</strong> é obrigatório.{" "}
              <strong>Número</strong> em branco é gerado automaticamente; preenchido, define o número da empresa nova ou
              indica qual empresa atualizar. O modelo XLSX já vem com as células em formato texto (telefone, CEP e CNPJ
              não são alterados pelo Excel).
            </D4Callout>
          ) : null}
          <p className="d4-meta d4-imp-note">Dica: para arquivos com datas, use CSV separado por ponto e vírgula (;) para evitar conflitos.</p>
        </>
      ) : null}

      {n === 2 ? <MappingD4 {...p} /> : null}
      {n === 3 ? <ReviewD4 {...p} um={um} varios={varios} /> : null}

      {n === 4 && p.step !== "result" ? (
        <div className="d4-imp-prog" role="status">
          <span className="d4-ie-tile" data-size="48" aria-hidden>
            <IconCloudUpload />
          </span>
          <p className="d4-ie-drop-t">{`Importando ${varios}…`}</p>
          <span className="d4-imp-bar" role="progressbar" aria-label={`Importando ${varios}`}><span /></span>
          <p className="d4-meta">{`${plural(p.rows.length, "linha", "linhas")}. Não feche esta janela.`}</p>
        </div>
      ) : null}

      {p.step === "result" && p.result ? <ResultD4 result={p.result} um={um} varios={varios} /> : null}

      </div>

      <div className="d4-imp-foot">
        {n === 1 ? (
          <>
            {p.onClose ? (
              <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p d4-ie-ghost" onClick={p.onClose}>
                Cancelar
              </ButtonGlass>
            ) : null}
            <ButtonGlass type="button" variant="primary" size="sm" className="d4-btn-p" disabled={!p.file || p.busy} onClick={p.onToMapping}>
              Continuar
            </ButtonGlass>
          </>
        ) : n === 2 ? (
          <>
            <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p d4-ie-ghost" onClick={p.onToUpload} disabled={p.busy}>
              Voltar
            </ButtonGlass>
            <ButtonGlass type="button" variant="primary" size="sm" className="d4-btn-p" onClick={p.onToReview} disabled={p.busy}>
              Continuar
            </ButtonGlass>
          </>
        ) : n === 3 ? (
          <>
            <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p d4-ie-ghost" onClick={p.onBackToMapping}>
              Voltar
            </ButtonGlass>
            <ButtonGlass type="button" variant="primary" size="sm" className="d4-btn-p" onClick={p.onImport} disabled={p.busy}>
              {`Importar ${plural(p.rows.length, um, varios)}`}
            </ButtonGlass>
          </>
        ) : p.step === "result" ? (
          <>
            <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p d4-ie-ghost" onClick={p.onRestart}>
              Nova importação
            </ButtonGlass>
            {p.onClose ? (
              <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p d4-ie-ghost" onClick={p.onClose}>
                Fechar
              </ButtonGlass>
            ) : null}
            <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p d4-imp-off" disabled>
              <span>Ver importados</span>
              <D4PendingBadge title="Dado pendente: a importação ainda não devolve a lista do que entrou." />
            </ButtonGlass>
          </>
        ) : null}
      </div>
    </div>
  );
}

/* ───────── Passo 2: colunas ───────── */

function MappingD4(p: ViewRest) {
  const options = React.useMemo(
    () => [
      { value: "", label: "Não importar" },
      ...p.fields.map((f) => ({ value: f.key, label: f.label })),
      ...p.customFields.map((f) => ({ value: `cf:${f.id}`, label: f.label || f.name, group: "Campos personalizados" })),
    ],
    [p.fields, p.customFields],
  );
  const known = React.useMemo(() => new Set(options.map((o) => o.value)), [options]);
  const isSheet = !!p.file && /\.(xlsx|xls|ods)$/i.test(p.file.name);
  const example = (h: string) => p.rows.find((r) => (r[h] ?? "").trim())?.[h]?.trim() ?? "";
  const stages = p.pipelines.find((x) => x.name === p.pipelineName)?.stages ?? [];

  return (
    <>
      <p className="d4-ie-muted">Sugerimos o campo de cada coluna pelo nome dela. Confira e ajuste o que precisar.</p>
      {p.issue ? (
        <D4Callout tone="danger" title="Falta ajustar as colunas">
          {p.issue}
        </D4Callout>
      ) : null}
      <ul className="d4-ie-map" aria-label="Colunas da planilha">
        {p.headers.map((h) => {
          const raw = p.mapping[h] ?? "";
          const v = known.has(raw) ? raw : "";
          const sug = p.suggested[h] && known.has(p.suggested[h]) ? p.suggested[h] : "";
          const ex = example(h);
          return (
            <li key={h} className="d4-ie-maprow">
              <div className="d4-ie-rowmain">
                <span className="d4-ie-rowtitle" title={h}>{h}</span>
                {ex ? <span className="d4-meta" title={ex}>{`Exemplo: ${ex}`}</span> : null}
              </div>
              <IconArrowRight className="d4-ie-arrow" aria-hidden />
              <div className="d4-ie-mapto">
                <D4Select
                  aria-label={`Campo do Bwipo para a coluna ${h}`}
                  options={options}
                  value={v}
                  onValueChange={(nv) => p.onColumnChange(h, nv)}
                />
                {v && v === sug ? (
                  <D4Badge tone="ai" icon={<IconSparkles aria-hidden />}>Sugerido</D4Badge>
                ) : !v && !sug ? (
                  <D4Badge tone="warning" icon={<IconAlertTriangle aria-hidden />}>Sem sugestão</D4Badge>
                ) : (
                  <D4Badge icon={<IconPencil aria-hidden />}>Ajustado</D4Badge>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="d4-meta d4-imp-note">Colunas sem campo escolhido não são importadas.</p>

      {p.entity === "deals" ? (
        <div className="d4-ie-grid2">
          <D4Field
            label="Pipeline alvo (opcional)"
            hint="Use quando o arquivo só trouxer a etapa (ex.: Status do lead do Kommo). Se a linha já tiver a coluna Pipeline preenchida, ela prevalece."
          >
            <D4Select
              options={[
                { value: "", label: "Usar o pipeline do arquivo" },
                ...p.pipelines.map((x) => ({ value: x.name, label: x.name })),
              ]}
              value={p.pipelineName}
              onValueChange={p.onPipelineChange}
            />
          </D4Field>
          {p.pipelineName.trim() ? (
            <D4Field
              label="Etapa alvo (opcional)"
              hint="Defina quando o arquivo não tiver coluna de etapa. Todos os negócios importados entram nesta etapa."
            >
              <D4Select
                options={[
                  { value: "", label: "Usar a etapa do arquivo" },
                  ...stages.map((s) => ({ value: s.id, label: s.name })),
                ]}
                value={p.stageId}
                onValueChange={p.onStageChange}
              />
            </D4Field>
          ) : null}
        </div>
      ) : null}

      <div className="d4-ie-grid2">
        <div className="d4-imp-inline">
          <D4Field label="Modelo salvo">
            <D4Select
              options={[
                { value: "", label: "Nenhum (escolha atual)" },
                ...p.savedModels.map((m) => ({ value: m.id, label: m.name })),
              ]}
              value={p.selectedModel}
              onValueChange={p.onApplyModel}
            />
          </D4Field>
          {p.selectedModel ? (
            <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p d4-ie-ghost" onClick={() => p.onDeleteModel(p.selectedModel)} aria-label="Remover modelo" title="Remover modelo">
              <IconX aria-hidden />
            </ButtonGlass>
          ) : null}
        </div>
        <D4Field label="Delimitador" hint={isSheet ? "Não se aplica a planilhas." : undefined}>
          <D4Select
            options={[
              { value: ";", label: "Ponto e vírgula ( ; )" },
              { value: ",", label: "Vírgula ( , )" },
              { value: "\t", label: "Tabulação" },
            ]}
            value={p.delimiter}
            onValueChange={(v) => p.onDelimiterChange(v as CsvDelimiter)}
            disabled={isSheet}
          />
        </D4Field>
      </div>
      <D4Checkbox
        label="Não importe a primeira linha"
        description="Ela contém os nomes dos campos."
        checked={p.skipHeader}
        onChange={(e) => p.onSkipHeaderChange(e.target.checked)}
      />
    </>
  );
}

/* ───────── Passo 3: revisar ───────── */

function ReviewD4(p: ViewRest & { um: string; varios: string }) {
  const used = p.headers.filter((h) => p.mapping[h]);
  const ignored = p.headers.filter((h) => !p.mapping[h]);
  const fieldLabel = (k: string) =>
    p.fields.find((f) => f.key === k)?.label ?? p.customFields.find((f) => `cf:${f.id}` === k)?.label ?? k;
  const hOf = (k: string) => used.find((h) => p.mapping[h] === k);
  const blank = (cols: string[]) => p.rows.filter((r) => cols.every((h) => !(r[h] ?? "").trim())).length;

  const warns: string[] = [];
  if (p.entity === "contacts") {
    const idCols = ["name", "email", "phone"].map(hOf).filter(Boolean) as string[];
    const noId = idCols.length ? blank(idCols) : p.rows.length;
    const nameCol = hOf("name");
    const noName = nameCol ? blank([nameCol]) : p.rows.length;
    if (noId > 0) warns.push(`${plural(noId, "linha", "linhas")} sem nome, e-mail nem telefone: ${noId === 1 ? "deve ser recusada" : "devem ser recusadas"}.`);
    if (!nameCol) warns.push("Nenhuma coluna indicada como Nome.");
    else if (noName > 0) warns.push(`${plural(noName, "linha", "linhas")} sem nome.`);
  }
  if (ignored.length) {
    warns.push(`${plural(ignored.length, "coluna sem campo não será importada", "colunas sem campo não serão importadas")}: ${ignored.slice(0, 5).join(", ")}${ignored.length > 5 ? "…" : ""}.`);
  }

  const dup: { value: string; title: string; desc: string }[] =
    p.entity === "deals"
      ? [
          { value: "create", title: "Leads novos", desc: "Cria novos negócios. Se o lead já existir, é ignorado, sem duplicar." },
          { value: "update", title: "Atualizar existentes", desc: "Casa pelo número do negócio ou pelo identificador de origem e atualiza os dados. Linhas sem correspondência são ignoradas." },
        ]
      : p.entity === "companies"
        ? [
            { value: "update", title: "Atualizar empresas existentes", desc: "Identifica pelo Número da empresa; sem número, pelo nome, só quando houver uma única empresa com ele." },
            { value: "skip", title: "Pular essas linhas", desc: "Empresas já cadastradas são ignoradas." },
          ]
        : [
            { value: "update", title: "Atualizar o contato existente", desc: "Reconhece o contato pelo identificador, e-mail ou telefone e grava os dados da planilha." },
            { value: "skip", title: "Pular essas linhas", desc: "O contato da base fica como está." },
          ];
  const chosen = p.entity === "deals" ? p.importMode : p.updateExisting ? "update" : "skip";
  const columns = `repeat(${used.length || 1}, minmax(120px, 1fr))`;

  return (
    <>
      <div className="d4-ie-stats">
        <div className="d4-ie-stat" data-d4-tone="success">
          <IconCircleCheck aria-hidden />
          <strong>{nf(p.rows.length)}</strong>
          <span>{p.rows.length === 1 ? "linha na planilha" : "linhas na planilha"}</span>
        </div>
        <div className="d4-ie-stat" data-d4-tone="warning">
          <IconCopy aria-hidden />
          <strong>—</strong>
          <span>já existem na base</span>
        </div>
        <div className="d4-ie-stat" data-d4-tone="danger">
          <IconAlertCircle aria-hidden />
          <strong>—</strong>
          <span>linhas com erro</span>
        </div>
      </div>
      <p className="d4-meta d4-imp-note">
        Prévia de duplicatas e erros
        <D4PendingBadge title="Dado pendente: ainda não há prévia da importação." />
      </p>

      <D4OptionGroup legend={`O que fazer com ${p.entity === "companies" ? "as" : "os"} ${p.varios} que já existem?`} columns={1}>
        {dup.map((o) => (
          <D4OptionCard
            key={o.value}
            name="d4-imp-dup"
            value={o.value}
            title={o.title}
            description={o.desc}
            checked={chosen === o.value}
            onChange={() =>
              p.entity === "deals" ? p.onImportModeChange(o.value as ImportMode) : p.onUpdateExistingChange(o.value === "update")
            }
          />
        ))}
        {p.entity === "deals" ? null : (
          <D4OptionCard
            name="d4-imp-dup"
            value="create"
            disabled
            title={<Pending why="a importação ainda não cria repetidos.">Criar mesmo assim</Pending>}
            description="Geraria registros repetidos."
          />
        )}
      </D4OptionGroup>

      <div className="d4-imp-errs">
        <p className="d4-ie-label">
          <Pending why="ainda não dá para decidir linha a linha antes de importar.">Linhas com erro</Pending>
        </p>
        <p className="d4-meta d4-imp-note">As linhas recusadas aparecem no fim da importação.</p>
      </div>
      {warns.length ? (
        <D4Callout tone="warning">
          {warns.map((w) => (
            <span key={w} className="d4-imp-warn">{w}</span>
          ))}
        </D4Callout>
      ) : null}

      <p className="d4-ie-total" aria-live="polite">
        <IconInfoCircle aria-hidden />
        <span>Vão ser processadas <strong>{plural(p.rows.length, "linha", "linhas")}</strong>, em <strong>{used.length}</strong> de {p.headers.length} colunas.</span>
      </p>

      {p.entity === "companies" ? null : (
        <D4Field label="Criar tag" optional>
          <D4Input value={p.tag} onChange={(e) => p.onTagChange(e.target.value)} placeholder="Nome da tag" />
        </D4Field>
      )}

      <div className="d4-imp-prev" role="table" aria-label="Prévia das primeiras linhas" tabIndex={0}>
        <div role="row" className="d4-imp-prow" data-head="" style={{ gridTemplateColumns: columns }}>
          {used.map((h) => <span role="columnheader" key={h}>{fieldLabel(p.mapping[h])}</span>)}
        </div>
        {p.rows.slice(0, 5).map((r, i) => (
          <div role="row" key={i} className="d4-imp-prow" style={{ gridTemplateColumns: columns }}>
            {used.map((h) => <span role="cell" key={h} title={r[h]}>{(r[h] ?? "").trim() || "—"}</span>)}
          </div>
        ))}
      </div>

      <div className="d4-imp-inline">
        <D4Field label="Salvar modelo">
          <D4Input
            value={p.modelName}
            onChange={(e) => p.onModelNameChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && p.modelName.trim()) p.onSaveModel(); }}
            placeholder="Nome do modelo"
          />
        </D4Field>
        <ButtonGlass type="button" variant="glass" size="sm" className="d4-btn-p" onClick={p.onSaveModel} disabled={!p.modelName.trim()}>
          <IconDeviceFloppy aria-hidden />
          <span>Salvar modelo</span>
        </ButtonGlass>
      </div>
      <p className="d4-meta d4-imp-note">O modelo guarda a escolha das colunas neste navegador, para a próxima importação.</p>
    </>
  );
}

/* ───────── Resultado ───────── */

function ResultD4({ result, um, varios }: { result: ImportResult; um: string; varios: string }) {
  const failed = Array.isArray(result.failed) ? result.failed : [];
  const skipped = result.skipped ?? 0;
  const created = result.created ?? 0;
  const updated = result.updated ?? 0;
  const ok = created + updated;
  return (
    <>
      <D4State
        kind={failed.length && !ok ? "error" : "success"}
        headingLevel={3}
        title={ok ? plural(ok, `${um} ${um === "empresa" ? "importada" : "importado"}`, `${varios} ${um === "empresa" ? "importadas" : "importados"}`) : "Nenhuma linha importada"}
        text={`${plural(result.totalRows ?? 0, "linha processada", "linhas processadas")}${result.tagId ? " · tag aplicada" : ""}`}
      />
      <dl className="d4-imp-sum">
        <div><dt>Criados</dt><dd>{nf(created)}</dd></div>
        <div><dt>Atualizados</dt><dd>{nf(updated)}</dd></div>
        <div><dt>Pulados</dt><dd>{nf(skipped)}</dd></div>
        <div><dt>Falhas</dt><dd>{nf(failed.length)}</dd></div>
      </dl>
      {failed.length ? (
        <ul className="d4-imp-fails" aria-label="Linhas com falha" tabIndex={0}>
          {failed.map((f, i) => (
            <li key={`${f.row}-${i}`}>
              <span className="d4-meta">{`Linha ${nf(f.row)}`}</span>
              <span>{f.message}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {skipped || failed.length ? (
        <p className="d4-imp-model">
          <IconDownload aria-hidden />
          <Pending why="a importação ainda não devolve as linhas puladas para baixar.">
            <button type="button" className="d4-link" disabled>Baixar as linhas puladas</button>
          </Pending>
        </p>
      ) : null}
    </>
  );
}
