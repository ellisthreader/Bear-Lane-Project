import React from "react";
import { Head, Link } from "@inertiajs/react";
import { AlertCircle, ArrowLeft, Check, Info, Loader2, Minus, Plus, Search, X } from "lucide-react";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import AdminTopNav from "@/Components/Admin/AdminTopNav";

/*
 * Shared building blocks for the admin console.
 *
 * Every admin screen is built from these pieces so the console reads as one calm
 * surface. The rules:
 *  - one PageHeader per screen, no eyebrow labels, no header inside a card;
 *  - cards are never nested: use spacing and hairlines inside one card;
 *  - nothing smaller than 13px, sentence case, no letter-spaced capitals;
 *  - one dark primary button per area, everything else secondary or ghost;
 *  - colours come from the `admin-*` Tailwind palette.
 */

export const getCsrfToken = () =>
  (typeof document !== "undefined"
    ? document.querySelector('meta[name="csrf-token"]')?.getAttribute("content")
    : "") || "";

type AdminFetchOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  formData?: FormData;
};

/**
 * Small fetch wrapper used by the admin pages. Sends the CSRF token, parses the JSON
 * body and turns validation errors into a readable Error message.
 */
export async function adminFetch<T = any>(url: string, options: AdminFetchOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-CSRF-TOKEN": getCsrfToken(),
    "X-Requested-With": "XMLHttpRequest",
  };
  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  const response = await fetch(url, {
    method: options.method ?? "GET",
    credentials: "same-origin",
    headers,
    body,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const validation =
      data && typeof data.errors === "object" && data.errors !== null
        ? Object.values(data.errors as Record<string, string[] | string>)
            .flat()
            .filter(Boolean)
            .join(" ")
        : "";
    throw new Error(data?.message || validation || `Request failed (${response.status})`);
  }
  return data as T;
}

/* ------------------------------------------------------------------ */
/* Page shell                                                          */
/* ------------------------------------------------------------------ */

type PageHeaderProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: React.ReactNode;
};

