"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

type AlertDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
};

function AlertDialog({ open, onOpenChange, children }: AlertDialogProps) {
  const d4 = useUiD4Active();
  return (
    // Só D4: confirmação não fecha clicando no fundo (Esc e Cancelar continuam).
    <Dialog open={open} onOpenChange={onOpenChange} dismissOnOutside={d4 ? false : undefined}>
      {children}
    </Dialog>
  );
}

function AlertDialogContent({
  children,
  className,
  size = "sm",
  ...props
}: React.ComponentProps<typeof DialogContent>) {
  const d4 = useUiD4Active();
  return (
    <DialogContent size={size} panelClassName={cn(className)} {...(d4 ? { role: "alertdialog" } : null)} {...props}>
      {children}
    </DialogContent>
  );
}

function AlertDialogHeader({ children, ...props }: React.ComponentProps<typeof DialogHeader>) {
  return <DialogHeader {...props}>{children}</DialogHeader>;
}

function AlertDialogTitle({ children, ...props }: React.ComponentProps<typeof DialogTitle>) {
  return <DialogTitle {...props}>{children}</DialogTitle>;
}

function AlertDialogDescription({ children, ...props }: React.ComponentProps<typeof DialogDescription>) {
  return <DialogDescription {...props}>{children}</DialogDescription>;
}

function AlertDialogFooter({ children, ...props }: React.ComponentProps<typeof DialogFooter>) {
  return <DialogFooter {...props}>{children}</DialogFooter>;
}

function AlertDialogCancel({ children, onClick, ...props }: React.ComponentProps<typeof Button>) {
  const d4 = useUiD4Active();
  // Só D4: pele de botão secundário e foco inicial no lado seguro.
  const d4Props = d4 ? { "data-d4-variant": "glass", "data-autofocus": "" } : null;
  return (
    <Button type="button" variant="outline" onClick={onClick} {...d4Props} {...props}>
      {children}
    </Button>
  );
}

function AlertDialogAction({ children, onClick, ...props }: React.ComponentProps<typeof Button>) {
  const d4 = useUiD4Active();
  const d4Props = d4 ? { "data-d4-variant": props.variant === "destructive" ? "danger" : "primary" } : null;
  return (
    <Button type="button" onClick={onClick} {...d4Props} {...props}>
      {children}
    </Button>
  );
}

export {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
};
