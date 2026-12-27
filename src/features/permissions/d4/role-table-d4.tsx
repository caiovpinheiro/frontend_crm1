"use client";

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

import {
  CELL_IDS,
  CELL_LABEL,
  MODULES,
  cellKey,
  hasKey,
  pendingCells,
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

const SCOPE_PENDING = pendingTitle(
  "o alcance por módulo só existe para Inbox e Negócios, e vale para os dois juntos. “Da equipe” ainda não existe.",
);

const SCOPE_OPTIONS = [
  { value: "own", label: "Só os seus" },
  { value: "team", label: "Da equipe", description: "Ainda não disponível", disabled: true },
  { value: "all", label: "Tudo" },
];

function modulePending(m: ModuleDef, catalog: ReadonlySet<string>): string | null {
  const cells = pendingCells(m, catalog);
  if (!cells.length) return null;
  if (m.id === "config" || m.id === "faturamento")
    return pendingTitle(`o acesso a ${m.name} ainda não pode ser mudado por papel.`);
  const names = cells.map((c) => CELL_LABEL[c].toLowerCase());
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}` : names[0];
  return pendingTitle(`${list} em ${m.name} ainda não ${names.length > 1 ? "são permissões separadas" : "é uma permissão separada"}.`);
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
            <th scope="col">
              <span className="d4-pm-lbl">
                Alcance
                <span className="d4-cj-pend" title={SCOPE_PENDING}>
                  Dado pendente
                </span>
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
            const viewKey = m.cells.v;
            const sees = !!viewKey && hasKey(permissions, viewKey);
            return (
              <tr key={m.id}>
                <th scope="row">
                  <span className="d4-pm-mod">
                    <span className="d4-pm-tile" aria-hidden>
                      <Icon />
                    </span>
                    <span className="d4-pm-modt">
                      <span className="d4-pm-lbl">
                        <span className="d4-pm-name">{m.name}</span>
                        {pend ? (
                          <span className="d4-cj-pend" title={pend}>
                            Dado pendente
                          </span>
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
                        title={keys.length ? undefined : (pend ?? undefined)}
                        aria-label={full ? `Limpar ${m.name}` : `Marcar tudo em ${m.name}`}
                        onClick={() => onSet(Object.fromEntries(keys.map((k) => [k, !full])))}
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
                      <label className="d4-pm-nx" title={key ? undefined : (pend ?? undefined)}>
                        <input
                          type="checkbox"
                          className="d4-check"
                          checked={locked || (!!raw && hasKey(permissions, raw))}
                          disabled={disabled || locked || !key}
                          aria-label={`${CELL_LABEL[c]} em ${m.name}`}
                          onChange={(e) => key && onSet({ [key]: e.target.checked })}
                        />
                        <span className="d4-pm-nxl" aria-hidden>
                          {CELL_LABEL[c]}
                        </span>
                      </label>
                    </td>
                  );
                })}
                <td className="d4-pm-scope">
                  <span className="d4-pm-scopel">
                    Alcance
                    {m.scope ? null : (
                      <span className="d4-cj-pend" title={SCOPE_PENDING}>
                        Dado pendente
                      </span>
                    )}
                  </span>
                  <D4Select
                    aria-label={`Alcance de ${m.name}`}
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
