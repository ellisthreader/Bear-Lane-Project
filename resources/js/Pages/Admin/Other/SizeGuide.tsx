import React, { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Plus, Ruler, Trash2, X } from "lucide-react";
import {
  AdminPage,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Notice,
  SaveBar,
  SegmentedTabs,
  adminFetch,
  inputClass,
} from "@/Components/Admin/ui";

/*
 * Measurements — one tab per table.
 *
 *   Pick the table you want (Men, Women, Kids, Bags, or one you added), edit it,
 *   save. Product pages pick the right table automatically from its name.
 */

type Column = { key: string; label: string };

type Group = {
  key: string;
  label: string;
  heading: string;
  subtitle: string;
  keywords: string[];
  category_ids: number[];
  columns: Column[];
  rows: Array<Record<string, string>>;
  is_default: boolean;
  _id: string;
};

type Props = {
  sizeGuide: { groups: Array<Omit<Group, "_id" | "category_ids"> & { category_ids?: number[] }> };
};

let counter = 0;
const localId = () => `g-${Date.now()}-${counter++}`;

const slug = (value: string, fallback: string) => {
  const key = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return key || fallback;
};

const withIds = (groups: Props["sizeGuide"]["groups"]): Group[] =>
  groups.map((group) => ({
    ...group,
    keywords: [...(group.keywords ?? [])],
    category_ids: [...(group.category_ids ?? [])],
    columns: group.columns.map((column) => ({ ...column })),
    rows: group.rows.map((row) => ({ ...row })),
    _id: localId(),
  }));

const serialize = (groups: Group[]) => JSON.stringify(groups.map(({ _id, ...rest }) => rest));

const blankTable = (): Group => ({
  key: "",
  label: "",
  heading: "",
  subtitle: "",
  keywords: [],
  category_ids: [],
  columns: [
    { key: "size", label: "Size" },
    { key: "chest", label: "Chest CM" },
    { key: "length", label: "Length CM" },
  ],
  rows: [
    { size: "S", chest: "", length: "" },
    { size: "M", chest: "", length: "" },
    { size: "L", chest: "", length: "" },
  ],
  is_default: false,
  _id: localId(),
});

/** Words in the table name that product pages use to pick it ("Men's shirts" → men, mens, shirt, shirts). */
const keywordsFromName = (label: string) => {
  const words = label
    .toLowerCase()
    .replace(/'/g, "")
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2);
  const out = new Set<string>();
  words.forEach((word) => {
    out.add(word);
    if (word.endsWith("s")) out.add(word.slice(0, -1));
    else out.add(`${word}s`);
  });
  return Array.from(out);
};

const quietRemoveClass =
  "inline-flex shrink-0 items-center justify-center rounded-lg text-admin-muted transition hover:bg-admin-danger-tint hover:text-admin-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold";

