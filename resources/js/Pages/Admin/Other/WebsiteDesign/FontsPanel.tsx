import React from "react";
import { Field, Select } from "@/Components/Admin/ui";
import { FONT_OPTIONS, ensureGoogleFontsLoaded, findFont } from "@/Theme/fonts";
import type { SiteDesignFonts } from "@/Theme/siteDesign";
import { Panel } from "./Panel";

type Props = {
  fonts: SiteDesignFonts;
  onChange: (key: keyof SiteDesignFonts, value: string) => void;
};

const FIELDS: Array<{ key: keyof SiteDesignFonts; label: string; sample: string; sampleClass: string }> = [
  { key: "heading", label: "Headings", sample: "Design-led products that build brand trust", sampleClass: "text-xl font-bold" },
  { key: "body", label: "Body text", sample: "Premium heavyweight cotton with custom front and sleeve print, made to order.", sampleClass: "text-[15px]" },
];

export default function FontsPanel({ fonts, onChange }: Props) {
  const heading = findFont(fonts.heading);
  const body = findFont(fonts.body);

  React.useEffect(() => {
    ensureGoogleFontsLoaded(document, [heading, body]);
  }, [heading, body]);

  return (
    <Panel title="Fonts" description="The lettering for headings and writing.">
      <div className="space-y-6">
        {FIELDS.map((field) => {
          const font = findFont(fonts[field.key]);
          return (
            <div key={field.key} className="min-w-0">
              <Field label={field.label} htmlFor={`font-${field.key}`}>
                <Select id={`font-${field.key}`} value={font.name} onChange={(event) => onChange(field.key, event.target.value)}>
                  <optgroup label="Default">
                    {FONT_OPTIONS.filter((option) => option.category === "system").map((option) => (
                      <option key={option.name} value={option.name}>{option.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Sans serif">
                    {FONT_OPTIONS.filter((option) => option.category === "sans").map((option) => (
                      <option key={option.name} value={option.name}>{option.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Serif">
                    {FONT_OPTIONS.filter((option) => option.category === "serif").map((option) => (
                      <option key={option.name} value={option.name}>{option.label}</option>
                    ))}
                  </optgroup>
                </Select>
              </Field>
              <p className={`mt-3 truncate text-admin-ink ${field.sampleClass}`} style={{ fontFamily: font.stack }}>
                {field.sample}
              </p>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
