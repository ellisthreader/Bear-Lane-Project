import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { ArrowLeft, ImagePlus, Pencil, SendHorizonal } from "lucide-react";
import { useAdminSupport } from "@/Context/AdminSupportContext";
import { Button, Chip, EmptyState, IconButton, Input, Select, inputClass } from "@/Components/Admin/ui";

const QUICK_REPLIES = [
  {
    id: "greeting-professional",
    label: "Greeting - Professional",
    message:
      "Good day, and thank you for contacting BearLane.\nPlease allow me a moment to review your enquiry.",
  },
  {
    id: "checking-order",
    label: "Checking Order",
    message:
      "Thank you for the details.\nPlease give me a moment while I locate your order information.",
  },
  {
    id: "delay-busy",
    label: "Delay - Busy",
    message:
      "We're currently experiencing a high volume of enquiries.\nThank you for your patience - I'll be with you shortly.",
  },
  {
    id: "need-more-info",
    label: "Request Order Number",
    message:
      "To help you further, I just need a few more details.\nCould you please confirm your order number?",
  },
  {
    id: "resolution-confirmed",
    label: "Resolution Confirmed",
    message:
      "That's now been taken care of.\nIs there anything else I can assist you with today?",
  },
  {
    id: "closing-polite",
    label: "Closing - Polite",
    message:
      "If there's nothing further, I'll go ahead and close this chat.\nThank you for choosing BearLane - we appreciate you.",
  },
] as const;

