import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@inertiajs/react";
import { toast } from "react-toastify";
import { ImagePlus, LayoutPanelTop, Plus, Sparkles, Star, Trash2, X } from "lucide-react";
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
  SegmentedTabs,
  Select,
  Textarea,
  adminFetch,
  buttonClass,
  formatMoney,
} from "@/Components/Admin/ui";
import SortableList, { DragHandle } from "@/Components/Admin/SortableList";

type FrontPageSettings = {
  featured_product_ids: number[];
  premade_product_ids: number[];
  premade_quotes?: Record<string, string>;
};

type HomepageCategory = {
  id: string;
  name: string;
  href: string;
  image_path?: string;
  image_url: string;
};

type ProductOption = {
  id: number;
  name: string;
  slug: string;
  brand: string;
  price: number;
  image_url: string;
  is_premade_design: boolean;
};

type CategoryLink = { label: string; href: string };

type Props = {
  frontPage: FrontPageSettings;
  homepageCategories: HomepageCategory[];
  products: ProductOption[];
  categoryLinks: CategoryLink[];
  maxCategories: number;
};

type Tab = "categories" | "featured" | "premade";

/** Local editing shape for a category circle; `file` holds a pending upload. */
type CategoryDraft = {
  key: string; // stable client key for sorting
  id: string; // server id ("" for new)
  name: string;
  href: string;
  image_path: string;
  image_url: string;
  file: File | null;
  preview: string;
};

const CUSTOM_LINK = "__custom__";

