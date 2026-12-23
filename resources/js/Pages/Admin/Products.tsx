import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { toast } from "react-toastify";
import {
  Check,
  ChevronRight,
  FolderTree,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  AdminPage,
  Button,
  Card,
  EmptyState,
  IconButton,
  Input,
  SearchInput,
  SegmentedTabs,
  Select,
  adminFetch,
  buttonClass,
} from "@/Components/Admin/ui";
import SortableList, { DragHandle } from "@/Components/Admin/SortableList";

/*
 * Categories & Subcategories manager.
 *
 * One calm tree per storefront section. Every node, at any depth, can be reordered
 * by dragging; its "More" panel renames, removes, moves it under another parent or
 * adds a subcategory, so "Women → Accessories → Bags" is as easy to build as
 * "Women → Clothing → T-Shirts".
 */

type Category = {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  sort_order: number;
  products_count: number;
};

type ProductSummary = {
  id: number;
  name: string;
  slug: string;
  brand: string;
  price: number;
  image: string | null;
  category_ids: number[];
  is_premade_design: boolean;
};

type Props = {
  categories: Category[];
  products?: ProductSummary[];
};

type TreeNode = Category & { children: TreeNode[] };

type SectionKey = "women" | "men" | "kids" | "sale";

const SECTIONS: Array<{ key: SectionKey; label: string }> = [
  { key: "women", label: "Women" },
  { key: "men", label: "Men" },
  { key: "kids", label: "Kids" },
  { key: "sale", label: "Sale" },
];

const SECTION_ROOT_ALIASES: Record<SectionKey, string[]> = {
  men: ["men", "mens", "man"],
  women: ["women", "womens", "woman", "ladies", "female"],
  kids: ["kids", "kid", "children", "child", "youth", "junior"],
  sale: ["sale", "sales", "discount", "offers", "clearance", "outlet"],
};

const normalizeToken = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "");

function buildTree(categories: Category[]): TreeNode[] {
  const map = new Map<number, TreeNode>();
  categories.forEach((category) => map.set(category.id, { ...category, children: [] }));

  const roots: TreeNode[] = [];
  map.forEach((node) => {
    if (node.parent_id && map.has(node.parent_id)) {
      map.get(node.parent_id)!.children.push(node);
      return;
    }
    roots.push(node);
  });

  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    nodes.forEach((node) => sortNodes(node.children));
  };
  sortNodes(roots);
  return roots;
}

function findRoot(roots: TreeNode[], section: SectionKey): TreeNode | null {
  const aliases = SECTION_ROOT_ALIASES[section];
  const exact = roots.find((node) => normalizeToken(node.slug) === normalizeToken(section));
  if (exact) return exact;
  const slugMatch = roots.find((node) => aliases.some((alias) => normalizeToken(node.slug).includes(normalizeToken(alias))));
  if (slugMatch) return slugMatch;
  const nameMatch = roots.find((node) => aliases.some((alias) => normalizeToken(node.name).includes(normalizeToken(alias))));
  return nameMatch ?? null;
}

const countDescendants = (node: TreeNode): number =>
  node.children.reduce((sum, child) => sum + 1 + countDescendants(child), 0);

const collectIds = (node: TreeNode): number[] => [node.id, ...node.children.flatMap(collectIds)];

/** Nodes matching the search, plus every ancestor of a match, in tree order. */
function filterTree(nodes: TreeNode[], query: string): { nodes: TreeNode[]; matchedIds: Set<number> } {
  const matched = new Set<number>();
  const q = query.trim().toLowerCase();
  if (!q) return { nodes, matchedIds: matched };

  const walk = (list: TreeNode[]): TreeNode[] =>
    list
      .map((node) => {
        const children = walk(node.children);
        const selfMatch = node.name.toLowerCase().includes(q) || node.slug.toLowerCase().includes(q);
        if (selfMatch || children.length > 0) {
          matched.add(node.id);
          return { ...node, children: selfMatch ? node.children : children };
        }
        return null;
      })
      .filter((node): node is TreeNode => node !== null);

  return { nodes: walk(nodes), matchedIds: matched };
}

