import React, { useEffect, useState } from "react";
import { Link, router, usePage } from "@inertiajs/react";
import {
  BarChart3,
  ExternalLink,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  ReceiptText,
  Settings,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

type AdminNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  match: (path: string) => boolean;
};

const items: AdminNavItem[] = [
  { label: "Home", href: "/admin/dashboard", icon: Home, match: (path) => path === "/admin/dashboard" },
  { label: "Orders", href: "/admin/orders", icon: ReceiptText, match: (path) => path.startsWith("/admin/orders") },
  { label: "Products", href: "/admin/products", icon: Package, match: (path) => path.startsWith("/admin/products") },
  { label: "Customers", href: "/admin/users", icon: Users, match: (path) => path.startsWith("/admin/users") },
  {
    label: "Support",
    href: "/admin/support",
    icon: MessageSquare,
    match: (path) => path.startsWith("/admin/support") || path.startsWith("/admin/livechats"),
  },
  { label: "Statistics", href: "/admin/statistics", icon: BarChart3, match: (path) => path.startsWith("/admin/statistics") },
  { label: "Settings", href: "/admin/other", icon: Settings, match: (path) => path.startsWith("/admin/other") },
];

const rowClass =
  "flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-[15px] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold";
const idleClass = "font-medium text-admin-body hover:bg-admin-sunken hover:text-admin-ink";

function NavList({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-6 overflow-y-auto">
      <ul className="space-y-1">
        {items.map(({ label, href, icon: Icon, match }) => {
          const active = match(path);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`${rowClass} ${active ? "bg-admin-tint font-semibold text-admin-ink" : idleClass}`}
              >
                <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-admin-accent" : "text-admin-muted"}`} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>

      <ul className="space-y-1 border-t border-admin-line pt-4">
        <li>
          <Link href="/" onClick={onNavigate} className={`${rowClass} ${idleClass}`}>
            <ExternalLink className="h-[18px] w-[18px] text-admin-muted" />
            View shop
          </Link>
        </li>
        <li>
          <Link href="/profile" onClick={onNavigate} className={`${rowClass} ${idleClass}`}>
            <UserCog className="h-[18px] w-[18px] text-admin-muted" />
            My account
          </Link>
        </li>
        <li>
          <button type="button" onClick={() => router.post("/logout")} className={`${rowClass} ${idleClass}`}>
            <LogOut className="h-[18px] w-[18px] text-admin-muted" />
            Log out
          </button>
        </li>
      </ul>
    </div>
  );
}

function Logo() {
  return (
    <Link href="/admin/dashboard" aria-label="Admin home" className="inline-flex items-center">
      <img decoding="async" src="/images/BLText.png" alt="Bear Lane" className="h-9 w-auto object-contain" />
    </Link>
  );
}

/**
 * The admin menu: a fixed sidebar on large screens and a top bar with a slide-in drawer on
 * phones and tablets. The space for the sidebar is made in resources/css/app.css.
 */
export default function AdminTopNav() {
  const path = usePage().url.split("?")[0];
  const [open, setOpen] = useState(false);
  const current = items.find((item) => item.match(path))?.label ?? "Admin";

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div data-admin-nav className="contents">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col gap-6 border-r border-admin-line bg-white p-4 lg:flex">
        <div className="px-3 pt-2">
          <Logo />
        </div>
        <nav aria-label="Admin" className="flex min-h-0 flex-1 flex-col">
          <NavList path={path} />
        </nav>
      </aside>

      <header className="sticky top-0 z-30 border-b border-admin-line bg-white pt-[env(safe-area-inset-top)] lg:hidden">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <Logo />
          <span className="min-w-0 truncate text-[15px] font-semibold text-admin-ink">{current}</span>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-admin-line-strong px-3 text-sm font-semibold text-admin-ink"
          >
            <Menu className="h-4 w-4" />
            Menu
          </button>
        </div>
      </header>

      {open ? (
        <div className="fixed inset-0 z-[130] lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <nav
            aria-label="Admin"
            className="absolute inset-y-0 right-0 flex w-[min(86vw,320px)] flex-col gap-4 bg-white p-4 pt-[calc(env(safe-area-inset-top)+1rem)] shadow-2xl"
          >
            <div className="flex items-center justify-between px-3">
              <Logo />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-admin-line-strong"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavList path={path} onNavigate={() => setOpen(false)} />
          </nav>
        </div>
      ) : null}
    </div>
  );
}
