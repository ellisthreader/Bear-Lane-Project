import React from "react";
import { Pencil, Percent, Plus, Trash2 } from "lucide-react";
import {
  AdminPage,
  Button,
  Card,
  Chip,
  Dialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  Notice,
  Select,
  Toggle,
  getCsrfToken,
} from "@/Components/Admin/ui";

type DiscountCode = {
  id: number;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  expiry_date: string | null;
  usage_limit: number | null;
  times_used: number;
  minimum_order_value: number;
  active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
};

type DiscountCodeForm = {
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  expiry_date: string;
  usage_limit: string;
  minimum_order_value: number;
  active: boolean;
};

type Props = {
  discountCodes: DiscountCode[];
};

const FORM_ID = "discount-code-form";

const emptyForm: DiscountCodeForm = {
  code: "",
  discount_type: "percent",
  discount_value: 10,
  expiry_date: "",
  usage_limit: "",
  minimum_order_value: 0,
  active: true,
};

const toForm = (item: DiscountCode): DiscountCodeForm => ({
  code: item.code,
  discount_type: item.discount_type,
  discount_value: item.discount_value,
  expiry_date: item.expiry_date || "",
  usage_limit: item.usage_limit ? String(item.usage_limit) : "",
  minimum_order_value: item.minimum_order_value,
  active: item.active,
});

const toPayload = (form: DiscountCodeForm) => ({
  code: form.code.trim().toUpperCase(),
  discount_type: form.discount_type,
  discount_value: form.discount_value,
  expiry_date: form.expiry_date || null,
  usage_limit: form.usage_limit.trim() ? Number(form.usage_limit) : null,
  minimum_order_value: form.minimum_order_value,
  active: form.active,
});

async function requestJson(url: string, options: RequestInit) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-CSRF-TOKEN": getCsrfToken(),
      "X-Requested-With": "XMLHttpRequest",
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || "Request failed.");
  }

  return payload as any;
}

const gives = (item: DiscountCode) =>
  item.discount_type === "percent" ? `${item.discount_value}% off` : `£${item.discount_value.toFixed(2)} off`;

const minimum = (item: DiscountCode) =>
  item.minimum_order_value > 0 ? `Minimum order £${item.minimum_order_value.toFixed(2)}` : "No minimum order";

const usage = (item: DiscountCode) => {
  const times = item.times_used === 1 ? "time" : "times";
  return item.usage_limit ? `Used ${item.times_used} of ${item.usage_limit} times` : `Used ${item.times_used} ${times}, no limit`;
};

