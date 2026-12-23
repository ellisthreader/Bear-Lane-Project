import React, { useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import {
  Archive,
  BarChart3,
  Check,
  ChevronRight,
  CircleHelp,
  LayoutPanelTop,
  Mail,
  MessageSquare,
  Package,
  Pencil,
  Percent,
  ReceiptText,
  Search,
  Sparkles,
  Star,
  TriangleAlert,
  Truck,
  User,
  type LucideIcon,
} from "lucide-react";
import type { AdminSummary } from "@/Context/AdminSupportContext";
import {
  AdminPage,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  Notice,
  SearchInput,
  Select,
  StatGrid,
  formatMoney,
} from "@/Components/Admin/ui";

type AdminDashboardProps = {
  auth?: {
    user?: {
      name?: string;
    };
  };
  summary?: AdminSummary;
};

type QuoteLookupResult = {
  id: number;
  quote_number: string;
  name: string;
  email: string;
  total: number;
  items: unknown[];
  created_at: string | null;
};

const activityIcons: Record<string, LucideIcon> = {
  package: Package,
  message: MessageSquare,
  faq: CircleHelp,
  article: Pencil,
  sale: BarChart3,
  quote: ReceiptText,
  review: Star,
  archive: Archive,
  alert: TriangleAlert,
  mail: Mail,
  user: User,
};

const commonJobs: Array<{ label: string; href: string; icon: LucideIcon }> = [
  { label: "Add or change products", href: "/admin/products", icon: Package },
  { label: "Change your homepage", href: "/?edit=1", icon: LayoutPanelTop },
  { label: "Create a discount code", href: "/admin/other/discount-codes", icon: Percent },
  { label: "Set delivery prices", href: "/admin/other/delivery", icon: Truck },
];

const formatWhen = (value: string) =>
  new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

type Activity = NonNullable<AdminSummary["activities"]>[number];

/** Tracked admin actions arrive as "Route action completed: admin.x.y • Admin: Name"; keep only who did it. */
const plainDescription = (text: string) => text.replace(/^Route action completed: [\w.-]+( • )?/, "");

function ActivityList({ activities }: { activities: Activity[] }) {
  return (
    <ul className="divide-y divide-admin-line">
      {activities.map((activity) => {
        const Icon = activityIcons[activity.icon] ?? Sparkles;
        return (
          <li key={activity.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-admin-sunken text-admin-muted">
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium text-admin-ink">{activity.title}</p>
              <p className="truncate text-sm text-admin-muted">{plainDescription(activity.description)}</p>
            </div>
            <time className="shrink-0 text-[13px] tabular-nums text-admin-muted">{formatWhen(activity.created_at)}</time>
          </li>
        );
      })}
    </ul>
  );
}

function ActivityHistory({ activities, onClose }: { activities: Activity[]; onClose: () => void }) {
  const [type, setType] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState("");

  const types = useMemo(() => Array.from(new Set(activities.map((activity) => activity.type))).sort(), [activities]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const fromDate = from ? new Date(`${from}T00:00:00`) : null;
    const toDate = to ? new Date(`${to}T23:59:59`) : null;

    return activities.filter((activity) => {
      if (type !== "all" && activity.type !== type) return false;
      const when = new Date(activity.created_at);
      if (fromDate && when < fromDate) return false;
      if (toDate && when > toDate) return false;
      return !needle || `${activity.title} ${activity.description}`.toLowerCase().includes(needle);
    });
  }, [activities, type, from, to, query]);

  return (
    <Dialog open onClose={onClose} title="All activity" size="lg">
      <div className="space-y-4">
        <SearchInput aria-label="Search activity" placeholder="Search activity" value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Type">
            <Select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="all">All types</option>
              {types.map((option) => (
                <option key={option} value={option}>
                  {option.replace(/_/g, " ")}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="From">
            <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </Field>
        </div>
        {filtered.length === 0 ? <EmptyState compact title="Nothing matches those filters" /> : <ActivityList activities={filtered} />}
      </div>
    </Dialog>
  );
}

function QuoteLookup({ onClose }: { onClose: () => void }) {
  const [number, setNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuoteLookupResult | null>(null);

  const items = useMemo(() => {
    if (!Array.isArray(quote?.items)) return [];

    return quote.items.map((item, index) => {
      const row = typeof item === "object" && item !== null ? (item as Record<string, unknown>) : {};
      const name = String(row.name || row.title || row.product_name || row.product || "").trim() || `Item ${index + 1}`;
      const quantity = Number(row.quantity ?? row.qty ?? 1);
      const unitPrice = Number(row.price ?? row.unit_price ?? 0);
      const lineTotal = Number(row.total ?? quantity * unitPrice);

      return {
        key: `${name}-${index}`,
        name,
        quantity: Number.isFinite(quantity) ? quantity : 1,
        unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
        lineTotal: Number.isFinite(lineTotal) ? lineTotal : 0,
      };
    });
  }, [quote]);

  const lookup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const quoteNumber = number.trim();
    if (!quoteNumber) {
      setError("Enter a quote number to continue.");
      setQuote(null);
      return;
    }

    setLoading(true);
    setError(null);
    setQuote(null);

    try {
      const response = await fetch(`/admin/quotes/lookup?quote_number=${encodeURIComponent(quoteNumber)}`, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || "Unable to find that quote.");
      setQuote(payload?.quote || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to find that quote.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open onClose={onClose} title="Find a quote" description="Enter the quote number the customer gave you.">
      <div className="space-y-5">
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={lookup}>
          <Input
            aria-label="Quote number"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            placeholder="BL-QUOTE-12345"
            className="flex-1"
          />
          <Button type="submit" variant="primary" size="md" loading={loading} icon={<Search className="h-4 w-4" />}>
            Search
          </Button>
        </form>

        {error ? <Notice tone="error">{error}</Notice> : null}

        {quote ? (
          <div className="space-y-5">
            <dl className="grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-2">
              {[
                ["Quote number", quote.quote_number],
                ["Created", quote.created_at ? new Date(quote.created_at).toLocaleString("en-GB") : "Unknown"],
                ["Customer", quote.name || "Unknown"],
                ["Email", quote.email || "Unknown"],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-[13px] text-admin-muted">{label}</dt>
                  <dd className="break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="border-t border-admin-line">
              {items.length === 0 ? (
                <EmptyState compact title="No item breakdown for this quote" />
              ) : (
                <ul className="divide-y divide-admin-line">
                  {items.map((item) => (
                    <li key={item.key} className="flex items-start justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <p className="text-[15px] font-medium">{item.name}</p>
                        <p className="text-[13px] text-admin-muted">
                          {item.quantity} × {formatMoney(item.unitPrice)}
                        </p>
                      </div>
                      <p className="shrink-0 text-[15px] tabular-nums">{formatMoney(item.lineTotal)}</p>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex items-center justify-between border-t border-admin-line pt-4 text-lg font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{formatMoney(quote.total)}</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}

export default function AdminDashboard({ auth, summary }: AdminDashboardProps) {
  const [showHistory, setShowHistory] = useState(false);
  const [showQuote, setShowQuote] = useState(false);

  const count = (key: keyof AdminSummary) => Number(summary?.[key] ?? 0);
  const activities = summary?.activities ?? [];

  const attention = [
    {
      count: count("orders_new_count"),
      label: plural(count("orders_new_count"), "order to send", "orders to send"),
      href: "/admin/orders",
      icon: ReceiptText,
    },
    {
      count: count("live_chat_notifications"),
      label: plural(count("live_chat_notifications"), "chat waiting for a reply", "chats waiting for a reply"),
      href: "/admin/support",
      icon: MessageSquare,
    },
    {
      count: count("support_messages_notifications"),
      label: plural(count("support_messages_notifications"), "unread message", "unread messages"),
      href: "/admin/support",
      icon: Mail,
    },
  ].filter((item) => item.count > 0);

  const sales = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(count("product_sales_value"));

  return (
    <AdminPage
      title={`Welcome back, ${auth?.user?.name || "Admin"}`}
      headTitle="Admin Dashboard"
      description="Here is what is happening in your shop."
      actions={
        <Button onClick={() => setShowQuote(true)} icon={<Search className="h-4 w-4" />}>
          Find a quote
        </Button>
      }
    >
      <Card title="Needs your attention" padding="none">
        {attention.length === 0 ? (
          <p className="flex items-center gap-2.5 border-t border-admin-line px-5 py-5 text-[15px] text-admin-body sm:px-6">
            <Check className="h-4 w-4 text-admin-success" />
            You are all caught up.
          </p>
        ) : (
          <ul className="divide-y divide-admin-line border-t border-admin-line">
            {attention.map(({ label, href, icon: Icon }) => (
              <li key={label}>
                <Link href={href} className="flex min-h-[60px] items-center gap-3.5 px-5 transition last:rounded-b-2xl hover:bg-admin-canvas sm:px-6">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-admin-warn-tint text-admin-warn">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 text-[15px] font-medium">{label}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-admin-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <StatGrid
        stats={[
          { label: "Sales, all time", value: sales },
          { label: "Orders", value: count("orders_total_count").toLocaleString("en-GB"), href: "/admin/orders" },
          { label: "Quotes", value: count("quotes_generated").toLocaleString("en-GB") },
          { label: "Reviews", value: count("reviews_left").toLocaleString("en-GB") },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
        <Card
          title="Recent activity"
          actions={
            activities.length > 0 ? (
              <Button variant="ghost" size="xs" onClick={() => setShowHistory(true)}>
                See all
              </Button>
            ) : null
          }
        >
          {activities.length === 0 ? <EmptyState compact title="No activity yet" /> : <ActivityList activities={activities.slice(0, 6)} />}
        </Card>

        <Card title="Common jobs" padding="none" className="order-first lg:order-none">
          <ul className="divide-y divide-admin-line border-t border-admin-line">
            {commonJobs.map(({ label, href, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-[56px] items-center gap-3 px-5 transition hover:bg-admin-canvas sm:px-6">
                  <Icon className="h-[18px] w-[18px] shrink-0 text-admin-muted" />
                  <span className="min-w-0 flex-1 text-[15px]">{label}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-admin-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {showHistory ? <ActivityHistory activities={activities} onClose={() => setShowHistory(false)} /> : null}
      {showQuote ? <QuoteLookup onClose={() => setShowQuote(false)} /> : null}
    </AdminPage>
  );
}
