import { cn } from "@/lib/utils"

interface GlassCardProps {
  children: React.ReactNode
  className?: string
  variant?: 'default' | 'strong' | 'subtle' | 'overlay' | 'panel' | 'base'
}

const variantClasses = {
  default: 'bg-[var(--glass-bg)]',
  strong: 'bg-[var(--glass-bg-strong)]',
  subtle: 'bg-[var(--glass-bg-subtle)]',
  overlay: 'bg-[var(--glass-bg-overlay)]',
  panel: 'bg-[var(--glass-bg-panel)]',
  base: 'bg-[var(--glass-bg-base)]',
}

export function GlassCard({ children, className, variant = 'strong' }: GlassCardProps) {
  return (
    <div
      data-d4-part="gcard"
      data-d4-v={variant}
      className={cn(
        "rounded-[var(--radius-xl)] border border-[var(--glass-border)] backdrop-blur-md shadow-[var(--glass-shadow)]",
        variantClasses[variant],
        className
      )}
    >
      {children}
    </div>
  )
}
