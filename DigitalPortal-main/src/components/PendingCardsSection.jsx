import { useState } from "react";
import { Copy, Check, CheckCircle, XCircle } from "lucide-react";
import { updateCardStatusApi } from "../lib/api";

export function getShareableFormUrl() {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/form`;
}

export function PendingCardsSection({ cards = [], setCards, onNotify }) {
  const [copied, setCopied] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const pendingCards = (Array.isArray(cards) ? cards : []).filter(
    (item) => String(item?.status || "pending").toLowerCase() === "pending",
  );

  const handleCopyFormLink = async () => {
    const url = getShareableFormUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      onNotify?.(`Copied form link: ${url}`);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify?.(`Share this link: ${url}`);
    }
  };

  const handleDecision = async (cardId, nextStatus) => {
    if (!cardId || updatingId) return;
    setUpdatingId(cardId);
    try {
      const updated = await updateCardStatusApi(cardId, nextStatus);
      setCards?.((prev) =>
        (Array.isArray(prev) ? prev : []).map((item) =>
          item.id === cardId
            ? {
                ...(updated && typeof updated === "object" ? updated : item),
                status: nextStatus,
              }
            : item,
        ),
      );
      onNotify?.(
        nextStatus === "approved"
          ? "Submission accepted and approved."
          : "Submission rejected.",
      );
    } catch (err) {
      onNotify?.(err?.message || "Could not update submission status.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="mb-6 rounded-2xl border border-[#e3d6c5] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
        <div>
          <h2 className="text-base font-bold text-[#321b1e]">
            Pending Submissions ({pendingCards.length})
          </h2>
          <p className="text-xs text-gray-500">
            Form URL:{" "}
            <span className="font-mono text-[#681F22]">
              {getShareableFormUrl()}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyFormLink}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#681F22] px-3.5 py-2 text-xs font-bold text-[#E2BA6E] transition hover:bg-[#52171a]"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Form Link Copied" : "Copy /form Link"}
        </button>
      </div>

      {pendingCards.length === 0 ? (
        <p className="py-6 text-center text-xs text-gray-500">
          No pending submissions right now.
        </p>
      ) : (
        <div className="mt-4 divide-y divide-gray-100">
          {pendingCards.map((item) => {
            const name = item.fullName || item.full_name || "Unnamed";
            const blood = item.bloodGroup || item.blood_group || "";
            const emergency =
              item.emergencyNumber || item.emergency_number || "";
            const isBusy = updatingId === item.id;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#321b1e]">{name}</span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                      pending
                    </span>
                  </div>
                  <div className="text-gray-600">
                    {item.title || "—"}
                    {item.phone ? ` • +91 ${item.phone}` : ""}
                  </div>
                  <div className="text-gray-500 [overflow-wrap:anywhere]">
                    {[
                      item.email ? `Email: ${item.email}` : "",
                      blood ? `Blood: ${blood}` : "",
                      emergency ? `Emergency: +91 ${emergency}` : "",
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </div>
                  {item.address && (
                    <div className="text-gray-500 [overflow-wrap:anywhere]">
                      Address: {item.address}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDecision(item.id, "approved")}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle className="h-3.5 w-3.5" />
                    {isBusy ? "Saving..." : "Accept"}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDecision(item.id, "rejected")}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {isBusy ? "Saving..." : "Reject"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
