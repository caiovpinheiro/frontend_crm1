"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { IconCheck } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { cn } from "@/lib/utils";

/**
 * Assistente em passos da nova interface (D4): indicador, painéis e rodapé.
 * Controlado: quem usa guarda o passo atual e os dados; aqui só se desenha, se
 * move o foco e se bloqueia o botão. Não busca, não grava, não conhece permissão.
 * CSS em `d4-overlays.css` (seção "Passos"). Mesmo visual do indicador de
 * "Nova automação" (`.d4-au-steps`), então a troca futura é só trocar o JSX.
 *
 * Uso: `D4Steps` no topo do corpo, um `D4StepPanel` por passo (todos montados,
 * só o atual aparece: voltar não perde o que foi digitado) e `D4StepsFooter`
 * no `footer` de FormDialog, Dialog ou D4Panel.
 */

export type D4Step = {
  id: string;
  label: string;
};

type StepState = "done" | "current" | "todo";

function stateOf(index: number, current: number): StepState {
  return index < current ? "done" : index === current ? "current" : "todo";
}

function indexOfStep(steps: readonly D4Step[], id: string): number {
  return steps.findIndex((s) => s.id === id);
}

/** "Passo 2 de 3 · Gatilho": o mesmo texto serve ao celular e ao leitor de tela. */
export function d4StepsSummary(steps: readonly D4Step[], current: string): string {
  const i = indexOfStep(steps, current);
  if (i < 0) return "";
  return `Passo ${i + 1} de ${steps.length} · ${steps[i].label}`;
}

/* ───────── Indicador ───────── */

export type D4StepsProps = {
  steps: readonly D4Step[];
  /** `id` do passo atual. */
  current: string;
  /**
   * Passo feito vira botão e chama isto. Sem a prop, o indicador só informa.
   * Só passos feitos podem ser escolhidos (ir para frente é pelo Continuar,
   * que valida o passo).
   */
  onSelect?: (id: string) => void;
  /** Bloqueia o clique nos passos feitos (ex.: gravando). Fica `aria-disabled`. */
  busy?: boolean;
  "aria-label"?: string;
  className?: string;
};

/**
 * Lista de passos. Feito = marca de visto, atual = número cheio, a fazer = número
 * apagado; além da cor, o leitor de tela ouve "(concluído)" e `aria-current="step"`.
 * No celular (<= 760) mostra só "Passo 2 de 3 · Gatilho" e os números pequenos.
 * Avisa a troca de passo em região `status`.
 */
