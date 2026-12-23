import React from "react";
import { Link } from "@inertiajs/react";
import { ChevronRight } from "lucide-react";
import { AdminPage, Card, EmptyState, SearchInput } from "@/Components/Admin/ui";

type AdminUser = {
  id: number;
  name: string;
  username: string;
  email: string;
};

type UsersPageProps = {
  users: AdminUser[];
};

export default function UsersPage({ users = [] }: UsersPageProps) {
  const [query, setQuery] = React.useState("");

  const filteredUsers = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((user) =>
      [user.username, user.name, user.email].some((value) => String(value || "").toLowerCase().includes(q))
    );
  }, [query, users]);

  return (
    <AdminPage title="Customers" description={`${users.length} ${users.length === 1 ? "account" : "accounts"}`}>
      <SearchInput
        aria-label="Search customers"
        placeholder="Search by name, email or username"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      <Card padding="none" className="overflow-hidden">
        {filteredUsers.length === 0 ? (
          <EmptyState
            title="No customers found"
            description={query.trim() ? "Try a different name, email or username." : undefined}
          />
        ) : (
          <ul className="divide-y divide-admin-line">
            {filteredUsers.map((user) => (
              <li key={user.id}>
                <Link
                  href={`/admin/users/${user.id}`}
                  className="flex min-h-[72px] items-center gap-3.5 px-4 py-3 transition hover:bg-admin-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-admin-gold sm:px-6"
                >
                  <span
                    aria-hidden
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-admin-tint text-base font-semibold text-admin-accent"
                  >
                    {String(user.name || user.username || "C").charAt(0).toUpperCase()}
                  </span>
                  <span className="block min-w-0 flex-1 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,0.9fr)] md:items-center md:gap-4">
                    <span className="block truncate text-[15px] font-semibold text-admin-ink">{user.name || user.username}</span>
                    <span className="block truncate text-sm text-admin-body">{user.email}</span>
                    <span className="block truncate text-sm text-admin-muted">@{user.username}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-admin-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminPage>
  );
}
