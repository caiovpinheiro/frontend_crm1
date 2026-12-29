"use client";

import { IconDownload } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Field, D4Select } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { ReportsD4Tab } from "./reports-d4";

const PICK_PENDING = "Dado pendente: ainda não dá para escolher as tabelas. O arquivo sai com as que estão marcadas.";
const OUT_PENDING = "Dado pendente: esta tabela ainda não entra no arquivo.";
const SEP_PENDING = "Dado pendente: ainda não dá para trocar o separador. O arquivo sai com vírgula.";

/** Tabelas de cada aba; `inFile` = já sai no arquivo de hoje (ver `exportTab` em reports.tsx). */
const SECTIONS: Record<ReportsD4Tab, { name: string; items: { label: string; inFile: boolean }[] }> = {
  vendas: {
    name: "de Vendas",
    items: [
      { label: "Indicadores", inFile: false },
      { label: "Funil de conversão", inFile: true },
      { label: "Receita por mês", inFile: true },
      { label: "Ranking da equipe", inFile: true },
    ],
  },
  atendimento: {
    name: "de Atendimento",
    items: [
      { label: "Indicadores", inFile: false },
      { label: "Tempo de primeira resposta", inFile: false },
      { label: "Volume por canal", inFile: true },
      { label: "Ranking da equipe", inFile: true },
    ],
  },
  financeiro: {
    name: "do Financeiro",
    items: [{ label: "Mensagens por dia e por tipo", inFile: true }],
  },
};

/**
 * Exportar relatório (protótipo d4-m2.js `openExport`). O arquivo é o mesmo de antes: as escolhas
 * do protótipo que o CRM ainda não faz aparecem desligadas, com o selo ao lado do rótulo.
 */
export function ReportsExportDialogD4({
  tab,
  subtitle,
  open,
  onOpenChange,
  onExport,
}: {
  tab: ReportsD4Tab;
  subtitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExport: () => void;
}) {
  const section = SECTIONS[tab];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <div data-d4-part="confirm-stack">
            <span data-d4-part="confirm-ic" data-d4-tone="info" aria-hidden="true">
              <IconDownload size={24} />
            </span>
            <div data-d4-part="confirm-text">
              <DialogTitle>Exportar relatório {section.name}</DialogTitle>
              <DialogDescription>{subtitle}.</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <DialogClose />
        <div className="d4-rp-ex">
          <fieldset>
            <legend>
              O que entra no arquivo <D4PendingBadge title={PICK_PENDING} />
            </legend>
            {section.items.map((item) => (
              <label key={item.label} title={item.inFile ? PICK_PENDING : OUT_PENDING}>
                <input type="checkbox" checked={item.inFile} disabled readOnly />
                <span>
                  {item.label} {item.inFile ? null : <D4PendingBadge title={OUT_PENDING} />}
                </span>
              </label>
            ))}
          </fieldset>
          <div title={SEP_PENDING}>
            <D4Field
              id="d4-rp-ex-sep"
              label={
                <>
                  Separador <D4PendingBadge title={SEP_PENDING} />
                </>
              }
              hint="Um arquivo CSV, com uma tabela por bloco."
            >
              <D4Select id="d4-rp-ex-sep" disabled value="," options={[{ value: ",", label: "Vírgula" }]} />
            </D4Field>
          </div>
        </div>
        <DialogFooter>
          <ButtonGlass type="button" variant="glass" className="d4-btn-p" data-d4-role="cancel" onClick={() => onOpenChange(false)}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            type="button"
            variant="primary"
            className="d4-btn-p"
            onClick={() => {
              onExport();
              onOpenChange(false);
            }}
          >
            <IconDownload size={20} aria-hidden="true" />
            Exportar CSV
          </ButtonGlass>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