/** The one page heading used everywhere: back link, title, one line of help, actions. */
export function PageHeader({ title, description, backHref, backLabel = "Back", actions }: PageHeaderProps) {
  return (
    <header>
      {backHref ? (
        <Link
          href={backHref}
          className="mb-3 inline-flex min-h-[32px] items-center gap-1.5 text-sm font-medium text-admin-muted transition hover:text-admin-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      ) : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-admin-ink sm:text-[28px]">{title}</h1>
          {description ? <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-admin-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

type AdminPageProps = PageHeaderProps & {
  title: string;
  eyebrow?: string;
  headTitle?: string;
  width?: "narrow" | "default" | "wide";
  children: React.ReactNode;
};

export function AdminPage({ title, headTitle, width = "default", children, eyebrow: _eyebrow, ...header }: AdminPageProps) {
  const maxWidth = width === "narrow" ? "max-w-3xl" : width === "wide" ? "max-w-[1320px]" : "max-w-5xl";

  return (
    <AuthenticatedLayout>
      <Head title={headTitle ?? `Admin · ${title}`} />
      <AdminTopNav />
      <div className="min-h-screen bg-admin-canvas px-4 pb-28 pt-6 text-admin-ink sm:px-8 lg:pt-10">
        <div className={`mx-auto w-full ${maxWidth} space-y-6`}>
          <PageHeader title={title} {...header} />
          {children}
        </div>
      </div>
    </AuthenticatedLayout>
  );
}

/* ------------------------------------------------------------------ */
/* Cards & layout                                                      */
/* ------------------------------------------------------------------ */

type CardProps = {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md";
  tone?: "default" | "muted";
};

/** A white panel. Do not nest cards: separate things inside one with spacing or a hairline. */
export function Card({ title, description, actions, children, className = "", padding = "md", tone = "default" }: CardProps) {
  const pad = padding === "none" ? "" : padding === "sm" ? "p-4" : "p-5 sm:p-6";
  const bg = tone === "muted" ? "bg-admin-sunken" : "bg-white";
  return (
    <section className={`rounded-2xl border border-admin-line ${bg} ${className}`}>
      {title || actions ? (
        <div className={`flex flex-wrap items-center justify-between gap-3 ${padding === "none" ? "px-5 py-4 sm:px-6" : pad} ${children && padding !== "none" ? "pb-0 sm:pb-0" : ""}`}>
          <div className="min-w-0">
            {title ? <h2 className="text-[17px] font-semibold text-admin-ink">{title}</h2> : null}
            {description ? <p className="mt-1 text-sm text-admin-muted">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children ? <div className={`${pad} ${(title || actions) && padding !== "none" ? "pt-4 sm:pt-5" : ""}`}>{children}</div> : null}
    </section>
  );
}

export function SectionLabel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-sm font-semibold text-admin-ink ${className}`}>{children}</p>;
}

/** Headline figures side by side in one panel, instead of a box per number. */
export function StatGrid({
  stats,
  className = "",
}: {
  stats: Array<{ label: string; value: React.ReactNode; note?: React.ReactNode; href?: string }>;
  className?: string;
}) {
  const columns = stats.length >= 4 ? "lg:grid-cols-4" : stats.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2";
  return (
    <div className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-admin-line bg-admin-line ${columns} ${className}`}>
      {stats.map((stat) => {
        const body = (
          <>
            <p className="text-sm text-admin-muted">{stat.label}</p>
            <p className="mt-2 break-words text-2xl font-semibold tracking-tight text-admin-ink sm:text-[28px]">{stat.value}</p>
            {stat.note ? <p className="mt-1 text-[13px] text-admin-muted">{stat.note}</p> : null}
          </>
        );
        // An odd last figure spans the row on phones so no empty grey cell is left.
        const cell = "bg-white p-4 sm:p-5 [&:last-child:nth-child(odd)]:col-span-2 lg:[&:last-child:nth-child(odd)]:col-span-1";
        return stat.href ? (
          <Link key={stat.label} href={stat.href} className={`${cell} transition hover:bg-admin-canvas`}>
            {body}
          </Link>
        ) : (
          <div key={stat.label} className={cell}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/* Table styling shared by every admin table. Wrap the table in `overflow-x-auto`. */
export const tableClass = "w-full min-w-full border-collapse text-left text-sm text-admin-ink";
export const thClass = "whitespace-nowrap border-b border-admin-line px-4 py-3 text-[13px] font-medium text-admin-muted first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6";
export const tdClass = "border-b border-admin-line px-4 py-3.5 align-middle first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6";

/** A centred window on desktop and a bottom sheet on phones. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const width = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl", xl: "sm:max-w-5xl" }[size];

  return (
    <div
      className="fixed inset-0 z-[120] !mt-0 flex items-end justify-center bg-black/45 sm:items-center sm:p-6"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white text-admin-ink shadow-2xl sm:rounded-2xl ${width}`}>
        <div className="flex items-start justify-between gap-4 border-b border-admin-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{title}</h2>
            {description ? <p className="mt-0.5 text-sm text-admin-muted">{description}</p> : null}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer ? <div className="flex flex-wrap items-center justify-end gap-2 border-t border-admin-line px-5 py-4 sm:px-6">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type ButtonVariant = "primary" | "gold" | "secondary" | "ghost" | "danger" | "dangerGhost";
type ButtonSize = "xs" | "sm" | "md";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  loading?: boolean;
  full?: boolean;
};

const buttonVariantClass: Record<ButtonVariant, string> = {
  primary: "bg-admin-ink text-white hover:bg-[#373226] border border-transparent",
  gold: "bg-admin-ink text-white hover:bg-[#373226] border border-transparent",
  secondary: "bg-white text-admin-ink border border-admin-line-strong hover:bg-admin-sunken",
  ghost: "bg-transparent text-admin-body border border-transparent hover:bg-admin-sunken hover:text-admin-ink",
  danger: "bg-admin-danger text-white border border-transparent hover:bg-[#8F1B12]",
  dangerGhost: "bg-white text-admin-danger border border-admin-line-strong hover:bg-admin-danger-tint",
};

const buttonSizeClass: Record<ButtonSize, string> = {
  xs: "h-9 px-3 text-[13px] gap-1.5 rounded-lg",
  sm: "h-10 px-3.5 text-sm gap-2 rounded-xl",
  md: "h-11 px-5 text-[15px] gap-2 rounded-xl",
};

/** Class string for a link that should look like a button. */
export const buttonClass = (variant: ButtonVariant = "secondary", size: ButtonSize = "sm") =>
  `inline-flex items-center justify-center whitespace-nowrap font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold disabled:cursor-not-allowed disabled:opacity-50 ${buttonVariantClass[variant]} ${buttonSizeClass[size]}`;

export function Button({
  variant = "secondary",
  size = "sm",
  icon,
  loading = false,
  full = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${buttonClass(variant, size)} ${full ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

type IconButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  tone?: "default" | "gold" | "danger" | "success";
  size?: "sm" | "md";
  active?: boolean;
};

const iconToneClass = {
  default: "border-admin-line-strong bg-white text-admin-body hover:bg-admin-sunken hover:text-admin-ink",
  gold: "border-admin-gold bg-admin-tint text-admin-accent hover:bg-[#F1E6CA]",
  danger: "border-admin-line-strong bg-white text-admin-danger hover:bg-admin-danger-tint",
  success: "border-[#BFE3C6] bg-admin-success-tint text-admin-success hover:bg-[#E1F1E5]",
};

export function IconButton({ label, tone = "default", size = "md", active = false, className = "", children, type = "button", ...rest }: IconButtonProps) {
  const dims = size === "sm" ? "h-9 w-9 rounded-lg" : "h-10 w-10 rounded-xl";
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 items-center justify-center border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold disabled:cursor-not-allowed disabled:opacity-50 ${dims} ${iconToneClass[tone]} ${active ? "ring-2 ring-admin-gold" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/** A round "+" or "−" control: the one-click add / remove pattern used across the console. */
export function PlusMinusButton({
  mode,
  label,
  onClick,
  disabled,
  size = "md",
}: {
  mode: "add" | "remove";
  label: string;
  onClick: () => void;
  disabled?: boolean;
  size?: "sm" | "md";
}) {
  const dims = size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const iconSize = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  const cls =
    mode === "add"
      ? "border-admin-ink bg-admin-ink text-white hover:bg-[#373226]"
      : "border-admin-line-strong bg-white text-admin-danger hover:bg-admin-danger-tint";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold disabled:cursor-not-allowed disabled:opacity-45 ${dims} ${cls}`}
    >
      {mode === "add" ? <Plus className={iconSize} strokeWidth={2.4} /> : <Minus className={iconSize} strokeWidth={2.4} />}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

// 16px on phones stops iOS zooming in when a field is focused.
export const inputClass =
  "w-full min-h-[44px] rounded-xl border border-admin-line-strong bg-white px-3.5 py-2.5 text-base text-admin-ink placeholder:text-[#A29B8C] transition focus:border-admin-gold focus:outline-none focus:ring-2 focus:ring-admin-gold/30 disabled:cursor-not-allowed disabled:bg-admin-sunken disabled:text-admin-muted sm:text-[15px]";

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  className = "",
}: {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | null;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-admin-ink">
          {label}
        </label>
      ) : null}
      {children}
      {error ? <p className="mt-1.5 text-[13px] font-medium text-admin-danger">{error}</p> : hint ? <p className="mt-1.5 text-[13px] text-admin-muted">{hint}</p> : null}
    </div>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className = "", ...rest },
  ref
) {
  return <input ref={ref} className={`${inputClass} ${className}`} {...rest} />;
});

/** A search box with the magnifier inside it. */
export function SearchInput({ className = "", ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-muted" />
      <input type="search" className={`${inputClass} pl-10`} {...rest} />
    </div>
  );
}

export function Select({ className = "", children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${inputClass} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23777062%22 stroke-width=%222.5%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><polyline points=%226 9 12 15 18 9%22/></svg>')] bg-[length:12px_12px] bg-[position:right_14px_center] bg-no-repeat pr-10 ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({ className = "", ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputClass} min-h-[112px] resize-y ${className}`} {...rest} />;
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
  size = "md",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  size?: "sm" | "md";
}) {
  const track = size === "sm" ? "h-5 w-9" : "h-6 w-11";
  const knob = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const shift = size === "sm" ? "translate-x-4" : "translate-x-5";
  return (
    <label className={`flex items-start gap-3 ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex shrink-0 items-center rounded-full border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold ${track} ${
          checked ? "border-admin-ink bg-admin-ink" : "border-admin-line-strong bg-admin-line"
        }`}
      >
        <span className={`inline-block rounded-full bg-white shadow transition-transform ${knob} ${checked ? shift : "translate-x-0.5"}`} />
      </button>
      {label || description ? (
        <span className="min-w-0">
          {label ? <span className="block text-[15px] font-medium text-admin-ink">{label}</span> : null}
          {description ? <span className="block text-[13px] text-admin-muted">{description}</span> : null}
        </span>
      ) : null}
    </label>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999999,
  step = 1,
  label,
  className = "",
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  className?: string;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <div className={`inline-flex h-11 items-stretch overflow-hidden rounded-xl border border-admin-line-strong bg-white ${className}`} aria-label={label}>
      <button
        type="button"
        aria-label={`Decrease ${label ?? "value"}`}
        onClick={() => onChange(clamp(value - step))}
        disabled={value <= min}
        className="flex w-10 items-center justify-center text-admin-body transition hover:bg-admin-sunken disabled:opacity-35"
      >
        <Minus className="h-3.5 w-3.5" strokeWidth={2.4} />
      </button>
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (!Number.isFinite(next)) return;
          onChange(clamp(next));
        }}
        className="w-16 border-x border-admin-line text-center text-[15px] font-semibold text-admin-ink focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label={`Increase ${label ?? "value"}`}
        onClick={() => onChange(clamp(value + step))}
        disabled={value >= max}
        className="flex w-10 items-center justify-center text-admin-body transition hover:bg-admin-sunken disabled:opacity-35"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Navigation & status                                                 */
/* ------------------------------------------------------------------ */

/** Underlined tabs that scroll sideways on small screens rather than wrapping. */
export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  className = "",
}: {
  tabs: Array<{ key: T; label: React.ReactNode; count?: number; icon?: React.ReactNode }>;
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div className={`flex max-w-full gap-6 overflow-x-auto border-b border-admin-line ${className}`} role="tablist">
      {tabs.map((tab) => {
        const active = tab.key === value;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={`-mb-px inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border-b-2 text-[15px] transition ${
              active ? "border-admin-ink font-semibold text-admin-ink" : "border-transparent font-medium text-admin-muted hover:text-admin-ink"
            }`}
          >
            {tab.icon}
            {tab.label}
            {typeof tab.count === "number" ? (
              <span className={`rounded-full px-2 py-0.5 text-[13px] font-semibold ${active ? "bg-admin-ink text-white" : "bg-admin-sunken text-admin-body"}`}>
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "gold" | "success" | "danger" | "info";
  className?: string;
}) {
  const tones = {
    neutral: "bg-admin-sunken text-admin-body",
    gold: "bg-admin-warn-tint text-admin-warn",
    success: "bg-admin-success-tint text-admin-success",
    danger: "bg-admin-danger-tint text-admin-danger",
    info: "bg-admin-info-tint text-admin-info",
  };
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function Notice({ tone = "info", children, className = "" }: { tone?: "info" | "success" | "error"; children: React.ReactNode; className?: string }) {
  const map = {
    info: { cls: "bg-admin-sunken text-admin-body", Icon: Info },
    success: { cls: "bg-admin-success-tint text-admin-success", Icon: Check },
    error: { cls: "bg-admin-danger-tint text-admin-danger", Icon: AlertCircle },
  };
  const { cls, Icon } = map[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm ${cls} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  compact = false,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? "px-4 py-8" : "px-6 py-14"}`}>
      {icon ? <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-admin-sunken text-admin-muted">{icon}</div> : null}
      <p className="text-[15px] font-semibold text-admin-ink">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-admin-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/**
 * Sticky footer that appears while there are unsaved changes. Keeps "Save" one
 * click away no matter how long the page is.
 */
export function SaveBar({
  dirty,
  saving,
  onSave,
  onDiscard,
  label = "Save changes",
  note,
}: {
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onDiscard?: () => void;
  label?: string;
  note?: React.ReactNode;
}) {
  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-4 transition-all duration-300 lg:left-[248px] ${
        dirty ? "visible translate-y-0 opacity-100" : "invisible translate-y-6 opacity-0"
      }`}
      aria-hidden={!dirty}
    >
      <div className="pointer-events-auto flex w-full max-w-3xl items-center justify-between gap-3 rounded-2xl border border-admin-line-strong bg-white px-4 py-3 shadow-[0_18px_46px_rgba(29,26,20,0.18)]">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-admin-ink">Unsaved changes</p>
          {note ? <p className="truncate text-[13px] text-admin-muted">{note}</p> : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {onDiscard ? (
            <Button variant="ghost" size="sm" onClick={onDiscard} disabled={saving}>
              Discard
            </Button>
          ) : null}
          <Button variant="primary" size="md" onClick={onSave} loading={saving} icon={<Check className="h-4 w-4" />}>
            {label}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Numeric helper used by price inputs: keeps two decimals and never NaN. */
export const toMoney = (value: unknown, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : fallback;
};

export const formatMoney = (value: unknown) => `£${toMoney(value).toFixed(2)}`;