function ChatAvatar({ src, name }: { src: string | null | undefined; name: string }) {
  const [failed, setFailed] = useState(false);
  // Stored avatars can be a full address or a file path inside public storage.
  const url = !src || src.endsWith("avatars/default.png") ? "/images/DefaultPicture.png" : /^(https?:|data:|\/)/.test(src) ? src : `/storage/${src}`;

  useEffect(() => setFailed(false), [url]);

  if (failed) {
    return (
      <span aria-hidden className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-admin-tint font-semibold text-admin-accent">
        {(name || "C").charAt(0).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      loading="lazy"
      decoding="async"
      src={url}
      alt=""
      onError={() => setFailed(true)}
      className="h-10 w-10 shrink-0 rounded-full object-cover"
    />
  );
}

export default function LiveChatTab() {
  const {
    chats,
    activeChatId,
    activeChatMessages,
    selectChat,
    sendChatMessage,
    sendChatImage,
    renameChat,
    closeChat,
    archiveChat,
    deleteChat,
    summary,
  } = useAdminSupport();

  const [message, setMessage] = useState("");
  const [titleDraft, setTitleDraft] = useState("");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [sending, setSending] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [quickReplyId, setQuickReplyId] = useState("");
  const [chatView, setChatView] = useState<"active" | "archived">("active");
  // Phones show either the list or one conversation.
  const [phoneChatOpen, setPhoneChatOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const messagesRef = useRef<HTMLDivElement | null>(null);

  const activeChat = useMemo(
    () => chats.find((chat) => chat.id === activeChatId) || null,
    [activeChatId, chats]
  );

  const filteredChats = useMemo(
    () =>
      chats.filter((chat) =>
        chatView === "archived" ? Boolean(chat.is_archived) : !chat.is_archived
      ),
    [chats, chatView]
  );

  // Scroll only the conversation (never the page), and only when something new arrives, so
  // the 2.5 second refresh does not drag you away from older messages you are reading.
  const lastMessageId = activeChatMessages[activeChatMessages.length - 1]?.id;

  useEffect(() => {
    const box = messagesRef.current;
    box?.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [activeChatId, lastMessageId, phoneChatOpen]);

  const keepLatestInView = (imageHeight: number) => {
    const box = messagesRef.current;
    if (box && box.scrollHeight - box.scrollTop - box.clientHeight < imageHeight + 160) {
      box.scrollTop = box.scrollHeight;
    }
  };

  useEffect(() => {
    setTitleDraft(activeChat?.title || "");
    setIsEditingTitle(false);
  }, [activeChat?.id, activeChat?.title]);

  const submitMessage = async () => {
    if (!message.trim() || !activeChatId) return;
    setSending(true);
    try {
      await sendChatMessage(message);
      setMessage("");
    } finally {
      setSending(false);
    }
  };

  const applyQuickReply = (id: string) => {
    const template = QUICK_REPLIES.find((entry) => entry.id === id);
    if (!template) return;
    setMessage(template.message);
    setQuickReplyId("");
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const onImageSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      await sendChatImage(file);
    } finally {
      setUploadingImage(false);
      event.target.value = "";
    }
  };

  const submitRename = async () => {
    if (!activeChat || !titleDraft.trim() || titleDraft.trim() === activeChat.title) {
      setIsEditingTitle(false);
      return;
    }
    setRenaming(true);
    try {
      await renameChat(activeChat.id, titleDraft.trim());
      setIsEditingTitle(false);
    } finally {
      setRenaming(false);
    }
  };

  const showPhoneChat = phoneChatOpen && Boolean(activeChat);
  const composerDisabled = !activeChat || activeChat.is_closed;

  return (
    <div className="overflow-hidden rounded-2xl border border-admin-line bg-white md:grid md:h-[calc(100dvh-15rem)] md:min-h-[520px] md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] lg:h-[calc(100dvh-13rem)] xl:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="flex min-h-0 flex-col md:border-r md:border-admin-line">
        <div className="space-y-2 border-b border-admin-line p-3">
          <div role="group" aria-label="Which chats to show" className="flex gap-1 rounded-xl bg-admin-sunken p-1">
            {(["active", "archived"] as const).map((view) => (
              <button
                key={view}
                type="button"
                aria-pressed={chatView === view}
                onClick={() => setChatView(view)}
                className={`h-10 flex-1 rounded-lg text-sm transition ${
                  chatView === view ? "bg-white font-semibold shadow-sm" : "font-medium text-admin-muted hover:text-admin-ink"
                }`}
              >
                {view === "active" ? "Active" : "Archived"}
              </button>
            ))}
          </div>
          <p className="px-1 text-[13px] text-admin-muted">
            {summary.chat_active_count ?? 0} active · {summary.chat_inactive_count ?? 0} closed ·{" "}
            {summary.chat_archived_count ?? 0} archived
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {filteredChats.length === 0 ? (
            <EmptyState compact title={chatView === "archived" ? "No archived chats yet" : "No active chats yet"} />
          ) : null}

          <ul className="divide-y divide-admin-line">
            {filteredChats.map((chat) => {
              const active = chat.id === activeChatId;
              return (
                <li key={chat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      void selectChat(chat.id);
                      setPhoneChatOpen(true);
                    }}
                    className={`block w-full px-4 py-3.5 text-left transition ${active ? "md:bg-admin-tint" : "hover:bg-admin-canvas"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[15px] font-semibold">{chat.title}</p>
                      <span
                        title={chat.is_closed ? "Closed" : "Open"}
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${chat.is_closed ? "bg-admin-line-strong" : "bg-admin-success"}`}
                      />
                    </div>
                    <p className="truncate text-sm text-admin-body">{chat.participant}</p>
                    {chat.participant_details?.email ? (
                      <p className="truncate text-[13px] text-admin-muted">{chat.participant_details.email}</p>
                    ) : null}
                    {chat.latest_message ? <p className="mt-1 truncate text-sm text-admin-muted">{chat.latest_message.content}</p> : null}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {!chat.admin_joined && !chat.is_closed ? <Chip tone="gold">Waiting for you to join</Chip> : null}
                      {chat.message_count > 0 ? (
                        <Chip>
                          {chat.message_count} {chat.message_count === 1 ? "message" : "messages"}
                        </Chip>
                      ) : null}
                      {chat.is_closed ? <Chip>Closed</Chip> : null}
                      {chat.is_archived ? <Chip>Archived</Chip> : null}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>

      {/* On phones an open chat fills the screen under the menu bar, so the reply box is always there. */}
      <section
        className={`${
          showPhoneChat ? "fixed inset-x-0 bottom-0 top-[calc(3.5rem+1px+env(safe-area-inset-top))] z-20 flex" : "hidden"
        } min-h-0 min-w-0 flex-col bg-white md:static md:z-auto md:flex`}
      >
        {activeChat ? (
          <header className="flex flex-wrap items-center gap-3 border-b border-admin-line px-3 py-3 sm:px-4">
            <IconButton label="Back to chats" className="md:hidden" onClick={() => setPhoneChatOpen(false)}>
              <ArrowLeft className="h-4 w-4" />
            </IconButton>
            <ChatAvatar src={activeChat.participant_details?.avatar} name={activeChat.participant} />
            <div className="min-w-0 flex-1 basis-40">
              <div className="flex items-center gap-2">
                {isEditingTitle ? (
                  <Input
                    value={titleDraft}
                    onChange={(event) => setTitleDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void submitRename();
                      }
                      if (event.key === "Escape") {
                        event.preventDefault();
                        setTitleDraft(activeChat.title);
                        setIsEditingTitle(false);
                      }
                    }}
                    onBlur={() => {
                      if (!renaming) {
                        void submitRename();
                      }
                    }}
                    autoFocus
                    aria-label="Chat title"
                    className="min-w-0"
                  />
                ) : (
                  <>
                    <h2 className="min-w-0 truncate text-[17px] font-semibold">{activeChat.title}</h2>
                    <IconButton
                      label="Edit chat title"
                      onClick={() => {
                        setTitleDraft(activeChat.title);
                        setIsEditingTitle(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </IconButton>
                  </>
                )}
              </div>
              <p className="break-words text-[13px] text-admin-muted">
                {activeChat.participant_details?.id ? (
                  <a
                    href={`/admin/users/${activeChat.participant_details.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-admin-accent hover:underline"
                  >
                    {activeChat.participant_details?.name || activeChat.participant}
                  </a>
                ) : (
                  <span>{activeChat.participant_details?.name || activeChat.participant}</span>
                )}
                {activeChat.participant_details?.username ? ` (@${activeChat.participant_details.username})` : ""}
                {activeChat.participant_details?.email
                  ? ` - ${activeChat.participant_details.email}`
                  : activeChat.participant_details?.is_guest
                  ? " - Guest session"
                  : ""}
                {activeChat.participant_details?.is_guest && activeChat.participant_details?.session_id
                  ? ` (${activeChat.participant_details.session_id})`
                  : ""}
              </p>
              {activeChat.is_closed ? (
                <p className="text-[13px] font-medium text-admin-danger">Closed by {activeChat.deleted_by || "User"}</p>
              ) : null}
            </div>

            <div className="ml-auto flex flex-wrap gap-2">
              {!activeChat.is_closed ? (
                <Button
                  variant="dangerGhost"
                  onClick={() => {
                    void closeChat(activeChat.id);
                  }}
                >
                  Close chat
                </Button>
              ) : (
                <>
                  {!activeChat.is_archived ? (
                    <Button
                      onClick={() => {
                        void archiveChat(activeChat.id);
                      }}
                    >
                      Archive chat
                    </Button>
                  ) : null}
                  <Button
                    variant="dangerGhost"
                    onClick={() => {
                      if (window.confirm("Delete this closed chat permanently?")) {
                        void deleteChat(activeChat.id);
                      }
                    }}
                  >
                    Delete chat
                  </Button>
                </>
              )}
            </div>
          </header>
        ) : null}

        <div ref={messagesRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-admin-canvas px-4 py-4">
          {activeChat ? (
            <div className="space-y-3">
              {activeChatMessages.map((entry) => {
                const isAdmin = entry.sender_type === "admin";
                const isSystem = entry.sender_type === "system";
                return (
                  <div key={entry.id} className={`flex ${isSystem ? "justify-center" : isAdmin ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`min-w-0 max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 lg:max-w-[75%] ${
                        isSystem
                          ? "bg-admin-sunken text-[13px] text-admin-body"
                          : isAdmin
                          ? "rounded-br-sm bg-admin-ink text-[15px] text-white"
                          : "rounded-bl-sm border border-admin-line bg-white text-[15px]"
                      }`}
                    >
                      {!isSystem ? (
                        <p className={`mb-0.5 text-[13px] font-semibold ${isAdmin ? "text-white/70" : "text-admin-accent"}`}>
                          {isAdmin ? "You" : entry.username}
                        </p>
                      ) : null}
                      {entry.is_image && entry.image_url ? (
                        <a href={entry.image_url} target="_blank" rel="noreferrer">
                          <img
                            loading="lazy"
                            decoding="async"
                            src={entry.image_url}
                            alt="Chat upload"
                            onLoad={(event) => keepLatestInView(event.currentTarget.offsetHeight)}
                            className="max-h-64 w-auto max-w-full rounded-xl bg-white object-contain"
                          />
                        </a>
                      ) : (
                        entry.content
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center">
              <EmptyState title="Choose a chat" description="Pick one from the list to start replying." />
            </div>
          )}
        </div>

        <footer className="space-y-2 border-t border-admin-line bg-white p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          {activeChat?.is_closed ? <p className="text-[13px] text-admin-muted">This chat is closed, so you cannot reply.</p> : null}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={(event) => {
              void onImageSelected(event);
            }}
            className="hidden"
          />
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={2}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                // Enter sends, as before. Shift+Enter starts a new line.
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submitMessage();
                }
              }}
              placeholder="Write a reply..."
              aria-label="Reply"
              disabled={composerDisabled}
              className={`${inputClass} min-w-0 flex-1 resize-none`}
            />
            <Button
              variant="primary"
              size="md"
              aria-label="Send"
              disabled={sending || composerDisabled || !message.trim()}
              onClick={() => {
                void submitMessage();
              }}
              icon={<SendHorizonal className="h-4 w-4" />}
            >
              <span className="hidden sm:inline">Send</span>
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              disabled={uploadingImage || composerDisabled}
              onClick={() => imageInputRef.current?.click()}
              icon={<ImagePlus className="h-4 w-4" />}
            >
              {uploadingImage ? "Uploading..." : "Image"}
            </Button>
            <div className="min-w-0 flex-1 sm:max-w-xs">
              <Select
                aria-label="Quick replies"
                value={quickReplyId}
                onChange={(event) => {
                  const nextId = event.target.value;
                  setQuickReplyId(nextId);
                  applyQuickReply(nextId);
                }}
                disabled={composerDisabled}
              >
                <option value="">Quick replies</option>
                {QUICK_REPLIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </footer>
      </section>
    </div>
  );
}
