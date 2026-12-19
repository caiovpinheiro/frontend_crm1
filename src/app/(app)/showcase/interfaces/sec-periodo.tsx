"use client"

import { useState } from "react"

import { ButtonGlass } from "@/components/crm/button-glass"
import { D4Period, type D4PeriodField, type D4PeriodValue } from "@/components/crm/d4/d4-period"
import { addDays, presetRange, todayIso } from "@/components/crm/d4/d4-period-presets"
import { FormDialog, formDialogCancelClass } from "@/components/ui/form-dialog"

import { Abre, Linha, Sec } from "./shared"

const VAZIO: D4PeriodValue = { from: "", to: "" }

/** Dados só em memória: nada busca nem grava. */
export function SecPeriodo() {
  const hoje = todayIso()
  const [vazio, setVazio] = useState(VAZIO)
  const [atalho, setAtalho] = useState<D4PeriodValue>(() => presetRange("last_7", todayIso()))
  const [intervalo, setIntervalo] = useState<D4PeriodValue>(() => ({ from: addDays(todayIso(), -11), to: addDays(todayIso(), -4) }))
  const [datas, setDatas] = useState<D4PeriodField[]>(() => [
    { id: "criacao", label: "Criação", value: { from: addDays(todayIso(), -29), to: todayIso() } },
    { id: "fechamento", label: "Fechamento", value: VAZIO },
  ])
  const [limites, setLimites] = useState<D4PeriodValue>(VAZIO)
  const [icone, setIcone] = useState<D4PeriodValue>(() => presetRange("last_30", todayIso()))
  const [janela, setJanela] = useState(false)
  const [naJanela, setNaJanela] = useState<D4PeriodValue>(VAZIO)

  return (
    <Sec
      id="periodo"
      title="Período"
      hint="Seletor único: atalhos, campos De e Até e um mês de calendário. Aplica na hora. Ainda não está em nenhuma tela."
    >
      <Linha>
        <span data-variante="Vazio" className="inline-flex items-center gap-2 text-sm">
          Vazio
          <D4Period value={vazio} onChange={setVazio} />
        </span>
        <span data-variante="Com atalho" className="inline-flex items-center gap-2 text-sm">
          Com atalho
          <D4Period value={atalho} onChange={setAtalho} summary="34 negócios no período" />
        </span>
        <span data-variante="Com intervalo" className="inline-flex items-center gap-2 text-sm">
          Com intervalo
          <D4Period value={intervalo} onChange={setIntervalo} summary="34 negócios no período" />
        </span>
        <span data-variante="Duas datas" className="inline-flex items-center gap-2 text-sm">
          Duas datas
          <D4Period
            label="Data"
            fields={datas}
            onChange={(v, id) => setDatas((cur) => cur.map((f) => (f.id === id ? { ...f, value: v } : f)))}
            summary="34 negócios no período"
          />
        </span>
        <span data-variante="Com mínimo e máximo" className="inline-flex items-center gap-2 text-sm">
          Com mínimo e máximo
          <D4Period
            value={limites}
            onChange={setLimites}
            min={addDays(hoje, -40)}
            max={hoje}
            presets={["today", "yesterday", "last_7", "last_30", "this_month"]}
          />
        </span>
        <span data-variante="Só ícone" className="inline-flex items-center gap-2 text-sm">
          Só ícone
          <D4Period iconOnly value={icone} onChange={setIcone} />
        </span>
        <Abre nome="Dentro de janela" depois="Período" onClick={() => setJanela(true)} />
      </Linha>
      <FormDialog
        open={janela}
        onOpenChange={setJanela}
        size="md"
        title="Relatório por período"
        description="Escolha o período do relatório."
        footer={
          <ButtonGlass variant="glass" className={formDialogCancelClass} onClick={() => setJanela(false)}>
            Fechar
          </ButtonGlass>
        }
      >
        <div className="flex flex-col gap-3">
          <D4Period value={naJanela} onChange={setNaJanela} />
        </div>
      </FormDialog>
    </Sec>
  )
}