export function D4Steps({ steps, current, onSelect, busy, className, "aria-label": ariaLabel = "Passos" }: D4StepsProps) {
  const cur = indexOfStep(steps, current);
  const summary = d4StepsSummary(steps, current);

  // Anúncio só depois da primeira troca (na abertura o leitor já lê a janela).
  const [seen, setSeen] = useState(current);
  const [announce, setAnnounce] = useState("");
  if (seen !== current) {
    setSeen(current);
    setAnnounce(summary);
  }

  return (
    <div className={cn("d4-steps", className)} data-d4-part="steps">
      <ol className="d4-steps-list" aria-label={ariaLabel}>
        {steps.map((s, i) => {
          const st = stateOf(i, cur);
          const clickable = st === "done" && !!onSelect;
          const inner = (
            <>
              <span className="d4-steps-n" aria-hidden>
                {st === "done" ? <IconCheck /> : i + 1}
              </span>
              <span className="d4-steps-label">
                {s.label}
                {st === "done" ? <span className="d4-sr"> (concluído)</span> : null}
              </span>
            </>
          );
          return (
            <li key={s.id} data-state={st} aria-current={st === "current" ? "step" : undefined}>
              {clickable ? (
                <button
                  type="button"
                  className="d4-steps-btn"
                  aria-disabled={busy || undefined}
                  onClick={() => {
                    if (!busy) onSelect(s.id);
                  }}
                >
                  {inner}
                </button>
              ) : (
                <span className="d4-steps-btn" data-static="">
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="d4-steps-compact" aria-hidden>
        {summary}
      </p>
      <span className="d4-sr" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

/* ───────── Painel de um passo ───────── */

export type D4StepPanelProps = {
  /** `id` deste passo. */
  step: string;
  /** `id` do passo atual (o mesmo de `D4Steps`). */
  current: string;
  /** Título do passo: recebe o foco quando o passo aparece. */
  title: ReactNode;
  /** Só leitor de tela vê o título (a tela já tem o seu). */
  titleHidden?: boolean;
  children: ReactNode;
  className?: string;
};

/**
 * Conteúdo de um passo. Fica SEMPRE montado: o passo que não é o atual vai com
 * `hidden` e `inert`, então o que foi digitado continua lá ao voltar e o Tab não
 * entra nele. Ao trocar de passo o foco vai ao título (não na primeira exibição).
 */
export function D4StepPanel({ step, current, title, titleHidden, children, className }: D4StepPanelProps) {
  const active = step === current;
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const wasActive = useRef(active);

  useEffect(() => {
    if (active && !wasActive.current) {
      // O painel acabou de perder `hidden` neste mesmo commit: já pode receber foco.
      titleRef.current?.focus();
    }
    wasActive.current = active;
  }, [active]);

  return (
    <section
      className={cn("d4-step-panel", className)}
      data-d4-part="step-panel"
      data-step={step}
      aria-labelledby={titleId}
      hidden={!active}
      inert={!active}
    >
      <h3 id={titleId} ref={titleRef} tabIndex={-1} className={cn("d4-step-title", titleHidden && "d4-sr")}>
        {title}
      </h3>
      {children}
    </section>
  );
}

/* ───────── Rodapé ───────── */

export type D4StepsFooterProps = {
  /** Posição do passo atual (0 = primeiro). */
  index: number;
  /** Quantidade de passos. */
  count: number;
  /** Primeiro passo: Cancelar. */
  onCancel: () => void;
  onBack: () => void;
  /** Passo do meio: Continuar. Sem `form`, é este que o botão chama. */
  onNext?: () => void;
  /** Último passo: Concluir. Sem `form`, é este que o botão chama. */
  onFinish?: () => void;
  /**
   * `id` de um `<form>`: Continuar/Concluir passam a ser `type="submit"` dele
   * (o `onSubmit` da tela decide entre avançar e concluir).
   */
  form?: string;
  /** Gravando: nenhum botão age e o principal mostra `busyLabel`. */
  busy?: boolean;
  /** Passo inválido: bloqueia Continuar/Concluir e mostra o motivo em texto. */
  blockedReason?: string;
  /** Textos (padrão: Cancelar, Voltar, Continuar, Concluir, Salvando…). */
  labels?: Partial<Record<"cancel" | "back" | "next" | "finish" | "busy", string>>;
};

/**
 * Botões do assistente, para o `footer` de FormDialog, Dialog ou D4Panel (são
 * filhos diretos do rodapé: não embrulhe). 1º passo `[Cancelar]`, depois `[Voltar]`,
 * e `[Continuar]` ou, no último, `[Concluir]`. Bloqueio e gravação usam
 * `aria-disabled` (o foco não se perde) e o clique não faz nada.
 */
export function D4StepsFooter({
  index,
  count,
  onCancel,
  onBack,
  onNext,
  onFinish,
  form,
  busy,
  blockedReason,
  labels,
}: D4StepsFooterProps) {
  const reasonId = useId();
  const first = index <= 0;
  const last = index >= count - 1;
  const t = { cancel: "Cancelar", back: "Voltar", next: "Continuar", finish: "Concluir", busy: "Salvando…", ...labels };
  const blocked = !!blockedReason && !busy;
  const primaryOff = busy || blocked;

  const secondary = (e: MouseEvent<HTMLButtonElement>) => {
    if (busy) e.preventDefault();
    else (first ? onCancel : onBack)();
  };

  return (
    <>
      {blocked ? (
        <span id={reasonId} className="d4-steps-reason" data-d4-part="steps-reason">
          {blockedReason}
        </span>
      ) : null}
      <ButtonGlass
        type="button"
        variant="glass"
        data-d4-role="cancel"
        aria-disabled={busy || undefined}
        onClick={secondary}
      >
        {first ? t.cancel : t.back}
      </ButtonGlass>
      <ButtonGlass
        type={form ? "submit" : "button"}
        form={form}
        variant="primary"
        aria-disabled={primaryOff || undefined}
        aria-describedby={blocked ? reasonId : undefined}
        aria-busy={busy || undefined}
        onClick={(e) => {
          if (primaryOff) {
            e.preventDefault();
            return;
          }
          if (!form) (last ? onFinish : onNext)?.();
        }}
      >
        {busy ? t.busy : last ? t.finish : t.next}
      </ButtonGlass>
    </>
  );
}
