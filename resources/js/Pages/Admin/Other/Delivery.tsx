import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { ChevronDown, Plus, RefreshCw, Trash2, X } from "lucide-react";
import {
  AdminPage,
  Button,
  Card,
  Chip,
  Field,
  IconButton,
  Input,
  Notice,
  SaveBar,
  SectionLabel,
  Select,
  Toggle,
  adminFetch,
  toMoney,
} from "@/Components/Admin/ui";
import SortableList, { DragHandle } from "@/Components/Admin/SortableList";

/*
 * Delivery — deliberately the simplest admin screen in the console.
 *
 *   1. A price list: every delivery option on one row (on/off · name · price).
 *   2. The carriers pulled from Shippo: switch on the ones you use.
 *   3. Parcel sizes, closed until the rare time they need changing.
 */

type MethodKind = "standard" | "next_day" | "timed" | "collection";
type PriceMode = "fixed" | "live";

type Carrier = {
  key: string;
  name: string;
  enabled: boolean;
  match: string[];
  logo: string;
  logo_url?: string | null;
  notes: string;
};

type DeliveryMethod = {
  key: string;
  label: string;
  description: string;
  kind: MethodKind;
  enabled: boolean;
  price: number;
  price_mode: PriceMode;
  carrier_key: string;
  service_name: string;
  eta_min_days: number;
  eta_max_days: number;
  cutoff_hour: number;
  free_for_members: boolean;
  require_carrier_service: boolean;
  sort_order?: number;
  _id?: string;
};

type ParcelOption = {
  key: string;
  carrier_key: string;
  label: string;
  max_weight_kg: number;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  price_label: string;
  description: string;
  _id?: string;
};

type DeliverySettings = {
  carriers: Carrier[];
  methods: DeliveryMethod[];
  parcel_options: ParcelOption[];
};

type CatalogueCarrier = {
  key: string;
  name: string;
  match: string[];
  logo: string;
  logo_url?: string | null;
  connected: boolean;
};

type Props = {
  delivery: DeliverySettings;
  kinds: MethodKind[];
  priceModes: PriceMode[];
};

const KIND_LABELS: Record<MethodKind, string> = {
  standard: "Standard speed",
  next_day: "Next day",
  timed: "Choose a date",
  collection: "Collection (no post)",
};

let counter = 0;
const localId = () => `local-${Date.now()}-${counter++}`;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

const withIds = (settings: DeliverySettings): DeliverySettings => ({
  carriers: settings.carriers.map((carrier) => ({ ...carrier, match: [...(carrier.match ?? [])] })),
  methods: settings.methods.map((method) => ({ ...method, _id: method._id ?? localId() })),
  parcel_options: settings.parcel_options.map((option) => ({ ...option, _id: option._id ?? localId() })),
});

const serialize = (settings: DeliverySettings) =>
  JSON.stringify({
    carriers: settings.carriers.map(({ logo_url, ...rest }) => rest),
    methods: settings.methods.map(({ _id, sort_order, ...rest }) => rest),
    parcel_options: settings.parcel_options.map(({ _id, ...rest }) => rest),
  });

const defaultParcelSizes = (carrierKey: string): ParcelOption[] => [
  { key: `${carrierKey}_small`, carrier_key: carrierKey, label: "Small", max_weight_kg: 2, length_cm: 45, width_cm: 35, height_cm: 16, price_label: "", description: "", _id: localId() },
  { key: `${carrierKey}_medium`, carrier_key: carrierKey, label: "Medium", max_weight_kg: 5, length_cm: 60, width_cm: 50, height_cm: 50, price_label: "", description: "", _id: localId() },
  { key: `${carrierKey}_large`, carrier_key: carrierKey, label: "Large", max_weight_kg: 15, length_cm: 120, width_cm: 63, height_cm: 63, price_label: "", description: "", _id: localId() },
];

const newMethod = (): DeliveryMethod => ({
  key: "",
  label: "New delivery option",
  description: "",
  kind: "standard",
  enabled: true,
  price: 4.95,
  price_mode: "fixed",
  carrier_key: "",
  service_name: "",
  eta_min_days: 2,
  eta_max_days: 4,
  cutoff_hour: 22,
  free_for_members: true,
  require_carrier_service: false,
  _id: localId(),
});

const parcelColumns = "md:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))_minmax(0,1.2fr)_40px]";

/** One box in a parcel size. Phones show its name above it; wider screens use the column headings. */
function ParcelCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[13px] text-admin-muted md:hidden">{label}</span>
      {children}
    </label>
  );
}

