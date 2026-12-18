"use client";

/**
 * "Chamar a equipe › Previsão de espera". Opcional e desligada por padrão:
 * campo ausente ou "Desligada" = comportamento de sempre. A tela nunca grava
 * a opção sozinha; apagar um campo remove a chave (vale o padrão do servidor).
 *
 * As mesmas regras de validação existem no servidor (config-validators): aqui
 * elas aparecem na hora, antes de publicar.
 */

import * as React from "react";

import { cn } from "@/lib/utils";

import { CardD4, FieldD4, Input, Label, SelectNative, Textarea } from "./form";
import { useAgentFormD4 } from "./form-context";
import { SURFACE, Segmented } from "./ui";

export type WaitMode = "off" | "above_threshold" | "always";
export type WaitLaterAction = "keep_queue" | "close" | "callback_task";

export type WaitEstimateValue = {
  mode?: WaitMode;
  thresholdMinutes?: number;
  windowMinutes?: number;
  minSamples?: number;
  minutesPerService?: number;
  concurrentPerAgent?: number;
  minMinutes?: number;
  maxMinutes?: number;
  busyMessage?: string;
  unknownMessage?: string;
  closedMessage?: string;
  waitLabel?: string;
  laterLabel?: string;
  laterAction?: WaitLaterAction;
  laterTabulationId?: string;
};

/** Mesmos padrões do servidor: campo vazio vale estes valores. */
export const WAIT_DEFAULTS = {
  thresholdMinutes: 10,
  windowMinutes: 60,
  minSamples: 5,
  minutesPerService: 10,
  concurrentPerAgent: 1,
  minMinutes: 2,
  maxMinutes: 120,
  busyMessage:
    "Nosso volume de atendimento está alto. A previsão é que você seja atendido em {faixa}. Você quer aguardar ou prefere nos chamar depois?",
  unknownMessage:
    "Nosso volume de atendimento está alto e não conseguimos estimar o tempo de espera agora. Você quer aguardar ou prefere nos chamar depois?",
  waitLabel: "Quero aguardar",
  laterLabel: "Chamar depois",
} as const;

export const WAIT_LABEL_MAX = 20;
export const WAIT_MESSAGE_MAX = 600;

export const WAIT_VARIABLES: ReadonlyArray<{ key: string; hint: string }> = [
  { key: "minutos", hint: "Número de minutos previsto (ex.: 20)" },
  { key: "faixa", hint: "Faixa pronta (ex.: entre 20 e 30 min)" },
  { key: "posicao_fila", hint: "Posição do cliente na fila" },
  { key: "horario_retorno", hint: "Quando a equipe volta (fora do horário)" },
];

/** Exemplo usado na prévia. Só números e texto genérico: nada do cliente. */
export const WAIT_SAMPLE: Record<string, string> = {
  minutos: "20",
  faixa: "entre 20 e 30 min",
  posicao_fila: "4",
  horario_retorno: "na segunda-feira, 13/10, às 08:00",
};

export type WaitMessageKind = "busy" | "unknown" | "closed";

/** Troca as variáveis pelos valores de exemplo; variável sem valor some. */
export function previewWaitMessage(template: string | undefined, kind: WaitMessageKind): string {
  const base = (template ?? "").trim();
  if (!base) {
    if (kind === "busy") return render(WAIT_DEFAULTS.busyMessage, kind);
    if (kind === "unknown") return render(WAIT_DEFAULTS.unknownMessage, kind);
    return "(vazio: vai o aviso de horário de sempre)";
  }
  return render(base, kind);
}

