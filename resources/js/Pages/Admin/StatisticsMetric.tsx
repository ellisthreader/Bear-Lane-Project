import { useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  AdminPage,
  Button,
  Card,
  EmptyState,
  Notice,
  StatGrid,
  tableClass,
  tdClass,
  thClass,
} from "@/Components/Admin/ui";
import { RangePicker, TrendChart, describeRange, money, wholeNumber, type RangeKey } from "./Statistics";

type DetailCard = {
  label: string;
  value: string;
  note?: string;
};

type DetailColumn = {
  key: string;
  label: string;
};

type DetailRow = Record<string, string | number | null>;

type ChartPoint = {
  label: string;
  value: number;
  secondary?: number;
};

type MetricDetail = {
  summary_cards: DetailCard[];
  chart_type: "line" | "bar";
  chart_title: string;
  chart_subtitle: string;
  chart_value_label: string;
  chart_secondary_label?: string | null;
  chart_series: ChartPoint[];
  table_title: string;
  table_columns: DetailColumn[];
  table_rows: DetailRow[];
  secondary_table_title?: string | null;
  secondary_table_columns?: DetailColumn[];
  secondary_table_rows?: DetailRow[];
};

type StatisticsMetricProps = {
  metric: string;
  title: string;
  subtitle: string;
  initial_range?: RangeKey;
  initial_date_from?: string;
  initial_date_to?: string;
  detail?: MetricDetail;
};

const EMPTY_DETAIL: MetricDetail = {
  summary_cards: [],
  chart_type: "line",
  chart_title: "",
  chart_subtitle: "",
  chart_value_label: "",
  chart_secondary_label: null,
  chart_series: [],
  table_title: "",
  table_columns: [],
  table_rows: [],
  secondary_table_title: null,
  secondary_table_columns: [],
  secondary_table_rows: [],
};

/** How many table rows show before "Show all". */
const ROW_LIMIT = 15;

/** Server wording in the console's words: "Customers" rather than "Users". */
const words = (text: string) =>
  text
    .replace(/\bUser(s?)\b/g, "Customer$1")
    .replace(/\buser(s?)\b/g, "customer$1")
    .replace(/\bAvg\b/g, "Average");

const sentence = (text: string) => {
  const lower = words(text).toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
};

const isMoney = (label: string) => /revenue|profit|spent|spend|refund|fee|amount/i.test(label);
const isRating = (label: string) => /rating/i.test(label);
const formatterFor = (label: string) =>
  isMoney(label) ? (value: number) => money(value) : isRating(label) ? (value: number) => value.toFixed(2) : wholeNumber;

