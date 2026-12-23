import React, { useEffect, useRef, useState } from "react";
import { Link, router } from "@inertiajs/react";
import { ChevronDown, ChevronRight, ImageOff, Mail, MessageSquare, TriangleAlert, X } from "lucide-react";
import {
  AdminPage,
  Button,
  Card,
  Chip,
  Dialog,
  EmptyState,
  Field,
  Input,
  Notice,
  Select,
  Textarea,
  Toggle,
} from "@/Components/Admin/ui";

type UserSummary = {
  id: number;
  name: string;
  username: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  is_admin: boolean;
  is_oauth: boolean;
  oauth_provider: string | null;
  country_code?: string | null;
  country?: string | null;
  created_at: string | null;
};

type UserAddress = {
  id: number;
  label?: string | null;
  first_name: string;
  last_name: string;
  phone?: string | null;
  country: string;
  address_line1: string;
  address_line2?: string | null;
  city: string;
  county?: string | null;
  postcode: string;
  is_default: boolean;
};

type UserPaymentMethod = {
  id: number;
  provider_type: string;
  brand?: string | null;
  last4?: string | null;
  exp_month?: number | null;
  exp_year?: number | null;
  cardholder_name?: string | null;
  is_default: boolean;
  is_active: boolean;
};

type UserDetailsPageProps = {
  user: UserSummary;
  addresses: UserAddress[];
  payment_methods: UserPaymentMethod[];
  saved_designs: SavedDesign[];
  orders: UserOrder[];
  wishlist_items: WishlistItem[];
  raw_attributes: Record<string, string | number | boolean | null>;
};