export default function Delivery({ delivery, kinds }: Props) {
  const [settings, setSettings] = useState<DeliverySettings>(() => withIds(delivery));
  const [savedSnapshot, setSavedSnapshot] = useState(() => serialize(withIds(delivery)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openAdvanced, setOpenAdvanced] = useState<string | null>(null);
  const [showParcels, setShowParcels] = useState(false);
  const [catalogue, setCatalogue] = useState<CatalogueCarrier[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [shippoConnected, setShippoConnected] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  const dirty = useMemo(() => serialize(settings) !== savedSnapshot, [settings, savedSnapshot]);

  const loadCarriers = async () => {
    setCatalogueLoading(true);
    try {
      const data = await adminFetch<{ carriers: CatalogueCarrier[]; shippo_connected: boolean }>("/admin/other/delivery/carriers");
      setCatalogue(Array.isArray(data.carriers) ? data.carriers : []);
      setShippoConnected(Boolean(data.shippo_connected));
    } catch (loadError) {
      toast.error(loadError instanceof Error ? loadError.message : "Unable to load carriers.");
    } finally {
      setCatalogueLoading(false);
    }
  };

  useEffect(() => {
    void loadCarriers();
  }, []);

  /* ---------------- delivery options ---------------- */

  const updateMethod = (id: string, patch: Partial<DeliveryMethod>) =>
    setSettings((prev) => ({ ...prev, methods: prev.methods.map((m) => (m._id === id ? { ...m, ...patch } : m)) }));

  const addMethod = () => {
    const method = newMethod();
    setSettings((prev) => ({ ...prev, methods: [...prev.methods, method] }));
    setOpenAdvanced(method._id ?? null);
  };

  const removeMethod = (id: string) => {
    if (confirmRemove !== id) {
      setConfirmRemove(id);
      return;
    }
    setConfirmRemove(null);
    setSettings((prev) => ({ ...prev, methods: prev.methods.filter((m) => m._id !== id) }));
  };

  /* ---------------- carriers ---------------- */

  const carrierEnabled = (key: string) => settings.carriers.some((c) => c.key === key && c.enabled);

  const toggleCarrier = (entry: CatalogueCarrier) => {
    setSettings((prev) => {
      const existing = prev.carriers.find((c) => c.key === entry.key);
      if (existing) {
        return { ...prev, carriers: prev.carriers.map((c) => (c.key === entry.key ? { ...c, enabled: !c.enabled } : c)) };
      }
      const hasSizes = prev.parcel_options.some((o) => o.carrier_key === entry.key);
      return {
        ...prev,
        carriers: [...prev.carriers, { key: entry.key, name: entry.name, enabled: true, match: entry.match ?? [entry.name.toLowerCase()], logo: entry.logo ?? "", logo_url: entry.logo_url, notes: "" }],
        parcel_options: hasSizes ? prev.parcel_options : [...prev.parcel_options, ...defaultParcelSizes(entry.key)],
      };
    });
  };

  // Carriers saved earlier that Shippo no longer lists still need a row.
  const tiles = useMemo<CatalogueCarrier[]>(() => {
    const known = new Set(catalogue.map((c) => c.key));
    const extras = settings.carriers
      .filter((c) => !known.has(c.key))
      .map((c) => ({ key: c.key, name: c.name, match: c.match, logo: c.logo, logo_url: c.logo_url, connected: false }));
    return [...catalogue, ...extras];
  }, [catalogue, settings.carriers]);

  const enabledCarriers = settings.carriers.filter((c) => c.enabled);

  /* ---------------- parcel sizes ---------------- */

  const updateParcel = (id: string, patch: Partial<ParcelOption>) =>
    setSettings((prev) => ({ ...prev, parcel_options: prev.parcel_options.map((o) => (o._id === id ? { ...o, ...patch } : o)) }));

  const addParcel = (carrierKey: string) =>
    setSettings((prev) => ({
      ...prev,
      parcel_options: [
        ...prev.parcel_options,
        { key: "", carrier_key: carrierKey, label: "New size", max_weight_kg: 1, length_cm: 30, width_cm: 20, height_cm: 10, price_label: "", description: "", _id: localId() },
      ],
    }));

  const removeParcel = (id: string) => setSettings((prev) => ({ ...prev, parcel_options: prev.parcel_options.filter((o) => o._id !== id) }));

  /* ---------------- save ---------------- */

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const data = await adminFetch<{ delivery: DeliverySettings; message?: string }>("/admin/other/delivery", {
        method: "PUT",
        body: {
          carriers: settings.carriers.map(({ logo_url, ...carrier }) => carrier),
          methods: settings.methods.map(({ _id, sort_order, ...method }) => method),
          parcel_options: settings.parcel_options.map(({ _id, ...option }) => option),
        },
      });
      const next = withIds(data.delivery);
      setSettings(next);
      setSavedSnapshot(serialize(next));
      toast.success(data.message || "Delivery settings saved.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Unable to save delivery settings.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    const reset = withIds(delivery);
    setSettings(reset);
    setSavedSnapshot(serialize(reset));
    setError(null);
  };

  return (
    <AdminPage title="Delivery" description="What delivery costs and who you post with." backHref="/admin/other" backLabel="Settings">
      {error ? <Notice tone="error">{error}</Notice> : null}

      {/* 1. Delivery options ------------------------------------------------ */}
      <Card
        title="Delivery options"
        description="What customers can choose at checkout, in this order."
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={addMethod}>
            Add option
          </Button>
        }
        padding="none"
      >
        <SortableList
          className="!space-y-0 divide-y divide-admin-line border-t border-admin-line"
          items={settings.methods}
          getKey={(m) => m._id ?? m.key}
          onReorder={(next) => setSettings((prev) => ({ ...prev, methods: next }))}
          renderItem={(method, { dragHandleProps }) => {
            const id = method._id ?? method.key;
            const advancedOpen = openAdvanced === id;
            return (
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-3 px-3 py-4 sm:flex-nowrap sm:gap-x-3 sm:px-4">
                  <DragHandle handleProps={dragHandleProps} />
                  <div className="-mr-3 shrink-0">
                    <Toggle
                      checked={method.enabled}
                      onChange={(next) => updateMethod(id, { enabled: next })}
                      label={<span className="sr-only">Show {method.label} at checkout</span>}
                    />
                  </div>
                  <div className={`min-w-0 flex-1 ${method.enabled ? "" : "opacity-60"}`}>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="break-words text-[15px] font-semibold text-admin-ink">{method.label || "Unnamed option"}</p>
                      {method.kind === "collection" ? <Chip>No post</Chip> : method.kind === "timed" ? <Chip>Date picker</Chip> : method.kind === "next_day" ? <Chip>Next day</Chip> : null}
                      {method.enabled ? null : <Chip>Off</Chip>}
                    </div>
                    {method.description ? <p className="break-words text-sm text-admin-muted">{method.description}</p> : null}
                  </div>
                  <div className="flex w-full items-center justify-between gap-2 pl-9 sm:w-auto sm:justify-end sm:pl-0">
                    <div className="relative w-28">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-admin-muted">£</span>
                      <Input
                        type="number"
                        min={0}
                        step={0.01}
                        value={method.price}
                        onChange={(event) => updateMethod(id, { price: toMoney(event.target.value, 0) })}
                        className="pl-7 font-semibold"
                        aria-label={`${method.label} price`}
                      />
                    </div>
                    <Button variant="ghost" onClick={() => setOpenAdvanced(advancedOpen ? null : id)} aria-expanded={advancedOpen}>
                      Edit
                      <ChevronDown className={`h-4 w-4 transition ${advancedOpen ? "rotate-180" : ""}`} />
                    </Button>
                  </div>
                </div>

                {advancedOpen ? (
                  <div className="space-y-6 px-5 pb-6 pt-1 sm:px-6">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field label="Name" htmlFor={`${id}-name`} className="min-w-0">
                        <Input id={`${id}-name`} value={method.label} onChange={(event) => updateMethod(id, { label: event.target.value })} />
                      </Field>
                      <Field label="Short note" htmlFor={`${id}-note`} className="min-w-0">
                        <Input
                          id={`${id}-note`}
                          value={method.description}
                          onChange={(event) => updateMethod(id, { description: event.target.value })}
                          placeholder="e.g. Delivered in 2–3 days"
                        />
                      </Field>
                      <Field label="Type" htmlFor={`${id}-type`} className="min-w-0">
                        <Select id={`${id}-type`} value={method.kind} onChange={(event) => updateMethod(id, { kind: event.target.value as MethodKind })}>
                          {kinds.map((kind) => (
                            <option key={kind} value={kind}>
                              {KIND_LABELS[kind]}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      {method.kind === "standard" || method.kind === "next_day" ? (
                        <Field label="Arrives in (working days)" className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Input type="number" min={0} max={60} value={method.eta_min_days} onChange={(event) => updateMethod(id, { eta_min_days: Math.max(0, Number(event.target.value) || 0) })} aria-label="From days" />
                            <span className="text-sm text-admin-muted">to</span>
                            <Input type="number" min={0} max={60} value={method.eta_max_days} onChange={(event) => updateMethod(id, { eta_max_days: Math.max(0, Number(event.target.value) || 0) })} aria-label="To days" />
                          </div>
                        </Field>
                      ) : null}
                      {method.kind !== "collection" ? (
                        <Field label="Carrier" htmlFor={`${id}-carrier`} className="min-w-0">
                          <Select id={`${id}-carrier`} value={method.carrier_key} onChange={(event) => updateMethod(id, { carrier_key: event.target.value })}>
                            <option value="">Any carrier you use</option>
                            {enabledCarriers.map((carrier) => (
                              <option key={carrier.key} value={carrier.key}>
                                {carrier.name}
                              </option>
                            ))}
                          </Select>
                        </Field>
                      ) : null}
                      {method.kind === "next_day" ? (
                        <Field label="Order before" htmlFor={`${id}-cutoff`} className="min-w-0">
                          <Select id={`${id}-cutoff`} value={method.cutoff_hour} onChange={(event) => updateMethod(id, { cutoff_hour: Number(event.target.value) })}>
                            {Array.from({ length: 24 }).map((_, hour) => (
                              <option key={hour} value={hour}>
                                {String(hour).padStart(2, "0")}:00
                              </option>
                            ))}
                          </Select>
                        </Field>
                      ) : null}
                    </div>

                    <div className="space-y-4">
                      <Toggle checked={method.free_for_members} onChange={(next) => updateMethod(id, { free_for_members: next })} label="Free for members" />
                      {method.kind !== "collection" && method.kind !== "timed" ? (
                        <Toggle
                          checked={method.price_mode === "live"}
                          onChange={(next) => updateMethod(id, { price_mode: next ? "live" : "fixed" })}
                          label="Charge the carrier's live rate instead of the price above"
                          description="Uses Shippo's quote for the address. If there is none, your price is used."
                        />
                      ) : null}
                      {method.kind === "next_day" ? (
                        <Toggle
                          checked={method.require_carrier_service}
                          onChange={(next) => updateMethod(id, { require_carrier_service: next })}
                          label="Only offer when a carrier confirms a next-day service"
                        />
                      ) : null}
                    </div>

                    <Button
                      variant={confirmRemove === id ? "danger" : "dangerGhost"}
                      icon={<Trash2 className="h-4 w-4" />}
                      onClick={() => removeMethod(id)}
                      onBlur={() => setConfirmRemove(null)}
                      disabled={settings.methods.length <= 1}
                    >
                      {confirmRemove === id ? "Yes, remove it" : "Remove option"}
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          }}
        />
        <p className="border-t border-admin-line px-5 py-4 text-[13px] text-admin-muted sm:px-6">
          Members see "Free with membership" on options marked free for members.
        </p>
      </Card>

      {/* 2. Carriers ---------------------------------------------------------- */}
      <Card
        title="Carriers you post with"
        description={
          shippoConnected
            ? "From your Shippo account. Labels and live rates only use the ones switched on."
            : "Switch on the ones you use. Connect a Shippo key to see your linked accounts."
        }
        actions={
          <Button variant="ghost" icon={<RefreshCw className={`h-4 w-4 ${catalogueLoading ? "animate-spin" : ""}`} />} onClick={loadCarriers} disabled={catalogueLoading}>
            Refresh
          </Button>
        }
      >
        {catalogueLoading && tiles.length === 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-11 animate-pulse rounded-xl bg-admin-sunken" />
            ))}
          </div>
        ) : (
          <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {tiles.map((entry) => (
              <li key={entry.key} className="flex min-h-[48px] min-w-0 items-center">
                <Toggle
                  checked={carrierEnabled(entry.key)}
                  onChange={() => toggleCarrier(entry)}
                  label={
                    <span className="flex items-center gap-2.5">
                      {entry.logo_url ? (
                        <img src={entry.logo_url} alt="" className="h-7 w-7 shrink-0 rounded-md bg-white object-contain" />
                      ) : (
                        <span aria-hidden="true" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-admin-sunken text-[13px] font-semibold text-admin-body">
                          {initials(entry.name)}
                        </span>
                      )}
                      <span>{entry.name}</span>
                      {entry.connected ? <Chip tone="success">Shippo</Chip> : null}
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* 3. Parcel sizes ------------------------------------------------------- */}
      <Card padding="none">
        <button
          type="button"
          onClick={() => setShowParcels((v) => !v)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold sm:px-6"
          aria-expanded={showParcels}
        >
          <span className="min-w-0">
            <span className="block text-[17px] font-semibold text-admin-ink">Parcel sizes</span>
            <span className="block text-sm text-admin-muted">The sizes you can pick when adding a product. Defaults are already set.</span>
          </span>
          <ChevronDown className={`h-5 w-5 shrink-0 text-admin-muted transition ${showParcels ? "rotate-180" : ""}`} />
        </button>

        {showParcels ? (
          <div className="space-y-8 border-t border-admin-line px-5 py-5 sm:px-6">
            {enabledCarriers.length === 0 ? <Notice>Switch on a carrier above first.</Notice> : null}
            {enabledCarriers.map((carrier) => {
              const options = settings.parcel_options.filter((o) => o.carrier_key === carrier.key);
              return (
                <div key={carrier.key}>
                  <div className="flex items-center justify-between gap-3">
                    <SectionLabel>{carrier.name}</SectionLabel>
                    <Button icon={<Plus className="h-4 w-4" />} onClick={() => addParcel(carrier.key)}>
                      Add size
                    </Button>
                  </div>
                  {options.length === 0 ? (
                    <p className="py-4 text-sm text-admin-muted">No sizes yet.</p>
                  ) : (
                    <>
                      <div className={`mt-3 hidden gap-2 text-[13px] text-admin-muted md:grid ${parcelColumns}`}>
                        <span>Name</span>
                        <span>Max kg</span>
                        <span>Length cm</span>
                        <span>Width cm</span>
                        <span>Height cm</span>
                        <span>Price note</span>
                        <span />
                      </div>
                      <div className="divide-y divide-admin-line md:divide-y-0">
                        {options.map((option) => (
                          <div key={option._id} className={`grid grid-cols-2 gap-3 py-4 md:items-center md:gap-2 md:py-1 ${parcelColumns}`}>
                            <ParcelCell label="Name">
                              <Input value={option.label} onChange={(event) => updateParcel(option._id!, { label: event.target.value })} className="md:px-2.5" aria-label="Size name" />
                            </ParcelCell>
                            <ParcelCell label="Max kg">
                              <Input type="number" min={0.01} step={0.01} value={option.max_weight_kg} onChange={(event) => updateParcel(option._id!, { max_weight_kg: Number(event.target.value) || 0 })} className="md:px-2.5" aria-label="Max kg" />
                            </ParcelCell>
                            <ParcelCell label="Length cm">
                              <Input type="number" min={0.1} step={0.1} value={option.length_cm} onChange={(event) => updateParcel(option._id!, { length_cm: Number(event.target.value) || 0 })} className="md:px-2.5" aria-label="Length cm" />
                            </ParcelCell>
                            <ParcelCell label="Width cm">
                              <Input type="number" min={0.1} step={0.1} value={option.width_cm} onChange={(event) => updateParcel(option._id!, { width_cm: Number(event.target.value) || 0 })} className="md:px-2.5" aria-label="Width cm" />
                            </ParcelCell>
                            <ParcelCell label="Height cm">
                              <Input type="number" min={0.1} step={0.1} value={option.height_cm} onChange={(event) => updateParcel(option._id!, { height_cm: Number(event.target.value) || 0 })} className="md:px-2.5" aria-label="Height cm" />
                            </ParcelCell>
                            <ParcelCell label="Price note">
                              <Input value={option.price_label} onChange={(event) => updateParcel(option._id!, { price_label: event.target.value })} placeholder="e.g. £2.62" className="md:px-2.5" aria-label="Price note" />
                            </ParcelCell>
                            <div className="col-span-2 flex justify-end md:col-span-1">
                              <IconButton
                                label={`Remove ${option.label}`}
                                onClick={() => removeParcel(option._id!)}
                                className="!border-transparent !text-admin-muted hover:!bg-admin-danger-tint hover:!text-admin-danger"
                              >
                                <X className="h-4 w-4" />
                              </IconButton>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ) : null}
      </Card>

      <SaveBar dirty={dirty} saving={saving} onSave={save} onDiscard={discard} label="Save delivery" note="Prices update at checkout immediately." />
    </AdminPage>
  );
}