/** Products ranked by units: a list reads better than bars with cut-off names underneath. */
function RankedBars({
  series,
  valueLabel,
  secondaryLabel,
}: {
  series: ChartPoint[];
  valueLabel: string;
  secondaryLabel?: string | null;
}) {
  const max = Math.max(1, ...series.map((point) => Number(point.value || 0)));
  const format = formatterFor(valueLabel);
  const formatSecondary = formatterFor(secondaryLabel || "");

  return (
    <ul className="space-y-5">
      {series.map((point, index) => (
        <li key={`${point.label}-${index}`}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 break-words text-[15px] font-medium">{point.label}</span>
            <span className="shrink-0 text-[15px] tabular-nums">
              {format(point.value)} <span className="text-admin-muted">{valueLabel.toLowerCase()}</span>
            </span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-admin-sunken">
            <div className="h-2 rounded-full bg-admin-accent" style={{ width: `${(Number(point.value || 0) / max) * 100}%` }} />
          </div>
          {typeof point.secondary === "number" ? (
            <p className="mt-1.5 text-[13px] text-admin-muted">
              {secondaryLabel ? `${sentence(secondaryLabel)} ` : ""}
              {formatSecondary(point.secondary)}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** One chart per measure, so two different scales never share an axis. */
function MetricCharts({ detail }: { detail: MetricDetail }) {
  const series = detail.chart_series;
  if (series.length === 0) return <EmptyState compact title="No chart data for this period" />;

  const valueLabel = detail.chart_value_label;
  const secondaryLabel = detail.chart_secondary_label;

  if (detail.chart_type === "bar") {
    return <RankedBars series={series} valueLabel={valueLabel} secondaryLabel={secondaryLabel} />;
  }

  const hasSecondary = series.some((point) => typeof point.secondary === "number");
  // Two money lines (net profit and revenue) are only comparable on the same scale.
  const shared =
    hasSecondary && isMoney(valueLabel) && isMoney(secondaryLabel || "")
      ? series.flatMap((point) => [Number(point.value || 0), Number(point.secondary || 0)])
      : null;
  const domain: [number, number] | undefined = shared ? [Math.min(0, ...shared), Math.max(1, ...shared)] : undefined;

  const chart = (label: string, key: "value" | "secondary", tone: "accent" | "info", height: number) => (
    <figure className="min-w-0">
      <figcaption className="mb-3 text-sm font-semibold">{sentence(label)}</figcaption>
      <TrendChart
        name={sentence(label)}
        data={series.map((point) => ({ label: point.label, value: Number(point[key] || 0) }))}
        format={formatterFor(label)}
        whole={!isMoney(label) && !isRating(label)}
        domain={isRating(label) ? [0, 5] : domain}
        tone={tone}
        height={height}
      />
    </figure>
  );

  return (
    <div className="space-y-8">
      {chart(valueLabel, "value", "accent", 240)}
      {hasSecondary ? chart(secondaryLabel || "Second value", "secondary", "info", 200) : null}
    </div>
  );
}

function DataTable({ title, columns, rows }: { title: string; columns: DetailColumn[]; rows: DetailRow[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? rows : rows.slice(0, ROW_LIMIT);
  const cell = (row: DetailRow, key: string) => String(row[key] ?? "");

  return (
    <Card title={sentence(title)} padding="none">
      {rows.length === 0 ? (
        <div className="border-t border-admin-line">
          <EmptyState compact title="Nothing to show for this period" />
        </div>
      ) : (
        <>
          <ul className="divide-y divide-admin-line border-t border-admin-line md:hidden">
            {visible.map((row, index) => (
              <li key={`row-${index}`} className="px-5 py-4">
                <p className="break-words text-[15px] font-semibold">{columns[0] ? cell(row, columns[0].key) : null}</p>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
                  {columns.slice(1).map((column) => (
                    <div key={column.key} className="min-w-0">
                      <dt className="text-[13px] text-admin-muted">{sentence(column.label)}</dt>
                      <dd className="break-words text-sm">{cell(row, column.key)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <div className="relative hidden overflow-x-auto border-t border-admin-line md:block">
            <table className={`${tableClass} tabular-nums [&_tbody_tr:last-child_td]:border-b-0`}>
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column.key} className={thClass}>
                      {sentence(column.label)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row, index) => (
                  <tr key={`row-${index}`}>
                    {columns.map((column) => (
                      <td key={`${index}-${column.key}`} className={tdClass}>
                        {cell(row, column.key)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > ROW_LIMIT ? (
            <div className="border-t border-admin-line px-3 py-2">
              <Button variant="ghost" full onClick={() => setShowAll((value) => !value)}>
                {showAll ? "Show fewer" : `Show all ${rows.length}`}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </Card>
  );
}

export default function StatisticsMetric({
  metric,
  title,
  subtitle,
  initial_range = "month",
  initial_date_from = "",
  initial_date_to = "",
  detail: initialDetail,
}: StatisticsMetricProps) {
  const [range, setRange] = useState<RangeKey>(initial_range);
  const [dateFrom, setDateFrom] = useState(initial_date_from);
  const [dateTo, setDateTo] = useState(initial_date_to);
  const [shown, setShown] = useState({ range: initial_range, from: initial_date_from, to: initial_date_to });
  const [detail, setDetail] = useState<MetricDetail>(initialDetail || EMPTY_DETAIL);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = async (nextRange: RangeKey, nextDateFrom = dateFrom, nextDateTo = dateTo) => {
    const params = new URLSearchParams({ range: nextRange });
    if (nextRange === "custom") {
      if (nextDateFrom) params.set("date_from", nextDateFrom);
      if (nextDateTo) params.set("date_to", nextDateTo);
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/admin/statistics/${metric}/data?${params.toString()}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message || "Unable to load metric details.");
      }

      const loaded = {
        range: (payload?.range as RangeKey) || nextRange,
        from: String(payload?.date_from || nextDateFrom || ""),
        to: String(payload?.date_to || nextDateTo || ""),
      };
      setRange(loaded.range);
      setDateFrom(loaded.from);
      setDateTo(loaded.to);
      setShown(loaded);
      setDetail(payload?.detail || EMPTY_DETAIL);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load metric details.");
    } finally {
      setLoading(false);
    }
  };

  const chartSubtitle =
    detail.chart_type === "bar"
      ? words(detail.chart_subtitle)
      : words(detail.chart_subtitle).replace(/ as (?:a )?secondary (?:line|value)\.?$/i, " shown underneath.");

  return (
    <AdminPage
      title={sentence(title)}
      description={words(subtitle)}
      backHref="/admin/statistics"
      backLabel="Statistics"
      actions={
        <Button onClick={() => void loadDetail(range, dateFrom, dateTo)} loading={loading} icon={<RefreshCw className="h-4 w-4" />}>
          Refresh
        </Button>
      }
    >
      <RangePicker
        range={range}
        dateFrom={dateFrom}
        dateTo={dateTo}
        loading={loading}
        note={describeRange(shown.range, shown.from, shown.to)}
        onSelect={(next) => {
          setRange(next);
          if (next !== "custom") {
            void loadDetail(next, dateFrom, dateTo);
          }
        }}
        onDateFrom={setDateFrom}
        onDateTo={setDateTo}
        onApply={() => void loadDetail("custom", dateFrom, dateTo)}
      />

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div aria-busy={loading} className={`space-y-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
        {detail.summary_cards.length > 0 ? (
          <StatGrid
            stats={detail.summary_cards.map((card) => ({
              label: sentence(card.label),
              value:
                card.value.length > 12 ? <span className="block text-lg leading-snug sm:text-xl">{card.value}</span> : card.value,
              note: card.note ? words(card.note) : undefined,
            }))}
          />
        ) : null}

        <Card title={sentence(detail.chart_title)} description={chartSubtitle}>
          <MetricCharts detail={detail} />
        </Card>

        <DataTable title={detail.table_title} columns={detail.table_columns} rows={detail.table_rows} />
        {detail.secondary_table_title && detail.secondary_table_columns && detail.secondary_table_rows ? (
          <DataTable
            title={detail.secondary_table_title}
            columns={detail.secondary_table_columns}
            rows={detail.secondary_table_rows}
          />
        ) : null}
      </div>
    </AdminPage>
  );
}
