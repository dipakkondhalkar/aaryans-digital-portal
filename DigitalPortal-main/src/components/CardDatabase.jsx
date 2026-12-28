import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  Search,
  Eye,
  Trash2,
  Edit,
  Lock,
  Check,
  CheckCircle2,
  AlertCircle,
  X,
  Mail,
  ChevronLeft,
  ChevronRight,
  Building2,
  Send,
} from "lucide-react";

import ConfirmDeleteModal from "./ConfirmDeleteModal";
import { getShortCardUrl } from "../utils/card";

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const PAGE_SIZE = 7;

function getOriginLabel(card) {
  const raw = String(
    card?.source || card?.origin || card?.submission_type || "",
  ).toLowerCase();
  if (raw.includes("internal") || raw.includes("admin")) return "Internal";
  if (
    raw.includes("external") ||
    raw.includes("public") ||
    raw.includes("form")
  ) {
    return "External";
  }
  return "";
}

export default function CardDatabase({
  cards = [],
  canEdit = true,
  canDelete = true,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
  onResendEmail,
  resendingId = "",
}) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [cardToDelete, setCardToDelete] = useState(null);
  const [deletingCard, setDeletingCard] = useState(false);
  const [cardToResend, setCardToResend] = useState(null);
  const [resendingCardId, setResendingCardId] = useState(null);
  const [resendResult, setResendResult] = useState(null); // { type: "success" | "error", title, message, recipient }

  const safeCards = Array.isArray(cards) ? cards : [];
  const query = search.trim().toLowerCase();

  const filteredCards = safeCards.filter((card) => {
    const displayName = card.fullName || card.full_name || "";
    const departmentValue = card.department || card.dep || "";
    const ventureValue =
      card.venture || card.ventureName || card.venture_name || "";
    const normalizedStatus = String(card.status || "approved").toLowerCase();
    const matchesTab = activeTab === "all" || normalizedStatus === activeTab;

    const matchesQuery =
      !query ||
      String(displayName).toLowerCase().includes(query) ||
      String(departmentValue).toLowerCase().includes(query) ||
      String(ventureValue).toLowerCase().includes(query) ||
      String(card.email || "")
        .toLowerCase()
        .includes(query) ||
      String(card.title || "")
        .toLowerCase()
        .includes(query) ||
      String(card.id || "")
        .toLowerCase()
        .includes(query);

    return matchesTab && matchesQuery;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [search, activeTab, safeCards.length]);

  const isConfirmingResend =
    Boolean(resendingCardId) ||
    (cardToResend && String(resendingId) === String(cardToResend.id));

  useEffect(() => {
    if (!cardToResend && !resendResult) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (resendResult) {
          setResendResult(null);
        } else if (cardToResend && !isConfirmingResend) {
          setCardToResend(null);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [cardToResend, resendResult, isConfirmingResend]);

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedCards = filteredCards.slice(
    startIndex,
    startIndex + PAGE_SIZE,
  );

  const toggleProfile = (id) => {
    setSelectedCardId((prev) => (String(prev) === String(id) ? null : id));
  };

  const handleConfirmDelete = async () => {
    if (!canDelete || !cardToDelete || deletingCard) return;

    setDeletingCard(true);
    try {
      await onDelete?.(cardToDelete.id);
      if (String(selectedCardId) === String(cardToDelete.id)) {
        setSelectedCardId(null);
      }
      setCardToDelete(null);
    } finally {
      setDeletingCard(false);
    }
  };

  const handleRequestResend = (card) => {
    const recipient = String(card?.email || "").trim();
    if (!recipient) {
      setResendResult({
        type: "error",
        title: "Email Not Sent",
        message: "No email address is saved for this card.",
        recipient: "",
      });
      return;
    }
    setCardToResend(card);
  };

  const handleConfirmResend = async () => {
    if (!cardToResend || resendingCardId) return;

    const card = cardToResend;
    const recipient = String(card.email || "").trim();

    try {
      setResendingCardId(card.id);
      const res = await onResendEmail?.(card);
      setCardToResend(null);
      setResendResult({
        type: "success",
        title: "Email Sent Successfully",
        message:
          res?.message ||
          `Digital card and QR code email sent to ${recipient}.`,
        recipient,
      });
    } catch (err) {
      setCardToResend(null);
      setResendResult({
        type: "error",
        title: "Email Delivery Failed",
        message: err?.message || "Failed to resend email.",
        recipient,
      });
    } finally {
      setResendingCardId(null);
    }
  };

  const renderStatusPill = (status = "approved") => {
    const normalized = String(status).toLowerCase();

    if (normalized === "approved") {
      return (
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
          Approved
        </span>
      );
    }

    if (normalized === "rejected") {
      return (
        <span className="rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
          Rejected
        </span>
      );
    }

    return (
      <span className="rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
        Pending
      </span>
    );
  };

  const resendName =
    cardToResend?.fullName || cardToResend?.full_name || "this employee";
  const resendEmail = String(cardToResend?.email || "").trim();
  const resendDept = cardToResend?.department || cardToResend?.dep || "";

  const renderResendButton = (card, isResending, hasEmail) => (
    <button
      type="button"
      onClick={() => handleRequestResend(card)}
      disabled={!hasEmail || isResending}
      title={hasEmail ? `Resend email to ${card.email}` : "No email saved"}
      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#4A2511]/25 bg-[#FAF4EE] px-3 text-[#4A2511] transition hover:bg-[#EFE2D5] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Mail className="h-3.5 w-3.5" />
      <span>{isResending ? "Sending..." : "Resend"}</span>
    </button>
  );

  return (
    <div className="space-y-3">
      {/* SEARCH + FILTER TABS PANEL */}
      <div className="space-y-3 rounded-2xl border bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, dept, venture, ID or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-3.5 text-xs text-slate-800 outline-none transition focus:border-slate-400 focus:bg-white sm:text-sm"
            />
          </div>

          <div className="whitespace-nowrap text-xs text-slate-500">
            Showing <b className="text-slate-900">{paginatedCards.length}</b> of{" "}
            <b className="text-slate-900">{filteredCards.length}</b> (Total:{" "}
            <b className="text-slate-900">{safeCards.length}</b>)
          </div>
        </div>

        {/* ALL / PENDING / APPROVED / REJECTED TABS */}
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-lg px-2 py-1.5 text-center transition ${
                  isActive
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* COMPACT PAGINATED RECORD CARDS LIST (MAX 7 PER PAGE) */}
      <div className="space-y-2">
        {paginatedCards.map((card) => {
          const displayName = card.fullName || card.full_name || "";
          const departmentValue = card.department || card.dep || "";
          const originLabel = getOriginLabel(card);
          const normalizedStatus = String(
            card.status || "approved",
          ).toLowerCase();
          const isApproved = normalizedStatus === "approved";
          const isSelected = String(selectedCardId) === String(card.id);
          const isResending =
            String(resendingId) === String(card.id) ||
            String(resendingCardId) === String(card.id);
          const hasEmail = Boolean(String(card.email || "").trim());

          return (
            <div
              key={card.id}
              className={`rounded-xl border bg-white px-4 py-3 shadow-sm transition ${
                isSelected
                  ? "border-[#5B1B20]/50 ring-1 ring-[#5B1B20]/15"
                  : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/40"
              }`}
            >
              {/* CLICKABLE PROFILE ROW */}
              <div
                role="button"
                tabIndex={0}
                aria-expanded={isSelected}
                onClick={() => toggleProfile(card.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleProfile(card.id);
                  }
                }}
                className="flex cursor-pointer items-start justify-between gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B1B20]"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-bold text-slate-900">
                      {displayName}
                    </h3>
                    {renderStatusPill(normalizedStatus)}
                    {originLabel && (
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {originLabel}
                      </span>
                    )}
                    {card.title && (
                      <span className="truncate text-xs text-slate-500">
                        · {card.title}
                      </span>
                    )}
                    {departmentValue && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        <Building2 className="h-3 w-3 text-[#5B1B20]" />
                        {departmentValue}
                      </span>
                    )}
                  </div>

                  <p className="truncate text-xs text-slate-600">
                    {card.email}
                  </p>

                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 pt-0.5 text-[11px] text-slate-500">
                    {card.phone && <span>Phone: +91 {card.phone}</span>}
                    {card.bloodGroup && (
                      <span className="font-semibold text-slate-700">
                        Blood: {card.bloodGroup}
                      </span>
                    )}
                    {card.emergencyNumber && (
                      <span>Emergency: +91 {card.emergencyNumber}</span>
                    )}
                  </div>
                </div>

                {isApproved && (
                  <div className="shrink-0 rounded-lg border border-slate-100 bg-slate-50 p-1">
                    <QRCodeSVG
                      value={getShortCardUrl(card)}
                      size={44}
                      level="M"
                    />
                  </div>
                )}
              </div>

              {/* REVEALED ON CLICK: VIEW, EDIT, RESEND, DELETE */}
              {isSelected && (
                <>
                  <hr className="my-2.5 border-slate-100" />
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-wrap items-center gap-1.5 text-xs font-semibold"
                  >
                    {!isApproved && onStatusChange && (
                      <>
                        <button
                          type="button"
                          onClick={() => onStatusChange(card.id, "approved")}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-white transition hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onStatusChange(card.id, "rejected")}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-rose-600 px-3 text-white transition hover:bg-rose-700"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {onView && (
                      <button
                        type="button"
                        onClick={() => onView(card)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-slate-700 transition hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View</span>
                      </button>
                    )}

                    {onEdit && (
                      <button
                        type="button"
                        disabled={!canEdit}
                        aria-disabled={!canEdit}
                        onClick={() => canEdit && onEdit({ ...card })}
                        title={
                          canEdit
                            ? "Edit card"
                            : "Unauthorized: Edit permission required"
                        }
                        className={
                          canEdit
                            ? "inline-flex h-8 items-center gap-1 rounded-lg border border-amber-300/80 bg-amber-50 px-3 text-amber-800 transition hover:bg-amber-100"
                            : "inline-flex h-8 cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 px-3 text-slate-400 opacity-75"
                        }
                      >
                        {canEdit ? (
                          <Edit className="h-3.5 w-3.5 text-amber-700" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        <span>Edit</span>
                      </button>
                    )}

                    {onResendEmail &&
                      renderResendButton(card, isResending, hasEmail)}

                    {onDelete && (
                      <button
                        type="button"
                        disabled={!canDelete}
                        aria-disabled={!canDelete}
                        onClick={() => canDelete && setCardToDelete(card)}
                        aria-label={
                          canDelete
                            ? `Delete card for ${displayName}`
                            : `Delete restricted for ${displayName}`
                        }
                        title={
                          canDelete
                            ? "Delete card"
                            : "Unauthorized: Delete permission required"
                        }
                        className={
                          canDelete
                            ? "inline-flex h-8 items-center gap-1 rounded-lg px-3 text-rose-600 transition hover:bg-rose-50"
                            : "inline-flex h-8 cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 px-3 text-slate-400 opacity-75"
                        }
                      >
                        {canDelete ? (
                          <Trash2 className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}

        {paginatedCards.length === 0 && (
          <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-400 shadow-sm">
            No cards match this filter.
          </div>
        )}
      </div>

      {/* PAGINATION CONTROLS */}
      {filteredCards.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border bg-white px-4 py-2.5 text-xs shadow-sm">
          <div className="text-slate-500">
            Page <b className="text-slate-900">{safePage}</b> of{" "}
            <b className="text-slate-900">{totalPages}</b>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>

            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
              (pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`h-7 min-w-7 rounded-lg px-2 font-semibold transition ${
                    pageNum === safePage
                      ? "bg-[#5B1B20] text-[#E2BA6E]"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {pageNum}
                </button>
              ),
            )}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* CENTERED PREMIUM RESEND CONFIRMATION MODAL */}
      {cardToResend &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resend-confirm-title"
            onClick={() => !isConfirmingResend && setCardToResend(null)}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-2xl border border-[#4A2511]/20 bg-white shadow-2xl"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-[#2B1509] via-[#5B1B20] to-[#C89B4B]" />

              <div className="p-6 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C89B4B]/40 bg-[#FAF4EE] text-[#4A2511] shadow-inner">
                  <Mail className="h-6 w-6 text-[#5B1B20]" />
                </div>

                <h3
                  id="resend-confirm-title"
                  className="mt-3.5 text-lg font-extrabold tracking-tight text-[#2B1509]"
                >
                  Resend Digital Card Email?
                </h3>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  This will send the latest digital card link and matching QR
                  code to:
                </p>

                <div className="mt-4 rounded-xl border border-[#4A2511]/15 bg-[#FAF7F4] px-4 py-3 text-center">
                  <p className="text-sm font-bold text-[#2B1509]">
                    {resendName}
                  </p>
                  <p className="mt-0.5 break-all text-xs font-medium text-[#5B1B20]">
                    {resendEmail}
                  </p>
                  {resendDept && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                      <Building2 className="h-3 w-3 text-[#5B1B20]" />
                      {resendDept}
                    </span>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isConfirmingResend}
                    onClick={() => setCardToResend(null)}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={isConfirmingResend}
                    onClick={handleConfirmResend}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4A2511] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#34190B] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                  >
                    <Send className="h-3.5 w-3.5 text-[#E2BA6E]" />
                    <span>
                      {isConfirmingResend ? "Sending..." : "Confirm Resend"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* CENTERED GREEN / RED EMAIL STATUS BOX */}
      {resendResult &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resend-result-title"
            onClick={() => setResendResult(null)}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm overflow-hidden rounded-2xl border shadow-2xl ${
                resendResult.type === "success"
                  ? "border-emerald-300/80 bg-gradient-to-b from-emerald-50 to-white"
                  : "border-rose-300/80 bg-gradient-to-b from-rose-50 to-white"
              }`}
            >
              <div
                className={`h-1.5 w-full ${
                  resendResult.type === "success"
                    ? "bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500"
                    : "bg-gradient-to-r from-rose-700 via-rose-600 to-red-500"
                }`}
              />

              <div className="p-6 text-center">
                <div
                  className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border shadow-sm ${
                    resendResult.type === "success"
                      ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                      : "border-rose-200 bg-rose-100 text-rose-700"
                  }`}
                >
                  {resendResult.type === "success" ? (
                    <CheckCircle2 className="h-7 w-7" />
                  ) : (
                    <AlertCircle className="h-7 w-7" />
                  )}
                </div>

                <h3
                  id="resend-result-title"
                  className={`mt-3.5 text-lg font-extrabold tracking-tight ${
                    resendResult.type === "success"
                      ? "text-emerald-950"
                      : "text-rose-950"
                  }`}
                >
                  {resendResult.title}
                </h3>

                <p
                  className={`mt-1.5 text-xs leading-relaxed sm:text-sm ${
                    resendResult.type === "success"
                      ? "text-emerald-800"
                      : "text-rose-800"
                  }`}
                >
                  {resendResult.message}
                </p>

                {resendResult.recipient && (
                  <div
                    className={`mt-3.5 break-all rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                      resendResult.type === "success"
                        ? "border-emerald-200 bg-white/90 text-emerald-900"
                        : "border-rose-200 bg-white/90 text-rose-900"
                    }`}
                  >
                    {resendResult.recipient}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setResendResult(null)}
                  className={`mt-5 w-full rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition sm:text-sm ${
                    resendResult.type === "success"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  Done
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      <ConfirmDeleteModal
        isOpen={Boolean(cardToDelete) && canDelete}
        title="Delete Card Record"
        message="Are you sure you want to delete this card record? This action cannot be undone."
        itemName={
          cardToDelete
            ? `${cardToDelete.fullName || cardToDelete.full_name || "Card"}${
                cardToDelete.email ? ` (${cardToDelete.email})` : ""
              }`
            : ""
        }
        confirmText="Delete Card"
        loading={deletingCard}
        onConfirm={handleConfirmDelete}
        onClose={() => !deletingCard && setCardToDelete(null)}
      />
    </div>
  );
}
