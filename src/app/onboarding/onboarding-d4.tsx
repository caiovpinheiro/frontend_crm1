"use client";

/**
 * Onboarding (/onboarding) na nova interface (D4). Sem par no protótipo: segue a moldura de
 * Configurações (menu de passos ao lado, como `.d4-setnav`, e o conteúdo num cartão D4).
 * Só aparece com sessão (a página redireciona sem ela) e com a preferência D4. Os passos,
 * as chamadas e as confirmações são os da clássica (OnboardingWizard).
 */
import * as React from "react";
import { IconArrowLeft, IconArrowRight, IconCheck, IconFlag, IconLoader2, IconLogout, IconPlayerSkipForward } from "@tabler/icons-react";

import { D4Callout } from "@/components/crm/d4";

export interface OnboardingD4Props {
  title: string;
  steps: { id: number; label: string; icon: React.ComponentType<{ className?: string }> }[];
  step: number;
  saving: boolean;
  error: string | null;
  onSkipAll: () => void;
  onLogout: () => void;
  onBack: () => void;
  onNext: () => void;
  dialog: React.ReactNode;
  children: React.ReactNode;
}

/** Nomes dos passos na nova interface (a lista é a mesma da clássica, que mantém os dela). */
const D4_STEP_LABEL: Record<string, string> = { Branding: "Marca", Pipeline: "Funil", Time: "Equipe" };
const stepLabel = (label: string) => D4_STEP_LABEL[label] ?? label;

export function OnboardingD4(p: OnboardingD4Props) {
  const last = p.step === p.steps.length;
  // No celular a faixa de passos rola de lado: o passo atual fica sempre à vista.
  const stepRef = React.useRef<HTMLLIElement>(null);
  React.useEffect(() => {
    const li = stepRef.current;
    const list = li?.parentElement;
    if (li && list) list.scrollLeft = li.offsetLeft - list.offsetLeft - (list.clientWidth - li.offsetWidth) / 2;
  }, [p.step]);
  const current = p.steps.find((s) => s.id === p.step);
  return (
    <div className="v2-screen d4-set d4-k1-ob grid min-w-0 grid-rows-[minmax(0,1fr)] overflow-hidden p-3 sm:p-4">
      <nav className="d4-setnav d4-k1-ob-nav" aria-label="Passos do onboarding">
        <div className="d4-k1-ob-id">
          <span className="d4-k1-bi-meta">Onboarding</span>
          <strong className="d4-k1-ob-org">{p.title}</strong>
        </div>
        <ol className="d4-setnav-g d4-k1-ob-steps" tabIndex={0} aria-label="Passos do onboarding">
          {p.steps.map((s) => {
            const done = p.step > s.id;
            const on = p.step === s.id;
            return (
              <li key={s.id} ref={on ? stepRef : undefined}>
                <span className="d4-setnav-a d4-k1-ob-step" aria-current={on ? "step" : undefined} data-done={done ? "" : undefined}>
                  <span className="d4-setnav-ic" aria-hidden>
                    {done ? <IconCheck /> : <s.icon />}
                  </span>
                  <span className="d4-setnav-t">
                    <span className="d4-k1-bi-meta">Passo {s.id}</span> {stepLabel(s.label)}
                    {done ? <span className="d4-sr"> (concluído)</span> : null}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
        <div className="d4-k1-ob-foot">
          <button type="button" className="d4-btn" data-variant="ghost" onClick={p.onSkipAll} disabled={p.saving}>
            <IconPlayerSkipForward aria-hidden />
            <span>Pular por enquanto</span>
          </button>
          <button type="button" className="d4-btn" data-variant="ghost" onClick={p.onLogout} disabled={p.saving}>
            <IconLogout aria-hidden />
            <span>Sair da conta</span>
          </button>
          <p className="d4-k1-bi-meta">
            Dúvidas? Fale com a equipe Bwipo em <a href="mailto:suporte@eduit.com.br">suporte@eduit.com.br</a>
          </p>
        </div>
      </nav>
      <main className="d4-tk-page d4-k1-ob-main min-w-0 overflow-auto">
        <header className="d4-k1-ob-head">
          <p className="d4-k1-bi-meta">
            Passo {p.step} de {p.steps.length}
          </p>
          <h1 className="d4-page-title">{current ? stepLabel(current.label) : null}</h1>
          <span className="d4-k1-ob-prog" role="progressbar" aria-label="Progresso do onboarding" aria-valuemin={1} aria-valuemax={p.steps.length} aria-valuenow={p.step}>
            <span style={{ width: `${((p.step - 1) * 100) / (p.steps.length - 1)}%` }} />
          </span>
        </header>
        {p.error ? (
          <D4Callout tone="danger" title="Não foi possível continuar">
            {p.error}
          </D4Callout>
        ) : null}
        <section className="d4-scard d4-k1-ob-card">{p.children}</section>
        <footer className="d4-k1-ob-actions">
          <button type="button" className="d4-btn" data-variant="ghost" onClick={p.onBack} disabled={p.saving || p.step === 1}>
            <IconArrowLeft aria-hidden />
            <span>Voltar</span>
          </button>
          <button type="button" className="d4-btn d4-tk-new" data-d4-cta onClick={p.onNext} disabled={p.saving}>
            {p.saving ? <IconLoader2 className="animate-spin" aria-hidden /> : last ? <IconFlag aria-hidden /> : null}
            <span>{last ? "Concluir onboarding" : "Próximo"}</span>
            {!last && !p.saving ? <IconArrowRight aria-hidden /> : null}
          </button>
        </footer>
      </main>
      {p.dialog}
    </div>
  );
}