const newKey = () => `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const toDrafts = (items: HomepageCategory[]): CategoryDraft[] =>
  items.map((item) => ({
    key: item.id || newKey(),
    id: item.id,
    name: item.name,
    href: item.href,
    image_path: item.image_path ?? "",
    image_url: item.image_url,
    file: null,
    preview: item.image_url,
  }));

const normaliseIds = (ids: unknown): number[] =>
  Array.isArray(ids) ? ids.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0) : [];

const normaliseQuotes = (value: unknown): Record<string, string> =>
  typeof value === "object" && value !== null ? (value as Record<string, string>) : {};

const initialTab = (): Tab => {
  if (typeof window === "undefined") return "categories";
  const tab = new URLSearchParams(window.location.search).get("tab");
  return tab === "featured" || tab === "premade" ? tab : "categories";
};

const quietRemoveClass = "!border-transparent !text-admin-muted hover:!bg-admin-danger-tint hover:!text-admin-danger";

export default function Homepage({ frontPage, homepageCategories, products, categoryLinks, maxCategories }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);

  // --- categories ---
  const [savedCategories, setSavedCategories] = useState<HomepageCategory[]>(homepageCategories);
  const [categories, setCategories] = useState<CategoryDraft[]>(() => toDrafts(homepageCategories));
  const [categoriesDirty, setCategoriesDirty] = useState(false);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  // --- products ---
  const [savedFront, setSavedFront] = useState<FrontPageSettings>(frontPage);
  const [featuredIds, setFeaturedIds] = useState<number[]>(() => normaliseIds(frontPage.featured_product_ids));
  const [premadeIds, setPremadeIds] = useState<number[]>(() => normaliseIds(frontPage.premade_product_ids));
  const [premadeQuotes, setPremadeQuotes] = useState<Record<string, string>>(() => normaliseQuotes(frontPage.premade_quotes));
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Revoke object URLs when previews are replaced or the page unmounts.
  useEffect(() => {
    return () => {
      categories.forEach((c) => {
        if (c.file && c.preview.startsWith("blob:")) URL.revokeObjectURL(c.preview);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const productMap = useMemo(() => {
    const map = new Map<number, ProductOption>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const productsDirty = useMemo(() => {
    const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
    if (!same(featuredIds, normaliseIds(savedFront.featured_product_ids))) return true;
    if (!same(premadeIds, normaliseIds(savedFront.premade_product_ids))) return true;
    const savedQuotes = normaliseQuotes(savedFront.premade_quotes);
    const keys = new Set([...Object.keys(savedQuotes), ...Object.keys(premadeQuotes)]);
    for (const key of keys) {
      if ((savedQuotes[key] || "").trim() !== (premadeQuotes[key] || "").trim()) return true;
    }
    return false;
  }, [featuredIds, premadeIds, premadeQuotes, savedFront]);

  const dirty = categoriesDirty || productsDirty;

  /* ---------------- category handlers ---------------- */

  const updateCategory = (key: string, patch: Partial<CategoryDraft>) => {
    setCategories((prev) => prev.map((c) => (c.key === key ? { ...c, ...patch } : c)));
    setCategoriesDirty(true);
  };

  const addCategory = () => {
    if (categories.length >= maxCategories) {
      toast.info(`You can show up to ${maxCategories} categories.`);
      return;
    }
    setCategories((prev) => [
      ...prev,
      { key: newKey(), id: "", name: "", href: "", image_path: "", image_url: "", file: null, preview: "" },
    ]);
    setCategoriesDirty(true);
  };

  const removeCategory = (key: string) => {
    setCategories((prev) => {
      const target = prev.find((c) => c.key === key);
      if (target?.file && target.preview.startsWith("blob:")) URL.revokeObjectURL(target.preview);
      return prev.filter((c) => c.key !== key);
    });
    setCategoriesDirty(true);
  };

  const pickImage = (key: string, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    setCategories((prev) =>
      prev.map((c) => {
        if (c.key !== key) return c;
        if (c.file && c.preview.startsWith("blob:")) URL.revokeObjectURL(c.preview);
        return { ...c, file, preview: URL.createObjectURL(file) };
      })
    );
    setCategoriesDirty(true);
  };

  const discardCategories = () => {
    categories.forEach((c) => {
      if (c.file && c.preview.startsWith("blob:")) URL.revokeObjectURL(c.preview);
    });
    setCategories(toDrafts(savedCategories));
    setCategoriesDirty(false);
  };

  /* ---------------- product handlers ---------------- */

  const listFor = (which: "featured" | "premade") => (which === "featured" ? featuredIds : premadeIds);
  const setListFor = (which: "featured" | "premade") => (which === "featured" ? setFeaturedIds : setPremadeIds);

  const addProduct = (which: "featured" | "premade", id: number) => {
    setError(null);
    setListFor(which)((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const removeProduct = (which: "featured" | "premade", id: number) => {
    setListFor(which)((prev) => prev.filter((item) => item !== id));
    if (which === "premade") {
      setPremadeQuotes((prev) => {
        const next = { ...prev };
        delete next[String(id)];
        return next;
      });
    }
  };

  const discardProducts = () => {
    setFeaturedIds(normaliseIds(savedFront.featured_product_ids));
    setPremadeIds(normaliseIds(savedFront.premade_product_ids));
    setPremadeQuotes(normaliseQuotes(savedFront.premade_quotes));
  };

  /* ---------------- save ---------------- */

  const save = async () => {
    setSaving(true);
    setError(null);
    const messages: string[] = [];
    try {
      if (categoriesDirty) {
        const valid = categories.filter((c) => c.name.trim() !== "");
        if (valid.length === 0) throw new Error("Add at least one category with a name.");
        const missingImage = valid.find((c) => !c.file && !c.image_path && !c.image_url);
        if (missingImage) throw new Error(`Add an image for "${missingImage.name.trim()}".`);

        const formData = new FormData();
        const items = valid.map((c, index) => {
          const uploadKey = c.file ? `u${index}` : "";
          if (c.file) formData.append(`uploads[${uploadKey}]`, c.file);
          return {
            id: c.id,
            name: c.name.trim(),
            href: c.href.trim(),
            image_path: c.image_path,
            upload_key: uploadKey,
          };
        });
        formData.append("items", JSON.stringify(items));

        const data = await adminFetch<{ homepage_categories: HomepageCategory[]; message?: string }>(
          "/admin/other/homepage/categories",
          { method: "POST", formData }
        );
        const next = Array.isArray(data.homepage_categories) ? data.homepage_categories : [];
        categories.forEach((c) => {
          if (c.file && c.preview.startsWith("blob:")) URL.revokeObjectURL(c.preview);
        });
        setSavedCategories(next);
        setCategories(toDrafts(next));
        setCategoriesDirty(false);
        messages.push(data.message || "Homepage categories saved.");
      }

      if (productsDirty) {
        const data = await adminFetch<{ front_page?: FrontPageSettings; message?: string }>(
          "/admin/other/homepage/products",
          {
            method: "PUT",
            body: {
              featured_product_ids: featuredIds,
              premade_product_ids: premadeIds,
              premade_quotes: premadeQuotes,
            },
          }
        );
        const next: FrontPageSettings = {
          featured_product_ids: normaliseIds(data.front_page?.featured_product_ids ?? featuredIds),
          premade_product_ids: normaliseIds(data.front_page?.premade_product_ids ?? premadeIds),
          premade_quotes: normaliseQuotes(data.front_page?.premade_quotes ?? premadeQuotes),
        };
        setSavedFront(next);
        setFeaturedIds(next.featured_product_ids);
        setPremadeIds(next.premade_product_ids);
        setPremadeQuotes(next.premade_quotes ?? {});
        messages.push(data.message || "Homepage products saved.");
      }

      toast.success(messages.join(" ") || "Saved.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save homepage settings.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    discardCategories();
    discardProducts();
    setError(null);
  };

  /* ---------------- derived for product tabs ---------------- */

  const activeWhich: "featured" | "premade" = tab === "premade" ? "premade" : "featured";
  const selectedIds = listFor(activeWhich);
  const selectedProducts = selectedIds.map((id) => productMap.get(id)).filter(Boolean) as ProductOption[];

  const library = useMemo(() => {
    const base = activeWhich === "premade" ? products.filter((p) => p.is_premade_design) : products;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((p) => `${p.name} ${p.brand} ${p.slug}`.toLowerCase().includes(q));
  }, [activeWhich, products, query]);

  const linkOptions = useMemo(() => categoryLinks, [categoryLinks]);
  const isKnownLink = (href: string) => linkOptions.some((l) => l.href === href);

  return (
    <AdminPage
      title="Homepage"
      description="The category circles and products on your homepage."
      backHref="/admin/other"
      backLabel="Settings"
      actions={
        <Link href="/" className={buttonClass("secondary", "md")}>
          View homepage
        </Link>
      }
    >
      <SegmentedTabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "categories", label: "Category circles", count: categories.length },
          { key: "featured", label: "Featured products", count: featuredIds.length },
          { key: "premade", label: "Pre-made designs", count: premadeIds.length },
        ]}
      />

      {error ? <Notice tone="error">{error}</Notice> : null}

      {tab === "categories" ? (
        <>
          <Card title="Preview">
            {categories.length === 0 ? (
              <p className="text-sm text-admin-muted">No categories yet.</p>
            ) : (
              <div className="flex gap-5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {categories.map((c) => (
                  <div key={c.key} className="flex w-20 shrink-0 flex-col items-center">
                    <div className="h-[72px] w-[72px] rounded-full border-2 border-admin-gold p-0.5">
                      <div className="h-full w-full overflow-hidden rounded-full bg-admin-sunken">
                        {c.preview ? (
                          <img src={c.preview} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-admin-muted">
                            <ImagePlus className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="mt-2 w-full truncate text-center text-[13px] font-medium text-admin-accent">
                      {c.name.trim() || "Untitled"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card
            title="Category circles"
            description={`Shown under the main banner. Up to ${maxCategories}.`}
            actions={
              <Button onClick={addCategory} disabled={categories.length >= maxCategories} icon={<Plus className="h-4 w-4" />}>
                Add category
              </Button>
            }
            padding="none"
          >
            {categories.length === 0 ? (
              <div className="border-t border-admin-line">
                <EmptyState
                  icon={<LayoutPanelTop className="h-5 w-5" />}
                  title="No category circles"
                  description="Add a category to show a circular shortcut on the homepage."
                  action={<Button onClick={addCategory}>Add category</Button>}
                />
              </div>
            ) : (
              <SortableList
                className="!space-y-0 divide-y divide-admin-line border-t border-admin-line"
                items={categories}
                getKey={(c) => c.key}
                onReorder={(next) => {
                  setCategories(next);
                  setCategoriesDirty(true);
                }}
                renderItem={(c, { dragHandleProps }) => {
                  const selectValue = c.href === "" ? "" : isKnownLink(c.href) ? c.href : CUSTOM_LINK;
                  return (
                    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-4 px-3 py-5 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] sm:items-start sm:gap-x-4 sm:px-4">
                      <DragHandle handleProps={dragHandleProps} className="sm:mt-6" />

                      <div className="flex min-w-0 items-center gap-2 sm:w-24 sm:flex-col">
                        <button
                          type="button"
                          onClick={() => fileInputs.current[c.key]?.click()}
                          className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-admin-line-strong bg-admin-sunken transition hover:border-admin-gold focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold"
                          title="Replace image"
                          aria-label={`Replace image for ${c.name || "category"}`}
                        >
                          {c.preview ? (
                            <img src={c.preview} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-admin-muted">
                              <ImagePlus className="h-6 w-6" />
                            </span>
                          )}
                        </button>
                        <input
                          ref={(node) => {
                            fileInputs.current[c.key] = node;
                          }}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(event) => pickImage(c.key, event.target.files?.[0] ?? null)}
                        />
                        <Button variant="ghost" onClick={() => fileInputs.current[c.key]?.click()}>
                          {c.preview ? "Replace" : "Upload"}
                        </Button>
                      </div>

                      <div className="order-last col-span-3 grid min-w-0 gap-3 sm:order-none sm:col-span-1 sm:grid-cols-2">
                        <Field label="Name" htmlFor={`${c.key}-name`} className="min-w-0">
                          <Input
                            id={`${c.key}-name`}
                            value={c.name}
                            placeholder="e.g. T-Shirts"
                            maxLength={60}
                            onChange={(event) => updateCategory(c.key, { name: event.target.value })}
                          />
                        </Field>
                        <Field label="Links to" htmlFor={`${c.key}-link`} className="min-w-0">
                          <Select
                            id={`${c.key}-link`}
                            value={selectValue}
                            onChange={(event) => {
                              const value = event.target.value;
                              if (value === CUSTOM_LINK) {
                                updateCategory(c.key, { href: isKnownLink(c.href) || c.href === "" ? "/category/" : c.href });
                              } else {
                                updateCategory(c.key, { href: value });
                              }
                            }}
                          >
                            <option value="">Choose a page…</option>
                            {linkOptions.map((link) => (
                              <option key={link.href} value={link.href}>
                                {link.label}
                              </option>
                            ))}
                            <option value={CUSTOM_LINK}>Custom link…</option>
                          </Select>
                        </Field>
                        {selectValue === CUSTOM_LINK ? (
                          <Input
                            value={c.href}
                            aria-label={`Custom link for ${c.name || "category"}`}
                            placeholder="/category/your-slug or https://…"
                            onChange={(event) => updateCategory(c.key, { href: event.target.value })}
                            className="sm:col-span-2"
                          />
                        ) : null}
                        {c.file ? <p className="truncate text-[13px] text-admin-muted sm:col-span-2">New image: {c.file.name}</p> : null}
                      </div>

                      <IconButton label={`Remove ${c.name || "category"}`} onClick={() => removeCategory(c.key)} className={`${quietRemoveClass} sm:mt-6`}>
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </div>
                  );
                }}
              />
            )}
          </Card>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start">
          <Card title="On the homepage" description="Drag to change the order customers see." padding="none" className="min-w-0">
            {selectedProducts.length === 0 ? (
              <div className="border-t border-admin-line">
                <EmptyState
                  compact
                  icon={activeWhich === "featured" ? <Star className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
                  title="Nothing selected yet"
                  description="Press Add in the product list to put products here."
                />
              </div>
            ) : (
              <SortableList
                className="!space-y-0 divide-y divide-admin-line border-t border-admin-line"
                items={selectedProducts}
                getKey={(p) => p.id}
                onReorder={(next) => setListFor(activeWhich)(next.map((p) => p.id))}
                renderItem={(p, { dragHandleProps }) => (
                  <div className="px-3 py-3 sm:px-4">
                    <div className="flex items-center gap-3">
                      <DragHandle handleProps={dragHandleProps} />
                      <img src={p.image_url} alt={p.name} className="h-14 w-14 shrink-0 rounded-xl bg-admin-sunken object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium text-admin-ink">{p.name}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-admin-muted">
                          <span>{formatMoney(p.price)}</span>
                          {p.is_premade_design ? <Chip tone="gold">Pre-made</Chip> : null}
                          <Link
                            href={`/product/${encodeURIComponent(p.slug)}?product_mode=1`}
                            className="inline-flex min-h-[32px] items-center font-semibold text-admin-accent underline-offset-2 hover:underline"
                          >
                            Edit
                          </Link>
                        </div>
                      </div>
                      <IconButton label={`Remove ${p.name}`} onClick={() => removeProduct(activeWhich, p.id)} className={quietRemoveClass}>
                        <X className="h-4 w-4" />
                      </IconButton>
                    </div>
                    {activeWhich === "premade" ? (
                      <div className="mt-2 pb-1 pl-10">
                        <label htmlFor={`quote-${p.id}`} className="flex items-center justify-between gap-2 text-[13px] text-admin-muted">
                          <span>Line under this design</span>
                          <span>{(premadeQuotes[String(p.id)] || "").length}/220</span>
                        </label>
                        <Textarea
                          id={`quote-${p.id}`}
                          value={premadeQuotes[String(p.id)] || ""}
                          maxLength={220}
                          placeholder="Short line shown under this design on the homepage…"
                          onChange={(event) =>
                            setPremadeQuotes((prev) => ({ ...prev, [String(p.id)]: event.target.value.slice(0, 220) }))
                          }
                          className="mt-1 !min-h-[76px]"
                        />
                      </div>
                    ) : null}
                  </div>
                )}
              />
            )}
          </Card>

          <Card
            title={activeWhich === "featured" ? "All products" : "Pre-made designs"}
            description="Add products to your homepage."
            padding="none"
            className="min-w-0 overflow-hidden"
          >
            <div className="border-t border-admin-line px-4 py-3 sm:px-6">
              <SearchInput aria-label="Search products" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products…" />
            </div>
            {library.length === 0 ? (
              <div className="border-t border-admin-line">
                <EmptyState
                  compact
                  title={activeWhich === "premade" ? "No pre-made products yet" : "No products found"}
                  description={
                    activeWhich === "premade"
                      ? "Mark a product as a pre-made design when editing it and it will appear here."
                      : "Try a different search."
                  }
                />
              </div>
            ) : (
              <ul className="max-h-[600px] divide-y divide-admin-line overflow-y-auto border-t border-admin-line">
                {library.map((p) => {
                  const added = selectedIds.includes(p.id);
                  return (
                    <li key={p.id} className={`flex items-center gap-3 px-4 py-3 sm:px-6 ${added ? "bg-admin-canvas" : ""}`}>
                      <img src={p.image_url} alt={p.name} className="h-14 w-14 shrink-0 rounded-xl bg-admin-sunken object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[15px] font-medium leading-snug text-admin-ink">{p.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-admin-muted">
                          <span>{formatMoney(p.price)}</span>
                          {p.is_premade_design ? <Chip tone="gold">Pre-made</Chip> : null}
                          {added ? <Chip tone="success">Added</Chip> : null}
                        </div>
                      </div>
                      <Button
                        variant={added ? "ghost" : "secondary"}
                        size="sm"
                        aria-label={added ? `Remove ${p.name}` : `Add ${p.name}`}
                        onClick={() => (added ? removeProduct(activeWhich, p.id) : addProduct(activeWhich, p.id))}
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
      )}

      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={save}
        onDiscard={discard}
        label="Save homepage"
        note={[categoriesDirty ? "category circles" : null, productsDirty ? "homepage products" : null].filter(Boolean).join(" and ")}
      />
    </AdminPage>
  );
}
