import React from "react";
import { AdminPage, Button, Card, Field, Input, Notice, Textarea, Toggle, getCsrfToken } from "@/Components/Admin/ui";

type SiteSettings = {
  site_name: string;
  support_email: string;
  contact_phone: string;
  business_address: string;
  logo_path: string;
  favicon_path: string;
  logo_url?: string | null;
  favicon_url?: string | null;
  maintenance_mode: boolean;
};

type Props = {
  siteSettings: SiteSettings;
};

const fileInputClass =
  "block w-full min-w-0 text-sm text-admin-muted file:mr-3 file:h-10 file:cursor-pointer file:rounded-xl file:border file:border-solid file:border-admin-line-strong file:bg-white file:px-3.5 file:text-sm file:font-semibold file:text-admin-ink hover:file:bg-admin-sunken";

/** One upload: the current picture beside the file chooser. */
function ImageUpload({
  id,
  label,
  accept,
  preview,
  previewAlt,
  onFile,
}: {
  id: string;
  label: string;
  accept: string;
  preview: string | null;
  previewAlt: string;
  onFile: (file: File | null) => void;
}) {
  return (
    <div className="flex items-center gap-4">
      <span className="flex h-16 w-20 shrink-0 items-center justify-center rounded-xl bg-admin-sunken p-2 sm:w-28">
        {preview ? (
          <img loading="lazy" decoding="async" src={preview} alt={previewAlt} className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-[13px] text-admin-muted">None yet</span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-admin-ink">
          {label}
        </label>
        <input id={id} type="file" accept={accept} onChange={(event) => onFile(event.target.files?.[0] || null)} className={fileInputClass} />
      </div>
    </div>
  );
}

export default function SiteSettingsPage({ siteSettings }: Props) {
  const [form, setForm] = React.useState<SiteSettings>(siteSettings);
  const [logoFile, setLogoFile] = React.useState<File | null>(null);
  const [faviconFile, setFaviconFile] = React.useState<File | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const logoPreview = React.useMemo(() => {
    if (!logoFile) return form.logo_url || null;
    return URL.createObjectURL(logoFile);
  }, [logoFile, form.logo_url]);

  const faviconPreview = React.useMemo(() => {
    if (!faviconFile) return form.favicon_url || null;
    return URL.createObjectURL(faviconFile);
  }, [faviconFile, form.favicon_url]);

  React.useEffect(() => {
    return () => {
      if (logoFile) URL.revokeObjectURL(logoPreview || "");
      if (faviconFile) URL.revokeObjectURL(faviconPreview || "");
    };
  }, [logoFile, faviconFile, logoPreview, faviconPreview]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const payload = new FormData();
      payload.append("site_name", form.site_name);
      payload.append("support_email", form.support_email || "");
      payload.append("contact_phone", form.contact_phone || "");
      payload.append("business_address", form.business_address || "");
      payload.append("maintenance_mode", form.maintenance_mode ? "1" : "0");
      if (logoFile) payload.append("logo", logoFile);
      if (faviconFile) payload.append("favicon", faviconFile);

      const response = await fetch("/admin/other/site-settings", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "X-CSRF-TOKEN": getCsrfToken(),
          "X-Requested-With": "XMLHttpRequest",
        },
        body: payload,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Unable to save site settings.");
      }

      if (data.site_settings) {
        setForm(data.site_settings as SiteSettings);
      }
      setLogoFile(null);
      setFaviconFile(null);
      setMessage(data.message || "Site settings saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save site settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage
      title="Site settings"
      description="Your shop's name, contact details and logo, as used on emails to customers."
      backHref="/admin/other"
      backLabel="Settings"
      width="narrow"
    >
      <form onSubmit={handleSave}>
        <Card>
          <div className="space-y-6">
            <div className="space-y-5">
              <Field label="Site name" htmlFor="site-name">
                <Input
                  id="site-name"
                  type="text"
                  value={form.site_name}
                  onChange={(event) => setForm((prev) => ({ ...prev, site_name: event.target.value }))}
                  required
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Support email" htmlFor="support-email" hint="Customer requests and replies go here." className="min-w-0">
                  <Input
                    id="support-email"
                    type="email"
                    value={form.support_email}
                    readOnly
                    title="All customer requests and replies go to this inbox."
                    className="!bg-admin-sunken !text-admin-muted"
                  />
                </Field>

                <Field label="Contact phone number" htmlFor="contact-phone" className="min-w-0">
                  <Input
                    id="contact-phone"
                    type="text"
                    value={form.contact_phone}
                    onChange={(event) => setForm((prev) => ({ ...prev, contact_phone: event.target.value }))}
                  />
                </Field>
              </div>

              <Field label="Business address" htmlFor="business-address" hint="Saved for your records. It is not shown anywhere yet.">
                <Textarea
                  id="business-address"
                  value={form.business_address}
                  onChange={(event) => setForm((prev) => ({ ...prev, business_address: event.target.value }))}
                  rows={3}
                />
              </Field>
            </div>

            <div className="space-y-5 border-t border-admin-line pt-6">
              <ImageUpload
                id="site-logo"
                label="Logo"
                accept=".png,.jpg,.jpeg,.webp,.svg"
                preview={logoPreview}
                previewAlt="Site logo preview"
                onFile={setLogoFile}
              />
              <ImageUpload
                id="site-favicon"
                label="Browser tab icon (not used by the shop yet)"
                accept=".ico,.png,.svg"
                preview={faviconPreview}
                previewAlt="Favicon preview"
                onFile={setFaviconFile}
              />
            </div>

            <div className="border-t border-admin-line pt-6">
              <Toggle
                checked={form.maintenance_mode}
                onChange={(next) => setForm((prev) => ({ ...prev, maintenance_mode: next }))}
                label="Maintenance mode"
                description="Not connected yet. Your shop stays open even when this is on."
              />
            </div>

            {message ? <Notice tone="success">{message}</Notice> : null}
            {error ? <Notice tone="error">{error}</Notice> : null}

            <div className="flex justify-end border-t border-admin-line pt-5">
              <Button type="submit" variant="primary" size="md" loading={saving} className="w-full sm:w-auto">
                {saving ? "Saving..." : "Save site settings"}
              </Button>
            </div>
          </div>
        </Card>
      </form>
    </AdminPage>
  );
}
