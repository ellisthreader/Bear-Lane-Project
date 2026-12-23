import React from "react";
import { AdminPage, Button, Card, Field, Input, Notice, getCsrfToken } from "@/Components/Admin/ui";

type PricingTier = {
  text_price: number;
  clipart_price: number;
  image_price: number;
  per_side_price: number;
};

type Props = {
  pricing: {
    printing: PricingTier;
  };
};

type FormState = Props["pricing"];

const fieldMeta: Array<{ key: keyof PricingTier; label: string }> = [
  { key: "text_price", label: "Each piece of text" },
  { key: "clipart_price", label: "Each clipart" },
  { key: "image_price", label: "Each uploaded image" },
  { key: "per_side_price", label: "Each side with a design" },
];

export default function Prices({ pricing }: Props) {
  const [form, setForm] = React.useState<FormState>(pricing);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const setTierValue = (tier: keyof FormState, key: keyof PricingTier, value: string) => {
    const parsed = Number(value);
    setForm((prev) => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        [key]: Number.isFinite(parsed) ? parsed : 0,
      },
    }));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/admin/other/prices", {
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
        throw new Error(payload.message || "Unable to save pricing.");
      }

      if (payload.pricing) {
        setForm(payload.pricing as FormState);
      }
      setMessage(payload.message || "Pricing saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save pricing.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage
      title="Prices"
      description="What you charge for printing a customer's design."
      backHref="/admin/other"
      backLabel="Settings"
      width="narrow"
    >
      <form onSubmit={handleSave}>
        <Card title="Printing" description="These are added to the product price in the design editor.">
          <div className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              {fieldMeta.map((field) => (
                <Field key={field.key} label={field.label} htmlFor={field.key} className="min-w-0">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-admin-muted">£</span>
                    <Input
                      id={field.key}
                      type="number"
                      min={0}
                      step="0.01"
                      value={form.printing[field.key]}
                      onChange={(event) => setTierValue("printing", field.key, event.target.value)}
                      className="pl-8"
                    />
                  </div>
                </Field>
              ))}
            </div>

            {message ? <Notice tone="success">{message}</Notice> : null}
            {error ? <Notice tone="error">{error}</Notice> : null}

            <div className="flex justify-end border-t border-admin-line pt-5">
              <Button type="submit" variant="primary" size="md" loading={saving} className="w-full sm:w-auto">
                {saving ? "Saving..." : "Save prices"}
              </Button>
            </div>
          </div>
        </Card>
      </form>
    </AdminPage>
  );
}
