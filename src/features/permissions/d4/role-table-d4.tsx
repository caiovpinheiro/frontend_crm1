"use client";

import { useId } from "react";
import {
  IconAddressBook,
  IconBolt,
  IconBuilding,
  IconChartBar,
  IconChecks,
  IconLayoutKanban,
  IconListCheck,
  IconMessageCircle,
  IconReceipt,
  IconRobot,
  IconSend,
  IconSettings,
  IconX,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { D4Select } from "@/components/crm/d4/d4-select";

import { PendingBadgeD4 } from "./pending-badge-d4";
import {
  CELL_IDS,
  CELL_LABEL,
  MODULES,
  cellChanges,
  cellKey,
  hasKey,
  pendingCells,
  rowChanges,
  type ModuleDef,
} from "./role-draft";

const MODULE_ICON: Record<string, TablerIcon> = {
  inbox: IconMessageCircle,
  contatos: IconAddressBook,
  empresas: IconBuilding,
  negocios: IconLayoutKanban,
  tarefas: IconListCheck,
  automacoes: IconBolt,
  campanhas: IconSend,
  relatorios: IconChartBar,
  agentes: IconRobot,
  config: IconSettings,
  faturamento: IconReceipt,
};

const SCOPE_PENDING =
  "O alcance por módulo só existe para Inbox e Negócios, e vale para os dois juntos. “Da equipe” ainda não existe.";

const SCOPE_OPTIONS = [
  { value: "own", label: "Só os seus" },
  { value: "team", label: "Da equipe", description: "Ainda não disponível", disabled: true },
  { value: "all", label: "Tudo" },
];

/** O que falta neste módulo, em uma frase. `null` = nada falta. */
function modulePending(m: ModuleDef, catalog: ReadonlySet<string>): string | null {
  if (m.id === "config" || m.id === "faturamento") return `O acesso a ${m.name} ainda não pode ser mudado por papel.`;
  const names = pendingCells(m, catalog).map((c) => CELL_LABEL[c]);
  if (!m.scope) names.push("Alcance");
  if (!names.length) return null;
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]} ainda não existem para ${m.name}.`
    : `${names[0]} ainda não existe para ${m.name}.`;
}

/** Editor em tabela (protótipo d4-s1.js `matrix`): Módulo × Ver, Criar, Editar, Excluir, Exportar, Alcance. */
export function RoleTableD4({
  roleName,
  permissions,
  catalogKeys,
  reachAll,
  disabled,
  locked,
  onSet,
  onReach,
}: {
  roleName: string;
  permissions: readonly string[];
  catalogKeys: ReadonlySet<string>;
  /** `null` = alcance ainda não carregou. */
  reachAll: boolean | null;
  /** Gravando. */
  disabled: boolean;
  /** Administrador: tudo marcado e nada muda. */
  locked: boolean;
  onSet: (changes: Record<string, boolean>) => void;
  onReach: (all: boolean) => void;
}) {
  const uid = useId();
  return (
    <div className="d4-pm-wrap">
      <table className="d4-pm-mx">
        <caption className="d4-sr">Permissões do papel {roleName} por módulo</caption>
        <thead>
          <tr>
            <th scope="col">Módulo</th>
            {CELL_IDS.map((c) => (
              <th key={c} scope="col" className="d4-pm-c">
                {CELL_LABEL[c]}
              </th>
            ))}
            <th scope="col" abbr="Alcance">
              <span className="d4-pm-lbl">
                Alcance
                <PendingBadgeD4 why={SCOPE_PENDING} />
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {MODULES.map((m) => {
            const Icon = MODULE_ICON[m.id] ?? IconSettings;
            const keys = CELL_IDS.map((c) => cellKey(m, c, catalogKeys)).filter((k): k is string => !!k);
            const full = keys.length > 0 && keys.every((k) => hasKey(permissions, k));
            const pend = modulePending(m, catalogKeys);
            const whyId = `${uid}-${m.id}`;
            const viewKey = m.cells.v;
            const sees = !!viewKey && hasKey(permissions, viewKey);
            return (
              <tr key={m.id}>
                <th scope="row" abbr={m.name}>
                  <span className="d4-pm-mod">
                    <span className="d4-pm-tile" aria-hidden>
                      <Icon />
                    </span>
                    <span className="d4-pm-modt">
                      <span className="d4-pm-lbl">
                        <span className="d4-pm-name">{m.name}</span>
                        {pend ? (
                          // Falta só o alcance: no computador o selo já está no cabeçalho da coluna.
                          <PendingBadgeD4 why={pend} id={whyId} mobileOnly={!pendingCells(m, catalogKeys).length} />
                        ) : null}
                      </span>
                      <span className="d4-meta">{m.desc}</span>
                    </span>
                    {locked ? null : (
                      <button
                        type="button"
                        className="d4-btn d4-pm-all"
                        data-variant="ghost"
                        disabled={disabled || !keys.length}
                        title={keys.length || !pend ? undefined : pendingTitle(pend)}
                        aria-describedby={keys.length || !pend ? undefined : whyId}
                        aria-label={full ? `Limpar ${m.name}` : `Marcar tudo em ${m.name}`}
                        onClick={() => onSet(rowChanges(m, !full, catalogKeys))}
                      >
                        {full ? <IconX aria-hidden /> : <IconChecks aria-hidden />}
                        {full ? "Limpar" : "Tudo"}
                      </button>
                    )}
                  </span>
                </th>
                {CELL_IDS.map((c) => {
                  if (!(c in m.cells))
                    return (
                      <td key={c} className="d4-pm-c d4-pm-na">
                        <span className="d4-pm-nx">
                          <span aria-hidden>—</span>
                          <span className="d4-sr">Não se aplica</span>
                        </span>
                      </td>
                    );
                  const key = cellKey(m, c, catalogKeys);
                  const raw = m.cells[c];
                  return (
                    <td key={c} className="d4-pm-c">
                      <label className="d4-pm-nx" title={key || !pend ? undefined : pendingTitle(pend)}>
                        <input
                          type="checkbox"
                          className="d4-check"
                          checked={locked || (!!raw && hasKey(permissions, raw))}
                          disabled={disabled || locked || !key}
                          aria-label={`${CELL_LABEL[c]} em ${m.name}`}
                          aria-describedby={key || !pend ? undefined : whyId}
                          onChange={(e) => key && onSet(cellChanges(m, c, e.target.checked, catalogKeys))}
                        />
                        <span className="d4-pm-nxl" aria-hidden>
                          {CELL_LABEL[c]}
                        </span>
                      </label>
                    </td>
                  );
                })}
                <td className="d4-pm-scope">
                  <span className="d4-pm-scopel">Alcance</span>
                  <D4Select
                    aria-label={`Alcance de ${m.name}`}
                    aria-describedby={m.scope || !pend ? undefined : whyId}
                    options={SCOPE_OPTIONS}
                    placeholder="—"
                    value={locked ? "all" : m.scope && reachAll !== null ? (reachAll ? "all" : "own") : null}
                    disabled={disabled || locked || !m.scope || reachAll === null || !sees}
                    onValueChange={(v) => {
                      if (v !== "team") onReach(v === "all");
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
