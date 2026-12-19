"use client"

import { useState } from "react"
import { IconBuildingStore, IconDownload, IconPencil, IconTrash, IconUsers } from "@tabler/icons-react"

import { D4Avatar } from "@/components/crm/d4/d4-avatar"
import { D4Field } from "@/components/crm/d4/d4-field"
import type { D4Option } from "@/components/crm/d4/d4-option-list"
import { D4PersonSelect, type D4Person } from "@/components/crm/d4/d4-person-select"
import { D4MultiSelect, D4Select } from "@/components/crm/d4/d4-select"
import { D4StageSelect, type D4PipelineChoice } from "@/components/crm/d4/d4-stage-select"
import { D4TagSelect, type D4TagChoice } from "@/components/crm/d4/d4-tag-select"
import { DropdownGlass } from "@/components/crm/dropdown-glass"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { Abre, Linha, Sec } from "./shared"

const CANAIS = [
  { value: "loja", label: "Loja", icon: <IconBuildingStore /> },
  { value: "equipe", label: "Equipe", icon: <IconUsers />, description: "Atendimento interno" },
  { value: "longo", label: "Um nome bem comprido que não cabe em uma linha só da lista de opções" },
  { value: "fora", label: "Indisponível", disabled: true },
] satisfies D4Option[]
const PESSOAS: D4Option[] = [
  ["Ana Souza", "Vendas"], ["Beatriz Lima", "Vendas"], ["Caio Prado", "Vendas"], ["Daniela Rocha", "Suporte"],
  ["Érica Nunes", "Suporte"], ["Fábio Reis", "Suporte"], ["Gil Moura", "Financeiro"], ["Helena Dias", "Financeiro"],
  ["Íris Campos", "Financeiro"], ["João da Silva", "Financeiro"],
].map(([nome, group], i) => ({ value: `p${i}`, label: nome, group, trailing: `${i + 1}` }))

const GENTE: D4Person[] = [
  { id: "g1", name: "Ana Souza", role: "Vendedora", team: "Vendas", presence: "online" },
  { id: "g2", name: "Bruno Lima", role: "Gerente", team: "Vendas", presence: "away" },
  { id: "g3", name: "Carla Dias", role: "Atendente", team: "Suporte", presence: "offline" },
  { id: "g4", name: "Diego Rocha", role: "Atendente", team: "Suporte" },
]
const EQUIPES = [{ id: "t1", name: "Vendas", members: 8 }, { id: "t2", name: "Suporte", members: 1 }]
const FUNIS: D4PipelineChoice[] = [
  { id: "f1", name: "Vendas", stages: [{ id: "e1", name: "Novo", color: "azul" }, { id: "e2", name: "Proposta", color: "ambar" }, { id: "e3", name: "Ganho", color: "verde" }] },
  { id: "f2", name: "Pós-venda", stages: [{ id: "e4", name: "Onboarding", color: "ceu" }, { id: "e5", name: "Renovação", color: "magenta" }] },
]
const ETIQUETAS: D4TagChoice[] = [
  { id: "x1", name: "Lead quente", color: "vermelho" },
  { id: "x2", name: "Retornar", color: "ambar" },
  { id: "x3", name: "VIP", color: "#6d28d9" },
  { id: "x4", name: "Parceiro", color: "verde" },
]

const vazio = () => {}

