"use client"

import { useEffect, useState } from "react"
import { IconUserPlus } from "@tabler/icons-react"

import { ButtonGlass } from "@/components/crm/button-glass"
import { D4Field, D4Input, D4Textarea } from "@/components/crm/d4/d4-field"
import {
  FormDialog,
  FormDialogIcon,
  formDialogCancelClass,
  formDialogPrimaryClass,
} from "@/components/ui/form-dialog"

import { Abre, LOREM, Linha, Sec } from "./shared"

const TAMANHOS = [
  ["sm", "Pequena 440"],
  ["md", "Média 560"],
  ["lg", "Grande 780"],
  ["xl", "Larga 920"],
  ["2xl", "Extra larga 1140"],
] as const

type Caso = "tamanho" | "resumo" | "dirty" | "busy" | "empilhada" | "longo"

function Formulario({ extra }: { extra?: React.ReactNode }) {
  return (
    <>
      <D4Field label="Nome" required hint="Como aparece nas listas.">
        <D4Input defaultValue="Maria Souza" autoComplete="off" />
      </D4Field>
      <D4Field label="Observação" optional>
        <D4Textarea defaultValue="Cliente indicado pelo parceiro." />
      </D4Field>
      {extra}
    </>
  )
}

function Rodape({ onClose, resumo, busy }: { onClose: () => void; resumo?: string; busy?: boolean }) {
  return (
    <>
      {resumo ? <span className="me-auto text-sm text-muted-foreground">{resumo}</span> : null}
      <ButtonGlass variant="glass" className={formDialogCancelClass} onClick={onClose} disabled={busy}>
        Cancelar
      </ButtonGlass>
      <ButtonGlass variant="primary" className={formDialogPrimaryClass} onClick={onClose} disabled={busy}>
        {busy ? "Salvando…" : "Salvar"}
      </ButtonGlass>
    </>
  )
}

export function SecJanela() {
  const [caso, setCaso] = useState<Caso | null>(null)
  const [tam, setTam] = useState<(typeof TAMANHOS)[number][0]>("md")
  const [segunda, setSegunda] = useState(false)
  const [busy, setBusy] = useState(false)
  const fechar = () => {
    setCaso(null)
    setSegunda(false)
  }
  const abrir = (c: Caso, t: (typeof TAMANHOS)[number][0] = "md") => {
    setTam(t)
    setCaso(c)
    setBusy(c === "busy")
  }

  useEffect(() => {
    if (!busy) return
    const id = window.setTimeout(() => setBusy(false), 4000)
    return () => window.clearTimeout(id)
  }, [busy])

  return (
    <Sec id="janela" title="Janela" hint="Cinco tamanhos, rodapé com resumo, alterações não salvas, gravando, duas empilhadas e corpo longo.">
      <Linha titulo="Tamanhos (com formulário)">
        {TAMANHOS.map(([t, nome]) => (
          <Abre key={t} nome={nome} onClick={() => abrir("tamanho", t)} />
        ))}
      </Linha>
      <Linha titulo="Comportamentos">
        <Abre nome="Rodapé com resumo" onClick={() => abrir("resumo")} />
        <Abre nome="Com alteração não salva" onClick={() => abrir("dirty")} />
        <Abre nome="Gravando (não fecha)" onClick={() => abrir("busy")} />
        <Abre nome="Duas empilhadas" onClick={() => abrir("empilhada")} />
        <Abre nome="Corpo longo" onClick={() => abrir("longo")} />
      </Linha>
      <FormDialog
        open={caso !== null}
        onOpenChange={(o) => {
          if (!o) fechar()
        }}
        size={tam}
        title={caso === "longo" ? "Termos de uso" : "Novo contato"}
        description={caso === "longo" ? "Role para ler tudo." : "Cadastre um contato de exemplo."}
        icon={
          <FormDialogIcon>
            <IconUserPlus className="size-4" aria-hidden />
          </FormDialogIcon>
        }
        dirty={caso === "dirty"}
        busy={busy}
        footer={
          <Rodape
            onClose={fechar}
            busy={busy}
            resumo={caso === "resumo" ? "3 campos preenchidos · rascunho" : undefined}
          />
        }
      >
        {caso === "longo" ? (
          Array.from({ length: 24 }, (_, i) => (
            <p key={i} className="text-sm">
              {i + 1}. {LOREM}
            </p>
          ))
        ) : (
          <Formulario
            extra={
              caso === "empilhada" ? (
                <button type="button" className="d4-btn" onClick={() => setSegunda(true)}>
                  Abrir a segunda janela
                </button>
              ) : null
            }
          />
        )}
      </FormDialog>
      <FormDialog
        open={segunda}
        onOpenChange={setSegunda}
        size="sm"
        title="Segunda janela"
        description="Fica na frente da primeira."
        footer={<Rodape onClose={() => setSegunda(false)} />}
      >
        <p className="text-sm">{LOREM}</p>
      </FormDialog>
    </Sec>
  )
}
