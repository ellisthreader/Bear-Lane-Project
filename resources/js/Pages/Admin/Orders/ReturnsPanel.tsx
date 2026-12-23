import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, Loader2, Truck, X } from "lucide-react";
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  IconButton,
  Input,
  Notice,
  SearchInput,
  Textarea,
  buttonClass,
} from "@/Components/Admin/ui";
import { useAdminOrderReturns, type UpdateReturnAction } from "@/Context/AdminOrderReturnsContext";

/* Small pieces shared with the Orders screen. */

export type ListView = "active" | "archived" | "all";

const LIST_VIEWS: Array<{ key: ListView; label: string }> = [
  { key: "active", label: "Active" },
  { key: "archived", label: "Archived" },
  { key: "all", label: "All" },
];

/** The Active / Archived / All switch above a list. */
export function ViewFilter({
  value,
  onChange,
  counts,
}: {
  value: ListView;
  onChange: (next: ListView) => void;
  counts: Record<ListView, number>;
}) {
  return (
    <div role="group" aria-label="Which ones to show" className="grid grid-cols-3 gap-1 rounded-xl bg-admin-sunken p-1">
      {LIST_VIEWS.map((view) => {
        const active = view.key === value;
        return (
          <button
            key={view.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(view.key)}
            className={`min-h-[40px] rounded-lg px-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold ${
              active ? "bg-white font-semibold text-admin-ink shadow-sm" : "font-medium text-admin-muted hover:text-admin-ink"
            }`}
          >
            {view.label} <span className="font-normal text-admin-muted">{counts[view.key]}</span>
          </button>
        );
      })}
    </div>
  );
}

export type ProgressStep = { label: string; state: "done" | "current" | "todo" };

