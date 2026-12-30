"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/**
 * Mesma forma de `ConfirmOptions` de `@/components/ui/confirm-dialog`, para
 * que um call site possa trocar entre o hook local e este (via Provider) sem
 * reescrever as opções: `description` aceita ReactNode e `destructive` é
 * aceito como alias de `variant: "destructive"`.
 */
type ConfirmOptions = {
  title?: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  /** Alias de `variant: "destructive"` (chamadas no estilo do confirm-dialog). */
  destructive?: boolean;
  /** Só D4: o que acontece ao confirmar (lista no modo destrutivo). */
  consequences?: React.ReactNode[];
  /** Só D4: conteúdo abaixo da lista (a mesma opção do confirm-dialog). */
  extra?: React.ReactNode;
  /** Só D4: ícone de contexto no quadrado ao lado do título (com `model2`). */
  icon?: React.ReactNode;
  /** Só D4: janela com o ícone de contexto mesmo sem `consequences`. */
  model2?: boolean;
  /** Só D4: X "Fechar" na janela com ícone. */
  closeButton?: boolean;
  /** Só D4: Cancelar cinza em janela não destrutiva (o padrão é sem fundo). */
  softCancel?: boolean;
  /** Só D4: texto exato a digitar para liberar o botão (ação em massa). */
  typeToConfirm?: string;
};

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function useConfirm(): ConfirmFn {
  const fn = useContext(ConfirmContext);
  if (!fn) throw new Error("useConfirm must be used within ConfirmProvider");
  return fn;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const d4 = useUiD4Active();
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<ConfirmOptions>({
    description: "",
  });

  const [turn, setTurn] = useState(0);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    // D4: o confirm anterior ainda aberto não fica pendurado.
    if (d4) resolveRef.current?.(false);
    setOpts(options);
    setTurn((t) => t + 1);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, [d4]);

  function handleResult(result: boolean) {
    setOpen(false);
    resolveRef.current?.(result);
    resolveRef.current = null;
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {d4 ? (
        <ConfirmDialogD4
          open={open}
          turn={turn}
          title={opts.title ?? "Confirmação"}
          description={opts.description}
          confirmLabel={opts.confirmLabel}
          cancelLabel={opts.cancelLabel}
          destructive={opts.variant === "destructive" || opts.destructive}
          consequences={opts.consequences}
          extra={opts.extra}
          icon={opts.icon}
          model2={opts.model2}
          closeButton={opts.closeButton}
          softCancel={opts.softCancel}
          typeToConfirm={opts.typeToConfirm}
          onCancel={() => handleResult(false)}
          onConfirm={() => handleResult(true)}
        />
      ) : (
      <AlertDialog open={open} onOpenChange={(v) => !v && handleResult(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {opts.title ?? "Confirmação"}
            </AlertDialogTitle>
            <AlertDialogDescription>{opts.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => handleResult(false)}>
              {opts.cancelLabel ?? "Cancelar"}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => handleResult(true)}
              variant={
                opts.variant === "destructive" || opts.destructive
                  ? "destructive"
                  : "default"
              }
            >
              {opts.confirmLabel ?? "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      )}
    </ConfirmContext.Provider>
  );
}
