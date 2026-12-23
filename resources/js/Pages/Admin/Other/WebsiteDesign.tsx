import React from "react";
import { RotateCcw } from "lucide-react";
import { AdminPage, Button, Notice, SaveBar } from "@/Components/Admin/ui";
import ColorsPanel from "./WebsiteDesign/ColorsPanel";
import FontsPanel from "./WebsiteDesign/FontsPanel";
import ImagesPanel from "./WebsiteDesign/ImagesPanel";
import LivePreview from "./WebsiteDesign/LivePreview";
import { useDesignEditor } from "./WebsiteDesign/useDesignEditor";
import type { DesignDefaults, ServerDesign } from "./WebsiteDesign/types";

type Props = {
  design: ServerDesign;
  defaults: DesignDefaults;
  maxHeroSlides: number;
};

export default function WebsiteDesignPage({ design, defaults, maxHeroSlides }: Props) {
  const editor = useDesignEditor(design, defaults, maxHeroSlides);

  React.useEffect(() => {
    if (!editor.isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [editor.isDirty]);

  return (
    <AdminPage
      title="Website design"
      description="Colours, fonts and pictures. Customers see changes once you publish."
      backHref="/admin/other"
      backLabel="Settings"
      width="wide"
      actions={
        <Button size="md" onClick={editor.resetToDefaults} icon={<RotateCcw className="h-4 w-4" />}>
          Reset to defaults
        </Button>
      }
    >
      {editor.message ? <Notice tone="success">{editor.message}</Notice> : null}
      {editor.error ? <Notice tone="error">{editor.error}</Notice> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <ColorsPanel colors={editor.draft.colors} onChange={editor.setColor} onApplyPreset={editor.setColors} />
          <FontsPanel fonts={editor.draft.fonts} onChange={editor.setFont} />
          <ImagesPanel editor={editor} maxHeroSlides={maxHeroSlides} />
        </div>
        <div className="min-w-0 xl:sticky xl:top-6 xl:self-start">
          <LivePreview design={editor.previewDesign} />
        </div>
      </div>

      <SaveBar
        dirty={editor.isDirty}
        saving={editor.saving}
        onSave={editor.save}
        label="Save & publish"
        note="Only the preview shows these until you save."
      />
    </AdminPage>
  );
}
