import React from "react";
import { ArrowLeft, ArrowRight, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { Button, IconButton } from "@/Components/Admin/ui";
import { Panel } from "./Panel";
import type { DesignEditor } from "./useDesignEditor";
import type { LogoKind } from "./types";

type Props = { editor: DesignEditor; maxHeroSlides: number };

const ACCEPT_LOGO = ".png,.jpg,.jpeg,.webp,.svg";
const ACCEPT_PHOTO = ".png,.jpg,.jpeg,.webp";

export default function ImagesPanel({ editor, maxHeroSlides }: Props) {
  const heroInput = React.useRef<HTMLInputElement | null>(null);
  const usingDefaultHero = editor.draft.hero.length === 0;

  return (
    <Panel title="Pictures" description="Your logos and the homepage slideshow.">
      <div className="divide-y divide-admin-line">
        <LogoRow editor={editor} kind="navLogo" label="Top menu logo" hint="A PNG or SVG with a see-through background works best." dark={false} />
        <LogoRow editor={editor} kind="footerLogo" label="Footer logo" hint="Sits on the gold footer, so a white version reads best." dark />

        <div className="pt-5">
          <p className="text-[15px] font-medium text-admin-ink">Homepage slideshow</p>
          <p className="mt-0.5 text-[13px] text-admin-muted">
            Up to {maxHeroSlides} wide pictures, ideally 1920 × 1080.
            {usingDefaultHero ? " You are using the built-in Bear Lane slides." : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => heroInput.current?.click()} disabled={editor.heroRoom === 0} icon={<Plus className="h-4 w-4" />}>
              Add pictures
            </Button>
            {!usingDefaultHero ? (
              <Button variant="ghost" onClick={editor.clearHero} icon={<RotateCcw className="h-4 w-4" />}>
                Use default slides
              </Button>
            ) : null}
            <input
              ref={heroInput}
              type="file"
              accept={ACCEPT_PHOTO}
              multiple
              className="hidden"
              onChange={(event) => {
                if (event.target.files?.length) editor.addHeroFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </div>

          {!usingDefaultHero ? (
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
              {editor.draft.hero.map((slide, index) => {
                const src = editor.previewDesign.images.hero_slides[index];
                return (
                  <li key={slide.id} className="min-w-0">
                    <div className="relative overflow-hidden rounded-xl bg-admin-sunken">
                      <img src={src} alt={`Hero slide ${index + 1}`} className="aspect-video w-full object-cover" />
                      <span className="absolute left-1.5 top-1.5 rounded-md bg-black/60 px-1.5 text-[13px] font-semibold text-white">{index + 1}</span>
                    </div>
                    <div className="mt-2 flex gap-1">
                      <IconButton label="Move earlier" disabled={index === 0} onClick={() => editor.moveHero(slide.id, -1)}>
                        <ArrowLeft className="h-4 w-4" />
                      </IconButton>
                      <IconButton label="Move later" disabled={index === editor.draft.hero.length - 1} onClick={() => editor.moveHero(slide.id, 1)}>
                        <ArrowRight className="h-4 w-4" />
                      </IconButton>
                      <IconButton
                        label="Remove slide"
                        onClick={() => editor.removeHero(slide.id)}
                        className="ml-auto !border-transparent !text-admin-muted hover:!bg-admin-danger-tint hover:!text-admin-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </div>
    </Panel>
  );
}

function LogoRow({ editor, kind, label, hint, dark }: { editor: DesignEditor; kind: LogoKind; label: string; hint: string; dark: boolean }) {
  const input = React.useRef<HTMLInputElement | null>(null);
  const logo = editor.draft[kind];
  const isCustom = Boolean(logo.file) || (Boolean(logo.url) && !logo.reset);

  return (
    <div className="py-5 first:pt-0">
      <div className="flex items-center gap-3">
        <span className={`flex h-14 w-28 shrink-0 items-center justify-center rounded-xl p-2 ${dark ? "bg-admin-gold" : "border border-admin-line bg-white"}`}>
          <img src={editor.logoPreviewUrl(kind)} alt={`${label} preview`} className="max-h-full max-w-full object-contain" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium text-admin-ink">{label}</p>
          <p className="text-[13px] text-admin-muted">{hint}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => input.current?.click()} icon={<Upload className="h-4 w-4" />}>
          {isCustom ? "Replace" : "Upload"}
        </Button>
        {isCustom ? (
          <Button variant="ghost" onClick={() => editor.resetLogo(kind)} icon={<RotateCcw className="h-4 w-4" />}>
            Use default
          </Button>
        ) : null}
        <input
          ref={input}
          type="file"
          accept={ACCEPT_LOGO}
          className="hidden"
          onChange={(event) => {
            editor.setLogoFile(kind, event.target.files?.[0] ?? null);
            event.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
