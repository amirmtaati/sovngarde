"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { type ReactElement, type ReactNode, useContext } from "react";
import { SkyTheme } from "@/components/sky/sky-theme";

type GlassDialogProps = {
  trigger: ReactElement;
  title: string;
  description: string;
  children: ReactNode;
  open?: boolean;
  portal?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function GlassDialog({
  trigger,
  title,
  description,
  children,
  open,
  portal = false,
  onOpenChange,
}: GlassDialogProps) {
  const { theme } = useContext(SkyTheme);
  const content = (
    <>
      <Dialog.Overlay className="glass-dialog-overlay" />
      <Dialog.Content
        className="glass-panel glass-dialog"
        data-theme={portal ? theme : undefined}
      >
        <Dialog.Title className="glass-dialog-title">{title}</Dialog.Title>
        <Dialog.Description className="glass-dialog-description">
          {description}
        </Dialog.Description>
        <div className="glass-dialog-actions">{children}</div>
      </Dialog.Content>
    </>
  );
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      {portal ? <Dialog.Portal>{content}</Dialog.Portal> : content}
    </Dialog.Root>
  );
}

export const GlassDialogClose = Dialog.Close;
