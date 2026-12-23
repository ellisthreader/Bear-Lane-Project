import { Link } from "@inertiajs/react";
import { useEffect, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronRight, RefreshCw } from "lucide-react";
import {
  AdminPage,
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  Input,
  Notice,
  StatGrid,
  buttonClass,
  tableClass,
  tdClass,
  thClass,
} from "@/Components/Admin/ui";

export type RangeKey = "today" | "week" | "month" | "year" | "custom";

type TimelinePoint = {
  date: string;
  label: string;
  revenue: number;
  orders: number;
};

type TransactionRow = {
  id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  amount: number;
  status: string;
  created_at: string | null;
  payment_reference: string | null;
  archived_at: string | null;
};

type RefundRow = {
  id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  amount: number;
  currency: string;
  fees: number;
  stripe_refund_id: string;
  refunded_at: string | null;
};

type TopCustomerRow = {
  key: string;
  customer_name: string;
  username: string | null;
  customer_email: string;
  avatar: string | null;
  orders_count: number;
  total_spent: number;
  last_order_at: string | null;
};

type BestSellingRow = {
  product_id: number | null;
  product_name: string;
  product_slug: string | null;
  units_sold: number;
  revenue: number;
  orders_count: number;
};

type ReviewSummary = {
  total_reviews: number;
  approved_reviews: number;
  flagged_reviews: number;
  average_rating: number;
  reviews_with_images: number;
};

type RatingBreakdownRow = {
  rating: number;
  count: number;
  share: number;
};

type ReviewStats = {
  summary: ReviewSummary;
  rating_breakdown: RatingBreakdownRow[];
  top_reviewed_products: Array<{
    product_id: number | null;
    product_name: string;
    product_slug: string | null;
    reviews_count: number;
    average_rating: number;
  }>;
  recent_reviews: Array<{
    id: number;
    product_name: string;
    customer_name: string;
    rating: number;
    status: string;
    created_at: string | null;
  }>;
};

type AnalyticsPayload = {
  cards: {
    total_revenue: number;
    total_users: number;
    total_orders: number;
    net_profit: number;
    total_refunds: number;
    total_fees: number;
    best_selling_product_name: string;
    best_selling_product_units: number;
    reviews_total: number;
    reviews_average: number;
  };
  timeline: TimelinePoint[];
  recent_transactions: TransactionRow[];
  recent_refunds: RefundRow[];
  top_customers: TopCustomerRow[];
  best_selling_products: BestSellingRow[];
  review_stats: ReviewStats;
  meta: {
    range_start: string;
    range_end: string;
    range_label: string;
    time_zone: string;
  };
};

type StatisticsProps = {
  initial_range?: RangeKey;
  initial_date_from?: string;
  initial_date_to?: string;
  analytics?: AnalyticsPayload;
};

const EMPTY_ANALYTICS: AnalyticsPayload = {
  cards: {
    total_revenue: 0,
    total_users: 0,
    total_orders: 0,
    net_profit: 0,
    total_refunds: 0,
    total_fees: 0,
    best_selling_product_name: "No sales in this range",
    best_selling_product_units: 0,
    reviews_total: 0,
    reviews_average: 0,
  },
  timeline: [],
  recent_transactions: [],
  recent_refunds: [],
  top_customers: [],
  best_selling_products: [],
  review_stats: {
    summary: {
      total_reviews: 0,
      approved_reviews: 0,
      flagged_reviews: 0,
      average_rating: 0,
      reviews_with_images: 0,
    },
    rating_breakdown: [],
    top_reviewed_products: [],
    recent_reviews: [],
  },
  meta: {
    range_start: "",
    range_end: "",
    range_label: "No range selected",
    time_zone: "Europe/London",
  },
};

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: "today", label: "Today" },
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
  { key: "custom", label: "Custom" },
];

export const money = (value?: number | null, currency = "GBP") => {
  const amount = Number(value || 0);
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `£${amount.toFixed(2)}`;
  }
};

