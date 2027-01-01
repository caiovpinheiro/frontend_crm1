"use client";

/**
 * App Mobile na nova interface. O protótipo não tem esta tela: segue a lista
 * ordenável de Campos personalizados (d4-s2.js `fieldsHtml`) e a barra
 * "Alterações não salvas". Só apresentação; o estado fica em
 * mobile-layout.tsx.
 */
import * as React from "react";
import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconDeviceMobile,
  IconLayoutGrid,
  IconLayoutNavbar,
  IconLock,
  IconPlus,
  IconRotate2,
  IconTrash,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { MobileModuleIcon } from "@/components/layout/mobile-module-icon";
import { D4SaveBar, D4Badge, D4SettingsCard, D4State, D4Switch } from "@/components/crm/d4";
import { BOTTOM_NAV_MAX, MOBILE_MODULES, type MobileModuleId } from "@/lib/mobile-layout";

type ModuleState = { id: MobileModuleId; enabled: boolean; inBottomNav: boolean };

const moduleOf = (id: MobileModuleId) => MOBILE_MODULES.find((m) => m.id === id)!;

export function MobileLayoutD4({
  status,
  retrying,
  onRetry,
  draft,
  nav,
  dirty,
  saved,
  saving,
  saveError,
  onReset,
  onMove,
  onToggleEnabled,
  onToggleNav,
  onDiscard,
  onSave,
  preview,
}: {
  /** Só "ready" (layout salvo na tela) deixa editar e salvar. */
  status: "loading" | "error" | "ready";
  retrying: boolean;
  onRetry: () => void;
  draft: ModuleState[];
  nav: ModuleState[];
  dirty: boolean;
  saved: boolean;
  saving: boolean;
  saveError: string | null;
  onReset: () => void;
  onMove: (id: MobileModuleId, dir: -1 | 1) => void;
  onToggleEnabled: (id: MobileModuleId) => void;
  onToggleNav: (id: MobileModuleId) => void;
  onDiscard: () => void;
  onSave: () => void;
  preview: React.ReactNode;
}) {
  const count = nav.length;
  if (status !== "ready") {
    return (
      <div className="d4-s1-stack">
        <D4SettingsCard icon={IconLayoutNavbar} title="Barra inferior do app">
          {status === "loading" ? (
            <D4State kind="loading" title="Carregando o layout salvo…" headingLevel={3} />
          ) : (
            <D4State
              kind="error"
              title="Não foi possível carregar o layout salvo"
              text="Para não apagar o que já estava configurado, só dá para salvar depois que ele carregar. Verifique a conexão e tente de novo."
              headingLevel={3}
              actions={
                <button type="button" className="d4-btn d4-btn-primary d4-s1-retry" onClick={onRetry} disabled={retrying}>
                  Tentar de novo
                </button>
              }
            />
          )}
        </D4SettingsCard>
      </div>
    );
  }
  return (
    <>
    <div className="d4-s1-mob">
      <div className="d4-s1-stack">
        <D4SettingsCard
          icon={IconLayoutNavbar}
          title="Barra inferior do app"
          meta={`${count.toLocaleString("pt-BR")} ${count === 1 ? "módulo" : "módulos"} na barra · role horizontalmente se não couberem todos na tela`}
          actions={
            <button type="button" className="d4-btn d4-s1-hbtn" onClick={onReset}>
              <IconRotate2 aria-hidden />
              <span>Restaurar padrão</span>
            </button>
          }
        >
          {count === 0 ? (
            <D4State icon={IconLayoutNavbar} title="Nenhum módulo na barra" headingLevel={3} />
          ) : (
            <ol className="d4-sfields">
              {nav.map((d, idx) => {
                const desc = moduleOf(d.id);
                return (
                  <li key={d.id} className="d4-sfield d4-s1-mod">
                    <span className="d4-scard-ic" aria-hidden>
                      <MobileModuleIcon name={desc.iconName} />
                    </span>
                    <div className="d4-sfield-t">
                      <span className="d4-s1-row-title">{desc.label}</span>
                      <span className="d4-meta">{desc.description}</span>
                    </div>
                    <div className="d4-stbl-act">
                      <D4Tip label={`Mover ${desc.label} para cima`}>
                        <button type="button" className="d4-btn" data-variant="icon" disabled={idx === 0} aria-label={`Mover ${desc.label} para cima`} onClick={() => onMove(d.id, -1)}>
                          <IconChevronUp aria-hidden />
                        </button>
                      </D4Tip>
                      <D4Tip label={`Mover ${desc.label} para baixo`}>
                        <button type="button" className="d4-btn" data-variant="icon" disabled={idx === count - 1} aria-label={`Mover ${desc.label} para baixo`} onClick={() => onMove(d.id, 1)}>
                          <IconChevronDown aria-hidden />
                        </button>
                      </D4Tip>
                      {desc.required ? (
                        <span className="d4-s1-lock" role="img" aria-label="Fixo no app" title="Inbox é fixo no app — não pode ser removido.">
                          <IconLock aria-hidden />
                        </span>
                      ) : (
                        <D4Tip>
                          <button type="button" className="d4-btn" data-variant="icon" aria-label={`Remover ${desc.label} da barra inferior`} title="Tirar da barra" onClick={() => onToggleNav(d.id)}>
                            <IconTrash aria-hidden />
                          </button>
                        </D4Tip>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </D4SettingsCard>

        <D4SettingsCard
          icon={IconLayoutGrid}
          title="Todos os módulos"
          meta="Habilite ou esconda módulos do app. Itens habilitados que não estão na barra ficam no menu “Mais”."
        >
          <ul className="d4-sfields">
            {draft.map((d) => {
              const desc = moduleOf(d.id);
              const canPromote = d.enabled && !d.inBottomNav && count < BOTTOM_NAV_MAX;
              return (
                <li key={d.id} className="d4-sfield d4-s1-mod" data-d4-off={!d.enabled || undefined}>
                  <span className="d4-scard-ic" aria-hidden>
                    <MobileModuleIcon name={desc.iconName} />
                  </span>
                  <div className="d4-sfield-t">
                    <span className="d4-s1-row-title">{desc.label}</span>
                    <span className="d4-meta">{desc.description}</span>
                  </div>
                  <div className="d4-stbl-act">
                    {d.enabled && !d.inBottomNav ? (
                      <button
                        type="button"
                        className="d4-btn"
                        disabled={!canPromote}
                        title={canPromote ? undefined : "Limite de módulos do catálogo atingido"}
                        onClick={() => onToggleNav(d.id)}
                      >
                        <IconPlus aria-hidden />
                        <span>Pôr na barra</span>
                        <span className="d4-sr"> ({desc.label})</span>
                      </button>
                    ) : null}
                    {desc.required ? (
                      <D4Badge>Fixo</D4Badge>
                    ) : (
                      <D4Switch checked={d.enabled} onCheckedChange={() => onToggleEnabled(d.id)} aria-label={`Mostrar ${desc.label} no app`} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </D4SettingsCard>

        {saved ? (
          <p className="d4-s1-saved" role="status">
            <IconCheck aria-hidden />
            Salvo
          </p>
        ) : null}
      </div>

      <div className="d4-s1-prev">
        <D4SettingsCard icon={IconDeviceMobile} title="Pré-visualização" meta="Ao vivo">
          {preview}
        </D4SettingsCard>
      </div>
    </div>
    {/* no fim da página: o espaço da barra deixa rolar até o último item */}
    {dirty && !saved ? <D4SaveBar saving={saving} error={saveError} onSave={onSave} onDiscard={onDiscard} /> : null}
    </>
  );
}
