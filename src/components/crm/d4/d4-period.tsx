"use client";

import * as React from "react";
import { IconCalendar, IconCheck } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

import { D4Layer } from "./d4-layer";
import { D4Field, D4Input } from "./d4-field";
import { D4PeriodCalendar } from "./d4-period-calendar";
import {
  D4_PERIOD_PRESET_KEYS,
  D4_PERIOD_PRESET_LABEL,
  type D4PeriodPresetLabels,
  EMPTY_PERIOD,
  detectPreset,
  formatBr,
  inBounds,
  isIso,
  maskBr,
  parseBr,
  pickDay,
  presetFits,
  presetRange,
  summaryText,
  todayIso,
  triggerLabel,
  type D4PeriodPresetKey,
  type D4PeriodValue,
} from "./d4-period-presets";

export { D4_PERIOD_PRESET_KEYS_90 } from "./d4-period-presets";
export type { D4PeriodPresetKey, D4PeriodValue } from "./d4-period-presets";

/** Uma das datas que a tela filtra (ex.: Criação e Fechamento no Funil). */
export interface D4PeriodField {
  id: string;
  label: string;
  value: D4PeriodValue;
}

export interface D4PeriodProps {
  /** Intervalo "aaaa-mm-dd"; lado vazio = sem limite. Ignorado quando há `fields`. */
  value?: D4PeriodValue;
  /**
   * Aplica na hora. `fieldId` só vem quando há `fields`; `preset` só vem quando a
   * escolha foi um atalho (tela que guarda a chave do atalho, não as datas).
   */
  onChange: (value: D4PeriodValue, fieldId?: string, preset?: D4PeriodPresetKey) => void;
  /**
   * Tela que guarda a chave do atalho: qual está marcada (`null` = intervalo
   * escolhido à mão, mesmo que coincida com um atalho). Sem a prop, é deduzido das datas.
   */
  preset?: D4PeriodPresetKey | null;
  /** Valor inicial da tela: "Limpar período" vira "Voltar ao padrão" e o gatilho só acende fora dele. */
  reset?: D4PeriodPresetKey | D4PeriodValue;
  /** O período não pode ficar vazio: apagar um campo devolve a data que estava lá. */
  required?: boolean;
  /** Abrir por fora (ex.: item "Período" de um menu ⋯). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Sem botão: o gatilho vira só uma âncora invisível (use com `open`). */
  anchorOnly?: boolean;
  /** Mais de uma data na tela: um segmentado no topo troca qual está sendo escolhida. */
  fields?: readonly D4PeriodField[];
  /** Atalhos, na ordem. Padrão: Hoje, Ontem, Últimos 7 dias, Últimos 30 dias, Este mês, Mês passado. */
  presets?: readonly D4PeriodPresetKey[];
  /** Limites "aaaa-mm-dd"; dias fora ficam desligados. */
  min?: string;
  max?: string;
  /** Texto do rodapé da tela, ex.: "34 negócios no período". */
  summary?: React.ReactNode;
  /** Nomes de atalho próprios da tela, ex.: "Mês atual" no dashboard. */
  presetLabels?: D4PeriodPresetLabels;
  /** Nome acessível do gatilho, quando não é o `label`, ex.: "Filtrar por período". */
  triggerName?: string;
  /** Texto do gatilho vazio e nome do painel. Padrão: "Período". */
  label?: string;
  /** Só o ícone no gatilho (o rótulo vira nome acessível). */
  iconOnly?: boolean;
  disabled?: boolean;
  className?: string;
  /** Dia de hoje "aaaa-mm-dd" (catálogo e testes). Padrão: o relógio local. */
  today?: string;
}

/**
 * Seletor único de período da nova interface (D4): gatilho em pílula e painel
 * com atalhos, campos De/Até e um mês de calendário. Aplica na hora e não grava
 * nada: quem usa guarda o valor. Datas são texto civil, sem fuso.
 */
