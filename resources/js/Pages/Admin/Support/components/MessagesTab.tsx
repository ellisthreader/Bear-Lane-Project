import { useMemo, useRef, useState } from "react";
import { ArrowLeft, Paperclip, SendHorizonal } from "lucide-react";
import { useAdminSupport } from "@/Context/AdminSupportContext";
import { Button, Chip, EmptyState, Field, IconButton, Input, Notice, Textarea, buttonClass } from "@/Components/Admin/ui";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "replied", label: "Replied" },
] as const;

export default function MessagesTab() {
  const {
    supportInboxMessages,
    supportInboxNotifications,
    activeSupportInboxMessageId,
    selectSupportInboxMessage,
    replySupportInboxMessage,
  } = useAdminSupport();

  const [filter, setFilter] = useState<"all" | "new" | "replied">("all");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, { subject: string; message: string }>>({});
  // Phones show either the list or one message.
  const [phoneOpen, setPhoneOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const filteredMessages = useMemo(() => {
    return supportInboxMessages.filter((entry) => {
      if (filter === "all") return true;
      if (filter === "new") return !entry.admin_read_at;
      if (filter === "replied") return entry.status === "replied";
      return true;
    });
  }, [supportInboxMessages, filter]);

  const activeMessage = useMemo(() => {
    // The opened message stays open even when reading it takes it out of the "New" filter.
    if (activeSupportInboxMessageId) {
      const found = supportInboxMessages.find((entry) => entry.id === activeSupportInboxMessageId);
      if (found) return found;
    }
    return filteredMessages[0] || null;
  }, [filteredMessages, supportInboxMessages, activeSupportInboxMessageId]);

  const replyDraft = activeMessage
    ? replyDrafts[activeMessage.id] || {
        subject: `Re: ${activeMessage.subject || "Your message to Bear Lane"}`,
        message: "",
      }
    : { subject: "", message: "" };

  const setReplyField = (field: "subject" | "message", value: string) => {
    if (!activeMessage) return;
    setReplyDrafts((prev) => ({
      ...prev,
      [activeMessage.id]: {
        subject: prev[activeMessage.id]?.subject || `Re: ${activeMessage.subject || "Your message to Bear Lane"}`,
        message: prev[activeMessage.id]?.message || "",
        [field]: value,
      },
    }));
  };

  const sendReply = async () => {
    if (!activeMessage) return;
    const subject = (replyDraft.subject || "").trim();
    const message = (replyDraft.message || "").trim();

    if (!subject || !message) {
      setError("Subject and reply message are required.");
      return;
    }

    setError(null);
    setSuccess(null);
    setSending(true);

    try {
      await replySupportInboxMessage(activeMessage.id, { subject, message });
      setSuccess("Reply email sent successfully.");
      setReplyField("message", "");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to send reply.");
    } finally {
      setSending(false);
    }
  };

  const openMessage = (id: number) => {
    void selectSupportInboxMessage(id);
    setError(null);
    setSuccess(null);
    setPhoneOpen(true);
    if (window.matchMedia("(max-width: 767px)").matches) {
      window.setTimeout(() => boxRef.current?.scrollIntoView({ block: "start" }), 0);
    }
  };

  const showDetail = phoneOpen && Boolean(activeMessage);

  return (
    <div
      ref={boxRef}
      className="scroll-mt-20 overflow-hidden rounded-2xl border border-admin-line bg-white md:grid md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]"
    >
      <aside className={`${showDetail ? "hidden md:flex" : "flex"} min-w-0 flex-col md:border-r md:border-admin-line`}>
        <div className="space-y-2 border-b border-admin-line p-3">
          <div role="group" aria-label="Filter messages" className="flex gap-1 rounded-xl bg-admin-sunken p-1">
            {FILTERS.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={filter === option.key}
                onClick={() => setFilter(option.key)}
                className={`h-10 flex-1 rounded-lg text-sm transition ${
                  filter === option.key ? "bg-white font-semibold shadow-sm" : "font-medium text-admin-muted hover:text-admin-ink"
                }`}
              >
                {option.label}
                {option.key === "new" ? ` (${supportInboxNotifications})` : ""}
              </button>
            ))}
          </div>
          <p className="px-1 text-[13px] text-admin-muted">{supportInboxMessages.length} in the inbox, including print enquiries</p>
        </div>

        {filteredMessages.length === 0 ? (
          <EmptyState compact title="No messages here" />
        ) : (
          <ul className="divide-y divide-admin-line md:max-h-[70vh] md:overflow-y-auto">
            {filteredMessages.map((entry) => {
              const isActive = activeMessage?.id === entry.id;
              const isNew = !entry.admin_read_at;
              const status = String(entry.status || "");
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => openMessage(entry.id)}
                    className={`block w-full px-4 py-3.5 text-left transition ${isActive ? "md:bg-admin-tint" : "hover:bg-admin-canvas"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className={`truncate text-[15px] ${isNew ? "font-semibold" : "font-medium"}`}>
                        {entry.subject || "Support message"}
                      </p>
                      <Chip tone={isNew ? "gold" : status === "replied" ? "success" : "neutral"}>
                        {isNew ? "New" : status.charAt(0).toUpperCase() + status.slice(1)}
                      </Chip>
                    </div>
                    <p className="mt-0.5 truncate text-sm text-admin-body">
                      {entry.name} · {entry.email}
                    </p>
                    <p className="truncate text-sm text-admin-muted">{entry.message}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      <section className={`${showDetail ? "block" : "hidden md:block"} min-w-0`}>
        {!activeMessage ? (
          <EmptyState title="Choose a message" description="Pick one from the list to read and reply." />
        ) : (
          <>
            <header className="flex items-start gap-3 border-b border-admin-line px-4 py-4 sm:px-6">
              <IconButton label="Back to messages" className="md:hidden" onClick={() => setPhoneOpen(false)}>
                <ArrowLeft className="h-4 w-4" />
              </IconButton>
              <div className="min-w-0 flex-1">
                <h2 className="break-words text-[17px] font-semibold">{activeMessage.subject || "Support message"}</h2>
                <p className="text-[13px] text-admin-muted">
                  {activeMessage.source_type === "print_request" ? "Print specialist enquiry" : "Support message"}
                </p>
              </div>
            </header>

            <div className="space-y-4 px-4 py-5 sm:px-6">
              <div>
                <p className="text-[15px] font-semibold">{activeMessage.name}</p>
                <p className="break-all text-sm text-admin-body">{activeMessage.email}</p>
                {activeMessage.phone ? <p className="text-sm text-admin-body">{activeMessage.phone}</p> : null}
                {activeMessage.created_at ? (
                  <p className="text-[13px] text-admin-muted">{new Date(activeMessage.created_at).toLocaleString("en-GB")}</p>
                ) : null}
              </div>

              <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{activeMessage.message}</p>

              {activeMessage.source_type === "print_request" ? (
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div className="min-w-0">
                    <dt className="text-[13px] text-admin-muted">Budget</dt>
                    <dd className="break-words">{String(activeMessage.metadata?.budget || "Not provided")}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[13px] text-admin-muted">Invoice reference</dt>
                    <dd className="break-words">{String(activeMessage.metadata?.invoice_reference || "Not provided")}</dd>
                  </div>
                </dl>
              ) : null}

              {activeMessage.attachments?.length ? (
                <div className="flex flex-wrap gap-2">
                  {activeMessage.attachments.map((src, index) => (
                    <a key={`${src}-${index}`} href={src} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
                      <Paperclip className="h-4 w-4" />
                      Attachment {index + 1}
                    </a>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-4 border-t border-admin-line px-4 py-5 sm:px-6">
              <h3 className="text-[15px] font-semibold">Reply by email</h3>
              <Field label="Subject" htmlFor="reply-subject">
                <Input id="reply-subject" value={replyDraft.subject} onChange={(event) => setReplyField("subject", event.target.value)} />
              </Field>
              <Field label="Message" htmlFor="reply-message">
                <Textarea
                  id="reply-message"
                  value={replyDraft.message}
                  onChange={(event) => setReplyField("message", event.target.value)}
                  rows={6}
                  placeholder="Write your reply to the customer"
                />
              </Field>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => void sendReply()}
                  loading={sending}
                  icon={<SendHorizonal className="h-4 w-4" />}
                >
                  {sending ? "Sending..." : "Send reply"}
                </Button>
                {activeMessage.admin_replied_at ? (
                  <p className="text-[13px] text-admin-success">
                    Last replied {new Date(activeMessage.admin_replied_at).toLocaleString("en-GB")}
                  </p>
                ) : null}
              </div>

              {success ? <Notice tone="success">{success}</Notice> : null}
              {error ? <Notice tone="error">{error}</Notice> : null}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
