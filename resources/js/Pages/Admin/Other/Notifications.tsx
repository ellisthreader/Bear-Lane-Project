import React from "react";
import { AdminPage, Button, Card, Notice, Toggle, getCsrfToken } from "@/Components/Admin/ui";

type NotificationEventSettings = {
  in_app: boolean;
  email: boolean;
};

type NotificationSettings = {
  events: Record<string, NotificationEventSettings>;
};

type NotificationCatalogItem = {
  key: string;
  title: string;
  description: string;
};

type NotificationCatalogSection = {
  id: string;
  title: string;
  description: string;
  items: NotificationCatalogItem[];
};

type Props = {
  notificationSettings: NotificationSettings;
  notificationCatalog: NotificationCatalogSection[];
  requiredEmailEvents: string[];
  ownerEmail: string;
};

const normalize = (
  catalog: NotificationCatalogSection[],
  settings: NotificationSettings
): NotificationSettings => {
  const next: NotificationSettings = { events: {} };

  catalog.forEach((section) => {
    section.items.forEach((item) => {
      const current = settings?.events?.[item.key];
      next.events[item.key] = {
        in_app: Boolean(current?.in_app ?? true),
        email: Boolean(current?.email ?? true),
      };
    });
  });

  return next;
};

/** "Sales & Support" → "Sales & support". Words already in capitals (FAQ) are left alone. */
const sentenceCase = (value: string) =>
  value
    .split(" ")
    .map((word, index) => (index > 0 && word !== word.toUpperCase() ? word.toLowerCase() : word))
    .join(" ");

const plainDescription = (value: string) => value.replace(/^Triggered when /, "When ");

export default function NotificationsPage({ notificationSettings, notificationCatalog, requiredEmailEvents, ownerEmail }: Props) {
  const [form, setForm] = React.useState<NotificationSettings>(() => normalize(notificationCatalog, notificationSettings));
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setForm(normalize(notificationCatalog, notificationSettings));
  }, [notificationCatalog, notificationSettings]);

  const setToggle = (key: string, channel: "in_app" | "email", value: boolean) => {
    setForm((prev) => ({
      ...prev,
      events: {
        ...prev.events,
        [key]: {
          ...(prev.events[key] || { in_app: true, email: true }),
          [channel]: value,
        },
      },
    }));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/admin/other/notifications", {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-CSRF-TOKEN": getCsrfToken(),
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(form),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.message || "Unable to save notification settings.");
      }

      if (payload.notification_settings) {
        setForm(normalize(notificationCatalog, payload.notification_settings as NotificationSettings));
      }

      setMessage(payload.message || "Admin notification settings saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save notification settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage
      title="Notifications"
      description="Choose what alerts you in the admin and by email."
      backHref="/admin/other"
      backLabel="Settings"
      width="narrow"
    >
      <Notice>
        <span className="break-words">
          Emails go to {ownerEmail}. Customer requests are always emailed, so those email switches stay on. On-site alerts show inside the admin.
        </span>
      </Notice>

      <form onSubmit={handleSave} className="space-y-6">
        {notificationCatalog.map((section) => (
          <Card key={section.id} title={sentenceCase(section.title)} description={section.description} padding="none">
            <ul className="divide-y divide-admin-line border-t border-admin-line">
              {section.items.map((item) => {
                const eventSettings = form.events[item.key] || { in_app: true, email: true };

                return (
                  <li key={item.key} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium text-admin-ink">{item.title}</p>
                      <p className="mt-0.5 text-sm text-admin-muted">{plainDescription(item.description)}</p>
                    </div>

                    <div className="flex shrink-0 gap-6">
                      <Toggle
                        checked={eventSettings.in_app}
                        onChange={(next) => setToggle(item.key, "in_app", next)}
                        label={
                          <>
                            On-site<span className="sr-only">: {item.title}</span>
                          </>
                        }
                      />
                      <Toggle
                        checked={eventSettings.email}
                        disabled={requiredEmailEvents.includes(item.key)}
                        onChange={(next) => setToggle(item.key, "email", next)}
                        label={
                          <>
                            Email<span className="sr-only">: {item.title}</span>
                          </>
                        }
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}

        {message ? <Notice tone="success">{message}</Notice> : null}
        {error ? <Notice tone="error">{error}</Notice> : null}

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="md" loading={saving} className="w-full sm:w-auto">
            {saving ? "Saving..." : "Save notifications"}
          </Button>
        </div>
      </form>
    </AdminPage>
  );
}
