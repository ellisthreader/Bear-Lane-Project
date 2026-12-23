import { useState } from "react";
import { AdminPage, Card, SegmentedTabs } from "@/Components/Admin/ui";
import { AdminSupportProvider, useAdminSupport } from "@/Context/AdminSupportContext";
import ArticlesTab from "./components/ArticlesTab";
import FaqTab from "./components/FaqTab";
import LiveChatTab from "./components/LiveChatTab";
import MessagesTab from "./components/MessagesTab";

type TabKey = "articles" | "faq" | "chat" | "messages";

/** Short names on phones so all four tabs fit without scrolling. */
const tabLabel = (short: string, long: string) => (
  <>
    <span className="sm:hidden">{short}</span>
    <span className="hidden sm:inline">{long}</span>
  </>
);

function SupportDashboardContent() {
  const [activeTab, setActiveTab] = useState<TabKey>("articles");
  const { loading, liveChatNotifications, supportInboxNotifications, faqRequests } = useAdminSupport();

  const waitingQuestions = faqRequests.filter(
    (faq) => !faq.is_readonly && (faq.status === "pending" || !(faq.answer || "").trim())
  ).length;

  return (
    <AdminPage title="Support" width="wide">
      <SegmentedTabs<TabKey>
        value={activeTab}
        onChange={setActiveTab}
        className="!gap-4 sm:!gap-6"
        tabs={[
          { key: "chat", label: tabLabel("Chat", "Live chat"), count: liveChatNotifications || undefined },
          { key: "messages", label: "Messages", count: supportInboxNotifications || undefined },
          { key: "faq", label: tabLabel("FAQ", "FAQ questions"), count: waitingQuestions || undefined },
          { key: "articles", label: tabLabel("Articles", "Help articles") },
        ]}
      />

      {loading ? (
        <Card>
          <p className="text-[15px] text-admin-muted">Loading…</p>
        </Card>
      ) : null}
      {!loading && activeTab === "articles" ? <ArticlesTab /> : null}
      {!loading && activeTab === "faq" ? <FaqTab /> : null}
      {!loading && activeTab === "messages" ? <MessagesTab /> : null}
      {!loading && activeTab === "chat" ? <LiveChatTab /> : null}
    </AdminPage>
  );
}

export default function SupportDashboard() {
  return (
    <AdminSupportProvider>
      <SupportDashboardContent />
    </AdminSupportProvider>
  );
}