export default function Products({ categories: initialCategories }: Props) {
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [activeSection, setActiveSection] = useState<SectionKey>("women");
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [addingUnder, setAddingUnder] = useState<number | "root" | null>(null);
  const [menuId, setMenuId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set());
  const [creatingRoot, setCreatingRoot] = useState(false);

  useEffect(() => {
    setCategories(initialCategories);
  }, [initialCategories]);

  const tree = useMemo(() => buildTree(categories), [categories]);
  const root = useMemo(() => findRoot(tree, activeSection), [tree, activeSection]);
  const sectionLabel = SECTIONS.find((section) => section.key === activeSection)?.label ?? "Section";

  const { nodes: visibleNodes, matchedIds } = useMemo(
    () => filterTree(root?.children ?? [], search),
    [root, search]
  );
  const isSearching = search.trim() !== "";

  const sectionCounts = useMemo(() => {
    const counts: Partial<Record<SectionKey, number>> = {};
    SECTIONS.forEach((section) => {
      const node = findRoot(tree, section.key);
      counts[section.key] = node ? countDescendants(node) : 0;
    });
    return counts;
  }, [tree]);

  const setBusy = (id: number, busy: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  const refreshTree = useCallback(async () => {
    try {
      const data = await adminFetch<{ categories: Category[] }>("/admin/categories/tree");
      if (Array.isArray(data?.categories)) setCategories(data.categories);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to refresh categories.");
    }
  }, []);

  const toggleExpanded = (id: number) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const expand = (id: number) =>
    setExpandedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });

  /* ---------------- mutations ---------------- */

  const addCategory = async (name: string, parentId: number | null) => {
    const trimmed = name.trim();
    if (!trimmed) return false;
    try {
      const data = await adminFetch<{ category?: Category }>("/admin/categories", {
        method: "POST",
        body: { name: trimmed, parent_id: parentId },
      });
      if (data?.category) {
        setCategories((prev) => [...prev, data.category as Category]);
      } else {
        await refreshTree();
      }
      if (parentId) expand(parentId);
      toast.success(`Added "${trimmed}".`);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to add category.");
      return false;
    }
  };

  const renameCategory = async (id: number, name: string) => {
    const trimmed = name.trim();
    const current = categories.find((category) => category.id === id);
    if (!trimmed || !current) return false;
    if (trimmed === current.name) return true;

    setBusy(id, true);
    const previous = categories;
    setCategories((prev) => prev.map((category) => (category.id === id ? { ...category, name: trimmed } : category)));
    try {
      await adminFetch(`/admin/categories/${id}`, { method: "PATCH", body: { name: trimmed } });
      toast.success("Renamed.");
      await refreshTree(); // slugs of descendants change with the name
      return true;
    } catch (error) {
      setCategories(previous);
      toast.error(error instanceof Error ? error.message : "Unable to rename category.");
      return false;
    } finally {
      setBusy(id, false);
    }
  };

  const removeCategory = async (node: TreeNode) => {
    setBusy(node.id, true);
    const previous = categories;
    const ids = new Set(collectIds(node));
    setCategories((prev) => prev.filter((category) => !ids.has(category.id)));
    try {
      await adminFetch(`/admin/categories/${node.id}`, { method: "DELETE" });
      toast.success(`Removed "${node.name}".`);
    } catch (error) {
      setCategories(previous);
      toast.error(error instanceof Error ? error.message : "Unable to remove category.");
    } finally {
      setBusy(node.id, false);
      setConfirmingId(null);
    }
  };

  const reorderSiblings = async (siblings: TreeNode[]) => {
    const previous = categories;
    const orderById = new Map(siblings.map((node, index) => [node.id, index + 1]));
    setCategories((prev) =>
      prev.map((category) =>
        orderById.has(category.id) ? { ...category, sort_order: orderById.get(category.id)! } : category
      )
    );
    try {
      const data = await adminFetch<{ categories?: Category[] }>("/admin/categories/reorder", {
        method: "PATCH",
        body: { items: siblings.map((node, index) => ({ id: node.id, sort_order: index + 1 })) },
      });
      if (Array.isArray(data?.categories)) setCategories(data.categories);
    } catch (error) {
      setCategories(previous);
      toast.error(error instanceof Error ? error.message : "Unable to save the new order.");
    }
  };

  const moveCategory = async (node: TreeNode, newParentId: number) => {
    if (newParentId === node.parent_id) return;
    setBusy(node.id, true);
    const previous = categories;
    const siblingCount = categories.filter((category) => category.parent_id === newParentId).length;
    setCategories((prev) =>
      prev.map((category) =>
        category.id === node.id ? { ...category, parent_id: newParentId, sort_order: siblingCount + 1 } : category
      )
    );
    try {
      const data = await adminFetch<{ categories?: Category[] }>("/admin/categories/reorder", {
        method: "PATCH",
        body: { items: [{ id: node.id, sort_order: siblingCount + 1, parent_id: newParentId }] },
      });
      if (Array.isArray(data?.categories)) setCategories(data.categories);
      expand(newParentId);
      toast.success(`Moved "${node.name}".`);
    } catch (error) {
      setCategories(previous);
      toast.error(error instanceof Error ? error.message : "Unable to move category.");
    } finally {
      setBusy(node.id, false);
    }
  };

  const createSectionRoot = async () => {
    setCreatingRoot(true);
    try {
      await adminFetch("/admin/categories", { method: "POST", body: { name: sectionLabel, parent_id: null } });
      await refreshTree();
      toast.success(`Created the ${sectionLabel} section.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create section.");
    } finally {
      setCreatingRoot(false);
    }
  };

  /* ---------------- move targets ---------------- */

  const moveTargetsFor = (node: TreeNode): Array<{ id: number; label: string }> => {
    if (!root) return [];
    const excluded = new Set(collectIds(node));
    const targets: Array<{ id: number; label: string }> = [{ id: root.id, label: `${sectionLabel} (top level)` }];
    const walk = (list: TreeNode[], depth: number) => {
      list.forEach((child) => {
        if (excluded.has(child.id)) return;
        targets.push({ id: child.id, label: `${"— ".repeat(depth)}${child.name}` });
        walk(child.children, depth + 1);
      });
    };
    walk(root.children, 1);
    return targets;
  };

  /* ---------------- rendering ---------------- */

  const renderNodes = (nodes: TreeNode[], depth: number, parentId: number) => (
    <SortableList
      items={nodes}
      getKey={(node) => node.id}
      onReorder={(next) => reorderSiblings(next)}
      disabled={isSearching}
      className="!space-y-0 divide-y divide-admin-line"
      renderItem={(node, meta) => (
        <CategoryRow
          node={node}
          depth={depth}
          parentId={parentId}
          dragHandle={<DragHandle handleProps={meta.dragHandleProps} />}
          isExpanded={isSearching ? matchedIds.has(node.id) || expandedIds.has(node.id) : expandedIds.has(node.id)}
          isMenuOpen={menuId === node.id}
          isEditing={editingId === node.id}
          isConfirming={confirmingId === node.id}
          isAdding={addingUnder === node.id}
          isBusy={busyIds.has(node.id)}
          moveTargets={moveTargetsFor(node)}
          onToggle={() => toggleExpanded(node.id)}
          onToggleMenu={() => {
            setConfirmingId(null);
            setMenuId((prev) => (prev === node.id ? null : node.id));
          }}
          onStartEdit={() => {
            setMenuId(null);
            setConfirmingId(null);
            setAddingUnder(null);
            setEditingId(node.id);
          }}
          onCancelEdit={() => setEditingId(null)}
          onRename={async (name) => {
            const ok = await renameCategory(node.id, name);
            if (ok) setEditingId(null);
          }}
          onStartAdd={() => {
            setMenuId(null);
            setEditingId(null);
            setConfirmingId(null);
            setAddingUnder((prev) => (prev === node.id ? null : node.id));
            expand(node.id);
          }}
          onCancelAdd={() => setAddingUnder(null)}
          onAdd={async (name) => {
            const ok = await addCategory(name, node.id);
            if (ok) setAddingUnder(null);
          }}
          onAskRemove={() => {
            setMenuId(null);
            setEditingId(null);
            setAddingUnder(null);
            setConfirmingId((prev) => (prev === node.id ? null : node.id));
          }}
          onCancelRemove={() => setConfirmingId(null)}
          onRemove={() => removeCategory(node)}
          onMove={(targetId) => {
            setMenuId(null);
            moveCategory(node, targetId);
          }}
          renderChildren={() => renderNodes(node.children, depth + 1, node.id)}
        />
      )}
    />
  );

  return (
    <AdminPage
      title="Products"
      description="This is where your shop's menu and products are organised. Changes go live straight away."
      actions={
        <SearchInput
          className="w-full sm:w-72"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search categories"
          aria-label="Search categories"
        />
      }
    >
      <SegmentedTabs
        tabs={SECTIONS.map((section) => ({ key: section.key, label: section.label, count: sectionCounts[section.key] ?? 0 }))}
        value={activeSection}
        onChange={(next) => {
          setActiveSection(next);
          setAddingUnder(null);
          setEditingId(null);
          setConfirmingId(null);
          setMenuId(null);
        }}
      />

      {!root ? (
        <Card>
          <EmptyState
            icon={<FolderTree className="h-5 w-5" />}
            title={`The ${sectionLabel} section does not exist yet`}
            description="Create it to start adding categories that appear in the shop menu."
            action={
              <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={createSectionRoot} loading={creatingRoot}>
                Create {sectionLabel} section
              </Button>
            }
          />
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
            <p className="text-[15px] text-admin-body">
              {root.children.length} {root.children.length === 1 ? "category" : "categories"}, {countDescendants(root)} including
              subcategories
              {isSearching ? <span className="block text-[13px] text-admin-muted">Dragging is paused while you search.</span> : null}
            </p>
            <Button
              variant="primary"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setMenuId(null);
                setEditingId(null);
                setConfirmingId(null);
                setAddingUnder((prev) => (prev === "root" ? null : "root"));
              }}
            >
              Add category to {sectionLabel}
            </Button>
          </div>

          {addingUnder === "root" ? (
            <InlineAddForm
              placeholder={`New category in ${sectionLabel}`}
              onCancel={() => setAddingUnder(null)}
              onSubmit={async (name) => {
                const ok = await addCategory(name, root.id);
                if (ok) setAddingUnder(null);
              }}
              className="border-t border-admin-line px-4 py-3 sm:px-5"
            />
          ) : null}

          <div className="border-t border-admin-line">
            {visibleNodes.length === 0 ? (
              isSearching ? (
                <EmptyState compact title="No categories match your search" description="Try a different name." />
              ) : (
                <EmptyState
                  compact
                  icon={<FolderTree className="h-5 w-5" />}
                  title={`No categories in ${sectionLabel} yet`}
                  description="Add the first one, for example Clothing or Accessories, then add subcategories underneath."
                />
              )
            ) : (
              renderNodes(visibleNodes, 0, root.id)
            )}
          </div>
        </Card>
      )}

      <p className="text-[13px] leading-relaxed text-admin-muted">
        Use Products to link existing products to a category, or New product to build one with pictures, colours, sizes and parcel
        options. Drag a row by its handle to change the order.
      </p>
    </AdminPage>
  );
}

/* ------------------------------------------------------------------ */
/* Row                                                                 */
/* ------------------------------------------------------------------ */

type CategoryRowProps = {
  node: TreeNode;
  depth: number;
  parentId: number;
  dragHandle: React.ReactNode;
  isExpanded: boolean;
  isMenuOpen: boolean;
  isEditing: boolean;
  isConfirming: boolean;
  isAdding: boolean;
  isBusy: boolean;
  moveTargets: Array<{ id: number; label: string }>;
  onToggle: () => void;
  onToggleMenu: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onRename: (name: string) => Promise<void>;
  onStartAdd: () => void;
  onCancelAdd: () => void;
  onAdd: (name: string) => Promise<void>;
  onAskRemove: () => void;
  onCancelRemove: () => void;
  onRemove: () => void;
  onMove: (targetId: number) => void;
  renderChildren: () => React.ReactNode;
};

function CategoryRow({
  node,
  depth,
  parentId,
  dragHandle,
  isExpanded,
  isMenuOpen,
  isEditing,
  isConfirming,
  isAdding,
  isBusy,
  moveTargets,
  onToggle,
  onToggleMenu,
  onStartEdit,
  onCancelEdit,
  onRename,
  onStartAdd,
  onCancelAdd,
  onAdd,
  onAskRemove,
  onCancelRemove,
  onRemove,
  onMove,
  renderChildren,
}: CategoryRowProps) {
  const hasChildren = node.children.length > 0;
  const descendants = countDescendants(node);
  const showChildren = isExpanded && (hasChildren || isAdding);

  return (
    <div className={isBusy ? "opacity-60" : ""}>
      <div
        className={`flex min-h-[64px] flex-wrap items-center gap-x-1 gap-y-2 py-2 pl-2 pr-3 sm:gap-x-2 sm:pl-3 sm:pr-4 md:flex-nowrap ${
          isMenuOpen || isEditing ? "bg-admin-canvas" : ""
        }`}
      >
        {dragHandle}

        <button
          type="button"
          onClick={onToggle}
          disabled={!hasChildren && !isAdding}
          aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
          aria-expanded={showChildren}
          className={`inline-flex h-10 w-8 shrink-0 items-center justify-center rounded-lg transition sm:w-10 ${
            hasChildren || isAdding ? "text-admin-body hover:bg-admin-sunken" : "text-admin-line-strong"
          }`}
        >
          <ChevronRight className={`h-4 w-4 transition-transform ${showChildren ? "rotate-90" : ""}`} />
        </button>

        <div className="min-w-0 flex-1">
          {isEditing ? (
            <InlineRenameForm initial={node.name} onCancel={onCancelEdit} onSubmit={onRename} />
          ) : (
            <>
              <p className={`break-words text-[15px] text-admin-ink ${depth === 0 ? "font-semibold" : "font-medium"}`}>{node.name}</p>
              <p className="text-[13px] text-admin-muted">
                {node.products_count === 0 ? "No products" : `${node.products_count} ${node.products_count === 1 ? "product" : "products"}`}
                {hasChildren ? ` · ${descendants} ${descendants === 1 ? "subcategory" : "subcategories"}` : ""}
              </p>
            </>
          )}
        </div>

        {!isEditing ? (
          <>
            <IconButton
              label={`More options for ${node.name}`}
              aria-expanded={isMenuOpen}
              active={isMenuOpen}
              onClick={onToggleMenu}
              className="md:order-last"
            >
              <MoreHorizontal className="h-4 w-4" />
            </IconButton>
            {/* On phones these drop to their own line under the name. */}
            <div className="order-last flex w-full shrink-0 flex-wrap items-center gap-2 pl-9 md:order-none md:w-auto md:pl-0">
              <Link
                href={`/admin/products/create-layout?category_id=${node.id}&category_slug=${encodeURIComponent(node.slug)}`}
                className={buttonClass("secondary", "sm")}
              >
                <Plus className="h-4 w-4" />
                New product
              </Link>
              <Link href={`/category/${node.slug}?product_mode=1`} className={buttonClass("secondary", "sm")}>
                <Package className="h-4 w-4" />
                Products
              </Link>
            </div>
          </>
        ) : null}
      </div>

      {isMenuOpen && !isEditing ? (
        <div className="space-y-3 border-t border-admin-line bg-admin-canvas px-4 py-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Button size="md" icon={<Plus className="h-4 w-4" />} onClick={onStartAdd} title="Add a subcategory inside this category">
              Add subcategory
            </Button>
            <Button size="md" icon={<Pencil className="h-4 w-4" />} onClick={onStartEdit}>
              Rename
            </Button>
            <MoveSelect targets={moveTargets} currentParentId={parentId} onMove={onMove} disabled={isBusy} />
            <Button
              size="md"
              variant="dangerGhost"
              className="sm:ml-auto"
              icon={<Trash2 className="h-4 w-4" />}
              onClick={onAskRemove}
              disabled={isBusy}
            >
              Remove
            </Button>
          </div>
          <p className="break-all text-[13px] text-admin-muted">Web address: /category/{node.slug}</p>
        </div>
      ) : null}

      {isConfirming ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-admin-line bg-admin-danger-tint px-4 py-3">
          <p className="min-w-0 text-[15px] text-admin-danger">
            Remove <strong>“{node.name}”</strong>
            {descendants > 0 ? ` and its ${descendants} ${descendants === 1 ? "subcategory" : "subcategories"}` : ""}? Products stay in the
            catalogue.
          </p>
          <div className="flex items-center gap-2">
            <Button onClick={onCancelRemove}>Keep</Button>
            <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={onRemove} loading={isBusy}>
              Remove
            </Button>
          </div>
        </div>
      ) : null}

      {showChildren ? (
        <div className="ml-4 divide-y divide-admin-line border-l border-t border-admin-line sm:ml-9">
          {isAdding ? (
            <InlineAddForm
              placeholder={`New subcategory in ${node.name}`}
              onCancel={onCancelAdd}
              onSubmit={onAdd}
              className="px-3 py-3"
            />
          ) : null}
          {hasChildren ? renderChildren() : null}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small inline forms                                                  */
/* ------------------------------------------------------------------ */

function InlineAddForm({
  placeholder,
  onSubmit,
  onCancel,
  className = "",
}: {
  placeholder: string;
  onSubmit: (name: string) => Promise<void>;
  onCancel: () => void;
  className?: string;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSubmit(name);
      setName("");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className={`flex flex-wrap items-center gap-2 bg-admin-canvas ${className}`}>
      <Input
        autoFocus
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onCancel();
          }
        }}
        placeholder={placeholder}
        className="min-w-0 flex-1 basis-[200px]"
        aria-label={placeholder}
      />
      <Button type="submit" size="md" variant="primary" icon={<Plus className="h-4 w-4" />} loading={saving} disabled={!name.trim()}>
        Add
      </Button>
      <IconButton label="Cancel" onClick={onCancel}>
        <X className="h-4 w-4" />
      </IconButton>
    </form>
  );
}

function InlineRenameForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: string;
  onSubmit: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial);
  const [saving, setSaving] = useState(false);

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSubmit(name);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <Input
        autoFocus
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onCancel();
          }
        }}
        className="min-w-0 flex-1 basis-[180px]"
        aria-label="Category name"
      />
      <Button type="submit" size="md" variant="primary" icon={<Check className="h-4 w-4" />} loading={saving} disabled={!name.trim()}>
        Save
      </Button>
      <IconButton label="Cancel rename" onClick={onCancel}>
        <X className="h-4 w-4" />
      </IconButton>
    </form>
  );
}

function MoveSelect({
  targets,
  currentParentId,
  onMove,
  disabled,
}: {
  targets: Array<{ id: number; label: string }>;
  currentParentId: number;
  onMove: (targetId: number) => void;
  disabled?: boolean;
}) {
  return (
    <Select
      value=""
      disabled={disabled}
      onChange={(event) => {
        const value = Number(event.target.value);
        if (Number.isFinite(value) && value > 0 && value !== currentParentId) onMove(value);
        event.target.value = "";
      }}
      aria-label="Move to another category"
      title="Move to another category"
      className="sm:w-56"
    >
      <option value="">Move to…</option>
      {targets
        .filter((target) => target.id !== currentParentId)
        .map((target) => (
          <option key={target.id} value={target.id}>
            {target.label}
          </option>
        ))}
    </Select>
  );
}
