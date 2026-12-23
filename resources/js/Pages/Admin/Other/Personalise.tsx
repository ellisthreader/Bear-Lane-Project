import React, { useEffect, useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { ExternalLink, Layers, Plus, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import {
  AdminPage,
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  IconButton,
  Input,
  Notice,
  SaveBar,
  SearchInput,
  adminFetch,
  buttonClass,
  formatMoney,
} from "@/Components/Admin/ui";
import SortableList, { DragHandle } from "@/Components/Admin/SortableList";

type LibraryProduct = {
  id: number;
  name: string;
  slug: string;
  brand: string;
  price: number;
  image_url: string;
  is_premade_design: boolean;
};

type CatalogueGroup = {
  key: string;
  label: string;
  description: string;
  product_ids: number[];
};

type Props = {
  catalogue: { groups: Array<CatalogueGroup & { products?: unknown[] }> };
  products: LibraryProduct[];
};

type DraftGroup = CatalogueGroup & { uid: string };

const MAX_GROUPS = 12;

const makeUid = () => `group-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const toDraft = (groups: CatalogueGroup[]): DraftGroup[] =>
  groups.map((group) => ({
    uid: makeUid(),
    key: group.key,
    label: group.label,
    description: group.description ?? "",
    product_ids: Array.isArray(group.product_ids) ? group.product_ids.map(Number) : [],
  }));

const serialise = (groups: DraftGroup[]) =>
  JSON.stringify(
    groups.map((group) => ({
      key: group.key,
      label: group.label,
      description: group.description,
      product_ids: group.product_ids,
    }))
  );

export default function Personalise({ catalogue, products }: Props) {
  const [groups, setGroups] = useState<DraftGroup[]>(() => toDraft(catalogue.groups ?? []));
  const [savedSnapshot, setSavedSnapshot] = useState(() => serialise(toDraft(catalogue.groups ?? [])));
  const [activeUid, setActiveUid] = useState<string | null>(() => groups[0]?.uid ?? null);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Snapshot for "dirty" detection: compare on content, not on the transient uids.
  const dirty = serialise(groups) !== savedSnapshot;

  useEffect(() => {
    if (activeUid && groups.some((group) => group.uid === activeUid)) return;
    setActiveUid(groups[0]?.uid ?? null);
  }, [groups, activeUid]);

  const productMap = useMemo(() => {
    const map = new Map<number, LibraryProduct>();
    products.forEach((product) => map.set(product.id, product));
    return map;
  }, [products]);

  const activeGroup = groups.find((group) => group.uid === activeUid) ?? null;
  const activeProducts = useMemo(
    () => (activeGroup ? activeGroup.product_ids.map((id) => productMap.get(id)).filter(Boolean) as LibraryProduct[] : []),
    [activeGroup, productMap]
  );

  const library = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return products;
    return products.filter((product) => `${product.name} ${product.brand} ${product.slug}`.toLowerCase().includes(normalized));
  }, [products, query]);

  const updateGroup = (uid: string, updater: (group: DraftGroup) => DraftGroup) => {
    setGroups((prev) => prev.map((group) => (group.uid === uid ? updater(group) : group)));
  };

  const addGroup = () => {
    if (groups.length >= MAX_GROUPS) {
      toast.info(`You can have up to ${MAX_GROUPS} groups.`);
      return;
    }
    const next: DraftGroup = { uid: makeUid(), key: "", label: "New group", description: "", product_ids: [] };
    setGroups((prev) => [...prev, next]);
    setActiveUid(next.uid);
  };

  const removeGroup = (uid: string) => {
    setGroups((prev) => prev.filter((group) => group.uid !== uid));
  };

  const addProduct = (productId: number) => {
    if (!activeGroup) return;
    updateGroup(activeGroup.uid, (group) =>
      group.product_ids.includes(productId) ? group : { ...group, product_ids: [...group.product_ids, productId] }
    );
  };

  const removeProduct = (productId: number) => {
    if (!activeGroup) return;
    updateGroup(activeGroup.uid, (group) => ({ ...group, product_ids: group.product_ids.filter((id) => id !== productId) }));
  };

  const discard = () => {
    const restored = toDraft(JSON.parse(savedSnapshot) as CatalogueGroup[]);
    setGroups(restored);
    setActiveUid(restored[0]?.uid ?? null);
    setError(null);
  };

  const save = async () => {
    const missingLabel = groups.find((group) => !group.label.trim());
    if (missingLabel) {
      setError("Every group needs a name.");
      setActiveUid(missingLabel.uid);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const data = await adminFetch<{ catalogue: { groups: CatalogueGroup[] }; message?: string }>("/admin/other/personalise", {
        method: "PUT",
        body: { groups: JSON.parse(serialise(groups)) },
      });
      const nextGroups = toDraft(data.catalogue?.groups ?? []);
      // Keep the current group selected by matching on position, since keys may be normalised.
      const activeIndex = groups.findIndex((group) => group.uid === activeUid);
      setGroups(nextGroups);
      setSavedSnapshot(serialise(nextGroups));
      setActiveUid(nextGroups[Math.max(0, Math.min(activeIndex, nextGroups.length - 1))]?.uid ?? null);
      toast.success(data.message || "Personalise products updated.");
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Unable to save.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage
      title="Personalise products"
      description="What customers can pick on the Pick Your Product page."
      backHref="/admin/other"
      backLabel="Settings"
      actions={
        <Link href="/personalise" className={buttonClass("secondary", "md")}>
          <ExternalLink className="h-4 w-4" />
          View page
        </Link>
      }
      width="wide"
    >
      {error ? <Notice tone="error">{error}</Notice> : null}

      {groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No groups yet"
            description="Add a group such as Baby, Adults or Bags."
            action={<Button onClick={addGroup}>Add group</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[300px_minmax(0,1fr)] xl:items-start">
          {/* Groups */}
          <Card
            title="Groups"
            description="Tabs on the page."
            actions={
              <Button icon={<Plus className="h-4 w-4" />} onClick={addGroup} disabled={groups.length >= MAX_GROUPS}>
                Add group
              </Button>
            }
            padding="none"
            className="min-w-0 overflow-hidden"
          >
            <SortableList
              className="!space-y-0 divide-y divide-admin-line border-t border-admin-line"
              items={groups}
              getKey={(group) => group.uid}
              onReorder={setGroups}
              renderItem={(group, { dragHandleProps }) => {
                const active = group.uid === activeUid;
                return (
                  <div className={`flex items-center gap-2 px-3 py-2 transition ${active ? "bg-admin-tint" : "hover:bg-admin-canvas"}`}>
                    <DragHandle handleProps={dragHandleProps} />
                    <button
                      type="button"
                      onClick={() => setActiveUid(group.uid)}
                      aria-current={active ? "true" : undefined}
                      className="min-h-[44px] min-w-0 flex-1 rounded-lg px-1.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold"
                    >
                      <span className="block truncate text-[15px] font-semibold text-admin-ink">{group.label || "Untitled group"}</span>
                      <span className="block text-[13px] text-admin-muted">
                        {group.product_ids.length} product{group.product_ids.length === 1 ? "" : "s"}
                      </span>
                    </button>
                  </div>
                );
              }}
            />
          </Card>

          {/* Selected group */}
          {activeGroup ? (
            <div className="min-w-0 space-y-6">
              <Card title="Group details">
                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="Name" htmlFor="group-name" className="min-w-0">
                    <Input
                      id="group-name"
                      value={activeGroup.label}
                      maxLength={60}
                      onChange={(event) => updateGroup(activeGroup.uid, (group) => ({ ...group, label: event.target.value }))}
                      placeholder="e.g. Baby"
                    />
                  </Field>
                  <Field label="Short description" htmlFor="group-description" hint="Optional, shown under the tabs." className="min-w-0">
                    <Input
                      id="group-description"
                      value={activeGroup.description}
                      maxLength={200}
                      onChange={(event) => updateGroup(activeGroup.uid, (group) => ({ ...group, description: event.target.value }))}
                      placeholder="e.g. Soft cotton bodysuits."
                    />
                  </Field>
                </div>
                <div className="mt-5">
                  <Button variant="dangerGhost" icon={<Trash2 className="h-4 w-4" />} onClick={() => removeGroup(activeGroup.uid)}>
                    Remove group
                  </Button>
                </div>
              </Card>

              <Card title={`In ${activeGroup.label || "this group"}`} description="Drag to change the order customers see." padding="none">
                {activeProducts.length === 0 ? (
                  <div className="border-t border-admin-line">
                    <EmptyState
                      compact
                      icon={<Sparkles className="h-5 w-5" />}
                      title="Nothing in this group yet"
                      description="Add products from the list below."
                    />
                  </div>
                ) : (
                  <SortableList
                    className="!space-y-0 divide-y divide-admin-line border-t border-admin-line"
                    items={activeProducts}
                    getKey={(product) => product.id}
                    onReorder={(next) => updateGroup(activeGroup.uid, (group) => ({ ...group, product_ids: next.map((product) => product.id) }))}
                    renderItem={(product, { dragHandleProps }) => (
                      <div className="flex items-center gap-3 px-3 py-3 sm:px-4">
                        <DragHandle handleProps={dragHandleProps} />
                        <img src={product.image_url} alt="" className="h-14 w-12 shrink-0 rounded-lg bg-admin-sunken object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-medium text-admin-ink">{product.name}</p>
                          <p className="text-[13px] text-admin-muted">{formatMoney(product.price)}</p>
                        </div>
                        <IconButton
                          label={`Remove ${product.name}`}
                          onClick={() => removeProduct(product.id)}
                          className="!border-transparent !text-admin-muted hover:!bg-admin-danger-tint hover:!text-admin-danger"
                        >
                          <X className="h-4 w-4" />
                        </IconButton>
                      </div>
                    )}
                  />
                )}
              </Card>

              <Card title="Add products" description="Everything in your shop." padding="none" className="overflow-hidden">
                <div className="border-t border-admin-line px-4 py-3 sm:px-6">
                  <SearchInput aria-label="Search products" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products…" />
                </div>
                {library.length === 0 ? (
                  <div className="border-t border-admin-line">
                    <EmptyState compact title="No products found" description="Try a different search." />
                  </div>
                ) : (
                  <ul className="grid max-h-[560px] grid-cols-1 overflow-y-auto border-t border-admin-line lg:grid-cols-2">
                    {library.map((product) => {
                      const added = activeGroup.product_ids.includes(product.id);
                      return (
                        <li key={product.id} className={`flex min-w-0 items-center gap-3 border-b border-admin-line px-4 py-3 sm:px-6 ${added ? "bg-admin-canvas" : ""}`}>
                          <img src={product.image_url} alt="" className="h-14 w-12 shrink-0 rounded-lg bg-admin-sunken object-cover" />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-[15px] font-medium leading-snug text-admin-ink">{product.name}</p>
                            <p className="truncate text-[13px] text-admin-muted">
                              {product.brand || "Bear Lane"} · {formatMoney(product.price)}
                            </p>
                            {product.is_premade_design || added ? (
                              <div className="mt-1 flex flex-wrap gap-1.5">
                                {product.is_premade_design ? <Chip>Pre-made</Chip> : null}
                                {added ? <Chip tone="success">Added</Chip> : null}
                              </div>
                            ) : null}
                          </div>
                          <Button
                            variant={added ? "ghost" : "secondary"}
                            aria-label={added ? `Remove ${product.name}` : `Add ${product.name}`}
                            onClick={() => (added ? removeProduct(product.id) : addProduct(product.id))}
                          >
                            {added ? "Remove" : "Add"}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </div>
          ) : null}
        </div>
      )}

      <SaveBar dirty={dirty} saving={saving} onSave={save} onDiscard={discard} label="Save products" note="Changes go live on the Pick Your Product page immediately." />
    </AdminPage>
  );
}