export function SecEscolhas() {
  const [canal, setCanal] = useState<string>("loja")
  const [pessoa, setPessoa] = useState<string>("p3")
  const [varios, setVarios] = useState<string[]>(["p0", "p4"])
  const [tags, setTags] = useState<string[]>([])
  const [opcoesTag, setOpcoesTag] = useState<D4Option[]>([
    { value: "quente", label: "Lead quente" },
    { value: "retorno", label: "Retornar" },
  ])
  const [resp, setResp] = useState<string | null>("g1")
  const [respEq, setRespEq] = useState<string | null>("g2")
  const [gente, setGente] = useState<string[]>(["g1"])
  const [etapa, setEtapa] = useState<string>("e2")
  const [etapas, setEtapas] = useState<string[]>([])
  const [funil, setFunil] = useState<string>("f1")
  const [etiq, setEtiq] = useState<string[]>(["x1"])
  const [etiqs, setEtiqs] = useState<D4TagChoice[]>(ETIQUETAS)
  const [antiga, setAntiga] = useState("loja")
  const [janela, setJanela] = useState(false)
  const base = { options: CANAIS, value: canal, onValueChange: setCanal }
  const campo = "block w-64 max-w-full"

  return (
    <Sec id="escolhas" title="Escolhas" hint="Escolha de um ou de vários valores, com busca, grupos e estados. No celular a lista vira folha de baixo.">
      <Linha titulo="Um valor">
        <span data-variante="Escolha única" className={campo}>
          <D4Field label="Canal" hint="Aparece no relatório"><D4Select {...base} title="Canal" /></D4Field>
        </span>
        <span data-variante="Com busca e grupos" className={campo}>
          <D4Field label="Pessoa"><D4Select options={PESSOAS} value={pessoa} onValueChange={setPessoa} searchable searchPlaceholder="Buscar pessoa…" title="Pessoa" /></D4Field>
        </span>
        <span data-variante="Linha desenhada por quem usa" className={campo}>
          <D4Field label="Responsável">
            <D4Select
              options={PESSOAS}
              value={pessoa}
              onValueChange={setPessoa}
              searchable
              renderOption={(o) => (<><D4Avatar name={String(o.label)} size="sm" /><span className="truncate">{o.label}</span></>)}
            />
          </D4Field>
        </span>
        <span data-variante="Campo com erro" className={campo}>
          <D4Field label="Canal obrigatório" error="Escolha um canal" required><D4Select {...base} value="" /></D4Field>
        </span>
        <div data-variante="Desligada" className={campo}>
          <D4Field label="Canal desligado" disabled><D4Select {...base} /></D4Field>
        </div>
      </Linha>
      <Linha titulo="Vários valores">
        <span data-variante="Escolha múltipla" className={campo}>
          <D4Field label="Pessoas"><D4MultiSelect options={PESSOAS} value={varios} onValueChange={setVarios} searchable title="Pessoas" /></D4Field>
        </span>
        <span data-variante="Criar na busca" className={campo}>
          <D4Field label="Etiquetas">
            <D4MultiSelect
              options={opcoesTag}
              value={tags}
              onValueChange={setTags}
              searchable
              searchPlaceholder="Buscar ou criar…"
              onCreate={(t) => { setOpcoesTag((o) => [...o, { value: t, label: t }]); setTags((v) => [...v, t]) }}
            />
          </D4Field>
        </span>
      </Linha>
      <Linha titulo="Pessoa e equipe">
        <span data-variante="Responsável com presença" className={campo}>
          <D4Field label="Responsável"><D4PersonSelect people={GENTE} noneLabel="Sem responsável" value={resp} onValueChange={setResp} title="Responsável" /></D4Field>
        </span>
        <span data-variante="Pessoa ou equipe" className={campo}>
          <D4Field label="Transferir para"><D4PersonSelect people={GENTE} teams={EQUIPES} value={respEq} onValueChange={(v) => setRespEq(v)} title="Transferir para" /></D4Field>
        </span>
        <span data-variante="Várias pessoas" className={campo}>
          <D4Field label="Participantes"><D4PersonSelect multiple people={GENTE} groupByTeam value={gente} onValueChange={setGente} title="Participantes" /></D4Field>
        </span>
      </Linha>
      <Linha titulo="Funil e etapa">
        <span data-variante="Etapa agrupada por funil" className={campo}>
          <D4Field label="Etapa"><D4StageSelect pipelines={FUNIS} value={etapa} onValueChange={setEtapa} /></D4Field>
        </span>
        <span data-variante="Só funil" className={campo}>
          <D4Field label="Funil"><D4StageSelect mode="pipeline" pipelines={FUNIS} value={funil} onValueChange={setFunil} /></D4Field>
        </span>
        <span data-variante="Várias etapas" className={campo}>
          <D4Field label="Etapas"><D4StageSelect multiple pipelines={FUNIS} value={etapas} onValueChange={setEtapas} placeholder="Todas as etapas" /></D4Field>
        </span>
      </Linha>
      <Linha titulo="Etiquetas">
        <span data-variante="Escolher etiquetas" className={campo}>
          <D4Field label="Etiquetas"><D4TagSelect tags={etiqs} value={etiq} onValueChange={setEtiq} onCreate={(nome) => { const id = `n-${nome}`; setEtiqs((l) => [...l, { id, name: nome, color: "azul" }]); setEtiq((v) => [...v, id]) }} /></D4Field>
        </span>
        <span data-variante="Sem permissão para criar" className={campo}>
          <D4Field label="Etiquetas (só escolher)"><D4TagSelect tags={ETIQUETAS} value={etiq} onValueChange={setEtiq} /></D4Field>
        </span>
      </Linha>
      <Linha titulo="Estados">
        <span data-variante="Carregando" className={campo}><D4Select options={[]} aria-label="Lista carregando" loading /></span>
        <span data-variante="Erro com tentar de novo" className={campo}><D4Select options={[]} aria-label="Lista com erro" error="Não foi possível carregar as etapas." onRetry={vazio} /></span>
        <span data-variante="Vazia" className={campo}><D4Select options={[]} aria-label="Lista vazia" emptyText="Nenhuma etapa neste funil" /></span>
      </Linha>
      <Linha titulo="DropdownGlass (mesmas telas de hoje)">
        <span data-variante="Gatilho padrão" className={campo}><DropdownGlass options={CANAIS} value={antiga} onValueChange={setAntiga} searchable wrapLabels /></span>
        <span data-variante="Gatilho próprio">
          <DropdownGlass options={CANAIS} value={antiga} onValueChange={setAntiga} menuLabel="Trocar de canal" matchTriggerWidth={false} trigger={<button type="button" className="d4-pill">Trocar canal</button>} />
        </span>
        <span data-variante="Menu de ações">
          <DropdownGlass
            align="end"
            matchTriggerWidth={false}
            options={[
              { value: "editar", label: "Editar", icon: <IconPencil /> },
              { value: "baixar", label: "Baixar", icon: <IconDownload /> },
              { value: "excluir", label: "Excluir", icon: <IconTrash />, danger: true },
            ]}
            trigger={<button type="button" className="d4-btn">Ações</button>}
          />
        </span>
        <Abre nome="Dentro de janela" depois="Canal da janela" onClick={() => setJanela(true)} />
      </Linha>
      <Dialog open={janela} onOpenChange={setJanela}>
        <DialogContent>
          <DialogHeader><DialogTitle>Escolha na janela</DialogTitle></DialogHeader>
          <DropdownGlass options={CANAIS} menuLabel="Canal" placeholder="Canal da janela" onValueChange={vazio} />
        </DialogContent>
      </Dialog>
    </Sec>
  )
}
