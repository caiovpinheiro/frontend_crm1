"use client"

import { useState } from "react"

import { D4Field, D4Input } from "@/components/crm/d4/d4-field"
import { D4StepPanel, D4Steps, D4StepsFooter, d4StepsSummary, type D4Step } from "@/components/crm/d4/d4-steps"
import { FormDialog } from "@/components/ui/form-dialog"

import { Abre, Linha, Sec } from "./shared"

const PASSOS: D4Step[] = [
  { id: "gatilho", label: "Gatilho" },
  { id: "acao", label: "Ação" },
  { id: "revisao", label: "Revisão" },
]

export function SecPassos() {
  const [aberta, setAberta] = useState(false)
  const [atual, setAtual] = useState("gatilho")
  const [nome, setNome] = useState("")
  const [busy, setBusy] = useState(false)
  const i = PASSOS.findIndex((p) => p.id === atual)
  const bloqueio = atual === "gatilho" && !nome.trim() ? "Informe o nome para continuar." : undefined
  const abrir = () => {
    setAtual("gatilho")
    setNome("")
    setBusy(false)
    setAberta(true)
  }
  const concluir = () => {
    setBusy(true)
    window.setTimeout(() => setAberta(false), 600)
  }

  return (
    <Sec id="passos" title="Passos" hint="Indicador (feito, atual, a fazer; compacto no celular), painéis que mantêm o que foi digitado e rodapé Cancelar / Voltar / Continuar / Concluir.">
      <Linha titulo="Indicador">
        {PASSOS.map((p) => (
          <div key={p.id} data-variante={`Indicador no passo ${p.label}`} className="w-full max-w-xl rounded-xl border border-border bg-card p-4">
            <D4Steps steps={PASSOS} current={p.id} />
            <p className="mt-2 text-xs text-muted-foreground">{d4StepsSummary(PASSOS, p.id)}</p>
          </div>
        ))}
      </Linha>
      <Linha titulo="Assistente">
        <Abre nome="Assistente em 3 passos" onClick={abrir} />
      </Linha>
      <FormDialog
        open={aberta}
        onOpenChange={setAberta}
        size="md"
        title="Nova automação"
        description={d4StepsSummary(PASSOS, atual)}
        busy={busy}
        dirty={!!nome}
        footer={
          <D4StepsFooter
            index={i}
            count={PASSOS.length}
            busy={busy}
            blockedReason={bloqueio}
            onCancel={() => setAberta(false)}
            onBack={() => setAtual(PASSOS[Math.max(0, i - 1)].id)}
            onNext={() => setAtual(PASSOS[i + 1].id)}
            onFinish={concluir}
          />
        }
      >
        <D4Steps steps={PASSOS} current={atual} busy={busy} />
        <D4StepPanel step="gatilho" current={atual} title="Quando começa?">
          <D4Field label="Nome da automação" required>
            <D4Input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" />
          </D4Field>
        </D4StepPanel>
        <D4StepPanel step="acao" current={atual} title="O que acontece?">
          <p className="text-sm">Enviar uma mensagem de boas-vindas ao novo contato.</p>
        </D4StepPanel>
        <D4StepPanel step="revisao" current={atual} title="Revise e conclua">
          <p className="text-sm">Nome: {nome || "—"}</p>
        </D4StepPanel>
      </FormDialog>
    </Sec>
  )
}
