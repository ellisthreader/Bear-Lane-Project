import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useAdminSupport } from "@/Context/AdminSupportContext";
import { Button, Card, Chip, Dialog, EmptyState, Field, Input, Notice, Select, Textarea, Toggle } from "@/Components/Admin/ui";

const categories = [
  { value: "general", label: "General" },
  { value: "orders", label: "Orders & Shipping" },
  { value: "returns", label: "Returns & Refunds" },
  { value: "account", label: "Account Management" },
  { value: "payments", label: "Payments & Billing" },
  { value: "technical", label: "Technical Support" },
  { value: "privacy", label: "Privacy & Security" },
];

const emptyForm = {
  title: "",
  category: "general",
  excerpt: "",
  body: "",
  is_published: true,
};

export default function ArticlesTab() {
  const { articles, createArticle, updateArticle, deleteArticle, saving } = useAdminSupport();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const sortedArticles = useMemo(
    () =>
      [...articles].sort((a, b) => {
        const aTime = a.updated_at ? new Date(a.updated_at).getTime() : 0;
        const bTime = b.updated_at ? new Date(b.updated_at).getTime() : 0;
        return bTime - aTime;
      }),
    [articles]
  );

  const publishedCount = articles.filter((article) => article.is_published).length;

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError(null);
  };

  const openNew = () => {
    // A half-written new article is kept; an abandoned edit is not.
    if (editingId) resetForm();
    setFormOpen(true);
  };

  const cancel = () => {
    resetForm();
    setFormOpen(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    try {
      if (!form.title.trim() || !form.body.trim()) {
        setError("Title and article body are required.");
        return;
      }

      if (editingId) {
        await updateArticle(editingId, form);
      } else {
        await createArticle(form);
      }
      resetForm();
      setFormOpen(false);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not save article.");
    }
  };

  const editArticle = (articleId: number) => {
    const article = articles.find((entry) => entry.id === articleId);
    if (!article || article.is_readonly) return;
    setEditingId(article.id);
    setError(null);
    setForm({
      title: article.title,
      category: article.category,
      excerpt: article.excerpt || "",
      body: article.body,
      is_published: article.is_published,
    });
    setFormOpen(true);
  };

  const newButton = (
    <Button variant="primary" size="md" onClick={openNew} icon={<Plus className="h-4 w-4" />}>
      New article
    </Button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-admin-muted">
          {publishedCount} published · {articles.length - publishedCount} drafts
        </p>
        {sortedArticles.length > 0 ? newButton : null}
      </div>

      <Card padding="none">
        {sortedArticles.length === 0 ? (
          <EmptyState
            title="No help articles yet"
            description="Articles appear in the Help Centre and search results."
            action={newButton}
          />
        ) : (
          <ul className="divide-y divide-admin-line">
            {sortedArticles.map((article) => (
              <li key={article.id} className="px-5 py-5 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="break-words text-[17px] font-semibold">{article.title}</h2>
                    <p className="text-[13px] text-admin-muted">
                      {categories.find((category) => category.value === article.category)?.label || article.category}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Chip tone={article.is_published ? "success" : "gold"}>{article.is_published ? "Published" : "Draft"}</Chip>
                    {article.is_readonly ? <Chip>Static</Chip> : null}
                  </div>
                </div>

                {article.excerpt ? <p className="mt-2 break-words text-[15px] text-admin-body">{article.excerpt}</p> : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button onClick={() => editArticle(article.id)} disabled={article.is_readonly}>
                    Edit
                  </Button>
                  <Button variant="ghost" onClick={() => updateArticle(article.id, { is_published: !article.is_published })}>
                    {article.is_published ? "Move to draft" : "Publish"}
                  </Button>
                  <Button
                    variant="dangerGhost"
                    className="ml-auto"
                    disabled={article.is_readonly}
                    onClick={() => {
                      if (article.is_readonly) return;
                      if (!confirm("Delete this article?")) return;
                      void deleteArticle(article.id);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="!mt-0">
        <Dialog
          open={formOpen}
          onClose={() => setFormOpen(false)}
          size="lg"
          title={editingId ? "Edit article" : "New article"}
          description="Articles appear in the Help Centre and search results."
          footer={
            <>
              <Button variant="ghost" onClick={cancel}>
                Cancel
              </Button>
              <Button type="submit" form="support-article-form" variant="primary" loading={saving}>
                {editingId ? "Update article" : "Add article"}
              </Button>
            </>
          }
        >
          <form id="support-article-form" onSubmit={submit} className="space-y-4">
            <Field label="Title" htmlFor="article-title">
              <Input
                id="article-title"
                value={form.title}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                placeholder="e.g. Delivery delays explained"
              />
            </Field>

            <Field label="Category" htmlFor="article-category">
              <Select
                id="article-category"
                value={form.category}
                onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
              >
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Short summary" htmlFor="article-excerpt">
              <Input
                id="article-excerpt"
                value={form.excerpt}
                onChange={(event) => setForm((prev) => ({ ...prev, excerpt: event.target.value }))}
                placeholder="Shown on cards and previews"
              />
            </Field>

            <Field label="Article" htmlFor="article-body" hint="Leave a blank line between paragraphs.">
              <Textarea
                id="article-body"
                rows={10}
                value={form.body}
                onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
              />
            </Field>

            <Toggle
              label="Publish immediately"
              checked={form.is_published}
              onChange={(next) => setForm((prev) => ({ ...prev, is_published: next }))}
            />

            {error ? <Notice tone="error">{error}</Notice> : null}
          </form>
        </Dialog>
      </div>
    </div>
  );
}
