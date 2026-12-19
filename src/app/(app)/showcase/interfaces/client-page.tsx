"use client"

/**
 * Catálogo das peças novas da nova interface (D4). Só dados de exemplo em
 * memória: nada busca nem grava.
 * Abrir: /showcase/interfaces
 */

import Link from "next/link"

import { useUiD4Active } from "@/hooks/use-ui-d4-active"

import { SecCamada } from "./sec-camada"
import { SecCampos } from "./sec-campos"
import { SecConfirmacao } from "./sec-confirmacao"
import { SecEscolhas } from "./sec-escolhas"
import { SecPeriodo } from "./sec-periodo"
import { SecFiltros } from "./sec-filtros"
import { SecPagina } from "./sec-pagina"
import { SecEstados } from "./sec-estados"
import { SecJanela } from "./sec-janela"
import { SecMenu } from "./sec-menu"
import { SecPainel } from "./sec-painel"
import { SecPassos } from "./sec-passos"

const INDICE = [
  ["camada", "Camada"],
  ["janela", "Janela"],
  ["confirmacao", "Confirmação"],
  ["painel", "Painel"],
  ["menu", "Menu"],
  ["campos", "Campos"],
  ["estados", "Estados e avisos"],
  ["passos", "Passos"],
  ["escolhas", "Escolhas"],
  ["periodo", "Período"],
  ["filtros", "Filtros"],
  ["pagina", "Cabeçalho e seleção"],
] as const

export default function InterfacesShowcasePage() {
  const d4 = useUiD4Active()
  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-6 px-4 pb-28 pt-8 md:px-8 md:pb-12 md:pt-12">
      <div className="flex flex-col gap-1">
        <Link href="/showcase" className="text-sm font-semibold text-primary">
          ← Showcase
        </Link>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Showcase local</p>
        <h1 className="font-display text-[22px] font-bold tracking-tight">Interfaces secundárias</h1>
        <p className="text-sm text-muted-foreground">
          As 12 peças novas da nova interface. Cada botão abre uma variante; os dados são só de exemplo.
        </p>
      </div>
      {d4 ? (
        <>
          <nav aria-label="Peças" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {INDICE.map(([id, nome]) => (
              <a key={id} href={`#${id}`} className="font-semibold text-primary">
                {nome}
              </a>
            ))}
          </nav>
          <SecCamada />
          <SecJanela />
          <SecConfirmacao />
          <SecPainel />
          <SecMenu />
          <SecCampos />
          <SecEstados />
          <SecPassos />
          <SecEscolhas />
          <SecPeriodo />
          <SecFiltros />
          <SecPagina />
        </>
      ) : (
        <p role="status" data-classica className="rounded-xl border border-border bg-card p-4 text-sm">
          Este catálogo é da nova interface. Ligue a “Nova interface” no Perfil para ver as peças.
        </p>
      )}
    </div>
  )
}
