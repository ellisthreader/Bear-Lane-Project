import React, { useMemo } from "react";
import { Link } from "@inertiajs/react";
import {
  BellRing,
  ChevronRight,
  CircleDollarSign,
  LayoutPanelTop,
  Palette,
  Pencil,
  Percent,
  Ruler,
  Settings2,
  Shirt,
  SlidersHorizontal,
  Truck,
} from "lucide-react";
import { AdminPage, Card } from "@/Components/Admin/ui";

type OtherSection = {
  title: string;
  description: string;
  href: string;
  group?: string;
};

type Props = {
  sections: OtherSection[];
};

const GROUP_ORDER = ["Storefront", "Products & Delivery", "Pricing", "Store"];

const GROUP_LABELS: Record<string, string> = {
  "Products & Delivery": "Products & delivery",
};

/** Short, plain wording for each row. A section not listed here keeps the text it arrived with. */
const ROW_COPY: Record<string, { title: string; description: string }> = {
  "/?edit=1": { title: "Edit homepage live", description: "Click anything on the page to change it." },
  "/admin/other/homepage": { title: "Homepage", description: "Category circles and featured products." },
  "/admin/other/personalise": { title: "Personalise products", description: "What customers can add a design to." },
  "/admin/other/website-design": { title: "Website design", description: "Colours, fonts, logos and photos." },
  "/admin/other/delivery": { title: "Delivery & carriers", description: "Delivery prices and who you post with." },
  "/admin/other/size-guide": { title: "Measurements", description: "Size tables for clothing, kids and bags." },
  "/admin/other/prices": { title: "Prices", description: "What printing text and images costs." },
  "/admin/other/discount-codes": { title: "Discount codes", description: "Money off at checkout." },
  "/admin/other/tax-settings": { title: "Tax", description: "VAT rate and how prices include it." },
  "/admin/other/site-settings": { title: "Site settings", description: "Shop name, contact details and logo." },
  "/admin/other/notifications": { title: "Notifications", description: "Which alerts you see and get by email." },
};

function sectionIcon(title: string) {
  const key = title.toLowerCase();
  const className = "h-5 w-5";
  if (key.includes("live")) return <Pencil className={className} />;
  if (key.includes("homepage") || key.includes("front")) return <LayoutPanelTop className={className} />;
  if (key.includes("personalise")) return <Shirt className={className} />;
  if (key.includes("delivery")) return <Truck className={className} />;
  if (key.includes("measurement") || key.includes("size")) return <Ruler className={className} />;
  if (key.includes("price")) return <CircleDollarSign className={className} />;
  if (key.includes("discount")) return <Percent className={className} />;
  if (key.includes("design")) return <Palette className={className} />;
  if (key.includes("tax")) return <SlidersHorizontal className={className} />;
  if (key.includes("notification")) return <BellRing className={className} />;
  return <Settings2 className={className} />;
}

export default function OtherIndex({ sections }: Props) {
  const groups = useMemo(() => {
    const map = new Map<string, OtherSection[]>();
    sections.forEach((section) => {
      const group = section.group || "Store";
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(section);
    });
    const ordered = GROUP_ORDER.filter((g) => map.has(g));
    map.forEach((_, key) => {
      if (!ordered.includes(key)) ordered.push(key);
    });
    return ordered.map((name) => ({ name, sections: map.get(name)! }));
  }, [sections]);

  return (
    <AdminPage title="Settings" description="Change how your shop looks, what it charges and how it runs.">
      <div className="xl:columns-2 xl:gap-6">
        {groups.map((group) => (
          <Card
            key={group.name}
            title={GROUP_LABELS[group.name] ?? group.name}
            padding="none"
            className="mb-6 break-inside-avoid overflow-hidden"
          >
            <ul className="divide-y divide-admin-line border-t border-admin-line">
              {group.sections.map((section) => {
                const copy = ROW_COPY[section.href] ?? section;
                return (
                  <li key={section.href}>
                    <Link
                      href={section.href}
                      className="flex min-h-[68px] items-center gap-3.5 px-5 py-3 transition hover:bg-admin-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-admin-gold sm:px-6"
                    >
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-admin-sunken text-admin-accent">
                        {sectionIcon(section.title)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold text-admin-ink">{copy.title}</span>
                        <span className="block text-sm text-admin-muted">{copy.description}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-admin-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
    </AdminPage>
  );
}
