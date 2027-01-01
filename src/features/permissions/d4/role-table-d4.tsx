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
  IconRobot,
  IconSend,
  IconX,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { D4Select } from "@/components/crm/d4/d4-select";

import {
  CELL_IDS,
  CELL_LABEL,
  MODULES,
  cellChanges,
  cellKey,
  hasKey,
  rowChanges,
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
};

const SCOPE_OPTIONS = [
  { value: "own", label: "Só os seus" },
  { value: "all", label: "Tudo" },
];

/** Editor em tabela (protótipo d4-s1.js `matrix`): Módulo × Ver, Criar, Editar, Excluir, Exportar, Alcance. Só módulos e ações que o CRM controla. */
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
  const rows = MODULES.map((m) => ({
    m,
    keys: CELL_IDS.map((c) => cellKey(m, c, catalogKeys)).filter((k): k is string => !!k),
  })).filter((r) => r.keys.length > 0);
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
            <th scope="col">Alcance</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ m, keys }) => {
            const Icon = MODULE_ICON[m.id]!;
            const full = keys.every((k) => hasKey(permissions, k));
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
                      <span className="d4-pm-name">{m.name}</span>
                      <span className="d4-meta">{m.desc}</span>
                    </span>
                    {locked ? null : (
                      <button
                        type="button"
                        className="d4-btn d4-pm-all"
                        data-variant="ghost"
                        disabled={disabled}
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
                  const key = cellKey(m, c, catalogKeys);
                  if (!key)
                    return (
                      <td key={c} className="d4-pm-c d4-pm-na">
                        <span className="d4-pm-nx">
                          <span aria-hidden>—</span>
                          <span className="d4-sr">Não se aplica</span>
                        </span>
                      </td>
                    );
                  return (
                    <td key={c} className="d4-pm-c">
                      <label className="d4-pm-nx">
                        <input
                          type="checkbox"
                          className="d4-check"
                          checked={locked || hasKey(permissions, key)}
                          disabled={disabled || locked}
                          aria-label={`${CELL_LABEL[c]} em ${m.name}`}
                          onChange={(e) => onSet(cellChanges(m, c, e.target.checked, catalogKeys))}
                        />
                        <span className="d4-pm-nxl" aria-hidden>
                          {CELL_LABEL[c]}
                        </span>
                      </label>
                    </td>
                  );
                })}
                {m.scope ? (
                  <td className="d4-pm-scope">
                    <span className="d4-pm-scopel">Alcance</span>
                    <D4Select
                      aria-label={`Alcance de ${m.name}`}
                      options={SCOPE_OPTIONS}
                      placeholder="—"
                      value={locked ? "all" : reachAll !== null ? (reachAll ? "all" : "own") : null}
                      disabled={disabled || locked || reachAll === null || !sees}
                      onValueChange={(v) => onReach(v === "all")}
                    />
                  </td>
                ) : (
                  <td className="d4-pm-na">
                    <span aria-hidden>—</span>
                    <span className="d4-sr">Não se aplica</span>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
