"use client";

/** "Dados do cliente" na nova interface (D4): contato e negócio numa tabela só (protótipo d4-ag.js `SABE.dados`). */
import * as React from "react";
import { IconX } from "@tabler/icons-react";

import { Select, SelectItem, SelectValue } from "@/components/ui/select";

import { SelectContent, SelectNative, SelectTrigger } from "./form";

export const FIELD_PERMISSIONS = [
  { id: "read", label: "Usar", hint: "Usa o dado para entender a situação, sem repetir ao cliente." },
  { id: "cite", label: "Dizer", hint: "Pode dizer o dado ao cliente na conversa." },
  { id: "write", label: "Gravar", hint: "Pode atualizar o dado ao encerrar a conversa." },
] as const;

export type FieldGroup = {
  entity: string;
  /** "Contato" ou "Negócio", antes do nome do campo. */
  prefix: string;
  title: string;
  rows: Array<{ key: string; label: string; example: string; permissions: string[]; mask?: string; warning?: string }>;
  options: Array<{ id: string; name: string }>;
  add: (key: string) => void;
  remove: (key: string) => void;
  toggle: (key: string, permission: string) => void;
  setMask: (key: string, mask: string) => void;
};

export function ContextFieldsD4({ groups, masks }: { groups: FieldGroup[]; masks: Array<{ value: string; label: string }> }) {
  const rows = groups.flatMap((g) => g.rows.map((r) => ({ ...r, group: g, name: `${g.prefix} · ${r.label}` })));
  return (
    <>
      {rows.length === 0 ? (
        <p className="d4-ag-hint">Nenhum campo selecionado.</p>
      ) : (
        <div className="d4-stbl-wrap" tabIndex={0} role="region" aria-label="Permissões por campo">
          <table className="d4-stbl d4-ag-perm">
            <thead>
              <tr>
                <th scope="col">Campo</th>
                {FIELD_PERMISSIONS.map((p) => (
                  <th key={p.id} scope="col" title={p.hint}>
                    {p.label}
                  </th>
                ))}
                <th scope="col" title="Como o valor aparece: inteiro ou mascarado (ex.: 218.xxx.xxx-21).">
                  Mostrar
                </th>
                <th scope="col">
                  <span className="d4-sr">Remover</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.group.entity}:${r.key}`}>
                  <th scope="row">
                    {r.name}
                    <span className="d4-ag-hint">{r.example}</span>
                    {r.warning ? <span className="d4-ag-warn">{r.warning}</span> : null}
                  </th>
                  {FIELD_PERMISSIONS.map((p) => (
                    <td key={p.id} data-label={p.label}>
                      <label className="d4-ag-tick">
                        <input
                          type="checkbox"
                          className="d4-check"
                          checked={r.permissions.includes(p.id)}
                          onChange={() => r.group.toggle(r.key, p.id)}
                          aria-label={`${p.label}: ${r.name}`}
                        />
                      </label>
                    </td>
                  ))}
                  <td data-label="Mostrar">
                    <Select value={r.mask ?? "none"} onValueChange={(v) => r.group.setMask(r.key, v)}>
                      <SelectTrigger aria-label={`Mostrar: ${r.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {masks.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="d4-stbl-act">
                    <button type="button" className="d4-btn" data-variant="icon" aria-label={`Remover ${r.name}`} onClick={() => r.group.remove(r.key)}>
                      <IconX aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="d4-ag-legend">
        {FIELD_PERMISSIONS.map((p) => (
          <li key={p.id}>
            <strong>{p.label}:</strong> {p.hint}
          </li>
        ))}
        <li>
          <strong>Mostrar:</strong> como o valor aparece: inteiro ou mascarado (ex.: 218.xxx.xxx-21). Vale para o que ele diz, a confirmação e as
          mensagens; o modelo só recebe o valor mascarado.
        </li>
      </ul>
      <div className="d4-ag-addf">
        <SelectNative
          value=""
          aria-label="Adicionar campo do cadastro"
          onChange={(e) => {
            const at = e.target.value.indexOf(":");
            if (at > 0) groups.find((g) => g.entity === e.target.value.slice(0, at))?.add(e.target.value.slice(at + 1));
          }}
        >
          <option value="">Adicionar campo do cadastro…</option>
          {groups.map((g) => (
            <optgroup key={g.entity} label={g.title}>
              {g.options.map((o) => (
                <option key={o.id} value={`${g.entity}:${o.id}`}>
                  {o.name}
                </option>
              ))}
            </optgroup>
          ))}
        </SelectNative>
      </div>
    </>
  );
}
