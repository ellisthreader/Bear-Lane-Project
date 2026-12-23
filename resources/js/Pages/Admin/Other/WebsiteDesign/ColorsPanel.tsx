import React from "react";
import { AlertTriangle } from "lucide-react";
import { SectionLabel } from "@/Components/Admin/ui";
import { contrastRatio, isHexColor } from "@/Theme/colorMath.js";
import type { SiteDesignColors } from "@/Theme/siteDesign";
import { Panel } from "./Panel";

type Props = {
  colors: SiteDesignColors;
  onChange: (key: keyof SiteDesignColors, value: string) => void;
  onApplyPreset: (colors: SiteDesignColors) => void;
};

const FIELDS: Array<{ key: keyof SiteDesignColors; label: string; hint: string }> = [
  { key: "accent", label: "Brand colour", hint: "Buttons, highlights and links." },
  { key: "text", label: "Text colour", hint: "Headings and writing." },
  { key: "surface", label: "Background tint", hint: "Page and card backgrounds." },
];

const PRESETS: Array<{ name: string; colors: SiteDesignColors }> = [
  { name: "Classic Gold", colors: { accent: "#C6A75E", text: "#2D2515", surface: "#FFFCF4" } },
  { name: "Midnight", colors: { accent: "#3B5BA9", text: "#141B2D", surface: "#F6F8FC" } },
  { name: "Forest", colors: { accent: "#3F7D5A", text: "#1C2B22", surface: "#F5FAF6" } },
  { name: "Rose", colors: { accent: "#C25E7A", text: "#2E1A22", surface: "#FFF6F8" } },
  { name: "Slate", colors: { accent: "#5B6B7F", text: "#1F242B", surface: "#F7F8FA" } },
  { name: "Terracotta", colors: { accent: "#C0623B", text: "#2B1D16", surface: "#FFF8F3" } },
];

export default function ColorsPanel({ colors, onChange, onApplyPreset }: Props) {
  const contrast = isHexColor(colors.text) && isHexColor(colors.surface) ? contrastRatio(colors.text, colors.surface) : 21;
  const lowContrast = contrast < 4.5;

  return (
    <Panel title="Colours" description="Every shade on the site follows these.">
      <div className="space-y-6">
        <div className="divide-y divide-admin-line">
          {FIELDS.map((field) => (
            <ColorField key={field.key} label={field.label} hint={field.hint} value={colors[field.key]} onChange={(value) => onChange(field.key, value)} />
          ))}
        </div>

        {lowContrast ? (
          <p className="flex items-start gap-2.5 rounded-xl bg-admin-warn-tint px-4 py-3 text-sm text-admin-warn">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            Text and background are close in tone, so writing may be hard to read. Try darker text or a lighter background.
          </p>
        ) : null}

        <div>
          <SectionLabel className="mb-2">Ready-made palettes</SectionLabel>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => {
              const active = (Object.keys(preset.colors) as Array<keyof SiteDesignColors>).every(
                (key) => preset.colors[key].toUpperCase() === colors[key].toUpperCase(),
              );
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => onApplyPreset(preset.colors)}
                  aria-pressed={active}
                  className={`inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold ${
                    active
                      ? "border-admin-ink bg-admin-sunken text-admin-ink"
                      : "border-admin-line-strong bg-white text-admin-body hover:bg-admin-sunken"
                  }`}
                >
                  <span className="flex -space-x-1">
                    <span className="h-4 w-4 rounded-full border border-white" style={{ background: preset.colors.accent }} />
                    <span className="h-4 w-4 rounded-full border border-white" style={{ background: preset.colors.text }} />
                    <span className="h-4 w-4 rounded-full border border-white" style={{ background: preset.colors.surface }} />
                  </span>
                  {preset.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function ColorField({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (value: string) => void }) {
  const [text, setText] = React.useState(value);
  React.useEffect(() => setText(value), [value]);

  const commitText = (next: string) => {
    const candidate = next.trim().startsWith("#") ? next.trim() : `#${next.trim()}`;
    if (isHexColor(candidate)) onChange(candidate.toUpperCase());
    else setText(value);
  };

  return (
    <label className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-admin-line-strong" style={{ background: value }}>
        <input
          type="color"
          value={isHexColor(value) ? value : "#000000"}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label={`${label} picker`}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-admin-ink">{label}</span>
        <span className="block text-[13px] text-admin-muted">{hint}</span>
      </span>
      <input
        type="text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={(event) => commitText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commitText((event.target as HTMLInputElement).value);
        }}
        spellCheck={false}
        className="h-10 w-[6.5rem] shrink-0 rounded-xl border border-admin-line-strong bg-white px-2.5 font-mono text-base uppercase text-admin-ink focus:border-admin-gold focus:outline-none focus:ring-2 focus:ring-admin-gold/30 sm:text-sm"
        aria-label={`${label} hex value`}
      />
    </label>
  );
}
