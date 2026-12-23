import React from "react";
import { AdminPage, Button, Card, Field, Input, Notice, Select, Toggle, getCsrfToken } from "@/Components/Admin/ui";

type TaxSettings = {
  enabled: boolean;
  rate_percent: number;
  price_mode: "inclusive" | "exclusive";
};

type Props = {
  taxSettings: TaxSettings;
};

export default function TaxSettingsPage({ taxSettings }: Props) {
  const [form, setForm] = React.useState<TaxSettings>(taxSettings);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/admin/other/tax-settings", {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-CSRF-TOKEN": getCsrfToken(),
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(form),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.message || "Unable to save tax settings.");
      }

      if (payload.tax_settings) {
        setForm(payload.tax_settings as TaxSettings);
      }
      setMessage(payload.message || "Tax settings saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save tax settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage title="Tax" description="VAT worked out at checkout." backHref="/admin/other" backLabel="Settings" width="narrow">
      <form onSubmit={handleSave}>
        <Card>
          <div className="space-y-6">
            <Toggle
              checked={form.enabled}
              onChange={(next) => setForm((prev) => ({ ...prev, enabled: next }))}
              label="Charge tax"
              description="Apply the rate below to checkout totals."
            />

            <div className="grid gap-5 border-t border-admin-line pt-6 sm:grid-cols-2">
              <Field label="Tax rate (%)" htmlFor="tax-rate" className="min-w-0">
                <Input
                  id="tax-rate"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={form.rate_percent}
                  onChange={(event) => setForm((prev) => ({ ...prev, rate_percent: Number(event.target.value) || 0 }))}
                />
              </Field>

              <Field label="Your product prices" htmlFor="tax-mode" className="min-w-0">
                <Select
                  id="tax-mode"
                  value={form.price_mode}
                  onChange={(event) => setForm((prev) => ({ ...prev, price_mode: event.target.value as "inclusive" | "exclusive" }))}
                >
                  <option value="exclusive">Tax is added on top</option>
                  <option value="inclusive">Tax is already included</option>
                </Select>
              </Field>
            </div>

            {message ? <Notice tone="success">{message}</Notice> : null}
            {error ? <Notice tone="error">{error}</Notice> : null}

            <div className="flex justify-end border-t border-admin-line pt-5">
              <Button type="submit" variant="primary" size="md" loading={saving} className="w-full sm:w-auto">
                {saving ? "Saving..." : "Save tax settings"}
              </Button>
            </div>
          </div>
        </Card>
      </form>
    </AdminPage>
  );
}