export function D4Period({
  value,
  onChange,
  fields,
  presets = D4_PERIOD_PRESET_KEYS,
  presetLabels,
  triggerName,
  min,
  max,
  summary,
  label = "Período",
  iconOnly = false,
  disabled = false,
  className,
  today: todayProp,
  preset,
  reset,
  required = false,
  open: openProp,
  onOpenChange,
  anchorOnly = false,
}: D4PeriodProps) {
  const [innerOpen, setInnerOpen] = React.useState(false);
  const open = openProp ?? innerOpen;
  const setOpen = (next: boolean) => {
    setInnerOpen(next);
    onOpenChange?.(next);
  };
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelId = React.useId();
  // Relido a cada atalho: a tela pode ter ficado aberta na virada do dia.
  const getToday = () => (todayProp && isIso(todayProp) ? todayProp : todayIso());
  const today = getToday();

  const text = (() => {
    if (!fields?.length) {
      const keys = preset === undefined ? presets : preset ? [preset] : [];
      return triggerLabel(value ?? EMPTY_PERIOD, today, keys, label, presetLabels);
    }
    const active = fields.filter((f) => f.value.from || f.value.to);
    if (active.length === 0) return label;
    if (active.length === 1) return `${active[0].label}: ${triggerLabel(active[0].value, today, presets, label, presetLabels)}`;
    return active.length === 2 ? `${active[0].label} e ${active[1].label}` : `${active.length} datas`;
  })();
  const isEmpty = text === label;
  const on = fields?.length
    ? fields.some((f) => f.value.from || f.value.to)
    : reset
      ? !isAtReset(value ?? EMPTY_PERIOD, reset, preset, today)
      : Boolean(value?.from || value?.to);
  const name = isEmpty ? (triggerName ?? label) : `${triggerName ?? label}: ${text}`;

  return (
    <>
      {anchorOnly ? (
        <button ref={triggerRef} type="button" tabIndex={-1} aria-hidden="true" className="d4-period-anchor" />
      ) : (
      <button
        ref={triggerRef}
        type="button"
        className={cn("d4-btn d4-per-trigger", className)}
        data-variant={iconOnly ? "icon" : undefined}
        data-on={on ? "true" : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={name}
        disabled={disabled}
        onClick={() => setOpen(!open)}
      >
        <IconCalendar aria-hidden="true" />
        {iconOnly ? null : <span>{text}</span>}
      </button>
      )}
      <D4Layer
        open={open}
        onClose={() => setOpen(false)}
        anchor={triggerRef}
        align="start"
        // A âncora é invisível: quem abriu recebe o foco por `onOpenChange`.
        restoreFocus={!anchorOnly}
        role="dialog"
        aria-label={label}
        id={panelId}
        className="d4-period-panel"
      >
        <PeriodPanel
          fields={fields}
          value={value}
          onChange={onChange}
          presets={presets}
          presetLabels={presetLabels}
          min={min}
          max={max}
          summary={summary}
          today={today}
          getToday={getToday}
          preset={preset}
          reset={reset}
          required={required}
          close={() => setOpen(false)}
        />
      </D4Layer>
    </>
  );
}

/** Está no valor inicial da tela? Com `preset`, vale a chave guardada; sem ela, as datas. */
function isAtReset(
  value: D4PeriodValue,
  reset: D4PeriodPresetKey | D4PeriodValue,
  preset: D4PeriodPresetKey | null | undefined,
  today: string,
): boolean {
  if (typeof reset === "string" && preset !== undefined) return preset === reset;
  const r = typeof reset === "string" ? presetRange(reset, today) : reset;
  return value.from === r.from && value.to === r.to;
}

function PeriodPanel({
  fields,
  value,
  onChange,
  presets,
  presetLabels,
  min,
  max,
  summary,
  today,
  getToday,
  preset,
  reset,
  required,
  close,
}: Pick<
  D4PeriodProps,
  "fields" | "value" | "onChange" | "min" | "max" | "summary" | "preset" | "reset" | "required"
> & {
  presets: readonly D4PeriodPresetKey[];
  presetLabels?: D4PeriodPresetLabels;
  today: string;
  getToday: () => string;
  close: () => void;
}) {
  const [activeId, setActiveId] = React.useState(fields?.[0]?.id ?? "");
  const field = fields?.find((f) => f.id === activeId) ?? fields?.[0];
  const current = field ? field.value : (value ?? EMPTY_PERIOD);

  return (
    <div className="d4-per" data-d4-part="period">
      {fields && fields.length > 1 ? (
        <div className="d4-seg d4-per-fields" role="group" aria-label="Data que está sendo escolhida">
          {fields.map((f) => {
            const filled = Boolean(f.value.from || f.value.to);
            return (
              <button
                key={f.id}
                type="button"
                className="d4-seg-item"
                aria-pressed={f.id === field?.id}
                onClick={() => setActiveId(f.id)}
              >
                <span>{f.label}</span>
                {filled ? (
                  <>
                    <span className="d4-per-dot" aria-hidden="true" />
                    <span className="d4-sr">(com período)</span>
                  </>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
      <PeriodBody
        key={field?.id ?? "single"}
        current={current}
        fieldLabel={fields && fields.length > 1 ? field?.label : undefined}
        presets={presets}
        presetLabels={presetLabels}
        min={min}
        max={max}
        summary={summary}
        today={today}
        getToday={getToday}
        preset={preset}
        reset={reset}
        required={required}
        apply={(v, key) => onChange(v, field?.id, key)}
        close={close}
      />
    </div>
  );
}

type Side = "from" | "to";

function PeriodBody({
  current,
  fieldLabel,
  presets,
  presetLabels,
  min,
  max,
  summary,
  today,
  getToday,
  preset,
  reset,
  required,
  apply,
  close,
}: Pick<D4PeriodProps, "preset" | "reset" | "required"> & {
  current: D4PeriodValue;
  fieldLabel?: string;
  presets: readonly D4PeriodPresetKey[];
  presetLabels?: D4PeriodPresetLabels;
  min?: string;
  max?: string;
  summary?: React.ReactNode;
  today: string;
  getToday: () => string;
  apply: (value: D4PeriodValue, preset?: D4PeriodPresetKey) => void;
  close: () => void;
}) {
  const [anchor, setAnchor] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<Record<Side, string | null>>({ from: null, to: null });
  const [errors, setErrors] = React.useState<Record<Side, string | null>>({ from: null, to: null });
  const [calendarKey, setCalendarKey] = React.useState(0);
  // O dia que o calendário mostra ao abrir (e ao reabrir após digitar uma data).
  const initialDay = current.from || current.to || today;
  const checked = preset === undefined ? detectPreset(current, today, presets) : preset;
  const empty = !current.from && !current.to;

  const shown = (side: Side): string => {
    if (draft[side] !== null) return draft[side] as string;
    if (anchor) return side === "from" ? formatBr(anchor) : "";
    return formatBr(current[side]);
  };

  const rangeText = (): string => {
    if (min && max) return `Escolha uma data entre ${formatBr(min)} e ${formatBr(max)}.`;
    if (min) return `Escolha uma data a partir de ${formatBr(min)}.`;
    if (max) return `Escolha uma data até ${formatBr(max)}.`;
    return "";
  };

  const commit = (side: Side) => {
    const raw = draft[side];
    if (raw === null) return;
    const fail = (message: string) => setErrors((e) => ({ ...e, [side]: message }));
    const other = side === "from" ? current.to : current.from;
    if (raw.trim() === "") {
      setDraft((d) => ({ ...d, [side]: null }));
      setErrors((e) => ({ ...e, [side]: null }));
      setAnchor(null);
      if (!required && current[side]) apply(side === "from" ? { from: "", to: current.to } : { from: current.from, to: "" });
      return;
    }
    const iso = parseBr(raw);
    if (!iso) return fail("Digite a data no formato dia/mês/ano, por exemplo 19/12/2026.");
    if (!inBounds(iso, min, max)) return fail(rangeText());
    if (other && (side === "from" ? iso > other : iso < other)) {
      return fail(
        side === "from"
          ? `A data inicial precisa ser igual ou anterior a ${formatBr(other)}.`
          : `A data final precisa ser igual ou posterior a ${formatBr(other)}.`,
      );
    }
    setDraft((d) => ({ ...d, [side]: null }));
    setErrors((e) => ({ ...e, [side]: null }));
    setAnchor(null);
    setCalendarKey((k) => k + 1);
    if (iso === current[side]) return;
    apply(side === "from" ? { from: iso, to: current.to } : { from: current.from, to: iso });
  };

  const input = (side: Side, text: string) => (
    <D4Field label={text} error={errors[side]} className="d4-per-field">
      <D4Input
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        maxLength={10}
        value={shown(side)}
        onChange={(e) => {
          setDraft((d) => ({ ...d, [side]: maskBr(e.target.value) }));
          setErrors((er) => ({ ...er, [side]: null }));
        }}
        onBlur={() => commit(side)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          commit(side);
        }}
      />
    </D4Field>
  );

  return (
    <>
      <div className="d4-per-body">
        <PresetList
          presets={presets}
          presetLabels={presetLabels}
          checked={checked}
          label={fieldLabel ? `Atalhos de ${fieldLabel.toLowerCase()}` : "Atalhos de período"}
          fits={(k) => presetFits(k, today, min, max)}
          onSelect={(k) => {
            apply(presetRange(k, getToday()), k);
            close();
          }}
        />
        <div className="d4-per-main">
          <div className="d4-per-inputs">
            {input("from", "De")}
            {input("to", "Até")}
          </div>
          <D4PeriodCalendar
            key={calendarKey}
            initialDay={initialDay}
            from={current.from}
            to={current.to}
            anchor={anchor}
            today={today}
            min={min}
            max={max}
            onPick={(iso) => {
              const next = pickDay(anchor, iso);
              setAnchor(next.anchor);
              setDraft({ from: null, to: null });
              setErrors({ from: null, to: null });
              if (next.value) apply(next.value);
            }}
          />
        </div>
      </div>
      <div className="d4-per-foot">
        <div className="d4-per-sum" role="status">
          <span>{fieldLabel ? `${fieldLabel}: ` : ""}{summaryText(current, today, anchor)}</span>
          {summary ? <span className="d4-per-extra">{summary}</span> : null}
        </div>
        <button
          type="button"
          className="d4-btn"
          data-variant="ghost"
          disabled={!anchor && (reset ? isAtReset(current, reset, preset, today) : empty)}
          onClick={() => {
            setAnchor(null);
            if (typeof reset === "string") apply(presetRange(reset, getToday()), reset);
            else apply(reset ?? EMPTY_PERIOD);
            close();
          }}
        >
          {reset ? "Voltar ao padrão" : "Limpar período"}
        </button>
      </div>
    </>
  );
}

function PresetList({
  presets,
  presetLabels,
  checked,
  label,
  fits,
  onSelect,
}: {
  presets: readonly D4PeriodPresetKey[];
  presetLabels?: D4PeriodPresetLabels;
  checked: D4PeriodPresetKey | null;
  label: string;
  fits: (key: D4PeriodPresetKey) => boolean;
  onSelect: (key: D4PeriodPresetKey) => void;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const enabled = presets.filter(fits);
  // Uma parada de Tab só: o atalho marcado, ou o primeiro disponível.
  const stop = checked && enabled.includes(checked) ? checked : enabled[0];

  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"];
    if (!keys.includes(e.key)) return;
    const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled)') ?? [])];
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    let to = at;
    if (e.key === "Home") to = 0;
    else if (e.key === "End") to = items.length - 1;
    else to = (at + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
    e.preventDefault();
    items[to]?.focus();
  };

  return (
    <div ref={ref} className="d4-per-presets" role="radiogroup" aria-label={label} onKeyDown={move}>
      {presets.map((key) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={checked === key}
          className="d4-per-preset"
          tabIndex={key === stop ? 0 : -1}
          disabled={!fits(key)}
          onClick={() => onSelect(key)}
        >
          <span>{presetLabels?.[key] ?? D4_PERIOD_PRESET_LABEL[key]}</span>
          <IconCheck aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