type SavedDesign = {
  id: number;
  name: string;
  product_id: number | null;
  product_name?: string | null;
  product_slug?: string | null;
  product_image?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type UserOrderItem = {
  id: number;
  product_id: number | null;
  product_name?: string | null;
  size?: string | null;
  colour?: string | null;
  image_url?: string | null;
  quantity?: number | null;
  unit_price?: number | string | null;
  line_total?: number | string | null;
};

type UserOrder = {
  id: number;
  order_number?: string | null;
  status?: string | null;
  total?: number | string | null;
  subtotal?: number | string | null;
  shipping?: number | string | null;
  vat?: number | string | null;
  discount_amount?: number | string | null;
  payment_intent_id?: string | null;
  created_at?: string | null;
  items: UserOrderItem[];
};

type WishlistItem = {
  id: number;
  item_key?: string | null;
  product_id?: number | null;
  product_slug?: string | null;
  name?: string | null;
  brand?: string | null;
  price?: number | string | null;
  image?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

const pretty = (value: unknown) => {
  if (value === null || value === undefined || value === "") return "N/A";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
};

const formatDate = (value?: string | null) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatPrice = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") return "N/A";
  const amount = Number(value);
  if (Number.isNaN(amount)) return String(value);
  return `£${amount.toFixed(2)}`;
};

const toAddressForm = (address: UserAddress) => ({
  ...address,
  label: address.label || "",
  phone: address.phone || "",
  address_line2: address.address_line2 || "",
  county: address.county || "",
});

const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const providerName = (type: string) =>
  ({ card: "Card", paypal: "PayPal", klarna: "Klarna" } as Record<string, string>)[type] || capitalise(type);

type AddressKey =
  | "label"
  | "phone"
  | "first_name"
  | "last_name"
  | "address_line1"
  | "address_line2"
  | "city"
  | "county"
  | "postcode"
  | "country";

const ADDRESS_FIELDS: Array<{ key: AddressKey; label: string; required?: boolean; wide?: boolean }> = [
  { key: "label", label: "Label" },
  { key: "phone", label: "Phone" },
  { key: "first_name", label: "First name", required: true },
  { key: "last_name", label: "Last name", required: true },
  { key: "address_line1", label: "Address line 1", required: true, wide: true },
  { key: "address_line2", label: "Address line 2", wide: true },
  { key: "city", label: "City", required: true },
  { key: "county", label: "County" },
  { key: "postcode", label: "Postcode", required: true },
  { key: "country", label: "Country", required: true },
];

function AddressFields({
  value,
  onChange,
  idPrefix,
  markRequired = false,
}: {
  value: Partial<Record<AddressKey, string | null>>;
  onChange: (key: AddressKey, next: string) => void;
  idPrefix: string;
  markRequired?: boolean;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
      {ADDRESS_FIELDS.map((field) => (
        <Field
          key={field.key}
          label={markRequired && field.required ? `${field.label} (required)` : field.label}
          htmlFor={`${idPrefix}-${field.key}`}
          className={field.wide ? "sm:col-span-2" : ""}
        >
          <Input id={`${idPrefix}-${field.key}`} value={value[field.key] || ""} onChange={(e) => onChange(field.key, e.target.value)} />
        </Field>
      ))}
    </div>
  );
}

function Avatar({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  return (
    <span className="inline-flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-admin-tint text-2xl font-semibold text-admin-accent">
      {src && !failed && !src.endsWith("avatars/default.png") ? (
        <img loading="lazy" decoding="async" src={src} alt="" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        (name || "U").charAt(0).toUpperCase()
      )}
    </span>
  );
}

function Thumb({ src, alt }: { src?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  return (
    <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-admin-sunken text-admin-muted">
      {src && !failed ? (
        <img loading="lazy" decoding="async" src={src} alt={alt} onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <ImageOff className="h-5 w-5" aria-label="No image" />
      )}
    </span>
  );
}

function OrderStatus({ status }: { status?: string | null }) {
  const value = String(status || "").toLowerCase();
  if (!value) return null;
  const tone = value.includes("deliver")
    ? "success"
    : value.includes("cancel")
    ? "danger"
    : value.includes("dispatch") || value.includes("ship")
    ? "info"
    : value.includes("pack") || value.includes("pending")
    ? "gold"
    : "neutral";

  return <Chip tone={tone}>{capitalise(value.replace(/_/g, " "))}</Chip>;
}

export default function UserDetailsPage({
  user,
  addresses = [],
  payment_methods = [],
  saved_designs = [],
  orders = [],
  wishlist_items = [],
  raw_attributes,
}: UserDetailsPageProps) {
  const signUpMethod = user.is_oauth
    ? `${capitalise(user.oauth_provider || "another service")} sign-in`
    : "Email and password";

  const attributeEntries = Object.entries(raw_attributes || {}).sort(([a], [b]) => a.localeCompare(b));
  const shownFieldKeys = new Set([
    "id",
    "name",
    "username",
    "email",
    "phone",
    "avatar_url",
    "is_admin",
    "is_oauth",
    "oauth_provider",
    "created_at",
    "updated_at",
  ]);
  const otherAttributeEntries = attributeEntries.filter(([key]) => !shownFieldKeys.has(key));

  const countryCode = (user.country_code || "").toUpperCase();
  const countryFlag = countryCode && countryCode.length === 2
    ? String.fromCodePoint(...countryCode.split("").map((char) => 127397 + char.charCodeAt(0)))
    : null;
  const [profileForm, setProfileForm] = useState({
    username: user.username || "",
    name: user.name || "",
    phone: user.phone || "",
    email: user.email || "",
  });
  const [addressesForm, setAddressesForm] = useState(addresses.map(toAddressForm));
  const [newAddressForm, setNewAddressForm] = useState({
    label: "",
    first_name: "",
    last_name: "",
    phone: "",
    country: "",
    address_line1: "",
    address_line2: "",
    city: "",
    county: "",
    postcode: "",
    is_default: false,
  });
  const [newPaymentForm, setNewPaymentForm] = useState({
    provider_type: "card",
    brand: "",
    last4: "",
    exp_month: "",
    exp_year: "",
    cardholder_name: "",
    is_default: false,
  });
  const [actionMessage, setActionMessage] = useState("");
  const [actionTone, setActionTone] = useState<"success" | "error">("success");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);
  const [editingAddressId, setEditingAddressId] = useState<number | null>(null);
  const [showOther, setShowOther] = useState(false);
  const [adminAction, setAdminAction] = useState<null | "warning" | "email" | "message">(null);
  const [adminActionSubject, setAdminActionSubject] = useState("");
  const [adminActionMessage, setAdminActionMessage] = useState("");
  const [showAddAddressForm, setShowAddAddressForm] = useState(false);
  const [showAddPaymentForm, setShowAddPaymentForm] = useState(false);

  useEffect(() => {
    setProfileForm({
      username: user.username || "",
      name: user.name || "",
      phone: user.phone || "",
      email: user.email || "",
    });
  }, [user.username, user.name, user.phone, user.email]);

  useEffect(() => {
    setAddressesForm(addresses.map(toAddressForm));
  }, [addresses]);

  // Success messages float over the page, so they tidy themselves away.
  useEffect(() => {
    if (!actionMessage || actionTone !== "success") return;
    const timer = window.setTimeout(() => setActionMessage(""), 6000);
    return () => window.clearTimeout(timer);
  }, [actionMessage, actionTone]);

  // A half-written message is kept if the window is closed by accident, but never carried to another kind.
  const lastActionRef = useRef<null | "warning" | "email" | "message">(null);

  const openAction = (kind: "warning" | "email" | "message") => {
    if (lastActionRef.current !== kind) {
      setAdminActionSubject("");
      setAdminActionMessage("");
    }
    lastActionRef.current = kind;
    setActionMessage("");
    setAdminAction(kind);
  };

  const cancelAction = () => {
    setAdminAction(null);
    setAdminActionMessage("");
    setAdminActionSubject("");
  };

  const cancelAddressEdit = () => {
    const saved = addresses.find((address) => address.id === editingAddressId);
    if (saved) {
      setAddressesForm((prev) => prev.map((item) => (item.id === saved.id ? toAddressForm(saved) : item)));
    }
    setEditingAddressId(null);
  };

  const getCsrfToken = () =>
    (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content || "";

  const adminRequest = async (url: string, method: "PATCH" | "POST" | "DELETE", body?: unknown) => {
    const response = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-TOKEN": getCsrfToken(),
        Accept: "application/json",
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      let message = "Request failed.";
      try {
        const payload = await response.json();
        message = payload?.message || payload?.errors?.[Object.keys(payload?.errors || {})[0]]?.[0] || message;
      } catch {
        // ignore parse errors
      }
      throw new Error(message);
    }
  };

  const refreshPage = () => {
    router.reload({
      only: [
        "user",
        "addresses",
        "payment_methods",
        "saved_designs",
        "orders",
        "wishlist_items",
        "raw_attributes",
      ],
      preserveState: false,
    });
  };

  const notifySuccess = (message: string) => {
    setActionTone("success");
    setActionMessage(message);
  };

  const notifyError = (message: string) => {
    setActionTone("error");
    setActionMessage(message);
  };

  const saveProfile = async () => {
    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/profile`, "PATCH", profileForm);
      notifySuccess("Profile updated.");
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to update profile.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const uploadProfilePhoto = async () => {
    if (!selectedAvatarFile) return;
    setIsSubmitting(true);
    setActionMessage("");
    try {
      const formData = new FormData();
      formData.append("profile_photo", selectedAvatarFile);

      const response = await fetch(`/admin/users/${user.id}/profile-avatar`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "X-CSRF-TOKEN": getCsrfToken(),
          Accept: "application/json",
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Unable to upload profile picture.");
      }

      setSelectedAvatarFile(null);
      notifySuccess("Profile picture updated.");
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to upload profile picture.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetProfilePhoto = async () => {
    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/profile-avatar/reset`, "POST");
      setSelectedAvatarFile(null);
      notifySuccess("Profile picture reset.");
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to reset profile picture.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const sendPasswordReset = async () => {
    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/send-password-reset`, "POST");
      notifySuccess("Password reset email sent.");
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to send password reset email.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveAddress = async (addressId: number) => {
    const payload = addressesForm.find((address) => address.id === addressId);
    if (!payload) return;

    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/addresses/${addressId}`, "PATCH", payload);
      notifySuccess("Address updated.");
      setEditingAddressId(null);
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to update address.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const addAddress = async () => {
    if (
      !newAddressForm.first_name.trim() ||
      !newAddressForm.last_name.trim() ||
      !newAddressForm.country.trim() ||
      !newAddressForm.address_line1.trim() ||
      !newAddressForm.city.trim() ||
      !newAddressForm.postcode.trim()
    ) {
      notifyError("Please complete required address fields.");
      return;
    }

    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/addresses`, "POST", {
        ...newAddressForm,
        label: newAddressForm.label.trim() || null,
        phone: newAddressForm.phone.trim() || null,
        address_line2: newAddressForm.address_line2.trim() || null,
        county: newAddressForm.county.trim() || null,
      });
      notifySuccess("Address added.");
      setNewAddressForm({
        label: "",
        first_name: "",
        last_name: "",
        phone: "",
        country: "",
        address_line1: "",
        address_line2: "",
        city: "",
        county: "",
        postcode: "",
        is_default: false,
      });
      setShowAddAddressForm(false);
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to add address.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deletePaymentMethod = async (paymentMethodId: number) => {
    if (!window.confirm("Delete this payment method?")) return;
    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/payment-methods/${paymentMethodId}`, "DELETE");
      notifySuccess("Payment method deleted.");
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to delete payment method.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const addPaymentMethod = async () => {
    if (newPaymentForm.provider_type === "card" && !newPaymentForm.last4.trim()) {
      notifyError("Please add last 4 digits for card method.");
      return;
    }

    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/payment-methods`, "POST", {
        provider_type: newPaymentForm.provider_type,
        brand: newPaymentForm.brand.trim() || null,
        last4: newPaymentForm.last4.trim() || null,
        exp_month: newPaymentForm.exp_month ? Number(newPaymentForm.exp_month) : null,
        exp_year: newPaymentForm.exp_year ? Number(newPaymentForm.exp_year) : null,
        cardholder_name: newPaymentForm.cardholder_name.trim() || null,
        is_default: newPaymentForm.is_default,
      });
      notifySuccess("Payment method added.");
      setNewPaymentForm({
        provider_type: "card",
        brand: "",
        last4: "",
        exp_month: "",
        exp_year: "",
        cardholder_name: "",
        is_default: false,
      });
      setShowAddPaymentForm(false);
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to add payment method.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteAddress = async (addressId: number) => {
    if (!window.confirm("Delete this address?")) return;
    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/addresses/${addressId}`, "DELETE");
      notifySuccess("Address deleted.");
      if (editingAddressId === addressId) {
        setEditingAddressId(null);
      }
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to delete address.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteDesign = async (designId: number) => {
    if (!window.confirm("Delete this saved design?")) return;
    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/designs/${designId}`, "DELETE");
      notifySuccess("Saved design deleted.");
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to delete design.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteWishlistItem = async (wishlistItemId: number) => {
    if (!window.confirm("Delete this wishlist item?")) return;
    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}/wishlist/${wishlistItemId}`, "DELETE");
      notifySuccess("Wishlist item deleted.");
      refreshPage();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to delete wishlist item.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitAdminAction = async () => {
    if (!adminAction) return;
    setIsSubmitting(true);
    setActionMessage("");

    try {
      if (adminAction === "warning") {
        if (!adminActionMessage.trim()) throw new Error("Enter warning message.");
        await adminRequest(`/admin/users/${user.id}/issue-warning`, "POST", {
          message: adminActionMessage.trim(),
        });
        notifySuccess("Warning issued.");
      }

      if (adminAction === "email") {
        if (!adminActionSubject.trim() || !adminActionMessage.trim()) {
          throw new Error("Enter subject and message.");
        }
        await adminRequest(`/admin/users/${user.id}/send-email`, "POST", {
          subject: adminActionSubject.trim(),
          message: adminActionMessage.trim(),
        });
        notifySuccess("Email sent.");
      }

      if (adminAction === "message") {
        if (!adminActionMessage.trim()) throw new Error("Enter message.");
        await adminRequest(`/admin/users/${user.id}/website-message`, "POST", {
          message: adminActionMessage.trim(),
        });
        notifySuccess("Website message sent.");
      }

      setAdminAction(null);
      setAdminActionSubject("");
      setAdminActionMessage("");
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteAccount = async () => {
    if (!window.confirm("Delete this account permanently?")) return;
    setIsSubmitting(true);
    setActionMessage("");
    try {
      await adminRequest(`/admin/users/${user.id}`, "DELETE");
      notifySuccess("Account deleted. Redirecting...");
      setTimeout(() => router.visit("/admin/users"), 700);
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to delete account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayName = user.name || user.username || "Customer";
  const editingAddress = addressesForm.find((address) => address.id === editingAddressId) || null;
  const actionTitle =
    adminAction === "warning" ? "Issue warning" : adminAction === "email" ? "Send email" : "Send website message";

  const accountFacts: Array<[string, string]> = [
    ["Signed up with", signUpMethod],
    ["Joined", formatDate(user.created_at)],
    ["Admin", user.is_admin ? "Yes" : "No"],
    [
      "Country",
      `${countryFlag ? `${countryFlag} ` : ""}${countryCode || "Not known"}${user.country ? ` (${user.country})` : ""}`,
    ],
  ];

  return (
    <AdminPage
      title={displayName}
      backHref="/admin/users"
      backLabel="Customers"
      description={
        <span className="break-words">
          @{pretty(user.username)} · {pretty(user.email)}
        </span>
      }
      actions={
        <>
          <Button variant="primary" onClick={() => openAction("email")} icon={<Mail className="h-4 w-4" />}>
            Send email
          </Button>
          <Button onClick={() => openAction("message")} icon={<MessageSquare className="h-4 w-4" />}>
            Send website message
          </Button>
          <Button onClick={() => openAction("warning")} icon={<TriangleAlert className="h-4 w-4" />}>
            Issue warning
          </Button>
        </>
      }
    >
      {actionMessage ? (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-[125] !mt-0 flex justify-center px-4 lg:left-[248px] lg:top-4">
          <div className="pointer-events-auto w-full max-w-md rounded-xl shadow-md">
            <Notice tone={actionTone}>
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 break-words">{actionMessage}</span>
                <button type="button" aria-label="Dismiss" onClick={() => setActionMessage("")} className="-my-1 shrink-0 p-1">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </Notice>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:items-start">
        <Card title="Profile">
          <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Avatar src={user.avatar_url} name={user.username || user.name} />
              <div className="min-w-0 space-y-3">
                <input
                  type="file"
                  aria-label="Choose a new profile photo"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setSelectedAvatarFile(e.target.files?.[0] || null)}
                  className="block w-full max-w-full text-sm text-admin-muted file:mr-3 file:h-10 file:cursor-pointer file:rounded-xl file:border file:border-solid file:border-admin-line-strong file:bg-white file:px-3.5 file:text-sm file:font-semibold file:text-admin-ink hover:file:bg-admin-sunken"
                />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={uploadProfilePhoto} disabled={isSubmitting || !selectedAvatarFile}>
                    Upload photo
                  </Button>
                  <Button variant="ghost" onClick={resetProfilePhoto} disabled={isSubmitting}>
                    Reset to default picture
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
              <Field label="Username" htmlFor="profile-username">
                <Input
                  id="profile-username"
                  value={profileForm.username}
                  onChange={(e) => setProfileForm((prev) => ({ ...prev, username: e.target.value }))}
                />
              </Field>
              <Field label="Name" htmlFor="profile-name">
                <Input
                  id="profile-name"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
                />
              </Field>
              <Field label="Phone" htmlFor="profile-phone">
                <Input
                  id="profile-phone"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((prev) => ({ ...prev, phone: e.target.value }))}
                />
              </Field>
              <Field label="Email" htmlFor="profile-email">
                <Input
                  id="profile-email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))}
                />
              </Field>
            </div>

            <Button variant="primary" size="md" onClick={saveProfile} disabled={isSubmitting}>
              Save profile
            </Button>
          </div>
        </Card>

        <Card title="Account">
          <dl className="divide-y divide-admin-line">
            {accountFacts.map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-4 py-3 first:pt-0">
                <dt className="shrink-0 text-sm text-admin-muted">{label}</dt>
                <dd className="min-w-0 break-words text-right text-[15px]">{value}</dd>
              </div>
            ))}
            <div className="flex items-start justify-between gap-4 py-3">
              <dt className="shrink-0 text-sm text-admin-muted">Password</dt>
              <dd className="text-[15px]">*****</dd>
            </div>
          </dl>
          <Button full className="mt-3" onClick={sendPasswordReset} disabled={isSubmitting}>
            Send password reset email
          </Button>
        </Card>
      </div>

      <Card title="Orders" padding="none" className="overflow-hidden">
        {orders.length === 0 ? (
          <div className="border-t border-admin-line">
            <EmptyState compact title="No orders yet" />
          </div>
        ) : (
          <ul className="divide-y divide-admin-line border-t border-admin-line">
            {orders.map((order) => {
              const itemCount = (order.items || []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
              const summary = (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[15px] font-medium">Order {pretty(order.order_number)}</p>
                    <p className="text-[13px] text-admin-muted">
                      {formatDate(order.created_at)}
                      {itemCount > 0 ? ` · ${itemCount} ${itemCount === 1 ? "item" : "items"}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row-reverse sm:items-center sm:gap-4">
                    <span className="text-[15px] font-semibold tabular-nums">{formatPrice(order.total)}</span>
                    <OrderStatus status={order.status} />
                  </div>
                </>
              );

              return (
                <li key={order.id}>
                  {order.order_number ? (
                    <Link
                      href={`/orders/${order.order_number}`}
                      title="View order details"
                      className="flex min-h-[68px] items-center gap-3 px-5 py-3 transition hover:bg-admin-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-admin-gold sm:px-6"
                    >
                      {summary}
                      <ChevronRight className="h-4 w-4 shrink-0 text-admin-muted" />
                    </Link>
                  ) : (
                    <div className="flex min-h-[68px] flex-wrap items-center gap-3 px-5 py-3 sm:px-6">
                      {summary}
                      <p className="w-full text-[13px] text-admin-muted">Order details unavailable</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card
        title="Address book"
        padding="none"
        actions={<Button onClick={() => setShowAddAddressForm(true)}>Add address</Button>}
      >
        {addresses.length === 0 ? (
          <div className="border-t border-admin-line">
            <EmptyState compact title="No saved addresses" />
          </div>
        ) : (
          <ul className="divide-y divide-admin-line border-t border-admin-line">
            {addresses.map((address) => (
              <li key={address.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-medium">
                    <span className="break-words">
                      {address.first_name} {address.last_name}
                    </span>
                    {address.label ? <Chip>{address.label}</Chip> : null}
                    {address.is_default ? <Chip tone="gold">Default</Chip> : null}
                  </p>
                  <p className="mt-0.5 break-words text-sm text-admin-muted">
                    {[address.address_line1, address.address_line2, address.city, address.county, address.postcode, address.country]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  {address.phone ? <p className="text-sm text-admin-muted">{address.phone}</p> : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button onClick={() => setEditingAddressId(address.id)}>
                    Edit
                  </Button>
                  <Button variant="dangerGhost" onClick={() => deleteAddress(address.id)} disabled={isSubmitting}>
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="Payment methods"
        padding="none"
        actions={<Button onClick={() => setShowAddPaymentForm(true)}>Add payment method</Button>}
      >
        {payment_methods.length === 0 ? (
          <div className="border-t border-admin-line">
            <EmptyState compact title="No saved payment methods" />
          </div>
        ) : (
          <ul className="divide-y divide-admin-line border-t border-admin-line">
            {payment_methods.map((method) => (
              <li key={method.id} className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-medium">
                    <span>
                      {method.provider_type === "card"
                        ? `${capitalise(method.brand || "Card")} •••• ${method.last4 || "----"}`
                        : providerName(method.provider_type || "card")}
                    </span>
                    {method.is_default ? <Chip tone="gold">Default</Chip> : null}
                  </p>
                  <p className="mt-0.5 break-words text-sm text-admin-muted">
                    {method.provider_type === "card"
                      ? `Expires ${String(method.exp_month || "--").padStart(2, "0")}/${method.exp_year || "----"}${
                          method.cardholder_name ? ` · ${method.cardholder_name}` : ""
                        }`
                      : "Linked account"}
                  </p>
                </div>
                <Button variant="dangerGhost" onClick={() => deletePaymentMethod(method.id)} disabled={isSubmitting}>
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Saved designs" padding="none">
        {saved_designs.length === 0 ? (
          <div className="border-t border-admin-line">
            <EmptyState compact title="No saved designs" />
          </div>
        ) : (
          <ul className="divide-y divide-admin-line border-t border-admin-line">
            {saved_designs.map((design) => (
              <li key={design.id} className="flex items-center gap-3.5 px-5 py-4 sm:px-6">
                <Thumb src={design.product_image} alt={design.name || "Saved design"} />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-medium">{pretty(design.name)}</p>
                  <p className="break-words text-sm text-admin-body">Product: {pretty(design.product_name)}</p>
                  <p className="text-[13px] text-admin-muted">
                    Updated {formatDate(design.updated_at)} · Created {formatDate(design.created_at)}
                  </p>
                </div>
                <Button variant="dangerGhost" onClick={() => deleteDesign(design.id)} disabled={isSubmitting}>
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Wishlist" padding="none">
        {wishlist_items.length === 0 ? (
          <div className="border-t border-admin-line">
            <EmptyState compact title="Nothing on the wishlist" />
          </div>
        ) : (
          <ul className="divide-y divide-admin-line border-t border-admin-line">
            {wishlist_items.map((item) => (
              <li key={item.id} className="flex items-center gap-3.5 px-5 py-4 sm:px-6">
                <Thumb src={item.image} alt={item.name || "Wishlist item"} />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-medium">{pretty(item.name)}</p>
                  <p className="break-words text-sm text-admin-body">
                    {pretty(item.brand)} {item.product_slug ? `· ${item.product_slug}` : ""}
                  </p>
                  <p className="text-[13px] text-admin-muted">
                    {formatPrice(item.price)} · Updated {formatDate(item.updated_at)}
                  </p>
                </div>
                <Button variant="dangerGhost" onClick={() => deleteWishlistItem(item.id)} disabled={isSubmitting}>
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card padding="none" className="overflow-hidden">
        <button
          type="button"
          aria-expanded={showOther}
          onClick={() => setShowOther((prev) => !prev)}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 px-5 text-left transition hover:bg-admin-canvas sm:px-6"
        >
          <span className="text-[17px] font-semibold">Other</span>
          <span className="inline-flex items-center gap-1.5 text-sm text-admin-muted">
            {showOther ? "Hide" : "Show"}
            <ChevronDown className={`h-4 w-4 transition-transform ${showOther ? "rotate-180" : ""}`} />
          </span>
        </button>
        {showOther ? (
          <dl className="divide-y divide-admin-line border-t border-admin-line">
            {otherAttributeEntries.map(([key, value]) => (
              <div key={key} className="grid grid-cols-[minmax(0,1fr)] gap-1 px-5 py-3 sm:px-6 md:grid-cols-[240px_minmax(0,1fr)]">
                <dt className="break-words text-sm text-admin-muted">{capitalise(key.replace(/_/g, " "))}</dt>
                <dd className="break-all text-sm">{pretty(value)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Card>

      <div className="flex flex-col gap-3 border-t border-admin-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold">Delete account</h2>
          <p className="text-sm text-admin-muted">Removes this customer permanently.</p>
        </div>
        <Button variant="dangerGhost" onClick={deleteAccount} disabled={isSubmitting}>
          Delete account
        </Button>
      </div>

      {/* The wrapper keeps page spacing from nudging the full-screen windows down. */}
      <div className="!mt-0">
        <Dialog
          open={adminAction !== null}
          onClose={() => setAdminAction(null)}
          title={actionTitle}
          description={`To ${displayName}`}
          footer={
            <>
              <Button variant="ghost" onClick={cancelAction}>
                Cancel
              </Button>
              <Button variant="primary" onClick={submitAdminAction} loading={isSubmitting}>
                {adminAction === "warning" ? "Issue warning" : adminAction === "email" ? "Send email" : "Send message"}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            {adminAction === "email" ? (
              <Field label="Subject" htmlFor="action-subject">
                <Input id="action-subject" value={adminActionSubject} onChange={(e) => setAdminActionSubject(e.target.value)} />
              </Field>
            ) : null}
            <Field label="Message" htmlFor="action-message">
              <Textarea id="action-message" rows={6} value={adminActionMessage} onChange={(e) => setAdminActionMessage(e.target.value)} />
            </Field>
          </div>
        </Dialog>

        <Dialog
          open={showAddAddressForm}
          onClose={() => setShowAddAddressForm(false)}
          title="Add address"
          footer={
            <>
              <Button variant="ghost" onClick={() => setShowAddAddressForm(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={addAddress} disabled={isSubmitting}>
                Add address
              </Button>
            </>
          }
        >
          <div className="space-y-5">
            <AddressFields
              idPrefix="new-address"
              markRequired
              value={newAddressForm}
              onChange={(key, next) => setNewAddressForm((prev) => ({ ...prev, [key]: next }))}
            />
            <Toggle
              label="Set as default"
              checked={newAddressForm.is_default}
              onChange={(next) => setNewAddressForm((prev) => ({ ...prev, is_default: next }))}
            />
          </div>
        </Dialog>

        <Dialog
          open={editingAddress !== null}
          onClose={cancelAddressEdit}
          title="Edit address"
          footer={
            <>
              <Button variant="ghost" onClick={cancelAddressEdit}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => editingAddress && saveAddress(editingAddress.id)} disabled={isSubmitting}>
                Save changes
              </Button>
            </>
          }
        >
          {editingAddress ? (
            <AddressFields
              idPrefix="edit-address"
              value={editingAddress}
              onChange={(key, next) =>
                setAddressesForm((prev) => prev.map((item) => (item.id === editingAddress.id ? { ...item, [key]: next } : item)))
              }
            />
          ) : null}
        </Dialog>

        <Dialog
          open={showAddPaymentForm}
          onClose={() => setShowAddPaymentForm(false)}
          title="Add payment method"
          footer={
            <>
              <Button variant="ghost" onClick={() => setShowAddPaymentForm(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={addPaymentMethod} disabled={isSubmitting}>
                Add payment method
              </Button>
            </>
          }
        >
          <div className="space-y-5">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
              <Field label="Type" htmlFor="payment-type">
                <Select
                  id="payment-type"
                  value={newPaymentForm.provider_type}
                  onChange={(e) => setNewPaymentForm((prev) => ({ ...prev, provider_type: e.target.value }))}
                >
                  <option value="card">Card</option>
                  <option value="paypal">PayPal</option>
                  <option value="klarna">Klarna</option>
                </Select>
              </Field>
              <Field label="Brand or label" htmlFor="payment-brand">
                <Input
                  id="payment-brand"
                  value={newPaymentForm.brand}
                  onChange={(e) => setNewPaymentForm((prev) => ({ ...prev, brand: e.target.value }))}
                />
              </Field>
              <Field label="Last 4 digits (cards)" htmlFor="payment-last4">
                <Input
                  id="payment-last4"
                  inputMode="numeric"
                  value={newPaymentForm.last4}
                  onChange={(e) => setNewPaymentForm((prev) => ({ ...prev, last4: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                />
              </Field>
              <Field label="Cardholder name" htmlFor="payment-holder">
                <Input
                  id="payment-holder"
                  value={newPaymentForm.cardholder_name}
                  onChange={(e) => setNewPaymentForm((prev) => ({ ...prev, cardholder_name: e.target.value }))}
                />
              </Field>
              <Field label="Expiry month" htmlFor="payment-month">
                <Input
                  id="payment-month"
                  inputMode="numeric"
                  value={newPaymentForm.exp_month}
                  onChange={(e) => setNewPaymentForm((prev) => ({ ...prev, exp_month: e.target.value.replace(/\D/g, "").slice(0, 2) }))}
                />
              </Field>
              <Field label="Expiry year" htmlFor="payment-year">
                <Input
                  id="payment-year"
                  inputMode="numeric"
                  value={newPaymentForm.exp_year}
                  onChange={(e) => setNewPaymentForm((prev) => ({ ...prev, exp_year: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                />
              </Field>
            </div>
            <Toggle
              label="Set as default"
              checked={newPaymentForm.is_default}
              onChange={(next) => setNewPaymentForm((prev) => ({ ...prev, is_default: next }))}
            />
          </div>
        </Dialog>
      </div>
    </AdminPage>
  );
}
