"use client"

import { useState } from "react"
import { IconCopy, IconDownload, IconFilter, IconPlus, IconStar, IconTrash } from "@tabler/icons-react"

import { D4ContextMenu, D4Menu, type D4MenuItem } from "@/components/crm/d4/d4-menu"
import { PageActionsMenu } from "@/components/crm/page-toolbar"

import { Linha, Sec } from "./shared"

const nada = () => {}

export function SecMenu() {
  const [marcado, setMarcado] = useState(true)
  const [ordem, setOrdem] = useState("recentes")
  const [ponto, setPonto] = useState<{ x: number; y: number } | null>(null)

  const completo: D4MenuItem[] = [
    { label: "Duplicar", icon: IconCopy, shortcut: "⌘D", onSelect: nada },
    { label: "Favoritar", icon: IconStar, description: "Aparece no topo da lista", onSelect: nada },
    { label: "Exportar", icon: IconDownload, loading: true, onSelect: nada },
    { label: "Indisponível", disabled: true, onSelect: nada },
    { label: "Mostrar arquivados", group: "Exibição", checked: marcado, onSelect: () => setMarcado((m) => !m) },
    { label: "Mais recentes", group: "Ordem", checked: ordem === "recentes", radio: true, onSelect: () => setOrdem("recentes") },
    { label: "Mais antigos", group: "Ordem", checked: ordem === "antigos", radio: true, onSelect: () => setOrdem("antigos") },
    { label: "Mover para", children: [{ label: "Funil de vendas", onSelect: nada }, { label: "Funil de suporte", onSelect: nada }] },
    { label: "Excluir", icon: IconTrash, tone: "danger", onSelect: nada },
  ]
  const contexto: D4MenuItem[] = [
    { label: "Abrir", onSelect: nada },
    { label: "Copiar link", icon: IconCopy, onSelect: nada },
    { label: "Excluir", tone: "danger", onSelect: nada },
  ]

  return (
    <Sec id="menu" title="Menu" hint="Todos os tipos de item, submenu, menu do botão direito e o menu de ações da página.">
      <Linha>
        <span data-variante="Todos os tipos de item" className="inline-flex items-center gap-2 text-sm">
          Todos os tipos de item
          <D4Menu label="Abrir menu com todos os tipos de item" menuLabel="Todos os tipos" items={completo} />
        </span>
        <span data-variante="Submenu aberto" data-depois="Mover para" className="inline-flex items-center gap-2 text-sm">
          Submenu
          <D4Menu label="Abrir menu com submenu" menuLabel="Menu com submenu" items={completo} />
        </span>
        <span data-variante="Menu alinhado ao fim" className="inline-flex items-center gap-2 text-sm">
          Alinhado ao fim
          <D4Menu label="Abrir menu alinhado ao fim" menuLabel="Menu simples" align="end" items={contexto} />
        </span>
        <span data-variante="Ações da página" className="inline-flex items-center gap-2 text-sm">
          Ações da página
          <PageActionsMenu
            aria-label="Ações da página"
            items={[
              { icon: <IconPlus className="size-4" />, label: "Novo contato", onClick: nada },
              { icon: <IconFilter className="size-4" />, label: "Filtrar", onClick: nada },
              { icon: <IconDownload className="size-4" />, label: "Exportar lista", onClick: nada },
              { icon: <IconTrash className="size-4" />, label: "Excluir selecionados", danger: true, onClick: nada },
            ]}
          />
        </span>
        <div
          tabIndex={0}
          data-variante="Botão direito"
          data-gesto="direito"
          className="rounded-xl border border-dashed border-border px-4 py-3 text-sm"
          onContextMenu={(e) => {
            e.preventDefault()
            setPonto({ x: e.clientX, y: e.clientY })
          }}
        >
          Clique com o botão direito aqui
        </div>
      </Linha>
      {ponto ? <D4ContextMenu x={ponto.x} y={ponto.y} label="Menu do botão direito" items={contexto} onClose={() => setPonto(null)} /> : null}
    </Sec>
  )
}
