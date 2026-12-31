"use client"

import { useId, type ReactNode, type Ref } from "react"
import { IconCheck, IconSearch } from "@tabler/icons-react"

import { ButtonGlass } from "@/components/crm/button-glass"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

/**
 * Painel de filtros da D4 (protótipo `dlg.b-f2`): a janela da D4 com os grupos
 * em cartões. Cada clique já vale (quem aplica é a tela, ver `useLiveFilter`);
 * o rodapé só conta, limpa tudo e fecha. A grade (1, 2 ou 3 colunas) e a
 * largura saem do número de cartões, por CSS.
 */
export interface D4FilterPanelProps {
  open: boolean
  /** Fechar sem mais nada: X, Esc, clique fora. */
  onClose: () => void
  /** "Concluir". Sem ele, o mesmo que `onClose`. */
  onDone?: () => void
  onClear: () => void
  /** Sem ele, "Limpar tudo" desliga com `count` zero. */
  clearDisabled?: boolean
  /** Filtros ativos: contador do título e texto do rodapé. */
  count: number
  title?: string
  description?: string
  /** Nome da janela para leitor de tela, quando o título sozinho não basta. */
  label?: string
  /** Um cartão só, mas largo (muitas etiquetas). */
  wide?: boolean
  /** A tela só filtra no botão: ele diz "Aplicar". Sem isto cada escolha já vale e ele diz "Concluir". */
  needsApply?: boolean
  /** Botões a mais no rodapé, entre "Limpar tudo" e a ação (ex.: "Salvar filtro" do funil). */
  extraFooter?: ReactNode
  /**
   * `cards` (padrão): `children` são `D4FilterCard`.
   * `free`: a tela desenha o miolo inteiro, que ocupa a altura (Funil).
   */
  layout?: "cards" | "free"
  /**
   * Rodapé do Funil (protótipo `#dlg-b-filtros`): "N critérios · M negócios neste
   * funil" à esquerda e os botões Limpar tudo · Salvar filtro · Concluir.
   * `matchCount` ausente: só "N critérios".
   */
  funnelFoot?: { matchCount?: number | null }
  /**
   * Rodapé "N critérios · M <unidade>" sem mudar os botões (Inbox, protótipo `#dlg-q1-filtros`).
   * `total` ausente: só "N critérios" — nunca inventar o total.
   */
  criteriaFoot?: { total?: number | null; one: string; many: string; none: string }
  /** Computador: janela com largura e altura fixas (protótipo da Inbox, #dlg-q1-filtros) em vez de seguir o conteúdo. */
  windowed?: boolean
  /** Computador: folha de 420 px à direita. Só Contatos, como no protótipo; as demais telas abrem a janela central. */
  sheet?: boolean
  /**
   * Variante do Dashboard (protótipo `dlg` do d4-dash.js): uma coluna só, grupos sem cartão
   * (título e dica na mesma linha, etiquetas embaixo), busca no alto.
   */
  stacked?: boolean
  /** Só `stacked`: campo de busca do alto. */
  search?: { value: string; onChange: (value: string) => void; placeholder?: string; label?: string }
  /** Quantos filtros estão ativos aparece no subtítulo (no lugar de `description`) e sai do rodapé. */
  countInSubtitle?: boolean
  dialogRef?: Ref<HTMLDialogElement>
  children: ReactNode
}

export function filterCountLabel(count: number) {
  if (count <= 0) return "Nenhum filtro ativo"
  return count === 1 ? "1 filtro ativo" : `${count} filtros ativos`
}

export function D4FilterPanel({
  open,
  onClose,
  onDone = onClose,
  onClear,
  clearDisabled,
  count,
  title = "Filtros",
  description,
  label,
  wide = false,
  needsApply = false,
  extraFooter,
  layout = "cards",
  stacked = false,
  funnelFoot,
  criteriaFoot,
  windowed = false,
  sheet = false,
  search,
  countInSubtitle = false,
  dialogRef,
  children,
}: D4FilterPanelProps) {
  const free = layout === "free"
  // Celular: no rodapé, "Limpar tudo" e a ação dividem a linha. Só nas telas em que o protótipo desenha
  // o rodapé empilhado (Contatos, Dashboard, Inbox e Funil) a ação ocupa a linha de cima.
  const pileFoot = stacked || sheet || Boolean(funnelFoot) || Boolean(criteriaFoot)
  const clearOff = clearDisabled ?? count <= 0
  const body = (
    <>
      <DialogHeader>
        <DialogTitle className="d4-fp-title">
          {title}
          {count > 0 ? <span className="d4-count" aria-hidden="true">{count}</span> : null}
        </DialogTitle>
        {countInSubtitle ? (
          <DialogDescription role="status">{filterCountLabel(count)}</DialogDescription>
        ) : description ? (
          <DialogDescription>{description}</DialogDescription>
        ) : null}
      </DialogHeader>
      <DialogClose />
      {stacked && search ? (
        <label className="d4-fp-search">
          <IconSearch aria-hidden="true" />
          <span className="d4-sr">{search.label ?? "Pesquisar e filtrar"}</span>
          <input
            type="search"
            value={search.value}
            placeholder={search.placeholder ?? "Pesquisar e filtrar…"}
            onChange={(e) => search.onChange(e.target.value)}
          />
        </label>
      ) : null}
      {free ? <div className="d4-fp-free">{children}</div> : <div className="d4-fp-grid">{children}</div>}
      <DialogFooter className="d4-fp-foot">
        {funnelFoot ? (
          <p role="status" className="d4-fp-status d4-fp-n">
            <strong>{count}</strong> {count === 1 ? "critério" : "critérios"}
            {funnelFoot.matchCount != null ? (
              <span className="d4-meta">
                {" · "}
                {funnelFoot.matchCount === 0
                  ? "nenhum negócio"
                  : `${funnelFoot.matchCount.toLocaleString("pt-BR")} ${funnelFoot.matchCount === 1 ? "negócio" : "negócios"}`}{" "}
                neste funil
              </span>
            ) : null}
          </p>
        ) : criteriaFoot ? (
          <p role="status" className="d4-fp-status d4-fp-n">
            <strong>{count}</strong> {count === 1 ? "critério" : "critérios"}
            {criteriaFoot.total != null ? (
              <span className="d4-meta">
                {" · "}
                {criteriaFoot.total === 0
                  ? criteriaFoot.none
                  : `${criteriaFoot.total.toLocaleString("pt-BR")} ${criteriaFoot.total === 1 ? criteriaFoot.one : criteriaFoot.many}`}
              </span>
            ) : null}
          </p>
        ) : countInSubtitle ? null : (
          <p role="status" className="d4-fp-status">{filterCountLabel(count)}</p>
        )}
        <ButtonGlass
          type="button"
          variant="glass"
          data-d4-role="cancel"
          // aria-disabled (não `disabled`): o botão segura o foco depois de limpar, e o Esc continua valendo.
          aria-disabled={clearOff || undefined}
          onClick={() => { if (!clearOff) onClear() }}
        >
          Limpar tudo
        </ButtonGlass>
        {extraFooter}
        <ButtonGlass type="button" variant="primary" onClick={onDone}>
          {needsApply ? "Aplicar" : "Concluir"}
        </ButtonGlass>
      </DialogFooter>
    </>
  )
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogContent
        ref={dialogRef}
        aria-label={label}
        size={free && wide ? "2xl" : "md"}
        panelClassName={cn("d4-fp", free && "d4-fp-tall d4-dlg-tall", !free && wide && "d4-fp-wide", stacked && "d4-fp-stack", windowed && "d4-fp-win", sheet && "d4-fp-sheet", pileFoot && "d4-fp-pile")}
        bodyClassName={free ? "d4-fp-full" : undefined}
      >
        {body}
      </DialogContent>
    </Dialog>
  )
}

