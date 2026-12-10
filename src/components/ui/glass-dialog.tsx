"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type { ReactElement, ReactNode } from "react";

type GlassDialogProps = {
  trigger: ReactElement;
  title: string;
  description: string;
  children: ReactNode;
};

export function GlassDialog({
  trigger,
  title,
  description,
  children,
}: GlassDialogProps) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Overlay className="glass-dialog-overlay" />
      <Dialog.Content className="glass-panel glass-dialog">
        <Dialog.Title className="glass-dialog-title">{title}</Dialog.Title>
        <Dialog.Description className="glass-dialog-description">
          {description}
        </Dialog.Description>
        <div className="glass-dialog-actions">{children}</div>
      </Dialog.Content>
    </Dialog.Root>
  );
}

export const GlassDialogClose = Dialog.Close;
