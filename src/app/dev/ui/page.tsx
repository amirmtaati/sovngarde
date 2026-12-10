import type { Metadata } from "next";
import Link from "next/link";
import { GlassButton } from "@/components/ui/glass-button";
import { GlassDialog, GlassDialogClose } from "@/components/ui/glass-dialog";
import { en } from "@/copy/en";

const copy = en.uiPreview;

export const metadata: Metadata = {
  title: `${copy.title} · ${en.name}`,
};

export default function UiPreviewPage() {
  return (
    <main className="ui-preview mx-auto grid w-full max-w-3xl content-start px-6 pb-12">
      <Link href="/" className="ui-preview-home">
        {copy.back}
      </Link>
      <h1>{copy.title}</h1>
      <section
        className="glass-panel ui-preview-panel"
        aria-label={copy.glassPanel}
      >
        <h2>{copy.glassPanel}</h2>
        <p>{copy.glassDescription}</p>
      </section>
      <section className="ui-preview-controls" aria-label={copy.controls}>
        <GlassDialog
          trigger={<GlassButton>{copy.open}</GlassButton>}
          title={copy.dialogTitle}
          description={copy.dialogDescription}
        >
          <GlassDialogClose asChild>
            <GlassButton variant="quiet">{copy.close}</GlassButton>
          </GlassDialogClose>
        </GlassDialog>
        <GlassButton disabled variant="quiet">
          {copy.disabled}
        </GlassButton>
      </section>
    </main>
  );
}
