"use client"

import { useState } from "react"
import { toast } from "sonner"

import { D4Callout, type D4CalloutTone } from "@/components/crm/d4/d4-callout"
import { D4CardSkeleton, D4FormSkeleton, D4ListSkeleton } from "@/components/crm/d4/d4-skeleton"
import { D4State, type D4StateKind } from "@/components/crm/d4/d4-state"
import { toastWithUndo } from "@/components/crm/d4/d4-toast"
import { FormDialog, formDialogCancelClass } from "@/components/ui/form-dialog"
import { ButtonGlass } from "@/components/crm/button-glass"

import { Abre, Linha, Sec } from "./shared"

const ESTADOS: { kind: D4StateKind; title: string; text: string }[] = [
  { kind: "empty", title: "Nenhum contato ainda", text: "Adicione o primeiro contato para começar." },
  { kind: "noresults", title: "Nada encontrado", text: "Nenhum resultado para os filtros escolhidos." },
  { kind: "error", title: "Não foi possível carregar", text: "Tente de novo em instantes." },
  { kind: "denied", title: "Você não tem acesso", text: "Peça a quem administra a conta para liberar." },
  { kind: "loading", title: "Carregando contatos", text: "Isso leva só um instante." },
]
const TONS: [D4CalloutTone, string][] = [
  ["info", "Informação"],
  ["success", "Sucesso"],
  ["warning", "Atenção"],
  ["danger", "Perigo"],
  ["ai", "Sugestão da IA"],
]

export function SecEstados() {
  const [janela, setJanela] = useState(false)
  const [filtros, setFiltros] = useState(true)
  return (
    <Sec id="estados" title="Estados e avisos" hint="Vazio, sem resultado, erro, sem permissão, carregando, esqueletos, avisos fixos e avisos temporários.">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {ESTADOS.map((e) => (
          <div key={e.kind} data-variante={`Estado ${e.kind}`} className="rounded-xl border border-border bg-card p-4">
            <D4State
              kind={e.kind}
              title={e.title}
              text={e.text}
              headingLevel={3}
              onClear={e.kind === "noresults" && filtros ? () => setFiltros(false) : undefined}
              clearLabel="Limpar filtros"
            />
          </div>
        ))}
      </div>
      <Linha titulo="Esqueletos">
        <div className="grid w-full grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4"><D4ListSkeleton rows={4} /></div>
          <div className="rounded-xl border border-border bg-card p-4"><D4CardSkeleton cards={2} /></div>
          <div className="rounded-xl border border-border bg-card p-4"><D4FormSkeleton fields={3} /></div>
        </div>
      </Linha>
      <Linha titulo="Aviso fixo (callout) em cada tom">
        <div className="flex w-full flex-col gap-2">
          {TONS.map(([tone, nome]) => (
            <D4Callout
              key={tone}
              tone={tone}
              title={nome}
              actions={<button type="button" className="d4-btn">Ver detalhes</button>}
            >
              Texto de exemplo do aviso no tom {nome.toLowerCase()}.
            </D4Callout>
          ))}
        </div>
      </Linha>
      <Linha titulo="Avisos temporários">
        <Abre nome="Aviso de sucesso" onClick={() => toast.success("Contato salvo.")} />
        <Abre nome="Aviso de erro" onClick={() => toast.error("Não foi possível salvar.")} />
        <Abre nome="Aviso de atenção" onClick={() => toast.warning("O limite do plano está perto.")} />
        <Abre nome="Aviso de informação" onClick={() => toast.info("Sincronização em andamento.")} />
        <Abre nome="Aviso com Desfazer" onClick={() => toastWithUndo({ message: "Negócio arquivado.", onUndo: () => toast.success("Desfeito.") })} />
        <Abre nome="Aviso na frente de uma janela" onClick={() => setJanela(true)} depois="Mostrar aviso" />
      </Linha>
      <FormDialog
        open={janela}
        onOpenChange={setJanela}
        size="sm"
        title="Aviso sobre a janela"
        footer={<ButtonGlass variant="glass" className={formDialogCancelClass} onClick={() => setJanela(false)}>Fechar</ButtonGlass>}
      >
        <button type="button" className="d4-btn" onClick={() => toast.info("Este aviso fica na frente da janela.")}>
          Mostrar aviso
        </button>
      </FormDialog>
    </Sec>
  )
}