/** Labelled bars side by side on wider screens, a short list on phones. */
export function ProgressSteps({ steps, className = "" }: { steps: ProgressStep[]; className?: string }) {
  return (
    <ol className={`grid gap-2 ${className}`}>
      {steps.map((item) => (
        <li key={item.label} aria-current={item.state === "current" ? "step" : undefined} className="flex items-center gap-2.5 sm:block">
          <span
            aria-hidden="true"
            className={`block h-2 w-2 shrink-0 rounded-full sm:h-1.5 sm:w-full ${
              item.state === "done" ? "bg-admin-success" : item.state === "current" ? "bg-admin-ink" : "bg-admin-line-strong"
            }`}
          />
          <span
            className={`block text-[13px] sm:mt-2 ${
              item.state === "current" ? "font-semibold text-admin-ink" : item.state === "done" ? "text-admin-body" : "text-admin-muted"
            }`}
          >
            {item.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Feedback after an action, pinned to the bottom so it is seen wherever the page is scrolled. */
export function FloatingNotices({
  notice,
  error,
  onDismissNotice,
}: {
  notice: string | null;
  error: string | null;
  onDismissNotice: () => void;
}) {
  const [dismissedError, setDismissedError] = useState<string | null>(null);

  useEffect(() => {
    if (!error) setDismissedError(null);
  }, [error]);

  const visibleError = error && error !== dismissedError ? error : null;
  const items = [
    visibleError ? { tone: "error" as const, text: visibleError, dismiss: () => setDismissedError(visibleError) } : null,
    notice ? { tone: "info" as const, text: notice, dismiss: onDismissNotice } : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (items.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 px-4 pb-4 lg:left-[248px]">
      {items.map((item) => (
        <Notice key={item.tone} tone={item.tone} className="pointer-events-auto w-full max-w-2xl border border-admin-line-strong shadow-md">
          <div className="flex items-start justify-between gap-3">
            <span className="min-w-0 break-words font-medium">{item.text}</span>
            <IconButton label="Dismiss message" className="-my-2.5" onClick={item.dismiss}>
              <X className="h-4 w-4" />
            </IconButton>
          </div>
        </Notice>
      ))}
    </div>
  );
}

type ReturnShippingRate = {
  object_id: string;
  service_name: string;
  provider?: string | null;
  estimated_days?: number | null;
  amount: number;
  currency?: string | null;
};

const formatDateTime = (value?: string | null) => {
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

const formatDateOnly = (value?: string | null) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatMoney = (value?: number | null, currency = "GBP") => {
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

const getStatusLabel = (status?: string | null) => {
  const value = String(status || "").trim().toLowerCase();
  if (value.includes("approve")) return "Approved";
  if (value.includes("reject")) return "Declined";
  if (value.includes("more_info")) return "More info requested";
  if (value.includes("in_transit")) return "Customer sent";
  if (value.includes("exchange")) return "Exchange arranged";
  if (value.includes("receive")) return "Return received";
  if (value.includes("refund")) return "Refund issued";
  return "Pending";
};

const getStatusTone = (status?: string | null): "success" | "neutral" | "gold" | "info" => {
  const value = String(status || "").trim().toLowerCase();
  if (value.includes("approve")) return "success";
  if (value.includes("reject")) return "neutral";
  if (value.includes("in_transit")) return "gold";
  if (value.includes("refund") || value.includes("receive") || value.includes("exchange")) return "info";
  return "gold";
};

const getWorkflowStep = (status?: string | null) => {
  const value = String(status || "").trim().toLowerCase();
  if (value === "pending" || value === "more_info_requested") return 1;
  if (value === "approved" || value === "in_transit") return 2;
  if (value === "received") return 3;
  if (["refunded", "exchange_offered", "rejected"].includes(value)) return 4;
  return 1;
};

export default function AdminOrderReturnsPanel() {
  const {
    loadingList,
    loadingDetail,
    saving,
    returnRequests,
    selectedReturnId,
    selectedReturn,
    error,
    refreshReturnRequests,
    selectReturnRequest,
    updateReturnStatus,
    generateReturnLabel,
  } = useAdminOrderReturns();

  const [search, setSearch] = useState("");
  const [returnsView, setReturnsView] = useState<"active" | "archived" | "all">("active");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [note, setNote] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  // Below xl the list and the return take turns on screen. View state only.
  const [returnOpenOnSmall, setReturnOpenOnSmall] = useState(false);

  const [shippingRates, setShippingRates] = useState<ReturnShippingRate[]>([]);
  const [shippingRatesLoading, setShippingRatesLoading] = useState(false);
  const [shippingRatesError, setShippingRatesError] = useState<string | null>(null);
  const [selectedRateId, setSelectedRateId] = useState("");

  useEffect(() => {
    setTrackingNumber(selectedReturn?.shippo_tracking_number || "");
    setNote(selectedReturn?.admin_note || "");
    setRefundAmount(selectedReturn?.refund_amount ? String(selectedReturn.refund_amount) : "");
    setShippingRates([]);
    setShippingRatesError(null);
    setShippingRatesLoading(false);
    setSelectedRateId(String(selectedReturn?.return_shipping_rate_id || ""));
    setStep(getWorkflowStep(selectedReturn?.status) as 1 | 2 | 3 | 4);
  }, [
    selectedReturn?.id,
    selectedReturn?.status,
    selectedReturn?.shippo_tracking_number,
    selectedReturn?.admin_note,
    selectedReturn?.refund_amount,
    selectedReturn?.return_shipping_rate_id,
  ]);

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    const byArchiveState = returnRequests.filter((request) => {
      if (returnsView === "all") return true;
      if (returnsView === "archived") return Boolean(request.archived_at);
      return !request.archived_at;
    });

    if (!query) return byArchiveState;

    return byArchiveState.filter((request) => (
      [
        request.order_number,
        request.customer_name,
        request.customer_email || "",
        request.reason_label,
        request.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    ));
  }, [returnRequests, search, returnsView]);

  const selectedRate = useMemo(
    () => shippingRates.find((rate) => rate.object_id === selectedRateId) || null,
    [shippingRates, selectedRateId]
  );

  const statusLower = String(selectedReturn?.status || "").toLowerCase();
  const canReviewActions = statusLower === "pending" || statusLower === "more_info_requested";
  const canUseLabelStep = ["approved", "in_transit", "received", "refunded", "exchange_offered"].includes(statusLower);
  const canMarkReceived = statusLower === "approved" || statusLower === "in_transit";
  const canFinalise = ["received", "refunded", "exchange_offered"].includes(statusLower);
  const isFinalOutcomeStatus = ["refunded", "rejected"].includes(statusLower);

  const workflowSteps = [
    { id: 1, title: "Review request" },
    { id: 2, title: "Approve & label" },
    { id: 3, title: "Receive parcel" },
    { id: 4, title: "Final action" },
  ] as const;

  const loadShippingOptions = async () => {
    if (!selectedReturnId) return;

    setShippingRatesLoading(true);
    setShippingRatesError(null);

    try {
      const response = await fetch(`/admin/orders/returns/${selectedReturnId}/shipping-options`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message || "Unable to load return shipping options.");
      }

      const rates = Array.isArray(payload?.rates) ? payload.rates : [];
      setShippingRates(rates);
      setSelectedRateId(String(payload?.selected_rate_id || rates[0]?.object_id || ""));
    } catch (loadError) {
      setShippingRates([]);
      setShippingRatesError(loadError instanceof Error ? loadError.message : "Unable to load return shipping options.");
    } finally {
      setShippingRatesLoading(false);
    }
  };

  const runAction = async (action: UpdateReturnAction, successMessage?: string) => {
    try {
      const parsedRefund = refundAmount.trim() !== "" && Number.isFinite(Number(refundAmount))
        ? Number(refundAmount)
        : undefined;

      await updateReturnStatus(action, note, parsedRefund, trackingNumber);
      if (successMessage) setNotice(successMessage);
      return true;
    } catch {
      return false;
    }
  };

  const approveReturn = async () => {
    const ok = await runAction("approve", "Return approved. Continue to step 2 to generate the label.");
    if (ok) {
      await loadShippingOptions();
      setStep(2);
    }
  };

  const declineReturn = async () => {
    if (note.trim() === "") {
      setNotice("Add a decline note before rejecting this return.");
      return;
    }
    const ok = await runAction("reject", "Return declined and customer notified.");
    if (ok) setStep(4);
  };

  const createLabel = async () => {
    try {
      await generateReturnLabel(selectedRate ? {
        object_id: selectedRate.object_id,
        service_name: selectedRate.service_name,
        amount: selectedRate.amount,
        currency: selectedRate.currency,
      } : undefined);
      setNotice("Return label generated and customer notified.");
      setStep(3);
    } catch {
      // handled by context
    }
  };

  const confirmArrival = async () => {
    const ok = await runAction("mark_received", "Return marked as received. Continue to final action.");
    if (ok) setStep(4);
  };

  const archiveReturn = async () => {
    const ok = await runAction("archive", "Completed return archived.");
    if (ok) {
      await refreshReturnRequests();
    }
  };

  const goNextStep = () => setStep((prev) => (prev >= 4 ? 4 : ((prev + 1) as 1 | 2 | 3 | 4)));
  const goPrevStep = () => setStep((prev) => (prev <= 1 ? 1 : ((prev - 1) as 1 | 2 | 3 | 4)));

  const openReturn = (returnRequestId: number) => {
    void selectReturnRequest(returnRequestId);
    setReturnOpenOnSmall(true);
    if (window.matchMedia("(max-width: 1279px)").matches) window.scrollTo({ top: 0 });
  };

  const hasReturns = returnRequests.length > 0;
  const returnCounts = {
    active: returnRequests.filter((request) => !request.archived_at).length,
    archived: returnRequests.filter((request) => Boolean(request.archived_at)).length,
    all: returnRequests.length,
  };
  const stepTitleClass = "text-[17px] font-semibold text-admin-ink";
  const stepNavClass = "flex items-center justify-between gap-3 border-t border-admin-line pt-4";
  const refundCurrency = String(selectedReturn?.stripe_refund_currency || "GBP");

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[340px_minmax(0,1fr)] xl:items-start">
        <Card
          padding="none"
          className={`min-w-0 overflow-hidden xl:sticky xl:top-6 ${returnOpenOnSmall ? "hidden xl:block" : ""}`}
        >
          <div className="space-y-3 p-4">
            <SearchInput
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search returns"
              aria-label="Search returns"
            />
            <ViewFilter value={returnsView} onChange={setReturnsView} counts={returnCounts} />
          </div>

          {loadingList && !hasReturns ? (
            <p className="flex items-center gap-2 border-t border-admin-line px-4 py-6 text-[15px] text-admin-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading returns...
            </p>
          ) : filteredRequests.length === 0 ? (
            <div className="border-t border-admin-line">
              <EmptyState compact title="No return requests yet" />
            </div>
          ) : (
            <ul
              className={`divide-y divide-admin-line border-t border-admin-line xl:max-h-[calc(100vh-13rem)] xl:overflow-y-auto ${
                loadingList ? "opacity-60" : ""
              }`}
            >
              {filteredRequests.map((request) => {
                const active = request.id === selectedReturnId;
                return (
                  <li key={request.id}>
                    <button
                      type="button"
                      onClick={() => openReturn(request.id)}
                      disabled={loadingList}
                      aria-current={active ? "true" : undefined}
                      className={`block w-full px-4 py-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-admin-gold ${
                        active ? "xl:bg-admin-tint" : "hover:bg-admin-canvas"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span className="min-w-0 truncate text-[15px] font-semibold text-admin-ink">#{request.order_number}</span>
                        <span className="shrink-0 text-[15px] tabular-nums text-admin-ink">
                          {formatMoney(request.selected_items_value, "GBP")}
                        </span>
                      </span>
                      <span className="mt-1.5 flex items-center justify-between gap-3">
                        <span className="min-w-0 truncate text-sm text-admin-body">{request.customer_name}</span>
                        <Chip tone={getStatusTone(request.status)} className="!text-[13px]">
                          {getStatusLabel(request.status)}
                        </Chip>
                      </span>
                      <span className="mt-1 block text-sm text-admin-body">{request.reason_label}</span>
                      <span className="block text-[13px] text-admin-muted">Requested {formatDateTime(request.requested_at)}</span>
                      {request.archived_at ? (
                        <span className="block text-[13px] text-admin-muted">Archived {formatDateTime(request.archived_at)}</span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className={`min-w-0 flex-col gap-6 ${returnOpenOnSmall ? "flex" : "hidden xl:flex"}`}>
          <div className="-mb-2 xl:hidden">
            <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setReturnOpenOnSmall(false)}>
              All returns
            </Button>
          </div>

          {loadingDetail ? (
            <Card>
              <p className="flex items-center gap-2 py-6 text-[15px] text-admin-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading return details...
              </p>
            </Card>
          ) : !selectedReturn ? (
            <Card>
              <EmptyState title="Select a return request to review" />
            </Card>
          ) : (
            <>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <h2 className="break-all text-xl font-semibold text-admin-ink">Order #{selectedReturn.order_number}</h2>
                      <Chip tone={getStatusTone(selectedReturn.status)} className="!text-[13px]">
                        {getStatusLabel(selectedReturn.status)}
                      </Chip>
                    </div>
                    <p className="mt-1 text-sm text-admin-muted">
                      Return #{selectedReturn.id}, requested {formatDateTime(selectedReturn.requested_at)} by {selectedReturn.customer_name}
                    </p>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-admin-line pt-5 sm:grid-cols-4">
                  <div>
                    <dt className="text-[13px] text-admin-muted">Delivery date</dt>
                    <dd className="text-[15px] font-semibold">{formatDateOnly(selectedReturn.delivery_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-admin-muted">30-day deadline</dt>
                    <dd className="text-[15px] font-semibold">{formatDateOnly(selectedReturn.eligibility_expires_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-admin-muted">Countdown</dt>
                    <dd className="text-[15px] font-semibold">
                      {typeof selectedReturn.days_left === "number"
                        ? `${selectedReturn.days_left} day${selectedReturn.days_left === 1 ? "" : "s"} left`
                        : "N/A"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-admin-muted">Return value</dt>
                    <dd className="text-[15px] font-semibold">{formatMoney(selectedReturn.selected_items_value, "GBP")}</dd>
                  </div>
                </dl>
              </Card>

              <Card>
                <ProgressSteps
                  className="sm:grid-cols-4"
                  steps={workflowSteps.map((workflow) => {
                    const isFinalCompleted = workflow.id === 4 && isFinalOutcomeStatus;
                    const isDone = workflow.id < step;
                    const isCurrent = workflow.id === step;
                    return {
                      label: `${workflow.id}. ${workflow.title}`,
                      state: isFinalCompleted ? "done" : isCurrent ? "current" : isDone ? "done" : "todo",
                    };
                  })}
                />

                <div className="mt-6 border-t border-admin-line pt-5">
                  {step === 1 ? (
                    <div className="space-y-5">
                      <div>
                        <h3 className={stepTitleClass}>Review the request</h3>
                        <p className="mt-2 text-[15px] font-semibold text-admin-ink">{selectedReturn.reason_label}</p>
                        {selectedReturn.reason_text ? (
                          <p className="mt-1 break-words text-[15px] text-admin-body">{selectedReturn.reason_text}</p>
                        ) : null}
                      </div>

                      {selectedReturn.additional_info_submitted_at ? (
                        <Notice tone="success">
                          Customer added additional information on {formatDateTime(selectedReturn.additional_info_submitted_at)}.
                        </Notice>
                      ) : null}

                      <div>
                        <p className="text-sm font-semibold text-admin-ink">Uploaded proof</p>
                        {selectedReturn.proof_urls.length === 0 ? (
                          <p className="mt-1 text-sm text-admin-muted">No proof images uploaded.</p>
                        ) : (
                          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {selectedReturn.proof_urls.map((url) => (
                              <a key={url} href={url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl bg-admin-sunken">
                                <img loading="lazy" decoding="async" src={url} alt="Return proof" className="h-32 w-full object-cover" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>

                      <Textarea
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        rows={3}
                        placeholder="Admin note (required for decline and message actions)..."
                        aria-label="Admin note"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        <Button variant="primary" onClick={() => void approveReturn()} disabled={saving || !canReviewActions}>
                          Approve return
                        </Button>
                        <Button
                          onClick={() => void runAction("request_more_info", "Requested more information from customer.")}
                          disabled={saving || !canReviewActions}
                        >
                          Request more info
                        </Button>
                        <Button
                          variant="dangerGhost"
                          className="sm:ml-auto"
                          onClick={() => void declineReturn()}
                          disabled={saving || !canReviewActions}
                        >
                          Decline return
                        </Button>
                      </div>

                      <div className="flex justify-end border-t border-admin-line pt-4">
                        <Button variant="ghost" onClick={goNextStep} disabled={!canUseLabelStep}>
                          Next step
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {step === 2 ? (
                    <div className="space-y-4">
                      <h3 className={stepTitleClass}>Approve and create a label</h3>
                      {!canUseLabelStep ? (
                        <p className="text-[15px] text-admin-warn">Approve this return in step 1 before creating a label.</p>
                      ) : (
                        <>
                          <p className="text-sm text-admin-muted">Choose a service, then generate the customer return label.</p>

                          <div className="flex flex-wrap gap-2">
                            <Button onClick={() => void loadShippingOptions()} disabled={saving || shippingRatesLoading}>
                              {shippingRatesLoading ? "Loading options..." : "Load shipping options"}
                            </Button>
                            <Button variant="primary" onClick={() => void createLabel()} disabled={saving || !canUseLabelStep}>
                              Generate label
                            </Button>
                          </div>

                          {shippingRatesError ? <Notice tone="error">{shippingRatesError}</Notice> : null}

                          {shippingRates.length > 0 ? (
                            <ul className="divide-y divide-admin-line">
                              {shippingRates.map((rate) => {
                                const selected = selectedRateId === rate.object_id;
                                return (
                                  <li key={rate.object_id}>
                                    <button
                                      type="button"
                                      aria-pressed={selected}
                                      onClick={() => setSelectedRateId(rate.object_id)}
                                      className={`flex min-h-[60px] w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                                        selected ? "bg-admin-tint" : "hover:bg-admin-canvas"
                                      }`}
                                    >
                                      <span
                                        aria-hidden="true"
                                        className={`h-4 w-4 shrink-0 rounded-full border ${
                                          selected ? "border-[5px] border-admin-ink bg-white" : "border-admin-line-strong bg-white"
                                        }`}
                                      />
                                      <span className="min-w-0 flex-1">
                                        <span className="block text-[15px] font-semibold text-admin-ink">{rate.service_name}</span>
                                        <span className="block text-[13px] text-admin-muted">
                                          {rate.estimated_days ? `${rate.estimated_days} day estimate` : "Estimate unavailable"}
                                        </span>
                                      </span>
                                      <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                                        {formatMoney(rate.amount, String(rate.currency || "GBP"))}
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          ) : null}

                          {selectedReturn.shippo_label_url ? (
                            <div className="rounded-xl bg-admin-sunken px-4 py-3 text-sm text-admin-body">
                              <p className="font-semibold text-admin-ink">Label generated</p>
                              <p className="mt-0.5 break-all">Tracking: {selectedReturn.shippo_tracking_number || "N/A"}</p>
                              <a
                                href={selectedReturn.shippo_label_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-admin-accent underline underline-offset-4"
                              >
                                Open return label
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </div>
                          ) : null}
                        </>
                      )}

                      <div className={stepNavClass}>
                        <Button variant="ghost" onClick={goPrevStep}>
                          Previous step
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={goNextStep}
                          disabled={!selectedReturn.shippo_label_url && statusLower === "approved"}
                        >
                          Next step
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {step === 3 ? (
                    <div className="space-y-4">
                      <h3 className={stepTitleClass}>Receive the parcel</h3>
                      <div className="text-[15px] text-admin-body">
                        <p>
                          Service selected: {selectedReturn.return_shipping_service || selectedRate?.service_name || "N/A"}
                          {selectedReturn.return_shipping_amount !== null && selectedReturn.return_shipping_amount !== undefined
                            ? ` · ${formatMoney(selectedReturn.return_shipping_amount, selectedReturn.return_shipping_currency || "GBP")}`
                            : ""}
                        </p>
                        <p>Customer marked sent: {formatDateTime(selectedReturn.customer_shipped_at)}</p>
                      </div>

                      <Field label="Return tracking number" htmlFor="return-tracking">
                        <Input
                          id="return-tracking"
                          value={trackingNumber}
                          onChange={(event) => setTrackingNumber(event.target.value)}
                          placeholder="Customer return tracking number"
                          className="sm:max-w-sm"
                        />
                      </Field>

                      <Button
                        variant="primary"
                        icon={<Truck className="h-4 w-4" />}
                        onClick={() => void confirmArrival()}
                        disabled={saving || !canMarkReceived}
                      >
                        Confirm item arrived
                      </Button>

                      <div className={stepNavClass}>
                        <Button variant="ghost" onClick={goPrevStep}>
                          Previous step
                        </Button>
                        <Button variant="ghost" onClick={goNextStep} disabled={!canFinalise}>
                          Next step
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {step === 4 ? (
                    <div className="space-y-4">
                      <h3 className={stepTitleClass}>Final action</h3>
                      {isFinalOutcomeStatus ? (
                        <>
                          <Notice tone="success">
                            {statusLower === "refunded" ? "Refund issued to the customer successfully." : "Refund request declined successfully."}
                          </Notice>
                          {statusLower === "refunded" ? (
                            <dl className="space-y-2 text-[15px]">
                              {[
                                ["Payment amount", formatMoney(selectedReturn.stripe_payment_amount, refundCurrency)],
                                ["Fees", `- ${formatMoney(selectedReturn.stripe_fee_amount, refundCurrency)}`],
                                ["Refunded amount", `- ${formatMoney(selectedReturn.refund_amount, refundCurrency)}`],
                                ["Net amount", formatMoney(selectedReturn.stripe_net_amount, refundCurrency)],
                                ["Reference", selectedReturn.stripe_refund_id || "N/A"],
                              ].map(([label, value]) => (
                                <div key={label} className="flex flex-wrap justify-between gap-x-4">
                                  <dt className="text-admin-muted">{label}</dt>
                                  <dd className="min-w-0 break-all tabular-nums">{value}</dd>
                                </div>
                              ))}
                            </dl>
                          ) : (
                            <p className="break-words text-[15px] text-admin-body">
                              {selectedReturn.admin_note?.trim() || "No decline reason was saved."}
                            </p>
                          )}

                          <div className="flex flex-wrap gap-2">
                            {statusLower === "refunded" && selectedReturn.stripe_refund_id ? (
                              <a
                                href={`/admin/orders/returns/${selectedReturn.id}/refund-statement`}
                                target="_blank"
                                rel="noreferrer"
                                className={buttonClass("secondary", "sm")}
                              >
                                Download refund statement
                              </a>
                            ) : null}
                            <Button onClick={() => void archiveReturn()} disabled={saving}>
                              Archive return
                            </Button>
                          </div>
                        </>
                      ) : (
                        <>
                          <p className="text-sm text-admin-muted">Issue a refund, message the customer, or decline the refund with a reason.</p>

                          <Textarea
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            rows={4}
                            placeholder="Message / internal note..."
                            aria-label="Message or internal note"
                          />

                          <Field label="Refund amount (£)" htmlFor="return-refund">
                            <Input
                              id="return-refund"
                              inputMode="decimal"
                              value={refundAmount}
                              onChange={(event) => setRefundAmount(event.target.value)}
                              placeholder="0.00"
                              className="sm:max-w-[220px]"
                            />
                          </Field>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              variant="primary"
                              onClick={() => void runAction("issue_refund", "Refund issued successfully.")}
                              disabled={saving || refundAmount.trim() === ""}
                            >
                              Issue refund
                            </Button>
                            <Button
                              onClick={() => void runAction("message_user", "Customer message sent.")}
                              disabled={saving || note.trim() === ""}
                            >
                              Message customer
                            </Button>
                            <Button
                              variant="dangerGhost"
                              className="sm:ml-auto"
                              onClick={() => void runAction("reject", "Refund declined and customer notified.")}
                              disabled={saving || note.trim() === ""}
                            >
                              Decline refund
                            </Button>
                          </div>
                        </>
                      )}

                      <div className="border-t border-admin-line pt-4">
                        <Button variant="ghost" onClick={goPrevStep}>
                          Previous step
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>

      <p className={`text-[13px] text-admin-muted ${returnOpenOnSmall ? "hidden xl:block" : ""}`}>
        Work through each return in order: review, label, receive, then finalise.
      </p>

      <FloatingNotices notice={notice} error={error} onDismissNotice={() => setNotice(null)} />
    </>
  );
}