export default function SizeGuide({ sizeGuide }: Props) {
  const [groups, setGroups] = useState<Group[]>(() => withIds(sizeGuide.groups));
  const [savedSnapshot, setSavedSnapshot] = useState(() => serialize(withIds(sizeGuide.groups)));
  const [activeId, setActiveId] = useState<string>(() => groups[0]?._id ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const active = groups.find((group) => group._id === activeId) ?? groups[0] ?? null;
  const dirty = useMemo(() => serialize(groups) !== savedSnapshot, [groups, savedSnapshot]);

  const update = (updater: (group: Group) => Group) => {
    if (!active) return;
    setGroups((prev) => prev.map((group) => (group._id === active._id ? updater(group) : group)));
  };

  const addTable = () => {
    const table = blankTable();
    setGroups((prev) => [...prev, table]);
    setActiveId(table._id);
    setConfirmDelete(false);
  };

  const deleteTable = () => {
    if (!active || active.is_default) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setConfirmDelete(false);
    setGroups((prev) => {
      const next = prev.filter((group) => group._id !== active._id);
      setActiveId(next[0]?._id ?? "");
      return next;
    });
  };

  const setHeading = (index: number, label: string) =>
    update((group) => ({ ...group, columns: group.columns.map((column, i) => (i === index ? { ...column, label } : column)) }));

  const addColumn = () =>
    update((group) => {
      const key = `col-${Date.now().toString(36)}`;
      return { ...group, columns: [...group.columns, { key, label: "New column" }], rows: group.rows.map((row) => ({ ...row, [key]: "" })) };
    });

  const removeColumn = (index: number) =>
    update((group) => {
      if (group.columns.length <= 1) return group;
      const removed = group.columns[index];
      return {
        ...group,
        columns: group.columns.filter((_, i) => i !== index),
        rows: group.rows.map((row) => {
          const next = { ...row };
          delete next[removed.key];
          return next;
        }),
      };
    });

  const setCell = (rowIndex: number, key: string, value: string) =>
    update((group) => ({ ...group, rows: group.rows.map((row, i) => (i === rowIndex ? { ...row, [key]: value } : row)) }));

  const addRow = () => update((group) => ({ ...group, rows: [...group.rows, Object.fromEntries(group.columns.map((column) => [column.key, ""]))] }));

  const removeRow = (rowIndex: number) => update((group) => ({ ...group, rows: group.rows.filter((_, i) => i !== rowIndex) }));

  const save = async () => {
    if (groups.some((group) => !group.label.trim())) {
      toast.error("Give every table a name.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        groups: groups.map(({ _id, ...group }, index) => ({
          ...group,
          key: group.key || slug(group.label, `table-${index + 1}`),
          heading: group.heading.trim() || `${group.label.trim()} size guide`,
          keywords: group.keywords.length ? group.keywords : keywordsFromName(group.label),
          columns: group.columns.map((column, i) => ({ key: column.key || slug(column.label, `col-${i + 1}`), label: column.label })),
        })),
      };
      const data = await adminFetch<{ size_guide: Props["sizeGuide"]; message?: string }>("/admin/other/size-guide", { method: "PUT", body: payload });
      const next = withIds(data.size_guide.groups);
      setGroups(next);
      setSavedSnapshot(serialize(next));
      setActiveId((next.find((group) => group.label === active?.label) ?? next[0])?._id ?? "");
      toast.success(data.message || "Measurements saved.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Unable to save measurements.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    const reset = withIds(sizeGuide.groups);
    setGroups(reset);
    setSavedSnapshot(serialize(reset));
    setActiveId(reset[0]?._id ?? "");
    setError(null);
  };

  return (
    <AdminPage
      title="Measurements"
      description="The size tables customers see on product pages."
      backHref="/admin/other"
      backLabel="Settings"
      actions={
        <Button size="md" icon={<Plus className="h-4 w-4" />} onClick={addTable}>
          New table
        </Button>
      }
    >
      {error ? <Notice tone="error">{error}</Notice> : null}

      {active ? (
        <>
          <SegmentedTabs
            value={active._id}
            onChange={(id) => {
              setActiveId(id);
              setConfirmDelete(false);
            }}
            tabs={groups.map((group) => ({ key: group._id, label: group.label || "New table" }))}
          />

          <Card>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Table name" htmlFor="table-name" className="min-w-0">
                <Input
                  id="table-name"
                  value={active.label}
                  onChange={(event) => update((group) => ({ ...group, label: event.target.value }))}
                  placeholder="e.g. Men's shirts"
                  autoFocus={!active.label}
                />
              </Field>
              <Field label="Title customers see" htmlFor="table-heading" hint="Optional" className="min-w-0">
                <Input
                  id="table-heading"
                  value={active.heading}
                  onChange={(event) => update((group) => ({ ...group, heading: event.target.value }))}
                  placeholder={`${active.label || "Men's shirts"} size guide`}
                />
              </Field>
            </div>
          </Card>

          <Card title="Sizes" description="Press Enter in the last box to start a new row." padding="none">
            <div className="relative overflow-x-auto px-3 sm:px-4">
              <table className="w-full border-separate border-spacing-x-1 border-spacing-y-2">
                <thead>
                  <tr>
                    {active.columns.map((column, index) => (
                      <th key={index} className="text-left font-normal">
                        <div className="relative min-w-[8.5rem]">
                          <input
                            value={column.label}
                            onChange={(event) => setHeading(index, event.target.value)}
                            className={`${inputClass} !bg-admin-sunken font-semibold ${active.columns.length > 1 ? "pr-11" : ""}`}
                            aria-label={`Column ${index + 1} heading`}
                          />
                          {active.columns.length > 1 ? (
                            <button
                              type="button"
                              aria-label={`Remove column ${column.label}`}
                              title="Remove column"
                              onClick={() => removeColumn(index)}
                              className={`${quietRemoveClass} absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2`}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          ) : null}
                        </div>
                      </th>
                    ))}
                    <th className="w-10">
                      <span className="sr-only">Remove row</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {active.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {active.columns.map((column, colIndex) => (
                        <td key={colIndex}>
                          <input
                            size={8}
                            value={row[column.key] ?? ""}
                            onChange={(event) => setCell(rowIndex, column.key, event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" && rowIndex === active.rows.length - 1 && colIndex === active.columns.length - 1) {
                                event.preventDefault();
                                addRow();
                              }
                            }}
                            className={`${inputClass} ${colIndex === 0 ? "font-semibold" : ""}`}
                            aria-label={`${column.label} row ${rowIndex + 1}`}
                          />
                        </td>
                      ))}
                      <td>
                        <button
                          type="button"
                          aria-label={`Remove row ${rowIndex + 1}`}
                          title="Remove row"
                          onClick={() => removeRow(rowIndex)}
                          className={`${quietRemoveClass} h-10 w-10`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-admin-line px-5 py-4 sm:px-6">
              <Button icon={<Plus className="h-4 w-4" />} onClick={addRow}>
                Add row
              </Button>
              <Button icon={<Plus className="h-4 w-4" />} onClick={addColumn}>
                Add column
              </Button>
            </div>
          </Card>

          {!active.is_default ? (
            <Button
              variant={confirmDelete ? "danger" : "dangerGhost"}
              icon={<Trash2 className="h-4 w-4" />}
              onClick={deleteTable}
              onBlur={() => setConfirmDelete(false)}
            >
              {confirmDelete ? "Delete this table?" : "Delete table"}
            </Button>
          ) : null}
        </>
      ) : (
        <Card>
          <EmptyState icon={<Ruler className="h-5 w-5" />} title="No tables yet" description='Press "New table" to add one.' />
        </Card>
      )}

      <SaveBar dirty={dirty} saving={saving} onSave={save} onDiscard={discard} label="Save measurements" note="Applies to product pages as soon as you save." />
    </AdminPage>
  );
}
