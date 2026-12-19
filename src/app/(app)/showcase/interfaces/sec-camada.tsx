"use client"

import { useRef, useState } from "react"

import { D4Layer, type D4LayerAlign, type D4LayerSide } from "@/components/crm/d4/d4-layer"

import { Linha, Sec } from "./shared"

const LADOS: [D4LayerSide, string][] = [
  ["top", "em cima"],
  ["bottom", "embaixo"],
  ["left", "à esquerda"],
  ["right", "à direita"],
]
const ALINHAMENTOS: [D4LayerAlign, string][] = [
  ["start", "início"],
  ["center", "centro"],
  ["end", "fim"],
]

function Caso({ side, align, nome }: { side: D4LayerSide; align: D4LayerAlign; nome: string }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [aberta, setAberta] = useState(false)
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="d4-btn"
        data-variante={nome}
        aria-expanded={aberta}
        onClick={() => setAberta((a) => !a)}
      >
        {nome}
      </button>
      <D4Layer
        open={aberta}
        anchor={ref}
        side={side}
        align={align}
        onClose={() => setAberta(false)}
        role="dialog"
        aria-label={`Camada ${nome}`}
        className="d4-menu"
      >
        <div className="flex w-56 flex-col gap-2 p-3 text-sm">
          <p>Camada aberta {nome}.</p>
          <button type="button" className="d4-btn" onClick={() => setAberta(false)}>
            Fechar
          </button>
        </div>
      </D4Layer>
    </>
  )
}

export function SecCamada() {
  return (
    <Sec id="camada" title="Camada" hint="O motor de posição de menus, calendários e popovers: 4 lados, 3 alinhamentos; no celular vira folha de baixo.">
      {LADOS.map(([lado, ladoNome]) => (
        <Linha key={lado} titulo={`Lado: ${ladoNome}`}>
          {ALINHAMENTOS.map(([al, alNome]) => (
            <Caso key={al} side={lado} align={al} nome={`${ladoNome}, ${alNome}`} />
          ))}
        </Linha>
      ))}
    </Sec>
  )
}
