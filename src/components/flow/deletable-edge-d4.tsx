"use client"

import { useState } from "react"
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, useReactFlow, type EdgeProps } from "@xyflow/react"
import { IconX } from "@tabler/icons-react"
import { D4Tip } from "@/components/crm/d4/d4-tip"

/** Conexão da nova interface (D4): linha em degraus e "×" no meio ao passar o mouse ou selecionar. */
export function DeletableEdgeD4({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  selected,
}: EdgeProps) {
  const { setEdges } = useReactFlow()
  const [hovered, setHovered] = useState(false)
  const [path, x, y] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 10,
    offset: 24,
  })
  const hover = { onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false) }

  return (
    <>
      {/* O BaseEdge não repassa eventos ao traço largo de interação: o <g>
          em volta cobre os dois caminhos. */}
      <g {...hover}>
        <BaseEdge
          id={id}
          path={path}
          interactionWidth={18}
          style={hovered && !selected ? { ...style, strokeWidth: 2.4, opacity: 1 } : style}
        />
      </g>
      <EdgeLabelRenderer>
        <D4Tip>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Excluir conexão"
            title="Excluir conexão"
            className="d4-fx-ex nodrag nopan"
            data-show={selected || hovered || undefined}
            style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}
            onClick={(e) => {
              e.stopPropagation()
              setEdges((eds) => eds.filter((edge) => edge.id !== id))
            }}
            onMouseEnter={hover.onMouseEnter}
            onMouseLeave={hover.onMouseLeave}
          >
            <IconX aria-hidden />
          </button>
        </D4Tip>
      </EdgeLabelRenderer>
    </>
  )
}
