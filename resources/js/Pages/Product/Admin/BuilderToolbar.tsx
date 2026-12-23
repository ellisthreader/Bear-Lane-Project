import React from "react";
import { Link, usePage } from "@inertiajs/react";
import { ArrowLeft, Check, Palette } from "lucide-react";
import { Button, Dialog } from "@/Components/Admin/ui";

/** The admin-only panel above the product preview, on both "new product" and "edit product". */
export function BuilderToolbar({
  premade,
  onPremadeChange,
  onOpenOptions,
  onSave,
  saving,
}: {
  premade: boolean;
  onPremadeChange: (next: boolean) => void;
  onOpenOptions: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  const isNew = usePage().url.startsWith("/admin/products/create-layout");
  const types = [
    { value: false, label: "Designable product" },
    { value: true, label: "Pre-made design" },
  ];

  return (
    <div className="mx-4 mb-6 text-admin-ink sm:mx-6 lg:mx-10">
      <Link href="/admin/products" className="mb-3 inline-flex min-h-[32px] items-center gap-1.5 text-sm font-medium text-admin-muted hover:text-admin-ink">
        <ArrowLeft className="h-4 w-4" />
        Products
      </Link>
      <div className="rounded-2xl border border-admin-line bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-[26px] font-semibold leading-tight tracking-tight">{isNew ? "New product" : "Edit product"}</h1>
            <p className="mt-1.5 max-w-2xl text-[15px] text-admin-muted">
              {premade
                ? "Add pictures, name and price, then colours, sizes and parcel size. Save when done."
                : "Add pictures, name and price, then colours, sizes and parcel size. Set a print area on each picture, then save."}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
            <Button size="md" onClick={onOpenOptions} icon={<Palette className="h-4 w-4" />}>
              Colours, sizes and parcels
            </Button>
            <Button variant="primary" size="md" onClick={onSave} loading={saving} icon={<Check className="h-4 w-4" />}>
              {saving ? "Saving..." : "Save product"}
            </Button>
          </div>
        </div>
        <div role="group" aria-label="Product type" className="mt-4 inline-flex w-full gap-1 rounded-xl bg-admin-sunken p-1 sm:w-auto">
          {types.map((type) => (
            <button
              key={type.label}
              type="button"
              aria-pressed={premade === type.value}
              onClick={() => onPremadeChange(type.value)}
              className={`min-h-[40px] flex-1 rounded-lg px-4 text-sm font-semibold transition sm:flex-none ${
                premade === type.value ? "bg-white text-admin-ink shadow-sm" : "text-admin-muted hover:text-admin-ink"
              }`}
            >
              {type.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BuilderSaved({
  saved,
  onView,
  onAnother,
  onClose,
}: {
  saved: { mode: string; name: string; slug?: string | null; changes: string[] };
  onView: () => void;
  onAnother: () => void;
  onClose: () => void;
}) {
  const created = saved.mode === "created";

  return (
    <Dialog
      open
      onClose={onClose}
      title={created ? `"${saved.name}" was created` : `"${saved.name}" was saved`}
      description={created ? "It is now live in your shop." : "Your changes are live."}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button onClick={onAnother}>Add another product</Button>
          <Button variant="primary" onClick={onView} disabled={!saved.slug}>
            Go to product
          </Button>
        </>
      }
    >
      <p className="text-sm font-semibold">What changed</p>
      <ul className="mt-2 space-y-1.5 text-[15px] text-admin-body">
        {saved.changes.map((item, index) => (
          <li key={`${item}-${index}`} className="flex gap-2">
            <Check className="mt-1 h-4 w-4 shrink-0 text-admin-success" />
            {item}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
