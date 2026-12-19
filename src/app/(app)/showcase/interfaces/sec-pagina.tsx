"use client"

import { useState } from "react"
import { IconCalendar, IconDownload, IconPlus, IconTag, IconTrash, IconTrophy, IconUserCog } from "@tabler/icons-react"

import { D4Menu } from "@/components/crm/d4/d4-menu"
import { D4PageHeader } from "@/components/crm/d4/d4-page-header"
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar"
import { SearchFilterBar } from "@/components/crm/search-filter-bar"

import { Abre, Linha, Sec } from "./shared"

const nada = () => {}

const novo = (
  <button type="button" className="d4-btn d4-btn-primary">
    <IconPlus aria-hidden />
    <span>Novo contato</span>
  </button>
)
const periodo = (
  <button type="button" className="d4-btn d4-fbtn" aria-label="Período">
    <IconCalendar aria-hidden />
    <span>Período</span>
  </button>
)
const menu = <D4Menu label="Mais ações" menuLabel="Ações da página" items={[{ label: "Exportar", icon: IconDownload, onSelect: nada }]} />

export function SecPagina() {
  const [busca, setBusca] = useState("")
  const [chips, setChips] = useState([
    { id: "status", title: "Status", count: 2 },
    { id: "resp", title: "Responsável", count: 1 },
  ])
  const [qtd, setQtd] = useState(3)
  const [fixa, setFixa] = useState(false)

  const acoes = [
    { key: "resp", label: "Responsável", icon: IconUserCog, items: [{ label: "Sem responsável", onSelect: nada }, { label: "Ana Souza", onSelect: nada }] },
    { key: "tags", label: "Tags", icon: IconTag, onSelect: nada },
    { key: "ganho", label: "Ganho", icon: IconTrophy, tone: "success" as const, onSelect: nada },
    { key: "excluir", label: "Excluir", icon: IconTrash, tone: "danger" as const, onSelect: nada },
  ]

  return (
    <Sec id="pagina" title="Cabeçalho e seleção" hint="Cabeçalho de uma linha (título, busca, período, ⋯ e ação primária) e a barra de seleção em massa.">
      <Linha titulo="Só título e ação">
        <div className="w-full" data-variante-bloco="Só título">
          <D4PageHeader title="Dashboard" sticky={false} primary={novo} />
        </div>
      </Linha>
      <Linha titulo="Com voltar, resumo e acessório">
        <div className="w-full">
          <D4PageHeader
            title="Contatos"
            subtitle="1.248 contatos"
            back={{ href: "#", label: "Início" }}
            accessory={<span className="d4-btn">Todos os funis</span>}
            sticky={false}
            primary={novo}
          />
        </div>
      </Linha>
      <Linha titulo="Completo, com filtros ativos">
        <div className="w-full">
          <D4PageHeader
            title="Contatos"
            subtitle="1.248 contatos"
            sticky={false}
            center={
              <SearchFilterBar
                variant="d4"
                value={busca}
                onChange={setBusca}
                placeholder="Pesquisar e filtrar…"
                activeCount={chips.length}
                chips={chips.map((c) => ({ ...c, onRemove: () => setChips((l) => l.filter((x) => x.id !== c.id)) }))}
                onClearChips={() => setChips([])}
              />
            }
            period={periodo}
            menu={menu}
            primary={novo}
          />
        </div>
      </Linha>
      <Linha titulo="Barra de seleção (no fluxo)">
        <D4SelectionBar placement="inline" count={qtd} onClear={() => setQtd(0)} actions={acoes} onSelectAll={() => setQtd(40)} allSelected={qtd === 40} />
        {qtd === 0 ? (
          <button type="button" className="d4-btn" onClick={() => setQtd(3)}>
            Selecionar três
          </button>
        ) : null}
      </Linha>
      <Linha titulo="Barra fixa embaixo da janela">
        <Abre nome="Barra de seleção fixa" onClick={() => setFixa(true)} />
        {fixa ? <D4SelectionBar count={5} onClear={() => setFixa(false)} actions={acoes} onSelectAll={nada} reserveSpace={false} /> : null}
      </Linha>
    </Sec>
  )
}
