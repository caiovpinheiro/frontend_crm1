"use client";

import { IconDownload, IconUpload, IconX } from "@tabler/icons-react";

import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ExportPanel,
  ImportPanel,
  type ExportScope,
} from "@/features/pipeline-v2/import-export";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

interface ImportExportModalProps {
  activeTab: "import" | "export";
  onClose: () => void;
  bump: () => void;
  /** Funil + filtros ativos: habilita "exportar só a base filtrada". */
  exportScope?: ExportScope;
}

const IMPORT_DESC =
  "CSV de negócios — contatos são criados automaticamente quando nome + email/telefone são informados";

export function ImportExportModal(props: ImportExportModalProps) {
  const d4 = useUiD4Active();
  return d4 ? <ImportExportModalD4 {...props} /> : <ImportExportModalClassic {...props} />;
}

/** D4: janela da base (Dialog), com o mesmo conteúdo. */
function ImportExportModalD4({ activeTab, onClose, bump, exportScope }: ImportExportModalProps) {
  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent size="lg" panelClassName="max-w-[680px]">
        <DialogHeader>
          <DialogTitle>{activeTab === "import" ? "Importar negócios" : "Exportar dados"}</DialogTitle>
          <DialogDescription>{activeTab === "import" ? IMPORT_DESC : "Baixar base em CSV"}</DialogDescription>
        </DialogHeader>
        <DialogClose />
        {activeTab === "import"
          ? <ImportPanel fixedEntity="deals" onDone={() => { bump(); onClose(); }} />
          : <ExportPanel scope={exportScope} />}
      </DialogContent>
    </Dialog>
  );
}

function ImportExportModalClassic({ activeTab, onClose, bump, exportScope }: ImportExportModalProps) {
  return (
    <div
      className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/25 px-4 py-4 backdrop-blur-[2px] sm:px-6 sm:py-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[1320px] max-h-[92vh] overflow-y-auto rounded-2xl border border-[var(--glass-border)] bg-[var(--dropdown-solid-bg)] shadow-[0_24px_60px_rgba(15,23,42,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--glass-border)] bg-[var(--dropdown-solid-bg)]/95 px-6 py-5 backdrop-blur-sm sm:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--brand-primary)]/10">
              {activeTab === "import"
                ? <IconUpload size={20} className="text-[var(--brand-primary)]" />
                : <IconDownload size={20} className="text-[var(--brand-primary)]" />
              }
            </div>
            <div>
              <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
                {activeTab === "import" ? "Importar negócios" : "Exportar dados"}
              </h2>
              <p className="mt-0.5 font-body text-[13px] text-[var(--text-muted)]">
                {activeTab === "import"
                  ? "CSV de negócios — contatos são criados automaticamente quando nome + email/telefone são informados"
                  : "Baixar base em CSV"}
              </p>
            </div>
          </div>
          <TooltipGlass label="Fechar" side="left">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)]"
            >
              <IconX size={17} />
            </button>
          </TooltipGlass>
        </div>

        {/* Conteúdo */}
        <div className="p-6 sm:p-8">
          {activeTab === "import"
            ? <ImportPanel fixedEntity="deals" onDone={() => { bump(); onClose(); }} />
            : <ExportPanel scope={exportScope} />
          }
        </div>
      </div>
    </div>
  );
}