/** Um grupo de filtro em cartão. `count` > 0 pinta o cartão; `onClear` põe "Limpar" no canto enquanto ativo. */
export function D4FilterCard({
  title,
  badge,
  hint,
  icon,
  plain = false,
  count = 0,
  onClear,
  children,
}: {
  title: string
  /** Selo ao lado do título (ex.: `D4PendingBadge`). */
  badge?: ReactNode
  hint?: string
  icon?: ReactNode
  /** Sem caixa: só o título e as escolhas (protótipo: Contatos `.fl-set`, Dashboard `.dz-fg`). */
  plain?: boolean
  count?: number
  onClear?: () => void
  children: ReactNode
}) {
  const id = useId()
  return (
    <div
      role="group"
      tabIndex={-1}
      aria-labelledby={id}
      aria-describedby={hint ? `${id}-h` : undefined}
      className={cn("d4-fp-card", plain && "d4-fp-plain")}
      data-on={count > 0 ? "true" : undefined}
    >
      <div className="d4-fp-card-h">
        {icon ? <span className="d4-fp-ic" aria-hidden="true">{icon}</span> : null}
        <div className="d4-fp-card-t">
          {badge ? (
            <div className="d4-fp-card-tl">
              <h3 id={id}>{title}</h3>
              {badge}
            </div>
          ) : (
            <h3 id={id}>{title}</h3>
          )}
          {hint ? <p id={`${id}-h`}>{hint}</p> : null}
        </div>
        {onClear && count > 0 ? (
          <button
            type="button"
            className="d4-fp-clear"
            aria-label={`Limpar ${title}`}
            onClick={(e) => {
              // O botão some ao limpar: o foco fica no cartão.
              e.currentTarget.closest<HTMLElement>(".d4-fp-card")?.focus({ preventScroll: true })
              onClear()
            }}
          >
            Limpar
          </button>
        ) : null}
      </div>
      <div className="d4-fp-body">{children}</div>
    </div>
  )
}

/** Etiqueta de filtro: marcada = `aria-pressed`, fundo, contorno e ✓ (nunca só cor). */
export function D4FilterPill({
  selected,
  onClick,
  children,
  count,
  dot,
  dotColor,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
  count?: number
  dot?: string
  dotColor?: string
}) {
  return (
    <button type="button" className="d4-fp-pill" aria-pressed={selected} onClick={onClick}>
      {selected ? <IconCheck size={16} stroke={2.5} aria-hidden="true" /> : null}
      {dot || dotColor ? (
        <span className={cn("d4-fp-dot", dot)} style={dotColor ? { backgroundColor: dotColor } : undefined} aria-hidden="true" />
      ) : null}
      <span className="d4-fp-pill-t" title={typeof children === "string" ? children : undefined}>{children}</span>
      {typeof count === "number" ? <span className="d4-fp-pill-n">{count}</span> : null}
    </button>
  )
}

/** Linha de escolha: uma só (`radio`) ou várias (`checkbox`). */
export function D4FilterRow({
  kind,
  checked,
  onClick,
  children,
  trailing,
}: {
  kind: "radio" | "checkbox"
  checked: boolean
  onClick: () => void
  children: ReactNode
  trailing?: ReactNode
}) {
  return (
    <button type="button" role={kind} aria-checked={checked} className="d4-fp-row" onClick={onClick}>
      <span className="d4-fp-mark" data-kind={kind} aria-hidden="true">
        {checked ? kind === "checkbox" ? <IconCheck size={14} stroke={3} /> : <i /> : null}
      </span>
      <span className="d4-fp-row-t">{children}</span>
      {trailing}
    </button>
  )
}
