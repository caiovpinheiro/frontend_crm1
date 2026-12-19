"use client"

import { useState } from "react"
import { IconAdjustments } from "@tabler/icons-react"

import { ButtonGlass } from "@/components/crm/button-glass"
import { D4Field, D4Input } from "@/components/crm/d4/d4-field"
import { D4Menu, type D4MenuItem } from "@/components/crm/d4/d4-menu"
import { D4Panel, type D4PanelSize } from "@/components/crm/d4/d4-panel"
import {
  PeriodCalendarButton,
  PeriodPresetPanel,
  defaultSystemUsagePeriod,
  type SystemUsagePeriodValue,
} from "@/components/crm/period-calendar-button"
import { formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog"

import { Abre, LOREM, Linha, Sec } from "./shared"

type Caso = { nome: string; depois?: string; variant: "column" | "drawer"; size?: D4PanelSize; conteudo?: "menu" | "calendario" }

const CASOS: Caso[] = [
  { nome: "Coluna", variant: "column" },
  { nome: "Gaveta 380", variant: "drawer", size: "sm" },
  { nome: "Gaveta 420", variant: "drawer", size: "md" },
  { nome: "Gaveta 540", variant: "drawer", size: "lg" },
  { nome: "Com menu dentro", variant: "drawer", conteudo: "menu", depois: "Mais ações do painel" },
  { nome: "Com calendário dentro", variant: "drawer", conteudo: "calendario", depois: "Período" },
]

const ITENS: D4MenuItem[] = [
  { label: "Duplicar", onSelect: () => {} },
  { label: "Mover para outro funil", onSelect: () => {} },
  { label: "Excluir", tone: "danger", onSelect: () => {} },
]

export function SecPainel() {
  const [caso, setCaso] = useState<Caso | null>(null)
  const [periodo, setPeriodo] = useState<SystemUsagePeriodValue>(() => defaultSystemUsagePeriod())
  const fechar = () => setCaso(null)

  return (
    <Sec id="painel" title="Painel" hint="Coluna (a partir de 1280, redimensionável; abaixo vira gaveta), gaveta de 380/420/540 e folha no celular.">
      <Linha>
        {CASOS.map((c) => (
          <Abre key={c.nome} nome={c.nome} depois={c.depois} onClick={() => setCaso(c)} />
        ))}
      </Linha>
      <D4Panel
        open={caso !== null}
        onOpenChange={(o) => {
          if (!o) fechar()
        }}
        variant={caso?.variant}
        size={caso?.size}
        title={caso?.nome ?? "Painel"}
        description="Detalhes do negócio de exemplo."
        icon={<IconAdjustments className="size-5" aria-hidden />}
        resizeKey="showcase-interfaces-painel"
        resizeLabel="Largura do painel"
        footer={
          <>
            <ButtonGlass variant="glass" className={formDialogCancelClass} onClick={fechar}>
              Cancelar
            </ButtonGlass>
            <ButtonGlass variant="primary" className={formDialogPrimaryClass} onClick={fechar}>
              Salvar
            </ButtonGlass>
          </>
        }
      >
        <D4Field label="Título">
          <D4Input defaultValue="Proposta de renovação" />
        </D4Field>
        {caso?.conteudo === "menu" ? (
          <div className="flex items-center gap-2 text-sm">
            Mais ações <D4Menu label="Mais ações do painel" menuLabel="Ações do negócio" items={ITENS} />
          </div>
        ) : null}
        {caso?.conteudo === "calendario" ? (
          <div className="flex items-center gap-2 text-sm">
            Período
            <PeriodCalendarButton d4Label="Período">
              <PeriodPresetPanel value={periodo} onChange={setPeriodo} />
            </PeriodCalendarButton>
          </div>
        ) : null}
        {Array.from({ length: 6 }, (_, i) => (
          <p key={i} className="text-sm">
            {LOREM}
          </p>
        ))}
      </D4Panel>
    </Sec>
  )
}
