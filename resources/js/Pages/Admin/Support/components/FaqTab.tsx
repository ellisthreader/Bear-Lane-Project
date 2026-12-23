import { useMemo, useState } from "react";
import { useAdminSupport } from "@/Context/AdminSupportContext";
import { Button, Card, Chip, EmptyState, Field, Notice, Textarea, Toggle } from "@/Components/Admin/ui";

export default function FaqTab() {
  const { faqRequests, answerFaq, deleteFaq, saving } = useAdminSupport();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [visibility, setVisibility] = useState<Record<number, boolean>>({});
  const [error, setError] = useState<{ faqId: number; message: string } | null>(null);

  const pendingFaqs = useMemo(
    () =>
      faqRequests.filter((faq) => {
        if (faq.is_readonly) return false;
        if (faq.status === "pending") return true;
        const hasAnswer = Boolean((faq.answer || "").trim());
        return !hasAnswer;
      }),
    [faqRequests]
  );

  const sortedFaqs = useMemo(
    () =>
      [...pendingFaqs].sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (a.status !== "pending" && b.status === "pending") return 1;
        const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
        return bTime - aTime;
      }),
    [pendingFaqs]
  );

  const publishedAnswers = faqRequests.filter(
    (faq) => faq.status === "answered" && faq.is_public && Boolean((faq.answer || "").trim())
  ).length;

  const saveAnswer = async (faqId: number) => {
    const question = faqRequests.find((entry) => entry.id === faqId);
    if (!question || question.is_readonly) return;

    const answer = (answers[faqId] ?? question.answer ?? "").trim();
    if (!answer) {
      setError({ faqId, message: "Add an answer before publishing." });
      return;
    }

    setError(null);
    await answerFaq(faqId, {
      answer,
      is_public: visibility[faqId] ?? question.is_public,
      status: "answered",
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-admin-muted">
        {sortedFaqs.length} waiting for an answer · {publishedAnswers} answered and public
      </p>

      <Card padding="none">
        {sortedFaqs.length === 0 ? (
          <EmptyState title="No questions waiting" description="Answered questions are counted above." />
        ) : (
          <ul className="divide-y divide-admin-line">
            {sortedFaqs.map((faq) => {
              const answer = answers[faq.id] ?? faq.answer ?? "";
              const isPublic = visibility[faq.id] ?? faq.is_public;
              const status = String(faq.status || "");

              return (
                <li key={faq.id} className="space-y-4 px-5 py-6 sm:px-6">
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="min-w-0 break-words text-[17px] font-semibold">{faq.question}</h2>
                      <div className="flex gap-2">
                        <Chip tone={status === "pending" ? "gold" : "success"}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </Chip>
                        {faq.is_readonly ? <Chip>Static</Chip> : null}
                      </div>
                    </div>
                    <p className="text-[13px] text-admin-muted">Asked by {faq.asked_by.name}</p>
                    {faq.details ? <p className="mt-2 break-words text-[15px] text-admin-body">{faq.details}</p> : null}
                  </div>

                  <Field label="Your answer" htmlFor={`faq-answer-${faq.id}`}>
                    <Textarea
                      id={`faq-answer-${faq.id}`}
                      value={answer}
                      onChange={(event) => setAnswers((prev) => ({ ...prev, [faq.id]: event.target.value }))}
                      disabled={faq.is_readonly}
                      rows={4}
                      placeholder="This is what appears on the FAQ page."
                    />
                  </Field>

                  <Toggle
                    label="Show on the public FAQ page"
                    checked={isPublic}
                    onChange={(next) => setVisibility((prev) => ({ ...prev, [faq.id]: next }))}
                    disabled={faq.is_readonly}
                  />

                  {error?.faqId === faq.id ? <Notice tone="error">{error.message}</Notice> : null}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button variant="primary" disabled={saving || faq.is_readonly} onClick={() => void saveAnswer(faq.id)}>
                      Save answer
                    </Button>
                    <Button
                      variant="dangerGhost"
                      disabled={saving}
                      onClick={() => {
                        if (!confirm("Delete this FAQ entry?")) return;
                        void deleteFaq(faq.id);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
