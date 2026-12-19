"use client"

import { useState } from "react"
import { IconClock, IconTag, IconUser } from "@tabler/icons-react"

import { FilterCategoryColumn, FilterColumnsModal } from "@/components/crm/filter-columns-modal"
import { FilterCheckRow, FilterChip, FilterRadioRow } from "@/components/crm/filter-popover"
import { FilterSidebarDialog } from "@/components/crm/filter-sidebar-dialog"
import { Input } from "@/components/ui/input"

import { Abre, Linha, Sec } from "./shared"

const GRUPOS = [
  { id: "status", title: "Status", hint: "Situação do contato", icon: IconClock, opts: ["Ativo", "Em pausa", "Arquivado"] },
  { id: "dono", title: "Responsável", hint: "Quem atende", icon: IconUser, opts: ["Ana Souza", "Bruno Lima", "Carla Dias", "Sem responsável"] },
  { id: "tags", title: "Tags", hint: "Etiquetas do contato", icon: IconTag, opts: ["Cliente", "Quente", "Retorno", "VIP"] },
  { id: "origem", title: "Origem", hint: "De onde veio", icon: IconTag, opts: ["WhatsApp", "Instagram", "Site"] },
  { id: "setor", title: "Setor", hint: "Área da empresa", icon: IconUser, opts: ["Comércio", "Educação", "Saúde", "Nome de setor bem comprido que precisa ser cortado no fim da linha"] },
  { id: "prazo", title: "Prazo", hint: "Próxima tarefa", icon: IconClock, opts: ["Hoje", "Atrasado", "Esta semana"] },
]
const MUITAS = Array.from({ length: 60 }, (_, i) => `Etiqueta ${i + 1}`)

type Tipo = "g1" | "g2" | "g3" | "g4" | "g6" | "topicos" | "muitos" | "vazio" | "linhas"

export function SecFiltros() {
  const [aberto, setAberto] = useState<Tipo | null>(null)
  const [sel, setSel] = useState<Record<string, string[]>>({ status: ["Ativo"] })
  const [busca, setBusca] = useState("")

  const de = (id: string) => sel[id] ?? []
  const liga = (id: string, v: string) =>
    setSel((s) => ({ ...s, [id]: de(id).includes(v) ? de(id).filter((x) => x !== v) : [...de(id), v] }))
  const limpa = (id: string) => setSel((s) => ({ ...s, [id]: [] }))
  const total = Object.values(sel).reduce((n, v) => n + v.length, 0)
  const fecha = () => setAberto(null)
  const comum = { onClose: fecha, onClear: () => setSel({}), count: total }
  const abre = (t: Tipo, inicial: Record<string, string[]> = {}) => () => {
    setSel(inicial)
    setBusca("")
    setAberto(t)
  }
  const chips = (id: string, opts: string[]) =>
    opts.map((o) => (
      <FilterChip key={o} selected={de(id).includes(o)} onClick={() => liga(id, o)}>{o}</FilterChip>
    ))
  const colunas = (n: number) =>
    GRUPOS.slice(0, n).map(({ id, title, hint, icon: Icon, opts }) => (
      <FilterCategoryColumn key={id} title={title} hint={hint} icon={<Icon />} count={de(id).length} onClear={() => limpa(id)}>
        {chips(id, opts)}
      </FilterCategoryColumn>
    ))
  const achadas = MUITAS.filter((m) => m.toLowerCase().includes(busca.trim().toLowerCase()))

  return (
    <Sec id="filtros" title="Filtros" hint="Cada clique já vale. As colunas saem do número de grupos: 1, 2 ou 3.">
      <Linha>
        <Abre nome="Filtros com 1 grupo" onClick={abre("g1")} />
        <Abre nome="Filtros com 2 grupos" onClick={abre("g2", { status: ["Ativo"] })} />
        <Abre nome="Filtros com 3 grupos" onClick={abre("g3", { status: ["Ativo"], tags: ["VIP", "Quente"] })} />
        <Abre nome="Filtros com 4 grupos" onClick={abre("g4", { origem: ["Site"] })} />
        <Abre nome="Filtros com 6 grupos" onClick={abre("g6", { dono: ["Ana Souza"], setor: [GRUPOS[4].opts[3]] })} />
        <Abre nome="Filtros por tópicos" onClick={abre("topicos", { status: ["Em pausa"] })} />
        <Abre nome="Filtros com muitos itens" onClick={abre("muitos", { muitos: ["Etiqueta 3"] })} />
        <Abre nome="Filtros em linhas" onClick={abre("linhas", { caixa: ["Não lidas"] })} />
        <Abre nome="Filtros sem opções" onClick={abre("vazio")} />
      </Linha>

      {([["g1", 1], ["g2", 2], ["g3", 3], ["g4", 4], ["g6", 6]] as const).map(([t, n]) => (
        <FilterColumnsModal key={t} open={aberto === t} onApply={fecha} {...comum}>{colunas(n)}</FilterColumnsModal>
      ))}
      <FilterSidebarDialog
        open={aberto === "topicos"}
        onClose={fecha}
        onClear={() => setSel({})}
        clearDisabled={total === 0}
        groups={GRUPOS.map(({ id, title, hint, icon, opts }) => ({
          id, label: title, hint, icon, count: de(id).length, onClear: () => limpa(id),
          body: <div className="flex flex-wrap gap-2">{chips(id, opts)}</div>,
        }))}
      />
      <FilterColumnsModal open={aberto === "muitos"} onApply={fecha} wide {...comum}>
        <FilterCategoryColumn title="Etiquetas" count={de("muitos").length} onClear={() => limpa("muitos")}>
          <Input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar etiqueta" placeholder="Buscar etiqueta" />
          {achadas.length ? chips("muitos", achadas) : <p className="text-sm text-muted-foreground">Nenhuma etiqueta.</p>}
        </FilterCategoryColumn>
      </FilterColumnsModal>
      <FilterColumnsModal open={aberto === "linhas"} onApply={fecha} {...comum}>
        <FilterCategoryColumn title="Mostrar" count={de("caixa").length} onClear={() => limpa("caixa")}>
          {["Não lidas", "Com anexo"].map((o) => (
            <FilterCheckRow key={o} checked={de("caixa").includes(o)} onClick={() => liga("caixa", o)}>{o}</FilterCheckRow>
          ))}
        </FilterCategoryColumn>
        <FilterCategoryColumn title="Ordenar">
          {["Mais recentes", "Mais antigos"].map((o, i) => (
            <FilterRadioRow key={o} selected={(de("ordem")[0] ?? "Mais recentes") === o} onClick={() => setSel((s) => ({ ...s, ordem: i ? [o] : [] }))}>{o}</FilterRadioRow>
          ))}
        </FilterCategoryColumn>
      </FilterColumnsModal>
      <FilterColumnsModal open={aberto === "vazio"} onApply={fecha} {...comum}>
        <FilterCategoryColumn title="Tags" hint="Etiquetas do contato">
          <p className="text-sm text-muted-foreground">Nenhuma tag.</p>
        </FilterCategoryColumn>
      </FilterColumnsModal>
    </Sec>
  )
}