function render(template: string, kind: WaitMessageKind): string {
  const values: Record<string, string> =
    kind === "busy" ? WAIT_SAMPLE : kind === "closed" ? { posicao_fila: WAIT_SAMPLE.posicao_fila, horario_retorno: WAIT_SAMPLE.horario_retorno } : { posicao_fila: WAIT_SAMPLE.posicao_fila };
  return template
    .replace(/\{(minutos|faixa|posicao_fila|horario_retorno)\}/g, (_m, key: string) => values[key] ?? "")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export type WaitIssue = { level: "block" | "warn"; code: string; text: string };

export type WaitValidationContext = {
  /** Tipo do destino padrão de transferência. */
  destinationType?: string;
  /** "Usar horário de atendimento" ligado. */
  businessHoursEnabled: boolean;
  tabulations: ReadonlyArray<{ id: string; name: string }>;
};

/** Validação local. Desligado ou ausente: nada a validar. */
export function validateWaitEstimate(w: WaitEstimateValue | undefined, ctx: WaitValidationContext): WaitIssue[] {
  if (!w || (w.mode !== "above_threshold" && w.mode !== "always")) return [];
  const out: WaitIssue[] = [];
  const block = (code: string, text: string) => out.push({ level: "block", code, text });
  const warn = (code: string, text: string) => out.push({ level: "warn", code, text });
  const min = w.minMinutes ?? WAIT_DEFAULTS.minMinutes;
  const max = w.maxMinutes ?? WAIT_DEFAULTS.maxMinutes;
  if (min >= max) block("minmax", "O mínimo precisa ser menor que o máximo.");
  if (w.mode === "above_threshold") {
    const t = w.thresholdMinutes ?? WAIT_DEFAULTS.thresholdMinutes;
    if (t < min || t > max) block("limite", `O limite (${t} min) precisa ficar entre o mínimo (${min}) e o máximo (${max}).`);
  }
  if (w.windowMinutes !== undefined && (w.windowMinutes < 15 || w.windowMinutes > 240)) block("janela", "A janela do ritmo recente vai de 15 a 240 minutos.");
  if (w.minSamples !== undefined && (w.minSamples < 3 || w.minSamples > 50)) block("amostras", "O mínimo de atendimentos para medir o ritmo vai de 3 a 50.");
  const wait = (w.waitLabel ?? "").trim();
  const later = (w.laterLabel ?? "").trim();
  if (wait.length > WAIT_LABEL_MAX) block("rotulo_aguardar", `O botão de aguardar tem no máximo ${WAIT_LABEL_MAX} caracteres.`);
  if (later.length > WAIT_LABEL_MAX) block("rotulo_depois", `O botão de chamar depois tem no máximo ${WAIT_LABEL_MAX} caracteres.`);
  const effWait = wait || WAIT_DEFAULTS.waitLabel;
  const effLater = later || WAIT_DEFAULTS.laterLabel;
  if (effWait.toLowerCase() === effLater.toLowerCase()) block("rotulo_igual", "Os dois botões precisam ter textos diferentes.");
  const busy = (w.busyMessage ?? "").trim();
  if (busy && !/\{(?:faixa|minutos)\}/.test(busy)) block("modelo", "A mensagem com o tempo precisa ter {faixa} ou {minutos}.");
  for (const [key, label] of [["busyMessage", "com o tempo"], ["unknownMessage", "sem estimativa"], ["closedMessage", "fora do horário"]] as const) {
    if ((w[key] ?? "").length > WAIT_MESSAGE_MAX) block(`longo_${key}`, `A mensagem ${label} passa de ${WAIT_MESSAGE_MAX} caracteres.`);
  }
  if (w.laterAction === "close") {
    const tab = (w.laterTabulationId ?? "").trim();
    if (!tab) block("tabulacao", "Para encerrar em “Chamar depois”, escolha uma tabulação.");
    else if (!ctx.tabulations.some((t) => t.id === tab)) block("tabulacao_inexistente", "A tabulação escolhida não existe mais ou está inativa.");
  }
  if (ctx.destinationType === "ai_agent" || ctx.destinationType === "automation") {
    warn("destino", "O destino padrão é um agente de IA ou automação: para eles a previsão não é calculada.");
  }
  if (!ctx.businessHoursEnabled) {
    warn("horario", "O horário de atendimento está desligado: a mensagem “fora do horário” nunca é usada.");
  }
  return out;
}

function MiniField({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: React.ReactNode }) {
  if (useAgentFormD4()) {
    return (
      <FieldD4 label={label} hint={hint} controlId={htmlFor}>
        {children}
      </FieldD4>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Campo numérico opcional: vazio remove a chave (vale o padrão). */
function NumberField({
  id, label, hint, value, placeholder, onChange, min, max,
}: {
  id: string;
  label: string;
  hint: string;
  value: number | undefined;
  placeholder: number;
  onChange: (v: number | undefined) => void;
  min?: number;
  max?: number;
}) {
  return (
    <MiniField label={label} hint={hint} htmlFor={id}>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value ?? ""}
        placeholder={String(placeholder)}
        onChange={(e) => {
          const raw = e.target.value.trim();
          const n = Number(raw);
          onChange(raw === "" || !Number.isFinite(n) ? undefined : Math.round(n));
        }}
      />
    </MiniField>
  );
}

/** Modelo editável com chips de variáveis e prévia ao vivo. */
function TemplateField({
  id, label, hint, kind, value, variables, onChange,
}: {
  id: string;
  label: string;
  hint: string;
  kind: WaitMessageKind;
  value: string | undefined;
  variables: ReadonlyArray<string>;
  onChange: (v: string | undefined) => void;
}) {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const insert = (key: string) => {
    const token = `{${key}}`;
    const el = ref.current;
    const cur = value ?? "";
    const start = el?.selectionStart ?? cur.length;
    const end = el?.selectionEnd ?? cur.length;
    onChange(`${cur.slice(0, start)}${token}${cur.slice(end)}`);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };
  const preview = previewWaitMessage(value, kind);
  const d4 = useAgentFormD4();
  return (
    <MiniField label={label} hint={hint} htmlFor={id}>
      <Textarea
        id={id}
        ref={ref}
        value={value ?? ""}
        placeholder={kind === "busy" ? WAIT_DEFAULTS.busyMessage : kind === "unknown" ? WAIT_DEFAULTS.unknownMessage : "Vazio: vai o aviso de horário de sempre."}
        onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value)}
      />
      <div className={d4 ? "d4-ag-chips" : "flex flex-wrap items-center gap-1.5"} role={d4 ? "group" : undefined} aria-label="Variáveis">
        {WAIT_VARIABLES.filter((v) => variables.includes(v.key)).map((v) => (
          <button
            key={v.key}
            type="button"
            title={v.hint}
            onClick={() => insert(v.key)}
            className={d4 ? "d4-tchip" : "rounded-full border bg-background px-2 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"}
          >
            {`{${v.key}}`}
          </button>
        ))}
      </div>
      <p className={d4 ? "d4-ag-bubble" : "rounded-lg bg-muted/50 px-3 py-2 text-[13px]"} data-testid={`${id}-preview`}>
        <span className={d4 ? "d4-ag-hint" : "mb-0.5 block text-[11px] font-medium uppercase tracking-wide text-muted-foreground"}>Prévia com exemplo</span>
        {preview}
      </p>
    </MiniField>
  );
}

export function WaitEstimateCard({
  value,
  onChange,
  destinationType,
  businessHoursEnabled,
  tabulations,
}: {
  value: WaitEstimateValue | undefined;
  /** Caminho relativo (ex.: "mode"). `undefined` remove a chave. */
  onChange: (key: keyof WaitEstimateValue, v: unknown) => void;
  destinationType?: string;
  businessHoursEnabled: boolean;
  tabulations: ReadonlyArray<{ id: string; name: string }>;
}) {
  const d4 = useAgentFormD4();
  const w = value ?? {};
  const mode: WaitMode = w.mode === "above_threshold" || w.mode === "always" ? w.mode : "off";
  const on = mode !== "off";
  const issues = validateWaitEstimate(w, { destinationType, businessHoursEnabled, tabulations });
  const laterAction: WaitLaterAction = w.laterAction === "close" || w.laterAction === "callback_task" ? w.laterAction : "keep_queue";
  const text = (key: keyof WaitEstimateValue) => (key in w ? (w[key] as string | undefined) : undefined);
  const labelValue = (key: "waitLabel" | "laterLabel") => w[key] ?? "";
  const labelField = (key: "waitLabel" | "laterLabel", label: string) => (
    <MiniField label={label} hint={`${labelValue(key).length}/${WAIT_LABEL_MAX} caracteres`} htmlFor={`wait-${key}`}>
      <Input
        id={`wait-${key}`}
        value={labelValue(key)}
        maxLength={WAIT_LABEL_MAX + 10}
        placeholder={WAIT_DEFAULTS[key]}
        onChange={(e) => onChange(key, e.target.value === "" ? undefined : e.target.value)}
      />
    </MiniField>
  );
  const body = (
    <>
      <MiniField
        label="Quando avisar"
        hint={
          mode === "off"
            ? "Desligada: a mensagem de transferência é a de sempre."
            : mode === "above_threshold"
              ? "Avisa só quando a previsão passa do limite abaixo. Com fila curta, nada muda."
              : "Avisa em toda transferência para pessoas, inclusive quando não dá para estimar."
        }
      >
        <Segmented
          value={mode}
          onChange={(v) => onChange("mode", v === "off" ? undefined : v)}
          options={[
            { value: "off", label: "Desligada" },
            { value: "above_threshold", label: "Acima do limite" },
            { value: "always", label: "Sempre" },
          ]}
        />
      </MiniField>

      {on && (
        <>
          <div className={d4 ? "d4-ag-pair" : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"}>
            {mode === "above_threshold" && (
              <NumberField id="wait-threshold" label="Avisar acima de (min)" hint="Padrão 10. Entre o mínimo e o máximo." value={w.thresholdMinutes} placeholder={WAIT_DEFAULTS.thresholdMinutes} onChange={(v) => onChange("thresholdMinutes", v)} min={1} />
            )}
            <NumberField id="wait-window" label="Janela do ritmo recente (min)" hint="De 15 a 240. Padrão 60." value={w.windowMinutes} placeholder={WAIT_DEFAULTS.windowMinutes} onChange={(v) => onChange("windowMinutes", v)} min={15} max={240} />
            <NumberField id="wait-samples" label="Mínimo de atendimentos na janela" hint="De 3 a 50. Abaixo disso usa o tempo fixo por atendimento." value={w.minSamples} placeholder={WAIT_DEFAULTS.minSamples} onChange={(v) => onChange("minSamples", v)} min={3} max={50} />
            <NumberField id="wait-per-service" label="Minutos por atendimento" hint="Usado com pouca amostra. Padrão 10." value={w.minutesPerService} placeholder={WAIT_DEFAULTS.minutesPerService} onChange={(v) => onChange("minutesPerService", v)} min={1} />
            <NumberField id="wait-concurrent" label="Atendimentos simultâneos por pessoa" hint="Padrão 1." value={w.concurrentPerAgent} placeholder={WAIT_DEFAULTS.concurrentPerAgent} onChange={(v) => onChange("concurrentPerAgent", v)} min={1} />
            <NumberField id="wait-min" label="Previsão mínima (min)" hint="Nunca promete menos que isto. Padrão 2." value={w.minMinutes} placeholder={WAIT_DEFAULTS.minMinutes} onChange={(v) => onChange("minMinutes", v)} min={1} />
            <NumberField id="wait-max" label="Previsão máxima (min)" hint="Acima disto vira “mais de N min”. Padrão 120." value={w.maxMinutes} placeholder={WAIT_DEFAULTS.maxMinutes} onChange={(v) => onChange("maxMinutes", v)} min={1} />
          </div>

          <TemplateField
            id="wait-busy"
            label="Mensagem com o tempo"
            hint="Precisa ter {faixa} ou {minutos}. Substitui a mensagem de transferência."
            kind="busy"
            value={text("busyMessage")}
            variables={["faixa", "minutos", "posicao_fila"]}
            onChange={(v) => onChange("busyMessage", v)}
          />
          <TemplateField
            id="wait-unknown"
            label="Mensagem sem estimativa"
            hint="Quando não há ninguém disponível para calcular. Sem minutos."
            kind="unknown"
            value={text("unknownMessage")}
            variables={["posicao_fila"]}
            onChange={(v) => onChange("unknownMessage", v)}
          />
          <TemplateField
            id="wait-closed"
            label="Mensagem fora do horário"
            hint="Só no modo “Sempre”. Vazio: vai o aviso de horário de sempre."
            kind="closed"
            value={text("closedMessage")}
            variables={["horario_retorno"]}
            onChange={(v) => onChange("closedMessage", v)}
          />

          <div className={d4 ? "d4-ag-pair" : "grid gap-4 sm:grid-cols-2"}>
            {labelField("waitLabel", "Botão de aguardar")}
            {labelField("laterLabel", "Botão de chamar depois")}
          </div>

          <MiniField
            label="Quando o cliente escolhe “chamar depois”"
            htmlFor="wait-later-action"
            hint={
              laterAction === "keep_queue"
                ? "Confirma e mantém o cliente na fila (padrão)."
                : laterAction === "callback_task"
                  ? "Cria uma tarefa de retorno para a equipe e mantém o cliente na fila."
                  : "Encerra o atendimento com a tabulação escolhida e tira o cliente da fila. Use com cuidado."
            }
          >
            <SelectNative
              id="wait-later-action"
              value={laterAction}
              onChange={(e) => {
                const v = e.target.value as WaitLaterAction;
                onChange("laterAction", v === "keep_queue" ? undefined : v);
                if (v !== "close") onChange("laterTabulationId", undefined);
              }}
            >
              <option value="keep_queue">Manter na fila (padrão)</option>
              <option value="callback_task">Criar tarefa de retorno</option>
              <option value="close">Encerrar o atendimento</option>
            </SelectNative>
          </MiniField>
          {laterAction === "close" && (
            <MiniField label="Tabulação ao encerrar" htmlFor="wait-later-tab">
              <SelectNative
                id="wait-later-tab"
                value={w.laterTabulationId ?? ""}
                onChange={(e) => onChange("laterTabulationId", e.target.value === "" ? undefined : e.target.value)}
              >
                <option value="">Escolha uma tabulação</option>
                {tabulations.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </SelectNative>
            </MiniField>
          )}

          {issues.length > 0 && (
            <ul className={d4 ? "d4-ag-notes" : "space-y-1"} aria-label="Avisos da previsão de espera">
              {issues.map((i) => (
                <li key={i.code} className={d4 ? (i.level === "block" ? "d4-ag-err" : "d4-ag-warn") : cn("text-xs", i.level === "block" ? "text-destructive" : "text-warning")}>
                  {i.level === "block" ? "Corrija: " : "Atenção: "}
                  {i.text}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
  const about =
    "Ao transferir, calcula quanto tempo o cliente deve esperar (fila, atendentes disponíveis e ritmo recente) e pergunta se ele quer aguardar ou ser chamado depois. A transferência acontece na hora: quem não responde continua na fila.";
  if (d4) {
    return (
      <CardD4 title="Previsão de espera" description={about}>
        {body}
      </CardD4>
    );
  }
  return (
    <section className={cn(SURFACE, "space-y-5 p-5 sm:p-6")} aria-labelledby="wait-estimate-title">
      <div className="space-y-1">
        <h3 id="wait-estimate-title" className="text-[15px] font-semibold leading-tight tracking-tight">Previsão de espera</h3>
        <p className="text-[13px] leading-relaxed text-muted-foreground">{about}</p>
      </div>

      {body}
    </section>
  );
}
