/** Nova interface: não lidas na aba "Conversa" do Flow e do painel do negócio (protótipo `dealTabCount`). */
export function D4UnreadCount({ count }: { count?: number | null }) {
  if (!count || count < 0) return null
  return (
    <span className="d4-count" role="img" aria-label={count === 1 ? "1 mensagem não lida" : `${count} mensagens não lidas`}>
      {count > 99 ? "99+" : count}
    </span>
  )
}
