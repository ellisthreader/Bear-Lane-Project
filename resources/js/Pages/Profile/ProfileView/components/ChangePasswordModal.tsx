import React from "react";
import { useForm } from "@inertiajs/react";
import Modal from "@/Components/Modal";
import { showCheckoutSuccess } from "../../../CheckoutPage/checkoutToasts";

const FIELDS = [
  { key: "current_password", label: "Current password", autoComplete: "current-password" },
  { key: "password", label: "New password", autoComplete: "new-password" },
  { key: "password_confirmation", label: "Type the new password again", autoComplete: "new-password" },
] as const;

export default function ChangePasswordModal({ show, onClose }: { show: boolean; onClose: () => void }) {
  const form = useForm({ current_password: "", password: "", password_confirmation: "" });

  const close = () => {
    form.reset();
    form.clearErrors();
    onClose();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    form.put("/account/password", {
      preserveScroll: true,
      onSuccess: () => {
        close();
        showCheckoutSuccess("Password changed.");
      },
    });
  };

  return (
    <Modal show={show} onClose={close} maxWidth="md">
      <div className="max-h-[82dvh] overflow-y-auto">
        <div className="border-b border-[#EEE1C5] px-4 py-4 sm:px-6">
          <h3 className="text-xl font-semibold text-[#2A2418]">Change password</h3>
        </div>
        <form onSubmit={submit} className="space-y-4 px-4 py-5 sm:px-6">
          {FIELDS.map(({ key, label, autoComplete }) => (
            <div key={key}>
              <label htmlFor={key} className="mb-1 block text-sm font-medium text-[#6B5A34]">{label}</label>
              <input
                id={key}
                type="password"
                autoComplete={autoComplete}
                required
                value={form.data[key]}
                onChange={(e) => form.setData(key, e.target.value)}
                className="w-full rounded-lg border border-[#E1D4B5] px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#C6A75E]"
              />
              {key === "password" && <p className="mt-1 text-xs text-[#8C7D5D]">At least 10 characters, with letters and numbers.</p>}
              {form.errors[key] && <p className="mt-1 text-sm text-red-600">{form.errors[key]}</p>}
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className="rounded-lg border border-[#D7BE84] px-4 py-2 text-sm font-medium text-[#7B6530] transition hover:bg-[#FFF8E8]">
              Cancel
            </button>
            <button type="submit" disabled={form.processing} className="rounded-lg bg-[#C6A75E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#B3934C] disabled:opacity-70">
              {form.processing ? "Saving..." : "Save password"}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
