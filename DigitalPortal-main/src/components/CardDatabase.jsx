import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Search,
  Eye,
  Trash2,
  Edit,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Building2,
} from "lucide-react";

import ConfirmDeleteModal from "./ConfirmDeleteModal";
import { getShortCardUrl } from "../utils/card";

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const PAGE_SIZE = 4;

export default function CardDatabase({
  cards = [],
  onView,
  onEdit,
  onDelete,
  onStatusChange,
}) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [cardToDelete, setCardToDelete] = useState(null);
  const [deletingCard, setDeletingCard] = useState(false);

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

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedCards = filteredCards.slice(
    startIndex,
    startIndex + PAGE_SIZE,
  );

  const handleConfirmDelete = async () => {
    if (!cardToDelete || deletingCard) return;

    setDeletingCard(true);
    try {
      await onDelete?.(cardToDelete.id);
      setCardToDelete(null);
    } finally {
      setDeletingCard(false);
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

  return (
    <div className="space-y-3">
      {/* SEARCH + FILTER TABS PANEL */}
      <div className="rounded-2xl border bg-white p-3.5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, dept, venture, ID or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3.5 py-2 text-xs sm:text-sm text-slate-800 outline-none focus:border-slate-400 focus:bg-white transition"
            />
          </div>

          <div className="text-xs text-slate-500 whitespace-nowrap">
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
                className={`rounded-lg py-1.5 px-2 text-center transition ${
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

      {/* COMPACT PAGINATED RECORD CARDS LIST (MAX 4 PER PAGE) */}
      <div className="space-y-2">
        {paginatedCards.map((card) => {
          const displayName = card.fullName || card.full_name || "";
          const departmentValue = card.department || card.dep || "";
          const normalizedStatus = String(
            card.status || "approved",
          ).toLowerCase();
          const isApproved = normalizedStatus === "approved";

          return (
            <div
              key={card.id}
              className="rounded-xl border bg-white px-4 py-3 shadow-sm transition hover:border-slate-300"
            >
              {/* TOP ROW: COMPACT INFO + MINI QR */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {displayName}
                    </h3>
                    {renderStatusPill(normalizedStatus)}
                    {card.title && (
                      <span className="text-xs text-slate-500 truncate">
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

                  <p className="text-xs text-slate-600 truncate">
                    {card.email}
                  </p>

                  <div className="pt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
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

              <hr className="my-2.5 border-slate-100" />

              {/* COMPACT ACTION BAR */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                {!isApproved ? (
                  <>
                    {onStatusChange && (
                      <>
                        <button
                          type="button"
                          onClick={() => onStatusChange(card.id, "approved")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-white hover:bg-emerald-700 transition"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onStatusChange(card.id, "rejected")}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-white hover:bg-rose-700 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onView(card)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50 transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onView(card)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50 transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit({ ...card })}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300/80 bg-amber-50 px-3 py-1.5 text-amber-800 hover:bg-amber-100 transition"
                    >
                      <Edit className="w-3.5 h-3.5 text-amber-700" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCardToDelete(card)}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-rose-600 hover:bg-rose-50 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
              </div>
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
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition"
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
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(cardToDelete)}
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