const expiry = (item: DiscountCode) => {
  if (!item.expiry_date) return "No expiry";
  const date = new Date(`${item.expiry_date}T00:00:00`);
  if (Number.isNaN(date.getTime())) return `Expires ${item.expiry_date}`;
  return `Expires ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
};

export default function DiscountCodes({ discountCodes }: Props) {
  const [codes, setCodes] = React.useState<DiscountCode[]>(discountCodes);
  const [createForm, setCreateForm] = React.useState<DiscountCodeForm>(emptyForm);
  const [creating, setCreating] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [editingForm, setEditingForm] = React.useState<DiscountCodeForm>(emptyForm);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const isEditing = editingId !== null;
  const dialogOpen = creating || isEditing;

  const startCreating = () => {
    setCreating(true);
    setError(null);
    setMessage(null);
  };

  const startEditing = (item: DiscountCode) => {
    setEditingId(item.id);
    setEditingForm(toForm(item));
    setError(null);
    setMessage(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingForm(emptyForm);
  };

  const closeDialog = () => {
    setCreating(false);
    cancelEditing();
    setError(null);
  };

  const createCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const payload = await requestJson("/admin/other/discount-codes", {
        method: "POST",
        body: JSON.stringify(toPayload(createForm)),
      });

      setCodes((prev) => [payload.discount_code as DiscountCode, ...prev]);
      setCreateForm(emptyForm);
      setCreating(false);
      setMessage(payload.message || "Discount code created.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create discount code.");
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async () => {
    if (!editingId) return;

    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const payload = await requestJson(`/admin/other/discount-codes/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify(toPayload(editingForm)),
      });

      const updated = payload.discount_code as DiscountCode;
      setCodes((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setEditingId(null);
      setMessage(payload.message || "Discount code updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update discount code.");
    } finally {
      setSaving(false);
    }
  };

  const deleteCode = async (id: number) => {
    const confirmed = window.confirm("Delete this discount code?");
    if (!confirmed) return;

    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const payload = await requestJson(`/admin/other/discount-codes/${id}`, {
        method: "DELETE",
      });

      setCodes((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) cancelEditing();
      setMessage(payload.message || "Discount code deleted.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to delete discount code.");
    } finally {
      setSaving(false);
    }
  };

  const renderFormFields = (form: DiscountCodeForm, setForm: React.Dispatch<React.SetStateAction<DiscountCodeForm>>) => (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Code" htmlFor="discount-code" className="min-w-0 sm:col-span-2">
        <Input
          id="discount-code"
          type="text"
          value={form.code}
          onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value.toUpperCase() }))}
          placeholder="SAVE10"
          required
        />
      </Field>
      <Field label="Type" htmlFor="discount-type" className="min-w-0">
        <Select
          id="discount-type"
          value={form.discount_type}
          onChange={(event) => setForm((prev) => ({ ...prev, discount_type: event.target.value as "percent" | "fixed" }))}
        >
          <option value="percent">Percentage</option>
          <option value="fixed">Fixed amount (£)</option>
        </Select>
      </Field>
      <Field label={form.discount_type === "percent" ? "Percent off" : "Amount off (£)"} htmlFor="discount-value" className="min-w-0">
        <Input
          id="discount-value"
          type="number"
          min={0.01}
          step={form.discount_type === "percent" ? 1 : 0.01}
          value={form.discount_value}
          onChange={(event) => setForm((prev) => ({ ...prev, discount_value: Number(event.target.value) || 0 }))}
          required
        />
      </Field>
      <Field label="Expiry date" htmlFor="discount-expiry" hint="Optional" className="min-w-0">
        <Input
          id="discount-expiry"
          type="date"
          value={form.expiry_date}
          onChange={(event) => setForm((prev) => ({ ...prev, expiry_date: event.target.value }))}
          className="min-w-0"
        />
      </Field>
      <Field label="Usage limit" htmlFor="discount-limit" hint="Optional" className="min-w-0">
        <Input
          id="discount-limit"
          type="number"
          min={1}
          step={1}
          value={form.usage_limit}
          onChange={(event) => setForm((prev) => ({ ...prev, usage_limit: event.target.value }))}
          placeholder="No limit"
        />
      </Field>
      <Field label="Minimum order (£)" htmlFor="discount-minimum" className="min-w-0">
        <Input
          id="discount-minimum"
          type="number"
          min={0}
          step={0.01}
          value={form.minimum_order_value}
          onChange={(event) => setForm((prev) => ({ ...prev, minimum_order_value: Number(event.target.value) || 0 }))}
        />
      </Field>
      <div className="sm:col-span-2">
        <Toggle checked={form.active} onChange={(next) => setForm((prev) => ({ ...prev, active: next }))} label="Active" />
      </div>
    </div>
  );

  return (
    <AdminPage
      title="Discount codes"
      description="Money off that customers enter at checkout."
      backHref="/admin/other"
      backLabel="Settings"
      width="narrow"
      actions={
        <Button variant="primary" size="md" icon={<Plus className="h-4 w-4" />} onClick={startCreating}>
          New code
        </Button>
      }
    >
      {message ? <Notice tone="success">{message}</Notice> : null}
      {error && !dialogOpen ? <Notice tone="error">{error}</Notice> : null}

      <Card padding="none">
        {codes.length === 0 ? (
          <EmptyState icon={<Percent className="h-5 w-5" />} title="No discount codes yet" description="Press New code to make your first one." />
        ) : (
          <ul className="divide-y divide-admin-line">
            {codes.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-5 py-4 sm:px-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <p className="break-all text-[15px] font-semibold text-admin-ink">{item.code}</p>
                    <Chip tone={item.active ? "success" : "neutral"}>{item.active ? "Active" : "Inactive"}</Chip>
                  </div>
                  <p className="mt-1 text-sm text-admin-body">
                    {gives(item)} · {minimum(item)}
                  </p>
                  <p className="text-[13px] text-admin-muted">
                    {usage(item)} · {expiry(item)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                  <IconButton label={`Edit ${item.code}`} onClick={() => startEditing(item)}>
                    <Pencil className="h-4 w-4" />
                  </IconButton>
                  <IconButton label={`Delete ${item.code}`} tone="danger" onClick={() => deleteCode(item.id)} disabled={saving}>
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        title={isEditing ? "Edit code" : "New code"}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={closeDialog}>
              Cancel
            </Button>
            {isEditing ? (
              <Button key="save" variant="primary" size="md" onClick={saveEdit} disabled={saving}>
                Save changes
              </Button>
            ) : (
              <Button key="add" type="submit" form={FORM_ID} variant="primary" size="md" disabled={saving}>
                Add code
              </Button>
            )}
          </>
        }
      >
        {/* Editing is checked by the server only, so the browser rules apply to new codes alone. */}
        <form id={FORM_ID} noValidate={isEditing} onSubmit={isEditing ? (event) => event.preventDefault() : createCode} className="space-y-5">
          {error ? <Notice tone="error">{error}</Notice> : null}
          {isEditing ? renderFormFields(editingForm, setEditingForm) : renderFormFields(createForm, setCreateForm)}
        </form>
      </Dialog>
    </AdminPage>
  );
}