export const wholeNumber = (value?: number | null) => new Intl.NumberFormat("en-GB").format(Number(value || 0));

const formatDateTime = (value?: string | null) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

/** "This month, 1 to 31 December 2026" from the two yyyy-mm-dd dates of the range on screen. */
export const describeRange = (range: RangeKey, from: string, to: string) => {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "";

  const full = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const sameYear = start.getFullYear() === end.getFullYear();
  let dates = full(start);
  if (from !== to) {
    const first =
      sameYear && start.getMonth() === end.getMonth()
        ? String(start.getDate())
        : sameYear
        ? start.toLocaleDateString("en-GB", { day: "numeric", month: "long" })
        : full(start);
    dates = `${first} to ${full(end)}`;
  }

  const prefix = { today: "Today", week: "This week", month: "This month", year: "This year", custom: "" }[range];
  return prefix ? `${prefix}, ${dates}` : dates;
};

export function RangePicker({
  range,
  dateFrom,
  dateTo,
  loading,
  note,
  onSelect,
  onDateFrom,
  onDateTo,
  onApply,
}: {
  range: RangeKey;
  dateFrom: string;
  dateTo: string;
  loading: boolean;
  note?: string;
  onSelect: (next: RangeKey) => void;
  onDateFrom: (next: string) => void;
  onDateTo: (next: string) => void;
  onApply: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div role="group" aria-label="Date range" className="flex w-full gap-1 rounded-xl bg-admin-sunken p-1 sm:w-auto">
          {RANGE_OPTIONS.map((option) => {
            const active = range === option.key;
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(option.key)}
                className={`h-10 flex-1 whitespace-nowrap rounded-lg px-1 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold sm:flex-none sm:px-4 ${
                  active ? "bg-white font-semibold text-admin-ink shadow-sm" : "font-medium text-admin-muted hover:text-admin-ink"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        {note ? <p className="text-sm text-admin-muted">{note}</p> : null}
      </div>

      {range === "custom" ? (
        <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
          <Field label="From" htmlFor="range-from" className="min-w-0 sm:w-48">
            <Input id="range-from" type="date" value={dateFrom} onChange={(event) => onDateFrom(event.target.value)} className="min-w-0" />
          </Field>
          <Field label="To" htmlFor="range-to" className="min-w-0 sm:w-48">
            <Input id="range-to" type="date" value={dateTo} onChange={(event) => onDateTo(event.target.value)} className="min-w-0" />
          </Field>
          <Button variant="primary" size="md" onClick={onApply} disabled={loading || !dateFrom || !dateTo} className="col-span-2">
            Apply dates
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chart                                                               */
/* ------------------------------------------------------------------ */

/** Measures a box so the chart is drawn at real size and its text stays readable on phones. */
function useElementWidth() {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!node) return;
    const measure = () => setWidth(node.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  return [setNode, width] as const;
}

function niceTicks(min: number, max: number, whole: boolean) {
  // Aim for about five steps, which gives a tidy 0 to 5 on a star rating.
  const rough = (max - min) / 5;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalised = rough / magnitude;
  let step = (normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10) * magnitude;
  if (whole) step = Math.max(1, Math.ceil(step));
  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);
  return Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toFixed(6)));
}

const CHART_TONES = {
  accent: { stroke: "stroke-admin-accent", fill: "fill-admin-accent" },
  info: { stroke: "stroke-admin-info", fill: "fill-admin-info" },
};

export function TrendChart({
  data,
  name,
  format,
  kind = "line",
  tone = "accent",
  whole = false,
  domain,
  height = 240,
}: {
  data: Array<{ label: string; value: number }>;
  name: string;
  format: (value: number) => string;
  kind?: "line" | "bar";
  tone?: keyof typeof CHART_TONES;
  whole?: boolean;
  domain?: [number, number];
  height?: number;
}) {
  const [boxRef, width] = useElementWidth();
  const [active, setActive] = useState<number | null>(null);

  if (data.length === 0) return <EmptyState compact title="No data for this period" />;

  const values = data.map((point) => Number(point.value || 0));
  const ticks = niceTicks(domain ? domain[0] : Math.min(0, ...values), domain ? domain[1] : Math.max(1, ...values), whole);
  const yMin = ticks[0];
  const yMax = ticks[ticks.length - 1];
  const tickText = (value: number) => format(value).replace(/\.00$/, "");

  const left = Math.max(...ticks.map((tick) => tickText(tick).length)) * 8 + 8;
  const top = 8;
  const plotWidth = Math.max(1, width - left - 6);
  const plotHeight = height - top - 28;
  const count = data.length;
  const slot = plotWidth / count;

  const xAt = (index: number) =>
    kind === "bar"
      ? left + slot * (index + 0.5)
      : count <= 1
      ? left + plotWidth / 2
      : left + (index / (count - 1)) * plotWidth;
  const yAt = (value: number) => top + plotHeight - ((value - yMin) / (yMax - yMin)) * plotHeight;
  const baseline = yAt(0);

  const line = values.map((value, index) => `${index === 0 ? "M" : "L"}${xAt(index)},${yAt(value)}`).join(" ");
  const area = `${line} L${xAt(count - 1)},${baseline} L${xAt(0)},${baseline} Z`;
  const barWidth = Math.min(36, Math.max(1, slot > 4 ? slot - 2 : slot));

  const showAllLabels = count * 64 <= plotWidth;
  const labelIndexes = showAllLabels
    ? data.map((_, index) => index)
    : Array.from(new Set([0, Math.floor((count - 1) / 2), count - 1]));

  const pick = (event: ReactPointerEvent<SVGSVGElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - left;
    const index = kind === "bar" ? Math.floor(x / slot) : count <= 1 ? 0 : Math.round((x / plotWidth) * (count - 1));
    setActive(Math.min(count - 1, Math.max(0, index)));
  };

  const point = active !== null ? data[active] : undefined;
  const colours = CHART_TONES[tone];

  return (
    <div ref={boxRef} className="relative min-w-0" style={{ height }}>
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          className="absolute left-0 top-0 touch-pan-y"
          role="img"
          aria-label={`${name} chart`}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={left} y1={yAt(tick)} x2={left + plotWidth} y2={yAt(tick)} className="stroke-admin-line" />
              <text x={left - 8} y={yAt(tick) + 4.5} textAnchor="end" fontSize="13" className="fill-admin-muted">
                {tickText(tick)}
              </text>
            </g>
          ))}

          {kind === "bar" ? (
            values.map((value, index) => {
              const y = yAt(value);
              const barHeight = baseline - y;
              if (barHeight <= 0) return null;
              const x = xAt(index) - barWidth / 2;
              const radius = Math.min(4, barWidth / 2, barHeight);
              return (
                <path
                  key={index}
                  d={`M${x},${baseline}V${y + radius}Q${x},${y} ${x + radius},${y}H${x + barWidth - radius}Q${x + barWidth},${y} ${x + barWidth},${y + radius}V${baseline}Z`}
                  className={colours.fill}
                  opacity={active === null || active === index ? 1 : 0.55}
                />
              );
            })
          ) : (
            <>
              <path d={area} className={colours.fill} opacity={0.08} />
              <path d={line} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={colours.stroke} />
              {count <= 14
                ? values.map((value, index) => (
                    <circle key={index} cx={xAt(index)} cy={yAt(value)} r={4} strokeWidth={2} className={`${colours.fill} stroke-white`} />
                  ))
                : null}
              {active !== null && point ? (
                <>
                  <line x1={xAt(active)} y1={top} x2={xAt(active)} y2={top + plotHeight} className="stroke-admin-line-strong" />
                  <circle cx={xAt(active)} cy={yAt(values[active])} r={5} strokeWidth={2} className={`${colours.fill} stroke-white`} />
                </>
              ) : null}
            </>
          )}

          {labelIndexes.map((index) => {
            const first = index === 0 && count > 1 && (!showAllLabels || kind === "line");
            const last = index === count - 1 && count > 1 && (!showAllLabels || kind === "line");
            const x = !showAllLabels && first ? left : !showAllLabels && last ? left + plotWidth : xAt(index);
            return (
              <text
                key={index}
                x={x}
                y={height - 6}
                textAnchor={first ? "start" : last ? "end" : "middle"}
                fontSize="13"
                className="fill-admin-muted"
              >
                {data[index].label}
              </text>
            );
          })}
        </svg>
      ) : null}

      {width > 0 && active !== null && point ? (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-admin-ink px-3 py-2 text-[13px] text-white"
          style={{
            left: Math.min(Math.max(xAt(active), 80), Math.max(80, width - 80)),
            top: Math.max(0, yAt(values[active]) - 62),
          }}
        >
          <p className="text-white/75">{point.label}</p>
          <p className="font-semibold">
            {name}: {format(point.value)}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lists                                                               */
/* ------------------------------------------------------------------ */

function StatusChip({ status }: { status: string }) {
  const value = status.toLowerCase();
  const tone = value.includes("deliver")
    ? "success"
    : value.includes("cancel")
    ? "danger"
    : value.includes("dispatch") || value.includes("ship")
    ? "info"
    : value.includes("pack") || value.includes("pending")
    ? "gold"
    : "neutral";
  const text = value.replace(/_/g, " ");

  return <Chip tone={tone}>{text.charAt(0).toUpperCase() + text.slice(1)}</Chip>;
}

function CustomerAvatar({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  // Stored avatars can be a full address or a file path inside public storage.
  const url = src && !src.endsWith("avatars/default.png") ? (/^(https?:|data:|\/)/.test(src) ? src : `/storage/${src}`) : null;

  useEffect(() => setFailed(false), [url]);

  if (!url || failed) {
    return (
      <span aria-hidden className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-admin-tint text-[15px] font-semibold text-admin-accent">
        {(name || "C").charAt(0).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      loading="lazy"
      decoding="async"
      src={url}
      alt=""
      onError={() => setFailed(true)}
      className="h-10 w-10 shrink-0 rounded-full object-cover"
    />
  );
}

export default function Statistics({
  initial_range = "month",
  initial_date_from = "",
  initial_date_to = "",
  analytics: initialAnalytics,
}: StatisticsProps) {
  const [range, setRange] = useState<RangeKey>(initial_range);
  const [shownRange, setShownRange] = useState<RangeKey>(initial_range);
  const [dateFrom, setDateFrom] = useState(initial_date_from);
  const [dateTo, setDateTo] = useState(initial_date_to);
  const [analytics, setAnalytics] = useState<AnalyticsPayload>(initialAnalytics || EMPTY_ANALYTICS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = async (nextRange: RangeKey, nextDateFrom = dateFrom, nextDateTo = dateTo) => {
    const params = new URLSearchParams({ range: nextRange });
    if (nextRange === "custom") {
      if (nextDateFrom) params.set("date_from", nextDateFrom);
      if (nextDateTo) params.set("date_to", nextDateTo);
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/admin/statistics/data?${params.toString()}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message || "Unable to load statistics right now.");
      }

      const loadedRange = (payload?.range as RangeKey) || nextRange;
      setRange(loadedRange);
      setShownRange(loadedRange);
      setDateFrom(String(payload?.date_from || nextDateFrom || ""));
      setDateTo(String(payload?.date_to || nextDateTo || ""));
      setAnalytics(payload?.analytics || EMPTY_ANALYTICS);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load statistics right now.");
    } finally {
      setLoading(false);
    }
  };

  const buildMetricHref = (metric: string) => {
    const params = new URLSearchParams({ range });
    if (range === "custom") {
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
    }
    return `/admin/statistics/${metric}?${params.toString()}`;
  };

  const { cards, meta, timeline } = analytics;
  const dates = describeRange(shownRange, meta.range_start, meta.range_end) || meta.range_label;
  const timeZone = meta.time_zone === "Europe/London" ? "UK time" : meta.time_zone;

  const note = (text: string) => (
    <span className="flex items-end justify-between gap-2">
      <span className="min-w-0">{text}</span>
      <ChevronRight className="h-4 w-4 shrink-0" />
    </span>
  );

  const stats = [
    {
      label: "Revenue",
      value: money(cards.total_revenue),
      note: note(`Refunds ${money(cards.total_refunds)} · Fees ${money(cards.total_fees)}`),
      href: buildMetricHref("total_revenue"),
    },
    {
      label: "Net profit",
      value: money(cards.net_profit),
      note: note("After refunds and card fees"),
      href: buildMetricHref("net_profit"),
    },
    {
      label: "Orders",
      value: wholeNumber(cards.total_orders),
      note: note("Placed in this period"),
      href: buildMetricHref("total_orders"),
    },
    {
      label: "New customers",
      value: wholeNumber(cards.total_users),
      note: note("Accounts created"),
      href: buildMetricHref("total_users"),
    },
    {
      label: "Best seller",
      value: <span className="block text-lg leading-snug sm:text-xl">{cards.best_selling_product_name}</span>,
      note: note(`${wholeNumber(cards.best_selling_product_units)} sold`),
      href: buildMetricHref("best_selling_products"),
    },
    {
      label: "Average review",
      value: `${cards.reviews_average.toFixed(2)} / 5`,
      note: note(`${wholeNumber(cards.reviews_total)} ${cards.reviews_total === 1 ? "review" : "reviews"}`),
      href: buildMetricHref("reviews"),
    },
  ];

  const reportLink = (metric: string) => (
    <Link href={buildMetricHref(metric)} className={buttonClass("ghost", "sm")}>
      Full report
    </Link>
  );

  return (
    <AdminPage
      title="Statistics"
      description={`${dates} (${timeZone})`}
      actions={
        <Button onClick={() => void loadAnalytics(range, dateFrom, dateTo)} loading={loading} icon={<RefreshCw className="h-4 w-4" />}>
          Refresh
        </Button>
      }
    >
      <RangePicker
        range={range}
        dateFrom={dateFrom}
        dateTo={dateTo}
        loading={loading}
        onSelect={(next) => {
          setRange(next);
          if (next !== "custom") {
            void loadAnalytics(next, dateFrom, dateTo);
          }
        }}
        onDateFrom={setDateFrom}
        onDateTo={setDateTo}
        onApply={() => void loadAnalytics("custom", dateFrom, dateTo)}
      />

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div aria-busy={loading} className={`space-y-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
        <StatGrid stats={stats} className="lg:!grid-cols-3" />

        <Card title="Revenue" actions={reportLink("total_revenue")}>
          <TrendChart
            name="Revenue"
            data={timeline.map((point) => ({ label: point.label, value: Number(point.revenue || 0) }))}
            format={money}
          />
        </Card>

        <Card title="Orders per day" actions={reportLink("total_orders")}>
          <TrendChart
            name="Orders"
            kind="bar"
            whole
            data={timeline.map((point) => ({ label: point.label, value: Number(point.orders || 0) }))}
            format={wholeNumber}
          />
        </Card>

        <Card title="Recent transactions" padding="none">
          {analytics.recent_transactions.length === 0 ? (
            <div className="border-t border-admin-line">
              <EmptyState compact title="No transactions in this period" />
            </div>
          ) : (
            <>
              <ul className="divide-y divide-admin-line border-t border-admin-line md:hidden">
                {analytics.recent_transactions.map((transaction) => (
                  <li key={transaction.id} className="space-y-2 px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-all font-semibold">#{transaction.order_number}</p>
                      <p className="shrink-0 font-semibold tabular-nums">{money(transaction.amount)}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="break-words text-[15px]">{transaction.customer_name}</p>
                      <p className="break-all text-[13px] text-admin-muted">{transaction.customer_email || "No email"}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-admin-muted">
                      <StatusChip status={transaction.status} />
                      {transaction.archived_at ? <Chip>Archived</Chip> : null}
                      <span>{formatDateTime(transaction.created_at)}</span>
                    </div>
                    {transaction.payment_reference ? (
                      <p className="break-all text-[13px] text-admin-muted">Transaction {transaction.payment_reference}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
              <div className="relative hidden overflow-x-auto border-t border-admin-line md:block">
                <table className={`${tableClass} [&_tbody_tr:last-child_td]:border-b-0`}>
                  <thead>
                    <tr>
                      {["Date", "Order", "Customer", "Status", "Amount", "Transaction"].map((heading) => (
                        <th key={heading} className={thClass}>
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.recent_transactions.map((transaction) => (
                      <tr key={transaction.id}>
                        <td className={tdClass}>{formatDateTime(transaction.created_at)}</td>
                        <td className={`${tdClass} whitespace-nowrap font-semibold`}>#{transaction.order_number}</td>
                        <td className={tdClass}>
                          <p className="font-medium">{transaction.customer_name}</p>
                          <p className="break-all text-[13px] text-admin-muted">{transaction.customer_email || "No email"}</p>
                        </td>
                        <td className={tdClass}>
                          <div className="flex flex-col items-start gap-1">
                            <StatusChip status={transaction.status} />
                            {transaction.archived_at ? <Chip>Archived</Chip> : null}
                          </div>
                        </td>
                        <td className={`${tdClass} whitespace-nowrap font-semibold tabular-nums`}>{money(transaction.amount)}</td>
                        <td className={tdClass}>
                          <span className="block max-w-[160px] break-all text-[13px] text-admin-muted">
                            {transaction.payment_reference || "None"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[repeat(2,minmax(0,1fr))] xl:items-start">
          <Card title="Top customers" description="Highest spenders in this period." padding="none">
            {analytics.top_customers.length === 0 ? (
              <div className="border-t border-admin-line">
                <EmptyState compact title="No customer spending in this period" />
              </div>
            ) : (
              <ol className="divide-y divide-admin-line border-t border-admin-line">
                {analytics.top_customers.slice(0, 6).map((customer, index) => (
                  <li key={customer.key} className="flex min-h-[68px] items-center gap-3 px-5 py-3 sm:px-6">
                    <span className="w-4 shrink-0 text-[13px] tabular-nums text-admin-muted">{index + 1}</span>
                    <CustomerAvatar src={customer.avatar} name={customer.customer_name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{customer.customer_name}</p>
                      <p className="text-[13px] text-admin-muted">
                        {customer.orders_count} {customer.orders_count === 1 ? "order" : "orders"} · last{" "}
                        {formatDateTime(customer.last_order_at)}
                      </p>
                    </div>
                    <p className="shrink-0 text-[15px] font-semibold tabular-nums">{money(customer.total_spent)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card title="Recent refunds" padding="none">
            {analytics.recent_refunds.length === 0 ? (
              <div className="border-t border-admin-line">
                <EmptyState compact title="No refunds in this period" />
              </div>
            ) : (
              <ul className="divide-y divide-admin-line border-t border-admin-line">
                {analytics.recent_refunds.slice(0, 6).map((refund) => (
                  <li key={refund.id} className="flex items-start justify-between gap-3 px-5 py-3.5 sm:px-6">
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium">
                        #{refund.order_number} · {refund.customer_name}
                      </p>
                      <p className="text-[13px] text-admin-muted">
                        {formatDateTime(refund.refunded_at)} · Fee {money(refund.fees, refund.currency)}
                      </p>
                      <p className="break-all text-[13px] text-admin-muted">Ref {refund.stripe_refund_id || "N/A"}</p>
                    </div>
                    <p className="shrink-0 text-[15px] font-semibold tabular-nums">-{money(refund.amount, refund.currency)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </AdminPage>
  );
}
